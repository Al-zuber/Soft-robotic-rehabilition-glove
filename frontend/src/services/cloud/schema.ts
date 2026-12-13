import type { EndReason } from '../device/adapter'
import type { Finger } from '../../types/exercise'
import type { SessionRecord } from '../session/record'

export type CloudRow = {
  owner_id: string
  session_id: string
  exercise: string
  fingers: Finger[]
  repetition_target: number
  repetitions: number
  started_at: string
  ended_at: string
  elapsed_ms: number
  mode: 'simulation'
  reason: EndReason
  events: SessionRecord['events']
}

export type Database = {
  public: {
    Tables: {
      session_records: {
        Row: CloudRow & { created_at: string; updated_at: string }
        Insert: CloudRow
        Update: Partial<CloudRow>
        Relationships: []
      }
    }
    Views: Record<never, never>
    Functions: Record<never, never>
    Enums: Record<never, never>
    CompositeTypes: Record<never, never>
  }
}

export function toCloud(owner: string, record: SessionRecord): CloudRow {
  if (!record.saved || !record.reason || record.endedAt === null) throw new Error('Session has not been saved.')
  return {
    owner_id: owner, session_id: record.id, exercise: record.exercise, fingers: record.fingers,
    repetition_target: record.repetitionTarget, repetitions: record.repetitions,
    started_at: new Date(record.startedAt).toISOString(), ended_at: new Date(record.endedAt).toISOString(),
    elapsed_ms: record.elapsedMs, mode: record.mode, reason: record.reason,
    events: record.events.map(({ kind, elapsedMs }) => ({ kind, elapsedMs })),
  }
}

export function fromCloud(row: CloudRow): SessionRecord {
  return {
    id: row.session_id, exercise: row.exercise, fingers: row.fingers, repetitionTarget: row.repetition_target,
    repetitions: row.repetitions, startedAt: Date.parse(row.started_at), endedAt: Date.parse(row.ended_at),
    elapsedMs: row.elapsed_ms, mode: row.mode, reason: row.reason, events: row.events, saved: true,
  }
}
