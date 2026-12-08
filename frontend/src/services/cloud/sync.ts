import { useSyncExternalStore } from 'react'
import { accountScope, subscribeAuth } from './auth'
import { cloudForToken } from './client'
import { fromCloud, toCloud } from './schema'
import { getSyncPreferences, localSyncRecords, mergeCloudRecords, subscribeLocal, updateSyncPreferences } from '../storage/indexedSessions'

type SyncStatus = {
  owner: string | null
  enabled: boolean
  loading: boolean
  offline: boolean
  running: boolean
  lastSuccess: number | null
  pending: number
  conflicts: number
  error: string
}
const blank = (owner: string | null): SyncStatus => ({
  owner, enabled: false, loading: !!owner, offline: !navigator.onLine, running: false,
  lastSuccess: null, pending: 0, conflicts: 0, error: '',
})
let status = blank(null)
let run: AbortController | null = null
let rerun = false
let revision = 0
const listeners = new Set<() => void>()
const preferences = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('glove-sync-preferences')

function publish(change: Partial<SyncStatus>) {
  status = { ...status, ...change }
  for (const listener of listeners) listener()
}
export const syncSnapshot = () => status
export function useCloudSync() {
  return useSyncExternalStore(listener => {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  }, syncSnapshot)
}

async function refresh(automatic: 'always' | 'pending' | 'never') {
  const account = accountScope()
  const request = ++revision
  if (!account) return
  try {
    const [setting, records] = await Promise.all([getSyncPreferences(account.owner), localSyncRecords(account.owner)])
    if (account.signal.aborted || request !== revision) return
    if (!setting.enabled) run?.abort()
    publish({ ...setting, loading: false, pending: records.pending.length, conflicts: records.conflicts })
    if (setting.enabled && (automatic === 'always' || (automatic === 'pending' && records.pending.length))) {
      if (run && !run.signal.aborted) rerun = true
      else void syncNow()
    }
  } catch {
    if (account.signal.aborted || request !== revision) return
    publish({ loading: false, error: 'Local sync data could not be read. Try again.' })
  }
}

subscribeAuth(() => {
  const owner = accountScope()?.owner ?? null
  if (owner === status.owner) return
  run?.abort()
  run = null
  rerun = false
  publish(blank(owner))
  void refresh('always')
})
subscribeLocal(() => { void refresh('pending') })
preferences?.addEventListener('message', event => {
  if (event.data === status.owner) void refresh('always')
})
window.addEventListener('online', () => { publish({ offline: false }); void refresh('always') })
window.addEventListener('offline', () => { run?.abort(); publish({ offline: true }) })

export async function setCloudSync(enabled: boolean) {
  const account = accountScope()
  if (!account) return
  if (!enabled) { rerun = false; run?.abort() }
  try {
    await updateSyncPreferences(account.owner, { enabled }, account.signal)
    if (account.signal.aborted) return
    publish({ enabled, error: '' })
    preferences?.postMessage(account.owner)
    await refresh(enabled ? 'always' : 'never')
  } catch {
    if (!account.signal.aborted) publish({ error: 'Cloud sync preference could not be saved. Try again.' })
  }
}

export async function syncNow() {
  const account = accountScope()
  if (!account || !status.enabled || !navigator.onLine || (run && !run.signal.aborted)) return
  const work = new AbortController()
  run = work
  const { signal } = work
  // Keep the operation cancellable on Safari and bound a stalled synchronization.
  const timer = setTimeout(() => work.abort(new DOMException('Sync timed out.', 'TimeoutError')), 30000)
  const cloud = cloudForToken(account.token)
  const batchSize = 100
  publish({ running: true, error: '' })
  try {
    const { pending } = await localSyncRecords(account.owner)
    for (let index = 0; index < pending.length; index += batchSize) {
      signal.throwIfAborted()
      const { error } = await cloud.from('session_records')
        .upsert(pending.slice(index, index + batchSize).map(row => toCloud(account.owner, row)),
          { onConflict: 'owner_id,session_id', ignoreDuplicates: true })
        .abortSignal(signal)
      if (error) throw error
    }
    let cursor = ''
    for (;;) {
      signal.throwIfAborted()
      const query = cloud.from('session_records').select('*').eq('owner_id', account.owner)
        .order('session_id').limit(batchSize).abortSignal(signal)
      if (cursor) query.gt('session_id', cursor)
      const { data, error } = await query
      if (error) throw error
      signal.throwIfAborted()
      const records = data.map(row => {
        if (row.owner_id !== account.owner) throw new Error('Unexpected cloud record owner.')
        return fromCloud(row)
      })
      await mergeCloudRecords(account.owner, records, (a, b) =>
        JSON.stringify(toCloud(account.owner, a)) === JSON.stringify(toCloud(account.owner, b)), signal)
      if (data.length < batchSize) break
      cursor = data[data.length - 1].session_id
    }
    await updateSyncPreferences(account.owner, { lastSuccess: Date.now() }, signal)
  } catch (error) {
    if (!account.signal.aborted && (!signal.aborted || signal.reason?.name === 'TimeoutError')) {
      const expired = (error as { code?: string })?.code === 'PGRST301'
      publish({ error: expired ? 'Cloud sign-in expired. Try again after the session refreshes, or log in again.'
        : 'Cloud sync failed. Local records are available. Try Sync now again.' })
    }
  } finally {
    clearTimeout(timer)
    if (run === work) {
      run = null
      publish({ running: false })
      const again = rerun
      rerun = false
      await refresh(again ? 'pending' : 'never')
    }
  }
}
