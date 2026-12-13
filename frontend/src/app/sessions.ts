import { useEffect, useSyncExternalStore } from 'react'
import { SimulatedDevice } from '../services/device/simulator'
import { SessionController } from '../services/session/controller'
import type { SessionRecord } from '../services/session/record'
import { indexedSessions, subscribeLocal } from '../services/storage/indexedSessions'
import { currentOwner, subscribeAuth } from '../services/cloud/auth'

export const simulator = new SimulatedDevice()
export const controller = new SessionController(simulator, indexedSessions, currentOwner)
export const useSession = () => useSyncExternalStore(controller.subscribe, controller.snapshot)
const interrupt = () => controller.interrupt()
window.addEventListener('pagehide', interrupt)
const visibility = () => { if (document.hidden) interrupt() }
document.addEventListener('visibilitychange', visibility)
if (import.meta.hot) import.meta.hot.dispose(() => {
  interrupt()
  window.removeEventListener('pagehide', interrupt)
  document.removeEventListener('visibilitychange', visibility)
})

let catalog: { records: SessionRecord[]; loading: boolean; error: string } = { records: [], loading: true, error: '' }
const listeners = new Set<() => void>()
let revision = 0
let owner = currentOwner()
function updateCatalog(next: typeof catalog) {
  catalog = next
  for (const listener of listeners) listener()
}
export async function refreshRecords() {
  const request = ++revision
  try {
    const records = await indexedSessions.list(owner)
    if (request !== revision) return
    updateCatalog({ records, loading: false, error: '' })
  } catch {
    if (request !== revision) return
    updateCatalog({ ...catalog, loading: false, error: 'Local history could not be read. Check browser storage and retry.' })
  }
}
subscribeAuth(() => {
  const next = currentOwner()
  if (next === owner) return
  owner = next
  updateCatalog({ records: [], loading: true, error: '' })
  void refreshRecords()
})
subscribeLocal(() => { void refreshRecords() })
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export function useRecords() {
  useEffect(() => {
    void refreshRecords()
    const timer = setInterval(refreshRecords, 2000)
    return () => clearInterval(timer)
  }, [])
  return useSyncExternalStore(subscribe, () => catalog)
}
