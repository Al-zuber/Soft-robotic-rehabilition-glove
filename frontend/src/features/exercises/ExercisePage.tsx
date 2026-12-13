import { controller, useSession } from '../../app/sessions'
import { Check, Hand } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Button, Card, FormField, PageHeading, StatusBadge } from '../../components/ui'
import { fingers } from '../../types/exercise'
import type { Finger } from '../../types/exercise'
import { exerciseName, parseRepetitionTarget, exerciseDefault, readExerciseSetup, repetitionHint } from './exerciseSetup'

export function ExercisePage() {
  const session = useSession()
  const navigate = useNavigate()
  const [search] = useSearchParams()
  const initial = readExerciseSetup(search) ?? exerciseDefault
  const [selected, setSelected] = useState(initial.fingers)
  const [reps, setReps] = useState(String(initial.repetitionTarget))
  const [checked, setChecked] = useState(false)
  const repetitionTarget = parseRepetitionTarget(reps)
  const fingerError = checked && selected.length === 0 ? 'Select at least one finger.' : undefined
  const repError = checked && repetitionTarget === null ? 'Enter a valid repetition target.' : undefined

  function toggleFinger(finger: Finger) {
    setSelected((current) =>
      current.includes(finger) ? current.filter((item) => item !== finger) : [...current, finger],
    )
  }

  function startSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setChecked(true)
    if (!selected.length || repetitionTarget === null) return
    const id = controller.start({ fingers: selected, repetitionTarget })
    if (id) navigate('/exercise/session/' + id)
  }

  return (
    <div className="page-stack">
      <PageHeading title="Set up exercise">Choose the fingers and repetition target for the simulated session.</PageHeading>
      <Card className="mode-card">
        <span className="icon-tile"><Hand size={21} aria-hidden="true" /></span>
        <div className="mode-copy">
          <h2>{exerciseName}</h2>
          <p>Open and close the selected fingers.</p>
        </div>
        <StatusBadge>Simulation</StatusBadge>
      </Card>
      <Card>
        <form className="form-stack" onSubmit={startSession} noValidate>
          <fieldset aria-describedby={fingerError ? 'finger-error' : undefined}>
            <legend>Fingers</legend>
            <div className="finger-options">
              {fingers.map((finger) => (
                <label key={finger} className="finger-option">
                  <input type="checkbox" checked={selected.includes(finger)} onChange={() => toggleFinger(finger)} />
                  <span className="check-mark"><Check size={14} aria-hidden="true" /></span>
                  {finger}
                </label>
              ))}
            </div>
            {fingerError && <p className="field-error" id="finger-error" role="alert">{fingerError}</p>}
          </fieldset>
          <FormField id="reps" label="Repetition target" hint={repetitionHint} error={repError}>
            <input
              id="reps"
              className="repetition-input"
              inputMode="numeric"
              value={reps}
              onChange={(event) => setReps(event.target.value)}
              aria-invalid={Boolean(repError)}
              aria-describedby={repError ? 'reps-hint reps-error' : 'reps-hint'}
              required
            />
          </FormField>
          {session.phase === 'ended' && session.error && <Button onClick={() => controller.retry()}>Retry previous checkpoint</Button>}
          {session.error && <p role="alert">{session.error}</p>}
          <div className="actions"><Button type="submit" disabled={session.writing || (session.phase === 'ended' && !!session.error) || session.phase === 'starting' || session.phase === 'running'}>Start simulation</Button></div>
        </form>
      </Card>
    </div>
  )
}
