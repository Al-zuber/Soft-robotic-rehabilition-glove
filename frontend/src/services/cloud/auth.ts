import { useSyncExternalStore } from 'react'
import type { AuthError, Session } from '@supabase/supabase-js'
import { guestOwner } from '../session/record'
import { supabase, updateRecoveryPassword } from './client'

type AuthState = {
  loading: boolean
  user: { id: string; email: string } | null
  notice: string
  error: string
  recovery: boolean
}
let session: Session | null = null
let scope = new AbortController()
let recoveryOwner: string | null = null
let state: AuthState = { loading: !!supabase, user: null, notice: '', error: '', recovery: false }
const listeners = new Set<() => void>()

function publish(change: Partial<AuthState>) {
  state = { ...state, ...change }
  for (const listener of listeners) listener()
}

function setSession(next: Session | null) {
  if (next?.user.is_anonymous) next = null
  if (session?.user.id !== next?.user.id) {
    scope.abort()
    scope = new AbortController()
    recoveryOwner = null
  }
  session = next
  publish({ user: next ? { id: next.user.id, email: next.user.email ?? '' } : null,
    recovery: recoveryOwner !== null })
}

export function subscribeAuth(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export const authSnapshot = () => state
export const useAuth = () => useSyncExternalStore(subscribeAuth, authSnapshot)
export const currentOwner = () => state.user?.id ?? guestOwner

export function accountScope() {
  if (!session || state.loading) return null
  return { owner: session.user.id, token: session.access_token, signal: scope.signal }
}

const confirmationPath = '/settings/confirm'
const recoveryPath = '/settings/update-password'
const linkError = 'This email link is invalid, expired, or was opened in another browser. Request a new link here and open it in this browser.'
const auth = supabase?.auth

if (auth) {
  auth.onAuthStateChange((event, next) => {
    setSession(next)
    if (event === 'INITIAL_SESSION') void completeStartup()
  })
} else if ([confirmationPath, recoveryPath].includes(location.pathname)) {
  history.replaceState(history.state, '', location.pathname)
  publish({ error: 'Account services are unavailable in this app configuration.' })
}

async function completeStartup() {
  if (!auth) return
  const url = new URL(location.href)
  if (url.pathname !== confirmationPath && url.pathname !== recoveryPath) {
    publish({ loading: false })
    return
  }

  const code = url.searchParams.get('code')
  const flowId = url.searchParams.get('sb_flow_id') ?? undefined
  const invalid = url.searchParams.has('error') || new URLSearchParams(url.hash.slice(1)).has('error')
  history.replaceState(history.state, '', url.pathname)
  if (invalid || (url.pathname === confirmationPath && !code)) {
    publish({ loading: false, error: linkError })
    return
  }
  if (!code) { publish({ loading: false }); return }

  // Run outside the Auth event callback, which may hold the SDK's session lock.
  await Promise.resolve()
  try {
    const { data, error } = await auth.exchangeCodeForSession(code, { flowId })
    if (error || !data.session) {
      publish({ error: error?.name === 'AuthRetryableFetchError' ? authErrorMessage(error) : linkError })
      return
    }
    const isRecovery = 'redirectType' in data && data.redirectType === 'recovery'
    if (isRecovery && url.pathname === recoveryPath && session?.user.id === data.session.user.id) {
      recoveryOwner = session.user.id
      publish({ recovery: true })
    } else if (!isRecovery && url.pathname === confirmationPath) {
      publish({ notice: 'Email confirmed. You are signed in.' })
    } else {
      publish({ error: linkError })
    }
  } catch {
    publish({ error: linkError })
  } finally {
    publish({ loading: false })
  }
}

export function authErrorMessage(error: unknown) {
  const { code, status, name } = (error ?? {}) as Partial<AuthError>
  if (!navigator.onLine || name === 'AuthRetryableFetchError' || (status && status >= 500)) {
    return 'Account service is unreachable. Check your connection and try again.'
  }
  switch (code) {
    case 'invalid_credentials': return 'Email or password is incorrect.'
    case 'email_not_confirmed': return 'Confirm your email using the link in your inbox, then log in.'
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit': return 'Too many requests. Wait and try again.'
    case 'weak_password': return 'Choose a stronger password and try again.'
    case 'same_password': return 'Choose a password different from your current password.'
    case 'email_address_not_authorized': return 'This Supabase project cannot send email to that address.'
    case 'session_not_found': return 'This session has expired or changed. Open a new recovery link or log in again.'
    default: return 'The account request failed. Try again.'
  }
}

export type AuthAction = 'login' | 'signup' | 'reset' | 'update'
export async function submitAuth(action: AuthAction, email: string, password: string) {
  if (!auth) throw new Error('Account service is unavailable.')
  if (action === 'update') {
    const account = accountScope()
    if (!account || recoveryOwner !== account.owner) throw new Error('Recovery session is unavailable.')
    const { error } = await updateRecoveryPassword(password, account.token, account.signal)
    if (error) throw error
    account.signal.throwIfAborted()
    recoveryOwner = null
    publish({ notice: 'Password updated. You are signed in.', recovery: false, error: '' })
    return ''
  }
  if (action === 'login') {
    const { error } = await auth.signInWithPassword({ email, password })
    if (error) throw error
    publish({ notice: '', error: '' })
    return ''
  }
  if (action === 'signup') {
    const { data, error } = await auth.signUp({ email, password, options: { emailRedirectTo: location.origin + confirmationPath } })
    if (error) throw error
    publish({ notice: '', error: '' })
    return data.session ? '' : 'Check your inbox for a confirmation link. Open it in this browser.'
  }
  const { error } = await auth.resetPasswordForEmail(email, { redirectTo: location.origin + recoveryPath })
  if (error) throw error
  return 'If the address has an account, a reset link will arrive by email. Open it in this browser.'
}

export async function signOut() {
  if (!auth) return
  const { error } = await auth.signOut({ scope: 'local' })
  if (error && state.user) throw error
  publish({ error: '', notice: '' })
}
