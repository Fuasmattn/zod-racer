import type { DocLink } from '../challenges/types'

export type DocLinksProps = {
  links: readonly DocLink[]
  label: string
}

/**
 * The challenge's further reading. Opens in a new tab rather than navigating
 * away: leaving the page would throw away a half-written schema, which is a
 * harsh price for looking something up.
 */
export default function DocLinks({ links, label }: DocLinksProps) {
  if (links.length === 0) return null
  return (
    <nav className="docs" aria-label={label}>
      <ul>
        {links.map((link) => (
          <li key={link.url}>
            <a href={link.url} target="_blank" rel="noreferrer noopener">
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
