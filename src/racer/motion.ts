/**
 * The racer's motion, as a pure state machine with no three.js in it.
 *
 * The scene reads one of these every frame and turns it into pictures; the
 * application only ever calls `trigger`. Keeping the physics here, away from
 * WebGL, is what lets the behaviour of hit / boost / stall / launch be tested
 * under plain Node.
 *
 * Two kinds of thing happen to the ship:
 *
 * - an **action** owns the ship's power for a while: `launch`, `boost`,
 *   `stall`. Only one runs at a time.
 * - a **hit** is an impulse layered on top of whatever is running: a jolt, a
 *   sputtering engine, and damage that lingers after the jolt is gone.
 */

export type RacerEvent = 'launch' | 'hit' | 'boost' | 'stall'
type Action = Exclude<RacerEvent, 'hit'>
export type Side = -1 | 1

export const DURATION: Record<RacerEvent, number> = {
  launch: 1.8,
  hit: 1.2,
  boost: 1.5,
  stall: 2.2,
}

/** World units per second at tier 0, undamaged. */
export const BASE_SPEED = 60
/** Each cleared challenge adds this much cruise speed, up to MAX_TIER. */
export const TIER_STEP = 12
export const MAX_TIER = 5
/** One failed run costs this much of the hull. */
export const HIT_DAMAGE = 0.25
export const STALL_DAMAGE = 0.1
/** Full damage heals to nothing over this many seconds. */
export const DAMAGE_RECOVERY_S = 40
/** Fully damaged, the ship cruises this much slower. */
export const DAMAGE_DRAG = 0.35
/** Height the ship rides at when the engines are healthy. */
export const HOVER = 0.6
/** Height it sinks to when the engines cut out. */
export const GROUNDED = 0.08

export type MotionState = {
  /** seconds since the state was created */
  time: number
  tier: number
  /** 0 = pristine, 1 = falling apart */
  damage: number
  speed: number
  /** world distance covered, for scrolling the ground */
  distance: number
  altitude: number
  altitudeVel: number
  /** engine power, 0 = off, 1 = cruise, >1 = boost flare */
  engineL: number
  engineR: number
  /** brightness of the energy binder between the engines, 0..1 */
  binder: number
  /** camera shake amplitude, 0..1 */
  shake: number
  /** jolt rotations from hits, radians, on an underdamped spring */
  roll: number
  rollVel: number
  yaw: number
  yawVel: number
  /** how far the ship has pulled ahead of the camera, 0..1 */
  surge: number
  /** field-of-view punch, 0..1 */
  fovKick: number
  /** air brakes on the engine noses, 0 = closed, 1 = fully open */
  flaps: number
  /** ground contact, 0..1; the scene throws sparks off the pod */
  scrape: number
  /** sparks bursting off the hit engine, 0..1 */
  sparks: number
  action: { kind: Action; elapsed: number } | null
  /** hovering at a standstill, engines idling, waiting for `launch` */
  parked: boolean
  /** seconds since the last hit; Infinity before the first */
  sinceHit: number
  hitSide: Side
  queue: RacerEvent[]
}

export function createMotion({ parked = false }: { parked?: boolean } = {}): MotionState {
  const cruising = !parked
  return {
    time: 0,
    tier: 0,
    damage: 0,
    speed: cruising ? cruiseSpeed(0, 0) : 0,
    distance: 0,
    altitude: cruising ? HOVER : HOVER * 0.7,
    altitudeVel: 0,
    engineL: cruising ? 1 : 0.15,
    engineR: cruising ? 1 : 0.15,
    binder: cruising ? 1 : 0,
    shake: 0,
    roll: 0,
    rollVel: 0,
    yaw: 0,
    yawVel: 0,
    surge: 0,
    fovKick: 0,
    flaps: cruising ? 0 : 1,
    scrape: 0,
    sparks: 0,
    action: null,
    parked,
    sinceHit: Number.POSITIVE_INFINITY,
    hitSide: 1,
    queue: [],
  }
}

export function cruiseSpeed(tier: number, damage: number): number {
  return (BASE_SPEED + tier * TIER_STEP) * (1 - DAMAGE_DRAG * damage)
}

/**
 * Applies an event. Hits always land immediately. A boost that arrives while
 * the engines are stalled waits for them to re-ignite — there is nothing to
 * flare yet. Everything else replaces whatever action is running.
 */
export function trigger(
  state: MotionState,
  event: RacerEvent,
  random: () => number = Math.random,
): MotionState {
  if (event === 'hit') {
    const side: Side = random() < 0.5 ? -1 : 1
    return {
      ...state,
      damage: Math.min(1, state.damage + HIT_DAMAGE),
      sinceHit: 0,
      hitSide: side,
      shake: 1,
      sparks: 1,
      rollVel: state.rollVel + side * 7,
      yawVel: state.yawVel - side * 2.5,
      // A failed run interrupts a celebration; it does not wait for one.
      action: state.action?.kind === 'boost' ? null : state.action,
    }
  }

  if (event === 'boost' && state.action?.kind === 'stall') {
    return { ...state, queue: [...state.queue, event] }
  }

  const next = { ...state, parked: false }
  if (event === 'boost') {
    return {
      ...next,
      tier: Math.min(MAX_TIER, next.tier + 1),
      action: { kind: 'boost', elapsed: 0 },
    }
  }
  if (event === 'stall') {
    return {
      ...next,
      damage: Math.min(1, next.damage + STALL_DAMAGE),
      shake: Math.max(next.shake, 0.6),
      action: { kind: 'stall', elapsed: 0 },
    }
  }
  return { ...next, action: { kind: 'launch', elapsed: 0 } }
}

/** 0 → 1 over [a, b], smoothed. */
function ramp(x: number, a: number, b: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Exponential approach that is independent of frame rate. */
function approach(value: number, target: number, rate: number, dt: number): number {
  return value + (target - value) * (1 - Math.exp(-rate * dt))
}

/** Deterministic flicker in 0..1, so tests and frames agree. */
export function flicker(t: number): number {
  return 0.5 + 0.5 * Math.sin(t * 53.1) * Math.sin(t * 31.7 + 1.3)
}

type Targets = {
  speed: number
  speedRate: number
  engine: number
  binder: number
  altitude: number
  surge: number
  fovKick: number
  flaps: number
}

function targetsFor(state: MotionState): Targets {
  const cruise = cruiseSpeed(state.tier, state.damage)
  const steady: Targets = {
    speed: cruise,
    speedRate: 1.4,
    engine: 1,
    binder: 1,
    altitude: HOVER,
    surge: 0,
    fovKick: 0,
    flaps: 0,
  }

  if (state.parked) {
    return { ...steady, speed: 0, speedRate: 3, engine: 0.15, binder: 0, altitude: HOVER * 0.7, flaps: 1 }
  }

  const action = state.action
  if (!action) return steady
  const e = action.elapsed

  if (action.kind === 'launch') {
    // Brake to a standstill and spool, then let go.
    const spool = ramp(e, 0, 0.8)
    const go = ramp(e, 0.8, 1.2)
    return {
      ...steady,
      speed: go > 0 ? cruise : 0,
      speedRate: go > 0 ? 1.8 : 5,
      engine: 0.15 + 0.85 * spool + 0.35 * go * (1 - ramp(e, 1.2, 1.8)),
      binder: ramp(e, 0.35, 0.7),
      altitude: HOVER * (0.7 + 0.3 * spool),
      surge: 0.6 * go * (1 - ramp(e, 1.2, 1.8)),
      fovKick: 0.6 * go * (1 - ramp(e, 1.1, 1.8)),
      flaps: 1 - spool,
    }
  }

  if (action.kind === 'boost') {
    // A fast rise and a long tail: the surge is felt, then it settles.
    const pulse = ramp(e, 0, 0.15) * (1 - ramp(e, 0.35, DURATION.boost))
    return {
      ...steady,
      speed: cruise * (1 + 0.6 * pulse),
      speedRate: 3,
      engine: 1 + 0.7 * pulse,
      binder: 1,
      surge: pulse,
      fovKick: pulse,
    }
  }

  // stall: cut, sink and scrape, then re-ignite
  const cut = 1 - ramp(e, 0, 0.25)
  const relight = ramp(e, 1.5, 2.2)
  const power = Math.max(cut, relight)
  // a couple of coughs on the way back up
  const cough = e > 1.5 && e < 1.85 ? flicker(state.time * 0.4) : 1
  return {
    ...steady,
    speed: cruise * (0.3 + 0.7 * relight),
    speedRate: e < 1.5 ? 1.3 : 2.2,
    engine: power * cough,
    binder: relight * cough,
    altitude: e < 1.5 ? GROUNDED : HOVER,
    flaps: 1 - relight,
  }
}

const MAX_SUBSTEP = 1 / 120

/** Advances the state by `dt` seconds. */
export function step(state: MotionState, dt: number): MotionState {
  // A backgrounded tab hands us one huge frame on return; do not let it
  // fling the springs.
  let remaining = Math.min(dt, 0.25)
  let next = state
  while (remaining > 1e-9) {
    const h = Math.min(remaining, MAX_SUBSTEP)
    next = substep(next, h)
    remaining -= h
  }
  return next
}

function substep(state: MotionState, dt: number): MotionState {
  const time = state.time + dt
  const sinceHit = state.sinceHit + dt

  let action = state.action ? { ...state.action, elapsed: state.action.elapsed + dt } : null
  let queue = state.queue
  let damage = state.damage
  let s: MotionState = { ...state, time, sinceHit, action }

  const finished = action && action.elapsed >= DURATION[action.kind] ? action.kind : null
  if (finished) {
    if (finished === 'boost') damage = 0
    action = null
    s = { ...s, action, damage }
    if (queue.length > 0) {
      const [head, ...rest] = queue
      queue = rest
      s = trigger({ ...s, queue }, head!)
    }
  }

  const t = targetsFor(s)
  damage = s.damage

  if (s.action?.kind === 'boost') {
    // the repair crew works during the surge
    damage = approach(damage, 0, 4, dt)
  } else if (!s.action) {
    damage = Math.max(0, damage - dt / DAMAGE_RECOVERY_S)
  }

  // A hit engine sputters, then settles into a damaged rough idle.
  const sputtering = sinceHit < DURATION.hit
  const hitDip = sinceHit < 0.6 ? 0.6 : 1
  const rough = 1 - 0.3 * damage * flicker(time * 0.25)
  const sputter = sputtering ? 0.25 + 0.75 * flicker(time) : 1
  const engineTargetL = t.engine * rough * (s.hitSide === -1 ? sputter : 1)
  const engineTargetR = t.engine * rough * (s.hitSide === 1 ? sputter : 1)

  const speed = approach(s.speed, t.speed * hitDip, t.speedRate * (sputtering ? 2.5 : 1), dt)

  // altitude: critically damped spring, quick to drop, quick to recover
  const k = 40
  const c = 2 * Math.sqrt(k)
  const altitudeVel = s.altitudeVel + (k * (t.altitude - s.altitude) - c * s.altitudeVel) * dt
  const altitude = Math.max(0.02, s.altitude + altitudeVel * dt)

  // jolts: an underdamped spring, so the ship wobbles back to level
  const jk = 70
  const jc = 6
  const rollVel = s.rollVel + (-jk * s.roll - jc * s.rollVel) * dt
  const roll = s.roll + rollVel * dt
  const yawVel = s.yawVel + (-jk * s.yaw - jc * s.yawVel) * dt
  const yaw = s.yaw + yawVel * dt

  const scrape = altitude < 0.18 && speed > 2 ? Math.min(1, speed / (BASE_SPEED * 0.5)) : 0

  return {
    ...s,
    queue,
    damage,
    speed,
    distance: s.distance + speed * dt,
    altitude,
    altitudeVel,
    engineL: approach(s.engineL, engineTargetL, 18, dt),
    engineR: approach(s.engineR, engineTargetR, 18, dt),
    binder: approach(s.binder, t.binder * (1 - 0.5 * damage * flicker(time * 0.7)), 14, dt),
    shake: Math.max(approach(s.shake, 0, 3, dt), scrape * 0.5),
    roll,
    rollVel,
    yaw,
    yawVel,
    surge: approach(s.surge, t.surge, 6, dt),
    fovKick: approach(s.fovKick, t.fovKick, 8, dt),
    flaps: approach(s.flaps, t.flaps, 6, dt),
    scrape,
    sparks: approach(s.sparks, 0, 5, dt),
  }
}
