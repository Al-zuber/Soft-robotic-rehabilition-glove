import { Cloud, Hand, Radio, UserRound } from 'lucide-react'
import { useState } from 'react'
import { Button, ButtonLink, Card, PageHeading, StatusBadge } from '../../components/ui'
import { accountScope, authErrorMessage, currentOwner, signOut, useAuth } from '../../services/cloud/auth'
import { supabase } from '../../services/cloud/client'
import { setCloudSync, syncNow, useCloudSync } from '../../services/cloud/sync'
import { indexedSessions, associateGuestRecords } from '../../services/storage/indexedSessions'
import { duringAppWork } from '../../services/pwa/pendingWork'
import { usePwa } from '../../services/pwa/pwa'
import { InstallCard } from './InstallCard'

function AccountCard() {
  const auth = useAuth()
  const { online } = usePwa()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function logout() {
    setBusy(true)
    setError('')
    try { await duringAppWork(signOut) }
    catch (cause) { setError(authErrorMessage(cause)) }
    finally { setBusy(false) }
  }
  return <Card className="settings-card">
    <div className="card-line"><span className="icon-tile"><UserRound size={21} aria-hidden="true" /></span>
      <StatusBadge tone="neutral">{auth.loading ? 'Checking session' : auth.user ? 'Signed in' : 'Guest mode'}</StatusBadge></div>
    <h2>Account</h2>
    {auth.notice && <p role="status">{auth.notice}</p>}
    {auth.user ? <>
      <p className="account-email">{auth.user.email}</p>
      <div className="actions"><Button variant="secondary" onClick={logout} disabled={busy}>{busy ? 'Signing out…' : 'Sign out'}</Button></div>
    </> : <>
      <p>{supabase ? 'Use the simulator as a guest or sign in for separate account history.' : 'Account services are unavailable in this app configuration. Guest records stay in this browser.'}</p>
      {supabase && !online && <p role="status">Reconnect to sign in and open your account history.</p>}
      <div className="actions">
        {supabase && !auth.loading && <ButtonLink to="/settings/login" variant="secondary">Log in</ButtonLink>}
        <ButtonLink to="/" variant="secondary">Continue as Guest</ButtonLink>
      </div>
    </>}
    {error && <p role="alert">{error}</p>}
  </Card>
}

function SyncCard() {
  const sync = useCloudSync()
  const [changing, setChanging] = useState(false)
  async function toggle() {
    setChanging(true)
    try { await setCloudSync(!sync.enabled) }
    finally { setChanging(false) }
  }
  return <Card className="settings-card">
    <div className="card-line"><span className="icon-tile"><Cloud size={21} aria-hidden="true" /></span>
      <StatusBadge tone="neutral">{sync.loading ? 'Loading' : sync.enabled ? 'Enabled' : 'Disabled'}</StatusBadge></div>
    <h2>Cloud sync</h2>
    {!sync.owner ? <p>Sign in to turn on cloud sync for saved sessions.</p> : <>
      <p>Sync saved sessions with this account. Local recording works offline.</p>
      <div role="status">
        <p>{sync.offline ? 'Offline' : sync.running ? 'Synchronizing…' : sync.enabled ? 'Online' : 'Sync is off on this browser.'}</p>
        <p>Pending uploads: {sync.pending}</p>
        <p>Last successful sync: {sync.lastSuccess ? new Date(sync.lastSuccess).toLocaleString() : 'Never'}</p>
        {sync.conflicts > 0 && <p>{sync.conflicts} {sync.conflicts === 1 ? 'session differs' : 'sessions differ'} from the cloud. Both versions were kept.</p>}
      </div>
      {sync.error && <p role="alert">{sync.error}</p>}
      <div className="actions">
        <Button variant="secondary" onClick={toggle} disabled={sync.loading || changing}>{sync.enabled ? 'Disable sync' : 'Enable sync'}</Button>
        <Button onClick={() => void syncNow()} disabled={!sync.enabled || sync.offline || sync.running || changing}>Sync now</Button>
      </div>
    </>}
  </Card>
}

function LocalRecordsCard() {
  const auth = useAuth()
  const [candidate, setCandidate] = useState<{ ids: string[]; owner: string; signal: AbortSignal } | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function review() {
    const account = accountScope()
    if (!account) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const ids = (await indexedSessions.list()).filter(row => row.saved).map(row => row.id)
      if (account.signal.aborted) return
      if (ids.length) setCandidate({ ids, owner: account.owner, signal: account.signal })
      else setMessage('No saved guest sessions are available to move.')
    } catch { setError('Guest records could not be read. Try again.') }
    finally { setBusy(false) }
  }

  async function move() {
    if (!candidate || candidate.signal.aborted || candidate.owner !== currentOwner() || busy) return
    setBusy(true)
    setError('')
    try {
      await duringAppWork(() => associateGuestRecords(candidate.owner, candidate.ids, candidate.signal))
      if (!candidate.signal.aborted) setMessage('Guest sessions moved to this account.')
    } catch {
      if (!candidate.signal.aborted) setError('Guest sessions could not be moved. Review the records and try again.')
    } finally { setCandidate(null); setBusy(false) }
  }

  async function exportRecords() {
    const owner = currentOwner()
    const signal = accountScope()?.signal
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const rows = await indexedSessions.list(owner)
      if (signal?.aborted || owner !== currentOwner()) return
      const fields = ['id', 'exercise', 'fingers', 'repetitionTarget', 'repetitions', 'startedAt', 'endedAt',
        'elapsedMs', 'mode', 'reason', 'events', 'kind', 'saved']
      const url = URL.createObjectURL(new Blob([JSON.stringify(rows, fields, 2)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = 'glove-sessions.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setMessage('Local records exported.')
    } catch { setError('Local records could not be exported. Try again.') }
    finally { setBusy(false) }
  }

  return <Card className="settings-card">
    <h2>Local records</h2>
    <p>Finished sessions remain in this browser after signing out. Clearing this site’s browser data removes the local copies for all profiles. Cloud copies remain in Supabase.</p>
    <div className="actions">
      <Button variant="secondary" onClick={exportRecords} disabled={busy || auth.loading}>Export local records</Button>
      {auth.user && !candidate && <Button variant="secondary" onClick={review} disabled={busy}>Associate guest records</Button>}
    </div>
    {candidate && <div className="form-stack">
      <p>Move {candidate.ids.length} saved guest {candidate.ids.length === 1 ? 'session' : 'sessions'} from this browser to <strong className="account-email">{auth.user?.email}</strong>?
        These sessions will leave guest history and can upload when account sync is enabled. In-progress checkpoints and unsaved summaries will stay with the guest profile.</p>
      <div className="actions">
        <Button onClick={move} disabled={busy}>Move guest sessions</Button>
        <Button variant="secondary" onClick={() => setCandidate(null)} disabled={busy}>Cancel</Button>
      </div>
    </div>}
    {message && <p role="status">{message}</p>}
    {error && <p role="alert">{error}</p>}
  </Card>
}

export function SettingsPage() {
  const auth = useAuth()
  return (
    <div className="page-stack">
      <PageHeading title="Settings">Prototype information, account, and session storage.</PageHeading>
      <Card className="mode-card">
        <span className="icon-tile"><Hand size={21} aria-hidden="true" /></span>
        <div className="mode-copy">
          <h2>About the prototype</h2>
          <p>Team 05’s hand-model project covers the thumb, index, and middle fingers.</p>
        </div>
      </Card>
      <Card className="mode-card">
        <span className="icon-tile"><Radio size={21} aria-hidden="true" /></span>
        <div className="mode-copy">
          <div className="card-line"><h2>Device mode</h2><StatusBadge>Simulation</StatusBadge></div>
          <p>Run simulated exercises and review local session records.</p>
        </div>
      </Card>
      <div className="settings-grid">
        <AccountCard />
        <SyncCard key={auth.user?.id ?? 'guest'} />
      </div>
      <LocalRecordsCard key={auth.user?.id ?? 'guest'} />
      <InstallCard />
    </div>
  )
}
