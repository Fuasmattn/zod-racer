import { describe, expect, it, vi } from 'vitest'
import {
  CHECKPOINTS,
  END_STATION,
  FINISH_STATION,
  ITEMS,
  START_STATION,
  centreX,
  headingAt,
  racingLine,
  tangentAt,
  widthAt,
  type Arch,
  type Rock,
} from '../src/race/course'
import {
  COUNTDOWN_S,
  DAMAGE_THRESHOLD,
  RELIGHT_AT,
  RESPAWN_PENALTY_S,
  collide,
  createRace,
  crossCheckpoint,
  crossFinish,
  formatDelta,
  formatTime,
  hitPad,
  isWrecked,
  respawn,
  splitDelta,
  stepRace,
  thrust,
  type RaceInput,
  type RaceState,
} from '../src/race/rules'

const idle: RaceInput = { steer: 0, boost: false, brake: false }
const boost: RaceInput = { steer: 0, boost: true, brake: false }

function run(state: RaceState, input: RaceInput, seconds: number): RaceState {
  let s = state
  for (let t = 0; t < seconds - 1e-9; t += 1 / 120) s = stepRace(s, input, 1 / 120)
  return s
}

const racing = () => run(createRace(), idle, COUNTDOWN_S + 0.01)

describe('the course', () => {
  it('runs from the start line past the finish to an end wall', () => {
    expect(START_STATION).toBeLessThan(CHECKPOINTS[0]!)
    expect(CHECKPOINTS[CHECKPOINTS.length - 1]!).toBeLessThan(FINISH_STATION)
    expect(FINISH_STATION).toBeLessThan(END_STATION)
  })

  it('is never narrower than a ship can fit through', () => {
    for (let s = 0; s <= END_STATION; s += 5) expect(widthAt(s)).toBeGreaterThanOrEqual(8)
  })

  it('bends smoothly: no kinks in heading', () => {
    let previous = headingAt(0)
    for (let s = 2; s <= END_STATION; s += 2) {
      const h = headingAt(s)
      expect(Math.abs(h - previous)).toBeLessThan(0.05)
      previous = h
    }
  })

  it('always points down the course', () => {
    for (let s = 0; s <= END_STATION; s += 50) expect(tangentAt(s).z).toBeLessThan(-0.8)
  })

  it('keeps every rock and pad inside the canyon walls', () => {
    for (const item of ITEMS) {
      if (item.kind === 'arch') continue
      const half = widthAt(item.s) / 2
      const reach = item.kind === 'rock' ? item.radius : 2
      expect(Math.abs(item.x - centreX(item.s)) + reach).toBeLessThan(half)
    }
  })

  it('gives every arch an opening inside the canyon, tall enough to fly under', () => {
    const arches = ITEMS.filter((i): i is Arch => i.kind === 'arch')
    expect(arches.length).toBeGreaterThanOrEqual(6)
    for (const arch of arches) {
      const half = widthAt(arch.s) / 2
      expect(Math.abs(arch.x - centreX(arch.s)) + arch.gap / 2).toBeLessThan(half)
      expect(arch.gap).toBeGreaterThanOrEqual(6)
      expect(arch.clearance).toBeGreaterThan(4.5)
    }
  })

  it('leaves a way through the rock field at every station', () => {
    const rocks = ITEMS.filter((i): i is Rock => i.kind === 'rock' && i.s > 3450 && i.s < 4400)
    expect(rocks.length).toBeGreaterThan(30)
    for (let s = 3480; s < 4380; s += 6) {
      const half = widthAt(s) / 2 - 3
      const near = rocks.filter((r) => Math.abs(r.s - s) < r.radius + 2)
      let open = false
      for (let lateral = -half; lateral <= half && !open; lateral += 0.5) {
        const x = centreX(s) + lateral
        open = near.every((r) => Math.abs(r.x - x) > r.radius + 2.6)
      }
      expect(open, `blocked at station ${s}`).toBe(true)
    }
  })

  it('has a racing line that clears every rock and threads every arch', () => {
    for (let s = START_STATION; s < FINISH_STATION; s += 2) {
      const x = centreX(s) + racingLine(s)
      expect(Math.abs(racingLine(s)) + 2.5, `off the canyon at ${s}`).toBeLessThan(widthAt(s) / 2)
      for (const item of ITEMS) {
        if (item.kind === 'rock' && Math.abs(item.s - s) < item.radius) {
          expect(Math.abs(item.x - x), `rock at ${item.s.toFixed(0)}`).toBeGreaterThan(item.radius + 2.5)
        }
        if (item.kind === 'arch' && Math.abs(item.s - s) < 3) {
          expect(Math.abs(item.x - x) + 2.5, `arch at ${item.s}`).toBeLessThan(item.gap / 2)
        }
      }
    }
  })

  it('is the same every time it is built', async () => {
    vi.resetModules()
    const again = await import('../src/race/course')
    expect(again.ITEMS).toEqual(ITEMS)
  })
})

describe('the countdown', () => {
  it('holds the clock at zero and gives no thrust until go', () => {
    const s = run(createRace(), boost, COUNTDOWN_S - 0.5)
    expect(s.phase).toBe('countdown')
    expect(s.time).toBe(0)
    expect(thrust(s, boost)).toBe(0)
    expect(s.heat).toBe(0)
  })

  it('starts the clock on go, carrying the overshoot', () => {
    const s = stepRace({ ...createRace(), countdown: 0.004 }, idle, 0.01)
    expect(s.phase).toBe('racing')
    expect(s.time).toBeCloseTo(0.006, 6)
  })
})

describe('heat', () => {
  it('builds while boosting and stalls the engines when full', () => {
    const hot = run(racing(), boost, 3.6)
    expect(hot.overheated).toBe(true)
    expect(thrust(hot, boost)).toBe(0)
  })

  it('relights once the engines have cooled', () => {
    const hot = run(racing(), boost, 3.6)
    const cooled = run(hot, idle, (1 - RELIGHT_AT) / 0.45 + 0.05)
    expect(cooled.overheated).toBe(false)
    expect(thrust(cooled, idle)).toBeGreaterThan(0)
  })

  it('cools off the boost', () => {
    const warm = run(racing(), boost, 1.5)
    expect(run(warm, idle, 4).heat).toBeLessThan(warm.heat)
  })

  it('makes boosting worth it while the engines can take it', () => {
    const s = racing()
    expect(thrust(s, boost)).toBeGreaterThan(thrust(s, idle))
  })
})

describe('damage', () => {
  it('ignores scrapes under the threshold', () => {
    expect(collide(racing(), DAMAGE_THRESHOLD * 0.9).damage).toBe(0)
  })

  it('costs hull for a real hit and caps thrust', () => {
    const s = racing()
    const hurt = collide(s, DAMAGE_THRESHOLD + 35)
    expect(hurt.damage).toBeCloseTo(0.5, 2)
    expect(thrust(hurt, idle)).toBeLessThan(thrust(s, idle))
  })

  it('never goes past fully damaged, and heals slowly', () => {
    const wrecked = collide(racing(), 1e9)
    expect(wrecked.damage).toBe(1)
    expect(run(wrecked, idle, 10).damage).toBeCloseTo(0.75, 2)
  })
})

describe('pads', () => {
  it('push for a moment, then wear off', () => {
    const s = hitPad(racing())
    expect(thrust(s, idle)).toBeGreaterThan(thrust(racing(), idle) + 0.5)
    expect(run(s, idle, 2).pad).toBe(0)
  })
})

describe('checkpoints and the finish', () => {
  it('records splits in order and ignores repeats', () => {
    let s = run(racing(), idle, 10)
    s = crossCheckpoint(s, 0)
    s = crossCheckpoint(s, 0)
    s = crossCheckpoint(s, 2)
    expect(s.splits).toHaveLength(1)
    expect(s.splits[0]).toBeCloseTo(10, 1)
  })

  it('refuses a finish that skipped a checkpoint', () => {
    let s = crossCheckpoint(racing(), 0)
    s = crossFinish(s)
    expect(s.phase).toBe('racing')
  })

  it('stops the clock at the line', () => {
    let s = racing()
    for (let i = 0; i < CHECKPOINTS.length; i++) s = crossCheckpoint(run(s, idle, 5), i)
    s = crossFinish(run(s, idle, 5))
    expect(s.phase).toBe('finished')
    const stopped = run(s, idle, 3)
    expect(stopped.time).toBe(s.time)
    expect(stopped.finishTime).toBe(s.time)
  })
})

describe('respawn', () => {
  it('costs a penalty, keeps the splits, and patches up a wreck partway', () => {
    let s = crossCheckpoint(run(racing(), idle, 20), 0)
    s = collide(s, 1e9)
    expect(isWrecked(s)).toBe(true)
    const before = s.time
    s = respawn(s)
    expect(s.time).toBeCloseTo(before + RESPAWN_PENALTY_S, 6)
    expect(s.penalties).toBe(RESPAWN_PENALTY_S)
    expect(s.splits).toHaveLength(1)
    expect(isWrecked(s)).toBe(false)
    expect(s.damage).toBeCloseTo(0.4, 6)
  })
})

describe('formatting', () => {
  it('prints race times and splits', () => {
    expect(formatTime(74.623)).toBe('1:14.62')
    expect(formatTime(5.5)).toBe('0:05.50')
    expect(formatDelta(0.84)).toBe('+0.84')
    expect(formatDelta(-1.2)).toBe('−1.20')
    expect(splitDelta([30, 61], [31, 60], 1)).toBeCloseTo(1, 6)
    expect(splitDelta([30], null, 0)).toBeNull()
  })
})
