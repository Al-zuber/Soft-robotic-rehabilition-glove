import process from 'node:process'
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

let server, base, browser
const options = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }
const errors = []
before(async () => {
  server = await createServer({
    define: { 'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(''), 'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify('') },
    server: { host: '127.0.0.1', port: 0, hmr: false }, logLevel: 'error',
  })
  await server.listen()
  base = server.resolvedUrls.local[0]
  browser = await chromium.launch(options)
})
after(async () => {
  await browser?.close()
  await server?.close()
  assert.deepEqual(errors, [], 'Uncaught browser errors')
})
async function openPage(context) {
  const page = await context.newPage()
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(10000)
  await page.goto(base + 'exercise')
  return page
}
async function start(page, reps) {
  await page.getByLabel('Repetition target').fill(String(reps))
  await page.getByRole('button', { name: 'Start simulation' }).click()
  await page.getByText('Running', { exact: true }).waitFor()
}
const heading = (page, name) => page.getByRole('heading', { name, exact: true }).waitFor()
const history = page => page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'History' }).click()
async function fits(page) {
  assert.ok(await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth), page.url())
}

test('guest mode without Supabase can finish and save while offline', async t => {
  const context = await browser.newContext()
  t.after(() => context.close())
  const page = await openPage(context)
  await page.getByRole('link', { name: 'Settings' }).click()
  await page.getByText('Guest mode', { exact: true }).waitFor()
  await page.getByText(/Account services are unavailable/).waitFor()
  await page.getByRole('link', { name: 'Continue as Guest' }).click()
  await page.getByRole('region', { name: 'ReGrip' }).getByRole('link', { name: 'Set up exercise' }).click()
  await context.setOffline(true)
  await start(page, 10)
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await page.getByRole('button', { name: 'Save session' }).click()
  await page.getByRole('link', { name: /Simulated open and close/ }).waitFor()
})

test('configure, count, finish, save, reopen Chrome, detail and chart', async () => {
  const profile = await mkdtemp(join(tmpdir(), 'glove-test-'))
  let context
  try {
    context = await chromium.launchPersistentContext(profile, { ...options, viewport: { width: 320, height: 640 } })
    const page = await openPage(context)
    await page.getByLabel('Thumb').uncheck()
    await page.getByLabel('Middle').uncheck()
    await fits(page)
    await start(page, 2)
    await page.getByText('Index', { exact: true }).waitFor()
    await fits(page)
    await page.getByText('00:02', { exact: true }).waitFor()
    assert.equal(await page.locator('progress').getAttribute('value'), '1')
    await heading(page, 'Session summary')
    await page.getByText('Target reached').waitFor()
    await page.getByText('2 of 2').waitFor()
    await page.getByText('00:04').waitFor()
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 800 })
      await fits(page)
    }
    await page.reload()
    await page.getByRole('button', { name: 'Save session' }).click()
    await heading(page, 'History')
    await page.getByRole('link', { name: /Simulated open and close/ }).click()
    await heading(page, 'Session details')
    const detail = page.url()
    await fits(page)
    await context.close()
    context = await chromium.launchPersistentContext(profile, options)
    const reopened = await openPage(context)
    await reopened.goto(detail)
    await reopened.getByText('2 of 2').waitFor()
    await history(reopened)
    await reopened.getByRole('link', { name: 'Progress' }).click()
    for (const width of [320, 390, 768, 1440]) {
      await reopened.setViewportSize({ width, height: 800 })
      await heading(reopened, 'Sessions per day')
      await fits(reopened)
    }
    assert.deepEqual(await reopened.locator('progress').evaluateAll(bars => bars.map(bar => bar.value)), [1, 2])
    await reopened.reload()
    await heading(reopened, 'Completed repetitions per day')
  } finally {
    await context?.close()
    await rm(profile, { recursive: true, force: true })
  }
})

test('reject invalid configurations, duplicate starts and terminal transitions', async t => {
  const context = await browser.newContext()
  t.after(() => context.close())
  const page = await openPage(context)
  for (const label of ['Thumb','Middle','Index']) await page.getByLabel(label).uncheck()
  await page.getByLabel('Repetition target').fill('1.5')
  await page.getByRole('button', { name: 'Start simulation' }).click()
  await page.getByText('Select at least one finger.').waitFor()
  await page.getByText('Enter a valid repetition target.').waitFor()
  await page.getByLabel('Index').check()
  await start(page, 30)
  const refused = await page.evaluate(async () => {
    const { controller } = await import('/src/app/sessions.ts')
    return controller.start({ fingers: ['Index'], repetitionTarget: 1 })
  })
  assert.equal(refused, null)
  const second = await openPage(context)
  await second.getByRole('button', { name: 'Start simulation' }).click()
  await second.getByText(/Another simulation is active/).waitFor()
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await page.getByText('Stopped manually').waitFor()
  await page.evaluate(async () => {
    const { controller, simulator } = await import('/src/app/sessions.ts')
    controller.stop()
    controller.interrupt()
    simulator.simulateFault('safety_stop')
  })
  await page.getByRole('button', { name: 'Save session' }).click()
  await page.getByRole('link', { name: /Simulated open and close/ }).waitFor()
  assert.equal(await page.locator('.record-list li').count(), 1)
})

test('navigation, reload and lost final write recover interrupted checkpoints', async t => {
  const context = await browser.newContext()
  t.after(() => context.close())
  const page = await openPage(context)
  await start(page, 30)
  await history(page)
  await page.getByText(/Interrupted/).waitFor()
  await page.goto(base + 'exercise')
  await start(page, 30)
  await page.getByText('00:02').waitFor()
  // Model abrupt process loss by dropping the final write during pagehide.
  await page.evaluate(async () => {
    const { indexedSessions } = await import('/src/services/storage/indexedSessions.ts')
    const write = indexedSessions.checkpoint
    indexedSessions.checkpoint = row => row.reason ? new Promise(() => {}) : write(row)
  })
  await page.reload()
  await heading(page, 'Simulation inactive')
  await history(page)
  await page.getByText(/1 of 30 reps · Interrupted/).waitFor()
  assert.equal(await page.locator('.record-list li').count(), 2)
})

test('fault and safety-stop reports appear in saved records', async t => {
  const context = await browser.newContext()
  t.after(() => context.close())
  const page = await openPage(context)
  for (const [action, label] of [['Simulate fault', 'Simulated device fault'], ['Simulate safety stop', 'Simulated safety stop']]) {
    await page.goto(base + 'exercise')
    await start(page, 30)
    await page.getByText('Simulator test controls').click()
    await page.getByRole('button', { name: action, exact: true }).click()
    await page.getByText(label + ' at', { exact: false }).waitFor()
    await page.getByRole('button', { name: 'Save session' }).click()
    await heading(page, 'History')
    await page.getByRole('link', { name: /Simulated open and close/ }).first().click()
    await page.getByText(label + ' at', { exact: false }).waitFor()
  }
})

test('start, checkpoint and save failures remain visible and retryable', async t => {
  const context = await browser.newContext()
  t.after(() => context.close())
  const page = await openPage(context)
  await page.evaluate(() => {
    const { IDBFactory, DOMException } = globalThis
    const open = IDBFactory.prototype.open
    IDBFactory.prototype.open = function () {
      IDBFactory.prototype.open = open
      throw new DOMException('Storage denied', 'SecurityError')
    }
  })
  await page.getByRole('button', { name: 'Start simulation' }).click()
  await page.getByText(/Allow local browser storage/).waitFor()
  await page.getByRole('link', { name: 'Set up exercise' }).click()
  await start(page, 30)
  await page.evaluate(async () => {
    const { indexedSessions: repo } = await import('/src/services/storage/indexedSessions.ts')
    const checkpoint = repo.checkpoint
    repo.checkpoint = () => {
      repo.checkpoint = checkpoint
      return Promise.reject(new Error('Quota exceeded'))
    }
    const save = repo.save
    repo.save = () => {
      repo.save = save
      return Promise.reject(new Error('Quota exceeded'))
    }
  })
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await page.getByRole('button', { name: 'Retry checkpoint' }).click()
  await page.getByRole('button', { name: 'Save session' }).click()
  await page.getByText(/Save failed/).waitFor()
  await page.getByRole('button', { name: 'Save session' }).click()
  await page.getByRole('link', { name: /Simulated open and close/ }).waitFor()
  assert.equal(await page.locator('.record-list li').count(), 1)
})

test('pending start can be interrupted before device execution, and saving the ID is idempotent', async t => {
  const context = await browser.newContext()
  t.after(() => context.close())
  const page = await openPage(context)
  const result = await page.evaluate(async () => {
    const { SessionController } = await import('/src/services/session/controller.ts')
    const { SimulatedDevice } = await import('/src/services/device/simulator.ts')
    const { indexedSessions } = await import('/src/services/storage/indexedSessions.ts')
    let release
    const reserved = new Promise(resolve => { release = resolve })
    const delayed = { ...indexedSessions, async begin(row) { await reserved; await indexedSessions.begin(row) } }
    const device = new SimulatedDevice()
    const controller = new SessionController(device, delayed)
    const setup = { fingers: ['Index'], repetitionTarget: 3 }
    const invalid = [{ ...setup, fingers: ['Middle', 'Middle'] }, { ...setup, fingers: ['Ring'] },
      ...[0, 31, 1.5, '3', null].map(repetitionTarget => ({ ...setup, repetitionTarget }))]
    const rejected = invalid.every(input => controller.start(input) === null)
    const id = controller.start(setup)
    const phase = controller.snapshot().phase
    const duplicate = controller.start(setup)
    controller.interrupt()
    const terminal = new Promise(resolve => {
      const unsubscribe = controller.subscribe(() => {
        if (controller.snapshot().phase === 'ended' && !controller.snapshot().writing) {
          unsubscribe()
          resolve()
        }
      })
    })
    release()
    await terminal
    await Promise.all([indexedSessions.save(id), indexedSessions.save(id)])
    const rows = await indexedSessions.list()
    return { rejected, phase, duplicate, device: device.status, phaseAfter: controller.snapshot().phase,
      count: rows.length, saved: rows[0].saved, reason: rows[0].reason, elapsed: rows[0].elapsedMs }
  })
  assert.deepEqual(result, { rejected: true, phase: 'starting', duplicate: null, device: 'idle',
    phaseAfter: 'ended', count: 1, saved: true, reason: 'interrupted', elapsed: 0 })
})
