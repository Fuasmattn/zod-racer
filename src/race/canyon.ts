import * as THREE from 'three'
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Palette, Tokens } from '../racer/blueprint'
import {
  CHECKPOINTS,
  END_STATION,
  FINISH_STATION,
  ITEMS,
  START_STATION,
  centreX,
  headingAt,
  wallHeight,
  widthAt,
  type Arch,
  type Pad,
  type Rock,
} from './course'
import { ARCH_DEPTH, archBoxes, rockPoints } from './shapes'

/**
 * The canyon, drawn: the course data turned into a survey drawing you can fly
 * through. Walls, rocks and arches carry contour lines at fixed heights, the
 * way a topographic sheet shows ground, and hatching on the faces turned from
 * the sun. Surveyor's station plates on the walls, a ruler along both feet,
 * dimension lines over every opening and across every checkpoint.
 *
 * Everything static is merged into a handful of meshes; the only things that
 * move are the pads' chevrons, the gates when they flash, and the skyline,
 * which follows the camera so it stays at the horizon.
 */

// ───────── noise ─────────

function hash(x: number, y: number): number {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return h - Math.floor(h)
}

function noise(x: number, y: number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi
  const u = xf * xf * (3 - 2 * xf)
  const v = yf * yf * (3 - 2 * yf)
  const a = hash(xi, yi)
  const b = hash(xi + 1, yi)
  const c = hash(xi, yi + 1)
  const d = hash(xi + 1, yi + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

function fbm(x: number, y: number): number {
  return noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15
}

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

/** `12+00`: the surveyor's way of writing station 1200 m */
export function stationLabel(s: number): string {
  const hundreds = Math.floor(s / 100)
  const rest = Math.round(s - hundreds * 100)
  return `${hundreds}+${String(rest).padStart(2, '0')}`
}

// ───────── materials ─────────

const TERRAIN_VERTEX = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying float vDepth;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vec4 mv = viewMatrix * world;
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

const TERRAIN_FRAGMENT = /* glsl */ `
  uniform vec3 uFill;
  uniform vec3 uMinor;
  uniform vec3 uMajor;
  uniform vec3 uHatch;
  uniform vec3 uFog;
  uniform vec3 uSun;
  uniform float uFogNear;
  uniform float uFogFar;
  uniform float uStep;
  uniform float uHatchAlpha;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying float vDepth;

  float band(float v, float stepSize, float w) {
    float fw = max(fwidth(v), 1e-4);
    float d = abs(fract(v / stepSize + 0.5) - 0.5) * stepSize;
    return (1.0 - smoothstep(w, w + fw * 1.5, d)) * clamp(w * 2.0 / fw, 0.0, 1.0);
  }

  void main() {
    vec3 n = normalize(vNormal);
    float y = vWorld.y;
    // ink thins with distance, the way a drawn sheet reads from across the room;
    // without this the contours of a far wall beat against the pixel grid as moiré
    float near = 1.0 - smoothstep(uFogNear * 0.6, uFogFar * 0.45, vDepth);
    // contours at fixed heights: a topographic sheet, not a texture
    float minor = band(y, uStep, 0.035) * near;
    float major = band(y, uStep * 5.0, 0.07) * (0.15 + 0.85 * near);
    // hatching on the faces turned from the sun, and at the foot of everything
    float away = clamp(-dot(n, uSun) * 1.3, 0.0, 1.0);
    float foot = 1.0 - smoothstep(0.0, 2.4, y);
    float along = y + vWorld.z * abs(n.x) + vWorld.x * abs(n.z);
    float hatch = band(along, 0.6, 0.03) * max(away * 0.85, foot * 0.7) * (1.0 - abs(n.y)) * near;
    vec3 color = mix(uFill, uHatch, away * 0.07);
    color = mix(color, uMinor, minor * 0.75);
    color = mix(color, uMajor, major * 0.95);
    color = mix(color, uHatch, hatch * uHatchAlpha);
    color = mix(color, uFog, smoothstep(uFogNear, uFogFar, vDepth));
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

function terrainMaterial(step: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uFill: { value: new THREE.Color() },
      uMinor: { value: new THREE.Color() },
      uMajor: { value: new THREE.Color() },
      uHatch: { value: new THREE.Color() },
      uFog: { value: new THREE.Color() },
      uSun: { value: new THREE.Vector3(-0.62, 0.6, 0.3).normalize() },
      uFogNear: { value: 60 },
      uFogFar: { value: 420 },
      uStep: { value: step },
      uHatchAlpha: { value: 0.55 },
    },
    vertexShader: TERRAIN_VERTEX,
    fragmentShader: TERRAIN_FRAGMENT,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  })
}

const FLAT_VERTEX = /* glsl */ `
  varying vec3 vWorld;
  varying vec2 vUv;
  varying float vDepth;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vec4 mv = viewMatrix * world;
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

// diagonal hatch, for the start and finish bands on the floor
const HATCH_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uFog;
  uniform float uAlpha;
  uniform float uFogNear;
  uniform float uFogFar;
  uniform float uAdditive;
  varying vec3 vWorld;
  varying vec2 vUv;
  varying float vDepth;
  void main() {
    float c = (vWorld.x + vWorld.z) / 0.9;
    float fw = max(fwidth(c), 1e-4);
    float d = abs(fract(c) - 0.5);
    float stripe = smoothstep(0.25 + fw, 0.25 - fw, d);
    float edge = step(vUv.y, 0.06) + step(0.94, vUv.y);
    float a = clamp(max(stripe * 0.75, edge), 0.0, 1.0) * uAlpha;
    a *= 1.0 - smoothstep(uFogNear, uFogFar, vDepth);
    gl_FragColor = uAdditive > 0.5 ? vec4(uColor * a, 1.0) : vec4(uColor, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

// a boost pad: an outline and chevrons that run forward
const PAD_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uAdditive;
  uniform float uFogNear;
  uniform float uFogFar;
  varying vec2 vUv;
  varying float vDepth;
  varying vec3 vWorld;
  void main() {
    vec2 p = vUv;
    float c = p.y * 5.0 - abs(p.x - 0.5) * 2.4 + uTime * 2.2;
    float fw = max(fwidth(c), 1e-4);
    float chevron = smoothstep(0.32 + fw, 0.32 - fw, abs(fract(c) - 0.5));
    vec2 e = min(p, 1.0 - p);
    float outline = step(min(e.x * 5.0, e.y * 8.0), 0.12);
    float a = max(chevron * 0.7, outline);
    a *= 1.0 - smoothstep(uFogNear, uFogFar, vDepth);
    gl_FragColor = uAdditive > 0.5 ? vec4(uColor * a, 1.0) : vec4(uColor, a * 0.85);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

function flatShader(fragment: string, extra: Record<string, THREE.IUniform> = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color() },
      uFog: { value: new THREE.Color() },
      uAlpha: { value: 1 },
      uAdditive: { value: 0 },
      uFogNear: { value: 60 },
      uFogFar: { value: 420 },
      ...extra,
    },
    vertexShader: FLAT_VERTEX,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  })
}

// ───────── labels ─────────

const ATLAS = 2048
const CELL_W = 512
const CELL_H = 64

/**
 * Every word painted in the canyon, on one canvas: one texture, one draw per
 * ink. Short labels take one cell; a long line of schema takes a whole row.
 */
class LabelAtlas {
  readonly canvas = document.createElement('canvas')
  readonly texture: THREE.CanvasTexture
  private readonly entries: { text: string; col: number; row: number; cells: number }[] = []
  private col = 0
  private row = 0

  constructor() {
    this.canvas.width = this.canvas.height = ATLAS
    this.texture = new THREE.CanvasTexture(this.canvas)
    this.texture.anisotropy = 4
  }

  add(text: string, cells: 1 | 4 = 1): number {
    const cols = ATLAS / CELL_W
    if (this.col + cells > cols) {
      this.col = 0
      this.row++
    }
    this.entries.push({ text, col: this.col, row: this.row, cells })
    this.col += cells
    return this.entries.length - 1
  }

  draw(): void {
    const ctx = this.canvas.getContext('2d')!
    ctx.clearRect(0, 0, ATLAS, ATLAS)
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const e of this.entries) {
      const w = e.cells * CELL_W
      const x = e.col * CELL_W
      const y = e.row * CELL_H
      let size = 46
      ctx.font = `500 ${size}px 'Martian Mono', ui-monospace, monospace`
      while (ctx.measureText(e.text).width > w - 16 && size > 16) {
        size -= 2
        ctx.font = `500 ${size}px 'Martian Mono', ui-monospace, monospace`
      }
      ctx.fillText(e.text, x + w / 2, y + CELL_H / 2 + 2)
    }
    this.texture.needsUpdate = true
  }

  /** A plane `height` metres tall showing entry `index`, in its own frame (facing +Z). */
  plane(index: number, height: number): THREE.PlaneGeometry {
    const e = this.entries[index]!
    const w = e.cells * CELL_W
    const geometry = new THREE.PlaneGeometry(height * (w / CELL_H), height)
    const u0 = (e.col * CELL_W) / ATLAS
    const u1 = u0 + w / ATLAS
    const v1 = 1 - (e.row * CELL_H) / ATLAS
    const v0 = v1 - CELL_H / ATLAS
    const uv = geometry.attributes['uv'] as THREE.BufferAttribute
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0)
    return geometry
  }

  dispose(): void {
    this.texture.dispose()
  }
}

// ───────── geometry helpers ─────────

const tmpM = new THREE.Matrix4()
const tmpQ = new THREE.Quaternion()
const tmpS = new THREE.Vector3(1, 1, 1)
const tmpP = new THREE.Vector3()
const UP = new THREE.Vector3(0, 1, 0)

/** Place a geometry in the world: rotate about Y by `h`, then move to (x, y, z). */
function place(geometry: THREE.BufferGeometry, x: number, y: number, z: number, h: number): THREE.BufferGeometry {
  tmpQ.setFromAxisAngle(UP, h)
  tmpM.compose(tmpP.set(x, y, z), tmpQ, tmpS)
  return geometry.applyMatrix4(tmpM)
}

/** A local-to-world mapper for something standing at station `s`, lateral `x`, facing down the course. */
function frameAt(s: number, x: number) {
  const h = headingAt(s)
  const rx = Math.cos(h)
  const rz = -Math.sin(h)
  // local +z points back up the course, towards the camera
  const bx = Math.sin(h)
  const bz = Math.cos(h)
  return {
    h,
    at: (lx: number, ly: number, lz: number): [number, number, number] => [x + rx * lx + bx * lz, ly, -s + rz * lx + bz * lz],
  }
}

function lines(points: number[]): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  return geometry
}

/** A drafting dimension: a line with arrowheads and extension ticks, in a frame. */
function dimension(
  out: number[],
  at: (lx: number, ly: number, lz: number) => [number, number, number],
  x0: number,
  x1: number,
  y: number,
  z: number,
  tick: number,
): void {
  const seg = (a: [number, number, number], b: [number, number, number]) => out.push(...a, ...b)
  seg(at(x0, y, z), at(x1, y, z))
  const arrow = Math.min(0.6, (x1 - x0) * 0.08)
  for (const [x, dir] of [
    [x0, 1],
    [x1, -1],
  ] as const) {
    seg(at(x, y, z), at(x + dir * arrow, y + arrow * 0.4, z))
    seg(at(x, y, z), at(x + dir * arrow, y - arrow * 0.4, z))
    seg(at(x, y - tick, z), at(x, y + tick, z))
  }
}

// ───────── the canyon ─────────

type Gate = { material: THREE.LineBasicMaterial; flash: number }

export class Canyon {
  readonly group = new THREE.Group()
  /** follows the camera; add it to the scene separately from the static group */
  readonly skyline: THREE.Mesh

  private readonly wallMaterial = terrainMaterial(2.5)
  private readonly rockMaterial = terrainMaterial(0.75)
  private readonly archMaterial = terrainMaterial(2.5)
  private readonly inkLine = new THREE.LineBasicMaterial()
  private readonly midLine = new THREE.LineBasicMaterial()
  private readonly passLine = new THREE.LineBasicMaterial()
  private readonly pebbleMaterial = new THREE.MeshBasicMaterial()
  private readonly stakeMaterial = new THREE.MeshBasicMaterial()
  private readonly bandMaterial = new THREE.MeshBasicMaterial()
  private readonly hatchStart = flatShader(HATCH_FRAGMENT)
  private readonly hatchFinish = flatShader(HATCH_FRAGMENT)
  private readonly padMaterial = flatShader(PAD_FRAGMENT, { uTime: { value: 0 } })
  private readonly labelInk: THREE.MeshBasicMaterial
  private readonly labelPass: THREE.MeshBasicMaterial
  private readonly skyMaterial: THREE.MeshBasicMaterial
  private readonly skyCanvas = document.createElement('canvas')
  private readonly skyTexture: THREE.CanvasTexture
  private readonly atlas = new LabelAtlas()
  private readonly gates: Gate[] = []
  private readonly geometries: THREE.BufferGeometry[] = []
  private passBright = new THREE.Color()
  private passRest = new THREE.Color()

  constructor() {
    this.labelInk = new THREE.MeshBasicMaterial({ map: this.atlas.texture, transparent: true, depthWrite: false })
    this.labelPass = new THREE.MeshBasicMaterial({ map: this.atlas.texture, transparent: true, depthWrite: false })
    for (const m of [this.labelInk, this.labelPass]) {
      m.polygonOffset = true
      m.polygonOffsetFactor = -3
      m.polygonOffsetUnits = -3
    }

    this.skyCanvas.width = 4096
    this.skyCanvas.height = 512
    this.skyTexture = new THREE.CanvasTexture(this.skyCanvas)
    this.skyTexture.wrapS = THREE.RepeatWrapping
    this.skyMaterial = new THREE.MeshBasicMaterial({
      map: this.skyTexture,
      transparent: true,
      depthWrite: false,
      fog: false,
      side: THREE.BackSide,
    })
    const skyGeometry = new THREE.CylinderGeometry(1900, 1900, 360, 64, 1, true)
    skyGeometry.translate(0, 150, 0)
    this.skyline = new THREE.Mesh(skyGeometry, this.skyMaterial)
    this.skyline.renderOrder = -1
    this.geometries.push(skyGeometry)

    this.buildWalls()
    this.buildFloorMarks()
    this.buildRocks()
    this.buildArches()
    this.buildGates()
    this.buildPads()
    this.buildSchema()
    this.atlas.draw()
    // the atlas was drawn with whatever font was ready; redraw once the real one is
    if (typeof document !== 'undefined' && document.fonts) {
      void document.fonts.load("500 46px 'Martian Mono'").then(() => this.atlas.draw())
    }
  }

  private add(object: THREE.Object3D): void {
    this.group.add(object)
    object.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) this.geometries.push(o.geometry)
    })
  }

  // ── walls: craggy strips with terraces, leaning back as they rise ──
  private buildWalls(): void {
    const from = -220
    const to = END_STATION + 40
    const stride = 3
    const levels = 14
    const rows = Math.ceil((to - from) / stride) + 1
    const rim: number[] = []
    const parts: THREE.BufferGeometry[] = []
    for (const side of [-1, 1] as const) {
      const positions = new Float32Array(rows * (levels + 1) * 3)
      const index: number[] = []
      for (let i = 0; i < rows; i++) {
        const s = from + i * stride
        const height = wallHeight(s, side)
        const edge = centreX(s) + (side * widthAt(s)) / 2
        for (let j = 0; j <= levels; j++) {
          const t = j / levels
          const y = t * height
          // terraces: the face steps back at each stratum, more so higher up
          const stratum = Math.floor(y / 3.2)
          const ledge = stratum * 0.35 + fbm(stratum * 3.1 + side * 7, s * 0.013) * 0.9
          const crag = fbm(s * 0.045 + side * 31, y * 0.16) * 2.2 + noise(s * 0.21, y * 0.5 + side * 5) * 0.6
          const out = y * 0.14 + ledge + crag * Math.min(1, y / 1.2)
          const k = (i * (levels + 1) + j) * 3
          positions[k] = edge + side * out
          positions[k + 1] = y
          positions[k + 2] = -s
          if (j === levels && i > 0) {
            const p = ((i - 1) * (levels + 1) + j) * 3
            rim.push(positions[p]!, positions[p + 1]!, positions[p + 2]!, positions[k]!, y, -s)
          }
          if (i < rows - 1 && j < levels) {
            const a = i * (levels + 1) + j
            const b = a + levels + 1
            index.push(a, b, a + 1, a + 1, b, b + 1)
          }
        }
      }
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      geometry.setIndex(index)
      geometry.computeVertexNormals()
      parts.push(geometry)
    }
    this.add(new THREE.Mesh(mergeGeometries(parts), this.wallMaterial))
    for (const p of parts) p.dispose()
    this.add(new THREE.LineSegments(lines(rim), this.inkLine))
  }

  // ── floor: a ruler along each wall foot, station plates, stakes, pebbles, start and finish ──
  private buildFloorMarks(): void {
    const ruler: number[] = []
    for (const side of [-1, 1] as const) {
      let prev: [number, number] | null = null
      for (let s = -100; s <= END_STATION; s += 5) {
        const h = headingAt(s)
        const inward = -side
        const edge = centreX(s) + (side * widthAt(s)) / 2 + inward * 0.6
        const len = s % 100 === 0 ? 2.4 : s % 25 === 0 ? 1.2 : 0.5
        const rx = Math.cos(h) * inward
        const rz = -Math.sin(h) * inward
        ruler.push(edge, 0.03, -s, edge + rx * len, 0.03, -s + rz * len)
        if (prev) ruler.push(prev[0], 0.03, prev[1], edge, 0.03, -s)
        prev = [edge, -s]
      }
    }
    this.add(new THREE.LineSegments(lines(ruler), this.midLine))

    // surveyor's station plates on the walls, every hundred metres, alternating sides
    const plates: THREE.BufferGeometry[] = []
    for (let s = 100; s <= FINISH_STATION + 100; s += 100) {
      const side = (s / 100) % 2 === 0 ? -1 : 1
      const f = frameAt(s, centreX(s) + (side * widthAt(s)) / 2 - side * 0.1)
      const g = this.atlas.plane(this.atlas.add(stationLabel(s)), 0.75)
      g.rotateY((-side * Math.PI) / 2)
      plates.push(place(g, ...f.at(0, 3.2, 0), f.h))
    }
    this.add(new THREE.Mesh(mergeGeometries(plates), this.labelInk))
    for (const p of plates) p.dispose()

    // survey stakes along both feet, for parallax
    const rand = seeded(77)
    const stakes: { x: number; z: number; tall: number }[] = []
    for (let s = -60; s < END_STATION; s += 22) {
      for (const side of [-1, 1] as const) {
        if (rand() < 0.25) continue
        const lateral = side * (widthAt(s) / 2 - 1.4 - rand() * 1.5)
        stakes.push({ x: centreX(s) + lateral, z: -s - rand() * 8, tall: 1.2 + rand() * 0.9 })
      }
    }
    const stakeGeometry = new THREE.BoxGeometry(0.1, 1, 0.1).translate(0, 0.5, 0)
    const bandGeometry = new THREE.BoxGeometry(0.15, 0.22, 0.15)
    const stakeMesh = new THREE.InstancedMesh(stakeGeometry, this.stakeMaterial, stakes.length)
    const bandMesh = new THREE.InstancedMesh(bandGeometry, this.bandMaterial, stakes.length)
    const dummy = new THREE.Object3D()
    stakes.forEach((st, i) => {
      dummy.position.set(st.x, 0, st.z)
      dummy.scale.set(1, st.tall, 1)
      dummy.updateMatrix()
      stakeMesh.setMatrixAt(i, dummy.matrix)
      dummy.position.set(st.x, st.tall - 0.15, st.z)
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      bandMesh.setMatrixAt(i, dummy.matrix)
    })
    this.add(stakeMesh)
    this.add(bandMesh)

    // pebbles: mostly at the foot of the walls, a few strewn across
    const pebbles = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), this.pebbleMaterial, 2400)
    for (let i = 0; i < pebbles.count; i++) {
      const s = -120 + rand() * (END_STATION + 120)
      const half = widthAt(s) / 2
      const nearWall = rand() < 0.8
      const lateral = nearWall ? (rand() < 0.5 ? -1 : 1) * (half - 0.3 - Math.pow(rand(), 2) * 5) : (rand() - 0.5) * half * 1.8
      const size = nearWall ? 0.12 + Math.pow(rand(), 3) * 0.7 : 0.08 + rand() * 0.18
      dummy.position.set(centreX(s) + lateral, size * 0.3, -s)
      dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3)
      dummy.scale.set(size, size * (0.5 + rand() * 0.4), size * (0.8 + rand() * 0.5))
      dummy.updateMatrix()
      pebbles.setMatrixAt(i, dummy.matrix)
    }
    this.add(pebbles)

    // start and finish bands across the floor
    for (const [s, material, word] of [
      [START_STATION, this.hatchStart, 'start'],
      [FINISH_STATION, this.hatchFinish, 'finish'],
    ] as const) {
      const w = widthAt(s)
      const band = new THREE.PlaneGeometry(w, 4).rotateX(-Math.PI / 2)
      this.add(new THREE.Mesh(place(band, centreX(s), 0.025, -s, headingAt(s)), material))
      const f = frameAt(s, centreX(s))
      const g = this.atlas.plane(this.atlas.add(word), 2.2).rotateX(-Math.PI / 2)
      this.add(new THREE.Mesh(place(g, ...f.at(0, 0.03, 5), f.h), word === 'finish' ? this.labelPass : this.labelInk))
    }
  }

  // ── rocks: lumpy hulls with contour lines and inked creases ──
  private buildRocks(): void {
    const fills: THREE.BufferGeometry[] = []
    const edges: THREE.BufferGeometry[] = []
    for (const item of ITEMS) {
      if (item.kind !== 'rock') continue
      const rock = item as Rock
      const raw = rockPoints(rock)
      const points: THREE.Vector3[] = []
      for (let i = 0; i < raw.length; i += 3) points.push(new THREE.Vector3(raw[i], raw[i + 1], raw[i + 2]))
      const hull = new ConvexGeometry(points)
      hull.translate(rock.x, 0, -rock.s)
      fills.push(hull)
      edges.push(new THREE.EdgesGeometry(hull, 18))
    }
    if (fills.length === 0) return
    this.add(new THREE.Mesh(mergeGeometries(fills), this.rockMaterial))
    this.add(new THREE.LineSegments(mergeGeometries(edges), this.inkLine))
    for (const g of [...fills, ...edges]) g.dispose()
  }

  // ── arches: buttresses and a span, with the opening dimensioned ──
  private buildArches(): void {
    const fills: THREE.BufferGeometry[] = []
    const edges: THREE.BufferGeometry[] = []
    const dims: number[] = []
    const labels: THREE.BufferGeometry[] = []
    for (const item of ITEMS) {
      if (item.kind !== 'arch') continue
      const arch = item as Arch
      const w = widthAt(arch.s)
      const c = centreX(arch.s)
      const height = Math.min(wallHeight(arch.s, -1), wallHeight(arch.s, 1)) + 2
      const f = frameAt(arch.s, arch.x)
      for (const box of archBoxes(arch.gap, arch.clearance, c - w / 2 - arch.x, c + w / 2 - arch.x, height)) {
        const g = new THREE.BoxGeometry(box.hx * 2, box.hy * 2, box.hz * 2, Math.max(1, Math.round(box.hx)), Math.max(1, Math.round(box.hy / 2)), 2)
        place(g, ...f.at(box.cx, box.cy, 0), f.h)
        fills.push(g)
        edges.push(new THREE.EdgesGeometry(g, 30))
      }
      // the opening, dimensioned on the face you approach
      const z = ARCH_DEPTH / 2 + 0.06
      dimension(dims, f.at, -arch.gap / 2, arch.gap / 2, arch.clearance - 0.8, z, 0.35)
      const label = this.atlas.plane(this.atlas.add(arch.gap.toFixed(2)), 0.55)
      labels.push(place(label, ...f.at(0, arch.clearance - 1.35, z), f.h))
    }
    if (fills.length === 0) return
    this.add(new THREE.Mesh(mergeGeometries(fills), this.archMaterial))
    this.add(new THREE.LineSegments(mergeGeometries(edges), this.inkLine))
    this.add(new THREE.LineSegments(lines(dims), this.passLine))
    this.add(new THREE.Mesh(mergeGeometries(labels), this.labelPass))
    for (const g of [...fills, ...edges, ...labels]) g.dispose()
  }

  // ── checkpoint gates and the finish gantry: dimension lines across the canyon ──
  private buildGates(): void {
    const stations = [...CHECKPOINTS, FINISH_STATION]
    stations.forEach((s, i) => {
      const finish = i === stations.length - 1
      const w = widthAt(s)
      const f = frameAt(s, centreX(s))
      const material = new THREE.LineBasicMaterial()
      const out: number[] = []
      const top = finish ? 10.5 : 8.5
      // poles at each wall
      for (const side of [-1, 1]) {
        const x = (side * w) / 2 - side * 0.4
        out.push(...f.at(x, 0, 0), ...f.at(x, top + 1, 0))
        out.push(...f.at(x - 0.25, 0, 0), ...f.at(x - 0.25, top + 1, 0))
      }
      dimension(out, f.at, -w / 2 + 0.4, w / 2 - 0.4, top, 0, 0.5)
      // a dashed line across the floor
      for (let x = -w / 2 + 0.5; x < w / 2 - 0.5; x += 1.2) out.push(...f.at(x, 0.04, 0), ...f.at(Math.min(x + 0.6, w / 2 - 0.5), 0.04, 0))
      const mesh = new THREE.LineSegments(lines(out), material)
      this.add(mesh)
      this.gates.push({ material, flash: 0 })

      const word = finish ? 'finish' : `checkpoint ${i + 1}`
      const label = this.atlas.plane(this.atlas.add(word), finish ? 1.6 : 0.9)
      this.add(new THREE.Mesh(place(label, ...f.at(0, top + (finish ? 1.3 : 0.75), 0), f.h), this.labelPass))
      const sta = this.atlas.plane(this.atlas.add(stationLabel(s)), 0.55)
      this.add(new THREE.Mesh(place(sta, ...f.at(0, top - 0.6, 0), f.h), this.labelPass))

      if (finish) {
        // a solid crossbar so the line reads from far down the canyon
        const bar = new THREE.BoxGeometry(w - 0.8, 0.5, 0.5)
        place(bar, ...f.at(0, top + 2.4, 0), f.h)
        this.add(new THREE.Mesh(bar, this.bandMaterial))
      }
    })
  }

  // ── boost pads ──
  private buildPads(): void {
    for (const item of ITEMS) {
      if (item.kind !== 'pad') continue
      const pad = item as Pad
      const g = new THREE.PlaneGeometry(5, 8).rotateX(-Math.PI / 2)
      this.add(new THREE.Mesh(place(g, pad.x, 0.035, -pad.s, headingAt(pad.s)), this.padMaterial))
    }
  }

  // ── the schema: the canyon annotated in the language it validates ──
  // Painted on the floor like road lettering, one line ahead of each feature,
  // so a full run reads as one zod schema being parsed from brace to brace.
  private buildSchema(): void {
    const lines: [s: number, text: string, pass?: boolean][] = [
      [120, 'const canyon = z.object({'],
      [620, 'straight: z.string().max(1100),'],
      [1230, 'slot: z.number().min(8),'],
      [2260, 'arches: z.union([left, right]),'],
      [3360, 'rocks: z.array(rock).nonempty(),'],
      [4620, 'esses: z.tuple([left, right, left]),'],
      [5750, '}).strict()'],
      [5960, 'safeParse → success', true],
    ]
    for (const [s, text, pass] of lines) {
      const f = frameAt(s, centreX(s))
      const g = this.atlas.plane(this.atlas.add(text, 4), 0.75).rotateX(-Math.PI / 2)
      // stretched along travel, the way road lettering fights foreshortening
      g.scale(1, 1, 5)
      this.add(new THREE.Mesh(place(g, ...f.at(0, 0.03, 0), f.h), pass ? this.labelPass : this.labelInk))
    }
  }

  // ───────── colour ─────────

  apply(t: Tokens, p: Palette, fogNear: number, fogFar: number): void {
    const wallFill = t.surface.clone().lerp(t.paper, 0.45)
    const rockFill = t.surface.clone().lerp(t.paper, 0.15)
    for (const [m, fill] of [
      [this.wallMaterial, wallFill],
      [this.archMaterial, wallFill],
      [this.rockMaterial, rockFill],
    ] as const) {
      const u = m.uniforms
      u['uFill']!.value.copy(fill)
      u['uMinor']!.value.copy(t.rule)
      u['uMajor']!.value.copy(t.inkDim)
      u['uHatch']!.value.copy(t.inkMid)
      u['uFog']!.value.copy(p.fog)
      u['uFogNear']!.value = fogNear
      u['uFogFar']!.value = fogFar
      u['uHatchAlpha']!.value = p.additive ? 0.45 : 0.55
    }
    this.inkLine.color.copy(t.ink)
    this.midLine.color.copy(t.inkMid)
    this.passLine.color.copy(t.pass)
    this.pebbleMaterial.color.copy(t.inkMid).lerp(t.paper, 0.35)
    this.stakeMaterial.color.copy(t.ink)
    this.bandMaterial.color.copy(t.pass)
    this.labelInk.color.copy(t.inkMid)
    this.labelPass.color.copy(t.pass)
    this.passRest.copy(t.pass)
    this.passBright.copy(p.glowCore)
    for (const g of this.gates) g.material.color.copy(t.pass)

    for (const [m, color, alpha] of [
      [this.hatchStart, t.inkMid, 0.55],
      [this.hatchFinish, t.pass, 0.7],
      [this.padMaterial, t.pass, 1],
    ] as const) {
      const u = m.uniforms
      u['uColor']!.value.copy(color)
      u['uFog']!.value.copy(p.fog)
      u['uAlpha']!.value = alpha
      u['uAdditive']!.value = p.additive ? 1 : 0
      u['uFogNear']!.value = fogNear
      u['uFogFar']!.value = fogFar
      m.blending = p.additive ? THREE.AdditiveBlending : THREE.NormalBlending
      m.needsUpdate = true
    }
    this.drawSkyline(t)
  }

  /** Mesas at the horizon, drafted in two depths, wrapped round the whole sky. */
  private drawSkyline(t: Tokens): void {
    const ctx = this.skyCanvas.getContext('2d')!
    const W = this.skyCanvas.width
    const H = this.skyCanvas.height
    ctx.clearRect(0, 0, W, H)
    const horizon = H * 0.86
    // colours are linear in three; the canvas wants sRGB
    const rgb = { r: 0, g: 0, b: 0 }
    const css = (c: THREE.Color, a = 1) => {
      c.getRGB(rgb, THREE.SRGBColorSpace)
      return `rgba(${Math.round(rgb.r * 255)},${Math.round(rgb.g * 255)},${Math.round(rgb.b * 255)},${a})`
    }
    const paper = t.paper
    const far = t.paper.clone().lerp(t.inkDim, 0.22)
    const near = t.paper.clone().lerp(t.inkDim, 0.4)
    const inkDim = t.inkDim
    const inkMid = t.inkMid
    const rand = seeded(5)

    const range = (fill: THREE.Color, stroke: THREE.Color, base: number, count: number, maxH: number, lineW: number) => {
      // a ridge line of flat-topped mesas, wrapping at the seam
      const pts: [number, number][] = [[0, base]]
      let x = 0
      while (x < W) {
        const gap = 30 + rand() * 160
        x += gap
        pts.push([x, base - rand() * maxH * 0.12])
        if (rand() < count) {
          const top = base - maxH * (0.35 + rand() * 0.65)
          const width = 80 + rand() * 260
          const slope = 18 + rand() * 50
          pts.push([x + slope * 0.4, base - (base - top) * 0.55], [x + slope, top], [x + slope + width, top + rand() * 6])
          pts.push([x + slope * 2 + width, base - (base - top) * 0.5], [x + slope * 2.4 + width, base])
          x += slope * 2.4 + width
        }
      }
      ctx.beginPath()
      ctx.moveTo(0, H)
      for (const [px, py] of pts) ctx.lineTo(Math.min(px, W), py)
      ctx.lineTo(W, pts[0]![1])
      ctx.lineTo(W, H)
      ctx.closePath()
      ctx.fillStyle = css(fill)
      ctx.fill()
      ctx.beginPath()
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(Math.min(px, W), py) : ctx.moveTo(px, py)))
      ctx.lineTo(W, pts[0]![1])
      ctx.strokeStyle = css(stroke)
      ctx.lineWidth = lineW
      ctx.stroke()
      // strata on the mesa faces
      ctx.save()
      ctx.clip()
      ctx.strokeStyle = css(stroke, 0.35)
      ctx.lineWidth = 1
      for (let y = base - maxH; y < base; y += 9) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(W, y)
        ctx.stroke()
      }
      ctx.restore()
    }

    range(far, inkDim, horizon - 30, 0.55, 150, 1.5)
    range(near, inkMid, horizon, 0.4, 110, 2)
    // the ground below the horizon fades into the paper, so the seam with the floor never shows
    const fade = ctx.createLinearGradient(0, horizon - 10, 0, H)
    fade.addColorStop(0, css(paper, 0))
    fade.addColorStop(1, css(paper, 1))
    ctx.fillStyle = fade
    ctx.fillRect(0, horizon - 10, W, H)
    this.skyTexture.colorSpace = THREE.SRGBColorSpace
    this.skyTexture.needsUpdate = true
  }

  // ───────── per frame ─────────

  /** Light a gate up as the ship crosses it. Index = checkpoint, or the last for the finish. */
  flashGate(index: number): void {
    const gate = this.gates[index]
    if (gate) gate.flash = 1
  }

  update(dt: number, time: number, camera: THREE.Vector3): void {
    this.padMaterial.uniforms['uTime']!.value = time
    this.skyline.position.set(camera.x, 0, camera.z)
    for (const gate of this.gates) {
      if (gate.flash <= 0) continue
      gate.flash = Math.max(0, gate.flash - dt * 1.4)
      gate.material.color.copy(this.passRest).lerp(this.passBright, gate.flash)
    }
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose()
    for (const m of [
      this.wallMaterial,
      this.rockMaterial,
      this.archMaterial,
      this.inkLine,
      this.midLine,
      this.passLine,
      this.pebbleMaterial,
      this.stakeMaterial,
      this.bandMaterial,
      this.hatchStart,
      this.hatchFinish,
      this.padMaterial,
      this.labelInk,
      this.labelPass,
      this.skyMaterial,
      ...this.gates.map((g) => g.material),
    ]) {
      m.dispose()
    }
    this.skyTexture.dispose()
    this.atlas.dispose()
  }
}
