import { useEffect, useRef, useState } from 'react'
import { msUntilNextDaily } from '../game/daily'
import { clock, formatShare, type ShareInput } from '../game/share'

export type ShareCardProps = {
  result: ShareInput
  streak: number
  onReplay: () => void
  /** reopens the challenge on the recorded solve; absent for old records without one */
  onReview?: () => void
  onPractice: () => void
}

/** `7:42` — hours:minutes left, never 0:00 while any time remains. */
function countdown(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000))
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
}

/**
 * The solved screen. The sheet has already flipped to its negative by the time
 * this renders — that inversion is the celebration, so nothing here needs to
 * shout.
 */
export default function ShareCard({
  result,
  streak,
  onReplay,
  onReview,
  onPractice,
}: ShareCardProps) {
  // The flip lives on <html> rather than in this subtree because it repaints
  // the whole sheet, masthead included.
  useEffect(() => {
    document.documentElement.dataset['flip'] = 'on'
    return () => {
      delete document.documentElement.dataset['flip']
    }
  }, [])

  // The daily has no next challenge, so the keyboard lands here instead: the
  // thing a player wants after a solve is to copy the result.
  const copyButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    copyButton.current?.focus()
  }, [])

  const [copied, setCopied] = useState(false)
  const payload = formatShare(result)
  const marks = result.attemptHistory.at(-1) ?? []

  // The day flips at UTC midnight, which nobody should have to guess — the
  // Wordle-pattern hook, counted down to the minute.
  const [untilNext, setUntilNext] = useState(() => msUntilNextDaily(new Date()))
  useEffect(() => {
    const id = window.setInterval(() => setUntilNext(msUntilNextDaily(new Date())), 1000)
    return () => window.clearInterval(id)
  }, [])

  async function copy() {
    try {
      await navigator.clipboard.writeText(payload)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <section className="verdict">
      <h2>Cleared</h2>
      <p className="sub">
        Zod Racer #{result.number}. {result.attempts === 1 ? 'One try' : `${result.attempts} tries`},{' '}
        {clock(result.timeMs)}.
      </p>

      {/* The winning attempt, so every mark is a pass — this row is the shape
          of the fixture set, not a verdict that needs two states. */}
      <div className="marks" aria-label="Final attempt">
        {marks.map((_, i) => (
          <i key={i} />
        ))}
      </div>

      {streak > 0 && (
        <p className="streak">
          ⚡ {streak} day{streak === 1 ? '' : 's'}
        </p>
      )}

      <p className="next-race">next race in {countdown(untilNext)}</p>

      <div className="acts">
        <button ref={copyButton} className="primary" type="button" onClick={() => void copy()}>
          {copied ? 'copied' : 'copy result'}
        </button>
        {onReview && (
          <button className="ghost" type="button" onClick={onReview}>
            view my solution
          </button>
        )}
        <button className="ghost" type="button" onClick={onPractice}>
          back to practice
        </button>
        <button className="ghost" type="button" onClick={onReplay}>
          replay just for fun
        </button>
      </div>
    </section>
  )
}
