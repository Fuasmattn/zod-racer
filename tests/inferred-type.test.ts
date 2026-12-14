import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { createTypeExtractor, type TypeEnv } from '../src/game/infer'

/**
 * The browser fetches `public/type-env.json`; here it is read off disk. Same
 * artifact, same shape, so a failure here is a real failure in the extractor
 * rather than a difference in how it was fed.
 */
let extract: (source: string) => string | null

beforeAll(() => {
  const raw = readFileSync(resolve(__dirname, '../public/type-env.json'), 'utf8')
  const env = JSON.parse(raw) as TypeEnv
  extract = createTypeExtractor(env)
}, 60_000)

const wrap = (body: string) => `import { z } from "zod"\nexport const schema = ${body}\n`

/** TypeScript's own formatting varies in whitespace; compare without it. */
const squash = (s: string | null) => (s ?? '').replace(/\s+/g, '')

describe('inferred type extraction', () => {
  it('reads a primitive schema', () => {
    expect(extract(wrap('z.string()'))).toBe('string')
  })

  it('reads an object shape', () => {
    const type = extract(wrap('z.object({ a: z.string() })'))
    expect(squash(type)).toContain('a:string')
  })

  it('marks an optional property as optional', () => {
    const type = extract(wrap('z.object({ a: z.string(), b: z.number().optional() })'))
    expect(squash(type)).toContain('a:string')
    expect(squash(type)).toMatch(/b\?:number/)
  })

  it('reads a union', () => {
    const type = extract(wrap('z.union([z.string(), z.number()])'))
    expect(squash(type)).toMatch(/string\|number|number\|string/)
  })

  it('reports the OUTPUT type of a transform, not the input', () => {
    const type = extract(wrap('z.string().transform((s) => new Date(s))'))
    expect(type).toBe('Date')
  })

  it('reads an array', () => {
    const type = extract(wrap('z.array(z.string())'))
    expect(squash(type)).toMatch(/string\[\]|Array<string>/)
  })

  it('reads a literal union from an enum', () => {
    const type = extract(wrap('z.enum(["a", "b"])'))
    expect(squash(type)).toMatch(/"a"\|"b"/)
  })

  it('returns null rather than guessing when the source does not compile', () => {
    expect(extract('export const schema = z.string(((')).toBeNull()
  })

  it('returns null when nothing named schema is exported', () => {
    expect(extract('import { z } from "zod"\nconst other = z.string()\n')).toBeNull()
  })

  it('does not return the literal string "any" for a real schema', () => {
    // The failure mode this whole artifact exists to prevent: lib or zod
    // declarations missing, every type collapsing to `any`, panel showing
    // nonsense with full confidence.
    expect(extract(wrap('z.object({ a: z.string() })'))).not.toBe('any')
  })

  it('is reusable across calls', () => {
    expect(extract(wrap('z.string()'))).toBe('string')
    expect(extract(wrap('z.number()'))).toBe('number')
    expect(extract(wrap('z.string()'))).toBe('string')
  })
})
