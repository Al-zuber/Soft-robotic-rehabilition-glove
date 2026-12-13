import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button, ButtonLink, Card, FormField, PageHeading } from '../../components/ui'
import { authErrorMessage, signOut, submitAuth, useAuth, type AuthAction } from '../../services/cloud/auth'
import { supabase } from '../../services/cloud/client'
import { duringAppWork } from '../../services/pwa/pendingWork'
import { usePwa } from '../../services/pwa/pwa'

const formCopy = {
  login: { title: 'Log in', description: 'Open your account on this browser.', submit: 'Log in' },
  signup: { title: 'Create an account', description: 'Use email and a password to create your account.', submit: 'Create account' },
  reset: { title: 'Reset password', description: 'Request a password recovery link by email.', submit: 'Send reset link' },
  update: { title: 'Choose a new password', description: 'Set a new password for your account.', submit: 'Update password' },
}
type FieldErrors = Partial<Record<'email' | 'password', string>>

export function ConfirmationPage() {
  const auth = useAuth()
  const { online } = usePwa()
  return <div className="page-stack auth-page">
    <PageHeading title="Email confirmation">{auth.loading ? 'Confirming your email…' : auth.notice || 'Open the link from your confirmation email.'}</PageHeading>
    {!online && <p role="status" className="notice">Connect to the internet to confirm your email.</p>}
    {auth.error && <p role="alert" className="notice">{auth.error}</p>}
    <div className="actions">
      <ButtonLink to={auth.user ? '/settings' : '/settings/login'}>{auth.user ? 'Open Settings' : 'Log in'}</ButtonLink>
      {!auth.user && <ButtonLink to="/">Continue as Guest</ButtonLink>}
    </div>
  </div>
}

export function AuthPage({ mode }: { mode: AuthAction }) {
  const { title, description, submit } = formCopy[mode]
  const auth = useAuth()
  const { online } = usePwa()
  const navigate = useNavigate()
  const [errors, setErrors] = useState<FieldErrors>({})
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const newPassword = mode === 'signup' || mode === 'update'
  const passwordHint = newPassword ? 'Use at least 8 characters.' : undefined
  const passwordDescription = [passwordHint && 'password-hint', errors.password && 'password-error'].filter(Boolean).join(' ')
  const recoveryMissing = mode === 'update' && !auth.recovery

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || auth.loading || !supabase || recoveryMissing || !navigator.onLine) return
    const email = event.currentTarget.elements.namedItem('email') as HTMLInputElement | null
    const password = event.currentTarget.elements.namedItem('password') as HTMLInputElement | null
    const nextErrors: FieldErrors = {}
    if (email && !email.validity.valid) nextErrors.email = 'Enter a valid email address.'
    if (password && !password.value) nextErrors.password = 'Enter a password.'
    else if (password && newPassword && password.value.length < 8) nextErrors.password = 'Enter at least 8 characters.'
    setErrors(nextErrors)
    setError('')
    setMessage('')
    if (Object.keys(nextErrors).length) return
    setBusy(true)
    try {
      const result = await duringAppWork(() => submitAuth(mode, email?.value.trim() ?? '', password?.value ?? ''))
      if (result) setMessage(result)
      else navigate('/settings', { replace: true })
    } catch (cause) {
      setError(authErrorMessage(cause))
    } finally {
      if (password) password.value = ''
      setBusy(false)
    }
  }

  async function continueAsGuest() {
    setBusy(true)
    setError('')
    try { await duringAppWork(signOut); navigate('/') }
    catch (cause) { setError(authErrorMessage(cause)) }
    finally { setBusy(false) }
  }

  return (
    <div className="page-stack auth-page">
      <PageHeading title={title}>{description}</PageHeading>
      {!supabase && <p className="notice">Accounts are unavailable in this app configuration. You can use the simulator as a guest.</p>}
      {supabase && !online && <p className="notice" role="status">Connect to the internet to make an account request.</p>}
      {auth.loading && <p className="notice" role="status">{mode === 'update' ? 'Opening recovery link…' : 'Checking account session…'}</p>}
      {mode === 'update' && !auth.loading && recoveryMissing && <p className="notice" role="alert">{auth.error || 'Open your recovery email or request a new reset link.'}</p>}
      {(!recoveryMissing || auth.loading) && <Card>
        <form className="form-stack" onSubmit={submitForm} noValidate>
          {mode !== 'update' && <FormField id="email" label="Email address" error={errors.email}>
            <input id="email" name="email" type="email" autoComplete="email" required aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'email-error' : undefined} />
          </FormField>}
          {mode !== 'reset' && <FormField id="password" label={mode === 'update' ? 'New password' : 'Password'} hint={passwordHint} error={errors.password}>
            <input id="password" name="password" type="password" autoComplete={newPassword ? 'new-password' : 'current-password'}
              required aria-invalid={Boolean(errors.password)} aria-describedby={passwordDescription || undefined} />
          </FormField>}
          <div className="actions"><Button type="submit" disabled={!supabase || !online || busy || auth.loading}>{busy ? 'Please wait…' : submit}</Button></div>
          {message && <p className="notice" role="status">{message}</p>}
        </form>
      </Card>}
      {error && <p className="notice" role="alert">{error}</p>}
      <div className="actions auth-links">
        {mode !== 'login' && <Link to="/settings/login" className="text-link">Log in</Link>}
        {mode !== 'signup' && <Link to="/settings/signup" className="text-link">Create an account</Link>}
        {mode !== 'reset' && <Link to="/settings/reset" className="text-link">Reset password</Link>}
        {auth.user ? <Button variant="secondary" disabled={busy} onClick={continueAsGuest}>Continue as Guest</Button>
          : <ButtonLink to="/" variant="secondary">Continue as Guest</ButtonLink>}
      </div>
    </div>
  )
}
