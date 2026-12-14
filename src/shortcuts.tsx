import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type Shortcut = {
  /**
   * `mod+Enter`, `mod+ArrowRight`, `?`. `mod` is Cmd on a Mac and Ctrl
   * everywhere else — the modifier people already expect for Run.
   */
  combo: string
  /** what it does, in the words the button uses */
  label: string
  run: () => void
}

/**
 * Every binding in the game, grouped by where it works.
 *
 * The menu lists this rather than the live registry. The registry only knows
 * what the screen you are on has registered, so the sheet used to answer
 * "which keys exist?" with "the four that happen to work right now" — and the
 * hint key, which only registers after a third failure, was invisible exactly
 * when somebody would go looking for it. Where a binding works is information,
 * so it is the grouping rather than a column.
 *
 * `tests/shortcuts.test.ts` reads every `combo:` out of the source and checks
 * it against this list in both directions, so a binding added or dropped in a
 * screen cannot quietly drift out of the menu.
 */
export type KeyHelp = {
  /** one row; several combos where they do the same thing (`?` and `F1`) */
  combos: readonly string[]
  label: string
}

export type KeyHelpGroup = {
  /** where the keys in it work, in the sheet's Simplified English */
  where: string
  keys: readonly KeyHelp[]
}

export const KEY_HELP: readonly KeyHelpGroup[] = [
  {
    where: 'Anywhere',
    keys: [
      { combos: ['?', 'F1'], label: 'menu' },
      { combos: ['Escape'], label: 'close' },
    ],
  },
  {
    where: 'In a challenge',
    keys: [
      { combos: ['mod+Enter'], label: 'run' },
      { combos: ['mod+h'], label: 'hint' },
      { combos: ['mod+ArrowRight'], label: 'next challenge' },
      { combos: ['mod+ArrowLeft'], label: 'previous challenge' },
    ],
  },
]

/**
 * Bindings the menu deliberately does not list. `r` resets the racer on the
 * lab page, which is not a place the course sends anybody. Printing it in the
 * menu would answer a question nobody asked and point at something that is
 * meant to be found.
 */
export const UNLISTED_COMBOS: readonly string[] = ['r']

function isMac(): boolean {
  return typeof navigator !== 'undefined' && /Mac|iPhone|iPad/u.test(navigator.platform)
}

/**
 * One printed piece of a combo.
 *
 * `glyph` marks the pieces that are not in the UI face — ⌘, ⌥, ⇧, ↵ and the
 * arrows all arrive from whatever fallback the system has, at metrics that do
 * not match the letters beside them. The menu sizes those pieces itself, so
 * it has to know which ones they are; guessing from the character class would
 * also catch `?`, which is a key in its own right and sets perfectly well.
 */
export type KeyPart = { text: string; glyph: boolean }

/**
 * A combo as the pieces to print, so a caller can space and size them. Mac
 * stacks modifier symbols against the key (`⌘↵`); everywhere else the
 * convention is the word, a plus, and the key (`Ctrl+Enter`), which is why
 * `Enter` prints as a symbol only where the keyboard has one on it.
 */
export function renderParts(combo: string): KeyPart[] {
  const mac = isMac()
  const symbols: Record<string, KeyPart> = {
    mod: mac ? { text: '⌘', glyph: true } : { text: 'Ctrl', glyph: false },
    shift: { text: '⇧', glyph: true },
    alt: mac ? { text: '⌥', glyph: true } : { text: 'Alt', glyph: false },
    Enter: mac ? { text: '↵', glyph: true } : { text: 'Enter', glyph: false },
    ArrowRight: { text: '→', glyph: true },
    ArrowLeft: { text: '←', glyph: true },
    Escape: { text: 'Esc', glyph: false },
  }
  return combo.split('+').map((part) => symbols[part] ?? { text: part.toUpperCase(), glyph: false })
}

/** What goes between the pieces: nothing on a Mac, a plus everywhere else. */
export function keySeparator(): string {
  return isMac() ? '' : '+'
}

/** `⌘↵`, for printing where one string is all that fits. */
export function render(combo: string): string {
  return renderParts(combo)
    .map((part) => part.text)
    .join(keySeparator())
}

/**
 * True when the key event lands in something the player is typing into. A
 * bare-key shortcut must never fire there: `?` belongs to the editor, not to
 * the help sheet, while the cursor is in the editor.
 */
function isTyping(target: EventTarget | null): boolean {
  // Duck-typed rather than `instanceof Element`, so the matcher is a pure
  // function that can be tested without a DOM.
  const node = target as { closest?: (selector: string) => unknown } | null
  if (!node || typeof node.closest !== 'function') return false
  if (node.closest('.monaco-editor')) return true
  return Boolean(node.closest('input, textarea, select, [contenteditable="true"]'))
}

/**
 * True when the key event lands in something that owns the whole keyboard,
 * marked `data-own-keys` — the hidden race, where Esc, R and the arrows are
 * controls. No sheet shortcut fires there, with or without a modifier.
 */
function ownsKeys(target: EventTarget | null): boolean {
  const node = target as { closest?: (selector: string) => unknown } | null
  return Boolean(node && typeof node.closest === 'function' && node.closest('[data-own-keys]'))
}

export function matches(combo: string, event: KeyboardEvent): boolean {
  if (ownsKeys(event.target)) return false
  const parts = combo.split('+')
  const key = parts[parts.length - 1]!
  const wants = {
    mod: parts.includes('mod'),
    shift: parts.includes('shift'),
    alt: parts.includes('alt'),
  }

  if (wants.mod !== (event.metaKey || event.ctrlKey)) return false
  if (wants.alt !== event.altKey) return false
  // `?` is itself produced by Shift, so a combo that spells a shifted
  // character must not also demand the Shift flag.
  if (key.length === 1 && !/[a-z]/iu.test(key)) {
    if (event.key !== key) return false
  } else {
    if (wants.shift !== event.shiftKey) return false
    if (event.key.toLowerCase() !== key.toLowerCase()) return false
  }

  // A shortcut with no modifier is a plain keystroke, which belongs to
  // whatever the player is typing into. Function keys are the exception:
  // they never produce text, so F1 can open the help sheet from inside the
  // editor, where `?` cannot.
  if (!wants.mod && !wants.alt && !/^F\d+$/u.test(key) && isTyping(event.target)) return false
  return true
}

type Registry = {
  shortcuts: readonly Shortcut[]
  register: (owner: symbol, shortcuts: readonly Shortcut[]) => void
}

const ShortcutContext = createContext<Registry | null>(null)

/**
 * Holds every shortcut any part of the sheet has declared, so the help overlay
 * can list them without a second, hand-maintained copy that drifts.
 */
export function ShortcutProvider({ children }: { children: ReactNode }) {
  const [owners, setOwners] = useState<ReadonlyMap<symbol, readonly Shortcut[]>>(new Map())

  // Stable for the life of the provider. If it changed with `owners`, every
  // registration would hand consumers a new `register`, re-run their effect,
  // register again, and loop until React gives up.
  const register = useCallback<Registry['register']>(
    (owner, shortcuts) =>
      setOwners((previous) => {
        const next = new Map(previous)
        if (shortcuts.length === 0) next.delete(owner)
        else next.set(owner, shortcuts)
        return next
      }),
    [],
  )

  const value = useMemo<Registry>(
    () => ({ shortcuts: [...owners.values()].flat(), register }),
    [owners, register],
  )

  return <ShortcutContext.Provider value={value}>{children}</ShortcutContext.Provider>
}

/** Every shortcut currently live, for the help sheet. */
export function useShortcutList(): readonly Shortcut[] {
  return useContext(ShortcutContext)?.shortcuts ?? []
}

/**
 * Binds shortcuts for as long as the calling component is mounted.
 *
 * Listens on the window in the capture phase, which is what lets `mod+←` win
 * against Monaco: the editor listens on its own node, far deeper in the tree,
 * so capture at the window reaches us first and `stopPropagation` keeps it
 * from ever arriving there.
 */
export function useShortcuts(shortcuts: readonly Shortcut[]): void {
  const registry = useContext(ShortcutContext)
  const owner = useMemo(() => Symbol('shortcuts'), [])

  const register = registry?.register
  useEffect(() => {
    register?.(owner, shortcuts)
    return () => register?.(owner, [])
  }, [owner, register, shortcuts])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      for (const shortcut of shortcuts) {
        if (!matches(shortcut.combo, event)) continue
        event.preventDefault()
        event.stopPropagation()
        shortcut.run()
        return
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [shortcuts])
}
