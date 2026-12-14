import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react'
import { challenges, TOPICS } from '../challenges/index'
import CourseRule from './CourseRule'
import {
  CELL_H,
  CELL_TOP,
  PAD,
  PPD,
  RULE_H,
  cellCentre,
  centreOf,
  clampScroll,
  dayX,
  ruleWidth,
  spansFrom,
} from './courseGeometry'

export type CourseBandProps = {
  solvedIds: ReadonlySet<string>
  /** the challenge being worked on, if any — nothing is open on the title */
  currentId: string | null
  /** called with a challenge id when a day is picked */
  onSelect: (id: string) => void
}

/**
 * The course, in the one place it ever appears: a band across the foot of the
 * sheet. The app shell draws it, not the routes, so walking from the title
 * screen into a challenge moves nothing — the band is the same element, with
 * the same scroll position and the same ship flying over it, and only the
 * sheet above it changes.
 *
 * It can be walked by drag, scanned by keyboard, and picked from. The course
 * derives entirely from the challenge bank plus the set of solved ids; there
 * is no separate progress model to drift out of sync with the bank.
 */
// Below this the topic labels overlap and truncate; the counts alone fit.
const CONDENSED = '(max-width: 560px)'
// A press that travels further than this was a drag, not a pick.
const DRAG_SLOP = 4

export default function CourseBand({ solvedIds, currentId, onSelect }: CourseBandProps) {
  const [condensed, setCondensed] = useState(() => window.matchMedia(CONDENSED).matches)
  useEffect(() => {
    const mq = window.matchMedia(CONDENSED)
    const onChange = () => setCondensed(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const currentIndex = useMemo(
    () => (currentId === null ? -1 : challenges.findIndex((c) => c.id === currentId)),
    [currentId],
  )

  // The frontier: the first unsolved day. Where laid course becomes course
  // ahead, and what the band opens on while nothing is in play.
  const frontier = useMemo(() => {
    const at = challenges.findIndex((c) => !solvedIds.has(c.id))
    return at === -1 ? challenges.length : at
  }, [solvedIds])

  const solved = useMemo(
    () => challenges.filter((c) => solvedIds.has(c.id)).length,
    [solvedIds],
  )

  const width = ruleWidth(PAD, challenges.length)
  // What the band is looking at: the day in play, or the frontier when the
  // sheet above is the title screen and nothing is open.
  const focus = currentIndex === -1 ? Math.min(frontier, challenges.length - 1) : currentIndex

  const spans = useMemo(
    () =>
      spansFrom(TOPICS, PAD, (run, from) => {
        const done = challenges
          .slice(from, from + run.count)
          .filter((c) => solvedIds.has(c.id)).length
        return condensed ? `${done}/${run.count}` : `${run.label} ${done}/${run.count}`
      }),
    [condensed, solvedIds],
  )

  const atTopic = spans.find((s) => frontier < s.upto) ?? spans[spans.length - 1]

  const trackRef = useRef<HTMLElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  // The fades exist to say "there is more course that way", so each one is on
  // only while days are actually hidden on that side.
  const updateFades = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    el.dataset.fadeStart = el.scrollLeft > 1 ? 'on' : 'off'
    el.dataset.fadeEnd = el.scrollLeft + el.clientWidth < el.scrollWidth - 1 ? 'on' : 'off'
  }, [])

  // What the window is looking at, in course coordinates. Kept so a resize can
  // put it back: the band changes width, the course does not, and without this
  // the browser's own clamp silently drags the view somewhere else.
  const anchor = useRef<number | null>(null)
  const resizing = useRef(false)

  const onScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    updateFades()
    if (!resizing.current) anchor.current = el.scrollLeft + el.clientWidth / 2
  }, [updateFades])

  // Open on the work, before the first paint, so the band is never drawn at
  // day one and then jumped.
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    el.scrollLeft = centreOf(focus, el.clientWidth, PAD, challenges.length)
    anchor.current = el.scrollLeft + el.clientWidth / 2
    updateFades()
    // deliberately on mount only: afterwards the effect below does the moving,
    // with the easing that says the view was panned rather than cut
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const centreOn = useCallback((i: number) => {
    const el = scrollRef.current
    if (!el) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollTo({
      left: centreOf(i, el.clientWidth, PAD, challenges.length),
      behavior: still ? 'auto' : 'smooth',
    })
  }, [])

  // Keep what is being worked on in view, the way a drawing is panned to the
  // detail in hand. Opening a challenge from the title screen is this, which
  // is why the band slides rather than cuts.
  const firstFocus = useRef(true)
  useEffect(() => {
    if (firstFocus.current) {
      firstFocus.current = false
      return
    }
    centreOn(focus)
    updateFades()
  }, [centreOn, focus, updateFades])

  // A narrowing window keeps looking at the same stretch of course. The flag
  // is why: the browser clamps scrollLeft during the resize and fires a scroll
  // event for it, which would overwrite the anchor before this can use it.
  useEffect(() => {
    const el = scrollRef.current
    if (!el || typeof ResizeObserver !== 'function') return
    let last = el.clientWidth
    let settle = 0
    const observer = new ResizeObserver(() => {
      const at = anchor.current
      const w = el.clientWidth
      // Only a change of width moves the view. Anything else that resizes the
      // band — the ledger being dragged, the count growing a digit — should
      // leave what you are looking at exactly where it is.
      if (at === null || w === 0 || w === last) return
      last = w
      // A window dragged narrower resizes over many frames, and each frame's
      // clamp fires a scroll event. The flag has to outlive the whole drag,
      // not one frame of it, or one of those events overwrites the anchor
      // with the clamped position and the view walks away.
      resizing.current = true
      el.scrollLeft = clampScroll(at - w / 2, w, PAD, challenges.length)
      updateFades()
      window.clearTimeout(settle)
      settle = window.setTimeout(() => {
        resizing.current = false
      }, 150)
    })
    observer.observe(el)
    return () => {
      window.clearTimeout(settle)
      resizing.current = false
      observer.disconnect()
    }
  }, [updateFades])

  // Drag to look up and down the course. The slop is what keeps a pick and a
  // drag apart: a press that travelled is a look, not a choice.
  const drag = useRef<{ from: number; at: number; moved: boolean } | null>(null)

  const onPointerDown = useCallback((e: PointerEvent<HTMLDivElement>) => {
    const el = scrollRef.current
    if (!el || e.button !== 0) return
    drag.current = { from: e.clientX, at: el.scrollLeft, moved: false }
  }, [])

  const onPointerMove = useCallback((e: PointerEvent<HTMLDivElement>) => {
    const el = scrollRef.current
    if (!el || !drag.current) return
    const by = e.clientX - drag.current.from
    if (!drag.current.moved && Math.abs(by) > DRAG_SLOP) {
      drag.current.moved = true
      // Captured only once the press has become a drag. Capturing on the way
      // down would retarget the click that follows a plain press at the
      // scroller, and the day under the pointer would never hear it.
      el.setPointerCapture(e.pointerId)
    }
    if (drag.current.moved) el.scrollLeft = drag.current.at - by
  }, [])

  const endDrag = useCallback((e: PointerEvent<HTMLDivElement>) => {
    const el = scrollRef.current
    if (el?.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId)
    // cleared after the click that follows this release, not before it
    const was = drag.current
    requestAnimationFrame(() => {
      if (drag.current === was) drag.current = null
    })
  }, [])

  // The callout: day number and title for the cell under the pointer, or the
  // one the keyboard is scanning. One stable strip above the rule, not a box
  // chasing the cursor — and nothing the pointer could collide with.
  const [tip, setTip] = useState<{ index: number; x: number } | null>(null)

  const tipFor = useCallback((index: number, screenX: number) => {
    const track = trackRef.current
    if (!track) return
    const x = screenX - track.getBoundingClientRect().left
    const w = track.clientWidth
    // half the callout's max width, so the centre-translate cannot clip it
    const edge = Math.min(175, w / 2)
    setTip({ index, x: Math.max(edge, Math.min(w - edge, x)) })
  }, [])

  const hover = useCallback(
    (index: number) => (event: MouseEvent<SVGGElement>) => {
      const box = event.currentTarget.getBoundingClientRect()
      tipFor(index, box.left + box.width / 2)
    },
    [tipFor],
  )

  // Where a day lands after centreOn: the scroll position clamps at the ends,
  // so the predicted x is exact even while the smooth scroll is still moving.
  const tipForScan = useCallback(
    (index: number) => {
      const el = scrollRef.current
      if (!el) return
      const target = centreOf(index, el.clientWidth, PAD, challenges.length)
      tipFor(index, el.getBoundingClientRect().left + (cellCentre(PAD, index) - target))
    },
    [tipFor],
  )

  // Roving scan for the keyboard: the scroller is the single tab stop, arrows
  // walk the course, Enter opens a day. Mirrors mod+arrows elsewhere, but this
  // one can jump.
  const [scan, setScan] = useState<number | null>(null)

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      const from = scan ?? focus
      let next: number | null = null
      if (event.key === 'ArrowRight') next = Math.min(challenges.length - 1, from + 1)
      else if (event.key === 'ArrowLeft') next = Math.max(0, from - 1)
      else if (event.key === 'Home') next = 0
      else if (event.key === 'End') next = challenges.length - 1
      else if (event.key === 'Enter' || event.key === ' ') {
        const target = challenges[from]
        if (target) onSelect(target.id)
        event.preventDefault()
        return
      } else return
      event.preventDefault()
      setScan(next)
      centreOn(next)
      tipForScan(next)
    },
    [centreOn, focus, onSelect, scan, tipForScan],
  )

  const onFocus = useCallback(() => {
    setScan(focus)
    tipForScan(focus)
  }, [focus, tipForScan])

  const onBlur = useCallback(() => {
    setScan(null)
    setTip(null)
  }, [])

  // One hit area per day, over its cell on the rule. Transparent: what the
  // pointer gets back is the cell lighting up and the callout naming the day,
  // not a control appearing under it.
  const cell = (i: number) => {
    const challenge = challenges[i]
    if (!challenge) return null
    const done = solvedIds.has(challenge.id)
    const now = i === currentIndex
    // Every day opens — the walking order is a recommendation, and the topic
    // picker never enforced it anyway.
    const state = now ? 'in play' : done ? 'solved' : i === frontier ? 'next up' : 'not yet solved'
    return (
      <g
        key={challenge.id}
        id={`course-day-${i}`}
        role="option"
        aria-selected={now}
        // "Challenge", not "Day": day is daily vocabulary, and everything
        // else on this screen says challenge (UX review 2026-12-09, item 10).
        aria-label={`Challenge ${i + 1}: ${challenge.title} — ${state}`}
        onMouseEnter={hover(i)}
        onClick={now ? undefined : () => !drag.current?.moved && onSelect(challenge.id)}
      >
        <rect
          className={`cell${now ? '' : ' link'}${tip?.index === i ? ' hot' : ''}`}
          x={dayX(PAD, i)}
          y={CELL_TOP}
          width={PPD}
          height={CELL_H}
        />
      </g>
    )
  }

  const tipChallenge = tip ? challenges[tip.index] : undefined
  const caretX = currentIndex === -1 ? 0 : cellCentre(PAD, currentIndex)

  return (
    <section className="track" aria-label="Course progress" ref={trackRef}>
      {/* tabIndex: one tab stop for the whole course; arrows scan it. The
          listbox + activedescendant pair is what lets a screen reader follow
          the scan without a hundred tab stops. */}
      <div
        className="track-scroll"
        ref={scrollRef}
        onScroll={onScroll}
        tabIndex={0}
        role="listbox"
        aria-label="Course map"
        aria-activedescendant={scan === null ? undefined : `course-day-${scan}`}
        onKeyDown={onKeyDown}
        onFocus={onFocus}
        onBlur={onBlur}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <svg
          className="course"
          viewBox={`0 0 ${width} ${RULE_H}`}
          width={width}
          height={RULE_H}
          role="presentation"
          onMouseLeave={() => setTip(null)}
        >
          <CourseRule
            pad={PAD}
            days={challenges.length}
            frontier={frontier}
            solved={solved}
            spans={spans}
            atTopic={atTopic?.topic}
            frontierMark={currentIndex === -1}
          >
            {challenges.map((_, i) => cell(i))}
            {currentIndex !== -1 && (
              <g className="now">
                {/* the datum caret: this is where the work is */}
                <path d={`M ${caretX - 4} 0 H ${caretX + 4} L ${caretX} 5 Z`} />
                <line x1={caretX} y1={6} x2={caretX} y2={CELL_TOP + CELL_H} />
              </g>
            )}
            {scan !== null && (
              <rect
                className="scan"
                x={dayX(PAD, scan) - 1.5}
                y={CELL_TOP - 1.5}
                width={PPD + 3}
                height={CELL_H + 3}
              />
            )}
          </CourseRule>
        </svg>
      </div>
      {tipChallenge && tip && (
        <p className="track-tip" style={{ left: tip.x }} aria-hidden="true">
          <b>{String(tip.index + 1).padStart(3, '0')}</b> {tipChallenge.title}
        </p>
      )}
      <p className="racer">
        <b>{solved}</b>
        <span>of {challenges.length} solved</span>
      </p>
    </section>
  )
}
