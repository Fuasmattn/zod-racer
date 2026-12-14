import { challenges } from '../challenges/index'

/** Day 1. Everything the daily shows is counted from here. */
export const LAUNCH_UTC = Date.UTC(2026, 3, 30)

const DAY_MS = 86_400_000

/** `2026-04-30`. UTC, so the daily turns over at the same instant everywhere. */
export function utcDayKey(date: Date): string {
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** The UTC day before `dayKey`, as a day key. */
export function previousDayKey(dayKey: string): string {
  return utcDayKey(new Date(Date.parse(`${dayKey}T00:00:00Z`) - DAY_MS))
}

const utcMidnight = (date: Date): number =>
  Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())

/** FNV-1a over the day key. Small, dependency-free, and stable across runs. */
function hash(text: string): number {
  let value = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    value ^= text.charCodeAt(i)
    value = Math.imul(value, 0x01000193) >>> 0
  }
  return value >>> 0
}

/**
 * The bank in daily order: shuffled once, deterministically, by hashing each
 * id. Shuffled rather than used as authored so the daily does not simply walk
 * the course from easiest to hardest for its first fortnight.
 *
 * Computed once at module load — the order must not depend on the date, for
 * the reason in `dailyChallengeId`.
 */
const DAILY_ORDER: readonly string[] = challenges
  .map((challenge) => ({ id: challenge.id, key: hash(challenge.id) }))
  .sort((a, b) => a.key - b.key || a.id.localeCompare(b.id))
  .map((entry) => entry.id)

/**
 * The same challenge for every player on a given UTC day.
 *
 * Strict round-robin over a fixed order. A plain `hash(day) % length` collides
 * within a week on a bank this small, and re-shuffling per cycle does not help:
 * for no challenge to repeat inside any window of `length` days, every cycle
 * has to use the *same* order — otherwise a window straddling two cycles sees
 * one of them twice. So: shuffle once, then walk it.
 */
export function dailyChallengeId(date: Date): string {
  const total = DAILY_ORDER.length
  const dayIndex = Math.floor((utcMidnight(date) - LAUNCH_UTC) / DAY_MS)
  const position = ((dayIndex % total) + total) % total
  return DAILY_ORDER[position]!
}

/** `Zod Racer #142`. One per UTC day since launch, counting from 1. */
export function dailyNumber(date: Date): number {
  return Math.floor((utcMidnight(date) - LAUNCH_UTC) / DAY_MS) + 1
}

/**
 * Milliseconds until the next daily opens — the next UTC midnight. The flip
 * happens at UTC, which nobody should have to guess; the Cleared screen
 * counts down to it instead.
 */
export function msUntilNextDaily(date: Date): number {
  return utcMidnight(date) + DAY_MS - date.getTime()
}
