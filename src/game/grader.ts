import type { Fixture } from '../challenges/types'

/**
 * What the player's schema did with one fixture input. Deliberately not Zod's
 * own `SafeParseReturnType` — the grader stays a pure function over plain data
 * so it can be tested without a schema, and so the worker owns the Zod coupling.
 */
export type ParseOutcome =
  | { success: true; data: unknown }
  | { success: false; error: string }

export type GradeDetail =
  | { kind: 'ok' }
  | { kind: 'expectedValidGotRejected'; error: string }
  | { kind: 'expectedInvalidGotParsed'; parsed: unknown }
  | { kind: 'outputMismatch'; parsed: unknown; expected: unknown }
  | { kind: 'errorMessageMismatch'; error: string; expected: string }

export type FixtureResult = { pass: boolean; detail: GradeDetail }

const PASS: FixtureResult = { pass: true, detail: { kind: 'ok' } }

export function grade(fixture: Fixture, outcome: ParseOutcome): FixtureResult {
  if (fixture.expect === 'invalid') {
    if (outcome.success) {
      return { pass: false, detail: { kind: 'expectedInvalidGotParsed', parsed: outcome.data } }
    }
    const wanted = fixture.errorContains
    if (wanted !== undefined && !outcome.error.toLowerCase().includes(wanted.toLowerCase())) {
      return {
        pass: false,
        detail: { kind: 'errorMessageMismatch', error: outcome.error, expected: wanted },
      }
    }
    return PASS
  }

  if (!outcome.success) {
    return { pass: false, detail: { kind: 'expectedValidGotRejected', error: outcome.error } }
  }

  // Presence of the key, not definedness: a fixture that omits `output` accepts
  // any parsed value, which is what keeps equivalent schemas equally correct.
  if (!('output' in fixture)) return PASS

  return deepEqual(outcome.data, fixture.output)
    ? PASS
    : { pass: false, detail: { kind: 'outputMismatch', parsed: outcome.data, expected: fixture.output } }
}

const tag = (v: object): string => Object.prototype.toString.call(v)

export function deepEqual(a: unknown, b: unknown): boolean {
  // Object.is gets NaN and -0 right, which === does not. A challenge can
  // legitimately expect NaN out of a coercion.
  if (Object.is(a, b)) return true

  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false

  // Array vs array-like object, Date vs number, Map vs plain object: all distinct.
  if (tag(a) !== tag(b)) return false

  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime()

  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false
    return a.every((item, i) => deepEqual(item, b[i]))
  }

  if (a instanceof Map && b instanceof Map) {
    if (a.size !== b.size) return false
    for (const [key, value] of a) {
      // Keys match by identity (Map semantics); values match structurally.
      if (!b.has(key)) return false
      if (!deepEqual(value, b.get(key))) return false
    }
    return true
  }

  if (a instanceof Set && b instanceof Set) {
    if (a.size !== b.size) return false
    const unmatched = [...b]
    for (const value of a) {
      const i = unmatched.findIndex((candidate) => deepEqual(value, candidate))
      if (i === -1) return false
      unmatched.splice(i, 1)
    }
    return true
  }

  const aKeys = Object.keys(a as Record<string, unknown>)
  const bKeys = Object.keys(b as Record<string, unknown>)
  if (aKeys.length !== bKeys.length) return false
  return aKeys.every(
    (key) =>
      Object.prototype.hasOwnProperty.call(b, key) &&
      deepEqual((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]),
  )
}
