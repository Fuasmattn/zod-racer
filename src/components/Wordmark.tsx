/**
 * The masthead mark: the name typeset as the call it is — `zod.racer()`, set
 * in the face the schemas are written in, with the member dot and the call
 * parens held back so the two words carry. Type only, no monogram: the drawn
 * ZR crowded a header that already carries nav, the route's picker and the
 * tools, and the name alone is mark enough at 15px. The drawn letterforms
 * still live on as the app's icon, built by scripts/build-icons.ts.
 */
export default function Wordmark() {
  return (
    <span className="wordmark-name">
      zod<span className="name-del">.</span>racer<span className="name-del">()</span>
    </span>
  )
}
