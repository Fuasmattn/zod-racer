/**
 * The title screen's own backdrop: a low-poly relief seen in perspective —
 * faceted ridges on the horizon, an empty plain running out to the bottom of
 * the screen. Each facet is a flat fill behind its own ink edge, the same
 * construction as the ship's hull; edges fade toward the paper tone as they
 * recede, and the plain carries no grid at all — only facets with actual
 * relief earn a line. Lives on its own 2D canvas: no camera object and no
 * WebGL, just one perspective divide. The earlier stepped 2D canyon
 * (spike/mountains.html, variant B) read as a chart; this replaced it
 * against wireframe-terrain reference imagery.
 *
 * The view travels. The lattice is fixed in the world — a vertex keeps its
 * height forever — and the camera pans across it with the racer's implied
 * motion, so whole massifs slide rigidly right to left, far crests slower
 * than near ones, and all of it far below the road's streaming speed in the
 * ship's scene. Hash noise over an unbounded domain makes the journey
 * endless without a visible repeat. The terrain repaints into a persistent
 * offscreen canvas only while it is both shown and moving; reduced motion
 * parks the camera and falls back to the single cached frame.
 */

const GRID_ROWS = 30
const Z_NEAR = 1.2
const Z_FAR = 11
const CAM_HEIGHT = 1
/** Fixed focal length: a mountain is the same size in every window, and a
    wider screen simply sees more of the range — tying this to the window's
    height stretched the rock on small screens. The plain no longer lands
    exactly at the screen's bottom edge, which costs nothing: it is blank
    paper behind the dissolve either way. */
const FOCAL = 300
/** world height below which a facet counts as plain and draws no edge */
const RELIEF_EPS = 0.02
/** world units/s of camera travel; the nearest relief row passes at ~7 px/s */
const SCROLL_SPEED = 0.1
/** World spacing between lattice columns — fixed, never derived from the
    window. A vertex lives at k·DX for a global integer k, so resizing
    changes how many columns fit, not where any of them stand: the mesh is
    cropped by a narrow window, never compacted by it. */
const DX = 0.87
/** how much of full ink the terrain ever reaches, even fully shown */
const TERRAIN_ALPHA = 0.8

function seeded(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Deterministic [0,1) value at an integer lattice point; same args, same hill. */
function latticeHash(ix: number, iz: number, seed: number): number {
  let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1442695041)) >>> 0
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t)
}

function valueNoise(x: number, z: number, seed: number): number {
  const ix = Math.floor(x)
  const iz = Math.floor(z)
  const fx = smooth(x - ix)
  const fz = smooth(z - iz)
  const a = latticeHash(ix, iz, seed)
  const b = latticeHash(ix + 1, iz, seed)
  const c = latticeHash(ix, iz + 1, seed)
  const d = latticeHash(ix + 1, iz + 1, seed)
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz
}

/** Ridged octaves: folding the noise at its midline turns rolling hills into
    crests with sharp tops, which is what separates rock from static. */
function ridged(x: number, z: number, seed: number): number {
  let sum = 0
  let amp = 1
  let freq = 1
  let norm = 0
  for (let o = 0; o < 3; o++) {
    const n = valueNoise(x * freq, z * freq, seed + o * 101)
    const r = 1 - Math.abs(2 * n - 1)
    sum += r * r * amp
    norm += amp
    amp *= 0.5
    freq *= 2.1
  }
  return sum / norm
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

function smoothstep(lo: number, hi: number, v: number): number {
  return smooth(clamp01((v - lo) / (hi - lo)))
}

function hex(c: string): { r: number; g: number; b: number } {
  const v = c.replace('#', '')
  return { r: parseInt(v.slice(0, 2), 16), g: parseInt(v.slice(2, 4), 16), b: parseInt(v.slice(4, 6), 16) }
}

function lerpColor(a: string, b: string, t: number): string {
  const ca = hex(a)
  const cb = hex(b)
  const r = Math.round(ca.r + (cb.r - ca.r) * t)
  const g = Math.round(ca.g + (cb.g - ca.g) * t)
  const bl = Math.round(ca.b + (cb.b - ca.b) * t)
  return `rgb(${r}, ${g}, ${bl})`
}

function withAlpha(c: string, alpha: number): string {
  const { r, g, b } = hex(c)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

/** Everything about the view that only changes with the window or theme —
    recomputed on resize, never per frame. */
type Geometry = {
  w: number
  h: number
  dpr: number
  horizonY: number
  ink: string
  paper: string
  cx: number
  maxH: number
  /** half the world width the screen can see at the far plane */
  xMax: number
  /** lattice columns that cover the visible span, plus spares at the ends */
  cols: number
  zs: Float64Array
  heights: Float32Array
  sx: Float64Array
  sy: Float64Array
}

function buildGeometry(w: number, h: number, dpr: number, horizonY: number, ink: string, paper: string): Geometry {
  // peaks rise a fixed number of pixels above the horizon, measured at the
  // middle of the mountain band — not a fraction of the layout, which made
  // the whole mesh contract on small windows. The rock keeps its
  // proportions everywhere; a smaller window simply sees less of it.
  const zMid = Z_NEAR + (Z_FAR - Z_NEAR) * 0.7
  const maxH = CAM_HEIGHT + (140 * zMid) / FOCAL

  // world x range wide enough to cover the screen at the far plane
  const xMax = ((w / 2 + 40) * Z_FAR) / FOCAL
  const cols = Math.ceil((2 * xMax) / DX) + 3
  const zs = new Float64Array(GRID_ROWS + 1)
  for (let r = 0; r <= GRID_ROWS; r++) zs[r] = Z_FAR - ((Z_FAR - Z_NEAR) * r) / GRID_ROWS

  const n = (GRID_ROWS + 1) * cols
  return {
    w,
    h,
    dpr,
    horizonY,
    ink,
    paper,
    cx: w / 2,
    maxH,
    xMax,
    cols,
    zs,
    heights: new Float32Array(n),
    sx: new Float64Array(n),
    sy: new Float64Array(n),
  }
}

/** The base height of a world lattice vertex — a pure function of where the
    vertex stands in the world, never of where the camera is, which is what
    keeps a massif rigid as it crosses the screen. Row 0 is the far edge;
    the near third is flat so the foreground stays an empty sheet of paper. */
function baseHeight(u: number, z: number, zn: number, seed: number, maxH: number): number {
  const band = smoothstep(0.3, 0.62, zn)
  if (band === 0) return 0
  const relief = ridged(u * 0.5, z * 0.5, seed)
  // a slow envelope along the range so it has distinct massifs and gaps
  // instead of one even wall; it belongs to the rock and travels with it
  const envelope = 0.45 + 0.85 * valueNoise(u * 0.16 + 31.7, z * 0.05, seed + 977)
  return band * relief * envelope * maxH
}

type Particle = { x: number; y: number; speed: number; len: number; alpha: number }

/** Depth stands in for distance: far motes are slow, faint and short; near
    ones are quicker, bolder streaks — the same parallax trick as the rock. */
function makeParticles(seed: number, count: number): Particle[] {
  const rand = seeded(seed)
  const particles: Particle[] = []
  for (let i = 0; i < count; i++) {
    const depth = rand() ** 1.6
    particles.push({
      x: rand(),
      y: rand(),
      speed: 4 + depth * 30,
      len: 2 + depth * 7,
      alpha: 0.06 + depth * 0.22,
    })
  }
  return particles
}

export class TitleBackdropScene {
  private readonly ctx: CanvasRenderingContext2D
  private readonly particles = makeParticles(1013, 42)

  private terrain: HTMLCanvasElement | null = null
  private terrainCtx: CanvasRenderingContext2D | null = null
  private terrainKey = ''
  private geo: Geometry | null = null
  private scroll = 0
  private scrollDrawn = -1

  private reducedMotion = false
  private readonly reducedQuery: MediaQueryList | null
  private readonly onReducedChange = (e: MediaQueryListEvent) => {
    this.reducedMotion = e.matches
  }

  /** 0 off the title screen, 1 on it */
  private target = 0
  private alpha = 0
  private running = false
  private last = 0
  private rafId = 0

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('2d context unavailable')
    this.ctx = ctx
    this.reducedQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null
    this.reducedMotion = this.reducedQuery?.matches ?? false
    this.reducedQuery?.addEventListener('change', this.onReducedChange)
  }

  setShown(shown: boolean): void {
    this.target = shown ? 1 : 0
  }

  start(): void {
    if (this.running) return
    this.running = true
    this.last = performance.now()
    this.rafId = requestAnimationFrame(this.frame)
  }

  stop(): void {
    this.running = false
    cancelAnimationFrame(this.rafId)
  }

  dispose(): void {
    this.stop()
    this.reducedQuery?.removeEventListener('change', this.onReducedChange)
  }

  private readonly frame = (now: number): void => {
    const dt = this.reducedMotion ? 0 : Math.min((now - this.last) / 1000, 0.05)
    this.last = now

    // reduced motion snaps the fade instead of easing it
    const rate = this.reducedMotion ? 1 : 1 - Math.exp(-2.5 * (dt || 1 / 60))
    this.alpha += (this.target - this.alpha) * rate

    this.draw(dt)

    if (this.running) this.rafId = requestAnimationFrame(this.frame)
  }

  private draw(dt: number): void {
    const { canvas, ctx } = this
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = window.innerWidth
    const h = window.innerHeight
    const pw = Math.round(w * dpr)
    const ph = Math.round(h * dpr)
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw
      canvas.height = ph
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)

    if (this.alpha <= 0.002) return
    ctx.globalAlpha = this.alpha

    const style = getComputedStyle(document.documentElement)
    const ink = style.getPropertyValue('--ink').trim()
    const paper = style.getPropertyValue('--paper').trim()

    // anchored to where the hero's own content actually ends, so the horizon
    // sits just below it rather than at a guessed fraction of the screen —
    // but capped against the ship's own lane: the hero hangs from the top,
    // the lane from the bottom, and on a short window the two meet, which
    // put the rock's feet across the ship. The cap keeps the whole dissolve
    // (which ends 0.8 of a band-span below the horizon) above the lane.
    const floor = document.querySelector('.start-foot')
    const anchored = floor?.getBoundingClientRect().bottom ?? h * 0.62
    const lane = document.querySelector('.racer-lane')
    const laneTop = lane?.getBoundingClientRect().top ?? h - 160
    const horizonY = Math.round(Math.min(anchored, laneTop - 72))

    // the land only moves while it can be seen; nothing drifts off-title
    this.scroll += dt * SCROLL_SPEED

    const key = `${pw}:${ph}:${dpr}:${horizonY}:${ink}:${paper}`
    if (key !== this.terrainKey) {
      this.geo = buildGeometry(w, h, dpr, horizonY, ink, paper)
      if (!this.terrain) {
        this.terrain = document.createElement('canvas')
        this.terrainCtx = this.terrain.getContext('2d')
      }
      this.terrain.width = pw
      this.terrain.height = ph
      this.terrainKey = key
      this.scrollDrawn = -1
    }
    if (this.geo && this.terrainCtx && this.scroll !== this.scrollDrawn) {
      this.renderTerrain(this.terrainCtx, this.geo, this.scroll)
      this.scrollDrawn = this.scroll
    }
    if (this.terrain) {
      ctx.globalAlpha = this.alpha * TERRAIN_ALPHA
      ctx.drawImage(this.terrain, 0, 0, w, h)
      ctx.globalAlpha = this.alpha
    }

    this.stepParticles(dt, w)
    this.drawParticles(w, 0, horizonY, ink)

    ctx.globalAlpha = 1
  }

  /** The whole relief into the offscreen canvas: quads painted far row to
      near row so nearer rock occludes what stands behind it — the painter's
      algorithm is the entire hidden-line story here. `camX` is where the
      camera has got to; vertices live at fixed world columns, so panning
      slides them across the screen instead of reshaping them. */
  private renderTerrain(ctx: CanvasRenderingContext2D, geo: Geometry, camX: number): void {
    const { w, h, dpr, horizonY, ink, paper, cx, cols, xMax, heights, sx, sy } = geo
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)

    const k0 = Math.floor((camX - xMax) / DX) - 1

    for (let r = 0; r <= GRID_ROWS; r++) {
      const z = geo.zs[r]!
      const zn = (z - Z_NEAR) / (Z_FAR - Z_NEAR)
      const scale = FOCAL / z
      for (let c = 0; c < cols; c++) {
        const u = (k0 + c) * DX
        const rel = u - camX
        // the range climbs toward the right half of the screen, where the
        // ZR-1 flies — a screen-anchored gain over world-anchored rock, so
        // the tall peaks stay behind the ship however far the view has
        // travelled, and a massif only swells imperceptibly as it crosses
        const rightward = 1 + 0.5 * smoothstep(0, 0.55, rel / xMax)
        const i = r * cols + c
        heights[i] = baseHeight(u, z, zn, 29, geo.maxH) * rightward
        sx[i] = cx + rel * scale
        sy[i] = horizonY + (CAM_HEIGHT - heights[i]!) * scale
      }
    }

    ctx.lineJoin = 'round'
    for (let r = 0; r < GRID_ROWS; r++) {
      const z = geo.zs[r]!
      const zn = (z - Z_NEAR) / (Z_FAR - Z_NEAR)
      const edge = lerpColor(ink, paper, 0.42 + 0.46 * zn)
      for (let c = 0; c < cols - 1; c++) {
        const i00 = r * cols + c
        const i01 = i00 + 1
        const i10 = i00 + cols
        const i11 = i10 + 1

        const x0 = Math.min(sx[i00]!, sx[i10]!)
        const x1 = Math.max(sx[i01]!, sx[i11]!)
        if (x1 < -4 || x0 > w + 4) continue
        const yTop = Math.min(sy[i00]!, sy[i01]!, sy[i10]!, sy[i11]!)
        if (yTop > h + 4) continue

        const relief = Math.max(heights[i00]!, heights[i01]!, heights[i10]!, heights[i11]!)

        ctx.beginPath()
        ctx.moveTo(sx[i00]!, sy[i00]!)
        ctx.lineTo(sx[i01]!, sy[i01]!)
        ctx.lineTo(sx[i11]!, sy[i11]!)
        ctx.lineTo(sx[i10]!, sy[i10]!)
        ctx.closePath()

        if (relief > RELIEF_EPS) {
          // facets lean toward the ink with steepness, faintly, so massifs
          // read as volumes rather than empty wire
          const slope = Math.abs(heights[i01]! - heights[i00]!) + Math.abs(heights[i10]! - heights[i00]!)
          const shade = clamp01((slope / geo.maxH) * 1.6) * (1 - zn * 0.55)
          ctx.fillStyle = lerpColor(ink, paper, 0.975 - 0.12 * shade)
          ctx.fill()
          ctx.strokeStyle = edge
          ctx.lineWidth = 1
          ctx.stroke()
        } else {
          // the plain: paper filled behind a paper-coloured hairline, which
          // occludes the rock behind it and seals the seams between quads
          // without ever drawing a visible grid
          ctx.fillStyle = paper
          ctx.fill()
          ctx.strokeStyle = paper
          ctx.lineWidth = 1
          ctx.stroke()
        }
      }
    }

    // the relief dissolves into the blank plain instead of standing on a
    // drawn base line: everything below the horizon fades out toward where
    // the mountain band ends, so the ground stays an empty sheet of paper
    const zBandEdge = Z_NEAR + (Z_FAR - Z_NEAR) * 0.3
    const yBandEdge = horizonY + (CAM_HEIGHT * FOCAL) / zBandEdge
    const span = yBandEdge - horizonY
    // starting above the horizon and finishing well short of the band edge
    // keeps only the crests: everything at the foot of the range is already
    // gone by the time the plain begins
    const fadeTop = horizonY - span * 0.25
    const fade = ctx.createLinearGradient(0, fadeTop, 0, horizonY + span * 0.8)
    fade.addColorStop(0, 'rgba(0, 0, 0, 0)')
    fade.addColorStop(1, 'rgba(0, 0, 0, 1)')
    ctx.globalCompositeOperation = 'destination-out'
    ctx.fillStyle = fade
    ctx.fillRect(0, fadeTop, w, h - fadeTop)

    // and the range lets go of the screen's sides the way the course band
    // lets go of its ends — a dissolve, not a cut
    const edgeW = Math.min(w * 0.2, 280)
    const left = ctx.createLinearGradient(0, 0, edgeW, 0)
    left.addColorStop(0, 'rgba(0, 0, 0, 1)')
    left.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = left
    ctx.fillRect(0, 0, edgeW, h)
    const right = ctx.createLinearGradient(w, 0, w - edgeW, 0)
    right.addColorStop(0, 'rgba(0, 0, 0, 1)')
    right.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = right
    ctx.fillRect(w - edgeW, 0, edgeW, h)
    ctx.globalCompositeOperation = 'source-over'
  }

  private stepParticles(dt: number, w: number): void {
    if (dt <= 0) return
    for (const p of this.particles) {
      p.x -= (p.speed / w) * dt
      if (p.x < -0.02) p.x = 1.02
    }
  }

  private drawParticles(w: number, skyTop: number, skyBottom: number, ink: string): void {
    const ctx = this.ctx
    for (const p of this.particles) {
      const x = p.x * w
      const y = skyTop + p.y * (skyBottom - skyTop)
      ctx.strokeStyle = withAlpha(ink, p.alpha)
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + p.len, y)
      ctx.stroke()
    }
  }
}
