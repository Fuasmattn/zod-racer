import * as THREE from "three";
import {
  createMotion,
  step,
  trigger,
  BASE_SPEED,
  type MotionState,
} from "../racer/motion";
import {
  buildRacer,
  ENGINE_SCALE,
  type RacerRig,
  type Role,
  type SideKey,
} from "../racer/model";
import {
  buildBlueprint,
  EDGE_THRESHOLD,
  readTokens,
  type Kit,
  type Theme,
  type Tokens,
} from "../racer/blueprint";
import { Binder, Sparks, Streaks, Tether } from "../racer/effects";

/**
 * The footer strip's verbs, in the player's terms rather than the ship's:
 * a new challenge brings the ship in, run spools it up, the verdict either
 * boosts it off the sheet or knocks an engine out.
 */
export type FooterEvent = "enter" | "run" | "pass" | "fail";

const FILL_ROLES: readonly Role[] = ["hull", "trim", "dark", "glass"];

/** World height the strip shows. The ship is ~2.8 tall riding at hover. */
const VIEW_H = 4.8;
/** Vertical centre of the view, a little above the ship so the ground fits. */
const VIEW_CY = 1.7;
/** Looking slightly down on the ship, so the far engine peeks over the near one. */
const ELEVATION = THREE.MathUtils.degToRad(12);
const CAMERA_DIST = 36;
/** Ship extents along Z (nose at -Z, pod trailing at +Z). */
const NOSE_Z = -3.4;
const TAIL_Z = 9.8;
/** Where the nose parks, as a fraction of the strip's width — room to the
    right is the run-up the boost gets to use. */
const HOME_F = 0.62;

type Phase = "off" | "entering" | "home" | "exiting";

/** How fast the canyon drifts past a ship that is only hovering. */
const AMBIENT_DRIFT = 4.5;

/**
 * The whole landscape, in the spirit of the Chrome dinosaur: a scatter of
 * short ground dashes drifting past, and nothing else. Enough to say the
 * ship is moving; quiet enough to never compete with the test rows.
 */
class Ticks {
  readonly mesh: THREE.InstancedMesh;
  private readonly places: { z: number; x: number; len: number }[] = [];
  private readonly material = new THREE.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
  });
  private readonly dummy = new THREE.Object3D();
  /** world y that projects onto the visual ground line, per unit of x */
  private readonly sink = Math.tan(ELEVATION);
  private static readonly SPAN = 70;

  constructor() {
    const geometry = new THREE.BoxGeometry(0.05, 0.05, 1);
    const seeded = (seed: number) => () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const rand = seeded(23);
    for (let i = 0; i < 14; i++) {
      this.places.push({
        z: -(i + rand() * 0.7) * (Ticks.SPAN / 14),
        x: (rand() - 0.5) * 4,
        len: 0.35 + rand() * 0.6,
      });
    }
    this.mesh = new THREE.InstancedMesh(geometry, this.material, this.places.length);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
  }

  apply(color: THREE.Color, alpha: number): void {
    this.material.color.copy(color);
    this.material.opacity = alpha;
  }

  update(distance: number): void {
    const wrap = (z: number) =>
      ((((z + Ticks.SPAN / 2) % Ticks.SPAN) + Ticks.SPAN) % Ticks.SPAN) - Ticks.SPAN / 2;
    this.places.forEach((p, i) => {
      this.dummy.position.set(p.x, 0.02 + p.x * this.sink, wrap(p.z + distance));
      this.dummy.scale.set(1, 1, p.len);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}

/**
 * Survey marks along the course: a handful of tiny Zod calls from the current
 * topic, standing beside the lane and drifting past with the ground dashes.
 * Drawn once onto canvas textures (white glyphs, tinted through the material
 * so a theme change never redraws), and quiet by design — far side of the
 * lane, ink-dim, well under the ticks' opacity.
 */
class Glyphs {
  readonly group = new THREE.Group();
  private readonly items: {
    mesh: THREE.Mesh;
    material: THREE.MeshBasicMaterial;
    texture: THREE.CanvasTexture;
    canvas: HTMLCanvasElement;
    z: number;
    x: number;
    aspect: number;
  }[] = [];
  private readonly sink = Math.tan(ELEVATION);
  private static readonly SPAN = 70;
  private static readonly COUNT = 5;
  /** world height of a mark */
  private static readonly H = 0.42;

  constructor() {
    const seeded = (seed: number) => () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const rand = seeded(97);
    const geometry = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < Glyphs.COUNT; i++) {
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 40;
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      // the marks render a few pixels tall; mipmaps would blur them away
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geometry, material);
      // side-on to the camera, like everything else in the strip
      mesh.rotation.y = Math.PI / 2;
      mesh.renderOrder = -1;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.items.push({
        mesh,
        material,
        texture,
        canvas,
        z: -(i + rand() * 0.8) * (Glyphs.SPAN / Glyphs.COUNT),
        // the far side of the lane only, so the marks pass behind the ship
        x: -(1.2 + rand() * 1.4),
        aspect: 1,
      });
    }
  }

  setWords(words: readonly string[]): void {
    if (words.length === 0) return;
    this.items.forEach((item, i) => {
      const word = words[i % words.length]!;
      const ctx = item.canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, item.canvas.width, item.canvas.height);
      ctx.font = '26px "Spline Sans Mono", ui-monospace, monospace';
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#fff";
      ctx.fillText(word, 4, item.canvas.height / 2);
      const width = Math.min(ctx.measureText(word).width + 8, item.canvas.width);
      // crop the texture to the written part so the plane carries no dead air
      item.texture.repeat.set(width / item.canvas.width, 1);
      item.texture.needsUpdate = true;
      item.aspect = width / item.canvas.height;
    });
  }

  apply(color: THREE.Color, alpha: number): void {
    for (const item of this.items) {
      item.material.color.copy(color);
      item.material.opacity = alpha;
    }
  }

  update(distance: number): void {
    const wrap = (z: number) =>
      ((((z + Glyphs.SPAN / 2) % Glyphs.SPAN) + Glyphs.SPAN) % Glyphs.SPAN) -
      Glyphs.SPAN / 2;
    for (const item of this.items) {
      item.mesh.scale.set(Glyphs.H * item.aspect, Glyphs.H, 1);
      item.mesh.position.set(
        item.x,
        Glyphs.H / 2 + 0.02 + item.x * this.sink,
        wrap(item.z + distance),
      );
    }
  }

  dispose(): void {
    for (const item of this.items) {
      item.texture.dispose();
      item.material.dispose();
    }
    this.items[0]?.mesh.geometry.dispose();
  }
}

/**
 * The ZR-1 seen from the side and a touch above, on a transparent canvas laid
 * over the bottom of the editor pane. Unlike the lab bench there is no
 * diorama — no ground plane, no chase camera. The ship holds its spot and the
 * story is told by its engines; only a verdict moves it, off the right edge
 * or down on a knocked-out repulsor. Shadows, speed streaks and kicked-up
 * dust come along from the bench so the ship is not flying in a void.
 */
export class RunRacerScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera();

  private readonly rig: RacerRig;
  private readonly binder = new Binder();
  private readonly tethers: [Tether, Tether] = [new Tether(), new Tether()];
  private readonly sparks = new Sparks();
  private readonly streaks = new Streaks();
  private readonly ticks = new Ticks();
  private readonly glyphs = new Glyphs();
  private readonly edges: THREE.EdgesGeometry[] = [];

  private kit: Kit;
  private tokens: Tokens;
  private theme: Theme;
  private readonly tokenSource: Element | undefined;

  private motion: MotionState = createMotion({ parked: true });
  private phase: Phase = "off";
  private shipZ = 0;
  private slideVel = 0;
  private camZ = 0;
  private halfW = 10;
  private pitch = 0;
  private lastSpeed = 0;
  private clock = 0;
  private visualDistance = 0;
  /** own-clock deadlines; NaN = nothing scheduled */
  private exitAt = Number.NaN;
  private deadAt = Number.NaN;
  private lastSparks = 1;

  private reducedMotion = false;
  private readonly reducedQuery: MediaQueryList | null;
  private readonly onReducedChange = (e: MediaQueryListEvent) => {
    this.reducedMotion = e.matches;
  };

  private readonly timer = new THREE.Timer();
  private height = 1;
  private running = false;

  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();

  constructor(
    canvas: HTMLCanvasElement,
    options: { theme: Theme; tokenSource?: Element },
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x000000, 0);

    this.theme = options.theme;
    this.tokenSource = options.tokenSource;

    this.reducedQuery =
      typeof matchMedia === "function"
        ? matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    this.reducedMotion = this.reducedQuery?.matches ?? false;
    this.reducedQuery?.addEventListener("change", this.onReducedChange);

    // The pod stays a child of the root here: with no slalom to swing through,
    // the whole train slides as one piece.
    this.rig = buildRacer();
    this.rig.root.visible = false;
    this.scene.add(this.rig.root);
    for (const shadow of this.rig.shadows) this.scene.add(shadow);
    this.scene.add(
      this.binder.group,
      this.tethers[0].mesh,
      this.tethers[1].mesh,
      this.sparks.lines,
      this.streaks.lines,
      this.ticks.mesh,
      this.glyphs.group,
    );

    this.inkEdges();
    this.tokens = readTokens(this.theme, this.tokenSource);
    this.kit = buildBlueprint(this.theme, this.tokens);
    this.applyKit();

    this.camera.near = 0.1;
    this.camera.far = 160;
  }

  // ───────── public verbs ─────────

  event(e: FooterEvent): void {
    switch (e) {
      case "enter": {
        this.motion = createMotion({ parked: true });
        this.exitAt = Number.NaN;
        this.deadAt = Number.NaN;
        this.lastSparks = 1;
        this.beginEnter();
        return;
      }
      case "run": {
        this.deadAt = Number.NaN;
        // a run on a ship that already boosted away brings it back first
        if (this.phase === "off" || this.phase === "exiting") this.beginEnter();
        this.motion = trigger(this.motion, "launch");
        return;
      }
      case "pass": {
        this.motion = trigger(this.motion, "boost");
        // let the flare build before the ship leaves the sheet
        this.exitAt = this.reducedMotion ? this.clock : this.clock + 0.55;
        return;
      }
      case "fail": {
        this.motion = trigger(this.motion, "hit");
        this.lastSparks = 0;
        // the jolt plays out, then the engines die where they are
        this.deadAt = this.clock + 1.1;
        return;
      }
    }
  }

  /** The current topic's Zod calls, stencilled along the ground. */
  setMotifs(words: readonly string[]): void {
    this.glyphs.setWords(words);
  }

  setTheme(theme: Theme): void {
    if (theme === this.theme) return;
    this.theme = theme;
    const old = this.kit;
    this.tokens = readTokens(this.theme, this.tokenSource);
    this.kit = buildBlueprint(this.theme, this.tokens);
    this.applyKit();
    old.dispose();
  }

  resize(width: number, height: number): void {
    const w = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));
    this.renderer.setSize(w, this.height, false);

    const aspect = w / this.height;
    this.halfW = (VIEW_H * aspect) / 2;
    // park the nose at its fraction of the strip
    this.camZ = NOSE_Z + this.halfW * (2 * HOME_F - 1);
    this.camera.left = -this.halfW;
    this.camera.right = this.halfW;
    this.camera.top = VIEW_H / 2;
    this.camera.bottom = -VIEW_H / 2;
    // side on, from a touch above: the far engine peeks over the near one
    this.camera.position.set(
      CAMERA_DIST * Math.cos(ELEVATION),
      VIEW_CY + CAMERA_DIST * Math.sin(ELEVATION),
      this.camZ,
    );
    this.camera.lookAt(0, VIEW_CY, this.camZ);
    this.camera.updateProjectionMatrix();

  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.timer.reset();
    this.renderer.setAnimationLoop((time) => this.frame(time));
  }

  stop(): void {
    this.running = false;
    this.renderer.setAnimationLoop(null);
  }

  dispose(): void {
    this.stop();
    this.timer.dispose();
    this.reducedQuery?.removeEventListener("change", this.onReducedChange);
    this.kit.dispose();
    for (const g of this.edges) g.dispose();
    this.rig.root.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    for (const s of this.rig.shadows) {
      s.geometry.dispose();
      (s.material as THREE.Material).dispose();
    }
    this.binder.dispose();
    for (const t of this.tethers) t.dispose();
    this.sparks.dispose();
    this.streaks.dispose();
    this.ticks.dispose();
    this.glyphs.dispose();
    this.renderer.dispose();
  }

  // ───────── styling, borrowed from the bench ─────────

  private inkEdges(): void {
    this.rig.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const role = o.userData["role"] as Role | undefined;
      if (!role || !FILL_ROLES.includes(role)) return;
      const geometry = new THREE.EdgesGeometry(o.geometry, EDGE_THRESHOLD);
      this.edges.push(geometry);
      const lines = new THREE.LineSegments(geometry);
      o.add(lines);
      o.userData["edges"] = lines;
    });
  }

  private applyKit(): void {
    const kit = this.kit;
    const p = kit.palette;

    // At strip size the bench's paper-light fills dissolve into their own
    // ink edges. A wash of ink in every fill gives the hull a surface, so
    // the ship reads as a shape first and a drawing second. The dark theme
    // already fills dark against light lines and needs no help.
    if (this.theme === "light") {
      for (const key of ["L", "R", "pod"] as const) {
        const mats = kit.sides[key];
        mats.hull.color.lerp(this.tokens.ink, 0.12);
        mats.glass.color.lerp(this.tokens.ink, 0.08);
        mats.dark.color.lerp(this.tokens.ink, 0.12);
        mats.trim.color.lerp(this.tokens.ink, 0.1);
        mats.restTrim.copy(mats.trim.color);
      }
    }

    this.rig.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const role = o.userData["role"] as Role | undefined;
      const side = o.userData["side"] as SideKey | undefined;
      if (!role || !side) return;
      const mats = kit.sides[side];
      if (o.userData["plume"]) {
        o.material =
          o.userData["plume"] === "core" ? mats.plumeCore : mats.plume;
        return;
      }
      o.material = o.userData["pad"] ? mats.pad : mats[role];
      const lines = o.userData["edges"] as THREE.LineSegments | undefined;
      if (lines) lines.material = mats.edge;
    });
    for (const tether of this.tethers) tether.setMaterial(kit.cable);
    this.binder.applyPalette(p);
    // Never additive here: this canvas is transparent, and additive fragments
    // (colour scaled into an opaque pixel) composite over the page as
    // near-black worms instead of light. Normal blending reads as red pencil
    // on both themes, which is what the burst is.
    this.sparks.applyPalette({ ...p, additive: false });
    this.streaks.applyPalette({ ...p, additive: false });
    this.ticks.apply(p.stakeBand, 0.55);
    this.glyphs.apply(this.tokens.inkDim, 0.55);
    for (const shadow of this.rig.shadows) {
      const m = shadow.material as THREE.MeshBasicMaterial;
      m.color.copy(p.shadow);
      m.opacity = p.shadowAlpha;
    }
  }

  // ───────── entering and leaving the strip ─────────

  private beginEnter(): void {
    this.rig.root.visible = true;
    this.slideVel = 0;
    if (this.reducedMotion) {
      this.shipZ = 0;
      this.phase = "home";
    } else {
      this.shipZ = this.camZ + this.halfW - NOSE_Z + 0.5;
      this.phase = "entering";
    }
  }

  private slide(dt: number): void {
    if (this.phase === "entering") {
      // an exponential glide: fast off the edge, settling into its spot
      this.shipZ += (0 - this.shipZ) * (1 - Math.exp(-2.8 * dt));
      if (Math.abs(this.shipZ) < 0.05) {
        this.shipZ = 0;
        this.phase = "home";
      }
    } else if (this.phase === "exiting") {
      this.slideVel += 55 * dt;
      this.shipZ -= this.slideVel * dt;
      if (this.shipZ < this.camZ - this.halfW - TAIL_Z - 0.5) {
        this.phase = "off";
        this.rig.root.visible = false;
      }
    }
  }

  // ───────── frame ─────────

  private frame(time: number): void {
    this.timer.update(time);
    const dt = Math.min(this.timer.getDelta(), 0.1);
    if (dt <= 0) return;
    this.clock += dt;

    if (this.clock >= this.exitAt) {
      this.exitAt = Number.NaN;
      this.phase = this.reducedMotion ? "off" : "exiting";
      this.slideVel = 8;
      if (this.phase === "off") this.rig.root.visible = false;
    }
    if (this.clock >= this.deadAt) {
      this.deadAt = Number.NaN;
      // keep the damage and the clock; only the engines give up
      this.motion = { ...this.motion, parked: true, action: null };
    }

    this.motion = step(this.motion, dt);
    this.slide(dt);
    this.pose(dt);
    this.dress();
    this.updateWorld(dt);
    this.renderer.render(this.scene, this.camera);
  }

  private pose(dt: number): void {
    const m = this.motion;
    const t = m.time;
    const reduced = this.reducedMotion;
    const calm = reduced ? 0 : 1;
    const power = (m.engineL + m.engineR) / 2;
    const speedRatio = m.speed / BASE_SPEED;

    // seen from the side, acceleration reads as the nose pitching up
    const accel = dt > 0 ? (m.speed - this.lastSpeed) / dt : 0;
    this.lastSpeed = m.speed;
    this.pitch +=
      (THREE.MathUtils.clamp(accel * 0.002, -0.08, 0.08) - this.pitch) *
      (1 - Math.exp(-5 * dt));

    const root = this.rig.root;
    // a slow two-wave float, so the hover reads as riding repulsors, not parked
    const float =
      (Math.sin(this.clock * 0.75) * 0.1 + Math.sin(this.clock * 0.47 + 1.3) * 0.07) * calm;
    const sway = Math.sin(this.clock * 0.55) * 0.02 * calm;
    // slow yaw and roll drift: the hull keeps turning a few degrees through
    // the light, which is what sells the strip as a solid and not a sticker
    const yawDrift = Math.sin(this.clock * 0.33 + 2.1) * 0.02 * calm;
    const rollDrift = Math.sin(this.clock * 0.41 + 0.7) * 0.025 * calm;
    root.position.set(0, float, this.shipZ - m.surge * 1.2);
    // the hit jolt lands on the visible axis: a buck, not a hidden roll
    root.rotation.set(this.pitch + m.roll * 0.3 + sway, m.yaw * 0.4 + yawDrift, rollDrift);

    this.rig.engines.forEach((engine, i) => {
      const phase = i * 2.1;
      const enginePower = engine.side === "L" ? m.engineL : m.engineR;
      const hit = (engine.side === "L" ? -1 : 1) === m.hitSide;
      const jolt =
        hit && !reduced && m.sinceHit < 2
          ? Math.exp(-m.sinceHit * 5) * Math.sin(m.sinceHit * 32) * 0.16
          : 0;
      const bob =
        Math.sin(t * 2.4 + phase) * 0.05 * Math.max(0.3, power) * calm;
      const buzz = Math.sin(t * 37 + phase * 5) * 0.012 * speedRatio * calm;
      engine.group.position.y =
        m.altitude + 0.56 * ENGINE_SCALE + bob + buzz + jolt;
      engine.group.rotation.z =
        Math.sin(t * 3.1 + phase) * 0.03 * calm + jolt * 0.8;
      engine.fan.rotation.z +=
        dt * (8 + 45 * enginePower) * (reduced ? 0.3 : 1);
      for (const flap of engine.flaps) flap.rotation.x = -m.flaps * 0.85;
    });

    const pod = this.rig.pod;
    pod.position.y = m.altitude + 0.42 + Math.sin(t * 2.9 + 4) * 0.03 * calm;
    pod.rotation.z = m.roll * 0.3;
    root.updateMatrixWorld();
  }

  private dress(): void {
    const m = this.motion;
    const p = this.kit.palette;
    const t = m.time;
    const reduced = this.reducedMotion;

    this.rig.engines.forEach((engine, i) => {
      const side = engine.side;
      const power = side === "L" ? m.engineL : m.engineR;
      const mats = this.kit.sides[side];
      const hit = (side === "L" ? -1 : 1) === m.hitSide;

      const flutter = 1 + 0.08 * Math.sin(t * 61 + i * 3) * (reduced ? 0.3 : 1);
      const length =
        (0.8 + m.speed * 0.026) * Math.pow(Math.max(power, 0), 1.3) * flutter;
      engine.plume.scale.set(flutter, flutter, Math.max(0.001, length));
      engine.plumeCore.scale.set(1, 1, Math.max(0.001, length * 0.55));
      engine.plume.visible = engine.plumeCore.visible = power > 0.02;
      mats.plume.uniforms["uIntensity"]!.value = Math.min(1.6, power);
      mats.plumeCore.uniforms["uIntensity"]!.value = Math.min(1.6, power);

      mats.glow.color
        .copy(mats.dark.color)
        .lerp(p.glow, THREE.MathUtils.clamp(power, 0, 1));
      mats.pad.opacity =
        0.55 *
        THREE.MathUtils.clamp(power, 0, 1.2) *
        (0.75 + 0.25 * Math.sin(t * 9 + i));

      const flash = m.sinceHit < 0.25 && hit ? 1 - m.sinceHit / 0.25 : 0;
      const heat = Math.min(1, m.damage * (hit ? 1 : 0.35) + flash);
      const tint = THREE.MathUtils.smoothstep(heat, 0.05, 0.45);
      mats.trim.color.copy(mats.restTrim).lerp(p.fail, tint);
      mats.edge.color.copy(mats.restEdge).lerp(p.fail, tint);

      if (hit && m.sparks > 0.05 && this.lastSparks === 0 && !reduced) {
        engine.group.localToWorld(
          this.tmpB.set((side === "L" ? 1 : -1) * 0.4, 0.2, -0.4),
        );
        this.sparks.burst(this.tmpB, 50, 14);
      }
    });
    if (m.sparks > 0.05) this.lastSparks = 1;

    this.rig.engines[0].group.localToWorld(
      this.tmpA.copy(this.rig.engines[0].binderTip),
    );
    this.rig.engines[1].group.localToWorld(
      this.tmpB.copy(this.rig.engines[1].binderTip),
    );
    this.binder.update(
      this.tmpA,
      this.tmpB,
      this.rig.root.visible ? m.binder : 0,
      m.damage,
      reduced ? t * 0.3 : t,
    );

    this.rig.engines.forEach((engine, i) => {
      engine.group.localToWorld(this.tmpA.copy(engine.tetherAnchor));
      this.rig.pod.localToWorld(this.tmpB.copy(this.rig.podAnchors[i]!));
      this.tethers[i]!.update(
        this.tmpA,
        this.tmpB,
        m.speed,
        reduced ? 0 : t,
        i * 1.7,
      );
      this.tethers[i]!.mesh.visible = this.rig.root.visible;
    });
  }

  /** The bench's world, in miniature: streaks, dust, and ground shadows. */
  private updateWorld(dt: number): void {
    const m = this.motion;
    const p = this.kit.palette;
    const reduced = this.reducedMotion;
    const flow = reduced ? 0.3 : 1;
    const groundSpeed = m.speed * flow;
    const speedRatio = m.speed / BASE_SPEED;
    // even a hovering ship drifts along the canyon, so the strip never freezes
    this.visualDistance += (groundSpeed + AMBIENT_DRIFT * flow) * dt;

    this.ticks.update(this.visualDistance);
    this.glyphs.update(this.visualDistance);
    this.streaks.update(
      this.visualDistance,
      groundSpeed,
      THREE.MathUtils.clamp((speedRatio - 0.25) * 1.2, 0, 1.4),
    );
    this.sparks.step(dt, groundSpeed);

    // a soft shadow under each engine and the pod
    const anchors = [
      this.rig.engines[0].group,
      this.rig.engines[1].group,
      this.rig.pod,
    ];
    anchors.forEach((anchor, i) => {
      anchor.getWorldPosition(this.tmpA);
      const height = Math.max(0, this.tmpA.y - 0.5);
      const shadow = this.rig.shadows[i]!;
      shadow.visible = this.rig.root.visible;
      shadow.position.set(this.tmpA.x, 0.012, this.tmpA.z + 0.3);
      (shadow.material as THREE.MeshBasicMaterial).opacity =
        p.shadowAlpha * THREE.MathUtils.clamp(1.3 - height * 0.6, 0.2, 1.3);
    });
  }
}
