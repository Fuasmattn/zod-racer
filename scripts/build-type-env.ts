/**
 * Builds `public/type-env.json`: everything the worker's in-browser
 * TypeScript program needs to resolve `z.infer<typeof schema>` to a string.
 *
 * Two sets of files, in one artifact fetched once per worker lifetime:
 *
 *   /node_modules/zod/**.d.ts   Zod's own declarations, as written
 *   /lib/lib.*.d.ts             the ES2022 lib chain, reachable from
 *                               lib.es2022.d.ts via /// <reference lib="...">
 *
 * This replaces the `dts-bundle-generator` flattening the plan called for.
 * That tool resolves Zod's internal `export * from "./v4/classic/external.js"`
 * re-exports as *external* under pnpm's symlinked node_modules and emits a
 * 180-byte stub that declares nothing. Shipping the real tree and letting
 * TypeScript resolve it the way it normally would is both more faithful and
 * one fewer thing that can silently produce an empty file.
 *
 * Runtime Zod does not come from here. The worker imports `zod` directly and
 * Vite bundles it; this artifact is types only.
 */
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = resolve(root, 'public/type-env.json')

/** Where the worker will look for them. Mirrored in runner.worker.ts. */
export const ZOD_ROOT = '/node_modules/zod'
export const LIB_ROOT = '/lib'
/** The entry the CompilerHost hands to `getDefaultLibFileName`. */
export const DEFAULT_LIB = 'lib.es2022.d.ts'

function collectDeclarations(dir: string, base: string, into: Map<string, string>): void {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) {
      collectDeclarations(full, base, into)
      continue
    }
    // `.d.ts` only. `.d.cts` is the same content for a module system the
    // in-browser program never uses.
    if (!entry.endsWith('.d.ts')) continue
    const key = `${ZOD_ROOT}/${relative(base, full).split(sep).join('/')}`
    into.set(key, readFileSync(full, 'utf8'))
  }
}

/** Walk `/// <reference lib="x" />` transitively from the entry lib. */
function collectLibChain(libDir: string, entry: string, into: Map<string, string>): void {
  const key = `${LIB_ROOT}/${entry}`
  if (into.has(key)) return
  let source: string
  try {
    source = readFileSync(join(libDir, entry), 'utf8')
  } catch {
    return // a reference to a lib this TypeScript version does not ship
  }
  into.set(key, source)
  for (const match of source.matchAll(/\/\/\/\s*<reference\s+lib="([^"]+)"\s*\/>/g)) {
    collectLibChain(libDir, `lib.${match[1]}.d.ts`, into)
  }
}

function main(): void {
  const files = new Map<string, string>()

  const zodRoot = dirname(require.resolve('zod/package.json'))
  collectDeclarations(zodRoot, zodRoot, files)
  const zodCount = files.size
  if (zodCount === 0) throw new Error(`no .d.ts files found under ${zodRoot}`)

  const libDir = join(dirname(require.resolve('typescript/package.json')), 'lib')
  collectLibChain(libDir, DEFAULT_LIB, files)
  if (files.size === zodCount) throw new Error(`no lib files found under ${libDir}`)

  mkdirSync(dirname(OUT), { recursive: true })
  const payload = JSON.stringify({ defaultLib: `${LIB_ROOT}/${DEFAULT_LIB}`, files: Object.fromEntries(files) })
  writeFileSync(OUT, payload)

  console.log(
    `[build-type-env] ${zodCount} zod + ${files.size - zodCount} lib declarations ` +
      `-> public/type-env.json (${(payload.length / 1024).toFixed(0)} kB)`,
  )
}

main()
