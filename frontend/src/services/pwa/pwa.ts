import { useSyncExternalStore } from 'react'

interface InstallEvent extends Event {
  prompt(): Promise<unknown>
}

type OfflineState = 'preparing' | 'ready' | 'unavailable' | 'unsupported' | 'development'
type UpdateState = 'waiting' | 'activating' | 'reload' | null

const standalone = matchMedia('(display-mode: standalone)')
const isInstalled = () => standalone.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
function serviceWorkers() {
  if (!import.meta.env.PROD || !window.isSecureContext) return null
  try { return navigator.serviceWorker ?? null }
  catch { return null }
}
const worker = serviceWorkers()
const listeners = new Set<() => void>()
let registration: ServiceWorkerRegistration | undefined
let prompt: InstallEvent | null = null
let controller = worker?.controller ?? null
let snapshot = {
  installed: isInstalled(), canInstall: false, online: navigator.onLine,
  offline: (worker ? 'preparing' : import.meta.env.DEV ? 'development' : 'unsupported') as OfflineState,
  update: null as UpdateState,
}
let versionCheck = 0

function publish(change: Partial<typeof snapshot>) {
  snapshot = { ...snapshot, ...change }
  for (const listener of listeners) listener()
}
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export const usePwa = () => useSyncExternalStore(subscribe, () => snapshot)

function checkCache() {
  const active = worker?.controller
  if (!active) return
  const check = ++versionCheck
  const channel = new MessageChannel()
  const finish = (ready: boolean) => {
    clearTimeout(timer)
    channel.port1.close()
    if (check === versionCheck) publish({ offline: ready ? 'ready' : 'unavailable' })
  }
  const timer = setTimeout(() => finish(false), 5000)
  channel.port1.onmessage = event => finish(event.data === true)
  try { active.postMessage('REGRIP_CHECK_CACHE', [channel.port2]) }
  catch { finish(false) }
}

function checkForUpdates() {
  if (navigator.onLine && registration) void registration.update().catch(() => {})
  checkCache()
}

export async function installReGrip() {
  const request = prompt
  if (!request) return
  prompt = null
  publish({ canInstall: false })
  try { await request.prompt() } catch { /* The browser menu remains available. */ }
}

export function applyUpdate() {
  if (snapshot.update === 'reload') { location.reload(); return }
  const waiting = registration?.waiting
  if (!waiting) return
  publish({ update: 'activating' })
  waiting.postMessage('REGRIP_ACTIVATE_UPDATE')
  waiting.addEventListener('statechange', () => {
    if (waiting.state === 'redundant' && snapshot.update === 'activating') {
      publish({ update: 'waiting' })
    }
  })
}

window.addEventListener('online', () => { publish({ online: true }); checkForUpdates() })
window.addEventListener('offline', () => publish({ online: false }))

if (worker) {
  standalone.addEventListener('change', () => publish({ installed: isInstalled() }))
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    prompt = event as InstallEvent
    publish({ canInstall: true })
  })
  window.addEventListener('appinstalled', () => {
    prompt = null
    publish({ installed: true, canInstall: false })
  })
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkForUpdates()
  })
  worker.addEventListener('controllerchange', () => {
    if (controller && worker.controller !== controller) publish({ update: 'reload' })
    controller = worker.controller
    checkCache()
  })

  checkCache()
  void worker.register('/sw.js', { updateViaCache: 'none' }).then(result => {
    registration = result
    if (result.waiting && worker.controller) publish({ update: 'waiting' })
    function observe(installing: ServiceWorker) {
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && result.waiting && worker?.controller) publish({ update: 'waiting' })
        if (installing.state === 'redundant' && !worker?.controller) publish({ offline: 'unavailable' })
      })
    }
    if (result.installing) observe(result.installing)
    result.addEventListener('updatefound', () => { if (result.installing) observe(result.installing) })
    checkCache()
  }).catch(() => {
    if (worker.controller) checkCache()
    else publish({ offline: 'unavailable' })
  })
}
