import { describe, expect, it } from 'vitest'
import { preview } from '../src/components/ResultsGrid'

describe('preview', () => {
  it('writes the values JSON cannot', () => {
    // JSON.stringify turns all three of these into "null" or "0", which would
    // make the bounded-number ledger list the same input three times.
    expect(preview(NaN)).toBe('NaN')
    expect(preview(Infinity)).toBe('Infinity')
    expect(preview(-Infinity)).toBe('-Infinity')
    expect(preview(-0)).toBe('-0')
    expect(preview(undefined)).toBe('undefined')
  })

  it('keeps ordinary values recognisable', () => {
    expect(preview(0)).toBe('0')
    expect(preview(37.5)).toBe('37.5')
    expect(preview('37')).toBe('"37"')
    expect(preview(null)).toBe('null')
    expect(preview(true)).toBe('true')
    expect(preview({ a: 1 })).toBe('{"a":1}')
    expect(preview([1, 2])).toBe('[1,2]')
  })

  it('names the shapes JSON would flatten', () => {
    expect(preview(new Date('2026-04-30T00:00:00.000Z'))).toBe('Date(2026-04-30T00:00:00.000Z)')
    expect(preview(new Map([['a', 1]]))).toBe('Map(1)')
    expect(preview(new Set([1, 2]))).toBe('Set(2)')
    expect(preview(10n)).toBe('10n')
  })
})
