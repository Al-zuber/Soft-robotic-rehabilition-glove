export const fingers = ['Thumb', 'Index', 'Middle'] as const
export type Finger = typeof fingers[number]

export type ExerciseSetup = {
  fingers: Finger[]
  repetitionTarget: number
}
