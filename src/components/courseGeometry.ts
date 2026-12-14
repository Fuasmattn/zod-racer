/**
 * The course, drawn as a measured rule rather than a progress bar.
 *
 * One drawing, one band, every screen that shows the course — so the geometry
 * lives here and nothing else needs to know it. A day is a tick you can count;
 * fives stand taller, tens taller again, and topic runs are called out
 * underneath as dimension lines. The tens carry no numeral: at this height the
 * tick itself is the scale, and the numbers were only labelling it twice.
 */

/** One day, in pixels. Wide enough that ticks are countable. */
export const PPD = 22
/** The axis the ticks hang from. */
export const AXIS = 26
/** The whole drawing: ticks above the axis, topic runs below. */
export const RULE_H = 62
/** Slack at the ends, enough to keep day one's tick off the edge. */
export const PAD = 24

/** The cell a day occupies, from its own tick to the next one. */
export const CELL_TOP = 8
export const CELL_H = 26

export const dayX = (pad: number, i: number): number => pad + i * PPD
/** The centre of day `i`'s cell — where a hit area or a caret sits. */
export const cellCentre = (pad: number, i: number): number => dayX(pad, i) + PPD / 2
export const ruleWidth = (pad: number, days: number): number => days * PPD + pad * 2

export type Span = {
  topic: string
  /** already formatted: the band wants the name and the run's progress */
  text: string
  a: number
  b: number
  /** the day index this run ends before — which run the frontier is in */
  upto: number
}

export type TopicRun = { topic: string; label: string; count: number }

/** Topic runs laid out along the rule, in course order. */
export function spansFrom(
  topics: readonly TopicRun[],
  pad: number,
  text: (run: TopicRun, from: number) => string,
): Span[] {
  let index = 0
  return topics.map((run) => {
    const a = dayX(pad, index)
    const from = index
    index += run.count
    return { topic: run.topic, text: text(run, from), a, b: dayX(pad, index), upto: index }
  })
}

/**
 * Where the band is allowed to sit. Everything that moves it goes through
 * here — opening on a day, centring the day in play, and putting the view
 * back where it was after the window changes width.
 */
export function clampScroll(target: number, viewW: number, pad: number, days: number): number {
  return Math.max(0, Math.min(target, ruleWidth(pad, days) - viewW))
}

/** Scrolled so day `i` sits under the middle of the window, as near as it can. */
export function centreOf(i: number, viewW: number, pad: number, days: number): number {
  return clampScroll(cellCentre(pad, i) - viewW / 2, viewW, pad, days)
}
