import { Suspense, createContext, lazy, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Theme } from '../racer/blueprint'

// three.js, Rapier and the canyon only download once somebody finds the race.
const Race = lazy(() => import('./Race'))

type Zodrace = { open: () => void }

const ZodraceContext = createContext<Zodrace | null>(null)

/** `open()` starts the hidden race; null outside the provider. */
export function useZodrace(): Zodrace | null {
  return useContext(ZodraceContext)
}

/** In development, `?zodrace` opens the race on load and `?zodrace=2300` starts it at that station. */
function devWarp(): number | null {
  if (!import.meta.env.DEV || typeof location === 'undefined') return null
  const value = new URLSearchParams(location.search).get('zodrace')
  if (value === null) return null
  const station = Number(value)
  return Number.isFinite(station) && station > 0 ? station : 0
}

/**
 * Holds the race overlay above the whole sheet. The sheet stays mounted
 * underneath — inert while the race runs — so leaving puts the player back
 * exactly where they were, code and all.
 */
export function ZodraceProvider({ theme, children }: { theme: Theme; children: ReactNode }) {
  const [warp] = useState(devWarp)
  const [open, setOpen] = useState(warp !== null)
  const returnFocus = useRef<HTMLElement | null>(null)

  const start = useCallback(() => {
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    // the editor must not keep the keyboard: arrows would move its cursor and letters would type
    returnFocus.current?.blur()
    setOpen(true)
  }, [])

  const exit = useCallback(() => {
    setOpen(false)
    // after the sheet is interactive again
    requestAnimationFrame(() => returnFocus.current?.focus())
  }, [])

  useEffect(() => {
    const sheet = document.querySelector('.app')
    if (!sheet) return
    if (open) sheet.setAttribute('inert', '')
    else sheet.removeAttribute('inert')
    return () => sheet.removeAttribute('inert')
  }, [open])

  const value = useMemo(() => ({ open: start }), [start])

  return (
    <ZodraceContext.Provider value={value}>
      {children}
      {open &&
        createPortal(
          <Suspense fallback={<div className="zodrace zodrace-loading">Loading the canyon…</div>}>
            <Race theme={theme} onExit={exit} warp={warp && warp > 0 ? warp : undefined} />
          </Suspense>,
          document.body,
        )}
    </ZodraceContext.Provider>
  )
}
