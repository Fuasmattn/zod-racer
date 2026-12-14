import { describe, expect, it } from 'vitest'
import { challenges, TOPICS } from '../src/challenges/index'
import { execute } from '../src/game/execute'
import { grade } from '../src/game/grader'
import type { Challenge } from '../src/challenges/types'

/**
 * Solutions are loaded by glob so they never reach `src/challenges/index.ts`,
 * and therefore never reach the browser bundle. If this import ever moves into
 * application code, the game ships its own answers.
 */
const solutionModules = import.meta.glob('../src/challenges/**/*.solution.ts', { eager: true }) as Record<
  string,
  { schema?: unknown }
>

const solutionSourceByPath = import.meta.glob('../src/challenges/**/*.solution.ts', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>

/** `.../generated/non-empty-string.solution.ts` -> `non-empty-string` */
const slugOf = (path: string) => path.split('/').pop()!.replace('.solution.ts', '')

const challengeFileSlug = (challenge: Challenge) =>
  // ids are `<tier>-<slug>`; the file is named for the slug alone
  challenge.id.replace(/^t\d-/, '')

function solutionFor(challenge: Challenge): { path: string; source: string } {
  const slug = challengeFileSlug(challenge)
  const path = Object.keys(solutionSourceByPath).find((p) => slugOf(p) === slug)
  if (!path) throw new Error(`no solution file for ${challenge.id} (looked for ${slug}.solution.ts)`)
  return { path, source: solutionSourceByPath[path]! }
}

describe('the challenge bank', () => {
  it('is not empty', () => {
    expect(challenges.length).toBeGreaterThan(0)
  })

  it('has a unique id for every challenge', () => {
    const ids = challenges.map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('has one solution file per challenge, and no spares', () => {
    const slugs = new Set(challenges.map(challengeFileSlug))
    const solutionSlugs = new Set(Object.keys(solutionModules).map(slugOf))
    expect([...solutionSlugs].sort()).toEqual([...slugs].sort())
  })

  it('keeps each topic contiguous, so the course can label spans', () => {
    const order = challenges.map((c) => c.topic)
    const firstIndexOf = new Map<string, number>()
    const lastIndexOf = new Map<string, number>()
    order.forEach((topic, i) => {
      if (!firstIndexOf.has(topic)) firstIndexOf.set(topic, i)
      lastIndexOf.set(topic, i)
    })
    for (const [topic, first] of firstIndexOf) {
      const last = lastIndexOf.get(topic)!
      const span = order.slice(first, last + 1)
      expect(span.every((t) => t === topic), `${topic} is split across the course`).toBe(true)
    }
  })

  it('agrees with the topic spans the course draws', () => {
    expect(TOPICS.reduce((total, t) => total + t.count, 0)).toBe(challenges.length)
    for (const { topic, count } of TOPICS) {
      expect(challenges.filter((c) => c.topic === topic)).toHaveLength(count)
    }
  })

  describe.each(challenges.map((c) => [c.id, c] as const))('%s', (_id, challenge) => {
    it('has at least four fixtures', () => {
      expect(challenge.fixtures.length).toBeGreaterThanOrEqual(4)
    })

    it('has at least one valid and one invalid fixture', () => {
      expect(challenge.fixtures.some((f) => f.expect === 'valid')).toBe(true)
      expect(challenge.fixtures.some((f) => f.expect === 'invalid')).toBe(true)
    })

    it('has exactly three hints, none empty', () => {
      expect(challenge.hints).toHaveLength(3)
      for (const hint of challenge.hints) expect(hint.trim()).not.toBe('')
    })

    it('has a spec and starter code', () => {
      expect(challenge.summary.trim()).not.toBe('')
      expect(challenge.starterCode).toContain('export const schema')
    })

    it('says what it accepts and what it rejects', () => {
      // A challenge with only one of the two lists hides half its constraints,
      // which is the thing this content model exists to prevent.
      expect(challenge.accepts.length).toBeGreaterThan(0)
      expect(challenge.rejects.length).toBeGreaterThan(0)
      for (const line of [...challenge.accepts, ...challenge.rejects]) {
        expect(line.trim()).not.toBe('')
      }
    })

    it('only attaches errorContains to fixtures that are meant to be rejected', () => {
      for (const fixture of challenge.fixtures) {
        if (fixture.errorContains !== undefined) expect(fixture.expect).toBe('invalid')
      }
    })

    it('passes its own reference solution, through the real runner', () => {
      const { source } = solutionFor(challenge)
      const result = execute(source, challenge.fixtures)
      expect(result.kind, JSON.stringify(result)).toBe('graded')
      if (result.kind !== 'graded') return

      const failures = result.results
        .map((r, i) => ({ r, fixture: challenge.fixtures[i]! }))
        .filter(({ r }) => !r.pass)
        .map(({ r, fixture }) => `${JSON.stringify(fixture.input)} -> ${JSON.stringify(r.detail)}`)

      expect(failures, `reference solution does not satisfy its own fixtures`).toEqual([])
    })

    it('is not satisfied by the bare starter code', () => {
      // If the starter passes, the challenge asks for nothing.
      const result = execute(challenge.starterCode, challenge.fixtures)
      const solvedByDoingNothing =
        result.kind === 'graded' && result.results.every((r) => r.pass)
      expect(solvedByDoingNothing).toBe(false)
    })
  })
})

describe('fixture sets are airtight', () => {
  // The design rule: at least one fixture should fail every plausible
  // "almost right" schema. z.any() is the laziest almost-right schema there is,
  // and a bank that z.any() can pass is a bank that teaches nothing.
  it.each(challenges.map((c) => [c.id, c] as const))(
    '%s rejects a permissive z.any()',
    (_id, challenge) => {
      const result = execute('import { z } from "zod"\nexport const schema = z.any()', challenge.fixtures)
      expect(result.kind).toBe('graded')
      if (result.kind !== 'graded') return
      expect(result.results.some((r) => !r.pass)).toBe(true)
    },
  )

  it('never marks a fixture both ways', () => {
    for (const challenge of challenges) {
      for (const fixture of challenge.fixtures) {
        const alwaysRejects = grade(fixture, { success: false, error: 'nope' })
        const alwaysAccepts = grade(fixture, { success: true, data: fixture.input })
        expect(
          alwaysRejects.pass && alwaysAccepts.pass,
          // String(), not JSON.stringify: a fixture input can be a BigInt.
          `${challenge.id}: ${String(fixture.input)} is graded as both`,
        ).toBe(false)
      }
    }
  })
})
