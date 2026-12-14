import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { challenges, TOPIC_LABEL } from '../challenges/index'
import type { Challenge, Topic } from '../challenges/types'
import type { Runner } from '../game/runner.client'
import type { ThemeName } from '../editor/theme'
import { loadSeenIntro, saveSeenIntro } from '../game/persistence'
import ChallengeView from '../components/ChallengeView'
import { useShortcuts, type Shortcut } from '../shortcuts'

export type PracticeProps = {
  runner: Runner
  theme: ThemeName
  /** which day is open. The course band owns this, so the shell holds it. */
  index: number
  onIndex: (next: number) => void
  solved: ReadonlySet<string>
  onSolved: (id: string) => void
}

export default function Practice({
  runner,
  theme,
  index,
  onIndex,
  solved,
  onSolved,
}: PracticeProps) {
  const [filter, setFilter] = useState<Topic | 'all'>('all')

  // The picker lives in the masthead, not in a bar of its own — portalled,
  // because the header belongs to the app shell and this route only visits.
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  useEffect(() => {
    setSlot(document.getElementById('masthead-slot'))
  }, [])

  const challenge: Challenge | undefined = challenges[index]

  // Coaching shows on the very first challenge of a brand new player, once.
  const [coaching, setCoaching] = useState(() => !loadSeenIntro())
  const stopCoaching = useCallback(() => {
    setCoaching(false)
    saveSeenIntro()
  }, [])

  const nextRef = useRef<HTMLButtonElement>(null)
  const [justSolved, setJustSolved] = useState(false)

  const handleSolved = useCallback(
    (id: string) => {
      onSolved(id)
      setJustSolved(true)
    },
    [onSolved],
  )

  // A solve hands the keyboard the next thing to do. Without this the player
  // has to leave the editor and hunt for the button with Tab.
  useEffect(() => {
    if (!justSolved) return
    nextRef.current?.focus()
    setJustSolved(false)
  }, [justSolved])

  const goNext = useCallback(
    () => onIndex(Math.min(challenges.length - 1, index + 1)),
    [index, onIndex],
  )
  const goBack = useCallback(() => onIndex(Math.max(0, index - 1)), [index, onIndex])

  useShortcuts(
    useMemo<Shortcut[]>(
      () => [
        { combo: 'mod+ArrowRight', label: 'next challenge', run: goNext },
        { combo: 'mod+ArrowLeft', label: 'previous challenge', run: goBack },
      ],
      [goBack, goNext],
    ),
  )

  // Keep the picker and the open challenge in step when the filter narrows.
  useEffect(() => {
    if (!challenge) return
    if (filter !== 'all' && challenge.topic !== filter) {
      const first = challenges.findIndex((c) => c.topic === filter)
      if (first !== -1) onIndex(first)
    }
  }, [challenge, filter, onIndex])

  if (!challenge) return null

  const position = index + 1
  const isSolved = solved.has(challenge.id)

  const picker = (
    <nav className="picker" aria-label="Challenge picker">
      <select
        aria-label="Topic"
        value={filter}
        onChange={(e) => setFilter(e.target.value as Topic | 'all')}
      >
        <option value="all">every topic</option>
        {(Object.keys(TOPIC_LABEL) as Topic[]).map((topic) => (
          <option key={topic} value={topic}>
            {TOPIC_LABEL[topic]}
          </option>
        ))}
      </select>
      <span className="count">
        {position} of {challenges.length}
        {isSolved && <i className="solved-badge" aria-label="solved" />}
      </span>
      <button type="button" onClick={goBack} disabled={index === 0}>
        back
      </button>
      <button
        ref={nextRef}
        className={isSolved ? 'go' : undefined}
        type="button"
        onClick={goNext}
        disabled={index === challenges.length - 1}
      >
        {isSolved ? 'next challenge' : 'skip'}
      </button>
    </nav>
  )

  return (
    <>
      {slot && createPortal(picker, slot)}

      <ChallengeView
        key={challenge.id}
        challenge={challenge}
        runner={runner}
        theme={theme}
        coaching={coaching && index === 0}
        onCoachingDone={stopCoaching}
        onSolved={handleSolved}
        onNext={index < challenges.length - 1 ? goNext : undefined}
      />
    </>
  )
}
