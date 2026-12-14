import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  KEY_HELP,
  UNLISTED_COMBOS,
  keySeparator,
  matches,
  render,
  renderParts,
} from '../src/shortcuts'

/** A KeyboardEvent-shaped object; the matcher only reads these fields. */
function key(
  k: string,
  flags: { meta?: boolean; ctrl?: boolean; shift?: boolean; alt?: boolean } = {},
): KeyboardEvent {
  return {
    key: k,
    metaKey: flags.meta ?? false,
    ctrlKey: flags.ctrl ?? false,
    shiftKey: flags.shift ?? false,
    altKey: flags.alt ?? false,
    target: null,
  } as unknown as KeyboardEvent
}

/** The same event, as if it had come from inside a surface being typed into. */
function inside(selector: string, event: KeyboardEvent): KeyboardEvent {
  const target = { closest: (query: string) => (query.includes(selector) ? target : null) }
  return { ...event, target } as unknown as KeyboardEvent
}

describe('matches', () => {
  it('accepts either platform modifier for mod', () => {
    expect(matches('mod+Enter', key('Enter', { meta: true }))).toBe(true)
    expect(matches('mod+Enter', key('Enter', { ctrl: true }))).toBe(true)
  })

  it('requires the modifier it names', () => {
    expect(matches('mod+Enter', key('Enter'))).toBe(false)
    expect(matches('mod+ArrowRight', key('ArrowRight'))).toBe(false)
  })

  it('refuses a modifier it does not name', () => {
    // Otherwise mod+alt+→ would also fire plain mod+→.
    expect(matches('mod+ArrowRight', key('ArrowRight', { meta: true, alt: true }))).toBe(false)
  })

  it('is case-insensitive for letters', () => {
    expect(matches('mod+h', key('H', { meta: true, shift: true }))).toBe(false)
    expect(matches('mod+h', key('h', { meta: true }))).toBe(true)
  })

  it('matches a shifted character without demanding the shift flag', () => {
    // `?` is produced by Shift+/, so insisting on shiftKey=false would never
    // match and insisting on true would be a different key on other layouts.
    expect(matches('?', key('?', { shift: true }))).toBe(true)
    expect(matches('?', key('?'))).toBe(true)
    expect(matches('?', key('/'))).toBe(false)
  })

  it('does not fire a bare key while the player is typing', () => {
    expect(matches('?', inside('.monaco-editor', key('?')))).toBe(false)
    expect(matches('?', inside('input', key('?')))).toBe(false)
  })

  it('fires a function key even while the player is typing', () => {
    // F-keys never produce text, so F1 is the editor-safe way to the sheet.
    expect(matches('F1', inside('.monaco-editor', key('F1')))).toBe(true)
    expect(matches('F1', key('F1'))).toBe(true)
  })

  it('still yields function keys to a surface that owns the keyboard', () => {
    expect(matches('F1', inside('[data-own-keys]', key('F1')))).toBe(false)
  })

  it('fires nothing at all inside something that owns the keyboard', () => {
    expect(matches('Escape', inside('[data-own-keys]', key('Escape')))).toBe(false)
    expect(matches('mod+Enter', inside('[data-own-keys]', key('Enter', { meta: true })))).toBe(false)
  })

  it('still fires a modifier shortcut while the player is typing', () => {
    expect(matches('mod+Enter', inside('.monaco-editor', key('Enter', { meta: true })))).toBe(true)
  })
})

describe('render', () => {
  it('prints a combo as keys, not as source', () => {
    expect(render('mod+Enter')).toMatch(/Enter|↵/u)
    expect(render('mod+ArrowRight')).toMatch(/→|ARROWRIGHT/u)
    expect(render('?')).toBe('?')
  })
})

/**
 * The menu lists KEY_HELP, not the live registry, so KEY_HELP is the one
 * place that can go stale. Read the bindings back out of the source rather
 * than restating them here: a second hand-written list would drift in exactly
 * the same way, just more quietly.
 */
describe('the key catalogue', () => {
  const ROOT = path.join(import.meta.dirname, '..', 'src')

  function registeredCombos(): string[] {
    const found = new Set<string>()
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) {
          if (entry.name !== 'generated') walk(full)
        } else if (/\.tsx?$/.test(entry.name)) {
          const source = fs.readFileSync(full, 'utf8')
          for (const match of source.matchAll(/\bcombo: '([^']+)'/g)) found.add(match[1]!)
        }
      }
    }
    walk(ROOT)
    return [...found]
  }

  const listed = KEY_HELP.flatMap((group) => group.keys.flatMap((key) => [...key.combos]))

  it('accounts for every binding the game registers', () => {
    expect(registeredCombos().sort()).toEqual([...listed, ...UNLISTED_COMBOS].sort())
  })

  it('does not both list and withhold the same binding', () => {
    expect(listed.filter((combo) => UNLISTED_COMBOS.includes(combo))).toEqual([])
  })

  it('lists each binding once', () => {
    expect(new Set(listed).size).toBe(listed.length)
  })

  it('gives every binding a place it works and words for what it does', () => {
    for (const group of KEY_HELP) {
      expect(group.where).not.toBe('')
      expect(group.keys.length).toBeGreaterThan(0)
      for (const key of group.keys) {
        expect(key.combos.length).toBeGreaterThan(0)
        expect(key.label).not.toBe('')
      }
    }
  })
})

describe('renderParts', () => {
  it('splits a combo into pieces a caller can space apart', () => {
    expect(renderParts('mod+ArrowRight').map((p) => p.text)).toEqual([
      expect.stringMatching(/⌘|Ctrl/u),
      '→',
    ])
  })

  it('marks the pieces that come from a fallback face', () => {
    // the arrow is not in the UI font; the key it is printed beside may be
    expect(renderParts('mod+ArrowLeft').at(-1)).toEqual({ text: '←', glyph: true })
    expect(renderParts('F1')).toEqual([{ text: 'F1', glyph: false }])
    expect(renderParts('Escape')).toEqual([{ text: 'Esc', glyph: false }])
  })

  it('agrees with the one-string form', () => {
    for (const combo of ['mod+Enter', 'mod+h', '?', 'Escape']) {
      expect(renderParts(combo).map((p) => p.text).join(keySeparator())).toBe(render(combo))
    }
  })
})
