import { describe, expect, it } from 'vitest'
import { execute } from '../src/game/execute'
import type { Fixture } from '../src/challenges/types'

const NON_EMPTY_STRING: Fixture[] = [
  { input: '', expect: 'invalid' },
  { input: 'hi', expect: 'valid' },
  { input: 123, expect: 'invalid' },
  { input: 'a', expect: 'valid' },
]

const wrap = (body: string) => `import { z } from "zod"\nexport const schema = ${body}\n`

describe('execute', () => {
  it('compiles and grades a correct schema end to end', () => {
    const result = execute(wrap('z.string().min(1)'), NON_EMPTY_STRING)
    expect(result.kind).toBe('graded')
    if (result.kind !== 'graded') return
    expect(result.results.map((r) => r.pass)).toEqual([true, true, true, true])
  })

  it('grades an equivalent-but-differently-written schema identically', () => {
    const a = execute(wrap('z.string().min(1)'), NON_EMPTY_STRING)
    const b = execute(wrap('z.string().refine((s) => s.length > 0)'), NON_EMPTY_STRING)
    expect(a).toEqual(b)
  })

  it('reports which fixture an under-constrained schema missed', () => {
    const result = execute(wrap('z.string()'), NON_EMPTY_STRING)
    expect(result.kind).toBe('graded')
    if (result.kind !== 'graded') return
    expect(result.results.map((r) => r.pass)).toEqual([false, true, true, true])
    expect(result.results[0]?.detail).toEqual({ kind: 'expectedInvalidGotParsed', parsed: '' })
  })

  it('returns a compileError for syntactically invalid TypeScript', () => {
    const result = execute('export const schema = z.string(((', NON_EMPTY_STRING)
    expect(result.kind).toBe('compileError')
    if (result.kind !== 'compileError') return
    expect(result.message).toBeTruthy()
  })

  it('returns a runtimeError when the source compiles but exports no schema', () => {
    const result = execute('import { z } from "zod"\nconst notExported = z.string()\n', NON_EMPTY_STRING)
    expect(result.kind).toBe('runtimeError')
    if (result.kind !== 'runtimeError') return
    expect(result.message).toContain('export const schema')
  })

  it('returns a runtimeError when the export is not a Zod schema', () => {
    const result = execute('export const schema = 42\n', NON_EMPTY_STRING)
    expect(result.kind).toBe('runtimeError')
    if (result.kind !== 'runtimeError') return
    expect(result.message).toContain('not a Zod schema')
  })

  it('returns a runtimeError when the module body throws', () => {
    const result = execute('throw new Error("boom")\nexport const schema = 1\n', NON_EMPTY_STRING)
    expect(result.kind).toBe('runtimeError')
    if (result.kind !== 'runtimeError') return
    expect(result.message).toContain('boom')
  })

  it('refuses imports other than zod instead of silently resolving them', () => {
    const result = execute('import fs from "fs"\nexport const schema = fs\n', NON_EMPTY_STRING)
    expect(result.kind).toBe('runtimeError')
    if (result.kind !== 'runtimeError') return
    expect(result.message).toContain('Only "zod" is available')
  })

  it('counts a schema that throws mid-parse as a rejection, not a crash', () => {
    const source = wrap(`z.string().transform((s) => { if (s === "hi") { throw new Error("nope") } return s })`)
    const result = execute(source, [
      { input: 'hi', expect: 'invalid' },
      { input: 'ok', expect: 'valid' },
    ])
    expect(result.kind).toBe('graded')
    if (result.kind !== 'graded') return
    expect(result.results.map((r) => r.pass)).toEqual([true, true])
  })

  it('leaks nothing between runs — a second run is unaffected by the first', () => {
    execute('export const schema = 1\n', NON_EMPTY_STRING)
    const result = execute(wrap('z.string().min(1)'), NON_EMPTY_STRING)
    expect(result.kind).toBe('graded')
  })

  it('grades transform output, including Dates', () => {
    const source = wrap('z.string().transform((s) => new Date(s))')
    const result = execute(source, [
      {
        input: '2026-04-30T00:00:00.000Z',
        expect: 'valid',
        output: new Date('2026-04-30T00:00:00.000Z'),
      },
    ])
    expect(result.kind).toBe('graded')
    if (result.kind !== 'graded') return
    expect(result.results[0]?.pass).toBe(true)
  })

  it('surfaces the Zod message, with path, when a valid fixture is rejected', () => {
    const source = wrap('z.object({ a: z.string() })')
    const result = execute(source, [{ input: { a: 1 }, expect: 'valid' }])
    expect(result.kind).toBe('graded')
    if (result.kind !== 'graded') return
    const detail = result.results[0]?.detail
    expect(detail?.kind).toBe('expectedValidGotRejected')
    if (detail?.kind !== 'expectedValidGotRejected') return
    expect(detail.error).toContain('a: ')
  })
})
