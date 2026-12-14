import type { Topic } from '../challenges/types'

/**
 * The strip's ground markings, by topic: a few of the leg's own Zod calls,
 * stencilled beside the course like survey marks. Scenery, not teaching —
 * they are the apparatus the player is currently racing on, nothing more.
 * Kept short: anything longer than ~14 characters turns from mark to text.
 */
const MOTIFS: Record<Topic, readonly string[]> = {
  'first-steps': ['z.string()', 'z.number()', 'z.boolean()'],
  strings: ['z.string()', '.min(1)', '.email()', '.regex()'],
  numbers: ['z.number()', '.int()', '.gte(0)', '.lt(100)'],
  optionality: ['.optional()', '.nullable()', '.default()'],
  objects: ['z.object()', '.extend()', '.pick()', '.strict()'],
  collections: ['z.array()', 'z.tuple()', 'z.record()', 'z.set()'],
  unions: ['z.union()', 'z.literal()', 'z.enum()'],
  refinement: ['.refine()', '.check()', 'z.custom()'],
  transformation: ['.transform()', '.pipe()', 'z.coerce'],
  advanced: ['z.lazy()', '.brand()', '.readonly()'],
}

export const motifsFor = (topic: Topic): readonly string[] => MOTIFS[topic]
