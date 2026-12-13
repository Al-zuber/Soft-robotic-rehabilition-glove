import { fingers, type ExerciseSetup } from '../../types/exercise'
import type { DeviceAdapter, DeviceReport, EndReason } from './adapter'

export class SimulatedDevice implements DeviceAdapter {
  readonly capabilities = { fingers, measurements: false } as const
  private timer?: ReturnType<typeof setInterval>
  private emit?: (reason: EndReason | null) => void

  get status(): 'idle' | 'running' { return this.emit ? 'running' : 'idle' }

  start(setup: ExerciseSetup, report: (event: DeviceReport) => void) {
    if (this.emit) throw new Error('Simulation already running.')
    const started = performance.now()
    const cycleMs = 2000
    this.emit = (requested) => {
      const elapsedMs = Math.min(Math.floor(performance.now() - started), setup.repetitionTarget * cycleMs)
      const repetitions = Math.floor(elapsedMs / cycleMs)
      const reason = repetitions === setup.repetitionTarget ? 'goal_reached' : requested
      if (reason) {
        clearInterval(this.timer)
        this.emit = undefined
      }
      report({ elapsedMs, repetitions, reason })
    }
    this.timer = setInterval(() => this.emit?.(null), 250)
  }

  stop(reason: 'user_stopped' | 'interrupted') { this.emit?.(reason) }
  simulateFault(reason: 'device_fault' | 'safety_stop') { this.emit?.(reason) }
}
