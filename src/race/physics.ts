/**
 * The physical canyon and the ship that races down it, in Rapier.
 *
 * The engine pair is one rigid body: two capsules, the engines, held apart by
 * the binder. It floats on repulsors (spring forces read off downward rays),
 * thrusts along its heading, grips sideways a little less than fully so it
 * drifts, and turns by having its yaw rate steered. It only rotates about the
 * vertical: pitch and roll are drawn from the repulsor readings, not
 * simulated, so a hard hit can spin the ship but never flip it.
 *
 * The pod is its own light body, towed on two ropes. It swings wide in the
 * bends and slams into rocks on its own; its hits count too.
 *
 * Everything the world is made of — floor, walls, rocks, arches — is static.
 * This module knows nothing about timing, damage or the clock: it reports how
 * hard the ship hit something, and the rules decide what that costs.
 */

import RAPIER from '@dimforge/rapier3d-compat'
import { archBoxes, rockPoints } from './shapes'
import { END_STATION, ITEMS, centreX, headingAt, wallHeight, widthAt } from './course'

/** physics runs at a fixed 120 Hz, whatever the display does */
export const STEP = 1 / 120

export const GRAVITY = 30
/** repulsor spring: rest length, stiffness and damping, per unit mass */
const HOVER_REST = 2.15
const HOVER_K = 60
const HOVER_C = 8
/** forward acceleration at full (1.0) thrust */
export const THRUST = 55
/** drag: quadratic plus a little linear, per unit mass — cruise settles near 85 m/s */
const DRAG_Q = 0.00702
const DRAG_L = 0.05
/** how hard sideways slip is killed, per second */
const GRIP = 7
const BRAKE_GRIP = 11
/** yaw rate at full lock, rad/s */
export const YAW_RATE = 1.15
const BRAKE_YAW = 1.35
const YAW_RESPONSE = 10

const POD_HOVER_REST = 0.85 + GRAVITY / HOVER_K
const POD_GRIP = 2.4
/** the pod is pushed back if it swings closer than this behind the engines */
const POD_MIN_TRAIL = 6.4

export const ENGINE_X = 1.75
const ENGINE_RADIUS = 0.75
const ENGINE_HALF = 2.65
const RAY_POINTS: readonly (readonly [number, number])[] = [
  [-ENGINE_X, -2.4],
  [ENGINE_X, -2.4],
  [-ENGINE_X, 2.4],
  [ENGINE_X, 2.4],
]
const SHIP_ANCHORS = [
  { x: -ENGINE_X, y: -0.49, z: 2.87 },
  { x: ENGINE_X, y: -0.49, z: 2.87 },
] as const
const POD_ANCHORS = [
  { x: -0.425, y: 0.04, z: -0.81 },
  { x: 0.425, y: 0.04, z: -0.81 },
] as const
const ROPE = 4.8
const POD_HALF = { x: 0.7, y: 0.32, z: 1.1 }
/** where the pod sits behind the engines when the ropes are taut */
export const POD_OFFSET = 8.29

// collision groups: the ship and the pod hit the world, never each other
const G_WORLD = 0x0001
const G_SHIP = 0x0002
const G_POD = 0x0004
const groups = (member: number, filter: number) => (member << 16) | filter

export type Controls = {
  /** fraction of cruise thrust, from the rules */
  thrust: number
  /** -1 left … 1 right */
  steer: number
  brake: boolean
}

export type Part = 'L' | 'R' | 'pod'

export type StepReport = {
  /**
   * velocity change from contacts this step, m/s. The pod's contacts are
   * measured against the whole ship's mass: a pod that snags and yanks the
   * ship to a stop is a crash, a pod brushing a wall is not.
   */
  impact: number
  /** which part took the worst of it */
  part: Part | null
}

/** A flat, reusable picture of the ship: everything the game reads each step. */
export type ShipState = {
  x: number
  y: number
  z: number
  heading: number
  vx: number
  vy: number
  vz: number
  /** along the heading, m/s */
  speed: number
  /** across the heading, m/s, + to the right */
  slip: number
  yawRate: number
  podX: number
  podY: number
  podZ: number
  podVx: number
  podVz: number
  /** repulsor ray lengths: front-left, front-right, back-left, back-right */
  hover: [number, number, number, number]
}

export function createShipState(): ShipState {
  return {
    x: 0,
    y: 0,
    z: 0,
    heading: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    speed: 0,
    slip: 0,
    yawRate: 0,
    podX: 0,
    podY: 0,
    podZ: 0,
    podVx: 0,
    podVz: 0,
    hover: [HOVER_REST, HOVER_REST, HOVER_REST, HOVER_REST],
  }
}

let ready: Promise<void> | null = null
/** Load the WASM once; every world after the first is free. */
export function loadPhysics(): Promise<void> {
  ready ??= RAPIER.init()
  return ready
}

const yRotation = (h: number) => ({ x: 0, y: Math.sin(h / 2), z: 0, w: Math.cos(h / 2) })

export class RaceWorld {
  private readonly world: RAPIER.World
  private readonly events = new RAPIER.EventQueue(true)
  private readonly ship: RAPIER.RigidBody
  private readonly pod: RAPIER.RigidBody
  private readonly parts = new Map<number, Part>()
  private readonly shipMass: number
  private readonly podMass: number
  private readonly ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 })
  private readonly hover: [number, number, number, number] = [HOVER_REST, HOVER_REST, HOVER_REST, HOVER_REST]

  /** Build the world. Call `loadPhysics()` first. */
  constructor() {
    this.world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 })
    this.world.timestep = STEP
    this.buildCanyon()

    this.ship = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setLinearDamping(0)
        .setAngularDamping(2)
        .enabledRotations(false, true, false)
        .setCcdEnabled(true)
        .setCanSleep(false),
    )
    const sideways = { x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }
    for (const [part, x] of [
      ['L', -ENGINE_X],
      ['R', ENGINE_X],
    ] as const) {
      const collider = this.world.createCollider(
        RAPIER.ColliderDesc.capsule(ENGINE_HALF, ENGINE_RADIUS)
          .setTranslation(x, 0, 0)
          .setRotation(sideways)
          .setDensity(1)
          .setFriction(0.15)
          .setRestitution(0.25)
          .setCollisionGroups(groups(G_SHIP, G_WORLD))
          .setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS)
          .setContactForceEventThreshold(0),
        this.ship,
      )
      this.parts.set(collider.handle, part)
    }

    this.pod = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setLinearDamping(0).lockRotations().setCcdEnabled(true).setCanSleep(false),
    )
    const podCollider = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(POD_HALF.x, POD_HALF.y, POD_HALF.z)
        .setDensity(0.3)
        .setFriction(0.2)
        .setRestitution(0.3)
        .setCollisionGroups(groups(G_POD, G_WORLD))
        .setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS)
        .setContactForceEventThreshold(0),
      this.pod,
    )
    this.parts.set(podCollider.handle, 'pod')

    for (let i = 0; i < 2; i++) {
      this.world.createImpulseJoint(RAPIER.JointData.rope(ROPE, SHIP_ANCHORS[i]!, POD_ANCHORS[i]!), this.ship, this.pod, true)
    }

    this.shipMass = this.ship.mass()
    this.podMass = this.pod.mass()
  }

  private buildCanyon(): void {
    const world = this.world
    const fixed = (desc: RAPIER.ColliderDesc) =>
      world.createCollider(desc.setCollisionGroups(groups(G_WORLD, G_SHIP | G_POD)).setFriction(0.2).setRestitution(0.2))

    // the floor
    fixed(RAPIER.ColliderDesc.cuboid(400, 1, 3500).setTranslation(0, -1, -3000))

    // the walls: one long vertical strip per side, following the centreline
    const from = -200
    const to = END_STATION + 30
    const stride = 6
    const rows = Math.ceil((to - from) / stride) + 1
    for (const side of [-1, 1] as const) {
      const vertices = new Float32Array(rows * 2 * 3)
      const indices = new Uint32Array((rows - 1) * 6)
      for (let i = 0; i < rows; i++) {
        const s = from + i * stride
        const x = centreX(s) + (side * widthAt(s)) / 2
        vertices.set([x, -2, -s, x, 60, -s], i * 6)
        if (i < rows - 1) {
          const a = i * 2
          // wound so the normals face into the canyon: with internal-edge fixing the mesh is one-sided
          indices.set(side < 0 ? [a, a + 2, a + 1, a + 1, a + 2, a + 3] : [a, a + 1, a + 2, a + 1, a + 3, a + 2], i * 6)
        }
      }
      fixed(RAPIER.ColliderDesc.trimesh(vertices, indices, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES))
    }

    // a wall across each end, so nobody leaves
    fixed(RAPIER.ColliderDesc.cuboid(80, 40, 2).setTranslation(0, 40, -(END_STATION + 2)))
    fixed(RAPIER.ColliderDesc.cuboid(80, 40, 2).setTranslation(0, 40, 202))

    for (const item of ITEMS) {
      if (item.kind === 'rock') {
        const hull = RAPIER.ColliderDesc.convexHull(rockPoints(item))
        if (hull) fixed(hull.setTranslation(item.x, 0, -item.s))
      } else if (item.kind === 'arch') {
        const h = headingAt(item.s)
        const w = widthAt(item.s)
        const c = centreX(item.s)
        const height = Math.min(wallHeight(item.s, -1), wallHeight(item.s, 1)) + 2
        const right = { x: Math.cos(h), z: -Math.sin(h) }
        for (const box of archBoxes(item.gap, item.clearance, c - w / 2 - item.x, c + w / 2 - item.x, height)) {
          fixed(
            RAPIER.ColliderDesc.cuboid(box.hx, box.hy, box.hz)
              .setTranslation(item.x + right.x * box.cx, box.cy, -item.s + right.z * box.cx)
              .setRotation(yRotation(h)),
          )
        }
      }
    }
  }

  /** Put the ship down at a station, pointing down the canyon (plus `turn`), at rest. */
  place(station: number, lateral = 0, turn = 0): void {
    const h = headingAt(station) + turn
    const x = centreX(station) + lateral
    const z = -station
    const y = HOVER_REST - GRAVITY / HOVER_K
    this.ship.setTranslation({ x, y, z }, true)
    this.ship.setRotation(yRotation(h), true)
    this.ship.setLinvel({ x: 0, y: 0, z: 0 }, true)
    this.ship.setAngvel({ x: 0, y: 0, z: 0 }, true)
    // the pod sits behind, along the heading
    this.pod.setTranslation({ x: x + Math.sin(h) * POD_OFFSET, y: 0.85, z: z + Math.cos(h) * POD_OFFSET }, true)
    this.pod.setLinvel({ x: 0, y: 0, z: 0 }, true)
    this.hover.fill(HOVER_REST)
  }

  step(controls: Controls): StepReport {
    const ship = this.ship
    const pod = this.pod
    const m = this.shipMass
    const pm = this.podMass

    const q = ship.rotation()
    const h = 2 * Math.atan2(q.y, q.w)
    const fx = -Math.sin(h)
    const fz = -Math.cos(h)
    const rx = Math.cos(h)
    const rz = -Math.sin(h)

    const p = ship.translation()
    const v = ship.linvel()
    const speed = Math.hypot(v.x, v.z)
    const along = v.x * fx + v.z * fz
    const slip = v.x * rx + v.z * rz

    // repulsors: four rays, one spring on the mean
    let sum = 0
    let hits = 0
    for (let i = 0; i < RAY_POINTS.length; i++) {
      const [lx, lz] = RAY_POINTS[i]!
      // local +z is behind the ship: (sin h, 0, cos h)
      const d = this.castDown(p.x + lx * rx - lz * fx, p.y, p.z + lx * rz - lz * fz, HOVER_REST * 1.8)
      this.hover[i] = d
      if (d < HOVER_REST * 1.8) {
        sum += d
        hits++
      }
    }
    let fy = 0
    if (hits > 0) fy = Math.max(0, HOVER_K * (HOVER_REST - sum / hits) - HOVER_C * v.y)

    const drag = (DRAG_Q * speed + DRAG_L) * (controls.brake ? 2.2 : 1)
    const thrust = THRUST * controls.thrust * (controls.brake ? 0.3 : 1)
    const grip = controls.brake ? BRAKE_GRIP : GRIP
    ship.resetForces(true)
    ship.addForce(
      {
        x: m * (fx * thrust - v.x * drag - rx * slip * grip),
        y: m * fy,
        z: m * (fz * thrust - v.z * drag - rz * slip * grip),
      },
      true,
    )

    // steering: chase a yaw rate, gentler at a crawl so the ship cannot spin on the spot
    const grip01 = Math.min(1, Math.max(0.3, Math.abs(along) / 15))
    const target = -controls.steer * YAW_RATE * grip01 * (controls.brake ? BRAKE_YAW : 1)
    const w = ship.angvel()
    ship.setAngvel({ x: 0, y: w.y + (target - w.y) * (1 - Math.exp(-YAW_RESPONSE * STEP)), z: 0 }, true)

    // the pod: its own repulsor, the same air, a little grip, and kept clear of the engines
    const pp = pod.translation()
    const pv = pod.linvel()
    const podSpeed = Math.hypot(pv.x, pv.z)
    const podDrag = (DRAG_Q * podSpeed + DRAG_L) * (controls.brake ? 2.2 : 1)
    const podSlip = pv.x * rx + pv.z * rz
    const pd = this.castDown(pp.x, pp.y, pp.z, POD_HOVER_REST * 1.8)
    const podLift = pd < POD_HOVER_REST * 1.8 ? Math.max(0, HOVER_K * (POD_HOVER_REST - pd) - HOVER_C * pv.y) : 0
    const behind = (pp.x - p.x) * -fx + (pp.z - p.z) * -fz
    const closing = (pv.x - v.x) * -fx + (pv.z - v.z) * -fz
    const shove = behind < POD_MIN_TRAIL ? 60 * (POD_MIN_TRAIL - behind) - 6 * closing : 0
    pod.resetForces(true)
    pod.addForce(
      {
        x: pm * (-pv.x * podDrag - rx * podSlip * POD_GRIP - fx * shove),
        y: pm * podLift,
        z: pm * (-pv.z * podDrag - rz * podSlip * POD_GRIP - fz * shove),
      },
      true,
    )

    this.world.step(this.events)

    // contact forces → velocity change, per body
    let shipForce = 0
    let podForce = 0
    let worst: Part | null = null
    let worstForce = 0
    this.events.drainContactForceEvents((event) => {
      const part = this.parts.get(event.collider1()) ?? this.parts.get(event.collider2())
      if (!part) return
      const force = event.totalForceMagnitude()
      if (part === 'pod') podForce += force
      else shipForce += force
      if (force > worstForce) {
        worstForce = force
        worst = part
      }
    })
    const impact = (shipForce / m + podForce / (m + pm)) * STEP
    return { impact, part: impact > 0 ? worst : null }
  }

  private castDown(x: number, y: number, z: number, max: number): number {
    this.ray.origin = { x, y, z }
    const hit = this.world.castRay(
      this.ray,
      max,
      true,
      RAPIER.QueryFilterFlags.ONLY_FIXED | RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
    )
    return hit ? hit.timeOfImpact : max
  }

  /** Copy the current pose and motion into `out`. */
  read(out: ShipState): ShipState {
    const p = this.ship.translation()
    const v = this.ship.linvel()
    const q = this.ship.rotation()
    const h = 2 * Math.atan2(q.y, q.w)
    const pp = this.pod.translation()
    const pv = this.pod.linvel()
    out.x = p.x
    out.y = p.y
    out.z = p.z
    out.heading = h
    out.vx = v.x
    out.vy = v.y
    out.vz = v.z
    out.speed = -v.x * Math.sin(h) - v.z * Math.cos(h)
    out.slip = v.x * Math.cos(h) - v.z * Math.sin(h)
    out.yawRate = this.ship.angvel().y
    out.podX = pp.x
    out.podY = pp.y
    out.podZ = pp.z
    out.podVx = pv.x
    out.podVz = pv.z
    for (let i = 0; i < 4; i++) out.hover[i] = this.hover[i]!
    return out
  }

  dispose(): void {
    this.events.free()
    this.world.free()
  }
}
