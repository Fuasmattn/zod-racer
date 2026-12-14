import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { CHECKPOINTS, FIELD_START, ITEMS, START_STATION, centreX, headingAt, widthAt, type Rock } from '../src/race/course'
import { RaceWorld, loadPhysics } from '../src/race/physics'
import { COUNTDOWN_S, RESPAWN_PENALTY_S, type RaceInput } from '../src/race/rules'
import { RaceSession, autopilot, type GameEvent } from '../src/race/session'

/**
 * Whole races, headless: the real Rapier world, the real rules, the
 * autopilot at the stick. Slow-ish (WASM), so each test drives one run.
 */

beforeAll(async () => {
  await loadPhysics()
})

const sessions: RaceSession[] = []
afterEach(() => {
  for (const s of sessions.splice(0)) s.world.dispose()
})

function race(best: number[] | null = null): RaceSession {
  const session = new RaceSession(new RaceWorld(), best)
  sessions.push(session)
  return session
}

/** Step until `done` or the time runs out; returns every event. */
function drive(
  session: RaceSession,
  pilot: (s: RaceSession) => RaceInput,
  done: (s: RaceSession) => boolean,
  maxSeconds = 120,
): GameEvent[] {
  const events: GameEvent[] = []
  for (let t = 0; t < maxSeconds && !done(session); t += 1 / 120) {
    session.stepOnce(pilot(session))
    events.push(...session.drain())
  }
  return events
}

const cruise = (s: RaceSession): RaceInput => ({ steer: autopilot(s.curr), boost: false, brake: false })
const finished = (s: RaceSession) => s.race.phase === 'finished'

describe('a lap on the racing line', () => {
  it('counts down, crosses every checkpoint in order and stops the clock at the line', () => {
    const session = race()
    const events = drive(session, cruise, finished)
    const kinds = events.map((e) => e.type)

    expect(kinds.slice(0, 4)).toEqual(['tick', 'tick', 'tick', 'go'])
    expect(events.filter((e) => e.type === 'checkpoint').map((e) => e.type === 'checkpoint' && e.index)).toEqual(
      CHECKPOINTS.map((_, i) => i),
    )
    expect(kinds).toContain('finish')
    expect(kinds).not.toContain('respawn')
    // a clean lap at cruise, no boost: the course is sized for a bit over a minute
    expect(session.race.finishTime).toBeGreaterThan(62)
    expect(session.race.finishTime).toBeLessThan(80)
    expect(session.race.damage).toBeLessThan(0.05)
    // the safe line rolls over some of the boost pads; the rest reward a braver one
    expect(kinds.filter((k) => k === 'pad').length).toBeGreaterThanOrEqual(2)
  })

  it('is faster on the boost, and reports splits against a best', () => {
    const plain = race()
    drive(plain, cruise, finished)
    const best = plain.race.splits

    const session = race(best)
    // boost whenever the engines are cool enough to take it, except through the arches
    const gauntlet = (st: number) => st > 2250 && st < 2900
    const events = drive(
      session,
      (s) => ({
        steer: autopilot(s.curr),
        boost: s.race.heat < 0.75 && !s.race.overheated && !gauntlet(s.station),
        brake: false,
      }),
      finished,
    )
    expect(session.race.respawns).toBe(0)
    expect(session.race.finishTime!).toBeLessThan(plain.race.finishTime! - 2)
    const splits = events.filter((e) => e.type === 'checkpoint')
    expect(splits.every((e) => e.type === 'checkpoint' && e.delta !== null && e.delta < 0)).toBe(true)
  })

  it('tows the pod on its ropes, trailing behind the engines', () => {
    const session = race()
    drive(session, cruise, (s) => s.station > 1000)
    const c = session.curr
    const behind = (c.podX - c.x) * Math.sin(c.heading) + (c.podZ - c.z) * Math.cos(c.heading)
    expect(behind).toBeGreaterThan(6)
    expect(behind).toBeLessThan(9.5)
    expect(c.podY).toBeGreaterThan(0.4)
    // and the engines float at their ride height
    expect(c.y).toBeGreaterThan(1.3)
    expect(c.y).toBeLessThan(2)
  })

  it('flies itself to a stop after the line', () => {
    const session = race()
    drive(session, cruise, finished)
    drive(session, cruise, () => false, 12)
    expect(Math.abs(session.curr.speed)).toBeLessThan(8)
  })
})

describe('hitting things', () => {
  it('a rock, head on at speed, wrecks the hull', () => {
    const rock = ITEMS.find((i): i is Rock => i.kind === 'rock' && i.s > FIELD_START && i.radius > 2.5)!
    const lateral = rock.x - centreX(rock.s)
    const session = race()
    drive(session, cruise, (s) => s.race.phase === 'racing')
    // a straight run-up at the rock, long enough to reach cruise
    session.warp(rock.s - 200, lateral)
    const events = drive(
      session,
      (s) => ({ steer: autopilot(s.curr, () => lateral), boost: false, brake: false }),
      (s) => s.station > rock.s + 10 || s.wreckedFor !== null || s.race.damage > 0.3,
      20,
    )
    const hit = events.find((e) => e.type === 'impact' && e.dv > 30)
    expect(hit).toBeDefined()
    expect(session.race.damage > 0.3 || session.wreckedFor !== null).toBe(true)
  })

  it('a long scrape down a wall costs next to nothing', () => {
    const session = race()
    drive(session, cruise, (s) => s.race.phase === 'racing')
    // hug the left wall of the wide start straight
    const hug = (s: number) => -(widthAt(s) / 2 - 1.5)
    const events = drive(
      session,
      (s) => ({ steer: autopilot(s.curr, hug), boost: false, brake: false }),
      (s) => s.station > 420,
    )
    const contacts = events.filter((e) => e.type === 'impact')
    expect(contacts.length).toBeGreaterThan(0)
    expect(session.race.damage).toBeLessThan(0.08)
    expect(session.curr.speed).toBeGreaterThan(50)
  })
})

describe('getting back on track', () => {
  it('turned around, the ship is put back facing the right way, for a penalty', () => {
    const session = race()
    drive(session, cruise, (s) => s.race.phase === 'racing')
    session.warp(800, 0, Math.PI)
    const events = drive(session, () => ({ steer: 0, boost: false, brake: false }), (s) => s.race.respawns > 0, 10)
    const kinds = events.map((e) => e.type)
    expect(kinds).toContain('wrongway')
    expect(kinds).toContain('respawn')
    expect(session.race.penalties).toBe(RESPAWN_PENALTY_S)
    expect(Math.abs(session.curr.heading - headingAt(session.station))).toBeLessThan(0.05)
  })

  it('holds the ship on the line through the countdown', () => {
    const session = race()
    drive(session, () => ({ steer: 1, boost: true, brake: false }), () => false, COUNTDOWN_S - 0.2)
    expect(session.station).toBeCloseTo(START_STATION, 0)
    expect(session.race.heat).toBe(0)
  })
})
