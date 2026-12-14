import type { Challenge, Tier, Topic } from './types'
import { challenges } from './generated/index'

/**
 * The bank itself is generated: `scripts/build-challenges.ts` compiles one
 * markdown file per challenge from `content/challenges/` into
 * `src/challenges/generated/`. Every generated entry still has to satisfy
 * `Challenge` to compile, so a missing hint or a bad tier fails `tsc`, not a
 * player's run.
 *
 * Order is the course order — the content directory's numeric prefixes. The
 * track draws the array left to right, and the topics have to stay contiguous
 * for the dimension lines under it to mean anything (a test enforces this).
 *
 * The matching `*.solution.ts` files are generated next to the bank but are
 * deliberately NOT imported here — they would ship the answers to the browser.
 * Tests load them via import.meta.glob.
 */
export { challenges }

export const byTopic = (topic: Topic): readonly Challenge[] =>
  challenges.filter((c) => c.topic === topic)

export const byTier = (tier: Tier): readonly Challenge[] => challenges.filter((c) => c.tier === tier)

export const byId = (id: string): Challenge | undefined => challenges.find((c) => c.id === id)

/** What the UI calls each topic. Keys double as the canonical topic order check. */
export const TOPIC_LABEL: Record<Topic, string> = {
  'first-steps': 'first steps',
  strings: 'strings',
  numbers: 'numbers',
  optionality: 'optionality',
  objects: 'objects',
  collections: 'collections',
  unions: 'unions',
  refinement: 'refinement',
  transformation: 'transformation',
  advanced: 'advanced',
}

/**
 * Topics in course order, each with its span — what the track's dimension
 * lines label. Derived from the bank, so content alone decides the spans.
 */
export const TOPICS: readonly { topic: Topic; label: string; count: number }[] = (() => {
  const spans: { topic: Topic; label: string; count: number }[] = []
  for (const challenge of challenges) {
    const last = spans[spans.length - 1]
    if (last && last.topic === challenge.topic) last.count += 1
    else spans.push({ topic: challenge.topic, label: TOPIC_LABEL[challenge.topic], count: 1 })
  }
  return spans
})()
