import type { SessionRecord, SessionRepository } from '../session/record'

// A unique index arbitrates simultaneous starts across documents, including on LAN HTTP.
type Row = SessionRecord & { active?: 'simulator'; heartbeat?: number; recovered?: boolean }
const leaseMs = 5000

async function transaction<T>(work: (store: IDBObjectStore, result: (value: T) => void) => void): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('glove-companion', 1)
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore('sessions', { keyPath: 'id' })
      store.createIndex('active', 'active', { unique: true })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('sessions', 'readwrite')
      let result: T
      tx.oncomplete = () => resolve(result)
      tx.onabort = () => reject(tx.error ?? new Error('Session write was rejected.'))
      work(tx.objectStore('sessions'), value => { result = value })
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

export const indexedSessions: SessionRepository = {
  begin(record) {
    return transaction<void>(store => {
      const request = store.index('active').get('simulator')
      request.onsuccess = () => {
        const current: Row | undefined = request.result
        if (current && Date.now() - current.heartbeat! >= leaseMs) recover(store, current)
        store.add({ ...record, active: 'simulator', heartbeat: Date.now() })
      }
    })
  },
  checkpoint(record) {
    return transaction<void>(store => {
      const request = store.get(record.id)
      request.onsuccess = () => {
        const row: Row | undefined = request.result
        if (!row || !row.active) {
          // A delayed terminal write can refine a recovered checkpoint for its own ID.
          if (row?.recovered && record.reason) { store.put(record); return }
          if (row?.reason && row.reason === record.reason) return
          store.transaction.abort()
          return
        }
        store.put(record.reason ? record : { ...record, active: 'simulator', heartbeat: Date.now() })
      }
    })
  },
  save(id) {
    return transaction<void>(store => {
      const request = store.get(id)
      request.onsuccess = () => {
        const row: Row | undefined = request.result
        if (!row?.reason) { store.transaction.abort(); return }
        store.put({ ...row, saved: true })
      }
    })
  },
  list() {
    return transaction<SessionRecord[]>((store, result) => {
      const request = store.getAll()
      request.onsuccess = () => {
        const rows: Row[] = request.result
        for (const row of rows) {
          if (row.active && Date.now() - row.heartbeat! >= leaseMs) recover(store, row)
        }
        result(rows.filter(row => row.reason).sort((a, b) => b.startedAt - a.startedAt))
      }
    })
  },
}
