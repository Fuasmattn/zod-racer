import { describe, expect, it } from 'vitest'
import { challenges } from '../src/challenges/index'
import {
  LAUNCH_UTC,
  dailyChallengeId,
  dailyNumber,
  msUntilNextDaily,
  utcDayKey,
} from '../src/game/daily'

const at = (iso: string) => new Date(iso)

describe('utcDayKey', () => {
  it('is the UTC calendar day, not the local one', () => {
    // 23:30 in UTC+13 is still the previous day in UTC
    expect(utcDayKey(at('2026-04-30T23:30:00Z'))).toBe('2026-04-30')
    expect(utcDayKey(at('2026-04-30T00:00:00Z'))).toBe('2026-04-30')
    expect(utcDayKey(at('2026-04-30T23:59:59.999Z'))).toBe('2026-04-30')
    expect(utcDayKey(at('2026-05-01T00:00:00Z'))).toBe('2026-05-01')
  })

  it('zero-pads months and days', () => {
    expect(utcDayKey(at('2026-01-02T12:00:00Z'))).toBe('2026-01-02')
  })
})

describe('dailyChallengeId', () => {
  it('is the same for any two times on the same UTC day', () => {
    const morning = dailyChallengeId(at('2026-04-30T00:00:01Z'))
    const evening = dailyChallengeId(at('2026-04-30T23:59:59Z'))
    expect(morning).toBe(evening)
  })

  it('always names a challenge that exists', () => {
    const ids = new Set(challenges.map((c) => c.id))
    for (let day = 0; day < 400; day++) {
      const date = new Date(LAUNCH_UTC + day * 86_400_000)
      expect(ids.has(dailyChallengeId(date)), `day ${day}`).toBe(true)
    }
  })

  it('does not repeat within any 30-day window', () => {
    // Not a hash guarantee in general — an assertion about this bank. If it
    // breaks when challenges are added, the picker needs to stop being a plain
    // modulo, not the test needs relaxing.
    for (let start = 0; start < 60; start++) {
      const window = Array.from({ length: Math.min(30, challenges.length) }, (_, i) =>
        dailyChallengeId(new Date(LAUNCH_UTC + (start + i) * 86_400_000)),
      )
      expect(new Set(window).size, `window starting day ${start}`).toBe(window.length)
    }
  })

  it('is stable across runs — the same date always gives the same challenge', () => {
    const date = at('2026-09-18T08:00:00Z')
    expect(dailyChallengeId(date)).toBe(dailyChallengeId(date))
  })
})

describe('dailyNumber', () => {
  it('is 1 on launch day', () => {
    expect(dailyNumber(at('2026-04-30T00:00:00Z'))).toBe(1)
    expect(dailyNumber(at('2026-04-30T23:59:59Z'))).toBe(1)
  })

  it('increments once per UTC day', () => {
    expect(dailyNumber(at('2026-05-01T00:00:00Z'))).toBe(2)
    expect(dailyNumber(at('2026-05-02T12:00:00Z'))).toBe(3)
  })

  it('counts whole days across a month boundary', () => {
    // 2026-04-30 is day 1; 2026-09-18 is 141 days later
    expect(dailyNumber(at('2026-09-18T12:00:00Z'))).toBe(142)
  })
})

describe('msUntilNextDaily', () => {
  it('counts down to the next UTC midnight', () => {
    expect(msUntilNextDaily(at('2026-04-30T23:59:59Z'))).toBe(1000)
    expect(msUntilNextDaily(at('2026-04-30T12:00:00Z'))).toBe(12 * 3_600_000)
  })

  it('is a full day at the instant a daily opens, never zero', () => {
    expect(msUntilNextDaily(at('2026-05-01T00:00:00Z'))).toBe(86_400_000)
  })
})
