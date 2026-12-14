import type { ThemeName } from '../editor/theme'

/**
 * The theme toggle's mark, drawn rather than typeset — the glyphs ☾/☀ sat at
 * text size in a 40px control and read as a stray character.
 *
 * Cyanotype is a sun process: the sheet is what the light does to it. So the
 * pair is not borrowed iconography, it is the subject — an exposed disc with
 * its dimension ticks, and the same disc unexposed, a crescent of bare paper.
 * Both are built the way the monogram is: outlined in currentColor, part-filled
 * with 45° section hatching, with the drawing apparatus — a dash-dot centre
 * axis and a registration cross — in pass-blue.
 *
 * The icon shows the theme you would switch TO, matching the button's label.
 */
export default function ThemeIcon({ to }: { to: ThemeName }) {
  return to === 'dark' ? <Unexposed /> : <Exposed />
}

// 45° hatching, generously wide; the clip path decides what survives
const HATCH = Array.from({ length: 8 }, (_, i) => `M${-4 + i * 3.6} 21l13 -13`).join('')

/** Light: the disc at full exposure, ticked off like a dimensioned radius. */
function Exposed() {
  // Six ticks on the 45° grid. The horizontal pair is missing on purpose — the
  // dash-dot centre axis runs through there and serves as both.
  const rays = [1, 2, 3, 5, 6, 7]
    .map((step) => {
      const a = (step * Math.PI) / 4
      const [cos, sin] = [Math.cos(a), Math.sin(a)]
      return `M${12 + cos * 8.4} ${12 + sin * 8.4}L${12 + cos * 10.8} ${12 + sin * 10.8}`
    })
    .join('')

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="zr-sun-disc">
          <circle cx="12" cy="12" r="5.6" />
        </clipPath>
      </defs>
      <g className="guides" fill="none" strokeWidth="0.7">
        <path d="M0 12H24" strokeDasharray="3 1.6 0.9 1.6" />
      </g>
      <g clipPath="url(#zr-sun-disc)">
        <path d={HATCH} fill="none" stroke="currentColor" strokeWidth="0.6" opacity="0.5" />
      </g>
      <g fill="none" stroke="currentColor" strokeWidth="1">
        <circle cx="12" cy="12" r="5.6" />
        <path d={rays} />
      </g>
    </svg>
  )
}

/**
 * Dark: the same disc before the light reaches it — paper, not print.
 *
 * The crescent is one closed path of two arcs: the disc (r 7, centred 12,12)
 * the long way round, then the cutting circle (r 6.6, centred 16.5,8.5) back
 * across it. Their intersections are where the two ends meet. The cutting
 * circle stays on the sheet as a dashed construction line, the way a swung arc
 * survives on a real drawing.
 */
const CRESCENT = 'M18.41 14.82A7 7 0 1 1 10.85 5.1A6.6 6.6 0 0 0 18.41 14.82Z'

function Unexposed() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="zr-moon-crescent">
          <path d={CRESCENT} />
        </clipPath>
      </defs>
      <g className="guides" fill="none" strokeWidth="0.7">
        <circle cx="16.5" cy="8.5" r="6.6" strokeDasharray="2.2 2" opacity="0.55" />
      </g>
      <g clipPath="url(#zr-moon-crescent)">
        <path d={HATCH} fill="none" stroke="currentColor" strokeWidth="0.6" opacity="0.5" />
      </g>
      <path d={CRESCENT} fill="none" stroke="currentColor" strokeWidth="1" />
    </svg>
  )
}
