import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { byId } from '../challenges/index'
import type { Runner } from '../game/runner.client'
import type { ThemeName } from '../editor/theme'
import { dailyChallengeId, dailyNumber, utcDayKey } from '../game/daily'
import { loadDaily, loadStreak, recordDailySolve } from '../game/persistence'
import ChallengeView from '../components/ChallengeView'
import ShareCard from '../components/ShareCard'

export type DailyProps = {
  runner: Runner
  theme: ThemeName
  /** the app shell's chance to retire the "not solved today" pip */
  onDailySolved?: () => void
}

export default function Daily({ runner, theme, onDailySolved }: DailyProps) {
  const navigate = useNavigate()

  // Read the clock once per mount. Re-reading it mid-session would swap the
  // challenge under someone who started just before UTC midnight.
  const now = useMemo(() => new Date(), [])
  const dayKey = utcDayKey(now)
  const number = dailyNumber(now)
  const challenge = byId(dailyChallengeId(now))

  const stored = loadDaily(dayKey)
  const [showShare, setShowShare] = useState(stored !== null)
  const [streak, setStreak] = useState(() => loadStreak())
  const [result, setResult] = useState(stored)
  // "view my solution": reopen the challenge on the recorded solve, so the
  // Cleared takeover is not a door that locks behind the player.
  const [reviewing, setReviewing] = useState(false)

  // The clock starts when the player first touches the editor, not at mount:
  // time spent reading the spec is not time spent stuck. Scoped to this subtree
  // rather than the window, so toggling the theme does not start it. It stops on
  // the solve.
  const startedAt = useRef<number | null>(null)
  const attemptHistory = useRef<boolean[][]>([])

  const startClock = useCallback(() => {
    startedAt.current ??= Date.now()
  }, [])

  // ChallengeView renders the editor as a sibling band of the course and the
  // ledger, so there is no single element to hang this on without wrapping the
  // layout in a div it does not want. Hence a window listener that filters on
  // where the event came from.
  useEffect(() => {
    const start = (event: Event) => {
      const target = event.target
      if (target instanceof Element && target.closest('.editor')) startClock()
    }
    window.addEventListener('keydown', start)
    window.addEventListener('focusin', start)
    return () => {
      window.removeEventListener('keydown', start)
      window.removeEventListener('focusin', start)
    }
  }, [startClock])

  const handleAttempt = useCallback(
    (marks: boolean[] | null) => {
      startClock()
      // Decided (UX review 2026-12-09, item 6): only graded runs count as
      // shared attempts. A Run that never compiled is a syntax slip, not a
      // wrong schema, and must not inflate the "4 tries" line in a paste.
      // (It still counts toward the hint unlock, inside ChallengeView.)
      if (marks) attemptHistory.current = [...attemptHistory.current, marks]
    },
    [startClock],
  )

  const handleSolved = useCallback(
    (_challengeId: string, source: string) => {
      const timeMs = startedAt.current === null ? 0 : Date.now() - startedAt.current
      const attempts = Math.max(attemptHistory.current.length, 1)
      recordDailySolve(dayKey, {
        attempts,
        timeMs,
        attemptHistory: attemptHistory.current,
        source,
      })
      setResult(loadDaily(dayKey))
      setStreak(loadStreak())
      setShowShare(true)
      setReviewing(false)
      onDailySolved?.()
    },
    [dayKey, onDailySolved],
  )

  if (!challenge) {
    return (
      <section className="start">
        <h1>No challenge today</h1>
        <p className="lede">The bank is empty. That is a bug, not a rest day.</p>
      </section>
    )
  }

  if (showShare && result) {
    return (
      <ShareCard
        result={{
          number,
          timeMs: result.timeMs,
          attempts: result.attempts,
          attemptHistory: result.attemptHistory,
        }}
        streak={streak}
        onReplay={() => {
          setReviewing(false)
          setShowShare(false)
        }}
        onReview={
          result.source === undefined
            ? undefined
            : () => {
                setReviewing(true)
                setShowShare(false)
              }
        }
        onPractice={() => void navigate('/practice')}
      />
    )
  }

  return (
    <ChallengeView
      key={challenge.id}
      challenge={challenge}
      runner={runner}
      theme={theme}
      coaching={false}
      onCoachingDone={() => undefined}
      onSolved={handleSolved}
      onAttempt={handleAttempt}
      railLabel={`#${number}`}
      initialSource={reviewing ? result?.source : undefined}
    />
  )
}
