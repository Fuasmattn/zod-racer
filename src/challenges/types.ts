/**
 * A fixture is the hidden source of truth for a challenge. The player's schema
 * is correct if and only if it agrees with every fixture.
 *
 * `output` is only meaningful when `expect` is `'valid'`, and only when the key
 * is actually present — a fixture that omits it accepts any parsed value, which
 * is what lets `z.string().min(1)` and `z.string().nonempty()` both pass.
 *
 * `errorContains` is the same idea for rejections, and exists so Tier 3 can set
 * challenges about custom error messages. Matched case-insensitively as a
 * substring: the challenge is to write the message, not to guess its casing or
 * the rest of the sentence around it.
 */
export type Fixture = {
  input: unknown
  expect: 'valid' | 'invalid'
  output?: unknown
  errorContains?: string
  description?: string
}

export type Tier = 1 | 2 | 3

/**
 * The ten legs of the course, in teaching order. Each is a directory under
 * `content/challenges/`; the spans the track draws are derived from the bank,
 * so adding a challenge to a leg never touches code.
 */
export type Topic =
  | 'first-steps'
  | 'strings'
  | 'numbers'
  | 'optionality'
  | 'objects'
  | 'collections'
  | 'unions'
  | 'refinement'
  | 'transformation'
  | 'advanced'

/**
 * Further reading, for a player who would rather look it up than spend a hint.
 * The URL is for humans and may rot without consequence; what is actually
 * checked is `Challenge.api`.
 */
export type DocLink = {
  label: string
  url: string
}

export type Challenge = {
  /** stable across edits — the daily picker hashes it */
  id: string
  tier: Tier
  topic: Topic
  title: string
  /**
   * The spec, in parts the panel can lay out. One line of what the schema is
   * for, then the two lists that actually decide the answer. Prose hid the
   * constraints inside paragraphs; this cannot.
   */
  summary: string
  accepts: readonly string[]
  rejects: readonly string[]
  /** an aside that is neither an accept nor a reject — "no coercion" */
  note?: string
  /** TS source shown beside the spec */
  targetType?: string
  starterCode: string
  fixtures: Fixture[]
  hints: [string, string, string]
  /**
   * The Zod API this challenge teaches, as paths from `z`: `z.string().min`,
   * `z.discriminatedUnion`. Every path is resolved against the installed zod
   * by `tests/references.test.ts`, so a version bump that renames or drops one
   * fails the suite rather than quietly teaching an API that no longer exists.
   * This, not the doc URLs, is what pins a challenge to the pinned Zod.
   */
  api: readonly string[]
  docs: readonly DocLink[]
}
