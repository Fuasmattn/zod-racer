import * as THREE from 'three'
import { createMotion, step, trigger, BASE_SPEED, cruiseSpeed, type MotionState, type RacerEvent } from './motion'
import { buildRacer, ENGINE_SCALE, POD_TRAIL, type RacerRig, type Role, type SideKey } from './model'
import { buildBlueprint, EDGE_THRESHOLD, readTokens, type Kit, type Theme } from './blueprint'
import { Binder, DUST, Ground, Puffs, Roadside, SMOKE, Sparks, Streaks, Tether } from './effects'

export type RacerSceneOptions = {
  theme: Theme
  /** start hovering at a standstill, waiting for `launch` */
  parked?: boolean
  /** where to read the sheet's CSS colour tokens from */
  tokenSource?: Element
}

const FILL_ROLES: readonly Role[] = ['hull', 'trim', 'dark', 'glass']
// high and a little off-axis: the towed train of engines, cables and pod reads as one shape
const CAMERA_BASE = new THREE.Vector3(3.2, 4.6, 16.5)
const BASE_FOV = 52

/**
 * Owns the renderer and the frame loop. The application talks to it through
 * three verbs — trigger, setTheme, reset — and never sees three.js.
 */
export class RacerScene {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(BASE_FOV, 1, 0.1, 600)

  private readonly rig: RacerRig
  private readonly ground = new Ground()
  private readonly roadside = new Roadside()
  private readonly streaks = new Streaks()
  private readonly sparks = new Sparks()
  private readonly smoke = new Puffs(SMOKE, 1)
  private readonly dust = new Puffs(DUST, 0.8)
  private readonly binder = new Binder()
  private readonly tethers: [Tether, Tether] = [new Tether(), new Tether()]
  private readonly washes: THREE.Mesh[]
  private readonly edges: THREE.EdgesGeometry[] = []

  private kit: Kit
  private theme: Theme
  private readonly tokenSource: Element | undefined
  private readonly parkedStart: boolean

  private motion: MotionState
  private visualDistance = 0
  private reducedMotion = false
  private readonly reducedQuery: MediaQueryList | null
  private readonly onReducedChange = (e: MediaQueryListEvent) => {
    this.reducedMotion = e.matches
  }

  private readonly timer = new THREE.Timer()
  private width = 1
  private height = 1
  private running = false

  // smoothed pose state the motion core does not need to know about
  private podPos = new THREE.Vector3(0, 0.9, POD_TRAIL)
  private podVel = new THREE.Vector3()
  private pitch = 0
  private lastSpeed = 0
  private cameraX = 0
  private smokeDebt = 0
  private dustDebt = 0
  private scrapeDebt = 0
  private lastSparks = 0

  private readonly tmpA = new THREE.Vector3()
  private readonly tmpB = new THREE.Vector3()
  private readonly tmpV = new THREE.Vector3()

  constructor(canvas: HTMLCanvasElement, options: RacerSceneOptions) {
    // alpha: the canvas is a pane, not a card — on the title the ship flies
    // in front of the landscape, and an opaque background erased it in a
    // rectangle. The card the ledger needs lives on .racer-lane in CSS.
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))

    this.theme = options.theme
    this.tokenSource = options.tokenSource
    this.parkedStart = options.parked ?? false
    this.motion = createMotion({ parked: this.parkedStart })
    this.lastSpeed = this.motion.speed

    this.reducedQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null
    this.reducedMotion = this.reducedQuery?.matches ?? false
    this.reducedQuery?.addEventListener('change', this.onReducedChange)

    this.rig = buildRacer()
    this.scene.add(this.rig.root)
    // the pod swings on its own spring, so it lives in world space, not under the engines
    this.scene.add(this.rig.pod)
    for (const shadow of this.rig.shadows) this.scene.add(shadow)

    this.washes = this.rig.shadows.map((s) => {
      const wash = new THREE.Mesh(
        s.geometry,
        new THREE.MeshBasicMaterial({ map: (s.material as THREE.MeshBasicMaterial).map, transparent: true, depthWrite: false }),
      )
      wash.rotation.x = -Math.PI / 2
      wash.scale.set(1.25, 1.1, 1)
      wash.renderOrder = 1
      this.scene.add(wash)
      return wash
    })

    this.scene.add(
      this.ground.mesh,
      this.roadside.group,
      this.streaks.lines,
      this.sparks.lines,
      this.smoke.points,
      this.dust.points,
      this.binder.group,
      this.tethers[0].mesh,
      this.tethers[1].mesh,
    )

    this.inkEdges()
    this.camera.position.copy(CAMERA_BASE)
    this.kit = this.buildKit()
    this.applyKit()
  }

  // ───────── public verbs ─────────

  trigger(event: RacerEvent): void {
    this.motion = trigger(this.motion, event)
    if (event === 'hit') this.lastSparks = 0
  }

  setTheme(theme: Theme): void {
    if (theme === this.theme) return
    this.theme = theme
    const old = this.kit
    this.kit = this.buildKit()
    this.applyKit()
    old.dispose()
  }

  reset(): void {
    this.motion = createMotion({ parked: this.parkedStart })
    this.lastSpeed = this.motion.speed
  }

  snapshot(): Readonly<MotionState> {
    return this.motion
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, Math.floor(width))
    this.height = Math.max(1, Math.floor(height))
    this.renderer.setSize(this.width, this.height, false)
    this.camera.aspect = this.width / this.height
    // narrow viewports would crop the engines; back off instead
    this.camera.zoom = Math.min(1, this.camera.aspect / 1.2)
    this.camera.updateProjectionMatrix()
  }

  start(): void {
    if (this.running) return
    this.running = true
    this.timer.reset()
    this.renderer.setAnimationLoop((time) => this.frame(time))
  }

  stop(): void {
    this.running = false
    this.renderer.setAnimationLoop(null)
  }

  dispose(): void {
    this.stop()
    this.timer.dispose()
    this.reducedQuery?.removeEventListener('change', this.onReducedChange)
    this.kit.dispose()
    for (const g of this.edges) g.dispose()
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh && !(o.userData['shadow'] || this.washes.includes(o))) o.geometry.dispose()
    })
    for (const s of this.rig.shadows) {
      s.geometry.dispose()
      ;(s.material as THREE.Material).dispose()
    }
    for (const w of this.washes) (w.material as THREE.Material).dispose()
    this.ground.dispose()
    this.roadside.dispose()
    this.streaks.dispose()
    this.sparks.dispose()
    this.smoke.dispose()
    this.dust.dispose()
    this.binder.dispose()
    for (const t of this.tethers) t.dispose()
    this.renderer.dispose()
  }

  // ───────── styling ─────────

  private buildKit(): Kit {
    return buildBlueprint(this.theme, readTokens(this.theme, this.tokenSource))
  }

  /** Ink the creases of every solid part once; the kit only recolours them. */
  private inkEdges(): void {
    for (const part of [this.rig.root, this.rig.pod]) {
      part.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return
        const role = o.userData['role'] as Role | undefined
        if (!role || !FILL_ROLES.includes(role)) return
        const geometry = new THREE.EdgesGeometry(o.geometry, EDGE_THRESHOLD)
        this.edges.push(geometry)
        const lines = new THREE.LineSegments(geometry)
        o.add(lines)
        o.userData['edges'] = lines
      })
    }
  }

  private applyKit(): void {
    const kit = this.kit
    const p = kit.palette

    // no painted sky: what is behind the canvas shows through; fog still
    // dissolves distant geometry toward the paper tone it always used
    this.scene.background = null
    this.scene.fog = new THREE.Fog(p.fog, p.fogNear, p.fogFar)

    for (const part of [this.rig.root, this.rig.pod]) {
      part.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return
        const role = o.userData['role'] as Role | undefined
        const side = o.userData['side'] as SideKey | undefined
        if (!role || !side) return
        const mats = kit.sides[side]
        if (o.userData['plume']) {
          o.material = o.userData['plume'] === 'core' ? mats.plumeCore : mats.plume
          return
        }
        o.material = o.userData['pad'] ? mats.pad : mats[role]
        const lines = o.userData['edges'] as THREE.LineSegments | undefined
        if (lines) lines.material = mats.edge
      })
    }

    for (const tether of this.tethers) tether.setMaterial(kit.cable)

    for (const shadow of this.rig.shadows) {
      const m = shadow.material as THREE.MeshBasicMaterial
      m.color.copy(p.shadow)
      m.opacity = p.shadowAlpha
    }
    for (const wash of this.washes) {
      const m = wash.material as THREE.MeshBasicMaterial
      m.color.copy(p.wash)
      m.blending = p.additive ? THREE.AdditiveBlending : THREE.NormalBlending
      m.needsUpdate = true
    }

    this.ground.applyPalette(p)
    this.roadside.apply(p, kit.stakeMaterial)
    this.streaks.applyPalette(p)
    this.sparks.applyPalette(p)
    this.smoke.applyPalette(p.smoke, p.smokeAlpha, false)
    this.dust.applyPalette(p.dust, p.dustAlpha, false)
    this.binder.applyPalette(p)
  }

  // ───────── frame ─────────

  private frame(time: number): void {
    this.timer.update(time)
    const dt = Math.min(this.timer.getDelta(), 0.1)
    if (dt <= 0) return
    this.motion = step(this.motion, dt)
    const m = this.motion
    const reduced = this.reducedMotion

    // reduced motion keeps the story (glow, damage, power) but slows the world
    const flow = reduced ? 0.3 : 1
    const frameDistance = m.speed * dt * flow
    this.visualDistance += frameDistance
    const speedRatio = m.speed / BASE_SPEED

    this.poseShip(dt, reduced)
    this.dressShip(dt)
    this.updateWorld(dt, frameDistance, speedRatio, flow)
    this.updateCamera(dt, reduced, speedRatio)

    this.renderer.render(this.scene, this.camera)
  }

  private poseShip(dt: number, reduced: boolean): void {
    const m = this.motion
    const t = m.time
    const weave = reduced ? 0.25 : 1
    const power = (m.engineL + m.engineR) / 2
    const speedRatio = m.speed / BASE_SPEED

    // a slow slalom: the line a pilot takes, not a sine wave you can see
    const x = (Math.sin(t * 0.55) * 1.3 + Math.sin(t * 1.37 + 1) * 0.35) * weave * Math.min(1, speedRatio)
    const dx = (0.55 * Math.cos(t * 0.55) * 1.3 + 1.37 * Math.cos(t * 1.37 + 1) * 0.35) * weave * Math.min(1, speedRatio)

    const accel = (m.speed - this.lastSpeed) / dt
    this.lastSpeed = m.speed
    this.pitch += (THREE.MathUtils.clamp(accel * 0.0025, -0.09, 0.09) - this.pitch) * (1 - Math.exp(-5 * dt))

    const root = this.rig.root
    root.position.set(x, 0, -m.surge * 1.8)
    root.rotation.set(this.pitch, -dx * 0.05 + m.yaw, -dx * 0.16 + m.roll)

    const scrapeRattle = m.scrape > 0 && !reduced ? m.scrape * 0.035 : 0
    this.rig.engines.forEach((engine, i) => {
      const phase = i * 2.1
      const hit = (engine.side === 'L' ? -1 : 1) === m.hitSide
      // sinceHit is Infinity before the first hit, and sin(Infinity) is NaN
      const jolt =
        hit && !reduced && m.sinceHit < 2 ? Math.exp(-m.sinceHit * 5) * Math.sin(m.sinceHit * 32) * 0.18 : 0
      const bob = Math.sin(t * 2.4 + phase) * 0.05 * Math.max(0.3, power)
      const buzz = reduced ? 0 : Math.sin(t * 37 + phase * 5) * 0.012 * speedRatio
      engine.group.position.y = m.altitude + 0.56 * ENGINE_SCALE + bob + buzz + jolt + (Math.random() - 0.5) * scrapeRattle
      engine.group.rotation.z = Math.sin(t * 3.1 + phase) * 0.03 + jolt * 0.8
      engine.group.rotation.x = Math.sin(t * 1.9 + phase) * 0.012
      engine.fan.rotation.z += dt * (8 + 45 * (engine.side === 'L' ? m.engineL : m.engineR))
      for (const flap of engine.flaps) flap.rotation.x = -m.flaps * 0.85
    })

    // pod: towed on a spring, so it swings wide in the turns and lags the surge
    root.updateMatrixWorld()
    const target = this.tmpA.set(x * 0.75 - dx * 0.35, m.altitude + 0.42, POD_TRAIL - m.surge * 1.2)
    const k = 22
    const c = 7
    this.podVel.x += (k * (target.x - this.podPos.x) - c * this.podVel.x) * dt
    this.podVel.y += (k * 2 * (target.y - this.podPos.y) - c * 1.4 * this.podVel.y) * dt
    this.podVel.z += (k * (target.z - this.podPos.z) - c * this.podVel.z) * dt
    this.podPos.addScaledVector(this.podVel, dt)
    this.podPos.y = Math.max(0.42, this.podPos.y)
    const pod = this.rig.pod
    pod.position.copy(this.podPos)
    pod.position.y += Math.sin(t * 2.9 + 4) * 0.03 + (Math.random() - 0.5) * scrapeRattle
    const toEngines = Math.atan2(root.position.x - this.podPos.x, this.podPos.z - root.position.z)
    pod.rotation.set(this.pitch * 0.6, -toEngines * 0.9, -this.podVel.x * 0.07 + m.roll * 0.4)
    pod.updateMatrixWorld()
  }

  private dressShip(dt: number): void {
    const m = this.motion
    const p = this.kit.palette
    const t = m.time

    this.rig.engines.forEach((engine, i) => {
      const side = engine.side
      const power = side === 'L' ? m.engineL : m.engineR
      const mats = this.kit.sides[side]
      const hit = (side === 'L' ? -1 : 1) === m.hitSide

      // exhaust: longer with speed and power, and it flutters
      const flutter = 1 + 0.08 * Math.sin(t * 61 + i * 3)
      const length = (0.8 + m.speed * 0.026) * Math.pow(Math.max(power, 0), 1.3) * flutter
      engine.plume.scale.set(flutter, flutter, Math.max(0.001, length))
      engine.plumeCore.scale.set(1, 1, Math.max(0.001, length * 0.55))
      engine.plume.visible = engine.plumeCore.visible = power > 0.02
      mats.plume.uniforms['uIntensity']!.value = Math.min(1.6, power)
      mats.plumeCore.uniforms['uIntensity']!.value = Math.min(1.6, power)

      // an unlit nozzle is ink, not black
      mats.glow.color.copy(mats.dark.color).lerp(p.glow, THREE.MathUtils.clamp(power, 0, 1))

      mats.pad.opacity = 0.55 * THREE.MathUtils.clamp(power, 0, 1.2) * (0.75 + 0.25 * Math.sin(t * 9 + i))

      // damage: the struck engine runs hot in red pencil; the other one a little
      const flash = m.sinceHit < 0.25 && hit ? 1 - m.sinceHit / 0.25 : 0
      const heat = Math.min(1, m.damage * (hit ? 1 : 0.35) + flash)
      // pushed hard towards red: halfway between blue and red is a muddy purple
      const tint = THREE.MathUtils.smoothstep(heat, 0.05, 0.45)
      mats.trim.color.copy(mats.restTrim).lerp(p.fail, tint)
      mats.edge.color.copy(mats.restEdge).lerp(p.fail, tint)

      // smoke pours from the hurt engine; the healthy one only wisps when badly damaged
      engine.group.localToWorld(this.tmpA.copy(engine.nozzle))
      const rate = (hit ? 55 : 12) * Math.max(0, m.damage - (hit ? 0 : 0.5))
      this.smokeDebt += rate * dt
      while (this.smokeDebt >= 1) {
        this.smokeDebt -= 1
        this.tmpV.set((Math.random() - 0.5) * 0.6, 0.8 + Math.random() * 0.6, m.speed * 0.2)
        this.smoke.emit(this.tmpA, this.tmpV, 0.6 + Math.random() * 0.5, 0.35, 1.1 + m.damage * 1.2)
      }

      // sparks off the struck engine at the moment of impact
      if (hit && m.sparks > 0.05 && this.lastSparks === 0) {
        engine.group.localToWorld(this.tmpB.set((side === 'L' ? 1 : -1) * 0.4, 0.2, -0.4))
        this.sparks.burst(this.tmpB, 70, 18)
      }
    })
    if (m.sparks > 0.05) this.lastSparks = 1

    // scraping the ground: sparks off the pod belly and the engine bottoms
    if (m.scrape > 0) {
      this.scrapeDebt += m.scrape * 260 * dt
      while (this.scrapeDebt >= 1) {
        this.scrapeDebt -= 1
        const source = Math.random()
        if (source < 0.4) {
          this.tmpA.set(this.rig.pod.position.x + (Math.random() - 0.5) * 1.2, 0.05, this.rig.pod.position.z)
        } else {
          const engine = this.rig.engines[source < 0.7 ? 0 : 1]
          engine.group.localToWorld(this.tmpA.set(0, -0.5, 0.6 + Math.random()))
          this.tmpA.y = 0.05
        }
        this.sparks.burst(this.tmpA, 1, 9)
      }
    }

    // binder between the two bulbs
    this.rig.engines[0].group.localToWorld(this.tmpA.copy(this.rig.engines[0].binderTip))
    this.rig.engines[1].group.localToWorld(this.tmpB.copy(this.rig.engines[1].binderTip))
    this.binder.update(this.tmpA, this.tmpB, m.binder, m.damage, t)

    // tethers
    this.rig.engines.forEach((engine, i) => {
      engine.group.localToWorld(this.tmpA.copy(engine.tetherAnchor))
      this.rig.pod.localToWorld(this.tmpB.copy(this.rig.podAnchors[i]!))
      this.tethers[i]!.update(this.tmpA, this.tmpB, m.speed, t, i * 1.7)
    })
  }

  private updateWorld(dt: number, frameDistance: number, speedRatio: number, flow: number): void {
    const m = this.motion
    const p = this.kit.palette
    const groundSpeed = m.speed * flow

    this.ground.update(this.visualDistance, frameDistance)
    this.roadside.update(this.visualDistance)
    this.streaks.update(this.visualDistance, m.speed * flow, THREE.MathUtils.clamp((speedRatio - 0.25) * 1.2, 0, 1.4))
    this.sparks.step(dt, groundSpeed)
    this.smoke.step(dt, groundSpeed)

    // dust kicked up by the repulsors, heavier the closer to the ground
    const lowness = THREE.MathUtils.clamp(1.4 - m.altitude, 0, 1.4)
    this.dustDebt += speedRatio * lowness * 45 * dt
    while (this.dustDebt >= 1) {
      this.dustDebt -= 1
      const engine = this.rig.engines[Math.random() < 0.5 ? 0 : 1]
      engine.group.localToWorld(this.tmpA.set((Math.random() - 0.5) * 0.8, 0, 1 + Math.random() * 2))
      this.tmpA.y = 0.05
      this.tmpV.set((Math.random() - 0.5) * 3, 0.5 + Math.random() * 1.5, m.speed * 0.5)
      this.dust.emit(this.tmpA, this.tmpV, 0.3 + Math.random() * 0.4, 0.05, 0.22)
    }
    this.dust.step(dt, groundSpeed)

    // shadows and repulsor wash under each engine and the pod
    const anchors = [this.rig.engines[0].group, this.rig.engines[1].group, this.rig.pod]
    anchors.forEach((anchor, i) => {
      anchor.getWorldPosition(this.tmpA)
      const height = Math.max(0, this.tmpA.y - 0.5)
      const shadow = this.rig.shadows[i]!
      shadow.position.set(this.tmpA.x, 0.012, this.tmpA.z + 0.3)
      ;(shadow.material as THREE.MeshBasicMaterial).opacity = p.shadowAlpha * THREE.MathUtils.clamp(1.3 - height * 0.6, 0.2, 1.3)
      const wash = this.washes[i]!
      wash.position.set(this.tmpA.x, 0.014, this.tmpA.z + 0.3)
      const power = i === 0 ? m.engineL : i === 1 ? m.engineR : (m.engineL + m.engineR) / 2
      ;(wash.material as THREE.MeshBasicMaterial).opacity =
        p.washAlpha * THREE.MathUtils.clamp(power, 0, 1.4) * THREE.MathUtils.clamp(1.4 - height * 0.5, 0, 1)
    })
  }

  private updateCamera(dt: number, reduced: boolean, speedRatio: number): void {
    const m = this.motion
    const t = m.time
    const root = this.rig.root

    this.cameraX += (root.position.x * 0.45 - this.cameraX) * (1 - Math.exp(-2.5 * dt))

    const shake = reduced ? 0 : m.shake * 0.2 + 0.012 * Math.min(speedRatio, 2)
    this.camera.position.set(
      CAMERA_BASE.x + this.cameraX + Math.sin(t * 47) * Math.cos(t * 29) * shake,
      CAMERA_BASE.y + Math.sin(t * 53 + 1) * shake * 0.7 - m.fovKick * (reduced ? 0 : 0.25),
      CAMERA_BASE.z + m.surge * (reduced ? 0 : 0.8),
    )
    this.camera.lookAt(this.cameraX * 0.6 + root.position.x * 0.25 + 0.6, 0.9, root.position.z + 0.5)
    if (!reduced) this.camera.rotation.z += m.roll * 0.08

    const cruise = cruiseSpeed(0, 0)
    const fov =
      BASE_FOV +
      THREE.MathUtils.clamp((m.speed / cruise - 1) * 9, -6, 10) +
      (reduced ? 0 : m.fovKick * 13)
    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov = fov
      this.camera.updateProjectionMatrix()
    }

    // keep puff sizes in world units as the lens changes
    const pxPerUnit = (this.height * this.renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2))
    this.smoke.setScale(pxPerUnit)
    this.dust.setScale(pxPerUnit)
  }
}
