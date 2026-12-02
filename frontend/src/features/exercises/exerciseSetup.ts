import { fingers } from '../../types/exercise'
import type { ExerciseSetup, Finger } from '../../types/exercise'

export const exerciseName = 'Simulated open and close'
export const previewDefault: ExerciseSetup = { fingers: [...fingers], repetitionTarget: 10 }

const maximumPreviewRepetitions = 30

export function parseRepetitionTarget(value: string): number | null {
  if (!/^\d+$/.test(value.trim())) return null
  const count = Number(value)
  return count >= 1 && count <= maximumPreviewRepetitions ? count : null
}

export const repetitionHint = `Enter a whole number from 1 to ${maximumPreviewRepetitions}.`

export function readExerciseSetup(search: URLSearchParams): ExerciseSetup | null {
  const selected: Finger[] = fingers.filter((finger) => search.getAll('finger').includes(finger))
  const repetitionTarget = parseRepetitionTarget(search.get('reps') ?? '')
  return selected.length && repetitionTarget !== null ? { fingers: selected, repetitionTarget } : null
}

export function previewLink(path: string, setup: ExerciseSetup): string {
  const search = new URLSearchParams({ reps: String(setup.repetitionTarget) })
  setup.fingers.forEach((finger) => search.append('finger', finger))
  return `${path}?${search}`
}
