import { describe, expect, it } from 'vitest'
import { deepEqual, grade } from '../src/game/grader'
import type { Fixture } from '../src/challenges/types'

describe('grade', () => {
  it('passes a valid fixture the schema accepted', () => {
    const f: Fixture = { input: 'hi', expect: 'valid' }
    expect(grade(f, { success: true, data: 'hi' })).toEqual({ pass: true, detail: { kind: 'ok' } })
  })

  it('passes an invalid fixture the schema rejected', () => {
    const f: Fixture = { input: '', expect: 'invalid' }
    expect(grade(f, { success: false, error: 'too small' })).toEqual({
      pass: true,
      detail: { kind: 'ok' },
    })
  })

  it('fails, with the schema error, when a valid fixture was rejected', () => {
    const f: Fixture = { input: 'hi', expect: 'valid' }
    const r = grade(f, { success: false, error: 'Expected number' })
    expect(r.pass).toBe(false)
    expect(r.detail).toEqual({ kind: 'expectedValidGotRejected', error: 'Expected number' })
  })

  it('fails, with the parsed value, when an invalid fixture was accepted', () => {
    const f: Fixture = { input: '', expect: 'invalid' }
    const r = grade(f, { success: true, data: '' })
    expect(r.pass).toBe(false)
    expect(r.detail).toEqual({ kind: 'expectedInvalidGotParsed', parsed: '' })
  })

  it('fails when the parsed output does not match the expected output', () => {
    const f: Fixture = { input: ' hi ', expect: 'valid', output: 'hi' }
    const r = grade(f, { success: true, data: ' hi ' })
    expect(r.pass).toBe(false)
    expect(r.detail).toEqual({ kind: 'outputMismatch', parsed: ' hi ', expected: 'hi' })
  })

  it('passes when the parsed output matches the expected output', () => {
    const f: Fixture = { input: ' hi ', expect: 'valid', output: 'hi' }
    expect(grade(f, { success: true, data: 'hi' }).pass).toBe(true)
  })

  it('ignores the parsed value when the fixture declares no output', () => {
    const f: Fixture = { input: 'hi', expect: 'valid' }
    expect(grade(f, { success: true, data: 'ANYTHING' }).pass).toBe(true)
  })

  it('compares an expected Date output by time, not identity', () => {
    const f: Fixture = {
      input: '2026-04-30T00:00:00.000Z',
      expect: 'valid',
      output: new Date('2026-04-30T00:00:00.000Z'),
    }
    const r = grade(f, { success: true, data: new Date('2026-04-30T00:00:00.000Z') })
    expect(r.pass).toBe(true)
  })

  it('fails on a Date output with the wrong time', () => {
    const f: Fixture = { input: 'x', expect: 'valid', output: new Date('2026-04-30T00:00:00.000Z') }
    expect(grade(f, { success: true, data: new Date('2020-01-01T00:00:00.000Z') }).pass).toBe(false)
  })

  it('treats an explicitly undefined output as a value to match', () => {
    const f: Fixture = { input: undefined, expect: 'valid', output: undefined }
    expect(grade(f, { success: true, data: undefined }).pass).toBe(true)
    expect(grade(f, { success: true, data: 'x' }).pass).toBe(false)
  })
})

describe('deepEqual', () => {
  it('compares primitives', () => {
    expect(deepEqual(1, 1)).toBe(true)
    expect(deepEqual('a', 'a')).toBe(true)
    expect(deepEqual(null, null)).toBe(true)
    expect(deepEqual(undefined, undefined)).toBe(true)
    expect(deepEqual(1, '1')).toBe(false)
    expect(deepEqual(null, undefined)).toBe(false)
  })

  it('treats NaN as equal to itself, so a NaN output is expressible', () => {
    expect(deepEqual(NaN, NaN)).toBe(true)
  })

  it('does not conflate 0 and -0', () => {
    expect(deepEqual(0, -0)).toBe(false)
  })

  it('compares arrays element-wise, including length', () => {
    expect(deepEqual([1, 2, 3], [1, 2, 3])).toBe(true)
    expect(deepEqual([1, 2], [1, 2, 3])).toBe(false)
    expect(deepEqual([{ a: 1 }], [{ a: 1 }])).toBe(true)
  })

  it('does not treat an array as equal to a like-keyed object', () => {
    expect(deepEqual([1], { 0: 1, length: 1 })).toBe(false)
  })

  it('compares plain objects by keys and values, order-independently', () => {
    expect(deepEqual({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(true)
    expect(deepEqual({ a: 1 }, { a: 1, b: 2 })).toBe(false)
    expect(deepEqual({ a: 1, b: 2 }, { a: 1 })).toBe(false)
  })

  it('distinguishes a missing key from an explicitly undefined one', () => {
    expect(deepEqual({ a: 1 }, { a: 1, b: undefined })).toBe(false)
  })

  it('compares nested structures', () => {
    expect(deepEqual({ a: [{ b: new Date(0) }] }, { a: [{ b: new Date(0) }] })).toBe(true)
    expect(deepEqual({ a: [{ b: new Date(0) }] }, { a: [{ b: new Date(1) }] })).toBe(false)
  })

  it('compares Dates by time', () => {
    expect(deepEqual(new Date(1000), new Date(1000))).toBe(true)
    expect(deepEqual(new Date(1000), new Date(2000))).toBe(false)
  })

  it('compares Maps by entries, order-independently', () => {
    expect(
      deepEqual(
        new Map([
          ['a', 1],
          ['b', 2],
        ]),
        new Map([
          ['b', 2],
          ['a', 1],
        ]),
      ),
    ).toBe(true)
    expect(deepEqual(new Map([['a', 1]]), new Map([['a', 2]]))).toBe(false)
    expect(deepEqual(new Map([['a', 1]]), new Map())).toBe(false)
  })

  it('compares Map values deeply', () => {
    expect(deepEqual(new Map([['a', { x: 1 }]]), new Map([['a', { x: 1 }]]))).toBe(true)
    expect(deepEqual(new Map([['a', { x: 1 }]]), new Map([['a', { x: 2 }]]))).toBe(false)
  })

  it('compares Sets by membership, order-independently', () => {
    expect(deepEqual(new Set([1, 2]), new Set([2, 1]))).toBe(true)
    expect(deepEqual(new Set([1]), new Set([1, 2]))).toBe(false)
  })

  it('compares Sets of objects structurally, not by reference', () => {
    expect(deepEqual(new Set([{ a: 1 }]), new Set([{ a: 1 }]))).toBe(true)
    expect(deepEqual(new Set([{ a: 1 }]), new Set([{ a: 2 }]))).toBe(false)
  })

  it('does not confuse different container types', () => {
    expect(deepEqual(new Set([1]), [1])).toBe(false)
    expect(deepEqual(new Map(), {})).toBe(false)
    expect(deepEqual(new Date(0), 0)).toBe(false)
  })
})

describe('grade — error message expectations', () => {
  it('passes when the rejection message contains the expected fragment', () => {
    const f: Fixture = { input: 'x', expect: 'invalid', errorContains: 'at least 8' }
    expect(grade(f, { success: false, error: 'Must be at least 8 characters' }).pass).toBe(true)
  })

  it('fails, showing the message it got, when the fragment is missing', () => {
    const f: Fixture = { input: 'x', expect: 'invalid', errorContains: 'at least 8' }
    const r = grade(f, { success: false, error: 'Too small: expected string to have >=8 characters' })
    expect(r.pass).toBe(false)
    expect(r.detail).toEqual({
      kind: 'errorMessageMismatch',
      error: 'Too small: expected string to have >=8 characters',
      expected: 'at least 8',
    })
  })

  it('matches the fragment case-insensitively, so casing is not the puzzle', () => {
    const f: Fixture = { input: 'x', expect: 'invalid', errorContains: 'At Least 8' }
    expect(grade(f, { success: false, error: 'must be at least 8 chars' }).pass).toBe(true)
  })

  it('still reports the plain rejection failure first when the input was accepted', () => {
    const f: Fixture = { input: 'x', expect: 'invalid', errorContains: 'at least 8' }
    const r = grade(f, { success: true, data: 'x' })
    expect(r.detail.kind).toBe('expectedInvalidGotParsed')
  })
})
