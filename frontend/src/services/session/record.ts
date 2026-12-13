import type { ExerciseSetup } from '../../types/exercise'
import type { EndReason, Progress } from '../device/adapter'

export type SessionRecord = ExerciseSetup & Progress & {
  id: string
  exercise: string
  mode: 'simulation'
  startedAt: number
  endedAt: number | null
  reason: EndReason | null
  events: { kind: 'device_fault' | 'safety_stop'; elapsedMs: number }[]
  saved: boolean
}

export const reasonLabels: Record<EndReason, string> = {
  goal_reached: 'Target reached', user_stopped: 'Stopped manually', interrupted: 'Interrupted',
  device_fault: 'Simulated device fault', safety_stop: 'Simulated safety stop',
}

export function duration(ms: number) {
  const seconds = Math.floor(ms / 1000)
  return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':')
}

export interface SessionRepository {
  begin(record: SessionRecord, owner?: string): Promise<void>
  checkpoint(record: SessionRecord, owner?: string): Promise<void>
  save(id: string, owner?: string): Promise<void>
  list(owner?: string): Promise<SessionRecord[]>
}

export const guestOwner = 'guest'
