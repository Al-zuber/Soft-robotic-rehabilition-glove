import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import process from 'node:process'
import { after, before, test } from 'node:test'
import { URL } from 'node:url'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const endpoint = 'https://glove-integration.invalid'
const alice = { id: '10000000-0000-4000-8000-000000000001', email: 'alice@example.test' }
const bob = { id: '10000000-0000-4000-8000-000000000002', email: 'bob@example.test' }
const oldId = '1'.repeat(32)
const remoteId = '2'.repeat(32)
const startedAt = Date.UTC(2026, 0, 1)
const expiresAt = Math.floor(Date.now() / 1000) + 3600
const errors = []
let browser, server, base

before(async () => {
  server = await createServer({
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(endpoint),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify('sb_publishable_browser_fixture'),
    },
    server: { host: '127.0.0.1', port: 0, hmr: false }, logLevel: 'error',
  })
  await server.listen()
  base = server.resolvedUrls.local[0]
  browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' })
})

after(async () => {
  await browser?.close()
  await server?.close()
  assert.deepEqual(errors, [], 'Uncaught browser errors')
})

function token(user) {
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url')
  return encode({ alg: 'HS256', typ: 'JWT' }) + '.' +
    encode({ sub: user.id, exp: expiresAt }) + '.Zml4dHVyZQ'
}

function session(user) {
  return { access_token: token(user), refresh_token: 'test-refresh-' + user.id, expires_in: 3600,
    token_type: 'bearer', user: { ...user, aud: 'authenticated', app_metadata: {}, user_metadata: {} } }
}

function remote(owner, id, exercise) {
  return {
    owner_id: owner, session_id: id, exercise, fingers: ['Index'], repetition_target: 4, repetitions: 1,
    started_at: new Date(startedAt).toISOString(), ended_at: new Date(startedAt + 2000).toISOString(),
    elapsed_ms: 2000, mode: 'simulation', reason: 'user_stopped', events: [],
  }
}

// Exercise the real SDK and app against intercepted Auth and PostgREST responses.
// Real server authorization is covered separately by the SQL and live integration suites.
async function fixture(t) {
  const context = await browser.newContext()
  t.after(() => context.close())
  const rows = new Map()
  const requests = []
  const controls = { failAfterInsert: false, hangRead: null, callback: '', password: '', unreachable: false }
  await context.route(endpoint + '/**', async route => {
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    const body = request.postDataJSON()
    const authorization = request.headers().authorization
    const user = [alice, bob].find(person => authorization === 'Bearer ' + token(person))
    const respond = (json, status = 200) => route.fulfill({
      status, ...(json === null ? {} : { json }),
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': '*',
        'access-control-allow-methods': 'GET,POST,PUT,OPTIONS',
        'access-control-expose-headers': 'X-Supabase-Api-Version',
        'x-supabase-api-version': '2024-01-01',
      },
    })
    if (method === 'OPTIONS') return respond(null, 204)
    if (url.pathname === '/auth/v1/signup' || url.pathname === '/auth/v1/recover') {
      controls.callback = url.searchParams.get('redirect_to')
      return respond(url.pathname.endsWith('signup') ? { ...alice, identities: [] } : {})
    }
    if (url.pathname === '/auth/v1/token') {
      if (controls.unreachable) return route.abort('failed')
      if (url.searchParams.get('grant_type') === 'pkce') {
        return body.code_verifier && ['confirm-example', 'recover-example'].includes(body.auth_code)
          ? respond(session(alice)) : respond({ code: 'bad_code_verifier', message: 'Bad verifier' }, 400)
      }
      const person = [alice, bob].find(item => item.email === body.email)
      if (body.password === 'unconfirmed') return respond({ code: 'email_not_confirmed', message: 'Unconfirmed' }, 400)
      return person && body.password === 'correct-password'
        ? respond(session(person)) : respond({ code: 'invalid_credentials', message: 'Invalid credentials' }, 400)
    }
    if (url.pathname === '/auth/v1/logout') return respond(null, 204)
    if (url.pathname === '/auth/v1/user' && method === 'PUT' && user) {
      controls.password = body.password
      return respond(session(user).user)
    }
    if (url.pathname !== '/rest/v1/session_records' || !user) return respond({ code: '42501', message: 'Forbidden' }, 403)
    requests.push({ method, owner: user.id, body })
    if (method === 'POST') {
      for (const row of body) {
        assert.equal(row.owner_id, user.id)
        const key = row.owner_id + row.session_id
        if (!rows.has(key)) rows.set(key, row)
      }
      if (controls.failAfterInsert) return respond({ code: 'XX000', message: 'Response lost after write' }, 500)
      return respond(null, 201)
    }
    assert.equal(url.searchParams.get('owner_id'), 'eq.' + user.id)
    if (controls.hangRead) await controls.hangRead()
    const cursor = url.searchParams.get('session_id')?.slice(3) ?? ''
    const found = [...rows.values()].filter(row => row.owner_id === user.id && row.session_id > cursor)
      .sort((a, b) => a.session_id.localeCompare(b.session_id)).slice(0, Number(url.searchParams.get('limit')))
    await respond(found).catch(() => {}) // An account change can cancel the intercepted request.
  })
  async function pageAt(path) {
    const page = await context.newPage()
    page.on('pageerror', error => errors.push(error.message))
    page.setDefaultTimeout(20000)
    await page.goto(base + path)
    return page
  }
  return { context, rows, requests, controls, pageAt }
}

const text = (page, value) => page.getByText(value, { exact: typeof value === 'string' }).waitFor()
const button = (page, name) => page.getByRole('button', { name, exact: true })
const tab = (page, name) => page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name }).click()

async function credentials(page, user, password = 'correct-password') {
  await page.getByLabel('Email address').fill(user.email)
  await page.getByLabel('Password', { exact: true }).fill(password)
}
async function login(page, user) {
  await page.goto(base + 'settings/login')
  await credentials(page, user)
  await button(page, 'Log in').click()
  await text(page, user.email)
}
async function simulation(page, reps = 30) {
  await tab(page, 'Exercise')
  await page.getByLabel('Repetition target').fill(String(reps))
  await button(page, 'Start simulation').click()
  await text(page, 'Running')
}
async function seedPhaseTwo(context) {
  const page = await context.newPage()
  await page.route(base + 'seed', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }))
  await page.goto(base + 'seed')
  await page.evaluate(({ oldId, startedAt }) => new Promise((resolve, reject) => {
    const request = globalThis.indexedDB.open('glove-companion', 1)
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore('sessions', { keyPath: 'id' })
      store.createIndex('active', 'active', { unique: true })
      store.add({ id: oldId, exercise: 'Phase 2 simulation', fingers: ['Index'], repetitionTarget: 4, repetitions: 1,
        mode: 'simulation', startedAt, endedAt: startedAt + 2000, elapsedMs: 2000, reason: 'user_stopped', events: [], saved: true })
    }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => { request.result.close(); resolve() }
  }), { oldId, startedAt })
  await page.close()
}

test('Auth requests handle invalid credentials, confirmation, restoration, logout and recovery', async t => {
  const { pageAt, controls } = await fixture(t)
  const page = await pageAt('settings/login')
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    assert.ok(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth))
  }
  await credentials(page, alice, 'incorrect')
  await button(page, 'Log in').click()
  await text(page, 'Email or password is incorrect.')
  await credentials(page, alice, 'unconfirmed')
  await button(page, 'Log in').click()
  await text(page, 'Confirm your email using the link in your inbox, then log in.')
  controls.unreachable = true
  await credentials(page, alice)
  await button(page, 'Log in').click()
  await text(page, 'Account service is unreachable. Check your connection and try again.')
  controls.unreachable = false
  await page.getByRole('link', { name: 'Create an account' }).click()
  await credentials(page, alice)
  const signup = page.waitForResponse(response => new URL(response.url()).pathname === '/auth/v1/signup')
  await button(page, 'Create account').click()
  assert.equal((await signup).status(), 200)
  await text(page, /Check your inbox/)
  const confirm = new URL(controls.callback)
  assert.equal(confirm.pathname, '/settings/confirm')
  confirm.searchParams.set('code', 'confirm-example')
  await page.goto(confirm.href)
  await text(page, 'Email confirmed. You are signed in.')
  assert.equal(new URL(page.url()).search, '')
  await page.getByRole('link', { name: 'Open Settings' }).click()
  await text(page, alice.email)
  await page.reload()
  await text(page, alice.email)
  await button(page, 'Sign out').click()
  await text(page, 'Guest mode')
  await page.goto(base + 'settings/reset')
  await page.getByLabel('Email address').fill(alice.email)
  await button(page, 'Send reset link').click()
  await text(page, /If the address has an account/)
  const recover = new URL(controls.callback)
  assert.equal(recover.pathname, '/settings/update-password')
  recover.searchParams.set('code', 'recover-example')
  await page.goto(recover.href)
  await page.getByLabel('New password').fill('new-example-password')
  await button(page, 'Update password').click()
  await text(page, 'Password updated. You are signed in.')
  assert.equal(controls.password, 'new-example-password')
  await page.goto(base + 'settings/update-password?error=access_denied#error_description=secret-detail')
  await text(page, /This email link is invalid/)
  assert.equal(new URL(page.url()).search + new URL(page.url()).hash, '')
  assert.equal(await page.getByText(/secret-detail/).count(), 0)
})

test('migration retains guest rows, association requires consent, and logout/account changes isolate local data across tabs', async t => {
  const { context, pageAt } = await fixture(t)
  await seedPhaseTwo(context)
  const page = await pageAt('history')
  const oldLink = page.getByRole('link', { name: /Phase 2 simulation/ })
  await oldLink.waitFor()
  const oldDetail = await oldLink.getAttribute('href')
  const second = await pageAt('history')
  await login(page, alice)
  await text(second, /No sessions yet/)
  assert.equal(await second.getByRole('link', { name: /Phase 2 simulation/ }).count(), 0)
  await button(page, 'Associate guest records').click()
  await text(page, /Move 1 saved guest session/)
  await button(page, 'Cancel').click()
  await tab(page, 'History')
  assert.equal(await oldLink.count(), 0)
  await tab(page, 'Settings')
  await button(page, 'Associate guest records').click()
  await button(page, 'Move guest sessions').click()
  await text(page, 'Guest sessions moved to this account.')
  await second.getByRole('link', { name: /Phase 2 simulation/ }).waitFor()
  await button(page, 'Associate guest records').click()
  await text(page, 'No saved guest sessions are available to move.')
  await login(page, bob)
  await second.goto(new URL(oldDetail, base).href)
  await text(second, 'Session unavailable')
  await second.goto(base + 'history/progress')
  await text(second, 'No activity to chart yet')
  await button(page, 'Sign out').click()
  await text(page, 'Guest mode')
  await tab(page, 'History')
  await text(page, /No sessions yet/)
  await login(page, alice)
  await tab(page, 'History')
  await oldLink.waitFor()
})

test('owned recording stays local offline, retries idempotently, downloads and retains both conflicting versions', async t => {
  const { context, pageAt, rows, requests, controls } = await fixture(t)
  await seedPhaseTwo(context)
  const page = await pageAt('settings')
  await login(page, alice)
  await button(page, 'Associate guest records').click()
  await button(page, 'Move guest sessions').click()
  await text(page, 'Guest sessions moved to this account.')
  rows.set(alice.id + oldId, remote(alice.id, oldId, 'Cloud variant'))
  rows.set(alice.id + remoteId, remote(alice.id, remoteId, 'Remote simulation'))
  await simulation(page)
  await context.setOffline(true)
  await button(page, 'Stop').click()
  const offlineId = new URL(page.url()).pathname.split('/').at(-1)
  await button(page, 'Save session').click()
  await simulation(page)
  await button(page, 'Stop').click()
  const unsavedId = new URL(page.url()).pathname.split('/').at(-1)
  await tab(page, 'Settings')
  await text(page, 'Offline')
  await text(page, 'Pending uploads: 2')
  await button(page, 'Enable sync').click()
  assert.equal(requests.length, 0)
  controls.failAfterInsert = true
  await context.setOffline(false)
  await text(page, /Cloud sync failed/)
  assert.equal(rows.size, 3)
  assert.equal(rows.get(alice.id + offlineId)?.session_id, offlineId)
  controls.failAfterInsert = false
  await button(page, 'Sync now').click()
  await text(page, 'Pending uploads: 0')
  await text(page, /1 session differs from the cloud/)
  assert.equal(rows.get(alice.id + oldId).exercise, 'Cloud variant')
  assert.equal(rows.has(alice.id + unsavedId), false)
  await tab(page, 'History')
  await page.getByRole('link', { name: /Remote simulation/ }).waitFor()
  await page.getByRole('link', { name: /Phase 2 simulation/ }).waitFor()
  await page.goto(base + 'exercise/summary/' + unsavedId)
  await button(page, 'Save session').click()
  await tab(page, 'Settings')
  await page.waitForFunction(() => !globalThis.document.querySelector('button:disabled')?.textContent.includes('Sync now'))
  await text(page, 'Pending uploads: 0')
  assert.equal(rows.size, 4)
  await button(page, 'Sync now').click()
  await text(page, 'Online')
  assert.equal(rows.size, 4)
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    assert.ok(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth))
  }
  await button(page, 'Disable sync').click()
  await text(page, 'Disabled')
})

test('a tab account change cancels synchronization and cannot take ownership of an active run', { timeout: 60000 }, async t => {
  const { pageAt, rows, requests, controls } = await fixture(t)
  const page = await pageAt('settings')
  await login(page, alice)
  const second = await pageAt('settings')
  rows.set(alice.id + remoteId, remote(alice.id, remoteId, 'Alice remote result'))
  let release
  let reached
  const waiting = new Promise(resolve => { reached = resolve })
  controls.hangRead = () => { reached(); return new Promise(resolve => { release = resolve }) }
  await button(second, 'Enable sync').click()
  await waiting
  await simulation(page)
  const id = new URL(page.url()).pathname.split('/').at(-1)
  await login(second, bob)
  await text(page, /The account changed/)
  await button(page, 'Stop simulation').click()
  await text(page, 'Session unavailable.')
  controls.hangRead = null
  release()
  assert.equal(requests.some(request => request.owner === bob.id), false)
  await tab(second, 'History')
  await text(second, /No sessions yet/)
  await login(second, alice)
  await second.goto(base + 'history/' + id)
  await text(second, 'Interrupted')
  await tab(second, 'Settings')
  await text(second, 'Pending uploads: 0')
  assert.equal(rows.get(alice.id + id)?.reason, 'interrupted')
  assert.equal(rows.has(bob.id + id), false)
})
