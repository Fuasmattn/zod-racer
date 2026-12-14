import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearDraft,
  loadDaily,
  loadDraft,
  loadSolved,
  loadStreak,
  recordDailySolve,
  saveDraft,
  saveSolved,
  loadRacer,
  saveRacer,
  loadLedgerHeight,
  saveLedgerHeight,
  ledgerMax,
  LEDGER_MIN,
  loadTheme,
  saveTheme,
  loadSeenIntro,
  saveSeenIntro,
  loadZodraceBest,
  saveZodraceBest,
  countDailies,
  countDrafts,
  clearProgress,
  clearDailyHistory,
  clearDrafts,
  clearPreferences,
  clearZodraceBest,
  eraseAll,
} from '../src/game/persistence'

/** Minimal in-memory localStorage, so these tests say nothing about jsdom. */
class MemoryStorage {
  private map = new Map<string, string>()
  get length() {
    return this.map.size
  }
  clear() {
    this.map.clear()
  }
  getItem(key: string) {
    return this.map.get(key) ?? null
  }
  setItem(key: string, value: string) {
    this.map.set(key, value)
  }
  removeItem(key: string) {
    this.map.delete(key)
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null
  }
  /** for a test that needs to plant a malformed value */
  poke(key: string, value: string) {
    this.map.set(key, value)
  }
}

let storage: MemoryStorage

beforeEach(() => {
  storage = new MemoryStorage()
  vi.stubGlobal('localStorage', storage)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('streaks', () => {
  it('starts at 1 on a first ever solve', () => {
    recordDailySolve('2026-04-30', { attempts: 1, timeMs: 1000, attemptHistory: [[true]] })
    expect(loadStreak()).toBe(1)
  })

  it('increments on consecutive UTC days', () => {
    recordDailySolve('2026-04-30', { attempts: 1, timeMs: 1000, attemptHistory: [[true]] })
    recordDailySolve('2026-05-01', { attempts: 1, timeMs: 1000, attemptHistory: [[true]] })
    recordDailySolve('2026-05-02', { attempts: 1, timeMs: 1000, attemptHistory: [[true]] })
    expect(loadStreak()).toBe(3)
  })

  it('carries across a month boundary', () => {
    recordDailySolve('2026-04-30', { attempts: 1, timeMs: 1, attemptHistory: [[true]] })
    recordDailySolve('2026-05-01', { attempts: 1, timeMs: 1, attemptHistory: [[true]] })
    expect(loadStreak()).toBe(2)
  })

  it('carries across a year boundary', () => {
    recordDailySolve('2026-12-31', { attempts: 1, timeMs: 1, attemptHistory: [[true]] })
    recordDailySolve('2027-01-01', { attempts: 1, timeMs: 1, attemptHistory: [[true]] })
    expect(loadStreak()).toBe(2)
  })

  it('resets to 1 after a missed day', () => {
    recordDailySolve('2026-04-30', { attempts: 1, timeMs: 1, attemptHistory: [[true]] })
    recordDailySolve('2026-05-02', { attempts: 1, timeMs: 1, attemptHistory: [[true]] })
    expect(loadStreak()).toBe(1)
  })

  it('does not count the same day twice', () => {
    recordDailySolve('2026-04-30', { attempts: 1, timeMs: 1000, attemptHistory: [[true]] })
    recordDailySolve('2026-04-30', { attempts: 3, timeMs: 9000, attemptHistory: [[true]] })
    expect(loadStreak()).toBe(1)
  })

  it('keeps the first result for a day — a replay does not overwrite it', () => {
    recordDailySolve('2026-04-30', { attempts: 1, timeMs: 1000, attemptHistory: [[true]] })
    recordDailySolve('2026-04-30', { attempts: 9, timeMs: 99_000, attemptHistory: [[true]] })
    expect(loadDaily('2026-04-30')).toMatchObject({ attempts: 1, timeMs: 1000 })
  })

  it('does not treat a backdated solve as continuing the streak', () => {
    recordDailySolve('2026-05-02', { attempts: 1, timeMs: 1, attemptHistory: [[true]] })
    recordDailySolve('2026-04-30', { attempts: 1, timeMs: 1, attemptHistory: [[true]] })
    expect(loadStreak()).toBe(1)
  })

  it('is 0 before anything is solved', () => {
    expect(loadStreak()).toBe(0)
  })
})

describe('stored daily results', () => {
  it('round-trips a result', () => {
    recordDailySolve('2026-04-30', {
      attempts: 2,
      timeMs: 47_000,
      attemptHistory: [[true, false], [true, true]],
    })
    expect(loadDaily('2026-04-30')).toEqual({
      solved: true,
      attempts: 2,
      timeMs: 47_000,
      attemptHistory: [[true, false], [true, true]],
    })
  })

  it('has nothing for a day that was not played', () => {
    expect(loadDaily('2026-04-30')).toBeNull()
  })

  it('keeps the solving source for "view my solution"', () => {
    recordDailySolve('2026-04-30', {
      attempts: 1,
      timeMs: 1000,
      attemptHistory: [[true]],
      source: 'export const schema = z.string()',
    })
    expect(loadDaily('2026-04-30')?.source).toBe('export const schema = z.string()')
  })

  it('still reads a record written before sources were stored', () => {
    storage.poke(
      'zodrace:v1:daily:2026-04-30',
      JSON.stringify({ solved: true, attempts: 1, timeMs: 1000, attemptHistory: [[true]] }),
    )
    expect(loadDaily('2026-04-30')).toMatchObject({ attempts: 1 })
    expect(loadDaily('2026-04-30')?.source).toBeUndefined()
  })
})

describe('drafts', () => {
  it('round-trips a half-written schema per challenge', () => {
    saveDraft('t1-gate', 'z.striiing()')
    saveDraft('t2-other', 'z.number()')
    expect(loadDraft('t1-gate')).toBe('z.striiing()')
    expect(loadDraft('t2-other')).toBe('z.number()')
  })

  it('has nothing before the first keystroke', () => {
    expect(loadDraft('t1-gate')).toBeNull()
  })

  it('clears on demand — a solve must not leave a stale draft', () => {
    saveDraft('t1-gate', 'z.string()')
    clearDraft('t1-gate')
    expect(loadDraft('t1-gate')).toBeNull()
  })

  it('treats a malformed stored draft as absent', () => {
    storage.poke('zodrace:v1:draft:t1-gate', '{"not":"a string"}')
    expect(loadDraft('t1-gate')).toBeNull()
  })
})

describe('reads are validated, not trusted', () => {
  it('treats a malformed stored value as absent', () => {
    storage.poke('zodrace:v1:solved', '{"not":"an array"}')
    expect(loadSolved().size).toBe(0)
  })

  it('treats unparseable JSON as absent', () => {
    storage.poke('zodrace:v1:streak', 'not json at all')
    expect(loadStreak()).toBe(0)
  })

  it('treats a wrongly shaped daily record as absent', () => {
    storage.poke('zodrace:v1:daily:2026-04-30', '{"solved":"yes"}')
    expect(loadDaily('2026-04-30')).toBeNull()
  })

  it('round-trips the solved set', () => {
    saveSolved(new Set(['a', 'b']))
    expect([...loadSolved()].sort()).toEqual(['a', 'b'])
  })
})

describe('racer handle', () => {
  it('generates one on first read and keeps it', () => {
    const first = loadRacer()
    expect(first).toMatch(/^racer [0-9a-f]{4}$/)
    expect(loadRacer()).toBe(first)
  })

  it('takes a rename', () => {
    loadRacer()
    saveRacer('ada')
    expect(loadRacer()).toBe('ada')
  })

  it('does not accept an empty rename, falling back to a fresh handle', () => {
    saveRacer('')
    expect(loadRacer()).toMatch(/^racer [0-9a-f]{4}$/)
  })
})

describe('the record (user menu)', () => {
  it('counts recorded dailies, ignoring other keys', () => {
    recordDailySolve('2026-04-30', { attempts: 1, timeMs: 1, attemptHistory: [[true]] })
    recordDailySolve('2026-05-01', { attempts: 1, timeMs: 1, attemptHistory: [[true]] })
    saveDraft('t1-gate', 'z.string()')
    expect(countDailies()).toBe(2)
  })

  it('counts drafts, ignoring other keys', () => {
    saveDraft('t1-gate', 'z.string()')
    saveDraft('t2-other', 'z.number()')
    saveSolved(new Set(['a']))
    expect(countDrafts()).toBe(2)
  })

  it('counts nothing on a fresh device', () => {
    expect(countDailies()).toBe(0)
    expect(countDrafts()).toBe(0)
  })

  it('does not count keys outside the zodrace namespace', () => {
    storage.poke('other-app:draft:x', '"z.string()"')
    storage.poke('daily:2026-04-30', '{}')
    expect(countDailies()).toBe(0)
    expect(countDrafts()).toBe(0)
  })

  it('clearProgress forgets the solved set and nothing else', () => {
    saveSolved(new Set(['a', 'b']))
    saveDraft('t1-gate', 'z.string()')
    clearProgress()
    expect(loadSolved().size).toBe(0)
    expect(loadDraft('t1-gate')).toBe('z.string()')
  })

  it('clearDailyHistory forgets records, streak and the last-day marker', () => {
    recordDailySolve('2026-04-30', { attempts: 1, timeMs: 1, attemptHistory: [[true]] })
    clearDailyHistory()
    expect(loadDaily('2026-04-30')).toBeNull()
    expect(loadStreak()).toBe(0)
    expect(countDailies()).toBe(0)
    // the marker is gone too: the next solve starts a fresh streak of 1
    recordDailySolve('2026-05-01', { attempts: 1, timeMs: 1, attemptHistory: [[true]] })
    expect(loadStreak()).toBe(1)
  })

  it('clearDrafts discards every draft and only drafts', () => {
    saveDraft('t1-gate', 'z.string()')
    saveDraft('t2-other', 'z.number()')
    saveSolved(new Set(['a']))
    clearDrafts()
    expect(countDrafts()).toBe(0)
    expect(loadSolved().size).toBe(1)
  })

  it('clearPreferences forgets theme, handle, pane sizes and the intro mark', () => {
    saveTheme('dark')
    saveRacer('ada')
    saveLedgerHeight(320)
    saveSeenIntro()
    saveSolved(new Set(['a']))
    clearPreferences()
    expect(loadTheme()).toBeNull()
    expect(loadLedgerHeight()).toBeNull()
    expect(loadSeenIntro()).toBe(false)
    // the handle regenerates rather than coming back
    expect(loadRacer()).toMatch(/^racer [0-9a-f]{4}$/)
    expect(loadSolved().size).toBe(1)
  })

  it('clearZodraceBest forgets the best run', () => {
    saveZodraceBest({ time: 83.4, splits: [20.1, 41.9, 62.3] })
    clearZodraceBest()
    expect(loadZodraceBest()).toBeNull()
  })

  it('eraseAll wipes every zodrace key and leaves strangers alone', () => {
    saveSolved(new Set(['a']))
    saveDraft('t1-gate', 'z.string()')
    recordDailySolve('2026-04-30', { attempts: 1, timeMs: 1, attemptHistory: [[true]] })
    saveZodraceBest({ time: 83.4, splits: [] })
    storage.poke('other-app:thing', '1')
    eraseAll()
    expect(loadSolved().size).toBe(0)
    expect(countDrafts()).toBe(0)
    expect(countDailies()).toBe(0)
    expect(loadZodraceBest()).toBeNull()
    expect(loadStreak()).toBe(0)
    expect(storage.getItem('other-app:thing')).toBe('1')
    // nothing of ours survives, whatever the key
    expect(storage.length).toBe(1)
  })
})

describe('the results pane height', () => {
  beforeEach(() => localStorage.clear())

  it('is absent until the player drags it', () => {
    expect(loadLedgerHeight()).toBeNull()
  })

  it('round-trips a dragged height', () => {
    saveLedgerHeight(320.6)
    expect(loadLedgerHeight()).toBe(321)
  })

  it('treats a height below the floor as absent rather than honouring it', () => {
    // Storage is hand-editable; a 2px results pane is not a state to restore.
    localStorage.setItem('zodrace:v1:ledger-height', '2')
    expect(loadLedgerHeight()).toBeNull()
  })

  it('never lets a stored height swallow the viewport', () => {
    expect(ledgerMax(1000)).toBe(720)
    // even on a tiny window the pane keeps its floor
    expect(ledgerMax(10)).toBe(LEDGER_MIN)
  })
})
