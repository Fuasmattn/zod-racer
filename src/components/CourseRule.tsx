import type { ReactNode } from 'react'
import { AXIS, dayX, type Span } from './courseGeometry'

export type CourseRuleProps = {
  /** slack before day one, in px */
  pad: number
  days: number
  /** the first unsolved day: where laid course becomes course ahead */
  frontier: number
  /** how many are cleared — not the same question as the frontier */
  solved: number
  spans: readonly Span[]
  /** the run the frontier falls in, called out louder than its neighbours */
  atTopic?: string
  /**
   * Whether the rule calls out the frontier itself, with a datum line and the
   * cleared count. It does while nothing is open — on the title screen the
   * frontier is the only place there is. Once a day is in play that day
   * carries the caret, and a second datum eleven pixels off it would read as
   * a slip; there, the end of the laid run says where the frontier is.
   */
  frontierMark?: boolean
  /** overlays the caller draws on top: hit areas, a caret, a scan ring */
  children?: ReactNode
}

/**
 * The course drawn as a measured rule.
 *
 * Laid course is a heavy blue rule, course ahead a hairline; ticks cut back
 * out of the laid run so the scale stays countable on both sides of where you
 * stand. The caller owns the `<svg>`, so the band can size, label and hang
 * things off the rule without this component knowing about any of it.
 */
export default function CourseRule({
  pad,
  days,
  frontier,
  solved,
  spans,
  atTopic,
  frontierMark = true,
  children,
}: CourseRuleProps) {
  const here = dayX(pad, frontier)
  const end = dayX(pad, days)

  return (
    <g className="crule">
      <line className="laid" x1={pad} y1={AXIS} x2={here} y2={AXIS} />
      <line className="ahead" x1={here} y1={AXIS} x2={end} y2={AXIS} />

      {Array.from({ length: days + 1 }, (_, i) => {
        const x = dayX(pad, i)
        const top = i % 10 === 0 ? 8 : i % 5 === 0 ? 12 : 16
        const cls = `day${i % 10 === 0 ? ' ten' : ''}${i > 0 && i <= frontier ? ' done' : ''}`
        return <line key={i} className={cls} x1={x} y1={AXIS} x2={x} y2={top} />
      })}

      {frontierMark && (
        <>
          <line className="here" x1={here} y1={2} x2={here} y2={46} />
          <text className="here-num" x={here + 6} y={10}>
            {String(solved).padStart(3, '0')}
          </text>
        </>
      )}

      {spans.map(({ topic, text, a, b }) => (
        <g key={topic}>
          <line className="span" x1={a + 3} y1={44} x2={b - 3} y2={44} />
          <line className="span" x1={a + 3} y1={41} x2={a + 3} y2={47} />
          <line className="span" x1={b - 3} y1={41} x2={b - 3} y2={47} />
          <text
            className={`topic${topic === atTopic ? ' at' : ''}`}
            x={(a + b) / 2}
            y={58}
            textAnchor="middle"
          >
            {text}
          </text>
        </g>
      ))}

      {children}
    </g>
  )
}
