import { describe, expect, it } from 'vitest'
import {
  PAD,
  PPD,
  cellCentre,
  centreOf,
  clampScroll,
  dayX,
  ruleWidth,
  spansFrom,
} from '../src/components/courseGeometry'

const DAYS = 100
const FULL = ruleWidth(PAD, DAYS)

describe('the rule', () => {
  it('puts day one at the pad and spaces days evenly', () => {
    expect(dayX(PAD, 0)).toBe(PAD)
    expect(dayX(PAD, 10) - dayX(PAD, 9)).toBe(PPD)
  })

  it('centres a day between its own tick and the next', () => {
    expect(cellCentre(PAD, 0)).toBe(PAD + PPD / 2)
  })

  it('is the course plus slack at both ends', () => {
    expect(FULL).toBe(DAYS * PPD + PAD * 2)
  })

  it('lays topic runs end to end and says where each one stops', () => {
    const spans = spansFrom(
      [
        { topic: 'a', label: 'first steps', count: 8 },
        { topic: 'b', label: 'strings', count: 10 },
      ],
      0,
      (run) => run.label,
    )
    expect(spans[0]).toMatchObject({ topic: 'a', text: 'first steps', a: 0, b: 8 * PPD, upto: 8 })
    expect(spans[1]).toMatchObject({ a: 8 * PPD, b: 18 * PPD, upto: 18 })
  })

  it('formats each label through the caller, which knows where the run starts', () => {
    const spans = spansFrom(
      [{ topic: 'a', label: 'first steps', count: 8 }],
      0,
      (run, from) => `${run.label} ${from + 1}-${from + run.count}`,
    )
    expect(spans[0]?.text).toBe('first steps 1-8')
  })
})

describe('the band window', () => {
  it('never scrolls past either end of the course', () => {
    expect(clampScroll(-500, 800, PAD, DAYS)).toBe(0)
    expect(clampScroll(1e6, 800, PAD, DAYS)).toBe(FULL - 800)
  })

  it('stays at nought when the whole course fits', () => {
    expect(clampScroll(200, FULL + 100, PAD, DAYS)).toBe(0)
  })

  it('centres a mid-course day when there is room either side', () => {
    expect(centreOf(50, 800, PAD, DAYS)).toBeCloseTo(cellCentre(PAD, 50) - 400)
  })

  it('clamps rather than centring at the ends', () => {
    expect(centreOf(0, 800, PAD, DAYS)).toBe(0)
    expect(centreOf(DAYS - 1, 800, PAD, DAYS)).toBe(FULL - 800)
  })

  it('keeps the day under the centre of the window when the window shrinks', () => {
    const wide = 1200
    const narrow = 700
    const at = centreOf(50, wide, PAD, DAYS)
    const anchor = at + wide / 2
    const after = clampScroll(anchor - narrow / 2, narrow, PAD, DAYS)
    expect(after + narrow / 2).toBeCloseTo(anchor)
  })

  it('does not drag a reader back to where the work is when the window shrinks', () => {
    const anchor = cellCentre(PAD, 80)
    const after = clampScroll(anchor - 700 / 2, 700, PAD, DAYS)
    expect(after + 700 / 2).toBeCloseTo(anchor)
  })
})
