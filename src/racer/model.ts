import * as THREE from 'three'

/**
 * The ZR-1, built from code rather than loaded from a file.
 *
 * Layout borrows the zodracer idea — two oversized engines out front, a small
 * cockpit pod towed behind on cables, an energy binder arcing between the
 * engine noses — but every part here is its own design.
 *
 * Forward is -Z. The engines sit around the origin; the pod trails at +Z,
 * between them and the camera.
 *
 * Every mesh carries `userData.role` (and `userData.side` for engine parts),
 * which is all the blueprint kit needs to dress the ship: it never reaches
 * into the geometry, it only maps roles to materials.
 */

export type Role = 'hull' | 'trim' | 'dark' | 'glass' | 'glow' | 'cable'
export type SideKey = 'L' | 'R' | 'pod'

export const ENGINE_LENGTH = 4.4
export const ENGINE_SPREAD = 1.75
export const POD_TRAIL = 8.2
/** the engines are drawn oversized against the pod, the way the genre demands */
export const ENGINE_SCALE = 1.35

export type EngineRig = {
  side: 'L' | 'R'
  /** moves with the engine; animate this */
  group: THREE.Group
  /** binder emitter tip, in engine space */
  binderTip: THREE.Vector3
  /** cable anchor, in engine space */
  tetherAnchor: THREE.Vector3
  /** centre of the exhaust nozzle, in engine space */
  nozzle: THREE.Vector3
  flaps: THREE.Group[]
  plume: THREE.Mesh
  plumeCore: THREE.Mesh
  nozzleGlow: THREE.Mesh
  hoverPad: THREE.Mesh
  fan: THREE.Group
}

export type RacerRig = {
  root: THREE.Group
  engines: [EngineRig, EngineRig]
  pod: THREE.Group
  podAnchors: [THREE.Vector3, THREE.Vector3]
  podPad: THREE.Mesh
  /** shadows on the ground, positioned by the scene every frame */
  shadows: THREE.Mesh[]
}

function tag<T extends THREE.Object3D>(object: T, role: Role, side: SideKey): T {
  object.userData['role'] = role
  object.userData['side'] = side
  return object
}

function mesh(geometry: THREE.BufferGeometry, role: Role, side: SideKey): THREE.Mesh {
  return tag(new THREE.Mesh(geometry), role, side)
}

/** A lathe turned around Z, nose at -Z. Profile points are (radius, distance from nose). */
function turned(profile: [number, number][], segments: number): THREE.BufferGeometry {
  const points = profile.map(([r, y]) => new THREE.Vector2(r, y))
  const length = profile[profile.length - 1]![1]
  const geometry = new THREE.LatheGeometry(points, segments)
  geometry.rotateX(Math.PI / 2)
  geometry.translate(0, 0, -length / 2)
  // Lathe starts its seam on +X; turn it so a flat faces straight down, which
  // reads as engineered rather than rolled.
  geometry.rotateZ(Math.PI / segments)
  return geometry
}

/** A flat fin from a 2D outline drawn as (back along Z, up along Y). */
function fin(outline: [number, number][], thickness: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(z, y)))
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false })
  geometry.rotateY(-Math.PI / 2)
  geometry.translate(thickness / 2, 0, 0)
  return geometry
}

/** Exhaust plume: an open cone, base at the origin, pointing back along +Z, length 1. */
function plumeGeometry(radius: number): THREE.BufferGeometry {
  const geometry = new THREE.ConeGeometry(radius, 1, 16, 1, true)
  geometry.rotateX(Math.PI / 2)
  geometry.translate(0, 0, 0.5)
  return geometry
}

const ENGINE_PROFILE: [number, number][] = [
  [0.4, 0],
  [0.47, 0.06],
  [0.53, 0.32],
  [0.56, 0.9],
  [0.55, 1.7],
  [0.52, 2.5],
  [0.47, 3.2],
  [0.39, 3.75],
  [0.33, 4.0],
  [0.36, 4.2],
  [0.38, ENGINE_LENGTH],
]

/** Radius of the engine at a distance from the nose, read off the profile. */
function engineRadius(y: number): number {
  for (let i = 1; i < ENGINE_PROFILE.length; i++) {
    const [r1, y1] = ENGINE_PROFILE[i]!
    const [r0, y0] = ENGINE_PROFILE[i - 1]!
    if (y <= y1) return r0 + ((y - y0) / (y1 - y0)) * (r1 - r0)
  }
  return ENGINE_PROFILE[ENGINE_PROFILE.length - 1]![0]
}

function buildEngine(side: 'L' | 'R'): EngineRig {
  const group = new THREE.Group()
  group.name = `engine${side}`
  const nose = -ENGINE_LENGTH / 2
  const tail = ENGINE_LENGTH / 2
  // +1 for the right engine; "inward" is towards the other engine
  const outward = side === 'R' ? 1 : -1

  group.add(mesh(turned(ENGINE_PROFILE, 12), 'hull', side))

  // intake: a dark throat with a turbine you can just see turning
  const throat = mesh(new THREE.CircleGeometry(0.4, 12), 'dark', side)
  throat.position.z = nose + 0.14
  throat.rotation.y = Math.PI
  group.add(throat)

  const fan = new THREE.Group()
  fan.position.z = nose + 0.18
  const spinner = mesh(new THREE.ConeGeometry(0.12, 0.3, 8), 'trim', side)
  spinner.rotation.x = -Math.PI / 2
  fan.add(spinner)
  for (let i = 0; i < 6; i++) {
    const blade = mesh(new THREE.BoxGeometry(0.06, 0.34, 0.02), 'hull', side)
    blade.position.y = 0.2
    const arm = new THREE.Group()
    arm.rotation.z = (i / 6) * Math.PI * 2
    blade.rotation.y = 0.5
    arm.add(blade)
    fan.add(arm)
  }
  group.add(fan)

  // vertical splitter across the intake — the engine's face
  const splitter = mesh(new THREE.BoxGeometry(0.05, 0.86, 0.5), 'trim', side)
  splitter.position.z = nose + 0.12
  group.add(splitter)

  // reinforcing ribs; the middle one carries the livery band
  for (const [y, role] of [
    [0.95, 'trim'],
    [1.25, 'trim'],
    [2.45, 'hull'],
  ] as const) {
    const ring = mesh(new THREE.TorusGeometry(engineRadius(y) + 0.015, 0.04, 6, 12), role, side)
    ring.position.z = nose + y
    ring.rotation.z = Math.PI / 12
    group.add(ring)
  }

  // air brakes: four petals hinged at their front edge, folded flush in cruise
  const flaps: THREE.Group[] = []
  for (let i = 0; i < 4; i++) {
    const around = new THREE.Group()
    around.rotation.z = Math.PI / 4 + (i * Math.PI) / 2
    const hinge = new THREE.Group()
    hinge.position.set(0, engineRadius(0.45) + 0.02, nose + 0.45)
    const petal = mesh(new THREE.BoxGeometry(0.3, 0.025, 0.95), 'trim', side)
    petal.position.z = 0.475
    hinge.add(petal)
    around.add(hinge)
    group.add(around)
    flaps.push(hinge)
  }

  // vent strakes along the flank
  for (let i = 0; i < 3; i++) {
    const strake = mesh(new THREE.BoxGeometry(0.04, 0.05, 0.55), 'dark', side)
    strake.position.set(outward * (engineRadius(2.0) - 0.01), 0.12 - i * 0.12, nose + 2.0 + i * 0.12)
    group.add(strake)
  }

  // stabilisers: one tall dorsal fin, one canted outboard
  const dorsal = mesh(
    fin(
      [
        [0, 0],
        [1.1, 0],
        [1.25, 0.62],
        [0.85, 0.66],
      ],
      0.05,
    ),
    'trim',
    side,
  )
  dorsal.position.set(0, engineRadius(3.1) - 0.04, nose + 2.95)
  group.add(dorsal)

  const outboard = mesh(
    fin(
      [
        [0, 0],
        [0.9, 0],
        [1.05, 0.46],
        [0.75, 0.5],
      ],
      0.045,
    ),
    'hull',
    side,
  )
  outboard.position.set(outward * (engineRadius(3.2) - 0.05), -0.05, nose + 3.05)
  outboard.rotation.z = -outward * (Math.PI / 2 - 0.35)
  group.add(outboard)

  // nozzle: a ring, a glowing face, and the plume that stretches with speed
  const lip = mesh(new THREE.TorusGeometry(0.37, 0.05, 6, 16), 'dark', side)
  lip.position.z = tail
  group.add(lip)

  const nozzleGlow = mesh(new THREE.CircleGeometry(0.33, 16), 'glow', side)
  nozzleGlow.position.z = tail - 0.02
  group.add(nozzleGlow)

  const plume = tag(new THREE.Mesh(plumeGeometry(0.31)), 'glow', side)
  plume.userData['plume'] = 'outer'
  plume.position.z = tail
  plume.renderOrder = 2
  group.add(plume)
  const plumeCore = tag(new THREE.Mesh(plumeGeometry(0.16)), 'glow', side)
  plumeCore.userData['plume'] = 'core'
  plumeCore.position.z = tail
  plumeCore.renderOrder = 3
  group.add(plumeCore)

  // binder emitter: a short boom off the inboard flank with a bulb on the end
  const inward = -outward
  const boomLength = 0.42
  const boomZ = nose + 0.75
  const boom = mesh(new THREE.CylinderGeometry(0.035, 0.05, boomLength, 6), 'dark', side)
  boom.rotation.z = Math.PI / 2
  boom.position.set(inward * (engineRadius(0.75) + boomLength / 2 - 0.04), 0.05, boomZ)
  group.add(boom)
  const binderTip = new THREE.Vector3(inward * (engineRadius(0.75) + boomLength), 0.05, boomZ)
  const bulb = mesh(new THREE.IcosahedronGeometry(0.085, 0), 'glow', side)
  bulb.position.copy(binderTip)
  group.add(bulb)

  // underside repulsor pad — the reason it floats
  const hoverPad = mesh(new THREE.PlaneGeometry(0.5, 2.2), 'glow', side)
  hoverPad.userData['pad'] = true
  hoverPad.rotation.x = Math.PI / 2
  hoverPad.position.set(0, -engineRadius(1.5) - 0.02, nose + 1.6)
  group.add(hoverPad)

  const tetherAnchor = new THREE.Vector3(0, -0.36, tail - 0.35)
  const anchorLug = mesh(new THREE.BoxGeometry(0.12, 0.14, 0.2), 'dark', side)
  anchorLug.position.copy(tetherAnchor).add(new THREE.Vector3(0, 0.04, 0))
  group.add(anchorLug)

  group.position.x = outward * ENGINE_SPREAD
  group.scale.set(ENGINE_SCALE, ENGINE_SCALE, ENGINE_SCALE * 1.15)

  return {
    side,
    group,
    binderTip,
    tetherAnchor,
    nozzle: new THREE.Vector3(0, 0, tail),
    flaps,
    plume,
    plumeCore,
    nozzleGlow,
    hoverPad,
    fan,
  }
}

function buildPod(): { pod: THREE.Group; anchors: [THREE.Vector3, THREE.Vector3]; pad: THREE.Mesh } {
  const pod = new THREE.Group()
  pod.name = 'pod'

  const length = 2.6
  const tub = mesh(
    turned(
      [
        [0.04, 0],
        [0.32, 0.22],
        [0.6, 0.7],
        [0.7, 1.35],
        [0.62, 2.0],
        [0.38, 2.45],
        [0.06, length],
      ],
      6,
    ),
    'hull',
    'pod',
  )
  tub.scale.set(1.2, 0.62, 1)
  pod.add(tub)

  // a low, swept canopy
  const canopyGeometry = new THREE.SphereGeometry(0.42, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2)
  const canopy = mesh(canopyGeometry, 'glass', 'pod')
  canopy.scale.set(1.0, 0.75, 1.75)
  canopy.position.set(0, 0.28, -0.25)
  pod.add(canopy)

  // a stripe down the spine
  const spine = mesh(new THREE.BoxGeometry(0.16, 0.05, 1.3), 'trim', 'pod')
  spine.position.set(0, 0.42, 0.55)
  pod.add(spine)

  const tail = mesh(
    fin(
      [
        [0, 0],
        [0.8, 0],
        [0.95, 0.55],
        [0.65, 0.58],
      ],
      0.05,
    ),
    'trim',
    'pod',
  )
  tail.position.set(0, 0.3, 0.35)
  pod.add(tail)

  // stubby side pods with intakes
  for (const dir of [-1, 1]) {
    const sponson = mesh(new THREE.BoxGeometry(0.22, 0.2, 0.9), 'hull', 'pod')
    sponson.position.set(dir * 0.82, -0.02, 0.15)
    pod.add(sponson)
    const scoop = mesh(new THREE.BoxGeometry(0.16, 0.12, 0.04), 'dark', 'pod')
    scoop.position.set(dir * 0.82, -0.02, -0.31)
    pod.add(scoop)
  }

  const pad = mesh(new THREE.PlaneGeometry(0.7, 1.4), 'glow', 'pod')
  pad.userData['pad'] = true
  pad.rotation.x = Math.PI / 2
  pad.position.set(0, -0.44, 0.1)
  pod.add(pad)

  const anchors: [THREE.Vector3, THREE.Vector3] = [
    new THREE.Vector3(-0.5, 0.05, -length / 2 + 0.35),
    new THREE.Vector3(0.5, 0.05, -length / 2 + 0.35),
  ]
  return { pod, anchors, pad }
}

let shadowTexture: THREE.Texture | null = null
function softDisc(): THREE.Texture {
  if (shadowTexture) return shadowTexture
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  shadowTexture = new THREE.CanvasTexture(canvas)
  return shadowTexture
}

export function buildRacer(): RacerRig {
  const root = new THREE.Group()
  root.name = 'zr-1'

  const engines: [EngineRig, EngineRig] = [buildEngine('L'), buildEngine('R')]
  for (const engine of engines) root.add(engine.group)

  const { pod, anchors, pad } = buildPod()
  pod.position.z = POD_TRAIL
  pod.scale.setScalar(0.85)
  root.add(pod)

  const shadows = [
    [1.1, 4.6],
    [1.1, 4.6],
    [1.7, 2.8],
  ].map(([w, l]) => {
    const material = new THREE.MeshBasicMaterial({
      map: softDisc(),
      transparent: true,
      depthWrite: false,
      opacity: 0.4,
    })
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(w, l), material)
    shadow.userData['shadow'] = true
    shadow.rotation.x = -Math.PI / 2
    shadow.renderOrder = 1
    return shadow
  })

  return { root, engines, pod, podAnchors: anchors, podPad: pad, shadows }
}

export { softDisc }
