import { useEffect, useSyncExternalStore } from 'react'
import { SimulatedDevice } from '../services/device/simulator'
import { SessionController } from '../services/session/controller'
import type { SessionRecord } from '../services/session/record'
import { indexedSessions } from '../services/storage/indexedSessions'

export const simulator = new SimulatedDevice()
export const controller = new SessionController(simulator, indexedSessions)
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
export async function refreshRecords() {
  const request = ++revision
  try {
    const records = await indexedSessions.list()
    if (request !== revision) return
    catalog = { records, loading: false, error: '' }
  } catch {
    if (request !== revision) return
    catalog = { ...catalog, loading: false, error: 'Local history could not be read. Check browser storage and retry.' }
  }
  for (const listener of listeners) listener()
}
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
