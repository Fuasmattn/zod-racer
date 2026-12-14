/**
 * One race: the rules, the physics world and the course, stepped together at
 * a fixed rate. The renderer and the HUD read from here; nothing in here
 * draws. Runs headless, which is how the tests drive a whole lap.
 */

import { CHECKPOINTS, FINISH_STATION, ITEMS, START_STATION, centreX, racingLine, stationOf, tangentAt, widthAt } from './course'
import { RaceWorld, STEP, YAW_RATE, createShipState, type Part, type ShipState } from './physics'
import {
  collide,
  createRace,
  crossCheckpoint,
  crossFinish,
  hitPad,
  isWrecked,
  respawn,
  splitDelta,
  stepRace,
  thrust,
  type RaceInput,
  type RaceState,
} from './rules'

export type GameEvent =
  | { type: 'tick'; n: number }
  | { type: 'go' }
  | { type: 'checkpoint'; index: number; time: number; delta: number | null }
  | { type: 'pad' }
  | { type: 'impact'; dv: number; part: Part; damage: number }
  | { type: 'overheat' }
  | { type: 'relight' }
  | { type: 'wreck' }
  | { type: 'respawn' }
  | { type: 'wrongway' }
  | { type: 'finish'; time: number }

/** a ship stuck this slow for this long is put back on the line */
const STUCK_SPEED = 4
const STUCK_S = 2.5
const WRONG_WAY_S = 1.6
/** how long a wreck stays down before the respawn */
const WRECK_S = 1.1
/** contacts closer together than this are one hit */
const IMPACT_WINDOW_S = 0.15
const STEER_RESPONSE = 7

const PADS = ITEMS.filter((i) => i.kind === 'pad')

export class RaceSession {
  race: RaceState = createRace()
  /** the ship one step ago and now; draw somewhere between, at `alpha` */
  readonly prev: ShipState = createShipState()
  readonly curr: ShipState = createShipState()
  alpha = 0
  /** the smoothed steer the physics is actually using, for the renderer to bank with */
  steer = 0
  /** contact strength this step (m/s), for sparks and grind; 0 when clear */
  contact = 0
  contactPart: Part | null = null
  /** seconds since the ship went down, while wrecked; null otherwise */
  wreckedFor: number | null = null
  wrongWay = false
  /** total time simulated, for animation */
  clock = 0

  private readonly events: GameEvent[] = []
  private acc = 0
  private pendingImpact = 0
  private pendingPart: Part | null = null
  private pendingAge = 0
  private stuckFor = 0
  private wrongFor = 0

  constructor(
    readonly world: RaceWorld,
    private readonly best: readonly number[] | null = null,
  ) {
    this.restart()
  }

  restart(): void {
    this.race = createRace()
    this.world.place(START_STATION)
    this.world.read(this.curr)
    this.world.read(this.prev)
    this.acc = 0
    this.steer = 0
    this.contact = 0
    this.pendingImpact = 0
    this.pendingAge = 0
    this.stuckFor = 0
    this.wrongFor = 0
    this.wreckedFor = null
    this.wrongWay = false
    this.events.length = 0
    this.events.push({ type: 'tick', n: Math.ceil(this.race.countdown) })
  }

  /** Everything that happened since the last call. */
  drain(): GameEvent[] {
    return this.events.splice(0)
  }

  get station(): number {
    return stationOf(this.curr.z)
  }

  /** Advance real time; runs as many fixed steps as fit. */
  advance(frameDt: number, input: RaceInput): void {
    this.acc += Math.min(frameDt, 0.1)
    while (this.acc >= STEP) {
      this.acc -= STEP
      this.stepOnce(input)
    }
    this.alpha = this.acc / STEP
  }

  stepOnce(input: RaceInput): void {
    const dt = STEP
    this.clock += dt
    const before = this.race

    // past the line the ship flies itself to a stop
    const finished = before.phase === 'finished'
    const down = this.wreckedFor !== null
    const effective: RaceInput = finished
      ? { steer: autopilot(this.curr), boost: false, brake: this.curr.speed > 6 }
      : down
        ? { steer: 0, boost: false, brake: true }
        : input
    this.steer += (effective.steer - this.steer) * (1 - Math.exp(-STEER_RESPONSE * dt))

    let race = stepRace(before, effective, dt)
    if (before.phase === 'countdown') {
      const was = Math.ceil(before.countdown)
      const now = Math.ceil(race.countdown)
      if (race.phase === 'racing') this.events.push({ type: 'go' })
      else if (now < was) this.events.push({ type: 'tick', n: now })
    }
    if (!before.overheated && race.overheated) this.events.push({ type: 'overheat' })
    if (before.overheated && !race.overheated) this.events.push({ type: 'relight' })

    const power = down ? 0 : thrust(race, effective)
    const prevStation = stationOf(this.curr.z)
    const prevX = this.curr.x
    const report = this.world.step({ thrust: power, steer: this.steer, brake: effective.brake })

    // swap buffers: prev ← curr, curr ← world
    copyShip(this.curr, this.prev)
    this.world.read(this.curr)
    const station = stationOf(this.curr.z)

    // hits: contacts close together add up to one impact
    this.contact = report.impact > 0.05 ? report.impact / dt : 0
    this.contactPart = report.part
    if (report.impact > 0.05) {
      this.pendingImpact += report.impact
      this.pendingAge += dt
      if (report.part) this.pendingPart = report.part
    }
    if (this.pendingImpact > 0 && (report.impact <= 0.05 || this.pendingAge >= IMPACT_WINDOW_S)) {
      const was = race.damage
      race = collide(race, this.pendingImpact)
      this.events.push({ type: 'impact', dv: this.pendingImpact, part: this.pendingPart ?? 'L', damage: race.damage - was })
      this.pendingImpact = 0
      this.pendingAge = 0
      this.pendingPart = null
    }

    if (race.phase === 'racing') {
      // checkpoints and the line, by station: the course never doubles back
      for (let i = 0; i < CHECKPOINTS.length; i++) {
        const cp = CHECKPOINTS[i]!
        if (prevStation < cp && station >= cp) {
          const crossed = crossCheckpoint(race, i)
          if (crossed !== race) {
            race = crossed
            this.events.push({ type: 'checkpoint', index: i, time: race.time, delta: splitDelta(race.splits, this.best, i) })
          }
        }
      }
      if (prevStation < FINISH_STATION && station >= FINISH_STATION) {
        race = crossFinish(race)
        if (race.phase === 'finished') this.events.push({ type: 'finish', time: race.time })
      }

      for (const pad of PADS) {
        if (prevStation < pad.s && station >= pad.s) {
          const t = (pad.s - prevStation) / Math.max(1e-6, station - prevStation)
          const x = prevX + (this.curr.x - prevX) * t
          if (Math.abs(x - pad.x) < 3.2) {
            race = hitPad(race)
            this.events.push({ type: 'pad' })
          }
        }
      }

      // a wreck goes down, then comes back on the line
      if (this.wreckedFor === null && isWrecked(race)) {
        this.wreckedFor = 0
        this.events.push({ type: 'wreck' })
      }
    }

    if (this.wreckedFor !== null) {
      this.wreckedFor += dt
      if (this.wreckedFor >= WRECK_S) this.respawnHere(race)
      else this.race = race
      return
    }

    if (race.phase === 'racing') {
      const t = tangentAt(station)
      const fx = -Math.sin(this.curr.heading)
      const fz = -Math.cos(this.curr.heading)
      const facing = fx * t.x + fz * t.z
      this.wrongFor = facing < -0.3 ? this.wrongFor + dt : 0
      const wrong = this.wrongFor > 0.4
      if (wrong && !this.wrongWay) this.events.push({ type: 'wrongway' })
      this.wrongWay = wrong
      this.stuckFor = Math.abs(this.curr.speed) < STUCK_SPEED && !race.overheated ? this.stuckFor + dt : 0
      // a backstop: nothing should get through the walls, but if it does, it comes back
      const outside = Math.abs(this.curr.x - centreX(station)) > widthAt(station) / 2 + 1.5
      if (this.wrongFor > WRONG_WAY_S || this.stuckFor > STUCK_S || outside) {
        this.respawnHere(race)
        return
      }
    }

    this.race = race
  }

  /** Jump the ship to a station, at rest, without a penalty. For tests and the dev bench. */
  warp(station: number, lateral = racingLine(station), turn = 0): void {
    this.world.place(station, lateral, turn)
    this.world.read(this.curr)
    copyShip(this.curr, this.prev)
    this.pendingImpact = 0
    this.pendingAge = 0
  }

  private respawnHere(race: RaceState): void {
    // a little way back, on the clear line, so the ship is not dropped on the rock it hit
    const station = Math.max(START_STATION, Math.min(FINISH_STATION - 20, this.station - 25))
    this.world.place(station, racingLine(station))
    this.world.read(this.curr)
    copyShip(this.curr, this.prev)
    this.race = respawn(race)
    this.wreckedFor = null
    this.wrongWay = false
    this.wrongFor = 0
    this.stuckFor = 0
    this.pendingImpact = 0
    this.pendingAge = 0
    this.events.push({ type: 'respawn' })
  }
}

function copyShip(from: ShipState, to: ShipState): void {
  to.x = from.x
  to.y = from.y
  to.z = from.z
  to.heading = from.heading
  to.vx = from.vx
  to.vy = from.vy
  to.vz = from.vz
  to.speed = from.speed
  to.slip = from.slip
  to.yawRate = from.yawRate
  to.podX = from.podX
  to.podY = from.podY
  to.podZ = from.podZ
  to.podVx = from.podVx
  to.podVz = from.podVz
  for (let i = 0; i < 4; i++) to.hover[i] = from.hover[i]!
}

/**
 * Follows a line down the canyon: feeds forward the line's own curvature, so
 * bends need no error to steer through, and corrects heading and offset on
 * top. Flies the ship past the finish, and drives the headless tests.
 */
export function autopilot(ship: ShipState, line: (s: number) => number = racingLine): number {
  const s = stationOf(ship.z)
  const speed = Math.hypot(ship.vx, ship.vz)
  const lineX = (at: number) => centreX(at) + line(at)
  // the line's heading, and how fast it turns per metre, a little ahead to cover the lag
  const ahead = s + speed * 0.25
  const headingOf = (at: number) => Math.atan2(-(lineX(at + 1) - lineX(at - 1)) / 2, 1)
  const pathHeading = headingOf(ahead)
  const curvature = (headingOf(ahead + 4) - headingOf(ahead - 4)) / 8
  // aim where the ship is going, not where its nose points: it drifts
  const course = speed > 5 ? Math.atan2(-ship.vx, -ship.vz) : ship.heading
  // and where it will be going once the steering lag has caught up
  let headingError = pathHeading - (course + ship.yawRate * 0.35)
  while (headingError > Math.PI) headingError -= Math.PI * 2
  while (headingError < -Math.PI) headingError += Math.PI * 2
  const offLine = ship.x - lineX(s)
  // heading increases to the left; positive steer turns right
  const yaw = curvature * speed + headingError * 1.6 + Math.max(-0.3, Math.min(0.3, offLine * 0.05))
  return Math.max(-1, Math.min(1, -yaw / YAW_RATE))
}
