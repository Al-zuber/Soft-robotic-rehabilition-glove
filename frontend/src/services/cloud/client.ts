import { createClient } from '@supabase/supabase-js'
import type { Database } from './schema'

const projectUrl = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
let passwordWrite: { token: string; signal: AbortSignal } | null = null

export const supabase = projectUrl && publishableKey ? createClient<Database>(projectUrl, publishableKey, {
  auth: { flowType: 'pkce', detectSessionInUrl: false },
  global: {
    fetch(input, init) {
      if (init?.method === 'PUT' && String(input) === projectUrl + '/auth/v1/user') {
        // The SDK may read a fresh session from shared storage while an update is queued.
        const expected = passwordWrite
        if (!expected || expected.signal.aborted ||
            new Headers(init.headers).get('Authorization') !== 'Bearer ' + expected.token) {
          return Promise.resolve(new Response(JSON.stringify({ error_code: 'session_not_found' }), {
            status: 403, headers: { 'Content-Type': 'application/json' },
          }))
        }
        return fetch(input, { ...init, signal: expected.signal })
      }
      return fetch(input, init)
    },
  },
}) : null

export async function updateRecoveryPassword(password: string, token: string, signal: AbortSignal) {
  if (!supabase || passwordWrite) throw new Error('Password update is unavailable.')
  passwordWrite = { token, signal }
  try { return await supabase.auth.updateUser({ password }) }
  finally { passwordWrite = null }
}

// Each sync run uses only the JWT captured for that run, even when another tab changes Auth.
export function cloudForToken(token: string) {
  return createClient<Database>(projectUrl, publishableKey, { accessToken: async () => token })
}
