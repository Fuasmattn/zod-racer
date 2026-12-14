import type { Theme } from '../racer/blueprint'
import { RaceWorld, loadPhysics } from './physics'
import { isBoosting, thrust, type RaceInput } from './rules'
import { RaceScene } from './scene'
import { RaceSession, type GameEvent } from './session'

export type RaceGameOptions = {
  theme: Theme
  tokenSource?: Element
  /** splits of the best run so far, for live deltas */
  best: readonly number[] | null
  /** dev only: start the ship at this station */
  warp?: number
}

type FrameListener = (session: RaceSession, input: RaceInput) => void
type EventListener = (events: readonly GameEvent[], session: RaceSession) => void

/** The keys, as the player holds them. */
const KEYS = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  boost: ['ArrowUp', 'KeyW', 'Space', 'ShiftLeft', 'ShiftRight'],
  brake: ['ArrowDown', 'KeyS'],
} as const

/**
 * One running race in a canvas: the loop that reads the keys, steps the
 * session and draws the frame. The React overlay talks to it through key
 * presses and two listeners, and never touches three.js or Rapier.
 */
export class RaceGame {
  private readonly held = new Set<string>()
  private readonly frameListeners = new Set<FrameListener>()
  private readonly eventListeners = new Set<EventListener>()
  private raf = 0
  private last = 0
  private disposed = false

  private constructor(
    readonly session: RaceSession,
    private readonly scene: RaceScene,
  ) {}

  static async create(canvas: HTMLCanvasElement, options: RaceGameOptions): Promise<RaceGame> {
    await loadPhysics()
    const session = new RaceSession(new RaceWorld(), options.best)
    if (options.warp !== undefined) session.warp(options.warp)
    const scene = new RaceScene(canvas, { theme: options.theme, tokenSource: options.tokenSource })
    return new RaceGame(session, scene)
  }

  start(): void {
    this.last = performance.now()
    const loop = (now: number) => {
      if (this.disposed) return
      const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000))
      this.last = now
      this.tick(dt)
      this.raf = requestAnimationFrame(loop)
    }
    this.raf = requestAnimationFrame(loop)
  }

  input(): RaceInput {
    const any = (codes: readonly string[]) => codes.some((c) => this.held.has(c))
    return {
      steer: (any(KEYS.right) ? 1 : 0) - (any(KEYS.left) ? 1 : 0),
      boost: any(KEYS.boost),
      brake: any(KEYS.brake),
    }
  }

  /** True when the key is one the race uses, so the caller can keep it from the page. */
  key(code: string, down: boolean): boolean {
    const used = Object.values(KEYS).some((codes) => (codes as readonly string[]).includes(code))
    if (!used) return false
    if (down) this.held.add(code)
    else this.held.delete(code)
    return true
  }

  /** Let go of everything, e.g. when the window loses focus mid-turn. */
  releaseAll(): void {
    this.held.clear()
  }

  restart(): void {
    this.session.restart()
    this.scene.snapCamera()
  }

  setTheme(theme: Theme): void {
    this.scene.setTheme(theme)
  }

  resize(width: number, height: number): void {
    this.scene.resize(width, height)
  }

  onFrame(listener: FrameListener): () => void {
    this.frameListeners.add(listener)
    return () => this.frameListeners.delete(listener)
  }

  onEvents(listener: EventListener): () => void {
    this.eventListeners.add(listener)
    return () => this.eventListeners.delete(listener)
  }

  private tick(dt: number): void {
    const session = this.session
    const input = this.input()
    session.advance(dt, input)
    const events = session.drain()

    const race = session.race
    const wrecked = session.wreckedFor !== null
    const power = wrecked
      ? 0
      : race.phase === 'countdown'
        ? 0.3 + (input.boost ? 0.25 : 0)
        : race.phase === 'finished'
          ? 0.35
          : thrust(race, input)
    const boosting = !wrecked && isBoosting(race, input)
    const braking = race.phase === 'finished' || (input.brake && race.phase === 'racing')

    this.scene.frame(session, dt, { power, boosting, braking }, events)

    if (events.length > 0) for (const l of this.eventListeners) l(events, session)
    for (const l of this.frameListeners) l(session, input)
  }

  dispose(): void {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.scene.dispose()
    this.session.world.dispose()
  }
}
