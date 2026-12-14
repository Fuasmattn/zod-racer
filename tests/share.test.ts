import { describe, expect, it } from 'vitest'
import { formatShare, parseShare, MAX_SHARED_ATTEMPTS, type ShareInput } from '../src/game/share'

const base: ShareInput = {
  number: 142,
  timeMs: 47_000,
  attempts: 2,
  attemptHistory: [
    [true, true, false, true],
    [true, true, true, true],
  ],
}

describe('formatShare', () => {
  it('leads with the number, time and attempts', () => {
    expect(formatShare(base).split('\n')[0]).toBe('Zod Racer #142 — 0:47, 2 attempts ⚡')
  })

  it('says attempt, singular, for a one-shot solve', () => {
    const line = formatShare({ ...base, attempts: 1, attemptHistory: [[true]] }).split('\n')[0]
    expect(line).toContain('1 attempt ⚡')
    expect(line).not.toContain('attempts')
  })

  it('zero-pads the seconds', () => {
    expect(formatShare({ ...base, timeMs: 65_000 })).toContain('1:05')
    expect(formatShare({ ...base, timeMs: 5_000 })).toContain('0:05')
  })

  it('carries minutes past an hour rather than wrapping', () => {
    expect(formatShare({ ...base, timeMs: 3_725_000 })).toContain('62:05')
  })

  it('renders one emoji row per attempt, one square per fixture', () => {
    const rows = formatShare(base).split('\n').slice(1)
    expect(rows).toEqual(['🟩🟩🟥🟩', '🟩🟩🟩🟩'])
  })

  it('never leaks the answer — no schema text in the payload', () => {
    expect(formatShare(base)).not.toMatch(/z\.|schema|string|object/)
  })

  it('caps the rows so a long grind does not paste as a wall', () => {
    const many = Array.from({ length: 12 }, () => [true, false])
    const rows = formatShare({ ...base, attempts: 12, attemptHistory: many }).split('\n').slice(1)
    expect(rows.length).toBeLessThanOrEqual(MAX_SHARED_ATTEMPTS)
  })

  it('keeps the final, winning attempt when it has to drop rows', () => {
    const many = [
      ...Array.from({ length: 11 }, () => [true, false]),
      [true, true],
    ]
    const rows = formatShare({ ...base, attempts: 12, attemptHistory: many }).split('\n').slice(1)
    expect(rows.at(-1)).toBe('🟩🟩')
  })
})

describe('parseShare', () => {
  it('round-trips the first line', () => {
    const parsed = parseShare(formatShare(base))
    expect(parsed).toEqual({ number: 142, timeMs: 47_000, attempts: 2 })
  })

  it.each([
    [{ ...base, timeMs: 0, attempts: 1 }],
    [{ ...base, timeMs: 3_725_000, attempts: 9 }],
    [{ ...base, number: 1, timeMs: 59_000 }],
    [{ ...base, number: 9999, timeMs: 600_000 }],
  ])('round-trips %j', (input) => {
    const parsed = parseShare(formatShare(input as ShareInput))
    expect(parsed).toEqual({
      number: (input as ShareInput).number,
      timeMs: (input as ShareInput).timeMs,
      attempts: (input as ShareInput).attempts,
    })
  })

  it('returns null for text that is not a share string', () => {
    expect(parseShare('good morning')).toBeNull()
    expect(parseShare('')).toBeNull()
    expect(parseShare('Zod Racer #')).toBeNull()
  })

  it('still reads shares posted before the rename to Zod Racer', () => {
    expect(parseShare('Zod Race #142 — 0:47, 2 attempts ⚡')).toEqual({
      number: 142,
      timeMs: 47_000,
      attempts: 2,
    })
  })

  it('tolerates surrounding whitespace and trailing chatter', () => {
    expect(parseShare(`  ${formatShare(base)}  \n\nplayed on my phone`)).toEqual({
      number: 142,
      timeMs: 47_000,
      attempts: 2,
    })
  })
})
