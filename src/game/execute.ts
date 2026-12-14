import * as ts from 'typescript'
import { z } from 'zod'
import type { Fixture } from '../challenges/types'
import { grade, type FixtureResult, type ParseOutcome } from './grader'

export type RunResult =
  | { kind: 'graded'; results: FixtureResult[] }
  | { kind: 'compileError'; message: string }
  | { kind: 'runtimeError'; message: string }

/**
 * CommonJS, deliberately. The player writes `export const schema` and
 * `import { z } from "zod"`; CommonJS emit turns those into `exports.schema`
 * and `require("zod")`, both of which a plain `new Function` call can satisfy
 * with a fresh object and a two-line stub. The alternative — bundling to an
 * IIFE with a global name — needs a bundler in the worker and leaves state on
 * `self` to clean up between runs.
 */
const COMPILER_OPTIONS: ts.CompilerOptions = {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.CommonJS,
}

/** Zod's own error object, flattened to one line a player can act on. */
function describeZodError(error: unknown): string {
  if (error instanceof z.ZodError) {
    const issue = error.issues[0]
    if (!issue) return 'rejected'
    const path = issue.path.length > 0 ? `${issue.path.join('.')}: ` : ''
    return `${path}${issue.message}`
  }
  return error instanceof Error ? error.message : String(error)
}

function describeThrown(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error)
}

/**
 * Compile the player's source, pull `schema` out of it, and grade it against
 * every fixture. Pure with respect to the module scope — each call gets its own
 * `exports` object, so nothing leaks between runs and the worker can be reused.
 *
 * Non-terminating schemas are NOT handled here. They cannot be: this function
 * runs on the same thread as the player's `.refine`. Termination is the
 * client's job, by killing the worker (see runner.client.ts).
 */
export function execute(source: string, fixtures: readonly Fixture[]): RunResult {
  let js: string
  try {
    const transpiled = ts.transpileModule(source, {
      compilerOptions: COMPILER_OPTIONS,
      reportDiagnostics: true,
    })
    const diagnostic = transpiled.diagnostics?.[0]
    if (diagnostic) {
      return {
        kind: 'compileError',
        message: ts.flattenDiagnosticMessageText(diagnostic.messageText, ' '),
      }
    }
    js = transpiled.outputText
  } catch (error) {
    return { kind: 'compileError', message: describeThrown(error) }
  }

  const exports: Record<string, unknown> = {}
  try {
    const run = new Function('z', 'exports', 'require', js) as (
      z: unknown,
      exports: unknown,
      require: (id: string) => unknown,
    ) => void
    run(z, exports, (id: string) => {
      if (id === 'zod' || id === 'zod/v4') return { z }
      throw new Error(`Cannot import "${id}". Only "zod" is available here.`)
    })
  } catch (error) {
    return { kind: 'runtimeError', message: describeThrown(error) }
  }

  const schema = exports['schema']
  if (schema === undefined) {
    return {
      kind: 'runtimeError',
      message: 'No schema was exported. The last line should be `export const schema = ...`.',
    }
  }
  if (typeof (schema as { safeParse?: unknown }).safeParse !== 'function') {
    return {
      kind: 'runtimeError',
      message: 'What you exported as `schema` is not a Zod schema.',
    }
  }

  const parse = (schema as { safeParse: (input: unknown) => unknown }).safeParse
  const results: FixtureResult[] = []
  for (const fixture of fixtures) {
    let outcome: ParseOutcome
    try {
      const parsed = parse.call(schema, fixture.input) as
        | { success: true; data: unknown }
        | { success: false; error: unknown }
      outcome = parsed.success
        ? { success: true, data: parsed.data }
        : { success: false, error: describeZodError(parsed.error) }
    } catch (error) {
      // A schema can throw rather than return — a `.transform` that calls into
      // something undefined, for instance. That is a rejection, not a crash.
      outcome = { success: false, error: describeThrown(error) }
    }
    results.push(grade(fixture, outcome))
  }

  return { kind: 'graded', results }
}
