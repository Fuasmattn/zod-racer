/**
 * The menu's mark, drawn like the rest of the sheet's apparatus: the written
 * rows of a title block — three ruled lines of entry text — against a
 * dash-dot margin rule in pass-blue. A hamburger in drafting dress: the
 * shape everyone reads as "menu", built from this drawing's own lines.
 */
export default function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <g className="guides" fill="none" strokeWidth="0.7">
        <path d="M5.5 2V22" strokeDasharray="3 1.6 0.9 1.6" />
      </g>
      <g fill="none" stroke="currentColor" strokeWidth="1.2">
        <path d="M8.5 7H19.5" />
        <path d="M8.5 12H16.5" />
        <path d="M8.5 17H19.5" />
      </g>
    </svg>
  )
}
