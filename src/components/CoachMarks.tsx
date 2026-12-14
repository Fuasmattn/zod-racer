/**
 * Red-pencil margin notes on the first challenge, dismissed for good on the
 * first Run.
 *
 * In-flow block elements, never absolutely-positioned floaters. A floater has
 * to guess where the thing it points at ended up, and at the wrong viewport
 * size it lands on top of the content it is explaining. This version simply
 * takes up room, which is the one layout behaviour that cannot go wrong.
 */
export function SpecCoachMark() {
  return <p className="coach">This is the spec. Your schema has to agree with every line of it.</p>
}

export function EditorCoachMark() {
  return <p className="coach">Write it here. ⌘↵ runs it.</p>
}

export function LedgerCoachMark() {
  return <p className="coach">One mark per hidden test case.</p>
}
