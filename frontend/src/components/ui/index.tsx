import type { ComponentProps, ReactNode } from 'react'
import { Link } from 'react-router'

type ButtonVariant = 'primary' | 'secondary' | 'danger'

export function Button({ variant = 'primary', className = '', type = 'button', ...props }: ComponentProps<'button'> & { variant?: ButtonVariant }) {
  return <button {...props} type={type} className={`button button--${variant} ${className}`} />
}

export function ButtonLink({ variant = 'primary', className = '', ...props }: ComponentProps<typeof Link> & { variant?: ButtonVariant }) {
  return <Link {...props} className={`button button--${variant} ${className}`} />
}

export function Card({ className = '', ...props }: ComponentProps<'section'>) {
  return <section className={`card ${className}`} {...props} />
}

export function StatusBadge({ children, tone = 'teal' }: { children: ReactNode; tone?: 'teal' | 'neutral' }) {
  return <span className={`status-badge status-badge--${tone}`}>{children}</span>
}

export function EmptyState({ title, description, icon, children, heading: Heading = 'h2' }: {
  title: string
  description: string
  icon?: ReactNode
  children?: ReactNode
  heading?: 'h1' | 'h2' | 'h3'
}) {
  return (
    <div className="empty-state">
      {icon && <span className="icon-tile" aria-hidden="true">{icon}</span>}
      <Heading>{title}</Heading>
      <p>{description}</p>
      {children}
    </div>
  )
}

export function FormField({ label, id, hint, error, children }: {
  label: string
  id: string
  hint?: string
  error?: string
  children: ReactNode
}) {
  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      {hint && <p className="field-hint" id={`${id}-hint`}>{hint}</p>}
      {children}
      {error && <p className="field-error" id={`${id}-error`} role="alert">{error}</p>}
    </div>
  )
}

export function PageHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="page-heading">
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </header>
  )
}
