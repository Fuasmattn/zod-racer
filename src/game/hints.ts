/**
 * The hint state machine, kept apart from the component so the rule — hints
 * help, never block, and never go backwards — is testable on its own.
 *
 * Hints appear only after three failed attempts, because the value of this
 * game is in the moment you work it out. Once they appear they are free: using
 * them costs score, never progress.
 */
export const ATTEMPTS_BEFORE_HINTS = 3

export type HintState = {
  /** failed Runs so far */
  attempts: number
  /** how many hints have been revealed: 0 means none */
  revealed: number
}

export const initialHintState: HintState = { attempts: 0, revealed: 0 }

export const isHintAvailable = (state: HintState, total: number): boolean =>
  state.attempts >= ATTEMPTS_BEFORE_HINTS && state.revealed < total

/** Hints unlock on failures, not on tries — a solve is not a reason to offer help. */
export const recordFailure = (state: HintState): HintState => ({
  ...state,
  attempts: state.attempts + 1,
})

export const revealNext = (state: HintState, total: number): HintState =>
  isHintAvailable(state, total) ? { ...state, revealed: state.revealed + 1 } : state

/** Moving to a different challenge starts over; nothing carries across. */
export const resetHints = (): HintState => initialHintState
