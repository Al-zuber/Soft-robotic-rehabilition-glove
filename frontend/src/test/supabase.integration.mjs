import assert from 'node:assert/strict'
import console from 'node:console'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import process from 'node:process'
import { createClient } from '@supabase/supabase-js'

if (existsSync('.env.local')) process.loadEnvFile('.env.local')
const {
  VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key,
  GLOVE_TEST_EMAIL_A: emailA, GLOVE_TEST_PASSWORD_A: passwordA,
  GLOVE_TEST_EMAIL_B: emailB, GLOVE_TEST_PASSWORD_B: passwordB,
} = process.env
if (!url || !key?.startsWith('sb_publishable_') || !emailA || !passwordA || !emailB || !passwordB || emailA === emailB) {
  console.error('Live tests require the Supabase URL, a publishable key and two distinct confirmed test accounts.')
  process.exit(1)
}
const makeClient = () => createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
})
const [a, b, anon] = [makeClient(), makeClient(), makeClient()]
const sessionId = randomBytes(16).toString('hex')
const table = client => client.from('session_records')
function ok(result, action) {
  assert.ok(!result.error, action + ' failed')
  return result.data
}
async function logIn(client, email, password) {
  const { user } = ok(await client.auth.signInWithPassword({ email, password }), 'Authentication')
  assert.ok(user, 'Authentication returned no user')
  return user.id
}
const forRun = client => table(client).select('owner_id,session_id,exercise').eq('session_id', sessionId)
const fixture = owner_id => ({
  owner_id, session_id: sessionId, exercise: 'Team 05 integration fixture', fingers: ['Index'],
  repetition_target: 2, repetitions: 1, started_at: '2026-01-01T00:00:00.000Z',
  ended_at: '2026-01-01T00:00:02.000Z', elapsed_ms: 2000, mode: 'simulation', reason: 'user_stopped', events: [],
})

let ownerA, ownerB
try {
  const invalid = await a.auth.signInWithPassword({ email: emailA, password: randomBytes(32).toString('hex') })
  assert.equal(invalid.error?.code, 'invalid_credentials', 'Incorrect password was not rejected as expected')
  ownerA = await logIn(a, emailA, passwordA)
  ownerB = await logIn(b, emailB, passwordB)
  assert.notEqual(ownerA, ownerB, 'Use two distinct accounts')

  ok(await table(a).insert(fixture(ownerA)), 'Owner A insert')
  ok(await table(a).upsert({ ...fixture(ownerA), exercise: 'Discarded retry' },
    { onConflict: 'owner_id,session_id', ignoreDuplicates: true }), 'Idempotent retry')
  const ownRows = ok(await forRun(a), 'Owner A read')
  assert.equal(ownRows.length, 1)
  assert.equal(ownRows[0].exercise, fixture(ownerA).exercise)
  assert.deepEqual(ok(await forRun(b), 'Owner B read'), [])
  assert.deepEqual(ok(await table(b).update({ exercise: 'Forbidden edit' }).eq('owner_id', ownerA)
    .eq('session_id', sessionId).select('session_id'), 'Owner B attempted edit'), [])
  assert.deepEqual(ok(await table(b).delete().eq('owner_id', ownerA).eq('session_id', sessionId)
    .select('session_id'), 'Owner B attempted deletion'), [])
  assert.equal((await table(b).insert(fixture(ownerA))).error?.code, '42501')
  assert.equal((await table(a).update({ owner_id: ownerB }).eq('owner_id', ownerA)
    .eq('session_id', sessionId)).error?.code, '42501')
  assert.equal((await forRun(anon)).error?.code, '42501')
  assert.equal((await table(anon).insert(fixture(ownerA))).error?.code, '42501')
  assert.equal((await table(anon).update({ exercise: 'Anonymous edit' }).eq('session_id', sessionId)).error?.code, '42501')
  assert.equal((await table(anon).delete().eq('session_id', sessionId)).error?.code, '42501')

  ok(await table(b).insert(fixture(ownerB)), 'Owner B insert with same session ID')
  const updated = ok(await table(b).update({ exercise: 'Owner B edit' }).eq('session_id', sessionId)
    .select('exercise'), 'Owner B update')
  assert.deepEqual(updated, [{ exercise: 'Owner B edit' }])
  const deleted = ok(await table(b).delete().eq('session_id', sessionId).select('session_id'), 'Owner B delete')
  assert.deepEqual(deleted, [{ session_id: sessionId }])
  assert.deepEqual(ok(await forRun(a), 'Owner A row after Owner B deletion'), ownRows)
  console.log('Passed live Supabase authentication, idempotent retries and two-account/anonymous database security checks.')
} finally {
  for (const [client, owner] of [[a, ownerA], [b, ownerB]]) {
    if (!owner) continue
    const cleanup = await table(client).delete().eq('owner_id', owner).eq('session_id', sessionId)
    if (cleanup.error) {
      console.error('Could not clean up this run’s integration fixture: ' + sessionId)
      process.exitCode = 1
    }
    const logout = await client.auth.signOut({ scope: 'local' })
    if (logout.error || (await client.auth.getSession()).data.session) {
      console.error('Live sign-out check failed.')
      process.exitCode = 1
    }
  }
}
