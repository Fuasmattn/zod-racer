import { describe, expect, it } from 'vitest'
import {
  BASE_SPEED,
  DAMAGE_RECOVERY_S,
  DURATION,
  GROUNDED,
  HIT_DAMAGE,
  HOVER,
  MAX_TIER,
  createMotion,
  cruiseSpeed,
  step,
  trigger,
  type MotionState,
} from '../src/racer/motion'

/** Runs the machine forward in 60fps frames. */
function run(state: MotionState, seconds: number): MotionState {
  let s = state
  for (let t = 0; t < seconds; t += 1 / 60) s = step(s, 1 / 60)
  return s
}

const left = () => 0.1
const right = () => 0.9

describe('cruise', () => {
  it('holds tier-0 cruise speed at hover height with healthy engines', () => {
    const s = run(createMotion(), 3)
    expect(s.speed).toBeCloseTo(BASE_SPEED, 0)
    expect(s.altitude).toBeCloseTo(HOVER, 2)
    expect(s.engineL).toBeCloseTo(1, 1)
    expect(s.engineR).toBeCloseTo(1, 1)
    expect(s.distance).toBeGreaterThan(BASE_SPEED * 2.9)
  })

  it('survives a huge frame from a backgrounded tab', () => {
    const s = step(createMotion(), 30)
    expect(Number.isFinite(s.speed)).toBe(true)
    expect(Number.isFinite(s.roll)).toBe(true)
  })
})

describe('hit', () => {
  it('costs a quarter of the hull and jolts the ship', () => {
    const s = trigger(createMotion(), 'hit', right)
    expect(s.damage).toBe(HIT_DAMAGE)
    expect(s.shake).toBe(1)
    expect(s.rollVel).not.toBe(0)
  })

  it('stacks across repeated failures and caps at fully damaged', () => {
    let s = createMotion()
    for (let i = 0; i < 6; i++) s = trigger(s, 'hit', right)
    expect(s.damage).toBe(1)
  })

  it('sputters the engine on the side it landed', () => {
    const s = run(trigger(createMotion(), 'hit', left), 0.4)
    expect(s.hitSide).toBe(-1)
    expect(s.engineL).toBeLessThan(s.engineR)
  })

  it('knocks speed down, and a damaged ship cruises slower afterwards', () => {
    const hit = trigger(createMotion(), 'hit', right)
    expect(run(hit, 0.5).speed).toBeLessThan(BASE_SPEED * 0.8)

    const settled = run(trigger(hit, 'hit', right), 4)
    expect(settled.speed).toBeLessThan(BASE_SPEED - 3)
    expect(Math.abs(settled.speed - cruiseSpeed(0, settled.damage))).toBeLessThan(1)
  })

  it('wobbles back to level once the jolt is over', () => {
    const s = run(trigger(createMotion(), 'hit', right), DURATION.hit + 1)
    expect(Math.abs(s.roll)).toBeLessThan(0.01)
    expect(s.shake).toBeLessThan(0.05)
  })

  it('heals on its own, slowly', () => {
    const s = trigger(createMotion(), 'hit', right)
    expect(run(s, 2).damage).toBeGreaterThan(0.1)
    expect(run(s, HIT_DAMAGE * DAMAGE_RECOVERY_S + 0.5).damage).toBe(0)
  })

  it('cuts a boost short', () => {
    const boosting = run(trigger(createMotion(), 'boost'), 0.3)
    expect(trigger(boosting, 'hit', right).action).toBeNull()
  })
})

describe('boost', () => {
  it('surges past cruise, then settles one tier faster', () => {
    const s = trigger(createMotion(), 'boost')
    expect(s.tier).toBe(1)

    const peak = run(s, 0.5)
    expect(peak.speed).toBeGreaterThan(BASE_SPEED * 1.15)
    expect(Math.max(peak.engineL, peak.engineR)).toBeGreaterThan(1.3)
    expect(peak.surge).toBeGreaterThan(0.5)

    const settled = run(s, DURATION.boost + 3)
    expect(settled.action).toBeNull()
    expect(settled.speed).toBeCloseTo(cruiseSpeed(1, 0), 0)
  })

  it('repairs all damage', () => {
    let s = createMotion()
    for (let i = 0; i < 3; i++) s = trigger(s, 'hit', right)
    s = run(trigger(s, 'boost'), DURATION.boost + 0.1)
    expect(s.damage).toBe(0)
  })

  it('tops out at the last tier', () => {
    let s = createMotion()
    for (let i = 0; i < MAX_TIER + 3; i++) s = run(trigger(s, 'boost'), DURATION.boost + 0.1)
    expect(s.tier).toBe(MAX_TIER)
  })
})

describe('stall', () => {
  it('cuts the engines and drops the ship onto the ground', () => {
    const s = run(trigger(createMotion(), 'stall'), 1.2)
    expect(s.engineL).toBeLessThan(0.05)
    expect(s.engineR).toBeLessThan(0.05)
    expect(s.binder).toBeLessThan(0.05)
    expect(s.altitude).toBeLessThan(GROUNDED + 0.05)
    expect(s.scrape).toBeGreaterThan(0)
    expect(s.flaps).toBeGreaterThan(0.8)
  })

  it('re-ignites and climbs back to hover', () => {
    const s = run(trigger(createMotion(), 'stall'), DURATION.stall + 1.5)
    expect(s.action).toBeNull()
    expect(s.engineL).toBeGreaterThan(0.85)
    expect(s.altitude).toBeCloseTo(HOVER, 1)
    expect(s.scrape).toBe(0)
  })

  it('holds a boost until the engines are back, then plays it', () => {
    const stalled = run(trigger(createMotion(), 'stall'), 0.5)
    const queued = trigger(stalled, 'boost')
    expect(queued.tier).toBe(0)
    expect(queued.action?.kind).toBe('stall')

    const after = run(queued, DURATION.stall - 0.5 + 0.05)
    expect(after.action?.kind).toBe('boost')
    expect(after.tier).toBe(1)
    expect(after.queue).toEqual([])
  })
})

describe('launch', () => {
  it('waits parked with idling engines until told to go', () => {
    const parked = run(createMotion({ parked: true }), 3)
    expect(parked.speed).toBe(0)
    expect(parked.binder).toBeLessThan(0.05)
    expect(parked.engineL).toBeLessThan(0.3)
  })

  it('spools up from a standstill, then goes to cruise', () => {
    const s = trigger(createMotion({ parked: true }), 'launch')
    const spooling = run(s, 0.6)
    expect(spooling.speed).toBeLessThan(1)
    expect(spooling.engineL).toBeGreaterThan(0.5)

    const away = run(s, DURATION.launch + 2.5)
    expect(away.parked).toBe(false)
    expect(away.speed).toBeCloseTo(BASE_SPEED, 0)
  })

  it('brakes a moving ship to a stop before spooling', () => {
    const s = run(trigger(createMotion(), 'launch'), 0.75)
    expect(s.speed).toBeLessThan(BASE_SPEED * 0.1)
  })
})
