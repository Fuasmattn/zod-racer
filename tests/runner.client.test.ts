import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRunner } from '../src/game/runner.client'
import type { RunRequest, RunResponse, RunnerWorkerLike } from '../src/game/protocol'
import type { Fixture } from '../src/challenges/types'

const FIXTURES: Fixture[] = [{ input: 'hi', expect: 'valid' }]

/**
 * A worker that never answers unless told to. Lets the timeout and
 * stale-reply paths be driven exactly, which a real worker cannot.
 */
class FakeWorker implements RunnerWorkerLike {
  onmessage: ((event: { data: RunResponse }) => void) | null = null
  readonly received: RunRequest[] = []
  terminated = false
  /** set to have the worker answer synchronously on postMessage */
  autoReply: ((request: RunRequest) => unknown) | null = null

  postMessage(message: RunRequest): void {
    this.received.push(message)
    const reply = this.autoReply
    if (reply) this.replyTo(message.id, reply(message))
  }

  terminate(): void {
    this.terminated = true
  }

  /** `result` is deliberately `unknown`: several tests post sentinel values
   *  that are not valid `RunResult`s, to prove the client routes by id alone. */
  replyTo(id: number, result: unknown, inferredType: string | null = null): void {
    this.onmessage?.({ data: { id, result, inferredType } as unknown as RunResponse })
  }

  get last(): RunRequest {
    const request = this.received.at(-1)
    if (!request) throw new Error('nothing posted')
    return request
  }
}

describe('createRunner', () => {
  let workers: FakeWorker[]
  let spawn: () => FakeWorker

  beforeEach(() => {
    vi.useFakeTimers()
    workers = []
    spawn = () => {
      const worker = new FakeWorker()
      workers.push(worker)
      return worker
    }
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('does not spawn a worker until it is needed', () => {
    createRunner(spawn)
    expect(workers).toHaveLength(0)
  })

  it('prewarm spawns the worker up front, and is idempotent', () => {
    const runner = createRunner(spawn)
    runner.prewarm()
    runner.prewarm()
    expect(workers).toHaveLength(1)
  })

  it('resolves with the result the worker posts back', async () => {
    const runner = createRunner(spawn)
    const graded = { kind: 'graded', results: [{ pass: true, detail: { kind: 'ok' } }] }
    const pending = runner.runSchema('src', FIXTURES)
    workers[0]!.replyTo(workers[0]!.last.id, graded)
    await expect(pending).resolves.toEqual({ ...graded, inferredType: null })
  })

  it('folds the envelope inferredType into a graded result', async () => {
    const runner = createRunner(spawn)
    const pending = runner.runSchema('src', FIXTURES)
    workers[0]!.replyTo(workers[0]!.last.id, { kind: 'graded', results: [] }, 'string')
    await expect(pending).resolves.toEqual({ kind: 'graded', results: [], inferredType: 'string' })
  })

  it('leaves a non-graded result alone — there is no type to report', async () => {
    const runner = createRunner(spawn)
    const pending = runner.runSchema('src', FIXTURES)
    workers[0]!.replyTo(workers[0]!.last.id, { kind: 'compileError', message: 'nope' }, 'string')
    await expect(pending).resolves.toEqual({ kind: 'compileError', message: 'nope' })
  })

  it('reuses the same worker across runs', async () => {
    const runner = createRunner(spawn)
    const ok = { kind: 'graded', results: [] }
    workers.length = 0
    runner.prewarm()
    workers[0]!.autoReply = () => ok

    await runner.runSchema('a', FIXTURES)
    await runner.runSchema('b', FIXTURES)

    expect(workers).toHaveLength(1)
    expect(workers[0]!.received).toHaveLength(2)
  })

  it('resolves timeout and terminates the worker when a run never answers', async () => {
    const runner = createRunner(spawn, { timeoutMs: 2000 })
    const pending = runner.runSchema('while (true) {}', FIXTURES)

    await vi.advanceTimersByTimeAsync(2000)

    await expect(pending).resolves.toEqual({ kind: 'timeout' })
    expect(workers[0]!.terminated).toBe(true)
  })

  it('does not time out a run that answers in time', async () => {
    const runner = createRunner(spawn, { timeoutMs: 2000 })
    const ok = { kind: 'graded', results: [] }
    const pending = runner.runSchema('src', FIXTURES)

    await vi.advanceTimersByTimeAsync(1999)
    workers[0]!.replyTo(workers[0]!.last.id, ok)

    await expect(pending).resolves.toEqual({ ...ok, inferredType: null })
    expect(workers[0]!.terminated).toBe(false)
  })

  it('spawns a replacement after a timeout, so the next run still works', async () => {
    const runner = createRunner(spawn, { timeoutMs: 2000 })
    const timedOut = runner.runSchema('while (true) {}', FIXTURES)
    await vi.advanceTimersByTimeAsync(2000)
    await timedOut

    const ok = { kind: 'graded', results: [] }
    const pending = runner.runSchema('z.string()', FIXTURES)
    expect(workers).toHaveLength(2)
    workers[1]!.replyTo(workers[1]!.last.id, ok)

    await expect(pending).resolves.toEqual({ ...ok, inferredType: null })
  })

  it('ignores a late reply from a superseded run', async () => {
    const runner = createRunner(spawn, { timeoutMs: 2000 })
    runner.prewarm()
    const worker = workers[0]!

    const first = runner.runSchema('first', FIXTURES)
    const firstId = worker.last.id
    const second = runner.runSchema('second', FIXTURES)
    const secondId = worker.last.id
    expect(secondId).not.toBe(firstId)

    // the superseded run answers first, and must not resolve the current one
    worker.replyTo(firstId, { kind: 'graded', results: ['STALE'] })
    worker.replyTo(secondId, { kind: 'graded', results: ['FRESH'] })

    await expect(second).resolves.toEqual({ kind: 'graded', results: ['FRESH'], inferredType: null })
    // the superseded promise settles too, rather than hanging forever
    await expect(first).resolves.toEqual({ kind: 'superseded' })
  })

  it('supersedes an in-flight run rather than letting two race', async () => {
    const runner = createRunner(spawn, { timeoutMs: 2000 })
    runner.prewarm()
    const worker = workers[0]!

    const first = runner.runSchema('first', FIXTURES)
    const second = runner.runSchema('second', FIXTURES)
    await expect(first).resolves.toEqual({ kind: 'superseded' })

    worker.replyTo(worker.last.id, { kind: 'graded', results: [] })
    await expect(second).resolves.toEqual({ kind: 'graded', results: [], inferredType: null })
  })

  it('does not fire a stale timeout against the run that replaced it', async () => {
    const runner = createRunner(spawn, { timeoutMs: 2000 })
    runner.prewarm()
    const worker = workers[0]!

    runner.runSchema('first', FIXTURES)
    await vi.advanceTimersByTimeAsync(1500)
    const second = runner.runSchema('second', FIXTURES)

    // the first run's deadline passes here; it must not kill the second run
    await vi.advanceTimersByTimeAsync(600)
    expect(worker.terminated).toBe(false)

    worker.replyTo(worker.last.id, { kind: 'graded', results: [] })
    await expect(second).resolves.toEqual({ kind: 'graded', results: [], inferredType: null })
  })

  it('dispose terminates the worker and settles anything in flight', async () => {
    const runner = createRunner(spawn)
    const pending = runner.runSchema('src', FIXTURES)
    runner.dispose()
    await expect(pending).resolves.toEqual({ kind: 'superseded' })
    expect(workers[0]!.terminated).toBe(true)
  })
})
