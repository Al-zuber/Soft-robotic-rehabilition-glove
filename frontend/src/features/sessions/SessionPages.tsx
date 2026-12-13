import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { Button, ButtonLink, Card, EmptyState, PageHeading, StatusBadge } from '../../components/ui'
import { controller, refreshRecords, simulator, useRecords, useSession } from '../../app/sessions'
import { duration, reasonLabels, type SessionRecord } from '../../services/session/record'
import { indexedSessions } from '../../services/storage/indexedSessions'
import { currentOwner, useAuth } from '../../services/cloud/auth'
import { duringAppWork } from '../../services/pwa/pendingWork'
import { setupLink } from '../exercises/exerciseSetup'

export function SessionFacts({ record }: { record: SessionRecord }) {
  return <Card className="form-stack">
    <div className="card-line"><h2>{record.exercise}</h2><StatusBadge>Simulation</StatusBadge></div>
    <dl className="detail-grid">
      <div><dt>Started</dt><dd>{new Date(record.startedAt).toLocaleString()}</dd></div>
      <div><dt>Duration</dt><dd>{duration(record.elapsedMs)}</dd></div>
      <div><dt>Completed repetitions</dt><dd>{record.repetitions} of {record.repetitionTarget}</dd></div>
      <div><dt>Selected fingers</dt><dd>{record.fingers.join(', ')}</dd></div>
      <div><dt>Completion reason</dt><dd>{record.reason && reasonLabels[record.reason]}</dd></div>
    </dl>
    <h3>Reported simulator events</h3>
    {record.events.length ? <ul>{record.events.map(e => <li key={e.kind}>{reasonLabels[e.kind]} at {duration(e.elapsedMs)}</li>)}</ul>
      : <p>No events reported.</p>}
  </Card>
}

export function ActiveSessionPage() {
  const { id } = useParams()
  const { record, phase, error, owner } = useSession()
  useAuth()
  if (!record || record.id !== id || phase === 'idle') return <Card><EmptyState heading="h1" title="Simulation inactive"
    description={error || 'Check History for the latest checkpoint. Recovery after an unexpected closure can take five seconds.'}>
    <ButtonLink to="/history">View history</ButtonLink><ButtonLink to="/exercise" variant="secondary">Set up exercise</ButtonLink>
  </EmptyState></Card>
  if (phase === 'ended') return <Navigate replace to={`/exercise/summary/${id}`} />
  if (owner !== currentOwner()) return <Card className="form-stack">
    <PageHeading title="Simulation in progress">The account changed. This simulation still belongs to the profile that started it.</PageHeading>
    <Button variant="danger" onClick={() => controller.interrupt()}>Stop simulation</Button>
  </Card>
  return <div className="page-stack">
    <PageHeading title="Active session">{record.exercise}</PageHeading>
    <p className="notice">Simulation only · Leaving this screen or hiding the tab interrupts the session.</p>
    <Card className="form-stack">
      <div className="card-line"><h2>Repetition progress</h2><StatusBadge>{phase === 'running' ? 'Running' : 'Starting'}</StatusBadge></div>
      <p className="progress-value">{record.repetitions} <span>/ {record.repetitionTarget} reps</span></p>
      <progress value={record.repetitions} max={record.repetitionTarget} aria-label="Simulated repetitions" />
      <dl className="detail-grid"><div><dt>Elapsed time</dt><dd>{duration(record.elapsedMs)}</dd></div>
      <div><dt>Selected fingers</dt><dd>{record.fingers.join(', ')}</dd></div></dl>
      <Button variant="danger" disabled={phase !== 'running'} onClick={() => controller.stop()}>Stop</Button>
      <details><summary>Simulator test controls</summary><div className="actions">
        <Button variant="secondary" onClick={() => simulator.simulateFault('device_fault')}>Simulate fault</Button>
        <Button variant="secondary" onClick={() => simulator.simulateFault('safety_stop')}>Simulate safety stop</Button>
      </div></details>
    </Card>
  </div>
}

export function SummaryPage() {
  const { id } = useParams()
  const live = useSession()
  const catalog = useRecords()
  const navigate = useNavigate()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  useAuth()
  const owner = currentOwner()
  const current = live.owner === owner && live.record?.id === id && live.phase === 'ended'
  const record = catalog.records.find(row => row.id === id) ?? (current ? live.record : null)
  async function save() {
    if (!record || saving) return
    setSaving(true)
    try {
      await duringAppWork(async () => {
        await indexedSessions.save(record.id, owner)
        await refreshRecords()
        navigate('/history')
      })
    } catch { setError('Save failed. Keep this tab open and try again.') }
    finally { setSaving(false) }
  }
  if (!record) return <Card><p>{catalog.error || (catalog.loading ? 'Loading summary…' : 'Session unavailable.')}</p>
    <ButtonLink to="/history">View history</ButtonLink></Card>
  return <div className="page-stack">
    <PageHeading title="Session summary">{current && live.error ? 'Local storage needs attention.' : current && live.writing ? 'Writing the final checkpoint…' : record.saved ? 'Saved on this browser.' : 'Review your simulated result and save it to History.'}</PageHeading>
    <SessionFacts record={record} />
    {current && live.error && <p role="alert">{live.error} <Button onClick={() => controller.retry()}>Retry checkpoint</Button></p>}
    {error && <p role="alert">{error}</p>}
    <div className="actions">{record.saved ? <ButtonLink to="/history">View history</ButtonLink> :
      <Button disabled={saving || (current && (live.writing || !!live.error))} onClick={save}>{saving ? 'Saving…' : 'Save session'}</Button>}
      <ButtonLink variant="secondary" to={setupLink('/exercise', record)}>Edit setup</ButtonLink>
    </div>
  </div>
}
