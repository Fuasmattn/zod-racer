import * as THREE from 'three'
import { buildRacer, type RacerRig, type Role, type SideKey } from '../racer/model'
import { buildBlueprint, EDGE_THRESHOLD, readTokens, type Kit, type Palette, type Theme, type Tokens } from '../racer/blueprint'
import { Binder, DUST, Ground, Puffs, SMOKE, Sparks, Streaks, Tether } from '../racer/effects'
import { Canyon } from './canyon'
import { CHECKPOINTS } from './course'
import type { Part } from './physics'
import type { GameEvent, RaceSession } from './session'

export type RaceSceneOptions = {
  theme: Theme
  /** where to read the sheet's CSS colour tokens from */
  tokenSource?: Element
}

/** what the scene needs to know about the controls this frame, beyond the session */
export type Drive = {
  /** engine output, as the rules computed it: 0 off, 1 cruise, ~1.5 boosting */
  power: number
  boosting: boolean
  braking: boolean
}

const FILL_ROLES: readonly Role[] = ['hull', 'trim', 'dark', 'glass']
const BASE_FOV = 60
const FOG_NEAR = 50
const FOG_FAR = 300
const BLINK_S = 0.9

const lerpAngle = (a: number, b: number, t: number) => {
  let d = b - a
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return a + d * t
}

/**
 * Draws a race. Owns the renderer, the canyon, the ZR-1 and every effect, and
 * poses them all from the session's interpolated physics state each frame.
 * Never steps the simulation and never decides anything: it only shows.
 */
export class RaceScene {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(BASE_FOV, 1, 0.1, 2600)

  private readonly rig: RacerRig
  private readonly canyon = new Canyon()
  private readonly ground = new Ground()
  private readonly streaks = new Streaks(140)
  private readonly sparks = new Sparks()
  private readonly smoke = new Puffs(SMOKE, 1)
  private readonly dust = new Puffs(DUST, 0.8)
  private readonly binder = new Binder()
  private readonly tethers: [Tether, Tether] = [new Tether(), new Tether()]
  private readonly washes: THREE.Mesh[]
  private readonly edges: THREE.EdgesGeometry[] = []

  private kit: Kit
  private tokens: Tokens
  private theme: Theme
  private readonly tokenSource: Element | undefined
  private reducedMotion = false

  private width = 1
  private height = 1
  private time = 0

  // camera and pose smoothing
  private camYaw = 0
  private readonly camPos = new THREE.Vector3()
  private cameraSnapped = false
  private shake = 0
  private fovKick = 0
  private lastSpeed = 0
  private pitch = 0
  private bank = 0
  private brakeFlaps = 0
  private hitSide: Part | null = null
  private sinceHit = 10
  private blink = 0
  private wreckSpin = 0

  // particle emission debts, so rates hold at any frame rate
  private smokeDebt = 0
  private dustDebt = 0
  private scrapeDebt = 0

  private readonly ship = new THREE.Vector3()
  private readonly pod = new THREE.Vector3()
  private readonly tmpA = new THREE.Vector3()
  private readonly tmpB = new THREE.Vector3()
  private readonly tmpV = new THREE.Vector3()

  constructor(canvas: HTMLCanvasElement, options: RaceSceneOptions) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.theme = options.theme
    this.tokenSource = options.tokenSource
    this.reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

    this.rig = buildRacer()
    this.scene.add(this.rig.root)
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

    this.ground.mesh.scale.set(1.2, 1, 2.4)
    this.scene.add(
      this.ground.mesh,
      this.canyon.group,
      this.canyon.skyline,
      this.streaks.lines,
      this.sparks.lines,
      this.smoke.points,
      this.dust.points,
      this.binder.group,
      this.tethers[0].mesh,
      this.tethers[1].mesh,
    )

    this.inkEdges()
    this.tokens = readTokens(this.theme, this.tokenSource)
    this.kit = buildBlueprint(this.theme, this.tokens)
    this.applyKit()
  }

  // ───────── public ─────────

  setTheme(theme: Theme): void {
    if (theme === this.theme) return
    this.theme = theme
    const old = this.kit
    this.tokens = readTokens(theme, this.tokenSource)
    this.kit = buildBlueprint(theme, this.tokens)
    this.applyKit()
    old.dispose()
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, Math.floor(width))
    this.height = Math.max(1, Math.floor(height))
    this.renderer.setSize(this.width, this.height, false)
    this.camera.aspect = this.width / this.height
    this.camera.updateProjectionMatrix()
  }

  /** Snap the camera behind the ship, for the start and after a respawn. */
  snapCamera(): void {
    this.cameraSnapped = false
  }

  frame(session: RaceSession, dt: number, drive: Drive, events: readonly GameEvent[]): void {
    this.time += dt
    this.pose(session)
    for (const e of events) this.onEvent(e, session)
    this.dress(session, dt, drive)
    this.updateWorld(session, dt)
    this.updateCamera(session, dt, drive)
    this.renderer.render(this.scene, this.camera)
  }

  dispose(): void {
    this.kit.dispose()
    for (const g of this.edges) g.dispose()
    for (const part of [this.rig.root, this.rig.pod]) {
      part.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose()
      })
    }
    for (const s of this.rig.shadows) {
      s.geometry.dispose()
      ;(s.material as THREE.Material).dispose()
    }
    for (const w of this.washes) (w.material as THREE.Material).dispose()
    this.canyon.dispose()
    this.ground.dispose()
    this.streaks.dispose()
    this.sparks.dispose()
    this.smoke.dispose()
    this.dust.dispose()
    this.binder.dispose()
    for (const t of this.tethers) t.dispose()
    this.renderer.dispose()
  }

  // ───────── styling ─────────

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

  private palette(): Palette {
    return { ...this.kit.palette, fogNear: FOG_NEAR, fogFar: FOG_FAR }
  }

  private applyKit(): void {
    const kit = this.kit
    const p = this.palette()
    this.scene.background = p.background
    this.scene.fog = new THREE.Fog(p.fog, FOG_NEAR, FOG_FAR)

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
    this.streaks.applyPalette(p)
    this.sparks.applyPalette(p)
    this.smoke.applyPalette(p.smoke, p.smokeAlpha, false)
    this.dust.applyPalette(p.dust, p.dustAlpha, false)
    this.binder.applyPalette(p)
    this.canyon.apply(this.tokens, p, FOG_NEAR, FOG_FAR)
  }

  // ───────── events ─────────

  private onEvent(e: GameEvent, session: RaceSession): void {
    const reduced = this.reducedMotion
    switch (e.type) {
      case 'impact': {
        if (e.dv < 3) return
        this.hitSide = e.part
        this.sinceHit = 0
        this.shake = Math.min(1.4, this.shake + (reduced ? 0 : e.dv / 45))
        this.partPosition(e.part, this.tmpA)
        this.sparks.burst(this.tmpA, Math.min(120, Math.round(e.dv * 2.2)), 10 + Math.min(20, e.dv * 0.4))
        return
      }
      case 'wreck': {
        this.shake = reduced ? 0 : 1.6
        this.sparks.burst(this.ship, 220, 30)
        for (let i = 0; i < 50; i++) {
          this.tmpA.set(this.ship.x + (Math.random() - 0.5) * 4, this.ship.y + Math.random(), this.ship.z + (Math.random() - 0.5) * 5)
          this.tmpV.set((Math.random() - 0.5) * 8, 2 + Math.random() * 5, (Math.random() - 0.5) * 8)
          this.smoke.emit(this.tmpA, this.tmpV, 1.4 + Math.random() * 1.6, 0.8, 3 + Math.random() * 3)
        }
        return
      }
      case 'respawn':
        this.blink = BLINK_S
        this.wreckSpin = 0
        this.cameraSnapped = false
        return
      case 'checkpoint':
        this.canyon.flashGate(e.index)
        return
      case 'finish':
        this.canyon.flashGate(CHECKPOINTS.length)
        return
      case 'pad':
        this.fovKick = reduced ? 0 : 1
        return
      case 'go':
        this.fovKick = reduced ? 0 : 0.6
        return
      default:
        void session
    }
  }

  private partPosition(part: Part, out: THREE.Vector3): THREE.Vector3 {
    if (part === 'pod') return out.copy(this.rig.pod.position)
    const engine = this.rig.engines[part === 'L' ? 0 : 1]
    return engine.group.localToWorld(out.set(part === 'L' ? -0.5 : 0.5, 0, -0.6))
  }

  // ───────── pose ─────────

  private pose(session: RaceSession): void {
    const a = session.prev
    const b = session.curr
    const t = session.alpha
    this.ship.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t)
    this.pod.set(a.podX + (b.podX - a.podX) * t, a.podY + (b.podY - a.podY) * t, a.podZ + (b.podZ - a.podZ) * t)
  }

  private dress(session: RaceSession, dt: number, drive: Drive): void {
    const c = session.curr
    const p = this.kit.palette
    const reduced = this.reducedMotion
    const t = this.time
    const heading = lerpAngle(session.prev.heading, c.heading, session.alpha)
    const speed = c.speed
    const speedRatio = Math.max(0, speed) / 85
    const damage = session.race.damage
    const wrecked = session.wreckedFor !== null
    this.sinceHit += dt

    // attitude: bank into the turn, pitch with the repulsors and the throttle
    const accel = (speed - this.lastSpeed) / Math.max(dt, 1e-3)
    this.lastSpeed = speed
    const k = 1 - Math.exp(-6 * dt)
    const targetBank = -session.steer * 0.42 * Math.min(1, speedRatio * 1.4) - c.slip * 0.012
    this.bank += (targetBank - this.bank) * k
    const front = (c.hover[0] + c.hover[1]) / 2
    const back = (c.hover[2] + c.hover[3]) / 2
    const terrain = Math.atan2(front - back, 4.8)
    this.pitch += (THREE.MathUtils.clamp(accel * 0.002, -0.08, 0.08) + terrain - this.pitch) * k
    this.brakeFlaps += ((drive.braking ? 1 : 0) - this.brakeFlaps) * (1 - Math.exp(-10 * dt))

    if (wrecked) this.wreckSpin += dt * 3
    const tumble = wrecked ? Math.sin(this.wreckSpin * 4) * 0.25 : 0

    const root = this.rig.root
    root.position.copy(this.ship)
    root.rotation.set(this.pitch + tumble * 0.4, heading, this.bank + tumble, 'YXZ')

    // after a respawn the ship blinks back in, the arcade way
    if (this.blink > 0) this.blink = Math.max(0, this.blink - dt)
    const visible = this.blink <= 0 || Math.floor(this.blink * 14) % 2 === 0
    root.visible = visible
    this.rig.pod.visible = visible

    const power = wrecked ? 0 : drive.power
    const overheated = session.race.overheated
    const sputter = overheated && !wrecked ? (Math.random() < 0.15 ? 0.35 : 0.03) : 0
    const engineOut = Math.max(power, sputter)
    const scrape = session.contact > 0 && !reduced ? Math.min(1, session.contact / 400) * 0.06 : 0

    this.rig.engines.forEach((engine, i) => {
      const phase = i * 2.1
      const side: Part = engine.side
      const hit = this.hitSide === side
      const jolt = hit && !reduced && this.sinceHit < 2 ? Math.exp(-this.sinceHit * 5) * Math.sin(this.sinceHit * 32) * 0.18 : 0
      const bob = Math.sin(t * 2.4 + phase) * 0.05 * Math.max(0.3, engineOut)
      const buzz = reduced ? 0 : Math.sin(t * 37 + phase * 5) * 0.014 * speedRatio
      engine.group.position.y = bob + buzz + jolt + (Math.random() - 0.5) * scrape
      engine.group.rotation.z = Math.sin(t * 3.1 + phase) * 0.03 + jolt * 0.8
      engine.group.rotation.x = Math.sin(t * 1.9 + phase) * 0.012
      engine.fan.rotation.z += dt * (8 + 45 * engineOut)
      for (const flap of engine.flaps) flap.rotation.x = -this.brakeFlaps * 0.85
    })
    root.updateMatrixWorld()

    // the pod: where the physics says, turned to face the engines it is towed by
    const pod = this.rig.pod
    pod.position.copy(this.pod)
    pod.position.y += Math.sin(t * 2.9 + 4) * 0.03 + (Math.random() - 0.5) * scrape
    const toX = this.ship.x - this.pod.x
    const toZ = this.ship.z - this.pod.z
    const podYaw = Math.atan2(-toX, -toZ)
    const rightX = Math.cos(podYaw)
    const rightZ = -Math.sin(podYaw)
    const podSlip = c.podVx * rightX + c.podVz * rightZ
    pod.rotation.set(this.pitch * 0.6, podYaw, THREE.MathUtils.clamp(-podSlip * 0.03, -0.5, 0.5) + tumble, 'YXZ')
    pod.updateMatrixWorld()

    // engines: plumes, glow, damage
    this.rig.engines.forEach((engine, i) => {
      const side: Part = engine.side
      const mats = this.kit.sides[engine.side]
      const hit = this.hitSide === side
      const flutter = 1 + 0.08 * Math.sin(t * 61 + i * 3)
      const length = (0.8 + Math.max(0, speed) * 0.026) * Math.pow(engineOut, 1.3) * flutter * (drive.boosting ? 1.35 : 1)
      engine.plume.scale.set(flutter, flutter, Math.max(0.001, length))
      engine.plumeCore.scale.set(1, 1, Math.max(0.001, length * (drive.boosting ? 0.8 : 0.55)))
      engine.plume.visible = engine.plumeCore.visible = engineOut > 0.02
      mats.plume.uniforms['uIntensity']!.value = Math.min(1.6, engineOut)
      mats.plumeCore.uniforms['uIntensity']!.value = Math.min(1.6, engineOut * (drive.boosting ? 1.3 : 1))
      mats.glow.color.copy(mats.dark.color).lerp(overheated ? p.fail : p.glow, THREE.MathUtils.clamp(overheated ? 0.6 : engineOut, 0, 1))
      mats.pad.opacity = wrecked ? 0 : 0.55 * (0.75 + 0.25 * Math.sin(t * 9 + i))

      const flash = this.sinceHit < 0.25 && hit ? 1 - this.sinceHit / 0.25 : 0
      const heat = Math.min(1, damage * (hit ? 1 : 0.45) + flash + (overheated ? 0.5 : 0))
      const tint = THREE.MathUtils.smoothstep(heat, 0.05, 0.45)
      mats.trim.color.copy(mats.restTrim).lerp(p.fail, tint)
      mats.edge.color.copy(mats.restEdge).lerp(p.fail, tint)

      // smoke: a hurt engine trails it, a stalled one coughs it, a wreck pours it
      engine.group.localToWorld(this.tmpA.copy(engine.nozzle))
      const rate = wrecked ? 70 : (overheated ? 30 : 0) + (hit ? 55 : 14) * Math.max(0, damage - (hit ? 0.15 : 0.5))
      this.smokeDebt += rate * dt
      while (this.smokeDebt >= 1) {
        this.smokeDebt -= 1
        this.tmpV.set(c.vx * 0.4 + (Math.random() - 0.5) * 1.5, 0.8 + Math.random() * 0.8, c.vz * 0.4 + (Math.random() - 0.5) * 1.5)
        this.smoke.emit(this.tmpA, this.tmpV, 0.7 + Math.random() * 0.6, 0.35, 1.2 + damage * 1.4)
      }
    })
    const podMats = this.kit.sides.pod
    const podHot = this.hitSide === 'pod' ? Math.min(1, damage + (this.sinceHit < 0.25 ? 1 - this.sinceHit / 0.25 : 0)) : damage * 0.3
    const podTint = THREE.MathUtils.smoothstep(podHot, 0.05, 0.45)
    podMats.trim.color.copy(podMats.restTrim).lerp(p.fail, podTint)
    podMats.edge.color.copy(podMats.restEdge).lerp(p.fail, podTint)
    podMats.pad.opacity = wrecked ? 0 : 0.5

    // grinding along something: a steady spray from whatever is touching
    if (session.contact > 0 && session.contactPart) {
      this.scrapeDebt += Math.min(400, session.contact * 0.5) * dt
      this.partPosition(session.contactPart, this.tmpB)
      while (this.scrapeDebt >= 1) {
        this.scrapeDebt -= 1
        this.sparks.burst(this.tmpB, 1, 12)
      }
    }

    // binder and tethers
    this.rig.engines[0].group.localToWorld(this.tmpA.copy(this.rig.engines[0].binderTip))
    this.rig.engines[1].group.localToWorld(this.tmpB.copy(this.rig.engines[1].binderTip))
    this.binder.update(this.tmpA, this.tmpB, wrecked ? 0 : Math.max(0.25, Math.min(1, engineOut + 0.2)), damage, t)
    this.rig.engines.forEach((engine, i) => {
      engine.group.localToWorld(this.tmpA.copy(engine.tetherAnchor))
      pod.localToWorld(this.tmpB.copy(this.rig.podAnchors[i]!))
      this.tethers[i]!.update(this.tmpA, this.tmpB, Math.max(0, speed), t, i * 1.7)
    })
  }

  private updateWorld(session: RaceSession, dt: number): void {
    const c = session.curr
    const p = this.kit.palette
    const speed = Math.max(0, c.speed)
    const speedRatio = speed / 85

    this.canyon.update(dt, this.time, this.camera.position)
    this.ground.mesh.position.set(this.camera.position.x, 0, this.camera.position.z - 380)
    this.ground.update(0, speed * dt * 0.6)

    // streaks ride with the ship
    this.streaks.lines.position.copy(this.ship).setY(0)
    this.streaks.lines.rotation.set(0, this.rig.root.rotation.y, 0)
    this.streaks.update(session.station, speed, THREE.MathUtils.clamp((speedRatio - 0.35) * 1.3 + this.fovKick * 0.5, 0, 1.5))

    this.sparks.step(dt, 0)
    this.smoke.step(dt, 0)

    // dust off the repulsors, thrown back and out
    if (session.wreckedFor === null) {
      this.dustDebt += speedRatio * 55 * dt
      while (this.dustDebt >= 1) {
        this.dustDebt -= 1
        const engine = this.rig.engines[Math.random() < 0.5 ? 0 : 1]
        engine.group.localToWorld(this.tmpA.set((Math.random() - 0.5) * 0.8, 0, 1 + Math.random() * 2))
        this.tmpA.y = 0.05
        this.tmpV.set(c.vx * 0.55 + (Math.random() - 0.5) * 4, 0.5 + Math.random() * 1.6, c.vz * 0.55 + (Math.random() - 0.5) * 4)
        this.dust.emit(this.tmpA, this.tmpV, 0.35 + Math.random() * 0.4, 0.06, 0.3)
      }
    }
    this.dust.step(dt, 0)

    // shadows and repulsor wash on the floor
    const anchors = [this.rig.engines[0].group, this.rig.engines[1].group, this.rig.pod]
    anchors.forEach((anchor, i) => {
      anchor.getWorldPosition(this.tmpA)
      const height = Math.max(0, this.tmpA.y - 0.5)
      const shadow = this.rig.shadows[i]!
      shadow.position.set(this.tmpA.x, 0.012, this.tmpA.z)
      shadow.rotation.set(-Math.PI / 2, 0, this.rig.root.rotation.y)
      shadow.visible = this.rig.root.visible
      ;(shadow.material as THREE.MeshBasicMaterial).opacity = p.shadowAlpha * THREE.MathUtils.clamp(1.3 - height * 0.5, 0.2, 1.3)
      const wash = this.washes[i]!
      wash.position.set(this.tmpA.x, 0.014, this.tmpA.z)
      wash.rotation.set(-Math.PI / 2, 0, this.rig.root.rotation.y)
      ;(wash.material as THREE.MeshBasicMaterial).opacity =
        session.wreckedFor === null ? p.washAlpha * THREE.MathUtils.clamp(1.4 - height * 0.45, 0, 1) : 0
    })
  }

  private updateCamera(session: RaceSession, dt: number, drive: Drive): void {
    const c = session.curr
    const reduced = this.reducedMotion
    const speed = Math.max(0, c.speed)
    const heading = this.rig.root.rotation.y

    // the camera swings behind on its own lag, so turns read as turns
    const distance = 12.5 + speed * 0.028
    const height = 3.9 + speed * 0.008
    if (!this.cameraSnapped) {
      this.camYaw = heading
    } else {
      this.camYaw = lerpAngle(this.camYaw, heading, 1 - Math.exp(-4.5 * dt))
    }
    const fx = -Math.sin(this.camYaw)
    const fz = -Math.cos(this.camYaw)
    this.tmpA.set(this.ship.x - fx * distance, this.ship.y + height, this.ship.z - fz * distance)
    if (!this.cameraSnapped) {
      this.camPos.copy(this.tmpA)
      this.cameraSnapped = true
    } else {
      this.camPos.lerp(this.tmpA, 1 - Math.exp(-12 * dt))
    }

    this.shake = Math.max(0, this.shake - dt * 2.2)
    this.fovKick = Math.max(0, this.fovKick - dt * 1.6)
    const buzz = reduced ? 0 : 0.015 * Math.min(1.5, speed / 85) + (drive.boosting ? 0.02 : 0)
    const amount = this.shake * 0.35 + buzz
    const t = this.time
    this.camera.position.set(
      this.camPos.x + Math.sin(t * 47) * Math.cos(t * 29) * amount,
      this.camPos.y + Math.sin(t * 53 + 1) * amount * 0.7,
      this.camPos.z + Math.cos(t * 41 + 2) * amount * 0.5,
    )
    const hx = -Math.sin(heading)
    const hz = -Math.cos(heading)
    this.camera.lookAt(this.ship.x + hx * 14, this.ship.y + 1.1, this.ship.z + hz * 14)
    if (!reduced) this.camera.rotateZ(this.bank * 0.12)

    const fov =
      BASE_FOV +
      THREE.MathUtils.clamp((speed - 30) / 80, 0, 1.2) * 13 +
      (reduced ? 0 : this.fovKick * 9 + (drive.boosting ? 4 : 0))
    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov += (fov - this.camera.fov) * (1 - Math.exp(-6 * dt))
      this.camera.updateProjectionMatrix()
    }
    const pxPerUnit = (this.height * this.renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2))
    this.smoke.setScale(pxPerUnit)
    this.dust.setScale(pxPerUnit)
  }
}
