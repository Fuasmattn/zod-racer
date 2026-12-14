import * as THREE from 'three'
import type { Role, SideKey } from './model'

/**
 * How the ZR-1 is drawn: as a blueprint, in the sheet's own inks. Flat fills,
 * ink edges, the drafting grid as ground, red pencil for damage.
 *
 * Colours come from the sheet's CSS tokens at the moment the kit is built, so
 * the racer follows the light/dark theme like everything else on the page. The
 * kit only maps mesh roles to materials and sets up the world's palette; it
 * never touches geometry.
 *
 * Toon and cinematic styles were built alongside this one on the /lab bench
 * and dropped in favour of it (see commit b4650bb if they are ever wanted).
 */

export type Theme = 'light' | 'dark'

export type Tokens = {
  paper: THREE.Color
  grid: THREE.Color
  rule: THREE.Color
  surface: THREE.Color
  ink: THREE.Color
  inkMid: THREE.Color
  inkDim: THREE.Color
  pass: THREE.Color
  fail: THREE.Color
}

// Mirrors :root and [data-theme='dark'] in src/index.css, for when the
// document has no styles to read (tests, or a canvas used outside the app).
const FALLBACK: Record<Theme, Record<keyof Tokens, string>> = {
  light: {
    paper: '#e9eef2',
    grid: '#dde7ee',
    rule: '#afc4d2',
    surface: '#fbfdfe',
    ink: '#123a5a',
    inkMid: '#52799a',
    inkDim: '#90acc2',
    pass: '#15618f',
    fail: '#b4293b',
  },
  dark: {
    paper: '#102a3d',
    grid: '#17384f',
    rule: '#2a5876',
    surface: '#0a1e2d',
    ink: '#dae7f0',
    inkMid: '#8aaac2',
    inkDim: '#5b7e99',
    pass: '#5ba8d8',
    fail: '#e8707f',
  },
}

const CSS_NAME: Record<keyof Tokens, string> = {
  paper: '--paper',
  grid: '--grid',
  rule: '--rule',
  surface: '--surface',
  ink: '--ink',
  inkMid: '--ink-mid',
  inkDim: '--ink-dim',
  pass: '--pass',
  fail: '--fail',
}

export function readTokens(theme: Theme, element?: Element): Tokens {
  const computed =
    element && typeof getComputedStyle === 'function' ? getComputedStyle(element) : null
  const out = {} as Tokens
  for (const key of Object.keys(CSS_NAME) as (keyof Tokens)[]) {
    const fromCss = computed?.getPropertyValue(CSS_NAME[key]).trim()
    out[key] = new THREE.Color(fromCss || FALLBACK[theme][key])
  }
  return out
}

/** Creased edges sharper than this many degrees are inked. */
export const EDGE_THRESHOLD = 24

/** Materials one engine (or the pod) is dressed in. Each side owns its own, so damage can tint one engine. */
export type SideMaterials = Record<Role, THREE.MeshBasicMaterial> & {
  edge: THREE.LineBasicMaterial
  plume: THREE.ShaderMaterial
  plumeCore: THREE.ShaderMaterial
  pad: THREE.MeshBasicMaterial
  /** resting colours, so damage tint can lerp away from them and back */
  restTrim: THREE.Color
  restEdge: THREE.Color
}

export type Palette = {
  background: THREE.Color
  fog: THREE.Color
  fogNear: number
  fogFar: number
  groundBg: THREE.Color
  gridMinor: THREE.Color
  gridMajor: THREE.Color
  gridMinorAlpha: number
  gridMajorAlpha: number
  gridMinorStep: number
  gridMajorStep: number
  /** light comes off dark paper additively; on light paper glow is painted on */
  additive: boolean
  glow: THREE.Color
  glowCore: THREE.Color
  fail: THREE.Color
  spark: THREE.Color
  smoke: THREE.Color
  smokeAlpha: number
  streak: THREE.Color
  streakAlpha: number
  /** grit kicked up off the ground by the repulsors */
  dust: THREE.Color
  dustAlpha: number
  binder: THREE.Color
  shadow: THREE.Color
  shadowAlpha: number
  wash: THREE.Color
  washAlpha: number
  stakeBand: THREE.Color
}

export type Kit = {
  palette: Palette
  sides: Record<SideKey, SideMaterials>
  /** shared by every tether */
  cable: THREE.MeshBasicMaterial
  stakeMaterial: THREE.MeshBasicMaterial
  dispose: () => void
}

const PLUME_VERTEX = /* glsl */ `
  varying float vZ;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vZ = position.z;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`

const PLUME_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  uniform float uAdditive;
  varying float vZ;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    float along = pow(1.0 - clamp(vZ, 0.0, 1.0), 1.7);
    float rim = pow(abs(dot(normalize(vNormal), normalize(vView))), 1.4);
    float a = clamp(along * rim * uIntensity, 0.0, 1.0);
    if (uAdditive > 0.5) {
      gl_FragColor = vec4(uColor * a, 1.0);
    } else {
      gl_FragColor = vec4(uColor, a);
    }
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

function plumeMaterial(color: THREE.Color, additive: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: color.clone() },
      uIntensity: { value: 1 },
      uAdditive: { value: additive ? 1 : 0 },
    },
    vertexShader: PLUME_VERTEX,
    fragmentShader: PLUME_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  })
}

export function buildBlueprint(theme: Theme, t: Tokens): Kit {
  const dark = theme === 'dark'
  const palette: Palette = {
    background: t.paper.clone(),
    fog: t.paper.clone(),
    fogNear: 40,
    fogFar: 170,
    groundBg: t.paper.clone(),
    gridMinor: t.rule.clone(),
    gridMajor: t.inkDim.clone(),
    gridMinorAlpha: 0.55,
    gridMajorAlpha: 0.75,
    gridMinorStep: 2,
    gridMajorStep: 16,
    additive: dark,
    glow: t.pass.clone(),
    glowCore: dark ? new THREE.Color('#e6f4ff') : t.pass.clone().lerp(t.surface, 0.55),
    fail: t.fail.clone(),
    spark: t.fail.clone(),
    smoke: t.inkMid.clone(),
    smokeAlpha: 0.35,
    streak: t.inkDim.clone(),
    streakAlpha: 0.7,
    dust: t.inkMid.clone(),
    dustAlpha: 0.45,
    binder: t.pass.clone(),
    shadow: t.ink.clone(),
    shadowAlpha: 0.16,
    wash: t.pass.clone(),
    washAlpha: dark ? 0.35 : 0.14,
    stakeBand: t.pass.clone(),
  }

  const fill = t.surface.clone().lerp(t.paper, 0.35)
  // Fills sit a hair behind their own ink edges so the lines draw cleanly on top.
  const flat = (color: THREE.Color) =>
    new THREE.MeshBasicMaterial({ color, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })

  const side = (): SideMaterials => {
    const edge = new THREE.LineBasicMaterial({ color: t.ink.clone() })
    const trim = flat(t.pass.clone().lerp(fill, 0.78))
    return {
      hull: flat(fill.clone()),
      trim,
      dark: flat(t.ink.clone().lerp(fill, 0.55)),
      glass: flat(t.pass.clone().lerp(fill, 0.6)),
      glow: new THREE.MeshBasicMaterial({ color: t.pass.clone() }),
      cable: new THREE.MeshBasicMaterial({ color: t.ink.clone() }),
      edge,
      plume: plumeMaterial(t.pass, dark),
      plumeCore: plumeMaterial(palette.glowCore, dark),
      pad: new THREE.MeshBasicMaterial({
        color: t.pass.clone(),
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
      restTrim: trim.color.clone(),
      restEdge: edge.color.clone(),
    }
  }

  const sides = { L: side(), R: side(), pod: side() }
  const cable = new THREE.MeshBasicMaterial({ color: t.ink.clone() })
  const stakeMaterial = new THREE.MeshBasicMaterial({ color: t.ink.clone() })

  return {
    palette,
    sides,
    cable,
    stakeMaterial,
    dispose: () => {
      for (const materials of Object.values(sides)) {
        for (const value of Object.values(materials)) {
          if (value instanceof THREE.Material) value.dispose()
        }
      }
      cable.dispose()
      stakeMaterial.dispose()
    },
  }
}
