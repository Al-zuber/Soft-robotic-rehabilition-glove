import { CircleStop, Info } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { ButtonLink, Card, EmptyState, PageHeading, StatusBadge } from '../../components/ui'
import { exerciseName, previewLink, readExerciseSetup } from '../exercises/exerciseSetup'
import { sessionPreview } from './sessionPreview'

function MissingSetup() {
  return (
    <Card>
      <EmptyState heading="h1" title="Set up an exercise first" description="Choose the fingers and repetition target to open this preview.">
        <ButtonLink to="/exercise">Set up exercise</ButtonLink>
      </EmptyState>
    </Card>
  )
}

export function SessionPreviewPage() {
  const [search] = useSearchParams()
  const setup = readExerciseSetup(search)
  if (!setup) return <MissingSetup />

  return (
    <div className="page-stack">
      <PageHeading title="Active session preview">{exerciseName}</PageHeading>
      <div className="notice"><Info size={19} aria-hidden="true" /><strong>Design preview · No device is moving</strong></div>
      <Card className="form-stack">
        <div className="card-line heading-row"><h2>Repetition progress</h2><StatusBadge tone="neutral">{sessionPreview.status}</StatusBadge></div>
        <p className="progress-value">{sessionPreview.repetitions} <span>/ {setup.repetitionTarget} reps</span></p>
        <progress value={sessionPreview.repetitions} max={setup.repetitionTarget} aria-label="Preview repetition progress" />
        <dl className="detail-grid">
          <div><dt>Elapsed time</dt><dd>{sessionPreview.elapsedDisplay}</dd></div>
          <div><dt>Selected fingers</dt><dd>{setup.fingers.join(', ')}</dd></div>
        </dl>
        <div className="actions">
          <ButtonLink to={previewLink('/exercise/summary', setup)} variant="danger">
            <CircleStop size={18} aria-hidden="true" /> Stop
          </ButtonLink>
          <ButtonLink to={previewLink('/exercise', setup)} variant="secondary">Edit setup</ButtonLink>
        </div>
        <p className="field-hint">Stop opens the summary preview. In hardware mode it will send a software command. The physical emergency stop remains required.</p>
      </Card>
    </div>
  )
}

export function SummaryPreviewPage() {
  const [search] = useSearchParams()
  const setup = readExerciseSetup(search)
  if (!setup) return <MissingSetup />

  return (
    <div className="page-stack">
      <PageHeading title="Session summary preview">See how a future session record will be presented.</PageHeading>
      <div className="notice"><Info size={19} aria-hidden="true" /><strong>Design preview · No record was created</strong></div>
      <Card className="form-stack">
        <h2>{exerciseName}</h2>
        <dl className="detail-grid">
          <div><dt>Duration</dt><dd>{sessionPreview.elapsedDisplay}</dd></div>
          <div><dt>Repetitions</dt><dd>{sessionPreview.repetitions} of {setup.repetitionTarget}</dd></div>
          <div><dt>Selected fingers</dt><dd>{setup.fingers.join(', ')}</dd></div>
          <div><dt>Completion reason</dt><dd>{sessionPreview.completionReason}</dd></div>
          <div><dt>Source</dt><dd>{sessionPreview.source}</dd></div>
        </dl>
        <div className="actions">
          <ButtonLink to="/history">View history</ButtonLink>
          <ButtonLink to={previewLink('/exercise', setup)} variant="secondary">Edit setup</ButtonLink>
        </div>
      </Card>
    </div>
  )
}
