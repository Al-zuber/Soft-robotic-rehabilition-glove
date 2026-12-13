import { guestOwner, type SessionRecord, type SessionRepository } from '../session/record'

type SyncState = 'synced' | 'conflict'
type Row = SessionRecord & {
  owner: string
  active?: 'simulator'
  heartbeat?: number
  recovered?: boolean
  sync?: SyncState
}
export type SyncPreferences = { enabled: boolean; lastSuccess: number | null }

const leaseMs = 5000
const changes = new EventTarget()
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('glove-local-records')
channel?.addEventListener('message', () => changes.dispatchEvent(new Event('change')))
export function subscribeLocal(listener: () => void) {
  changes.addEventListener('change', listener)
  return () => changes.removeEventListener('change', listener)
}
function notifyLocal() {
  changes.dispatchEvent(new Event('change'))
  channel?.postMessage(null)
}

async function transaction<T>(
  name: 'records' | 'sync',
  work: (store: IDBObjectStore, result: (value: T) => void) => void,
  signal?: AbortSignal,
): Promise<T> {
  signal?.throwIfAborted()
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    let blocked = false
    const request = indexedDB.open('glove-companion', 2)
    request.onupgradeneeded = () => {
      const db = request.result
      const records = db.createObjectStore('records', { keyPath: ['owner', 'id'] })
      records.createIndex('active', 'active', { unique: true })
      records.createIndex('owner', 'owner')
      db.createObjectStore('sync')
      if (!db.objectStoreNames.contains('sessions')) return
      const cursor = request.transaction!.objectStore('sessions').openCursor()
      cursor.onsuccess = () => {
        const row = cursor.result
        if (!row) { db.deleteObjectStore('sessions'); return }
        records.add({ ...row.value, owner: guestOwner })
        row.continue()
      }
    }
    request.onsuccess = () => {
      if (blocked) { request.result.close(); return }
      request.result.onversionchange = () => request.result.close()
      resolve(request.result)
    }
    request.onerror = () => reject(request.error)
    request.onblocked = () => {
      blocked = true
      reject(new Error('Close older app tabs to upgrade local storage.'))
    }
  })
  try {
    signal?.throwIfAborted()
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(name, 'readwrite')
      const abort = () => { try { tx.abort() } catch { /* The transaction already finished. */ } }
      signal?.addEventListener('abort', abort, { once: true })
      let result: T
      tx.oncomplete = () => { signal?.removeEventListener('abort', abort); resolve(result) }
      tx.onabort = () => {
        signal?.removeEventListener('abort', abort)
        reject(signal?.reason ?? tx.error ?? new Error('Local record write was rejected.'))
      }
      work(tx.objectStore(name), value => { result = value })
    })
  } finally { db.close() }
}

function recover(store: IDBObjectStore, row: Row) {
  delete row.active
  delete row.heartbeat
  row.recovered = true
  row.reason = 'interrupted'
  row.endedAt = row.startedAt + row.elapsedMs
  row.saved = true
  store.put(row)
}

async function ownerRows(owner: string, recoverStale = false) {
  let recovered = false
  const records = await transaction<Row[]>('records', (store, result) => {
    const request = store.index('owner').getAll(owner)
    request.onsuccess = () => {
      const rows: Row[] = request.result
      if (recoverStale) {
        for (const row of rows) {
          if (row.active && Date.now() - row.heartbeat! >= leaseMs) {
            recover(store, row)
            recovered = true
          }
        }
      }
      result(rows)
    }
  })
  if (recovered) notifyLocal()
  return records
}

export const indexedSessions: SessionRepository = {
  async begin(record, owner = guestOwner) {
    let recovered = false
    await transaction<void>('records', store => {
      const request = store.index('active').get('simulator')
      request.onsuccess = () => {
        const current: Row | undefined = request.result
        if (current && Date.now() - current.heartbeat! >= leaseMs) {
          recover(store, current)
          recovered = true
        }
        store.add({ ...record, owner, active: 'simulator', heartbeat: Date.now() })
      }
    })
    if (recovered) notifyLocal()
  },
  async checkpoint(record, owner = guestOwner) {
    await transaction<void>('records', store => {
      const request = store.get([owner, record.id])
      request.onsuccess = () => {
        const row: Row | undefined = request.result
        if (!row?.active) {
          // A late terminal write can refine the recovered row without undoing its saved status.
          if (row?.recovered && record.reason) { store.put({ ...record, owner, saved: true }); return }
          if (row?.reason && row.reason === record.reason) return
          store.transaction.abort()
          return
        }
        store.put(record.reason ? { ...record, owner } : { ...record, owner, active: 'simulator', heartbeat: Date.now() })
      }
    })
    if (record.reason) notifyLocal()
  },
  async save(id, owner = guestOwner) {
    await transaction<void>('records', store => {
      const request = store.get([owner, id])
      request.onsuccess = () => {
        const row: Row | undefined = request.result
        if (!row?.reason) { store.transaction.abort(); return }
        store.put({ ...row, saved: true })
      }
    })
    notifyLocal()
  },
  async list(owner = guestOwner) {
    const rows = await ownerRows(owner, true)
    return rows.filter(row => row.reason).sort((a, b) => b.startedAt - a.startedAt)
  },
}

export async function associateGuestRecords(owner: string, ids: string[], signal: AbortSignal) {
  if (owner === guestOwner) throw new Error('Sign in to associate records.')
  await transaction<void>('records', store => {
    for (const id of new Set(ids)) {
      const request = store.get([guestOwner, id])
      request.onsuccess = () => {
        const row: Row | undefined = request.result
        if (!row?.saved || !row.reason || row.active) { store.transaction.abort(); return }
        // add aborts the entire move on a collision, so neither variant is lost.
        store.add({ ...row, owner, sync: undefined, recovered: undefined })
        store.delete([guestOwner, id])
      }
    }
  }, signal)
  notifyLocal()
}

export async function localSyncRecords(owner: string) {
  const finished = (await ownerRows(owner, true)).filter(row => row.saved && row.reason && !row.active)
  return {
    pending: finished.filter(row => !row.sync),
    conflicts: finished.filter(row => row.sync === 'conflict').length,
  }
}

export function getSyncPreferences(owner: string) {
  return transaction<SyncPreferences>('sync', (store, result) => {
    const request = store.get(owner)
    request.onsuccess = () => result(request.result ?? { enabled: false, lastSuccess: null })
  })
}

export function updateSyncPreferences(owner: string, update: Partial<SyncPreferences>, signal: AbortSignal) {
  return transaction<void>('sync', store => {
    const request = store.get(owner)
    request.onsuccess = () => store.put({ enabled: false, lastSuccess: null, ...request.result, ...update }, owner)
  }, signal)
}

export function mergeCloudRecords(
  owner: string,
  records: SessionRecord[],
  equal: (local: SessionRecord, remote: SessionRecord) => boolean,
  signal: AbortSignal,
) {
  return transaction<void>('records', store => {
    for (const remote of records) {
      const request = store.get([owner, remote.id])
      request.onsuccess = () => {
        const local: Row | undefined = request.result
        if (!local) store.add({ ...remote, owner, sync: 'synced' })
        else if (!local.active && local.saved) {
          const sync = equal(local, remote) ? 'synced' : 'conflict'
          if (local.sync !== sync) store.put({ ...local, sync })
        }
      }
    }
  }, signal)
}
