import { useEffect, useMemo, useRef, useState } from 'react'
import Racer, { type RacerEvent, type RacerHandle } from '../racer/Racer'
import { DURATION, MAX_TIER, type MotionState } from '../racer/motion'
import { useShortcuts, type Shortcut } from '../shortcuts'
import type { ThemeName } from '../editor/theme'

/**
 * A bench for the ZR-1: every trigger and the numbers behind them. Reachable
 * at /lab only; it is not linked from the sheet.
 */

const TRIGGERS: { event: RacerEvent; key: string; cause: string }[] = [
  { event: 'launch', key: 'l', cause: 'new challenge' },
  { event: 'hit', key: 'h', cause: 'run failed' },
  { event: 'boost', key: 'b', cause: 'cleared' },
  { event: 'stall', key: 's', cause: 'run timed out' },
]

type Telemetry = { speed: number; tier: number; hull: number; state: string }

function describe(m: Readonly<MotionState>): Telemetry {
  const state = m.parked
    ? 'parked'
    : m.action?.kind === 'launch'
      ? 'launching'
      : m.action?.kind === 'boost'
        ? 'boosting'
        : m.action?.kind === 'stall'
          ? 'stalled'
          : m.sinceHit < DURATION.hit
            ? 'hit'
            : m.damage > 0
              ? 'limping'
              : 'cruising'
  return { speed: Math.round(m.speed), tier: m.tier, hull: Math.round((1 - m.damage) * 100), state }
}

const HULL_MARKS = 10

export default function Lab({ theme }: { theme: ThemeName }) {
  const racer = useRef<RacerHandle>(null)
  const [telemetry, setTelemetry] = useState<Telemetry>({ speed: 0, tier: 0, hull: 100, state: 'parked' })

  // roll out from the start line on first view
  useEffect(() => {
    racer.current?.trigger('launch')
  }, [])

  useEffect(() => {
    const id = window.setInterval(() => {
      const snapshot = racer.current?.snapshot()
      if (snapshot) setTelemetry(describe(snapshot))
    }, 100)
    return () => window.clearInterval(id)
  }, [])

  useShortcuts(
    useMemo<Shortcut[]>(
      () => [
        ...TRIGGERS.map(({ event, key }) => ({ combo: key, label: event, run: () => racer.current?.trigger(event) })),
        { combo: 'r', label: 'reset the racer', run: () => racer.current?.reset() },
      ],
      [],
    ),
  )

  const intact = Math.round((telemetry.hull / 100) * HULL_MARKS)

  return (
    <main className="lab">
      <div className="lab-stage">
        <Racer ref={racer} theme={theme} parked />
      </div>

      <aside className="title-block" aria-label="Racer controls">
        <div className="tb-row tb-designation">
          <span className="tb-mark">ZR-1</span>
          <span className="tb-name">zod racer, test bench</span>
          <button type="button" className="tb-reset" onClick={() => racer.current?.reset()}>
            reset <kbd>r</kbd>
          </button>
        </div>

        <div className="tb-row tb-triggers">
          {TRIGGERS.map(({ event, key, cause }) => (
            <button key={event} type="button" onClick={() => racer.current?.trigger(event)}>
              <span className="tb-event">
                {event} <kbd>{key}</kbd>
              </span>
              <span className="tb-cause">{cause}</span>
            </button>
          ))}
        </div>

        <dl className="tb-row tb-telemetry" aria-live="off">
          <div>
            <dt>speed</dt>
            <dd>{telemetry.speed}</dd>
          </div>
          <div>
            <dt>tier</dt>
            <dd>
              {telemetry.tier}/{MAX_TIER}
            </dd>
          </div>
          <div className="tb-hull">
            <dt>hull</dt>
            <dd>
              <span className="tb-marks" aria-label={`${telemetry.hull}%`}>
                {Array.from({ length: HULL_MARKS }, (_, i) => (
                  <i key={i} className={i < intact ? 'ok' : 'hurt'} />
                ))}
              </span>
            </dd>
          </div>
          <div>
            <dt>state</dt>
            <dd data-state={telemetry.state}>{telemetry.state}</dd>
          </div>
        </dl>
      </aside>
    </main>
  )
}
