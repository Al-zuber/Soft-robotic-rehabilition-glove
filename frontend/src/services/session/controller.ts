import type { ExerciseSetup } from '../../types/exercise'
import { exerciseName, parseRepetitionTarget } from '../../features/exercises/exerciseSetup'
import type { DeviceAdapter, DeviceReport } from '../device/adapter'
import { guestOwner, type SessionRecord, type SessionRepository } from './record'

type State = { phase: 'idle' | 'starting' | 'running' | 'ended'; record: SessionRecord | null; owner: string; error: string; writing: boolean }
export class SessionController {
  private state: State = { phase: 'idle', record: null, owner: guestOwner, error: '', writing: false }
  private listeners = new Set<() => void>()
  private writes = Promise.resolve()
  private device: DeviceAdapter
  private repository: SessionRepository
  private cancelled = false

  constructor(device: DeviceAdapter, repository: SessionRepository, private readonly getOwner = () => guestOwner) {
    this.device = device
    this.repository = repository
  }
  snapshot = () => this.state
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }
  private update(change: Partial<State>) {
    this.state = { ...this.state, ...change }
    for (const listener of this.listeners) listener()
  }

  start(setup: ExerciseSetup): string | null {
    if (this.state.writing || this.state.phase === 'running' || this.state.phase === 'starting' ||
      (this.state.phase === 'ended' && this.state.error)) return null
    if (!Number.isInteger(setup.repetitionTarget) || parseRepetitionTarget(String(setup.repetitionTarget)) !== setup.repetitionTarget || !setup.fingers.length ||
      new Set(setup.fingers).size !== setup.fingers.length ||
      !setup.fingers.every(f => this.device.capabilities.fingers.includes(f))) return null
    const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('')
    const record: SessionRecord = { ...setup, fingers: [...setup.fingers], id, exercise: exerciseName, mode: 'simulation',
      startedAt: Date.now(), endedAt: null, elapsedMs: 0, repetitions: 0, events: [], reason: null, saved: false }
    this.cancelled = false
    const owner = this.getOwner()
    this.update({ phase: 'starting', record, owner, error: '' })
    void this.repository.begin(record, owner).then(() => {
      if (this.cancelled) { this.report({ repetitions: 0, elapsedMs: 0, reason: 'interrupted' }); return }
      this.update({ phase: 'running' })
      this.device.start(setup, event => this.report(event))
    }, (error: unknown) => {
      this.update({ phase: 'idle', error: error instanceof DOMException && error.name === 'ConstraintError'
        ? 'Another simulation is active. After an unexpected closure, wait five seconds and try again.'
        : 'Could not start. Allow local browser storage and try again.' })
    })
    return id
  }

  stop() { if (this.state.phase === 'running') this.device.stop('user_stopped') }
  interrupt() {
    if (this.state.phase === 'starting') this.cancelled = true
    if (this.state.phase === 'running') this.device.stop('interrupted')
  }

  private report(event: DeviceReport) {
    const previous = this.state.record
    if (!previous || (this.state.phase !== 'running' && this.state.phase !== 'starting')) return
    const { reason, repetitions, elapsedMs } = event
    const events = [...previous.events]
    if (reason === 'device_fault' || reason === 'safety_stop') events.push({ kind: reason, elapsedMs })
    const record = { ...previous, elapsedMs, repetitions, reason, events, saved: reason === 'interrupted',
      endedAt: reason ? previous.startedAt + elapsedMs : null }
    this.update({ record, phase: reason ? 'ended' : 'running', writing: !!reason })
    if (reason || Math.floor(elapsedMs / 1000) !== Math.floor(previous.elapsedMs / 1000)) this.persist(record)
  }

  private persist(record: SessionRecord) {
    const { owner } = this.state
    if (record.reason) this.update({ writing: true })
    this.writes = this.writes.then(() => this.repository.checkpoint(record, owner)).then(() => {
      if (record.reason) this.update({ writing: false, error: '' })
    }, () => {
      this.update({ error: 'Local checkpoint failed. Keep this tab open and retry saving the result.',
        writing: record.reason ? false : this.state.writing })
      if (this.state.phase === 'running') this.interrupt()
    })
  }

  retry() {
    if (this.state.phase === 'ended' && this.state.record && !this.state.writing) this.persist(this.state.record)
  }
}
