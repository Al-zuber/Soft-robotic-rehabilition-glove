import type { ExerciseSetup, Finger } from '../../types/exercise'

export type EndReason = 'goal_reached' | 'user_stopped' | 'interrupted' | 'device_fault' | 'safety_stop'
export type Progress = { elapsedMs: number; repetitions: number }
export type DeviceReport = Progress & { reason: EndReason | null }

// In-process controller interface. Transport and physical acknowledgement semantics are pending.
export interface DeviceAdapter {
  readonly capabilities: { fingers: readonly Finger[]; measurements: boolean }
  readonly status: 'idle' | 'running'
  start(setup: ExerciseSetup, report: (event: DeviceReport) => void): void
  stop(reason: 'user_stopped' | 'interrupted'): void
}
