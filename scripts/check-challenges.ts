/**
 * Validates markdown challenge files in place, one file at a time, without
 * touching `src/challenges/generated/`. This is the authoring loop:
 *
 *   pnpm exec tsx scripts/check-challenges.ts content/challenges/02-strings
 *
 * It runs the same semantic rules `tests/challenges.test.ts` and
 * `tests/references.test.ts` enforce on the built bank — solution passes its
 * fixtures through the real runner, starter does not, `z.any()` is rejected,
 * every `api` path resolves against the installed Zod — so a challenge that
 * passes here passes the suite. The tests remain the authority; this script
 * exists so several challenges can be authored in parallel without racing on
 * the shared generated directory.
 */
import * as fs from 'node:fs'
import * as path from 'node:path'
import { z } from 'zod'
import { execute } from '../src/game/execute'
import { parseChallenge, type Parsed } from './build-challenges'

function resolveApiPath(apiPath: string): void {
  const segments = apiPath.split('.')
  if (segments[0] !== 'z') throw new Error(`"${apiPath}" does not start at z`)
  let current: unknown = z
  for (const raw of segments.slice(1)) {
    const call = raw.endsWith('()')
    const name = call ? raw.slice(0, -2) : raw
    const parent = current
    if (parent === null || parent === undefined) throw new Error(`"${apiPath}" bottomed out before ".${name}"`)
    current = (parent as Record<string, unknown>)[name]
    if (current === undefined) throw new Error(`"${apiPath}": no ".${name}"`)
    if (call) {
      if (typeof current !== 'function') throw new Error(`"${apiPath}": ".${name}" is not callable`)
      current = (current as (...args: unknown[]) => unknown).call(parent)
    }
  }
}

/** Evaluates the fixtures fence to real values, the same way the bank will. */
function evalFixtures(parsed: Parsed): readonly { input: unknown; expect: string; errorContains?: string; output?: unknown }[] {
  const fn = new Function('z', `${parsed.fixtures}\nreturn fixtures`) as (zod: unknown) => unknown
  return fn(z) as readonly { input: unknown; expect: string; errorContains?: string; output?: unknown }[]
}

function check(filePath: string): string[] {
  const problems: string[] = []
  const parsed = parseChallenge(filePath)
  const fixtures = evalFixtures(parsed) as Parameters<typeof execute>[1]

  if (fixtures.length < 4) problems.push(`only ${fixtures.length} fixtures; need at least 4`)
  if (!fixtures.some((f) => f.expect === 'valid')) problems.push('no valid fixture')
  if (!fixtures.some((f) => f.expect === 'invalid')) problems.push('no invalid fixture')
  for (const f of fixtures) {
    if (f.errorContains !== undefined && f.expect !== 'invalid') {
      problems.push(`errorContains on a fixture that expects '${f.expect}'`)
    }
  }

  const solution = execute(parsed.solution, fixtures)
  if (solution.kind !== 'graded') {
    problems.push(`solution does not run: ${JSON.stringify(solution)}`)
  } else {
    solution.results.forEach((r, i) => {
      if (!r.pass) {
        problems.push(
          `solution fails fixture ${i} (${JSON.stringify(fixtures[i]!.input)}): ${JSON.stringify(r.detail)}`,
        )
      }
    })
  }

  const starter = execute(parsed.starter, fixtures)
  if (starter.kind === 'graded' && starter.results.every((r) => r.pass)) {
    problems.push('the bare starter code already passes every fixture')
  }

  const anySchema = execute('import { z } from "zod"\nexport const schema = z.any()', fixtures)
  if (anySchema.kind === 'graded' && anySchema.results.every((r) => r.pass)) {
    problems.push('z.any() passes every fixture — the fixtures are not airtight')
  }

  for (const apiPath of parsed.front.api) {
    try {
      resolveApiPath(apiPath)
    } catch (error) {
      problems.push(error instanceof Error ? error.message : String(error))
    }
  }

  for (const doc of parsed.front.docs) {
    if (!/^https:\/\/zod\.dev\/[\w\-/]*(#[\w-]+)?$/u.test(doc.url)) {
      problems.push(`doc url is not a zod.dev link: ${doc.url}`)
    }
  }
  const urls = parsed.front.docs.map((d) => d.url)
  if (new Set(urls).size !== urls.length) problems.push('duplicate doc urls')

  if (!parsed.starter.includes('export const schema')) problems.push('starter has no `export const schema`')

  return problems
}

function mdFilesIn(target: string): string[] {
  const stat = fs.statSync(target)
  if (stat.isFile()) return [target]
  return fs
    .readdirSync(target, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => path.join(target, f))
}

const targets = process.argv.slice(2)
if (targets.length === 0) {
  console.error('usage: tsx scripts/check-challenges.ts <file-or-directory>...')
  process.exit(2)
}

let failed = false
for (const target of targets.flatMap(mdFilesIn)) {
  try {
    const problems = check(target)
    if (problems.length === 0) {
      console.log(`ok   ${target}`)
    } else {
      failed = true
      console.log(`FAIL ${target}`)
      for (const p of problems) console.log(`     - ${p}`)
    }
  } catch (error) {
    failed = true
    console.log(`FAIL ${target}`)
    console.log(`     - ${error instanceof Error ? error.message : String(error)}`)
  }
}
process.exit(failed ? 1 : 0)
