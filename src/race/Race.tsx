import { useCallback, useEffect, useRef, useState } from 'react'
import type { Theme } from '../racer/blueprint'
import { loadZodraceBest, saveZodraceBest, type ZodraceBest } from '../game/persistence'
import { CHECKPOINTS, FIELD_END, FIELD_START, FINISH_STATION, centreX, widthAt } from './course'
import { RaceGame } from './game'
import { formatDelta, formatTime } from './rules'
import type { GameEvent } from './session'
import './race.css'

type Props = { theme: Theme; onExit: () => void; warp?: number }

type Result = {
  time: number
  splits: number[]
  previous: ZodraceBest | null
  isBest: boolean
  penalties: number
  respawns: number
}

// the plan strip down the right edge: the canyon from start (bottom) to finish (top)
const STRIP_W = 80
const STRIP_H = 1000
const LATERAL = 0.85
const stripY = (s: number) => STRIP_H - (Math.max(0, Math.min(FINISH_STATION, s)) / FINISH_STATION) * STRIP_H
const stripX = (x: number) => STRIP_W / 2 + x * LATERAL
const WALLS = ([-1, 1] as const).map((side) => {
  const points: string[] = []
  for (let s = 0; s <= FINISH_STATION; s += 40) points.push(`${stripX(centreX(s) + (side * widthAt(s)) / 2).toFixed(1)},${stripY(s).toFixed(1)}`)
  return points.join(' ')
})
const SECTIONS = [
  { name: 'slot', from: 1250, to: 1850 },
  { name: 'arches', from: 2280, to: 2900 },
  { name: 'rocks', from: FIELD_START, to: FIELD_END },
]

const MAX_KMH = 480
const KEY_LEGEND: [string, string][] = [
  ['← →', 'steer'],
  ['↑', 'boost'],
  ['↓', 'air brake'],
  ['R', 'restart'],
  ['Esc', 'leave'],
]

export default function Race({ theme, onExit, warp }: Props) {
  const rootRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const gameRef = useRef<RaceGame | null>(null)
  const bestRef = useRef<ZodraceBest | null>(loadZodraceBest())

  // drawn every frame, straight into the DOM
  const speedRef = useRef<HTMLElement>(null)
  const scaleRef = useRef<HTMLElement>(null)
  const heatRef = useRef<HTMLElement>(null)
  const heatBoxRef = useRef<HTMLDivElement>(null)
  const clockRef = useRef<HTMLElement>(null)
  const markerRef = useRef<HTMLElement>(null)
  const hullRefs = useRef<(SVGGElement | null)[]>([])

  // changes a few times a race, so React state
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [count, setCount] = useState<string | null>(null)
  const [checkpoint, setCheckpoint] = useState(0)
  const [delta, setDelta] = useState<number | null>(null)
  const [callout, setCallout] = useState<string | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const [racing, setRacing] = useState(false)

  const exitRef = useRef(onExit)
  exitRef.current = onExit

  const restart = useCallback(() => {
    gameRef.current?.restart()
    setResult(null)
    setCheckpoint(0)
    setDelta(null)
    setCallout(null)
    setRacing(false)
  }, [])

  // build the game once
  useEffect(() => {
    const canvas = canvasRef.current
    const root = rootRef.current
    if (!canvas || !root) return
    let game: RaceGame | null = null
    let cancelled = false
    let shownCallout: string | null = null
    let disconnect = () => {}
    const timers: number[] = []

    root.focus()
    RaceGame.create(canvas, {
      theme,
      tokenSource: document.documentElement,
      best: bestRef.current?.splits ?? null,
      warp,
    })
      .then((g) => {
        if (cancelled) return g.dispose()
        game = g
        gameRef.current = g
        const resize = () => g.resize(root.clientWidth, root.clientHeight)
        resize()
        const observer = new ResizeObserver(resize)
        observer.observe(root)
        disconnect = () => observer.disconnect()
        g.onEvents((events) => handleEvents(events))
        g.onFrame((session) => drawHud(session))
        g.start()
        setStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setStatus('failed')
      })

    const drawHud = (session: RaceGame['session']) => {
      const c = session.curr
      const race = session.race
      const kmh = Math.max(0, Math.round(c.speed * 3.6))
      setText(speedRef.current, String(kmh))
      setStyle(scaleRef.current, 'width', `${Math.min(100, (kmh / MAX_KMH) * 100).toFixed(1)}%`)
      setStyle(heatRef.current, 'width', `${(race.heat * 100).toFixed(1)}%`)
      heatBoxRef.current?.classList.toggle('is-hot', race.heat > 0.75 || race.overheated)
      setText(clockRef.current, formatTime(race.time))
      const marker = markerRef.current
      if (marker) {
        marker.style.top = `${((stripY(session.station) / STRIP_H) * 100).toFixed(2)}%`
        marker.style.left = `${((stripX(c.x) / STRIP_W) * 100).toFixed(2)}%`
      }
      hullRefs.current.forEach((g) => g?.style.setProperty('--damage', race.damage.toFixed(3)))

      const next = session.wreckedFor !== null
        ? 'Hull failed validation. Back on the line, plus 3 seconds.'
        : session.wrongWay
          ? 'Wrong way. Turn around.'
          : race.overheated
            ? 'Engines overheated. Ease off until they relight.'
            : null
      if (next !== shownCallout) {
        shownCallout = next
        setCallout(next)
      }
    }

    const handleEvents = (events: readonly GameEvent[]) => {
      for (const e of events) {
        switch (e.type) {
          case 'tick':
            setCount(String(e.n))
            setRacing(false)
            break
          case 'go':
            setCount('go')
            setRacing(true)
            timers.push(window.setTimeout(() => setCount(null), 900))
            break
          case 'checkpoint':
            setCheckpoint(e.index + 1)
            setDelta(e.delta)
            break
          case 'finish': {
            const session = gameRef.current!.session
            const previous = bestRef.current
            const isBest = !previous || e.time < previous.time
            const splits = [...session.race.splits]
            if (isBest) {
              const best = { time: e.time, splits }
              saveZodraceBest(best)
              bestRef.current = best
            }
            const res: Result = {
              time: e.time,
              splits,
              previous,
              isBest,
              penalties: session.race.penalties,
              respawns: session.race.respawns,
            }
            // let the ship sail through the gantry before the sheet comes down
            timers.push(window.setTimeout(() => setResult(res), 1300))
            break
          }
        }
      }
    }

    return () => {
      cancelled = true
      for (const t of timers) clearTimeout(t)
      disconnect()
      game?.dispose()
      gameRef.current = null
    }
    // the game is built once per mount; theme changes go through setTheme below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    gameRef.current?.setTheme(theme)
  }, [theme])

  // the race owns the keyboard while it is up
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.code === 'Escape') {
        event.preventDefault()
        exitRef.current()
        return
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (event.code === 'KeyR') {
        event.preventDefault()
        if (!event.repeat) restart()
        return
      }
      if (gameRef.current?.key(event.code, true)) event.preventDefault()
    }
    const up = (event: KeyboardEvent) => {
      if (gameRef.current?.key(event.code, false)) event.preventDefault()
    }
    const blur = () => gameRef.current?.releaseAll()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [restart])

  const best = bestRef.current

  return (
    <div className="zodrace" ref={rootRef} tabIndex={-1} data-own-keys role="application" aria-label="Zod race">
      <canvas className="pr-canvas" ref={canvasRef} />

      {status === 'loading' && <p className="pr-status">Loading the canyon…</p>}
      {status === 'failed' && (
        <p className="pr-status">
          This browser can’t draw the race: WebGL is turned off or unavailable. Press Esc to go back to the challenge.
        </p>
      )}

      <div className="pr-hud" hidden={status !== 'ready' || result !== null}>
        <div className="pr-tools">
          <button type="button" onClick={onExit}>
            leave race <kbd>Esc</kbd>
          </button>
        </div>

        <section className="pr-instruments" aria-label="Instruments">
          <div className="pr-speed">
            <b ref={speedRef}>0</b>
            <span>km/h</span>
          </div>
          <div className="pr-scale" aria-hidden>
            <i ref={scaleRef} />
          </div>
          <div className="pr-gauge" ref={heatBoxRef}>
            <span>heat</span>
            <div className="pr-heat">
              <i ref={heatRef} />
            </div>
          </div>
          <div className="pr-gauge">
            <span>hull</span>
            <svg className="pr-hull" viewBox="0 0 64 40" aria-hidden>
              <defs>
                <pattern id="pr-hatch" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <line x1="0" y1="0" x2="0" y2="3" />
                </pattern>
              </defs>
              {[
                'M4 3 L10 1 L16 3 L16 22 L10 24 L4 22 Z',
                'M48 3 L54 1 L60 3 L60 22 L54 24 L48 22 Z',
                'M26 27 L32 25 L38 27 L38 37 L32 39 L26 37 Z',
              ].map((d, i) => (
                <g key={d} ref={(el) => void (hullRefs.current[i] = el)}>
                  <path d={d} className="pr-hull-part" />
                  <path d={d} className="pr-hull-hurt" />
                </g>
              ))}
              <path d="M10 24 L29 27 M54 24 L35 27 M16 6 L48 6" className="pr-hull-line" />
            </svg>
          </div>
        </section>

        <section className="pr-title" aria-label="Race clock">
          <div className="pr-cell pr-cell-name">canyon sprint</div>
          <div className="pr-cell pr-cell-clock">
            <span>time</span>
            <b ref={clockRef}>0:00.00</b>
          </div>
          <div className="pr-cell">
            <span>checkpoint</span>
            <b>
              {checkpoint} of {CHECKPOINTS.length}
            </b>
          </div>
          <div className="pr-cell">
            <span>split</span>
            <b className={delta === null ? '' : delta < 0 ? 'is-ahead' : 'is-behind'}>
              {delta === null ? '–' : formatDelta(delta)}
            </b>
          </div>
          <div className="pr-cell pr-cell-wide">
            <span>best</span>
            <b>{best ? formatTime(best.time) : 'none yet'}</b>
          </div>
        </section>

        <aside className="pr-strip" aria-label="Course plan">
          <svg viewBox={`0 0 ${STRIP_W} ${STRIP_H}`} preserveAspectRatio="none" aria-hidden>
            {SECTIONS.map((sec) => (
              <rect key={sec.name} className="pr-strip-zone" x="0" width={STRIP_W} y={stripY(sec.to)} height={stripY(sec.from) - stripY(sec.to)} />
            ))}
            {WALLS.map((points) => (
              <polyline key={points.slice(0, 12)} points={points} />
            ))}
          </svg>
          {SECTIONS.map((sec) => (
            <span key={sec.name} className="pr-strip-name" style={{ top: `${((stripY((sec.from + sec.to) / 2) / STRIP_H) * 100).toFixed(2)}%` }}>
              {sec.name}
            </span>
          ))}
          {[...CHECKPOINTS, FINISH_STATION].map((s, i) => (
            <span
              key={s}
              className={`pr-strip-gate${i < checkpoint ? ' is-done' : ''}`}
              style={{ top: `${((stripY(s) / STRIP_H) * 100).toFixed(2)}%` }}
            >
              {i < CHECKPOINTS.length ? i + 1 : 'finish'}
            </span>
          ))}
          <i className="pr-strip-ship" ref={markerRef} />
        </aside>

        {callout && (
          <p className="pr-callout" role="status">
            {callout}
          </p>
        )}

        {count && (
          <div className={`pr-count${count === 'go' ? ' is-go' : ''}`} key={count} aria-live="assertive">
            {count}
          </div>
        )}

        {!racing && (
          <dl className="pr-keys">
            {KEY_LEGEND.map(([k, label]) => (
              <div key={label}>
                <dt>{k}</dt>
                <dd>{label}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {result && <Finish result={result} onRestart={restart} onExit={onExit} />}
    </div>
  )
}

function Finish({ result, onRestart, onExit }: { result: Result; onRestart: () => void; onExit: () => void }) {
  const againRef = useRef<HTMLButtonElement>(null)
  useEffect(() => againRef.current?.focus(), [])
  const previous = result.previous
  const rows = [
    ...CHECKPOINTS.map((_, i) => ({ label: `checkpoint ${i + 1}`, run: result.splits[i], best: previous?.splits[i] })),
    { label: 'finish', run: result.time, best: previous?.time },
  ]
  return (
    <section className="pr-finish" aria-label="Race result">
      <div className="pr-finish-sheet">
        <p className="pr-finish-head">canyon sprint</p>
        <p className="pr-finish-time">{formatTime(result.time)}</p>
        <p className="pr-finish-parse">canyon.safeParse(run) → {'{ success: true }'}</p>
        {result.isBest && <p className="pr-stamp">{previous ? 'new best' : 'first run'}</p>}
        {result.penalties > 0 && (
          <p className="pr-finish-note">
            Includes {result.penalties} s for {result.respawns === 1 ? 'one respawn' : `${result.respawns} respawns`}.
          </p>
        )}
        <table className="pr-splits">
          <thead>
            <tr>
              <th scope="col" />
              <th scope="col">this run</th>
              <th scope="col">best before</th>
              <th scope="col">difference</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const d = row.run !== undefined && row.best !== undefined ? row.run - row.best : null
              return (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  <td>{row.run !== undefined ? formatTime(row.run) : '–'}</td>
                  <td>{row.best !== undefined ? formatTime(row.best) : '–'}</td>
                  <td className={d === null ? '' : d < 0 ? 'is-ahead' : 'is-behind'}>{d === null ? '–' : formatDelta(d)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <div className="pr-finish-acts">
          <button type="button" ref={againRef} onClick={onRestart}>
            Race again <kbd>R</kbd>
          </button>
          <button type="button" onClick={onExit}>
            Back to the challenge <kbd>Esc</kbd>
          </button>
        </div>
      </div>
    </section>
  )
}

function setText(el: HTMLElement | null, text: string): void {
  if (el && el.textContent !== text) el.textContent = text
}

function setStyle(el: HTMLElement | null, prop: 'width', value: string): void {
  if (el && el.style[prop] !== value) el.style[prop] = value
}
