/**
 * The rules of the race, separate from the physics that moves the ship.
 *
 * Physics answers "where is the ship and what did it hit". The rules answer
 * "how much power do the engines have, is the clock running, how hurt is the
 * ship, what was that split". Everything here is a pure function of state and
 * input, so a race's timing can be tested without WASM.
 */

import { CHECKPOINTS } from './course'

export const COUNTDOWN_S = 3
/** heat added per second of boosting; full in about 3.4s */
export const HEAT_RATE = 0.29
/** heat shed per second off the boost */
export const COOL_RATE = 0.2
/** heat shed per second while stalled — the engines are off, they cool fast */
export const STALLED_COOL_RATE = 0.45
/** a stalled ship relights once heat falls back to this */
export const RELIGHT_AT = 0.35
/**
 * How hard a hit has to be before it costs hull, as the velocity change it
 * caused in m/s. A scrape along a wall stays under; a rock does not.
 */
export const DAMAGE_THRESHOLD = 12
/** hull lost per m/s of velocity change over the threshold: a head-on rock at cruise wrecks you */
export const DAMAGE_PER_DV = 1 / 70
export const DAMAGE_HEAL_RATE = 0.025
export const RESPAWN_PENALTY_S = 3
export const PAD_BOOST_S = 1.4

export type Phase = 'countdown' | 'racing' | 'finished'

export type RaceState = {
  phase: Phase
  /** seconds left on the countdown */
  countdown: number
  /** race clock, penalties included */
  time: number
  penalties: number
  /** 0 = cold, 1 = stall */
  heat: number
  overheated: boolean
  /** 0 = pristine, 1 = barely flying */
  damage: number
  /** seconds of boost-pad push left */
  pad: number
  /** checkpoints crossed so far, as race-clock times */
  splits: number[]
  finishTime: number | null
  respawns: number
}

export type RaceInput = {
  steer: number
  boost: boolean
  brake: boolean
}

export function createRace(): RaceState {
  return {
    phase: 'countdown',
    countdown: COUNTDOWN_S,
    time: 0,
    penalties: 0,
    heat: 0,
    overheated: false,
    damage: 0,
    pad: 0,
    splits: [],
    finishTime: null,
    respawns: 0,
  }
}

/** Boosting only counts when the engines can actually take it. */
export function isBoosting(state: RaceState, input: RaceInput): boolean {
  return input.boost && state.phase === 'racing' && !state.overheated
}

export function stepRace(state: RaceState, input: RaceInput, dt: number): RaceState {
  if (state.phase === 'countdown') {
    const countdown = state.countdown - dt
    if (countdown > 0) return { ...state, countdown }
    // the clock starts on "go", carrying the overshoot so timing is exact
    return { ...state, phase: 'racing', countdown: 0, time: -countdown }
  }

  const boosting = isBoosting(state, input)
  let heat = state.heat
  let overheated = state.overheated
  if (overheated) {
    heat = Math.max(0, heat - STALLED_COOL_RATE * dt)
    if (heat <= RELIGHT_AT) overheated = false
  } else if (boosting) {
    heat = Math.min(1, heat + HEAT_RATE * dt)
    if (heat >= 1) overheated = true
  } else {
    heat = Math.max(0, heat - COOL_RATE * dt)
  }

  return {
    ...state,
    time: state.phase === 'racing' ? state.time + dt : state.time,
    heat,
    overheated,
    damage: Math.max(0, state.damage - DAMAGE_HEAL_RATE * dt),
    pad: Math.max(0, state.pad - dt),
  }
}

/**
 * Thrust as a fraction of cruise: what the physics pushes with. Damage caps
 * it, the boost and the pads add to it, an overheated engine gives nothing.
 */
export function thrust(state: RaceState, input: RaceInput): number {
  if (state.phase !== 'racing' || state.overheated) return 0
  const cap = 1 - 0.45 * state.damage
  const boost = isBoosting(state, input) ? 0.55 : 0
  const pad = state.pad > 0 ? 0.6 * Math.min(1, state.pad / 0.4) : 0
  return cap + boost + pad
}

/** A hit, measured as the velocity change it caused (m/s). */
export function collide(state: RaceState, dv: number): RaceState {
  if (dv <= DAMAGE_THRESHOLD || state.phase !== 'racing') return state
  return { ...state, damage: Math.min(1, state.damage + (dv - DAMAGE_THRESHOLD) * DAMAGE_PER_DV) }
}

/** Fully damaged: the ship is down until it respawns. */
export function isWrecked(state: RaceState): boolean {
  return state.damage >= 1
}

export function hitPad(state: RaceState): RaceState {
  if (state.phase !== 'racing') return state
  return { ...state, pad: PAD_BOOST_S }
}

/** Crossing checkpoint `index`. Out-of-order or repeat crossings are ignored. */
export function crossCheckpoint(state: RaceState, index: number): RaceState {
  if (state.phase !== 'racing' || index !== state.splits.length) return state
  return { ...state, splits: [...state.splits, state.time] }
}

/** The finish only counts once every checkpoint is in: no shortcuts. */
export function crossFinish(state: RaceState): RaceState {
  if (state.phase !== 'racing' || state.splits.length < CHECKPOINTS.length) return state
  return { ...state, phase: 'finished', finishTime: state.time }
}

export function respawn(state: RaceState): RaceState {
  if (state.phase !== 'racing') return state
  return {
    ...state,
    time: state.time + RESPAWN_PENALTY_S,
    penalties: state.penalties + RESPAWN_PENALTY_S,
    respawns: state.respawns + 1,
    heat: Math.min(state.heat, 0.5),
    overheated: false,
    // a fresh ship would make wrecking free; a dead one would make it a death spiral
    damage: Math.min(state.damage, 0.4),
    pad: 0,
  }
}

/** Split against a best run, in seconds: negative is ahead. */
export function splitDelta(current: readonly number[], best: readonly number[] | null, index: number): number | null {
  const a = current[index]
  const b = best?.[index]
  return a === undefined || b === undefined ? null : a - b
}

/** `1:14.62` */
export function formatTime(seconds: number): string {
  const safe = Math.max(0, seconds)
  const m = Math.floor(safe / 60)
  const s = safe - m * 60
  return `${m}:${s.toFixed(2).padStart(5, '0')}`
}

/** `+0.84` / `−1.20` (a real minus sign) */
export function formatDelta(seconds: number): string {
  const sign = seconds < 0 ? '−' : '+'
  return `${sign}${Math.abs(seconds).toFixed(2)}`
}
