import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { Fixture } from '../challenges/types'
import type { FixtureResult, GradeDetail } from '../game/grader'
import {
  LEDGER_MIN,
  ledgerMax,
  loadLedgerHeight,
  loadLedgerOpen,
  saveLedgerHeight,
  saveLedgerOpen,
} from '../game/persistence'
import ResizeGrip from './ResizeGrip'

/**
 * Verdicts land one at a time, top to bottom, at this pace. Exported so the
 * challenge view can hold the ship's reaction (and the solve sheet) until the
 * last stamp is down.
 */
export const REVEAL_STEP_MS = 110

export type ResultsGridProps = {
  fixtures: readonly Fixture[]
  /** null until the first Run — the ledger stays collapsed until there is evidence */
  results: readonly FixtureResult[] | null
  /** a compile or runtime failure, which replaces the rows entirely */
  notice: string | null
  busy: boolean
  /** first-challenge margin note, shown beside the tally until the first Run */
  coachMark?: ReactNode
  /** the ZR-1 strip, floated over the panel's right half */
  /** the type-diff panel, rendered under the rows */
  children?: ReactNode
}

/** Short enough to sit on one line, long enough to be recognisable. */
export function preview(value: unknown): string {
  if (typeof value === 'string') return JSON.stringify(value)
  if (value === undefined) return 'undefined'
  // JSON has no NaN, no Infinity and no -0: it writes the first two as `null`
  // and the third as `0`. The bounded-number challenge is *about* NaN and
  // Infinity, so a ledger that calls them both `null` says nothing.
  if (typeof value === 'number' && !Number.isFinite(value)) return String(value)
  if (Object.is(value, -0)) return '-0'
  if (typeof value === 'bigint') return `${value}n`
  if (value instanceof Date) return `Date(${value.toISOString()})`
  if (value instanceof Map) return `Map(${value.size})`
  if (value instanceof Set) return `Set(${value.size})`
  try {
    return JSON.stringify(value, (_k, v) => (v === undefined ? '__undefined__' : v)) ?? String(value)
  } catch {
    return String(value)
  }
}

/** Direction, not a verdict: say what happened and what was wanted instead. */
function explain(detail: GradeDetail): string | null {
  switch (detail.kind) {
    case 'ok':
      return null
    case 'expectedValidGotRejected':
      return `Should have been accepted. Your schema rejected it — ${detail.error}`
    case 'expectedInvalidGotParsed':
      return 'Should have been rejected. Your schema accepted it.'
    case 'outputMismatch':
      return `Parsed to ${preview(detail.parsed)}. Expected ${preview(detail.expected)}.`
    case 'errorMessageMismatch':
      return `Rejected, but the message was ${JSON.stringify(detail.error)}. Expected it to contain ${JSON.stringify(detail.expected)}.`
  }
}

export default function ResultsGrid({
  fixtures,
  results,
  notice,
  busy,
  coachMark,
  children,
}: ResultsGridProps) {
  const [expanded, setExpanded] = useState<number | null>(null)
  const total = fixtures.length

  // The verdicts exist the moment the grader returns; the ledger stamps them
  // in one by one anyway, because seven marks landing at once read as one
  // event and seven landing in rhythm read as seven cases judged.
  const [revealed, setRevealed] = useState(0)
  useEffect(() => {
    if (!results) {
      setRevealed(0)
      return
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setRevealed(results.length)
      return
    }
    setRevealed(0)
    const id = window.setInterval(() => {
      setRevealed((n) => {
        if (n + 1 >= results.length) window.clearInterval(id)
        return n + 1
      })
    }, REVEAL_STEP_MS)
    return () => window.clearInterval(id)
  }, [results])

  const verdictAt = (i: number) => (i < revealed ? results?.[i] : undefined)
  const passed = results ? results.slice(0, revealed).filter((r) => r.pass).length : 0

  // Closed by default: before a run the bar's tally says everything the
  // docket would. An explicit choice (toggle, drag) is remembered; the
  // auto-open on fresh evidence below is not.
  const [open, setOpen] = useState(loadLedgerOpen)

  const toggle = useCallback(() => {
    setOpen((value) => {
      saveLedgerOpen(!value)
      return !value
    })
  }, [])

  // Results or a failure notice demand the floor, whatever the stored choice.
  useEffect(() => {
    if (results || notice) setOpen(true)
  }, [results, notice])

  // Until the player drags it, the pane is sized by what is in it and capped at
  // 38vh — an empty ledger should not reserve a quarter of the sheet. A drag
  // replaces that cap with an exact height, because at that point the size is a
  // decision rather than a default.
  const [height, setHeight] = useState(loadLedgerHeight)
  const max = ledgerMax(window.innerHeight)
  // what the CSS cap resolves to, so the first drag starts from what is on screen
  const defaultHeight = Math.round(window.innerHeight * 0.38)

  const resize = useCallback((next: number) => {
    setHeight(next)
    saveLedgerHeight(next)
    // dragging a closed panel open is as explicit a choice as the toggle
    setOpen(true)
    saveLedgerOpen(true)
  }, [])

  // A height set on a big monitor must not eat a small one.
  useEffect(() => {
    const fit = () =>
      setHeight((h) => (h === null ? null : Math.min(h, ledgerMax(window.innerHeight))))
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  return (
    <section
      className={open ? 'ledger' : 'ledger closed'}
      aria-label="Fixture results"
      style={
        !open || height === null ? undefined : { height: Math.min(height, max), maxHeight: 'none' }
      }
    >
      <ResizeGrip
        size={open ? (height ?? defaultHeight) : LEDGER_MIN}
        min={LEDGER_MIN}
        max={max}
        onResize={resize}
        label="Resize the results pane"
      />
      <div className="ledger-scroll">
      <div className="ledger-bar">
        <button
          type="button"
          className="ledger-toggle"
          aria-expanded={open}
          onClick={toggle}
        >
          tests
        </button>
        <div className="marks">
          {fixtures.map((_, i) => {
            const result = verdictAt(i)
            const state = !result ? 'todo' : result.pass ? 'ok' : 'no'
            return <i key={i} className={`mark ${state}`} />
          })}
        </div>
        {/* A failed run owns the bar: "7 cases ready · not run yet" beside a
            red compile error is two statements disagreeing with a third. */}
        {busy ? (
          <span>running…</span>
        ) : results ? (
          <span>
            {passed} of {total} pass
          </span>
        ) : notice ? (
          <span className="bar-failed">run failed</span>
        ) : (
          <span>
            {total} {total === 1 ? 'case' : 'cases'} ready
          </span>
        )}
        {!results && !busy && !notice && <span className="tally">not run yet</span>}
        {coachMark}
      </div>

      {notice && <p className="notice">{notice}</p>}

      {/* The cases are on the table before the first run — a test panel with
          an invisible docket is just a bar. Verdicts stamp into rows that
          were already there. */}
      {open && !notice && (
        <div className="rows">
          {fixtures.map((fixture, i) => {
            const result = verdictAt(i)
            const detail = result ? explain(result.detail) : null
            const open = expanded === i
            const state = !result ? ' pending' : result.pass ? '' : ' no'
            return (
              <div key={i} className={`row${state}`}>
                <i className={`mark ${!result ? 'todo' : result.pass ? 'ok' : 'no'}`} />
                <code>
                  {/* A fixture with nothing to explain is not a control. */}
                  {detail ? (
                    <button
                      type="button"
                      className="row-toggle"
                      onClick={() => setExpanded(open ? null : i)}
                      aria-expanded={open}
                    >
                      {preview(fixture.input)}
                    </button>
                  ) : (
                    preview(fixture.input)
                  )}
                </code>
                {detail && result && (open || !result.pass) && <p>{detail}</p>}
              </div>
            )
          })}
        </div>
      )}

      {open && children}
      </div>

      {/* After the scroller and pinned to the pane's floor: the strip hangs
          from the bottom edge, so neither a resize nor a scroll moves it. */}
    </section>
  )
}
