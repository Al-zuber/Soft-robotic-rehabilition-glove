import { ChartNoAxesColumnIncreasing, History } from 'lucide-react'
import { Link, NavLink, useParams } from 'react-router'
import { ButtonLink, Card, EmptyState, PageHeading } from '../../components/ui'
import type { Finger } from '../../types/exercise'

type HistoryRecord = {
  id: string
  exercise: string
  dateLabel: string
  duration: string
  repetitions: number
  fingers: Finger[]
  completionReason: string
  source: string
}

const records: readonly HistoryRecord[] = []

function HistoryNavigation() {
  return (
    <nav className="section-tabs" aria-label="History views">
      <NavLink to="/history" end><History size={18} aria-hidden="true" /> Sessions</NavLink>
      <NavLink to="/history/progress"><ChartNoAxesColumnIncreasing size={18} aria-hidden="true" /> Progress</NavLink>
    </nav>
  )
}

function SessionList({ sessions }: { sessions: readonly HistoryRecord[] }) {
  if (!sessions.length) {
    return (
      <EmptyState icon={<History size={22} />} title="No sessions yet" description="Your sessions will appear here once local recording is available.">
        <ButtonLink to="/exercise" variant="secondary">Set up exercise</ButtonLink>
      </EmptyState>
    )
  }

  return (
    <ul className="record-list">
      {sessions.map((session) => (
        <li key={session.id}>
          <Link to={`/history/${encodeURIComponent(session.id)}`} className="text-link">{session.exercise} · {session.dateLabel}</Link>
          <p>{session.source} · {session.repetitions} reps</p>
        </li>
      ))}
    </ul>
  )
}

export function HistoryPage() {
  return (
    <div className="page-stack">
      <PageHeading title="History">Review recorded sessions and activity over time.</PageHeading>
      <HistoryNavigation />
      <Card><SessionList sessions={records} /></Card>
    </div>
  )
}

export function ProgressPage() {
  return (
    <div className="page-stack">
      <PageHeading title="Progress">See session count and completed repetitions over time.</PageHeading>
      <HistoryNavigation />
      <Card>
        <EmptyState
          icon={<ChartNoAxesColumnIncreasing size={22} />}
          title="No activity to chart yet"
          description="Charts will use completed repetitions and session counts from recorded sessions."
        />
      </Card>
    </div>
  )
}

export function SessionDetailPage() {
  const { sessionId } = useParams()
  const session = records.find(({ id }) => id === sessionId)

  if (!session) {
    return (
      <Card>
        <EmptyState heading="h1" icon={<History size={22} />} title="Session unavailable" description="There is no stored session for this link.">
          <ButtonLink to="/history" variant="secondary">View history</ButtonLink>
        </EmptyState>
      </Card>
    )
  }

  return (
    <div className="page-stack">
      <PageHeading title={session.exercise}>{session.dateLabel}</PageHeading>
      <Card className="form-stack">
        <dl className="detail-grid">
          <div><dt>Duration</dt><dd>{session.duration}</dd></div>
          <div><dt>Completed repetitions</dt><dd>{session.repetitions}</dd></div>
          <div><dt>Fingers</dt><dd>{session.fingers.join(', ')}</dd></div>
          <div><dt>Completion reason</dt><dd>{session.completionReason}</dd></div>
          <div><dt>Source</dt><dd>{session.source}</dd></div>
        </dl>
        <div className="actions"><ButtonLink to="/history" variant="secondary">View history</ButtonLink></div>
      </Card>
    </div>
  )
}
