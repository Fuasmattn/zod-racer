import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { challenges } from '../src/challenges/index'

/**
 * Resolves an API path like `z.string().min` against the real, installed zod.
 *
 * A segment ending in `()` is called; a bare segment is read. So
 * `z.string().min` asserts that `z.string` is callable *and* that what it
 * returns has a `min`. That is the whole point: it is the installed library
 * that answers, not a list someone kept up to date by hand.
 */
function resolve(path: string): unknown {
  const segments = path.split('.')
  if (segments[0] !== 'z') throw new Error(`"${path}" does not start at z`)

  let current: unknown = z
  for (const raw of segments.slice(1)) {
    const call = raw.endsWith('()')
    const name = call ? raw.slice(0, -2) : raw
    const parent = current

    if (parent === null || parent === undefined) {
      throw new Error(`"${path}" bottomed out before ".${name}"`)
    }
    current = (parent as Record<string, unknown>)[name]
    if (current === undefined) throw new Error(`"${path}": no ".${name}"`)

    if (call) {
      if (typeof current !== 'function') throw new Error(`"${path}": ".${name}" is not callable`)
      current = (current as (...args: unknown[]) => unknown).call(parent)
    }
  }
  return current
}

describe('every challenge is pinned to the installed Zod', () => {
  it.each(challenges.map((c) => [c.id, c] as const))('%s names a real API', (_id, challenge) => {
    expect(challenge.api.length).toBeGreaterThan(0)
    for (const path of challenge.api) {
      expect(() => resolve(path), `${challenge.id}: ${path}`).not.toThrow()
      expect(resolve(path), `${challenge.id}: ${path}`).toBeDefined()
    }
  })

  it('resolves a path that exists and refuses one that does not', () => {
    // Guards the guard: a resolver that never throws would pass every challenge.
    expect(() => resolve('z.string')).not.toThrow()
    expect(() => resolve('z.string().min')).not.toThrow()
    expect(() => resolve('z.string().thisIsNotAZodMethod')).toThrow()
    expect(() => resolve('z.noSuchFactory')).toThrow()
  })
})

describe('every challenge links its docs', () => {
  it.each(challenges.map((c) => [c.id, c] as const))('%s links zod.dev', (_id, challenge) => {
    expect(challenge.docs.length).toBeGreaterThan(0)
    for (const link of challenge.docs) {
      expect(link.label.trim(), challenge.id).not.toBe('')
      // Shape only. Fetching them would make the suite depend on a website
      // being up, and link rot is not a reason to fail a build.
      expect(link.url, challenge.id).toMatch(/^https:\/\/zod\.dev\/[\w\-/]*(#[\w-]+)?$/u)
    }
  })

  it('gives each challenge distinct links', () => {
    for (const challenge of challenges) {
      const urls = challenge.docs.map((d) => d.url)
      expect(new Set(urls).size, challenge.id).toBe(urls.length)
    }
  })
})
