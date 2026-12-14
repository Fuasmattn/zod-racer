/**
 * The share string. Emoji here and nowhere else in the product: 🟩/🟥 is what
 * renders in a tweet, a Slack message and a text, which is the whole point of
 * the artefact. In-app the marks are filled / hatched / outline.
 *
 * What it must not do is leak the answer. The grid encodes which hidden cases
 * passed on which attempt — shape of the struggle, not shape of the schema.
 */
export type ShareInput = {
  number: number
  timeMs: number
  attempts: number
  /** one row per attempt, one boolean per fixture */
  attemptHistory: readonly (readonly boolean[])[]
}

export type ParsedShare = {
  number: number
  timeMs: number
  attempts: number
}

/** Wordle's ceiling, for the same reason: a paste should fit in a message. */
export const MAX_SHARED_ATTEMPTS = 6

const PASS = '🟩'
const FAIL = '🟥'

/**
 * `1:04`. Exported because the share card prints the same time beside the grid,
 * and two roundings of one duration can disagree by a whole minute.
 */
export function clock(totalMs: number): string {
  const totalSeconds = Math.round(totalMs / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export function formatShare({ number, timeMs, attempts, attemptHistory }: ShareInput): string {
  const noun = attempts === 1 ? 'attempt' : 'attempts'
  const header = `Zod Racer #${number} — ${clock(timeMs)}, ${attempts} ${noun} ⚡`

  // Keep the tail, not the head: the last row is the solve, and the rows just
  // before it are the near misses worth showing.
  const shown = attemptHistory.slice(-MAX_SHARED_ATTEMPTS)
  const rows = shown.map((attempt) => attempt.map((pass) => (pass ? PASS : FAIL)).join(''))

  return [header, ...rows].join('\n')
}

// Tolerant of the chatter people paste around it; strict about the shape.
const HEADER = /Zod Racer? #(\d+)\s*—\s*(\d+):(\d{2}),\s*(\d+)\s*attempts?/u

export function parseShare(text: string): ParsedShare | null {
  const match = HEADER.exec(text)
  if (!match) return null
  const [, number, minutes, seconds, attempts] = match
  return {
    number: Number(number),
    timeMs: (Number(minutes) * 60 + Number(seconds)) * 1000,
    attempts: Number(attempts),
  }
}
