import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { mkdtemp, readFile, realpath, rm, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { basename, dirname, extname, join, resolve, sep } from 'node:path'
import process from 'node:process'
import { after, before, test } from 'node:test'
import { URL } from 'node:url'
import { chromium } from 'playwright-core'
import { build } from 'vite'

const vercel = JSON.parse(await readFile('vercel.json', 'utf8'))
const chrome = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }
const accountA = { id: '10000000-0000-4000-8000-000000000001', email: 'first@example.test' }
const accountB = { id: '10000000-0000-4000-8000-000000000002', email: 'second@example.test' }
const expiry = Math.floor(Date.now() / 1000) + 3600
const b64 = data => Buffer.from(JSON.stringify(data)).toString('base64url')
const token = user => b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub: user.id, exp: expiry }) + '.Zml4dHVyZQ'
const cloudRows = new Map()
const uncaught = []
let temp, browser, guestBuild, hostedBuild, nextBuild, cloud
const servers = []

before(async () => {
  temp = await mkdtemp(join(tmpdir(), 'regrip-pwa-'))
  cloud = await listen(testSupabase)
  guestBuild = await production('guest', '')
  hostedBuild = await production('hosted', cloud.origin)
  nextBuild = await production('next', cloud.origin)
  browser = await chromium.launch(chrome)
})

after(async () => {
  await browser?.close()
  await Promise.all(servers.map(server => new Promise(resolve => {
    server.close(resolve)
    server.closeAllConnections()
  })))
  if (temp) {
    const resolved = await realpath(temp)
    if (dirname(resolved) === await realpath(tmpdir()) && basename(resolved).startsWith('regrip-pwa-')) {
      await rm(resolved, { recursive: true, force: true })
    }
  }
  assert.deepEqual(uncaught, [], 'Uncaught browser errors')
})

async function production(name, endpoint) {
  const outDir = join(temp, name)
  await build({
    logLevel: 'error',
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(endpoint),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(endpoint ? 'sb_publishable_pwa_fixture' : ''),
    },
    build: { outDir, emptyOutDir: true },
    plugins: [{
      name: 'identify-test-build',
      transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'test-build', content: name }, injectTo: 'head' }],
    }],
  })
  return outDir
}

async function listen(handler) {
  const server = createServer((request, response) => {
    Promise.resolve(handler(request, response)).catch(() => { response.writeHead(500).end() })
  })
  servers.push(server)
  await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', resolve).once('error', reject))
  return { origin: 'http://127.0.0.1:' + server.address().port }
}

function matches(source, pathname) {
  // The Vercel configuration uses named path segments with optional segment regexes.
  const pattern = source.replace(/:\w+(?:\(([^)]+)\))?/g, (_match, group) => '(' + (group ?? '[^/]+') + ')')
  return new RegExp('^' + pattern + '/?$').test(pathname)
}

async function preview(initial) {
  let dist = initial
  let workerGate
  const urls = []
  const mime = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
    '.png': 'image/png', '.webmanifest': 'application/manifest+json' }
  const app = await listen(async (request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1')
    urls.push(url.pathname + url.search)
    if (url.pathname === '/sw.js' && workerGate) await workerGate
    const pathname = url.pathname === '/' ? '/index.html' : url.pathname
    const rewrite = vercel.rewrites.find(rule => matches(rule.source, pathname))
    const file = resolve(dist, '.' + (rewrite?.destination ?? pathname))
    const exists = file.startsWith(resolve(dist) + sep) && await stat(file).then(item => item.isFile(), () => false)
    if (!exists) { response.writeHead(404, { 'Content-Type': 'text/plain' }).end('Missing file'); return }
    const headers = Object.fromEntries(vercel.headers.filter(rule => matches(rule.source, url.pathname))
      .flatMap(rule => rule.headers.map(header => [header.key, header.value])))
    const bytes = await readFile(file)
    response.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream', ...headers }).end(bytes)
  })
  return {
    ...app, urls,
    useBuild: next => { dist = next },
    holdWorker() {
      let release
      workerGate = new Promise(resolve => { release = resolve })
      return () => { workerGate = undefined; release() }
    },
  }
}

function sendJson(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json' }).end(body === undefined ? undefined : JSON.stringify(body))
}

async function testSupabase(request, response) {
  response.setHeader('Access-Control-Allow-Origin', '*')
  response.setHeader('Access-Control-Allow-Headers', '*')
  response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  if (request.method === 'OPTIONS') { response.writeHead(204).end(); return }
  const url = new URL(request.url, 'http://127.0.0.1')
  const chunks = []
  for await (const chunk of request) chunks.push(chunk)
  const body = chunks.length ? JSON.parse(Buffer.concat(chunks)) : null
  if (url.pathname === '/auth/v1/token') {
    const user = [accountA, accountB].find(candidate => candidate.email === body?.email)
    if (!user || body.password !== 'fixture-password') {
      sendJson(response, 400, { error_code: 'invalid_credentials', message: 'Invalid credentials' })
      return
    }
    sendJson(response, 200, { access_token: token(user), refresh_token: 'fixture-refresh-' + user.id,
      token_type: 'bearer', expires_in: 3600, user: { ...user, aud: 'authenticated', app_metadata: {}, user_metadata: {} } })
    return
  }
  if (url.pathname === '/auth/v1/logout') { response.writeHead(204).end(); return }
  const owner = [accountA, accountB].find(candidate => request.headers.authorization === 'Bearer ' + token(candidate))
  if (url.pathname !== '/rest/v1/session_records' || !owner) { sendJson(response, 403, { code: '42501' }); return }
  if (request.method === 'POST') {
    for (const row of body) {
      assert.equal(row.owner_id, owner.id)
      const key = owner.id + row.session_id
      if (!cloudRows.has(key)) cloudRows.set(key, row)
    }
    response.writeHead(201).end()
    return
  }
  assert.equal(url.searchParams.get('owner_id'), 'eq.' + owner.id)
  sendJson(response, 200, [...cloudRows.values()].filter(row => row.owner_id === owner.id)
    .sort((a, b) => a.session_id.localeCompare(b.session_id)))
}

const button = (page, name) => page.getByRole('button', { name, exact: true })
const heading = (page, name) => page.getByRole('heading', { name, exact: true }).waitFor()
const visible = (page, value) => page.getByText(value, { exact: typeof value === 'string' }).waitFor()
const tab = (page, name) => page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name, exact: true }).click()

function inspectPage(page) {
  page.on('pageerror', error => uncaught.push(error.message))
  page.setDefaultTimeout(20000)
  return page
}
async function newPage(t, options = {}) {
  const context = await browser.newContext(options)
  t.after(() => context.close())
  return { context, page: inspectPage(await context.newPage()) }
}
async function cached(page, origin) {
  await page.goto(origin + '/settings')
  await visible(page, 'Ready for offline use on this device.')
  assert.equal(await page.evaluate(() => globalThis.navigator.serviceWorker.controller?.state), 'activated')
}
async function runExercise(page) {
  await tab(page, 'Exercise')
  await page.getByLabel('Repetition target').fill('30')
  await button(page, 'Start simulation').click()
  await visible(page, 'Running')
}
async function saveExercise(page) {
  await button(page, 'Stop').click()
  await heading(page, 'Session summary')
  await button(page, 'Save session').click()
  await heading(page, 'History')
  const row = page.getByRole('link', { name: /Simulated open and close/ }).first()
  await row.waitFor()
  return row.getAttribute('href')
}
async function signIn(page, origin, user) {
  await page.goto(origin + '/settings/login')
  await page.getByLabel('Email address').fill(user.email)
  await page.getByLabel('Password', { exact: true }).fill('fixture-password')
  await button(page, 'Log in').click()
  await visible(page, user.email)
}
async function cacheUrls(page) {
  return page.evaluate(async () => {
    const { caches } = globalThis
    const names = await caches.keys()
    const lists = await Promise.all(names.filter(name => name.startsWith('regrip-shell-'))
      .map(async name => (await (await caches.open(name)).keys()).map(request => request.url)))
    return lists.flat()
  })
}

test('production manifest, decoded icons, Vercel routes, static responses and responsive layouts', async t => {
  const { context, page } = await newPage(t)
  const app = await preview(guestBuild)
  for (const path of ['/', '/device', '/exercise', '/history', '/history/progress', '/history/example-id',
    '/exercise/session/example-id', '/exercise/summary/example-id', '/settings', '/settings/login',
    '/settings/signup', '/settings/reset', '/settings/confirm', '/settings/update-password']) {
    const response = await context.request.get(app.origin + path)
    assert.equal(response.status(), 200, path)
    assert.match(await response.text(), /<title>ReGrip \| Team 05<\/title>/, path)
  }
  const worker = await context.request.get(app.origin + '/sw.js')
  assert.match(worker.headers()['content-type'], /javascript/)
  assert.match(worker.headers()['cache-control'], /no-cache/)
  assert.equal((await context.request.get(app.origin + '/assets/missing.js')).status(), 404)
  assert.equal((await context.request.get(app.origin + '/icons/missing.png')).status(), 404)
  const manifestResponse = await context.request.get(app.origin + '/manifest.webmanifest')
  assert.match(manifestResponse.headers()['content-type'], /manifest\+json/)
  const manifest = await manifestResponse.json()
  assert.deepEqual([manifest.name, manifest.short_name, manifest.id, manifest.start_url, manifest.scope, manifest.display],
    ['ReGrip', 'ReGrip', '/', '/', '/', 'standalone'])
  assert.match(manifest.description, /Team 05/)
  assert.equal(manifest.theme_color, '#f5f8f7')
  assert.equal(manifest.background_color, '#f5f8f7')
  assert.deepEqual(manifest.icons.map(icon => [icon.sizes, icon.purpose]),
    [['192x192', 'any'], ['512x512', 'any'], ['512x512', 'maskable']])

  const releaseWorker = app.holdWorker()
  try {
    await page.goto(app.origin + '/settings')
    await visible(page, /Preparing offline access/)
    assert.equal(await page.getByText('Ready for offline use on this device.').count(), 0)
  } finally { releaseWorker() }
  await visible(page, 'Ready for offline use on this device.')
  await visible(page, /Account services are unavailable/)
  const icons = [...manifest.icons, { src: '/icons/apple-touch-icon.png', sizes: '180x180' },
    { src: '/icons/favicon-32.png', sizes: '32x32' }]
  for (const icon of icons) {
    const dimensions = await page.evaluate(async src => {
      const { createImageBitmap, fetch } = globalThis
      const response = await fetch(src)
      if (response.headers.get('content-type') !== 'image/png') return []
      const image = await createImageBitmap(await response.blob())
      return [image.width, image.height]
    }, icon.src)
    assert.deepEqual(dimensions, icon.sizes.split('x').map(Number))
  }
  const urls = await cacheUrls(page)
  assert.ok(urls.some(url => /\/assets\/supabase-.*\.js$/.test(url)))
  const appBundle = urls.find(url => /\/assets\/index-.*\.js$/.test(url))
  assert.match((await context.request.get(appBundle)).headers()['cache-control'], /immutable/)
  const checkLayout = async () => {
    for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [1440, 900], [844, 390]]) {
      await page.setViewportSize({ width, height })
      assert.ok(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth))
    }
  }
  await checkLayout()
  await page.goto(app.origin + '/settings/login')
  await heading(page, 'Log in')
  await checkLayout()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByLabel('Email address').focus()
  assert.equal(await page.getByRole('navigation', { name: 'Main navigation' }).isVisible(), false)
})

test('offline guest startup, save, direct History and Progress navigation and persistent browser restart', async t => {
  const app = await preview(guestBuild)
  const profile = join(temp, 'chrome-profile')
  let context = await chromium.launchPersistentContext(profile, chrome)
  t.after(async () => { await context?.close() })
  let page = inspectPage(await context.newPage())
  await cached(page, app.origin)
  await context.setOffline(true)
  await page.reload()
  await visible(page, 'Guest mode')
  await runExercise(page)
  const details = await saveExercise(page)
  await page.goto(app.origin + details)
  await heading(page, 'Session details')
  await page.goto(app.origin + '/history/progress')
  await heading(page, 'Sessions per day')
  await context.close()
  context = await chromium.launchPersistentContext(profile, { ...chrome, offline: true })
  page = inspectPage(await context.newPage())
  await page.goto(app.origin + details)
  await heading(page, 'Session details')
  await visible(page, 'Stopped manually')
  await tab(page, 'Settings')
  await visible(page, 'Ready for offline use on this device.')
})

test('offline account history stays isolated, reconnect uploads, and private and callback requests bypass caches', async t => {
  const { context, page } = await newPage(t)
  const app = await preview(hostedBuild)
  await cached(page, app.origin)
  await signIn(page, app.origin, accountA)
  await button(page, 'Enable sync').click()
  await visible(page, /Last successful sync: (?!Never).+/)
  await context.setOffline(true)
  await page.reload()
  await visible(page, accountA.email)
  await runExercise(page)
  const details = await saveExercise(page)
  const sessionId = details.split('/').at(-1)
  await page.goto(app.origin + details)
  await heading(page, 'Session details')
  await page.goto(app.origin + '/settings/reset')
  await visible(page, 'Connect to the internet to make an account request.')
  assert.equal(await button(page, 'Send reset link').isEnabled(), false)
  assert.equal(cloudRows.has(accountA.id + sessionId), false)
  await context.setOffline(false)
  await tab(page, 'Settings')
  await visible(page, 'Pending uploads: 0')
  await page.waitForFunction(() => globalThis.document.body.textContent.includes('Last successful sync:') &&
    !globalThis.document.body.textContent.includes('Synchronizing…'))
  assert.equal(cloudRows.get(accountA.id + sessionId)?.session_id, sessionId)

  const callback = '/settings/confirm?error=access_denied&code=fixture-code'
  const response = await page.goto(app.origin + callback)
  assert.equal(response.headers()['cache-control'], 'no-store')
  assert.ok(app.urls.includes(callback), 'The production server received the full callback query')
  await visible(page, /This email link is invalid/)
  assert.equal(new URL(page.url()).search, '')

  await button(await settings(page, app.origin), 'Sign out').click()
  await visible(page, 'Guest mode')
  await signIn(page, app.origin, accountB)
  await context.setOffline(true)
  await page.goto(app.origin + details)
  await heading(page, 'Session unavailable')
  await page.goto(app.origin + callback)
  await visible(page, 'Connect to the internet, then reopen your ReGrip email link.')
  const urls = await cacheUrls(page)
  assert.ok(urls.every(url => new URL(url).origin === app.origin))
  assert.ok(urls.every(url => !/\/auth\/|\/rest\/|\/settings\/confirm|fixture-code|error=/.test(url)))
})

async function settings(page, origin) {
  await page.goto(origin + '/settings')
  return page
}

test('a waiting worker defers during exercise and explicit update preserves records and account', async t => {
  const { page } = await newPage(t)
  const app = await preview(hostedBuild)
  await cached(page, app.origin)
  await signIn(page, app.origin, accountA)
  const registrationBefore = await cacheUrls(page)
  await page.evaluate(async () => {
    const { caches } = globalThis
    await caches.open('unrelated-test-cache')
    await caches.open('regrip-shell-obsolete')
  })
  await runExercise(page)
  app.useBuild(nextBuild)
  await page.evaluate(async () => (await globalThis.navigator.serviceWorker.ready).update())
  await visible(page, 'Finish your exercise before updating.')
  assert.equal(await button(page, 'Prepare update').isEnabled(), false)
  await visible(page, 'Running')
  const details = await saveExercise(page)
  await button(page, 'Prepare update').click()
  await button(page, 'Reload ReGrip').waitFor()
  assert.equal(await page.locator('meta[name=test-build]').getAttribute('content'), 'hosted')
  await button(page, 'Reload ReGrip').click()
  await page.waitForFunction(() => globalThis.document.querySelector('meta[name=test-build]')?.content === 'next')
  await page.goto(app.origin + details)
  await heading(page, 'Session details')
  await tab(page, 'Settings')
  await visible(page, accountA.email)
  await visible(page, 'Ready for offline use on this device.')
  const cacheNames = await page.evaluate(() => globalThis.caches.keys())
  assert.ok(cacheNames.includes('unrelated-test-cache'))
  assert.ok(!cacheNames.includes('regrip-shell-obsolete'))
  const afterUpdate = await cacheUrls(page)
  const indexEntries = afterUpdate.filter(url => url.includes('/index.html'))
  assert.equal(indexEntries.length, 1)
  assert.ok(!registrationBefore.includes(indexEntries[0]))
})
