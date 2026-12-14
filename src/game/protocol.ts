import type { Fixture } from '../challenges/types'
import type { RunResult } from './execute'

export type RunRequest = {
  id: number
  type: 'run'
  source: string
  fixtures: Fixture[]
}

export type RunResponse = {
  id: number
  result: RunResult
  /**
   * `z.infer<typeof schema>` printed, when the worker's type environment has
   * finished loading. Null on the first run or two, and null whenever the
   * source does not type-check far enough to have an answer. Never blocks
   * grading: the panel is guidance, the marks are the game.
   */
  inferredType: string | null
}

/**
 * The shape of a worker the client can drive. Narrower than `Worker` on
 * purpose: this is the whole contract, so the timeout and stale-reply logic can
 * be tested against a fake that runs on the main thread.
 */
export interface RunnerWorkerLike {
  postMessage(message: RunRequest): void
  terminate(): void
  onmessage: ((event: { data: RunResponse }) => void) | null
}

/**
 * What `runSchema` resolves to. Two of these have no worker-side equivalent:
 * `timeout` is made after the worker that would have answered is killed, and
 * `superseded` settles a run the player replaced by hitting Run again — it
 * exists so a dropped run does not leave a promise pending forever.
 */
export type ClientResult =
  | (Extract<RunResult, { kind: 'graded' }> & { inferredType: string | null })
  | Exclude<RunResult, { kind: 'graded' }>
  | { kind: 'timeout' }
  | { kind: 'superseded' }
