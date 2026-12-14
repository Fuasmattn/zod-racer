import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * WCAG 1.4.6 (AAA) guard: every colour this sheet uses as text keeps 7:1
 * against both grounds it is set on. Reads the variables straight out of
 * index.css, so a palette tweak that drops below the line fails here instead
 * of in an audit.
 */

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')

/** Every character a regex treats as syntax, so a selector matches literally. */
function escapeRegExp(literal: string): string {
  return literal.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')
}

function block(selector: string): Record<string, string> {
  // Escaping only [, ] and ' was enough for the two selectors used below and
  // silently wrong for anything else: a '.' or '(' in a new selector would
  // match the wrong thing and fail as "no such block" rather than as a typo.
  const match = css.match(new RegExp(`${escapeRegExp(selector)}\\s*\\{([^}]*)\\}`))
  if (!match) throw new Error(`no ${selector} block in index.css`)
  const vars: Record<string, string> = {}
  for (const [, name, value] of (match[1] ?? '').matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)) {
    if (name && value) vars[name] = value
  }
  return vars
}

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

const TEXT = ['ink', 'ink-mid', 'ink-dim', 'pass', 'fail'] as const

function must(vars: Record<string, string>, name: string): string {
  const value = vars[name]
  if (!value) throw new Error(`--${name} not found`)
  return value
}

describe.each([
  ['light', block(':root')],
  ['dark', block("[data-theme='dark']")],
])('%s theme', (_name, vars) => {
  it.each(TEXT.map((t) => [t]))('--%s is AAA on paper and surface', (name) => {
    expect(ratio(must(vars, name), must(vars, 'paper'))).toBeGreaterThanOrEqual(7)
    expect(ratio(must(vars, name), must(vars, 'surface'))).toBeGreaterThanOrEqual(7)
  })

  it('flip text is AAA on the flip ground', () => {
    expect(ratio(must(vars, 'flip-fg'), must(vars, 'flip-bg'))).toBeGreaterThanOrEqual(7)
    expect(ratio(must(vars, 'flip-dim'), must(vars, 'flip-bg'))).toBeGreaterThanOrEqual(7)
  })

  it('the correction colour is AAA on the flip ground', () => {
    expect(ratio(must(vars, 'flip-fail'), must(vars, 'flip-bg'))).toBeGreaterThanOrEqual(7)
  })

  it('the run button keeps AAA paper-on-spark', () => {
    expect(ratio(must(vars, 'paper'), must(vars, 'spark'))).toBeGreaterThanOrEqual(7)
  })
})
