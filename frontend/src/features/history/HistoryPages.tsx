import { ChartNoAxesColumnIncreasing, History } from 'lucide-react'
import { Link, NavLink, useParams } from 'react-router'
import { refreshRecords, useRecords } from '../../app/sessions'
import { Button, ButtonLink, Card, EmptyState, PageHeading } from '../../components/ui'
import { reasonLabels, type SessionRecord } from '../../services/session/record'
import { SessionFacts } from '../sessions/SessionPages'

function HistoryNavigation() {
  return <nav className="section-tabs" aria-label="History views">
    <NavLink to="/history" end><History size={18} /> Sessions</NavLink>
    <NavLink to="/history/progress"><ChartNoAxesColumnIncreasing size={18} /> Progress</NavLink>
  </nav>
}

function ReadStatus({ loading, error }: { loading: boolean; error: string }) {
  return <p role="status">{error || (loading && 'Loading local records…')} {error && <Button onClick={refreshRecords}>Retry</Button>}</p>
}

export function SessionList({ recent = false }: { recent?: boolean }) {
  const catalog = useRecords()
  if (catalog.loading || catalog.error) return <ReadStatus {...catalog} />
  const records = recent ? catalog.records.slice(0, 3) : catalog.records
  if (!records.length) return <EmptyState icon={<History size={22} />} title="No sessions yet" description="Start a simulation to record activity on this browser.">
    <ButtonLink to="/exercise" variant="secondary">Set up exercise</ButtonLink></EmptyState>
  return <ul className="record-list">{records.map(row => <li key={row.id}>
    <Link className="text-link" to={row.saved ? '/history/' + row.id : '/exercise/summary/' + row.id}>
      {row.saved ? row.exercise : 'Review unsaved result'} · {new Date(row.startedAt).toLocaleString()}
    </Link>
    <p>Simulation · {row.repetitions} of {row.repetitionTarget} reps · {reasonLabels[row.reason!]}</p>
  </li>)}</ul>
}

export function HistoryPage() {
  return <div className="page-stack"><PageHeading title="History">Sessions and results awaiting save on this browser.</PageHeading>
    <HistoryNavigation /><Card><SessionList /></Card></div>
}

function DailyActivity({ records }: { records: SessionRecord[] }) {
  const days = new Map<string, { sessions: number; reps: number }>()
  let total = 0
  for (const row of records) {
    const date = new Date(row.startedAt).toLocaleDateString()
    const day = days.get(date) ?? { sessions: 0, reps: 0 }
    day.sessions++
    day.reps += row.repetitions
    total += row.repetitions
    days.set(date, day)
  }
  const entries = [...days.entries()]
  const peak = { sessions: 1, reps: 1 }
  for (const [, day] of entries) {
    peak.sessions = Math.max(peak.sessions, day.sessions)
    peak.reps = Math.max(peak.reps, day.reps)
  }
  return <><dl className="detail-grid"><div><dt>Saved sessions</dt><dd>{records.length}</dd></div>
    <div><dt>Simulated repetitions</dt><dd>{total}</dd></div></dl>
    {(['sessions', 'reps'] as const).map(key => <Card key={key} className="form-stack">
      <h2>{key === 'sessions' ? 'Sessions per day' : 'Completed repetitions per day'}</h2>
      {entries.map(([date, day]) => <div key={date}><div className="card-line"><span>{date}</span><strong>{day[key]}</strong></div>
        <progress aria-label={date + ' ' + key} value={day[key]} max={peak[key]} /></div>)}
    </Card>)}</>
}

export function ProgressPage() {
  const catalog = useRecords()
  const saved = catalog.records.filter(row => row.saved)
  return <div className="page-stack"><PageHeading title="Progress">Saved simulation activity by local start date.</PageHeading>
    <HistoryNavigation />{catalog.loading || catalog.error ? <ReadStatus {...catalog} /> : saved.length
      ? <DailyActivity records={saved} /> : <Card><EmptyState title="No activity to chart yet" description="Save a simulation to see daily activity." /></Card>}</div>
}

export function SessionDetailPage() {
  const { sessionId } = useParams()
  const catalog = useRecords()
  if (catalog.loading || catalog.error) return <ReadStatus {...catalog} />
  const record = catalog.records.find(row => row.saved && row.id === sessionId)
  return <div className="page-stack">{record ? <><PageHeading title="Session details">Saved on this browser.</PageHeading>
    <SessionFacts record={record} /></> : <PageHeading title="Session unavailable">There is no saved session for this link.</PageHeading>}
    <div className="actions"><ButtonLink to="/history" variant="secondary">View history</ButtonLink></div></div>
}
