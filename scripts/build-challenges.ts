/**
 * Compiles the markdown challenge bank in `content/challenges/` into typed
 * TypeScript modules under `src/challenges/generated/`.
 *
 * Markdown is the authoring format: one file per challenge, so a challenge can
 * be found, edited, or swapped without touching code. TypeScript stays the
 * runtime format: everything this script emits is type-checked by `tsc` and
 * exercised by the test suite, so the markdown costs no safety.
 *
 * The script is a text transposer, not an evaluator. The Starter, Fixtures and
 * Solution code fences are copied verbatim into the generated modules; whether
 * they are *correct* is decided by the compiler and `tests/challenges.test.ts`,
 * which is the one place challenge semantics are enforced.
 *
 * Layout: `content/challenges/<NN>-<topic>/<NN>-<slug>.md`. The numeric
 * prefixes are the course order; the generated index preserves it.
 */
import * as fs from 'node:fs'
import * as path from 'node:path'

const ROOT = path.join(import.meta.dirname, '..')
const CONTENT_DIR = path.join(ROOT, 'content', 'challenges')
const OUT_DIR = path.join(ROOT, 'src', 'challenges', 'generated')

type Doc = { label: string; url: string }

type Frontmatter = {
  id: string
  tier: number
  topic: string
  title: string
  targetType?: string
  note?: string
  api: string[]
  docs: Doc[]
}

export type Parsed = {
  sourcePath: string
  slug: string
  front: Frontmatter
  summary: string
  accepts: string[]
  rejects: string[]
  starter: string
  fixtures: string
  hints: string[]
  solution: string
}

class AuthoringError extends Error {
  constructor(file: string, message: string) {
    super(`${file}: ${message}`)
  }
}

/**
 * The frontmatter grammar is deliberately tiny — scalars, string lists, and a
 * list of `label:`/`url:` pairs — so the bank does not need a YAML dependency
 * and a typo fails loudly instead of parsing as something surprising.
 */
function parseFrontmatter(file: string, raw: string): Frontmatter {
  const data: Record<string, unknown> = {}
  const lines = raw.split('\n')
  let i = 0
  while (i < lines.length) {
    const line = lines[i]!
    if (line.trim() === '') {
      i++
      continue
    }
    const m = line.match(/^(\w+):\s*(.*)$/)
    if (!m) throw new AuthoringError(file, `cannot parse frontmatter line: ${line}`)
    const key = m[1]!
    const rest = m[2]!
    if (rest !== '') {
      data[key] = parseScalar(rest)
      i++
      continue
    }
    // A list. Either `- scalar` items or `- label:` / `url:` pair items.
    const items: unknown[] = []
    i++
    while (i < lines.length && /^\s+(-|\w+:)/.test(lines[i]!)) {
      const itemLine = lines[i]!.trim()
      if (itemLine.startsWith('- ')) {
        const value = itemLine.slice(2).trim()
        const pair = value.match(/^label:\s*(.*)$/)
        if (pair) {
          items.push({ label: parseScalar(pair[1]!) })
        } else {
          items.push(parseScalar(value))
        }
      } else {
        const kv = itemLine.match(/^(\w+):\s*(.*)$/)
        if (!kv) throw new AuthoringError(file, `cannot parse list line: ${itemLine}`)
        const last = items[items.length - 1]
        if (typeof last !== 'object' || last === null) {
          throw new AuthoringError(file, `"${kv[1]}:" continues no list item`)
        }
        ;(last as Record<string, unknown>)[kv[1]!] = parseScalar(kv[2]!)
      }
      i++
    }
    data[key] = items
  }

  for (const required of ['id', 'tier', 'topic', 'title', 'api', 'docs']) {
    if (data[required] === undefined) throw new AuthoringError(file, `frontmatter is missing "${required}"`)
  }
  const docs = data.docs as Doc[]
  for (const doc of docs) {
    if (typeof doc !== 'object' || !doc.label || !doc.url) {
      throw new AuthoringError(file, `every docs entry needs a label and a url`)
    }
  }
  return data as unknown as Frontmatter
}

function parseScalar(raw: string): string | number {
  const unquoted = raw.replace(/^"(.*)"$/s, '$1')
  if (unquoted !== raw) return unquoted
  if (/^-?\d+$/.test(raw)) return Number(raw)
  return raw
}

/** Splits the body on `## ` headings; the text before the first heading is dropped. */
function sections(body: string): Map<string, string> {
  const out = new Map<string, string>()
  const parts = body.split(/^## /m).slice(1)
  for (const part of parts) {
    const nl = part.indexOf('\n')
    const heading = (nl === -1 ? part : part.slice(0, nl)).trim()
    const text = nl === -1 ? '' : part.slice(nl + 1)
    out.set(heading, text.trim())
  }
  return out
}

function requireSection(file: string, secs: Map<string, string>, name: string): string {
  const text = secs.get(name)
  if (text === undefined || text === '') throw new AuthoringError(file, `missing "## ${name}" section`)
  return text
}

/** `- item` bullets, in order. */
function bullets(file: string, name: string, text: string): string[] {
  const items = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l !== '')
  for (const item of items) {
    if (!item.startsWith('- ')) throw new AuthoringError(file, `"## ${name}" must be a bullet list, got: ${item}`)
  }
  return items.map((l) => l.slice(2).trim())
}

/** `1.` ordered-list items, in order. Multi-line items are not supported — hints are one-liners. */
function orderedItems(file: string, name: string, text: string): string[] {
  const items = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l !== '')
  return items.map((item) => {
    const m = item.match(/^\d+\.\s+(.*)$/)
    if (!m) throw new AuthoringError(file, `"## ${name}" must be an ordered list, got: ${item}`)
    return m[1]!
  })
}

function codeFence(file: string, name: string, text: string): string {
  const m = text.match(/^```(?:ts|typescript)\n([\s\S]*?)\n```\s*$/)
  if (!m) throw new AuthoringError(file, `"## ${name}" must be exactly one \`\`\`ts code fence`)
  return m[1]!
}

export function parseChallenge(sourcePath: string): Parsed {
  const file = path.relative(ROOT, sourcePath)
  const raw = fs.readFileSync(sourcePath, 'utf8')
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
  if (!m) throw new AuthoringError(file, 'no frontmatter block')
  const front = parseFrontmatter(file, m[1]!)
  const secs = sections(m[2]!)

  const hints = orderedItems(file, 'Hints', requireSection(file, secs, 'Hints'))
  if (hints.length !== 3) throw new AuthoringError(file, `expected exactly 3 hints, got ${hints.length}`)

  // The fixtures fence must define `fixtures` itself; imports are stripped
  // because the generated module provides its own.
  const fixtures = codeFence(file, 'Fixtures', requireSection(file, secs, 'Fixtures'))
    .split('\n')
    .filter((l) => !/^\s*import\b/.test(l))
    .join('\n')
    .trim()
  if (!/\bconst fixtures\b/.test(fixtures)) {
    throw new AuthoringError(file, 'the Fixtures fence must declare `const fixtures = [...]`')
  }

  const slug = front.id.replace(/^t\d-/, '')
  const fileSlug = path.basename(sourcePath, '.md').replace(/^\d+-/, '')
  if (slug !== fileSlug) {
    throw new AuthoringError(file, `id slug "${slug}" does not match file name slug "${fileSlug}"`)
  }

  return {
    sourcePath,
    slug,
    front,
    summary: requireSection(file, secs, 'Brief'),
    accepts: bullets(file, 'Accepts', requireSection(file, secs, 'Accepts')),
    rejects: bullets(file, 'Rejects', requireSection(file, secs, 'Rejects')),
    starter: codeFence(file, 'Starter', requireSection(file, secs, 'Starter')),
    fixtures,
    hints,
    solution: codeFence(file, 'Solution', requireSection(file, secs, 'Solution')),
  }
}

const str = (value: string): string => JSON.stringify(value)
const strList = (values: string[]): string => `[${values.map(str).join(', ')}]`

function emitChallenge(parsed: Parsed): string {
  const { front } = parsed
  const relSource = path.relative(ROOT, parsed.sourcePath)
  const fields = [
    `  id: ${str(front.id)},`,
    `  tier: ${front.tier} as const,`,
    `  topic: ${str(front.topic)},`,
    `  title: ${str(front.title)},`,
    front.targetType !== undefined ? `  targetType: ${str(front.targetType)},` : null,
    `  summary: ${str(parsed.summary)},`,
    `  accepts: ${strList(parsed.accepts)},`,
    `  rejects: ${strList(parsed.rejects)},`,
    front.note !== undefined ? `  note: ${str(front.note)},` : null,
    `  starterCode: ${str(parsed.starter)},`,
    `  fixtures,`,
    `  hints: [${parsed.hints.map(str).join(', ')}] as [string, string, string],`,
    `  api: ${strList(front.api)},`,
    `  docs: [${front.docs.map((d) => `{ label: ${str(d.label)}, url: ${str(d.url)} }`).join(', ')}],`,
  ].filter((line): line is string => line !== null)

  return [
    `// Generated from ${relSource} by scripts/build-challenges.ts — edit the markdown, not this file.`,
    `import type { Challenge } from '../types'`,
    ``,
    indentFixtures(parsed.fixtures),
    ``,
    `export const challenge: Challenge = {`,
    ...fields,
    `}`,
    ``,
  ].join('\n')
}

/** The fence already declares `const fixtures`; just pin its type. */
function indentFixtures(fixtures: string): string {
  return fixtures.replace(/\bconst fixtures\s*(?::[^=]+?)?\s*=/, "const fixtures: Challenge['fixtures'] =")
}

function emitSolution(parsed: Parsed): string {
  const relSource = path.relative(ROOT, parsed.sourcePath)
  return [
    `// Generated from ${relSource} by scripts/build-challenges.ts — edit the markdown, not this file.`,
    parsed.solution,
    ``,
  ].join('\n')
}

function emitIndex(all: Parsed[]): string {
  const imports = all.map((p, i) => `import { challenge as c${i} } from './${p.slug}'`)
  const entries = all.map((_, i) => `  c${i},`)
  return [
    `// Generated by scripts/build-challenges.ts from content/challenges/ — edit the markdown, not this file.`,
    `import type { Challenge } from '../types'`,
    ``,
    ...imports,
    ``,
    `/** Course order: the content directory's numeric prefixes, flattened. */`,
    `export const challenges: readonly Challenge[] = [`,
    ...entries,
    `]`,
    ``,
  ].join('\n')
}

function main() {
  if (!fs.existsSync(CONTENT_DIR)) {
    console.error(`no ${path.relative(ROOT, CONTENT_DIR)} directory — nothing to build`)
    process.exit(1)
  }

  const files = fs
    .readdirSync(CONTENT_DIR, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.md'))
    .sort() // numeric prefixes make lexicographic order the course order
    .map((f) => path.join(CONTENT_DIR, f))

  const parsed = files.map(parseChallenge)

  const ids = new Set(parsed.map((p) => p.front.id))
  if (ids.size !== parsed.length) throw new Error('duplicate challenge ids in content/challenges')
  const slugs = new Set(parsed.map((p) => p.slug))
  if (slugs.size !== parsed.length) throw new Error('duplicate challenge slugs in content/challenges')

  fs.rmSync(OUT_DIR, { recursive: true, force: true })
  fs.mkdirSync(OUT_DIR, { recursive: true })
  for (const p of parsed) {
    fs.writeFileSync(path.join(OUT_DIR, `${p.slug}.ts`), emitChallenge(p))
    fs.writeFileSync(path.join(OUT_DIR, `${p.slug}.solution.ts`), emitSolution(p))
  }
  fs.writeFileSync(path.join(OUT_DIR, 'index.ts'), emitIndex(parsed))

  console.log(`built ${parsed.length} challenges -> ${path.relative(ROOT, OUT_DIR)}`)
}

// Importable as a library (scripts/check-challenges.ts reuses the parser);
// only builds when run as the entry script.
if (process.argv[1] && import.meta.filename === path.resolve(process.argv[1])) {
  main()
}
