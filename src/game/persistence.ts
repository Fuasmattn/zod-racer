import { z } from 'zod'
import { previousDayKey } from './daily'

/**
 * Everything this app remembers lives in localStorage, namespaced and
 * versioned. Reads are schema-validated with Zod — the library the game is
 * about — and a value that fails validation is treated as absent rather than
 * trusted or repaired. Storage is attacker-writable in principle and
 * stale-shaped in practice; either way, falling back to the default is right.
 */
const PREFIX = 'zodrace:v1:'

function read<T>(key: string, schema: z.ZodType<T>): T | null {
  let raw: string | null
  try {
    raw = localStorage.getItem(PREFIX + key)
  } catch {
    return null // Safari private mode, and anything else that denies storage
  }
  if (raw === null) return null
  try {
    const parsed = schema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // Storage full or denied. Losing a preference is not worth an error path.
  }
}

function remove(key: string): void {
  try {
    localStorage.removeItem(PREFIX + key)
  } catch {
    // Same policy as write: storage trouble never becomes an error path.
  }
}

const themeSchema = z.enum(['light', 'dark'])
export type StoredTheme = z.infer<typeof themeSchema>

export const loadTheme = (): StoredTheme | null => read('theme', themeSchema)
export const saveTheme = (theme: StoredTheme): void => write('theme', theme)

/** Challenge ids the player has cleared. A set, so order and repeats are moot. */
const solvedSchema = z.array(z.string())

export function loadSolved(): Set<string> {
  return new Set(read('solved', solvedSchema) ?? [])
}

export function saveSolved(ids: ReadonlySet<string>): void {
  write('solved', [...ids])
}

/**
 * How tall the player dragged the results pane, in pixels. Clamped on read as
 * well as on write: the viewport it was set in is not the viewport it is read
 * in, and a height from a tall monitor must not swallow a laptop screen.
 */
export const LEDGER_MIN = 44
export const ledgerMax = (viewportHeight: number): number =>
  Math.max(LEDGER_MIN, Math.round(viewportHeight * 0.72))

const ledgerHeightSchema = z.number().int().min(LEDGER_MIN).max(4000)

export const loadLedgerHeight = (): number | null => read('ledger-height', ledgerHeightSchema)
export const saveLedgerHeight = (height: number): void =>
  write('ledger-height', Math.round(height))

/**
 * How the player sized the spec pane: a width where it is a column (wide
 * viewports), a height where it is a band (narrow ones). Stored separately —
 * the same person may play on both, and a phone height is not a desktop width.
 */
export const SPEC_MIN_W = 240
export const specMaxW = (viewportWidth: number): number =>
  Math.max(SPEC_MIN_W, Math.round(viewportWidth * 0.6))

export const SPEC_MIN_H = 96
export const specMaxH = (viewportHeight: number): number =>
  Math.max(SPEC_MIN_H, Math.round(viewportHeight * 0.6))

const specWidthSchema = z.number().int().min(SPEC_MIN_W).max(4000)
const specHeightSchema = z.number().int().min(SPEC_MIN_H).max(4000)

export const loadSpecWidth = (): number | null => read('spec-width', specWidthSchema)
export const saveSpecWidth = (width: number): void => write('spec-width', Math.round(width))

export const loadSpecHeight = (): number | null => read('spec-height', specHeightSchema)
export const saveSpecHeight = (height: number): void => write('spec-height', Math.round(height))

/**
 * Whether the player keeps the test panel open. Only an explicit choice —
 * the toggle, or a drag — is stored; the auto-expand on fresh results is
 * transient and leaves this alone. Default: closed.
 */
const ledgerOpenSchema = z.boolean()

export const loadLedgerOpen = (): boolean => read('ledger-open', ledgerOpenSchema) ?? false
export const saveLedgerOpen = (open: boolean): void => write('ledger-open', open)

/**
 * The display handle. Generated rather than asked for: a name prompt on the
 * start screen is a gate, and this game has no gates. It renames in place from
 * the course for anyone who cares, and is invisible to anyone who does not.
 */
const racerSchema = z.string().min(1).max(18)

function generateHandle(): string {
  const hex = Math.floor(Math.random() * 0xffff)
    .toString(16)
    .padStart(4, '0')
  return `racer ${hex}`
}

export function loadRacer(): string {
  const stored = read('racer', racerSchema)
  if (stored) return stored
  const generated = generateHandle()
  write('racer', generated)
  return generated
}

export const saveRacer = (handle: string): void => write('racer', handle.slice(0, 18))

/**
 * A half-written schema, per challenge. Saved debounced while the player
 * types, restored when the challenge reopens, discarded on the solve — a
 * reload mid-attempt must not cost a long tier-5 schema. The ceiling matches
 * the editor's appetite, not the storage quota.
 */
const draftSchema = z.string().max(100_000)

export const loadDraft = (challengeId: string): string | null =>
  read(`draft:${challengeId}`, draftSchema)
export const saveDraft = (challengeId: string, source: string): void =>
  write(`draft:${challengeId}`, source.slice(0, 100_000))
export const clearDraft = (challengeId: string): void => remove(`draft:${challengeId}`)

/** Whether the start screen and the coach marks have had their one showing. */
const seenSchema = z.boolean()

export const loadSeenIntro = (): boolean => read('seen-intro', seenSchema) ?? false
export const saveSeenIntro = (): void => write('seen-intro', true)

/* ───────── daily ───────── */

const dailyRecordSchema = z.object({
  solved: z.literal(true),
  attempts: z.number().int().min(1),
  timeMs: z.number().int().min(0),
  attemptHistory: z.array(z.array(z.boolean())),
  // The schema that cleared it, for "view my solution" on the Cleared screen.
  // Optional: records written before it existed stay valid.
  source: z.string().max(100_000).optional(),
})

export type DailyRecord = z.infer<typeof dailyRecordSchema>

export const loadDaily = (dayKey: string): DailyRecord | null =>
  read(`daily:${dayKey}`, dailyRecordSchema)

const streakSchema = z.number().int().min(0)
const dayKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export const loadStreak = (): number => read('streak', streakSchema) ?? 0
const loadLastDaily = (): string | null => read('last-daily', dayKeySchema)

/**
 * Records a solved daily and advances the streak.
 *
 * The rules, in the order they are checked:
 *   already recorded today  -> nothing changes, including the stored result,
 *                              so a replay cannot overwrite a better run
 *   yesterday was the last  -> streak + 1
 *   anything else           -> streak resets to 1
 *
 * "Anything else" covers a gap, a first ever solve, and a backdated solve —
 * a day key earlier than the last one recorded never extends a streak.
 */
export function recordDailySolve(
  dayKey: string,
  result: { attempts: number; timeMs: number; attemptHistory: boolean[][]; source?: string },
): void {
  if (loadDaily(dayKey)) return

  const record: DailyRecord = {
    solved: true,
    attempts: result.attempts,
    timeMs: Math.round(result.timeMs),
    attemptHistory: result.attemptHistory,
    ...(result.source === undefined ? {} : { source: result.source.slice(0, 100_000) }),
  }
  write(`daily:${dayKey}`, record)

  const last = loadLastDaily()
  if (last === dayKey) return

  const continuing = last !== null && last === previousDayKey(dayKey)
  write('streak', continuing ? loadStreak() + 1 : 1)

  // Only move the marker forward. A backdated solve is recorded, but it must
  // not make tomorrow look like a continuation of it.
  if (last === null || dayKey > last) write('last-daily', dayKey)
}

/**
 * The hidden zod race: the best run's time and checkpoint splits. Validated
 * like everything else; a stored best that does not parse is simply no best.
 */
const zodraceBestSchema = z.object({
  time: z.number().positive().max(3600),
  splits: z.array(z.number().nonnegative().max(3600)).max(8),
})
export type ZodraceBest = z.infer<typeof zodraceBestSchema>

export const loadZodraceBest = (): ZodraceBest | null => read('zodrace-best', zodraceBestSchema)
export const saveZodraceBest = (best: ZodraceBest): void => write('zodrace-best', best)

/* ───────── the record ─────────
   The user menu's view of storage: counts per section, a forgetter per
   section, and one that forgets everything. Deletion goes through the same
   try/catch policy as write — storage trouble never becomes an error path. */

/** Every stored key in our namespace, without the prefix. */
function ownKeys(): string[] {
  try {
    const keys: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(PREFIX)) keys.push(key.slice(PREFIX.length))
    }
    return keys
  } catch {
    return []
  }
}

const removeAll = (match: (key: string) => boolean): void =>
  ownKeys().filter(match).forEach(remove)

export const countDailies = (): number =>
  ownKeys().filter((key) => key.startsWith('daily:')).length
export const countDrafts = (): number =>
  ownKeys().filter((key) => key.startsWith('draft:')).length

export const clearProgress = (): void => remove('solved')

export function clearDailyHistory(): void {
  removeAll((key) => key.startsWith('daily:'))
  remove('streak')
  remove('last-daily')
}

export const clearDrafts = (): void => removeAll((key) => key.startsWith('draft:'))

export function clearPreferences(): void {
  for (const key of ['theme', 'racer', 'ledger-height', 'ledger-open', 'spec-width', 'spec-height', 'seen-intro'] as const) {
    remove(key)
  }
}

export const clearZodraceBest = (): void => remove('zodrace-best')

export const eraseAll = (): void => removeAll(() => true)
