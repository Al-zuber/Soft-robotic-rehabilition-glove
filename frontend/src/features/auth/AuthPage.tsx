import { Info } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router'
import { Button, ButtonLink, Card, FormField, PageHeading } from '../../components/ui'

const formCopy = {
  login: { title: 'Log in', description: 'Preview the account login form.' },
  signup: { title: 'Create an account', description: 'Preview the account signup form.' },
  reset: { title: 'Reset password', description: 'Preview the password-reset request form.' },
}

type AuthMode = keyof typeof formCopy
type FieldErrors = Partial<Record<'email' | 'password', string>>

export function AuthPage({ mode }: { mode: AuthMode }) {
  const { title, description } = formCopy[mode]
  const [errors, setErrors] = useState<FieldErrors>({})
  const [checked, setChecked] = useState(false)
  const passwordHint = mode === 'signup' ? 'Use at least 8 characters in this preview.' : undefined
  const passwordDescription = [passwordHint && 'password-hint', errors.password && 'password-error'].filter(Boolean).join(' ')

  function validatePreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const email = event.currentTarget.elements.namedItem('email') as HTMLInputElement
    const password = event.currentTarget.elements.namedItem('password') as HTMLInputElement | null
    const nextErrors: FieldErrors = {}

    if (!email.validity.valid) nextErrors.email = 'Enter a valid email address.'
    if (password && !password.value) {
      nextErrors.password = 'Enter a password.'
    } else if (mode === 'signup' && password && password.value.length < 8) {
      nextErrors.password = 'Enter at least 8 characters.'
    }

    setErrors(nextErrors)
    setChecked(!nextErrors.email && !nextErrors.password)
  }

  return (
    <div className="page-stack auth-page">
      <PageHeading title={title}>{description}</PageHeading>
      <div className="notice" id="auth-notice">
        <Info size={19} aria-hidden="true" />
        <span><strong>Account preview.</strong> Submission is unavailable. Use example details for form checks.</span>
      </div>
      <Card>
        <form className="form-stack" onSubmit={validatePreview} onChange={() => setChecked(false)} noValidate aria-describedby="auth-notice">
          <FormField id="email" label="Email address" error={errors.email}>
            <input id="email" name="email" type="email" autoComplete="email" required aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'email-error' : undefined} />
          </FormField>
          {mode !== 'reset' && (
            <FormField id="password" label="Password" hint={passwordHint} error={errors.password}>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                required
                aria-invalid={Boolean(errors.password)}
                aria-describedby={passwordDescription || undefined}
              />
            </FormField>
          )}
          <div className="actions"><Button type="submit">Check form</Button></div>
          {checked && <p className="notice" role="status">Form checks passed. Account requests are unavailable in this preview.</p>}
        </form>
      </Card>
      <div className="actions auth-links">
        {mode !== 'login' && <Link to="/settings/login" className="text-link">Log in</Link>}
        {mode !== 'signup' && <Link to="/settings/signup" className="text-link">Create an account</Link>}
        {mode !== 'reset' && <Link to="/settings/reset" className="text-link">Reset password</Link>}
        <ButtonLink to="/" variant="secondary">Continue without an account</ButtonLink>
      </div>
    </div>
  )
}
