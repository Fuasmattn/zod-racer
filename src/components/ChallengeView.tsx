import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Challenge } from '../challenges/types'
import type { FixtureResult } from '../game/grader'
import type { ClientResult } from '../game/protocol'
import type { Runner } from '../game/runner.client'
import type { ThemeName } from '../editor/theme'
import {
  initialHintState,
  isHintAvailable,
  recordFailure,
  revealNext,
  type HintState,
} from '../game/hints'
import {
  SPEC_MIN_H,
  SPEC_MIN_W,
  clearDraft,
  loadDraft,
  loadSpecHeight,
  loadSpecWidth,
  saveDraft,
  saveSpecHeight,
  saveSpecWidth,
  specMaxH,
  specMaxW,
} from '../game/persistence'
import ResultsGrid, { REVEAL_STEP_MS } from './ResultsGrid'
import ResizeGrip from './ResizeGrip'
import { useRacer } from './RacerLane'
import TypeDiffPanel from './TypeDiffPanel'
import DocLinks from './DocLinks'
import { REPORT_URL } from '../site'
import { motifsFor } from './groundMotifs'
import { EditorCoachMark, LedgerCoachMark, SpecCoachMark } from './CoachMarks'
import { useShortcuts, type Shortcut } from '../shortcuts'
import { useZodrace } from '../race/Zodrace'
import { isZodrace } from '../race/trigger'

// Monaco is a large chunk and nothing above it needs to wait on it.
const MonacoEditor = lazy(() => import('../editor/MonacoEditor'))

// A verdict in 80ms reads as nothing having happened. Every run takes at
// least this long, so the spool-up is seen and the outcome lands as an event.
const MIN_RUN_MS = 2000

// The same width at which the CSS stacks the spec over the editor. The spec's
// resize handle has to know which edge it is, so the breakpoint lives in both.
const NARROW = '(max-width: 860px)'

// How long the keyboard rests before a draft is written. Long enough that
// storage is not hit per keystroke, short enough that a surprise reload
// loses at most a thought.
const DRAFT_SAVE_MS = 600

function scrollReveal(element: Element | null | undefined): void {
  if (!element) return
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  element.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
}


export type ChallengeViewProps = {
  challenge: Challenge
  runner: Runner
  theme: ThemeName
  /** show the first-challenge margin notes; cleared on the first Run */
  coaching: boolean
  onCoachingDone: () => void
  /** called with the source that cleared it, so a route can keep the solution */
  onSolved: (challengeId: string, source: string) => void
  /**
   * Where a solve can lead on: given, the solve sheet rises over the cleared
   * challenge with this as its primary action. Daily leaves it out — its
   * verdict is the whole-sheet flip.
   */
  onNext?: () => void
  /**
   * Every Run that reached an outcome: one boolean per fixture when it graded,
   * `null` when it never got that far (a compile error, a runtime error, a
   * timeout). Decided (UX review 2026-12-09, item 6): the share string counts
   * only the non-null rows — a syntax slip is not a wrong schema — while hint
   * unlocking, handled here, still counts every failed Run, because the
   * player is stuck either way.
   */
  onAttempt?: (marks: boolean[] | null) => void
  /** overrides the tier number in the title block, for `#142` in Daily */
  railLabel?: string
  /**
   * Opens the editor on this instead of the starter code or a saved draft —
   * the daily's "view my solution" hands the recorded solve back in.
   */
  initialSource?: string
  /** the course, rendered as the sheet's bottom band, below the ledger */
  children?: ReactNode
}

export default function ChallengeView({
  challenge,
  runner,
  theme,
  coaching,
  onCoachingDone,
  onSolved,
  onNext,
  onAttempt,
  railLabel,
  initialSource,
  children,
}: ChallengeViewProps) {
  const [source, setSource] = useState(
    () => initialSource ?? loadDraft(challenge.id) ?? challenge.starterCode,
  )
  const [results, setResults] = useState<readonly FixtureResult[] | null>(null)
  const [inferred, setInferred] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [tries, setTries] = useState(0)
  const [hints, setHints] = useState<HintState>(initialHintState)
  const [docsOpen, setDocsOpen] = useState(false)
  const [cleared, setCleared] = useState<{ tries: number } | null>(null)
  // The editor is muted and inert from the moment a run starts: the source
  // under judgment is frozen, and the eye belongs below. A fail wakes it at
  // the last stamp; a pass leaves it resting with "revise" as the way back.
  const [muted, setMuted] = useState(false)
  const [rested, setRested] = useState(false)
  // read at a challenge change without making that effect depend on it
  const restedRef = useRef(false)
  restedRef.current = rested
  // whether waking should hand the keyboard back to Monaco
  const refocusOnWake = useRef(false)
  useEffect(() => {
    if (!muted && refocusOnWake.current) {
      refocusOnWake.current = false
      window.zodRaceEditor?.focus()
    }
  }, [muted])
  // The ship is the shell's, not this sheet's — it outlives the challenge and
  // the route. This drives it; it does not own it.
  const racer = useRacer()

  // The ground marks are this topic's Zod calls, so they follow the sheet.
  // Cleared on the way out: the lane outlives this screen, and marks from a
  // challenge nobody is looking at would keep scrolling past.
  useEffect(() => {
    racer?.setMotifs(motifsFor(challenge.topic))
    return () => racer?.setMotifs(undefined)
  }, [challenge.topic, racer])

  // Once the ship has boosted away the canyon develops out with it. Same
  // reason for the cleanup: an empty lane must not follow you off the screen
  // that emptied it.
  useEffect(() => {
    racer?.setRested(rested)
    return () => racer?.setRested(false)
  }, [racer, rested])
  const specEl = useRef<HTMLElement>(null)

  // No clock in here. Practice is untimed — a timer the player never saw
  // running must not surface at the clear (UX review 2026-12-09, item 3).
  // The daily keeps its own clock in routes/daily.tsx, where racing is the
  // contract.

  // tries, readable synchronously inside run()'s async body
  const triesRef = useRef(0)
  // the delayed ship reaction and solve sheet, cancelled on challenge change
  const pendingTimers = useRef<number[]>([])

  // Which edge the spec's resize handle is: its right edge where the spec is
  // a column, its bottom edge where it is stacked over the editor.
  const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW).matches)
  useEffect(() => {
    const mq = window.matchMedia(NARROW)
    const onChange = () => setNarrow(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const [specWidth, setSpecWidth] = useState(loadSpecWidth)
  const [specHeight, setSpecHeight] = useState(loadSpecHeight)

  const resizeSpecWidth = useCallback((width: number) => {
    setSpecWidth(width)
    saveSpecWidth(width)
  }, [])
  const resizeSpecHeight = useCallback((height: number) => {
    setSpecHeight(height)
    saveSpecHeight(height)
  }, [])

  // A size set on a big screen must not eat a small one. Each dimension is
  // only clamped in the layout that uses it: squeezing through a phone-sized
  // window must not cut down a width chosen for a desktop.
  useEffect(() => {
    const fit = () => {
      if (window.matchMedia(NARROW).matches) {
        setSpecHeight((h) => (h === null ? null : Math.min(h, specMaxH(window.innerHeight))))
      } else {
        setSpecWidth((w) => (w === null ? null : Math.min(w, specMaxW(window.innerWidth))))
      }
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  // Docs and hints appear at the bottom of a pane that may already be
  // scrolled past them — reveal them, or the toggle looks like it did nothing.
  useEffect(() => {
    if (docsOpen) scrollReveal(specEl.current?.querySelector('.docs'))
  }, [docsOpen])
  useEffect(() => {
    if (hints.revealed > 0) scrollReveal(specEl.current?.querySelector('.hints p:last-child'))
  }, [hints.revealed])

  // On narrow layouts the spec band clips mid-list with nothing saying so. A
  // bottom fade (CSS, narrow media only) marks the cut — and, like the course
  // fades, only while content actually hides below the fold.
  useEffect(() => {
    const el = specEl.current
    if (!el) return
    const update = () => {
      el.dataset['more'] = el.scrollTop + el.clientHeight < el.scrollHeight - 1 ? 'on' : 'off'
    }
    update()
    el.addEventListener('scroll', update)
    window.addEventListener('resize', update)
    return () => {
      el.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
    // re-measured when the pane's content changes shape, not just on scroll
  }, [challenge, docsOpen, hints.revealed, specHeight])

  // Starting a different challenge resets everything about the old one —
  // except a draft the player left on the new one, which is theirs to keep.
  useEffect(() => {
    // The ship belongs to the shell now and keeps flying between challenges,
    // so it only has to fly in again if it had flown off. Entering on every
    // change popped it in from nothing each time you pressed next.
    if (restedRef.current) racer?.event('enter')
    setSource(loadDraft(challenge.id) ?? challenge.starterCode)
    setResults(null)
    setInferred(null)
    setNotice(null)
    busyRef.current = false
    setBusy(false)
    setTries(0)
    triesRef.current = 0
    setHints(initialHintState)
    setDocsOpen(false)
    setCleared(null)
    setMuted(false)
    setRested(false)
    refocusOnWake.current = false
    for (const id of pendingTimers.current.splice(0)) window.clearTimeout(id)
  }, [challenge])

  // The draft: written debounced while the player types, erased when the
  // editor is back at the pristine starter, and quiet while a run is in
  // flight so the solve's clearDraft below stays the last word.
  const draftReady = useRef(false)
  useEffect(() => {
    if (!draftReady.current) {
      // the mount (or challenge switch) sets source; that is a restore, not an edit
      draftReady.current = true
      return
    }
    if (muted) return
    if (source === challenge.starterCode) {
      clearDraft(challenge.id)
      return
    }
    const id = window.setTimeout(() => saveDraft(challenge.id, source), DRAFT_SAVE_MS)
    return () => window.clearTimeout(id)
  }, [challenge.id, challenge.starterCode, muted, source])

  const solved = useMemo(
    () => results !== null && results.length > 0 && results.every((r) => r.pass),
    [results],
  )

  const callbacks = useRef({ onSolved, onCoachingDone, onAttempt, onNext })
  callbacks.current = { onSolved, onCoachingDone, onAttempt, onNext }

  const sourceRef = useRef(source)
  sourceRef.current = source

  const busyRef = useRef(false)

  const zodrace = useZodrace()

  const run = useCallback(async () => {
    // The easter egg: a schema that asks for the race gets the race. Checked
    // before grading, so it is never counted as an attempt and never marked.
    if (zodrace && isZodrace(sourceRef.current)) {
      zodrace.open()
      return
    }
    // The button is disabled while busy, but the keyboard is not.
    if (busyRef.current) return
    busyRef.current = true
    callbacks.current.onCoachingDone()
    // Inert from here: the source under judgment is frozen. Remember whether
    // the keyboard was in the editor, so a fail can hand it straight back.
    refocusOnWake.current = window.zodRaceEditor?.hasTextFocus() ?? false
    setMuted(true)
    setRested(false)
    setBusy(true)
    triesRef.current += 1
    setTries(triesRef.current)
    racer?.event('run')

    const started = performance.now()
    const outcome: ClientResult = await runner.runSchema(sourceRef.current, challenge.fixtures)

    // A superseded run belongs to a Run the player has already replaced; the
    // run that replaced it owns the UI from here.
    if (outcome.kind === 'superseded') return

    const left = MIN_RUN_MS - (performance.now() - started)
    if (left > 0) await new Promise((resolve) => setTimeout(resolve, left))

    busyRef.current = false
    setBusy(false)

    // Before the switch, so every outcome counts as an attempt and not just the
    // ones that got far enough to produce marks.
    const marks = outcome.kind === 'graded' ? outcome.results.map((r) => r.pass) : null
    callbacks.current.onAttempt?.(marks)

    // The ledger stamps verdicts one at a time; the ship reacts — and the
    // solve sheet rises — once the last stamp is down, not when the grader
    // returns.
    const allPass = marks !== null && marks.length > 0 && marks.every(Boolean)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const stampDone = marks === null || reduce ? 0 : marks.length * REVEAL_STEP_MS + 150
    pendingTimers.current.push(
      window.setTimeout(() => {
        racer?.event(allPass ? 'pass' : 'fail')
        if (allPass) setRested(true)
        else setMuted(false)
      }, stampDone),
    )

    switch (outcome.kind) {
      case 'graded': {
        setNotice(null)
        setResults(outcome.results)
        setInferred(outcome.inferredType)
        if (allPass) {
          clearDraft(challenge.id)
          callbacks.current.onSolved(challenge.id, sourceRef.current)
          if (callbacks.current.onNext) {
            const tries = triesRef.current
            pendingTimers.current.push(
              window.setTimeout(() => setCleared({ tries }), stampDone + 400),
            )
          }
        } else {
          setHints(recordFailure)
        }
        return
      }
      case 'compileError':
        setResults(null)
        setInferred(null)
        setNotice(`That does not compile. ${outcome.message}`)
        setHints(recordFailure)
        return
      case 'runtimeError':
        setResults(null)
        setInferred(null)
        setNotice(outcome.message)
        setHints(recordFailure)
        return
      case 'timeout':
        setResults(null)
        setInferred(null)
        setNotice('Your schema did not finish. Something in it loops forever.')
        setHints(recordFailure)
        return
    }
  }, [challenge.fixtures, challenge.id, zodrace, runner])

  // a swapped-out challenge must not get the old one's ship verdict or sheet
  useEffect(
    () => () => {
      for (const id of pendingTimers.current) window.clearTimeout(id)
    },
    [],
  )

  const hintsAvailable = isHintAvailable(hints, challenge.hints.length)

  const revealHint = useCallback(
    () => setHints((s) => revealNext(s, challenge.hints.length)),
    [challenge.hints.length],
  )

  useShortcuts(
    useMemo(() => {
      const list: Shortcut[] = [{ combo: 'mod+Enter', label: 'run', run: () => void run() }]
      if (hintsAvailable) list.push({ combo: 'mod+h', label: 'hint', run: revealHint })
      return list
    }, [hintsAvailable, revealHint, run]),
  )

  return (
    <>
      <div
        className="work"
        style={
          {
            '--spec-w': !narrow && specWidth !== null ? `${specWidth}px` : undefined,
            '--spec-h': narrow && specHeight !== null ? `${specHeight}px` : undefined,
          } as CSSProperties
        }
      >
        <aside className="rail" aria-label="Challenge details">
          <div className="rail-block">
            <b>{railLabel ?? String(challenge.tier).padStart(2, '0')}</b>
            <span>{railLabel ? 'daily' : 'tier'}</span>
          </div>
          <hr />
          <div className="rail-block">
            <b>{tries}</b>
            <span>{tries === 1 ? 'try' : 'tries'}</span>
          </div>
          <hr />
          <div className="rail-topic">{challenge.topic}</div>
          {/* Docs sit above the hint and are there from the first second: on a
              challenge about a library, reading the library's own page should
              be the cheap first move, not the consolation prize. */}
          <div className="rail-acts">
            <button
              className="rail-docs"
              type="button"
              aria-expanded={docsOpen}
              onClick={() => setDocsOpen((open) => !open)}
            >
              docs
            </button>
            {hintsAvailable && (
              <button className="rail-hint" type="button" onClick={revealHint}>
                hint
              </button>
            )}
          </div>
        </aside>

        <section className="spec" aria-label="Specification" ref={specEl}>
          {coaching && <SpecCoachMark />}
          <h2>{challenge.title}</h2>
          {challenge.targetType && <pre>{challenge.targetType}</pre>}
          <p className="summary">{challenge.summary}</p>

          {/* Blue for accepted, red for rejected — the same two colours the
              ledger uses below, so the spec and the evidence speak one language. */}
          <dl className="rules">
            <dt className="yes">accepts</dt>
            <dd className="yes">
              <ul>
                {challenge.accepts.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </dd>
            <dt className="no">rejects</dt>
            <dd className="no">
              <ul>
                {challenge.rejects.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </dd>
          </dl>

          {challenge.note && <p className="note">{challenge.note}</p>}

          {/* The footnote under the links, and only here: the fixtures are a
              practice harness, the docs are what Zod actually does. Said where
              somebody already doubting a case is looking, not on the way in,
              and never under a challenge that just passed. */}
          {docsOpen && (
            <>
              <DocLinks links={challenge.docs} label="Zod documentation" />
              <p className="docs-authority">
                the docs are the authority here. a case that disagrees with Zod is a bug in
                the challenge
                {REPORT_URL !== null && (
                  <>
                    {' '}
                    &mdash;{' '}
                    <a href={REPORT_URL} target="_blank" rel="noreferrer noopener">
                      report it
                    </a>
                  </>
                )}
                .
              </p>
            </>
          )}
          {hints.revealed > 0 && (
            <div className="hints" aria-label="Hints">
              {challenge.hints.slice(0, hints.revealed).map((hint, i) => (
                <p key={i}>{hint}</p>
              ))}
            </div>
          )}
        </section>

        {narrow ? (
          <ResizeGrip
            className="spec-grip"
            axis="y"
            grow={1}
            size={specHeight ?? specEl.current?.offsetHeight ?? Math.round(window.innerHeight * 0.34)}
            min={SPEC_MIN_H}
            max={specMaxH(window.innerHeight)}
            onResize={resizeSpecHeight}
            label="Resize the specification pane"
          />
        ) : (
          <ResizeGrip
            className="spec-grip"
            axis="x"
            grow={1}
            size={specWidth ?? specEl.current?.offsetWidth ?? Math.round(window.innerWidth * 0.32)}
            min={SPEC_MIN_W}
            max={specMaxW(window.innerWidth)}
            onResize={resizeSpecWidth}
            label="Resize the specification pane"
          />
        )}

        <section className={muted ? 'editor resting' : 'editor'} aria-label="Your schema">
          <div className="editor-body" inert={muted}>
            {coaching && <EditorCoachMark />}
            <Suspense
              fallback={
                <div className="editor-drafting" aria-hidden="true">
                  <i />
                  <span>drawing the sheet…</span>
                </div>
              }
            >
              <MonacoEditor
                value={source}
                onChange={setSource}
                onRun={() => void run()}
                theme={theme}
              />
            </Suspense>
          </div>
          {rested && (
            <button
              type="button"
              className="editor-wake"
              onClick={() => {
                refocusOnWake.current = true
                setRested(false)
                setMuted(false)
              }}
            >
              <span>revise</span>
            </button>
          )}
          <div className="editor-foot">
            <span className={`status${notice ? ' bad' : ''}`}>
              {busy ? 'running…' : solved ? 'cleared' : 'TypeScript'}
            </span>
            {/* The unlock is announced where the failures live — down here by
                run — not only on the far rail. The live region is always in
                the tree, so the arrival is read out. The rail ribbon stays
                the persistent home. */}
            <span className="foot-note" role="status">
              {hintsAvailable && !solved && !busy && (
                <button type="button" className="foot-hint" onClick={revealHint}>
                  hint unlocked
                </button>
              )}
            </span>
            <button
              className={`run${busy ? ' busy' : ''}`}
              type="button"
              onClick={() => void run()}
              disabled={busy}
            >
              run
            </button>
          </div>
        </section>
      </div>

      <ResultsGrid
        fixtures={challenge.fixtures}
        results={results}
        notice={notice}
        busy={busy}
        coachMark={coaching ? <LedgerCoachMark /> : null}
      >
        <TypeDiffPanel target={challenge.targetType} inferred={inferred} />
        {solved && <DocLinks links={challenge.docs} label="Further reading" />}
      </ResultsGrid>

      {children}

      {cleared && (
        <div
          className="sheet-backdrop"
          onClick={() => setCleared(null)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation()
              setCleared(null)
            }
          }}
        >
          <section
            className="sheet solve-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Challenge cleared"
            onClick={(e) => e.stopPropagation()}
          >
            <h2>cleared</h2>
            <div className="marks" aria-hidden="true">
              {challenge.fixtures.map((_, i) => (
                <i key={i} style={{ '--i': i } as CSSProperties} />
              ))}
            </div>
            {/* tries only — practice is untimed, so no clock surfaces here */}
            <p className="solve-sub">
              {cleared.tries === 1 ? 'first try' : `${cleared.tries} tries`}
            </p>
            <div className="acts">
              <button
                type="button"
                className="solve-primary"
                autoFocus
                onClick={() => {
                  setCleared(null)
                  callbacks.current.onNext?.()
                }}
              >
                next challenge
              </button>
              <button type="button" className="ghost" onClick={() => setCleared(null)}>
                stay here
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  )
}
