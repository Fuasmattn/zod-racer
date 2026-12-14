import { describe, expect, it } from 'vitest'
import {
  ATTEMPTS_BEFORE_HINTS,
  initialHintState,
  isHintAvailable,
  recordFailure,
  resetHints,
  revealNext,
  type HintState,
} from '../src/game/hints'

const TOTAL = 3
const afterFailures = (n: number): HintState => {
  let state = initialHintState
  for (let i = 0; i < n; i++) state = recordFailure(state)
  return state
}

describe('hint state machine', () => {
  it('offers nothing before the third failure', () => {
    for (let n = 0; n < ATTEMPTS_BEFORE_HINTS; n++) {
      expect(isHintAvailable(afterFailures(n), TOTAL), `after ${n} failures`).toBe(false)
    }
  })

  it('unlocks the first hint on the third failure', () => {
    expect(isHintAvailable(afterFailures(ATTEMPTS_BEFORE_HINTS), TOTAL)).toBe(true)
  })

  it('reveals hints one at a time, in order', () => {
    let state = afterFailures(ATTEMPTS_BEFORE_HINTS)
    expect(state.revealed).toBe(0)
    state = revealNext(state, TOTAL)
    expect(state.revealed).toBe(1)
    state = revealNext(state, TOTAL)
    expect(state.revealed).toBe(2)
    state = revealNext(state, TOTAL)
    expect(state.revealed).toBe(3)
  })

  it('stops at the last hint rather than running past it', () => {
    let state = afterFailures(ATTEMPTS_BEFORE_HINTS)
    for (let i = 0; i < 10; i++) state = revealNext(state, TOTAL)
    expect(state.revealed).toBe(TOTAL)
    expect(isHintAvailable(state, TOTAL)).toBe(false)
  })

  it('refuses to reveal before the threshold', () => {
    const state = revealNext(afterFailures(1), TOTAL)
    expect(state.revealed).toBe(0)
  })

  it('never goes backwards as more failures accumulate', () => {
    let state = afterFailures(ATTEMPTS_BEFORE_HINTS)
    state = revealNext(state, TOTAL)
    state = revealNext(state, TOTAL)
    const before = state.revealed
    state = recordFailure(state)
    state = recordFailure(state)
    expect(state.revealed).toBe(before)
  })

  it('keeps revealed hints visible once the last one is out', () => {
    let state = afterFailures(ATTEMPTS_BEFORE_HINTS)
    state = revealNext(state, TOTAL)
    state = recordFailure(state)
    expect(state.revealed).toBe(1)
  })

  it('starts over on a new challenge', () => {
    let state = afterFailures(5)
    state = revealNext(state, TOTAL)
    expect(resetHints()).toEqual({ attempts: 0, revealed: 0 })
  })

  it('does not mutate the state it is given', () => {
    const state = afterFailures(ATTEMPTS_BEFORE_HINTS)
    const snapshot = { ...state }
    revealNext(state, TOTAL)
    recordFailure(state)
    expect(state).toEqual(snapshot)
  })

  it('handles a challenge with no hints without offering one', () => {
    expect(isHintAvailable(afterFailures(10), 0)).toBe(false)
  })
})
