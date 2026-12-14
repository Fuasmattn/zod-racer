/**
 * The canyon, as data. No three.js, no physics: the physics world, the
 * renderer, the minimap and the tests all read the same description.
 *
 * The course runs along -Z. Position along it is the *station* `s`, in metres
 * from the start line, and `z = -s` exactly — the canyon bends left and right
 * as a function of station but never doubles back, so "how far along" is a
 * single subtraction and needs no spline projection.
 */

export const START_STATION = 40
export const FINISH_STATION = 5900
/** where the canyon ends in a wall, after the coast-down */
export const END_STATION = 6250
export const CHECKPOINTS: readonly number[] = [1500, 3000, 4500]

/** station, centreline x, canyon width */
type Control = readonly [s: number, x: number, width: number]

// Read top to bottom as a drive: a wide start straight, two sweepers, the
// slot, the arch gauntlet, a wide rock field, fast esses, the finish.
const CONTROLS: readonly Control[] = [
  [-200, 0, 30],
  [0, 0, 30],
  [300, 0, 28],
  [600, 18, 26],
  [900, -10, 24],
  [1150, -18, 18],
  // the slot
  [1300, -14, 12],
  [1500, -2, 11],
  [1700, 10, 11],
  [1850, 14, 14],
  [2050, 8, 24],
  // the arch gauntlet
  [2300, -6, 22],
  [2600, -18, 22],
  [2900, -6, 22],
  [3150, 12, 24],
  // the rock field
  [3450, 26, 34],
  [3800, 18, 38],
  [4100, -4, 38],
  [4400, -16, 30],
  // fast esses to the line
  [4700, -2, 22],
  [4950, 16, 20],
  [5200, 4, 22],
  [5450, -12, 22],
  [5700, -2, 26],
  [5900, 0, 28],
  [6300, 0, 28],
]

/** Catmull-Rom through the four controls around station `s`, for one field. */
function sample(s: number, field: 1 | 2): number {
  let i = 1
  while (i < CONTROLS.length - 2 && CONTROLS[i + 1]![0] < s) i++
  const p0 = CONTROLS[i - 1]!
  const p1 = CONTROLS[i]!
  const p2 = CONTROLS[i + 1]!
  const p3 = CONTROLS[Math.min(i + 2, CONTROLS.length - 1)]!
  const t = Math.min(1, Math.max(0, (s - p1[0]) / (p2[0] - p1[0])))
  const a = p0[field]
  const b = p1[field]
  const c = p2[field]
  const d = p3[field]
  const t2 = t * t
  const t3 = t2 * t
  return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
}

export function centreX(s: number): number {
  return sample(s, 1)
}

export function widthAt(s: number): number {
  return Math.max(8, sample(s, 2))
}

/** Unit tangent of the centreline in the XZ plane, pointing down the course (-Z). */
export function tangentAt(s: number): { x: number; z: number } {
  const h = 1
  const dx = centreX(s + h) - centreX(s - h)
  const dz = -2 * h
  const len = Math.hypot(dx, dz)
  return { x: dx / len, z: dz / len }
}

/** Heading in radians about +Y, 0 = straight down -Z, matching three.js rotation.y. */
export function headingAt(s: number): number {
  const t = tangentAt(s)
  return Math.atan2(-t.x, -t.z)
}

export function stationOf(z: number): number {
  return -z
}

/** Signed distance from the centreline, + to the right when facing down the course. */
export function lateralOf(x: number, z: number): number {
  return x - centreX(stationOf(z))
}

// ───────── things on the course ─────────

export type Rock = { kind: 'rock'; s: number; x: number; radius: number; height: number; seed: number }
export type Arch = {
  kind: 'arch'
  s: number
  /** x of the opening's centre */
  x: number
  /** clear width of the opening */
  gap: number
  /** height of the underside of the span */
  clearance: number
  seed: number
}
export type Pad = { kind: 'pad'; s: number; x: number }
export type Item = Rock | Arch | Pad

/** Small deterministic PRNG: the course must be identical on every run. */
function mulberry(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const FIELD_START = 3480
export const FIELD_END = 4380

/** the two clean lines through the rock field, as lateral offsets */
function fieldLineA(s: number): number {
  return Math.sin(((s - FIELD_START) / (FIELD_END - FIELD_START)) * Math.PI * 2) * widthAt(s) * 0.28
}
function fieldLineB(s: number): number {
  return -Math.sin(((s - FIELD_START) / (FIELD_END - FIELD_START)) * Math.PI * 2 + 0.9) * widthAt(s) * 0.3
}

function buildItems(): Item[] {
  const items: Item[] = []
  const rand = mulberry(1999)

  // the arch gauntlet: openings that slalom from side to side
  for (let k = 0; k < 8; k++) {
    const s = 2320 + k * 78
    const w = widthAt(s)
    const side = k % 2 === 0 ? -1 : 1
    const gap = 12 - Math.min(k, 5) * 0.5
    const x = centreX(s) + side * (w / 2 - gap / 2 - 3) * 0.55
    items.push({ kind: 'arch', s, x, gap, clearance: 5.5 + (k % 3) * 0.8, seed: k + 1 })
  }

  // the rock field: two clean lines weave through it, everything else is fair game
  for (let s = FIELD_START; s < FIELD_END; s += 17) {
    const w = widthAt(s)
    const lineA = fieldLineA(s)
    const lineB = fieldLineB(s)
    const count = 3 + Math.floor(rand() * 4)
    for (let n = 0; n < count; n++) {
      const radius = 1.4 + rand() * 2.6
      const lateral = (rand() - 0.5) * (w - 2 * radius - 4)
      const clearOfLines = Math.abs(lateral - lineA) > radius + 4.5 && Math.abs(lateral - lineB) > radius + 4.5
      if (!clearOfLines) continue
      items.push({
        kind: 'rock',
        s: s + (rand() - 0.5) * 14,
        x: centreX(s) + lateral,
        radius,
        height: radius * (0.8 + rand() * 1.4),
        seed: Math.floor(rand() * 1e6),
      })
    }
  }

  // a few loners elsewhere, so the rest of the canyon is not a free ride
  for (const [s, side] of [
    [700, 0.25],
    [980, -0.3],
    [2120, 0.2],
    [3250, -0.25],
    [4800, 0.3],
    [5080, -0.28],
    [5350, 0.22],
  ] as const) {
    items.push({
      kind: 'rock',
      s,
      x: centreX(s) + side * widthAt(s),
      radius: 2.2,
      height: 3.4,
      seed: Math.floor(s),
    })
  }

  // boost pads, laid where a brave line is rewarded
  for (const [s, side] of [
    [420, 0],
    [1080, 0.2],
    [1960, -0.15],
    [3080, 0.1],
    [3420, -0.2],
    [4560, 0.15],
    [5000, -0.2],
    [5560, 0],
  ] as const) {
    items.push({ kind: 'pad', s, x: centreX(s) + side * widthAt(s) })
  }

  return items.sort((a, b) => a.s - b.s)
}

export const ITEMS: readonly Item[] = buildItems()

/** Wall height along the canyon, for drawing. Colliders are simply tall. */
export function wallHeight(s: number, side: -1 | 1): number {
  const base = 13 + 5 * Math.sin(s * 0.0031 + side * 1.7) + 3 * Math.sin(s * 0.011 + side)
  // the slot is a deep cut
  const slot = s > 1250 && s < 1850 ? 10 : 0
  return base + slot
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/**
 * A line down the canyon that is known to be clear, as a lateral offset from
 * the centreline: it threads every arch opening, follows one of the clean
 * lines through the rock field and leans away from the loners. Not the fast
 * line — the safe one. The autopilot flies it, and respawns land on it.
 */
export function racingLine(s: number): number {
  const field = smooth(FIELD_START - 80, FIELD_START, s) * (1 - smooth(FIELD_END, FIELD_END + 80, s))
  let lateral = field > 0 ? field * fieldLineA(s) : 0
  for (const item of ITEMS) {
    const d = s - item.s
    if (d < -150 || d > 150) continue
    if (item.kind === 'arch') {
      lateral += (item.x - centreX(item.s)) * Math.exp(-((d / 30) ** 2))
    } else if (item.kind === 'rock' && (item.s < FIELD_START - 40 || item.s > FIELD_END + 40)) {
      const side = Math.sign(item.x - centreX(item.s))
      lateral -= side * 5 * Math.exp(-((d / 40) ** 2))
    }
  }
  return lateral
}
