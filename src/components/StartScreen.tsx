import { useMemo } from 'react'
import { challenges } from '../challenges/index'

export type StartScreenProps = {
  /** every challenge cleared so far; the readout reads it */
  solvedIds: ReadonlySet<string>
  /** Somebody who has played: they get one way on, not the first-visit pair. */
  returning: boolean
  onStart: () => void
  onSkip: () => void
}

/**
 * The title page, drawn as a sheet: what the thing asks of you, what it is,
 * and the way in. The name is not repeated here — it is in the masthead, two
 * rows up. Nothing more — the course and the ZR-1 sit under it, drawn by the
 * shell rather than by this screen, which is what lets them stay put while
 * this fades out and a challenge fades in.
 *
 * So this is a reading column and a pair of buttons. Nothing here is boxed;
 * the sheet is the surface.
 */
export default function StartScreen({
  solvedIds,
  returning,
  onStart,
  onSkip,
}: StartScreenProps) {
  // The frontier, not the count: days can be solved out of order from the
  // band, so "how many" and "which one is next" are different questions. The
  // count lives on the band; this says what is actually next.
  const nextIndex = useMemo(
    () => challenges.findIndex((c) => !solvedIds.has(c.id)),
    [solvedIds],
  )
  const next = nextIndex === -1 ? undefined : challenges[nextIndex]

  return (
    <main className="start">
      <div className="start-head">
        {/* broken by hand, not by the column: the line ends on the verb, so
            the second line is the whole of what you do here */}
        <h1>
          <span>Practice Zod</span> <span>by writing it.</span>
        </h1>
        <p className="lede">
          A hundred schemas in course order, from <code>z.string()</code> to recursive JSON.
          Hidden test cases grade each one, so what counts is whether it behaves.
        </p>
      </div>

      <div className="start-foot">
        <button className="go" type="button" onClick={onStart}>
          {returning ? 'continue' : 'start'}
        </button>
        {!returning && (
          <button className="skip" type="button" onClick={onSkip}>
            I&rsquo;ve played before
          </button>
        )}
        {next && (
          <p className="start-readout">
            day {nextIndex + 1} &mdash; {next.title}
          </p>
        )}
      </div>
    </main>
  )
}
