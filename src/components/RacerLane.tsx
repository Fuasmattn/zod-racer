import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { ThemeName } from '../editor/theme'
import RunRacer, { type FooterEvent, type RunRacerHandle } from './RunRacer'

export type RacerApi = {
  /** fire one of the ship's events: entering, running, passing, failing */
  event: (e: FooterEvent) => void
  /** the current topic's Zod calls, drawn as passing ground marks */
  setMotifs: (motifs: readonly string[] | undefined) => void
  /** cleared: the ship boosts off and the canyon develops out after it */
  setRested: (rested: boolean) => void
}

const RacerContext = createContext<RacerApi | null>(null)

/** The ship, for whatever sheet is open. Null outside the provider. */
export const useRacer = (): RacerApi | null => useContext(RacerContext)

export type RacerLaneProps = {
  theme: ThemeName
  /**
   * Whether the lane is flying. False on the racer bench, which has a ZR-1 of
   * its own: two scenes on one page is two render loops competing for the
   * same GPU, and the bench is the one you went there to watch.
   */
  shown: boolean
  children: ReactNode
}

/**
 * The ZR-1's lane, hung from the app shell rather than from any one screen.
 *
 * It used to live inside the test ledger, which meant it was torn down and
 * rebuilt — three.js import and all — every time you left the editor. Hung
 * here it simply stays: the title screen and the editor show the same ship in
 * the same place, and walking between them moves nothing. The lane is pinned
 * above the course band, floated over the right half of whatever is above it
 * and faded out to the left, so it never sits on top of a verdict. It catches
 * no pointer; it is scenery, not interface.
 */
export default function RacerLane({ theme, shown, children }: RacerLaneProps) {
  const handle = useRef<RunRacerHandle>(null)
  const [motifs, setMotifs] = useState<readonly string[] | undefined>(undefined)
  const [rested, setRested] = useState(false)

  const api = useMemo<RacerApi>(
    () => ({
      event: (e) => handle.current?.event(e),
      setMotifs,
      setRested,
    }),
    [],
  )

  // The ship flies in when the lane does, not when a challenge opens — the
  // title screen has no challenge, and it is the first thing anyone sees.
  // Events fired before the scene has loaded are held and replayed in order.
  useEffect(() => {
    if (shown) api.event('enter')
  }, [api, shown])

  return (
    <RacerContext value={api}>
      {children}
      {shown && (
        <div className="racer-lane" aria-hidden="true">
          <RunRacer
            ref={handle}
            theme={theme}
            motifs={motifs}
            className={rested ? 'away' : undefined}
          />
        </div>
      )}
    </RacerContext>
  )
}
