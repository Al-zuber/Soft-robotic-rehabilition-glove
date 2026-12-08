/* global self */
import { PrecacheController } from 'workbox-precaching'

const worker = globalThis.self
const cacheName = 'regrip-shell-v1'
const precache = new PrecacheController({
  cacheName,
  plugins: [{
    requestWillFetch({ request }) {
      return new globalThis.Request(request, { credentials: 'omit' })
    },
    cacheWillUpdate({ response }) {
      return response.ok && !response.redirected ? response : null
    },
  }],
})
precache.addToCacheList(self.__WB_MANIFEST)

const routes = /^\/(?:device|exercise(?:\/(?:session|summary)\/[\w-]+)?|history(?:\/[\w-]+)?|settings(?:\/(?:login|signup|reset|confirm|update-password))?)?\/?$/
const callbackRoutes = /^\/settings\/(?:confirm|update-password)\/?$/
const callbackParams = ['code', 'sb_flow_id', 'token', 'token_hash', 'access_token', 'refresh_token', 'error', 'error_code', 'error_description']
const fetch = globalThis.fetch.bind(globalThis)

async function cacheComplete() {
  const matches = await Promise.all(precache.getCachedURLs().map(url => precache.matchPrecache(url)))
  return matches.length > 0 && matches.every(Boolean)
}

worker.addEventListener('install', event => {
  event.waitUntil((async () => {
    await precache.install(event)
    if (!await cacheComplete()) throw new Error('The ReGrip app shell is incomplete.')
  })())
})

worker.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await precache.activate(event)
    const keys = await globalThis.caches.keys()
    await Promise.all(keys.filter(key => key.startsWith('regrip-shell-') && key !== cacheName)
      .map(key => globalThis.caches.delete(key)))
    await worker.clients.claim()
  })())
})

worker.addEventListener('fetch', event => {
  const { request } = event
  const url = new globalThis.URL(request.url)
  if (request.method !== 'GET' || url.origin !== worker.location.origin || request.headers.has('authorization')) return
  if (request.mode === 'navigate') {
    if (callbackRoutes.test(url.pathname) || callbackParams.some(key => url.searchParams.has(key))) {
      // Keep the original path and query on the network. Never write its response to a cache.
      event.respondWith(fetch(request, { cache: 'no-store' }).catch(() =>
        new globalThis.Response('Connect to the internet, then reopen your ReGrip email link.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
        })))
    } else if (routes.test(url.pathname)) {
      event.respondWith(precache.matchPrecache('/index.html').then(response => response ?? fetch(request)))
    }
  } else if (!url.search && precache.getCacheKeyForURL(url.href)) {
    event.respondWith(precache.matchPrecache(url.href).then(response => response ?? fetch(request)))
  }
})

worker.addEventListener('message', event => {
  if (event.data === 'REGRIP_ACTIVATE_UPDATE') event.waitUntil(worker.skipWaiting())
  if (event.data === 'REGRIP_CHECK_CACHE' && event.ports[0]) {
    event.waitUntil(cacheComplete().then(ready => event.ports[0].postMessage(ready)))
  }
})
