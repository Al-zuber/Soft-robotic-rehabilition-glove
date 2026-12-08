import { useSyncExternalStore } from 'react'

let pending = 0
const listeners = new Set<() => void>()
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export const hasPendingAppWork = () => pending > 0
export const usePendingAppWork = () => useSyncExternalStore(subscribe, hasPendingAppWork)

export async function duringAppWork<T>(work: () => Promise<T>): Promise<T> {
  pending++
  for (const listener of listeners) listener()
  try { return await work() }
  finally {
    pending--
    for (const listener of listeners) listener()
  }
}
