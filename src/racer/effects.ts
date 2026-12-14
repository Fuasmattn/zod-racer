import * as THREE from 'three'
import { softDisc } from './model'
import type { Palette } from './blueprint'

/**
 * Everything around the ship that sells speed: a ground that streams past,
 * markers at the roadside for parallax, streaks in the air, and the particles
 * a hurt engine throws off.
 *
 * The ship never moves forward. The world moves backwards past it (+Z), by
 * the motion state's `distance`.
 */

const wrap = (value: number, min: number, span: number) =>
  ((((value - min) % span) + span) % span) + min

/** Seeded so the roadside is the same every time the lab is opened. */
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

// ───────── ground ─────────

const GROUND_VERTEX = /* glsl */ `
  varying vec3 vWorld;
  varying float vDepth;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vec4 mv = viewMatrix * world;
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

const GROUND_FRAGMENT = /* glsl */ `
  uniform float uOffset;
  uniform float uBlur;
  uniform vec3 uBg;
  uniform vec3 uMinor;
  uniform vec3 uMajor;
  uniform float uMinorAlpha;
  uniform float uMajorAlpha;
  uniform float uMinorStep;
  uniform float uMajorStep;
  uniform vec3 uFog;
  uniform float uFogNear;
  uniform float uFogFar;
  varying vec3 vWorld;
  varying float vDepth;

  // lines parallel to travel: stay crisp
  float rail(float coord, float stepSize, float width) {
    float fw = fwidth(coord);
    float d = abs(fract(coord / stepSize + 0.5) - 0.5) * stepSize;
    float l = 1.0 - smoothstep(width, width + fw * 1.5, d);
    // a line thinner than a pixel fades instead of shimmering
    return l * clamp(width * 2.0 / max(fw, 1e-4), 0.0, 1.0);
  }

  // lines across travel: smeared by how far the ground moved this frame, so
  // at speed they become tone instead of strobing
  float sleeper(float coord, float stepSize, float width, float blur) {
    float fw = fwidth(coord);
    float w = width + blur * 0.5;
    float d = abs(fract(coord / stepSize + 0.5) - 0.5) * stepSize;
    float l = 1.0 - smoothstep(w, w + fw * 1.5, d);
    return l * clamp((width + fw) / (w + fw), 0.0, 1.0) * clamp(width * 2.0 / max(fw, 1e-4), 0.0, 1.0);
  }

  void main() {
    float x = vWorld.x;
    float z = vWorld.z - uOffset;
    float minor = max(rail(x, uMinorStep, 0.03), sleeper(z, uMinorStep, 0.03, uBlur));
    float major = max(rail(x, uMajorStep, 0.06), 0.6 * sleeper(z, uMajorStep, 0.07, uBlur));
    // only the lines carry pixels: the field between them is open, so the
    // page (or the title's landscape) reads through the road
    float am = minor * uMinorAlpha;
    float aM = major * uMajorAlpha;
    float a = aM + am * (1.0 - aM);
    vec3 color = a > 1e-4 ? (uMajor * aM + uMinor * am * (1.0 - aM)) / a : uMinor;
    float fog = smoothstep(uFogNear, uFogFar, vDepth);
    a *= 1.0 - fog;
    gl_FragColor = vec4(color, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export class Ground {
  readonly mesh: THREE.Mesh
  private readonly material: THREE.ShaderMaterial

  constructor() {
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uOffset: { value: 0 },
        uBlur: { value: 0 },
        uBg: { value: new THREE.Color() },
        uMinor: { value: new THREE.Color() },
        uMajor: { value: new THREE.Color() },
        uMinorAlpha: { value: 1 },
        uMajorAlpha: { value: 1 },
        uMinorStep: { value: 2 },
        uMajorStep: { value: 16 },
        uFog: { value: new THREE.Color() },
        uFogNear: { value: 40 },
        uFogFar: { value: 170 },
      },
      vertexShader: GROUND_VERTEX,
      fragmentShader: GROUND_FRAGMENT,
      transparent: true,
      depthWrite: false,
    })
    const geometry = new THREE.PlaneGeometry(400, 420)
    geometry.rotateX(-Math.PI / 2)
    this.mesh = new THREE.Mesh(geometry, this.material)
    this.mesh.position.z = -180
  }

  applyPalette(p: Palette): void {
    const u = this.material.uniforms
    u['uBg']!.value.copy(p.groundBg)
    u['uMinor']!.value.copy(p.gridMinor)
    u['uMajor']!.value.copy(p.gridMajor)
    u['uMinorAlpha']!.value = p.gridMinorAlpha
    u['uMajorAlpha']!.value = p.gridMajorAlpha
    u['uMinorStep']!.value = p.gridMinorStep
    u['uMajorStep']!.value = p.gridMajorStep
    u['uFog']!.value.copy(p.fog)
    u['uFogNear']!.value = p.fogNear
    u['uFogFar']!.value = p.fogFar
    this.material.needsUpdate = true
  }

  update(distance: number, frameDistance: number): void {
    // keep the offset small so float precision holds over a long session
    const span = 48 * 16
    this.material.uniforms['uOffset']!.value = distance % span
    this.material.uniforms['uBlur']!.value = frameDistance
  }

  dispose(): void {
    this.mesh.geometry.dispose()
    this.material.dispose()
  }
}

// ───────── roadside ─────────

type Placement = { x: number; z: number }

/** Survey stakes down both sides of the course: the parallax that sells speed. */
export class Roadside {
  readonly group = new THREE.Group()
  private readonly stakes: THREE.InstancedMesh
  private readonly bands: THREE.InstancedMesh
  private readonly places: Placement[] = []
  private readonly bandMaterial = new THREE.MeshBasicMaterial()
  private readonly dummy = new THREE.Object3D()
  private static readonly NEAR = 24
  private static readonly SPAN = 240

  constructor() {
    const stakeGeometry = new THREE.BoxGeometry(0.09, 1.7, 0.09)
    stakeGeometry.translate(0, 0.85, 0)
    const bandGeometry = new THREE.BoxGeometry(0.13, 0.28, 0.13)
    bandGeometry.translate(0, 1.45, 0)

    for (let i = 0; i < 64; i++) {
      const side = i % 2 === 0 ? -1 : 1
      this.places.push({
        x: side * (7 + (i % 4 < 2 ? 0 : 3.5)),
        z: -Math.floor(i / 2) * (Roadside.SPAN / 32),
      })
    }
    this.stakes = new THREE.InstancedMesh(stakeGeometry, undefined, this.places.length)
    this.bands = new THREE.InstancedMesh(bandGeometry, this.bandMaterial, this.places.length)
    for (const m of [this.stakes, this.bands]) {
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      m.frustumCulled = false
      this.group.add(m)
    }
  }

  apply(p: Palette, material: THREE.Material): void {
    this.stakes.material = material
    this.bandMaterial.color.copy(p.stakeBand)
  }

  update(distance: number): void {
    this.places.forEach((p, i) => {
      this.dummy.position.set(p.x, 0, wrap(p.z + distance, Roadside.NEAR - Roadside.SPAN, Roadside.SPAN))
      this.dummy.updateMatrix()
      this.stakes.setMatrixAt(i, this.dummy.matrix)
      this.bands.setMatrixAt(i, this.dummy.matrix)
    })
    this.stakes.instanceMatrix.needsUpdate = true
    this.bands.instanceMatrix.needsUpdate = true
  }

  dispose(): void {
    this.stakes.geometry.dispose()
    this.bands.geometry.dispose()
    this.bandMaterial.dispose()
  }
}

// ───────── shared shaders for things that fade ─────────

const FADE_LINE_VERTEX = /* glsl */ `
  attribute float aAlpha;
  varying float vAlpha;
  void main() {
    vAlpha = aAlpha;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const FADE_LINE_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uAdditive;
  varying float vAlpha;
  void main() {
    float a = clamp(vAlpha * uOpacity, 0.0, 1.0);
    gl_FragColor = uAdditive > 0.5 ? vec4(uColor * a, 1.0) : vec4(uColor, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

const POINT_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  uniform float uScale;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uScale / max(-mv.z, 0.1);
    vAlpha = aAlpha;
    gl_Position = projectionMatrix * mv;
  }
`

const POINT_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uAdditive;
  uniform sampler2D uMap;
  varying float vAlpha;
  void main() {
    float a = texture2D(uMap, gl_PointCoord).a * vAlpha * uOpacity;
    if (a < 0.003) discard;
    gl_FragColor = uAdditive > 0.5 ? vec4(uColor * a, 1.0) : vec4(uColor, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

function fadeMaterial(kind: 'line' | 'point'): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color() },
      uOpacity: { value: 1 },
      uAdditive: { value: 0 },
      uScale: { value: 400 },
      uMap: { value: softDisc() },
    },
    vertexShader: kind === 'line' ? FADE_LINE_VERTEX : POINT_VERTEX,
    fragmentShader: kind === 'line' ? FADE_LINE_FRAGMENT : POINT_FRAGMENT,
    transparent: true,
    depthWrite: false,
  })
}

function setFade(material: THREE.ShaderMaterial, color: THREE.Color, opacity: number, additive: boolean) {
  material.uniforms['uColor']!.value.copy(color)
  material.uniforms['uOpacity']!.value = opacity
  material.uniforms['uAdditive']!.value = additive ? 1 : 0
  material.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending
  material.needsUpdate = true
}

// ───────── air streaks ─────────

export class Streaks {
  readonly lines: THREE.LineSegments
  private readonly material = fadeMaterial('line')
  private readonly seeds: { x: number; y: number; z: number; len: number }[] = []
  private readonly positions: Float32Array
  private static readonly SPAN = 140
  private baseOpacity = 1

  constructor(count = 110) {
    const rand = seeded(11)
    for (let i = 0; i < count; i++) {
      // keep a clear lane around the ship so streaks never cut through it
      let x = 0
      let y = 0
      do {
        x = (rand() - 0.5) * 30
        y = 0.15 + rand() * 6
      } while (Math.abs(x) < 3.2 && y < 2.4)
      this.seeds.push({ x, y, z: -rand() * Streaks.SPAN, len: 0.5 + rand() })
    }
    this.positions = new Float32Array(count * 6)
    const alpha = new Float32Array(count * 2)
    for (let i = 0; i < count; i++) {
      alpha[i * 2] = 0.9
      alpha[i * 2 + 1] = 0
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage))
    geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1))
    this.lines = new THREE.LineSegments(geometry, this.material)
    this.lines.frustumCulled = false
  }

  applyPalette(p: Palette): void {
    this.baseOpacity = p.streakAlpha
    setFade(this.material, p.streak, p.streakAlpha, p.additive)
  }

  update(distance: number, speed: number, intensity: number): void {
    const stretch = speed * 0.07
    this.seeds.forEach((s, i) => {
      const z = wrap(s.z + distance * 1.15, 20 - Streaks.SPAN, Streaks.SPAN)
      const o = i * 6
      this.positions[o] = s.x
      this.positions[o + 1] = s.y
      this.positions[o + 2] = z
      this.positions[o + 3] = s.x
      this.positions[o + 4] = s.y
      this.positions[o + 5] = z - stretch * s.len
    })
    this.lines.geometry.attributes['position']!.needsUpdate = true
    this.material.uniforms['uOpacity']!.value = this.baseOpacity * intensity
  }

  dispose(): void {
    this.lines.geometry.dispose()
    this.material.dispose()
  }
}

// ───────── particles ─────────

type ParticleKind = {
  count: number
  gravity: number
  /** how quickly a particle stops moving with the ship and falls back to ground speed */
  drag: number
  bounce: boolean
}

/**
 * A pool of short-lived particles. Velocity is in ship space: a particle
 * leaves with the ship's speed and drag pulls it back towards the ground's,
 * so it streams away behind.
 */
class Pool {
  readonly position: Float32Array
  readonly velocity: Float32Array
  readonly life: Float32Array
  readonly maxLife: Float32Array
  readonly size0: Float32Array
  readonly growth: Float32Array
  private cursor = 0

  constructor(readonly kind: ParticleKind) {
    this.position = new Float32Array(kind.count * 3)
    this.velocity = new Float32Array(kind.count * 3)
    this.life = new Float32Array(kind.count)
    this.maxLife = new Float32Array(kind.count)
    this.size0 = new Float32Array(kind.count)
    this.growth = new Float32Array(kind.count)
  }

  emit(at: THREE.Vector3, v: THREE.Vector3, life: number, size: number, growth: number): void {
    const i = this.cursor
    this.cursor = (this.cursor + 1) % this.kind.count
    this.position.set([at.x, at.y, at.z], i * 3)
    this.velocity.set([v.x, v.y, v.z], i * 3)
    this.life[i] = life
    this.maxLife[i] = life
    this.size0[i] = size
    this.growth[i] = growth
  }

  step(dt: number, groundSpeed: number): void {
    const { gravity, drag, bounce } = this.kind
    const k = 1 - Math.exp(-drag * dt)
    for (let i = 0; i < this.kind.count; i++) {
      if (this.life[i]! <= 0) continue
      this.life[i] = this.life[i]! - dt
      const o = i * 3
      this.velocity[o + 1] = this.velocity[o + 1]! - gravity * dt
      this.velocity[o + 2] = this.velocity[o + 2]! + (groundSpeed - this.velocity[o + 2]!) * k
      this.velocity[o] = this.velocity[o]! * (1 - k * 0.3)
      this.position[o] = this.position[o]! + this.velocity[o]! * dt
      this.position[o + 1] = this.position[o + 1]! + this.velocity[o + 1]! * dt
      this.position[o + 2] = this.position[o + 2]! + this.velocity[o + 2]! * dt
      if (bounce && this.position[o + 1]! < 0.02) {
        this.position[o + 1] = 0.02
        this.velocity[o + 1] = Math.abs(this.velocity[o + 1]!) * 0.35
      }
    }
  }
}

/** Hot sparks, drawn as short streaks along their own velocity. */
export class Sparks {
  readonly lines: THREE.LineSegments
  private readonly pool = new Pool({ count: 360, gravity: 22, drag: 2.2, bounce: true })
  private readonly material = fadeMaterial('line')
  private readonly positions: Float32Array
  private readonly alpha: Float32Array

  constructor() {
    const n = this.pool.kind.count
    this.positions = new Float32Array(n * 6)
    this.alpha = new Float32Array(n * 2)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage))
    geometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage))
    this.lines = new THREE.LineSegments(geometry, this.material)
    this.lines.frustumCulled = false
  }

  applyPalette(p: Palette): void {
    setFade(this.material, p.spark, 1, p.additive)
  }

  burst(at: THREE.Vector3, count: number, spread: number, random: () => number = Math.random): void {
    const v = new THREE.Vector3()
    for (let i = 0; i < count; i++) {
      v.set((random() - 0.5) * spread, random() * spread * 0.7, (random() - 0.2) * spread)
      this.pool.emit(at, v, 0.25 + random() * 0.45, 1, 0)
    }
  }

  step(dt: number, groundSpeed: number): void {
    this.pool.step(dt, groundSpeed)
    const { position: p, velocity: v, life, maxLife } = this.pool
    for (let i = 0; i < this.pool.kind.count; i++) {
      const o = i * 3
      const fade = life[i]! > 0 ? life[i]! / maxLife[i]! : 0
      this.positions[i * 6] = p[o]!
      this.positions[i * 6 + 1] = p[o + 1]!
      this.positions[i * 6 + 2] = p[o + 2]!
      this.positions[i * 6 + 3] = p[o]! - v[o]! * 0.025
      this.positions[i * 6 + 4] = p[o + 1]! - v[o + 1]! * 0.025
      this.positions[i * 6 + 5] = p[o + 2]! - (v[o + 2]! - groundSpeed * 0.5) * 0.025
      this.alpha[i * 2] = fade
      this.alpha[i * 2 + 1] = fade * 0.2
    }
    this.lines.geometry.attributes['position']!.needsUpdate = true
    this.lines.geometry.attributes['aAlpha']!.needsUpdate = true
  }

  dispose(): void {
    this.lines.geometry.dispose()
    this.material.dispose()
  }
}

/** Soft round puffs: smoke from a hurt engine, dust kicked off the ground. */
export class Puffs {
  readonly points: THREE.Points
  private readonly pool: Pool
  private readonly material = fadeMaterial('point')
  private readonly sizes: Float32Array
  private readonly alpha: Float32Array

  constructor(kind: ParticleKind, private readonly peakAlpha = 1) {
    this.pool = new Pool(kind)
    this.sizes = new Float32Array(kind.count)
    this.alpha = new Float32Array(kind.count)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(this.pool.position, 3).setUsage(THREE.DynamicDrawUsage))
    geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1).setUsage(THREE.DynamicDrawUsage))
    geometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage))
    this.points = new THREE.Points(geometry, this.material)
    this.points.frustumCulled = false
  }

  applyPalette(color: THREE.Color, opacity: number, additive: boolean): void {
    setFade(this.material, color, opacity, additive)
  }

  setScale(pixelsPerUnitAtOne: number): void {
    this.material.uniforms['uScale']!.value = pixelsPerUnitAtOne
  }

  emit(at: THREE.Vector3, v: THREE.Vector3, life: number, size: number, growth: number): void {
    this.pool.emit(at, v, life, size, growth)
  }

  step(dt: number, groundSpeed: number): void {
    this.pool.step(dt, groundSpeed)
    const { life, maxLife, size0, growth } = this.pool
    for (let i = 0; i < this.pool.kind.count; i++) {
      if (life[i]! <= 0) {
        this.alpha[i] = 0
        continue
      }
      const age = 1 - life[i]! / maxLife[i]!
      this.sizes[i] = size0[i]! + growth[i]! * age
      // fade in fast, out slow
      this.alpha[i] = this.peakAlpha * Math.min(1, age * 8) * (1 - age)
    }
    const attrs = this.points.geometry.attributes
    attrs['position']!.needsUpdate = true
    attrs['aSize']!.needsUpdate = true
    attrs['aAlpha']!.needsUpdate = true
  }

  dispose(): void {
    this.points.geometry.dispose()
    this.material.dispose()
  }
}

export const SMOKE: ParticleKind = { count: 260, gravity: -0.6, drag: 4, bounce: false }
export const DUST: ParticleKind = { count: 160, gravity: 1.5, drag: 6, bounce: true }

// ───────── binder and tethers ─────────

/**
 * The energy binder: a crackling arc between the two emitter bulbs, rebuilt
 * every frame. It frays and gutters as the ship takes damage.
 */
export class Binder {
  readonly group = new THREE.Group()
  private readonly core: THREE.Mesh
  private readonly halo: THREE.Mesh
  private readonly coreMaterial = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })
  private readonly haloMaterial = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })
  private readonly points = Array.from({ length: 14 }, () => new THREE.Vector3())
  private seedTime = 0

  constructor() {
    this.core = new THREE.Mesh(new THREE.BufferGeometry(), this.coreMaterial)
    this.halo = new THREE.Mesh(new THREE.BufferGeometry(), this.haloMaterial)
    this.core.renderOrder = 4
    this.halo.renderOrder = 3
    this.group.add(this.halo, this.core)
  }

  applyPalette(p: Palette): void {
    this.coreMaterial.color.copy(p.additive ? p.glowCore : p.binder)
    this.haloMaterial.color.copy(p.binder)
    for (const m of [this.coreMaterial, this.haloMaterial]) {
      m.blending = p.additive ? THREE.AdditiveBlending : THREE.NormalBlending
      m.needsUpdate = true
    }
  }

  update(from: THREE.Vector3, to: THREE.Vector3, power: number, damage: number, time: number): void {
    const visible = power > 0.03
    this.group.visible = visible
    if (!visible) return

    // re-roll the jag shape at ~30Hz: crackle, not jelly
    if (time - this.seedTime > 1 / 30 || this.seedTime > time) this.seedTime = time
    const n = this.points.length
    const amp = 0.05 + 0.25 * damage
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1)
      const p = this.points[i]!.lerpVectors(from, to, f)
      // a shallow forward bow, like something pulled through the air
      const bow = Math.sin(f * Math.PI)
      p.z -= bow * 0.35
      p.y += bow * 0.1
      if (i > 0 && i < n - 1) {
        const s = this.seedTime * 97 + i * 13.7
        p.y += Math.sin(s) * amp * bow
        p.z += Math.cos(s * 1.3) * amp * bow
      }
    }
    const curve = new THREE.CatmullRomCurve3(this.points)
    this.core.geometry.dispose()
    this.halo.geometry.dispose()
    this.core.geometry = new THREE.TubeGeometry(curve, 28, 0.035, 4, false)
    this.halo.geometry = new THREE.TubeGeometry(curve, 28, 0.14, 6, false)
    this.coreMaterial.opacity = Math.min(1, power)
    this.haloMaterial.opacity = Math.min(1, power) * 0.35
  }

  dispose(): void {
    this.core.geometry.dispose()
    this.halo.geometry.dispose()
    this.coreMaterial.dispose()
    this.haloMaterial.dispose()
  }
}

/** One cable from an engine to the pod. Sags at rest, pulls taut at speed. */
export class Tether {
  readonly mesh: THREE.Mesh
  private readonly curve = new THREE.QuadraticBezierCurve3()

  constructor() {
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry())
  }

  setMaterial(material: THREE.Material): void {
    this.mesh.material = material
  }

  update(from: THREE.Vector3, to: THREE.Vector3, speed: number, time: number, phase: number): void {
    const sag = Math.max(0.12, 0.85 - speed / 110)
    this.curve.v0.copy(from)
    this.curve.v2.copy(to)
    this.curve.v1.lerpVectors(from, to, 0.5)
    this.curve.v1.y -= sag
    this.curve.v1.x += Math.sin(time * 6.3 + phase) * 0.06
    this.mesh.geometry.dispose()
    this.mesh.geometry = new THREE.TubeGeometry(this.curve, 20, 0.03, 5, false)
  }

  dispose(): void {
    this.mesh.geometry.dispose()
  }
}
