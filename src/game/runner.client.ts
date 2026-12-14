import type { Fixture } from '../challenges/types'
import type { ClientResult, RunResponse, RunnerWorkerLike } from './protocol'

export type RunnerOptions = {
  /** How long a single run may take before the worker is presumed wedged. */
  timeoutMs?: number
}

export type Runner = {
  runSchema(source: string, fixtures: readonly Fixture[]): Promise<ClientResult>
  /** Spawn the worker ahead of first use, so the player does not wait on it. */
  prewarm(): void
  dispose(): void
}

const DEFAULT_TIMEOUT_MS = 2000

/**
 * Owns one long-lived worker and the only thing the worker cannot do for
 * itself: stop. A player can write `z.string().refine(() => { while (true) {} })`
 * in about four seconds, and the only recovery from that is `terminate()`.
 *
 * The worker is reused rather than spawned per run because type extraction
 * builds a `ts.Program` over the whole Zod `.d.ts`, which is expensive to set
 * up and cheap to keep. Reuse is safe because `execute` evaluates into a fresh
 * `exports` object each time and writes nothing to the worker global.
 */
export function createRunner(
  spawn: () => RunnerWorkerLike,
  options: RunnerOptions = {},
): Runner {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS

  let worker: RunnerWorkerLike | null = null
  let nextId = 1

  // Exactly one run is ever in flight. Starting another supersedes it rather
  // than letting two results race for the same UI.
  let inFlight: {
    id: number
    settle: (result: ClientResult) => void
    timer: ReturnType<typeof setTimeout>
  } | null = null

  function settleInFlight(result: ClientResult): void {
    if (!inFlight) return
    clearTimeout(inFlight.timer)
    const { settle } = inFlight
    inFlight = null
    settle(result)
  }

  function ensureWorker(): RunnerWorkerLike {
    if (worker) return worker
    const spawned = spawn()
    spawned.onmessage = (event: { data: RunResponse }) => {
      const { id, result, inferredType } = event.data
      // A reply from a superseded run arrives with a stale id. Dropping it here
      // is what keeps a slow first run from overwriting a fast second one.
      if (inFlight?.id !== id) return
      settleInFlight(
        result.kind === 'graded' ? { ...result, inferredType: inferredType ?? null } : result,
      )
    }
    worker = spawned
    return spawned
  }

  function killWorker(): void {
    worker?.terminate()
    worker = null
  }

  return {
    prewarm() {
      ensureWorker()
    },

    runSchema(source, fixtures) {
      settleInFlight({ kind: 'superseded' })

      const active = ensureWorker()
      const id = nextId++

      return new Promise<ClientResult>((resolve) => {
        const timer = setTimeout(() => {
          // Nothing short of termination gets the thread back.
          killWorker()
          settleInFlight({ kind: 'timeout' })
        }, timeoutMs)

        inFlight = { id, settle: resolve, timer }
        active.postMessage({ id, type: 'run', source, fixtures: [...fixtures] })
      })
    },

    dispose() {
      settleInFlight({ kind: 'superseded' })
      killWorker()
    },
  }
}

/** The real thing. Separated so tests can drive `createRunner` with a fake. */
export function spawnRunnerWorker(): RunnerWorkerLike {
  return new Worker(new URL('./runner.worker.ts', import.meta.url), {
    type: 'module',
  }) as unknown as RunnerWorkerLike
}
