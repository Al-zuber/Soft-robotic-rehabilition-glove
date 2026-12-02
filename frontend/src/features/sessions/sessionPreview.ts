type SessionPreview = {
  readonly source: 'Simulation design preview'
  readonly elapsedDisplay: string
  readonly repetitions: number
  readonly status: 'Preview only'
  readonly completionReason: 'No session ran'
}

export const sessionPreview: SessionPreview = {
  source: 'Simulation design preview',
  elapsedDisplay: '00:00',
  repetitions: 0,
  status: 'Preview only',
  completionReason: 'No session ran',
}
