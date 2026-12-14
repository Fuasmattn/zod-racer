/**
 * Shapes shared by the physics and the renderer, so what you see is what you
 * hit. Pure arithmetic: no three.js, no Rapier.
 */

import type { Rock } from './course'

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

// a unit icosahedron, the starting point for every rock
const PHI = (1 + Math.sqrt(5)) / 2
const ICO_RAW: [number, number, number][] = [
  [-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0],
  [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
  [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1],
]
const ICO: readonly (readonly [number, number, number])[] = ICO_RAW.map(([x, y, z]) => {
  const l = Math.hypot(x, y, z)
  return [x / l, y / l, z / l] as const
})

// midpoints of the icosahedron's edges, for a rounder hull with more facets
const EDGE_MIDS: readonly (readonly [number, number, number])[] = (() => {
  const out: [number, number, number][] = []
  for (let i = 0; i < ICO.length; i++) {
    for (let j = i + 1; j < ICO.length; j++) {
      const a = ICO[i]!
      const b = ICO[j]!
      const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
      if (d < 1.1) {
        const m: [number, number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]
        const l = Math.hypot(...m)
        out.push([m[0] / l, m[1] / l, m[2] / l])
      }
    }
  }
  return out
})()

/**
 * A rock as a cloud of points in its own frame, base at y = 0. Squat, lumpy
 * and flat-bottomed, so it sits on the canyon floor instead of balancing.
 */
export function rockPoints(rock: Pick<Rock, 'radius' | 'height' | 'seed'>): Float32Array {
  const rand = mulberry(rock.seed)
  const dirs = [...ICO, ...EDGE_MIDS]
  const out = new Float32Array(dirs.length * 3)
  dirs.forEach(([x, y, z], i) => {
    const lump = 0.72 + rand() * 0.5
    const px = x * rock.radius * lump
    const pz = z * rock.radius * lump * (0.8 + rand() * 0.4)
    // squash the top half up to the rock's height, flatten the bottom onto the floor
    const py = y > 0 ? y * rock.height * lump : Math.max(-0.15, y * 0.3)
    out[i * 3] = px
    out[i * 3 + 1] = py + 0.15
    out[i * 3 + 2] = pz
  })
  return out
}

/** The pieces of an arch, in the arch's own frame (x across the canyon, z along it). */
export type ArchBox = { cx: number; cy: number; hx: number; hy: number; hz: number }

export const ARCH_DEPTH = 4.5

/**
 * An arch across the canyon: a buttress from each wall to the opening, and a
 * span over the opening. `left`/`right` are the wall positions relative to the
 * opening's centre.
 */
export function archBoxes(gap: number, clearance: number, left: number, right: number, height: number): ArchBox[] {
  const hz = ARCH_DEPTH / 2
  const sink = 5 // buttresses run this far into the canyon walls, past any crag in the face
  const spanH = 2.6
  const l0 = left - sink
  const l1 = -gap / 2
  const r0 = gap / 2
  const r1 = right + sink
  return [
    { cx: (l0 + l1) / 2, cy: height / 2, hx: Math.max(0.5, (l1 - l0) / 2), hy: height / 2, hz },
    { cx: (r0 + r1) / 2, cy: height / 2, hx: Math.max(0.5, (r1 - r0) / 2), hy: height / 2, hz },
    { cx: 0, cy: clearance + spanH / 2, hx: gap / 2 + 1, hy: spanH / 2, hz: hz * 0.8 },
  ]
}
