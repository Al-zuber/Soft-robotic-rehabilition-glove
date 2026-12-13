import { Button } from '../ui'
import { controller, useSession } from '../../app/sessions'
import { History, House, Settings, SlidersHorizontal } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { UpdateNotice } from './UpdateNotice'

const tabs = [
  { to: '/', label: 'Home', icon: House },
  { to: '/exercise', label: 'Exercise', icon: SlidersHorizontal },
  { to: '/history', label: 'History', icon: History },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export function AppLayout() {
  const session = useSession()
  const { pathname } = useLocation()
  const previousPath = useRef(pathname)
  const main = useRef<HTMLElement>(null)

  useEffect(() => {
    if (previousPath.current === pathname) return
    const record = controller.snapshot().record
    if (record && pathname !== '/exercise/session/' + record.id) controller.interrupt()
    previousPath.current = pathname
    window.scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="app-header">
        <div className="shell-width header-inner">
          <Link to="/" className="brand">
            <img className="brand-mark" src="/icons/regrip-192.png" width="38" height="38" alt="" />
            <span>ReGrip</span>
          </Link>
          <span className="team-label">Team 05</span>
        </div>
      </header>
      <main className="shell-width app-main" id="main-content" ref={main} tabIndex={-1}>
        <UpdateNotice />
        {session.phase === 'ended' && session.error && !pathname.startsWith('/exercise') &&
          <div className="notice" role="alert">{session.error}
            <Button disabled={session.writing} onClick={() => controller.retry()}>Retry checkpoint</Button>
          </div>}
        <Outlet />
      </main>
      <nav className="bottom-nav" aria-label="Main navigation">
        <div className="nav-inner">
          {tabs.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className="nav-tab">
              <span className="nav-icon"><Icon size={21} strokeWidth={1.8} aria-hidden="true" /></span>
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
