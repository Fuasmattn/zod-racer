import { useMemo } from 'react'
import { diffWords } from 'diff'

export type TypeDiffPanelProps = {
  /** the challenge's declared target type, if it has one */
  target: string | undefined
  /** what the player's schema actually infers to, if it could be read */
  inferred: string | null
}

/** `type User = { ... }` -> `{ ... }`, so the two sides compare like for like. */
function body(declaration: string): string {
  const eq = declaration.indexOf('=')
  return (eq === -1 ? declaration : declaration.slice(eq + 1)).trim()
}

/**
 * Guidance, never grading. It shows the shape the player's schema produces
 * beside the shape the challenge describes, so somebody whose behaviour is
 * right but whose shape is subtly off has something to go on. Nothing here
 * decides whether a challenge is solved — the fixtures do that — and when
 * there is nothing confident to say, the panel is absent rather than vague.
 */
export default function TypeDiffPanel({ target, inferred }: TypeDiffPanelProps) {
  const parts = useMemo(() => {
    if (!target || !inferred) return null
    return diffWords(body(target), inferred)
  }, [target, inferred])

  if (!parts) return null
  const same = parts.every((part) => !part.added && !part.removed)

  return (
    <section className="typediff" aria-label="Inferred type">
      <div className="typediff-row">
        <span className="typediff-key">target</span>
        <code>{body(target!)}</code>
      </div>
      <div className="typediff-row">
        <span className="typediff-key">yours</span>
        <code>
          {/* Real <ins>/<del>, not styled spans: a screen reader hears
              "stringnumber" from spans, but these elements carry insertion
              and deletion semantics it can voice. A removed run is text the
              target has and the player's does not — struck through rather
              than silently dropped. */}
          {parts.map((part, i) =>
            part.added ? (
              <ins key={i} className="ins">
                {part.value}
              </ins>
            ) : part.removed ? (
              <del key={i} className="del">
                {part.value}
              </del>
            ) : (
              <span key={i}>{part.value}</span>
            ),
          )}
        </code>
      </div>
      {same && <p className="typediff-note">Shapes match.</p>}
    </section>
  )
}
