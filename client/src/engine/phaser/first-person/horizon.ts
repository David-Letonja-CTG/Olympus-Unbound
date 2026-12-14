import * as THREE from 'three';

/**
 * The first-person horizon (spec: first-person-view / the horizon): a sky that darkens from a glowing horizon to the
 * zenith, with stars, a moon, drifting clouds and lightning where the realm has them, and layers of distant
 * mountains, cliffs and ruins standing round the arena. All of it follows the eye, so it never comes closer; its
 * colours and shapes come from the realm's own data (D4) and its id, so each realm keeps the same skyline.
 */
export interface HorizonOptions {
  /** The realm's id: seeds the skyline. */
  readonly seed: string;
  readonly ambient: number;
  readonly fog: number;
  /** The realm's particle colour tints the glow low on the horizon. */
  readonly glow: number;
  readonly background: number;
  /** False for realms under the earth (no stars, no moon): taller, jagged walls instead of mountains. */
  readonly sky: boolean;
  /** 0–1 cloud cover. */
  readonly clouds: number;
  readonly lightning?: { readonly every: readonly [number, number]; readonly color: number };
}

/** The sky's radius and the layers' (inside the camera's near and far, whatever the quality). */
const SKY_RADIUS = 500;
const LAYER_RADIUS = 450;
/** Segments round a layer: half a degree each. */
const SEGMENTS = 720;
/** How long a lightning flash lasts (s). */
const FLASH = 0.35;

type Rgb = [number, number, number];
const rgb = (c: number): Rgb => [
  ((c >> 16) & 0xff) / 255,
  ((c >> 8) & 0xff) / 255,
  (c & 0xff) / 255,
];
const add = (...parts: [Rgb, number][]): Rgb =>
  parts.reduce<Rgb>(
    (sum, [c, k]) => [sum[0] + c[0] * k, sum[1] + c[1] * k, sum[2] + c[2] * k],
    [0, 0, 0],
  );
const vec = (c: Rgb) => new THREE.Vector3(c[0], c[1], c[2]);

/** A small seeded random for the skyline: the same realm always gets the same one. */
function random(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  let s = (h >>> 0) % 2147483646 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Periodic smooth noise round the circle (`points` control points), in 0–1. */
function ring(next: () => number, points: number): (t: number) => number {
  const v = Array.from({ length: points }, () => next());
  return (t) => {
    const x = (((t % 1) + 1) % 1) * points;
    const i = Math.floor(x);
    const f = x - i;
    const k = (1 - Math.cos(f * Math.PI)) / 2;
    return v[i % points] * (1 - k) + v[(i + 1) % points] * k;
  };
}

interface Layer {
  /** Highest and lowest elevation (tan of the angle above the horizon). */
  readonly high: number;
  readonly low: number;
  /** Detail: control points of the broad shape and of the fine one. */
  readonly broad: number;
  readonly fine: number;
  /** Sharp, broken ridges (cliffs, cavern walls) rather than rounded ones. */
  readonly jagged: boolean;
  /** Broken columns stamped on the ridge. */
  readonly ruins: number;
  readonly color: Rgb;
}

/**
 * A shape standing on a ridge (a column, a lintel, half a pediment): from `a0` to `a1` (turns), its foot at
 * `foot` and its top rising from `top0` to `top1` (tan of elevation).
 */
interface Block {
  readonly a0: number;
  readonly a1: number;
  readonly foot: number;
  readonly top0: number;
  readonly top1: number;
}

/** Column width and gap, in turns. */
const COLUMN = 0.4 / 360;
const GAP = 0.6 / 360;

/** The ridge of one layer: heights (tan of elevation) per segment, and the ruins standing on it. */
function ridge(next: () => number, layer: Layer): { heights: Float32Array; blocks: Block[] } {
  const broad = ring(next, layer.broad);
  const fine = ring(next, layer.fine);
  const finer = ring(next, layer.fine * 3);
  const heights = new Float32Array(SEGMENTS);
  for (let i = 0; i < SEGMENTS; i++) {
    const t = i / SEGMENTS;
    let n = broad(t) * 0.65 + fine(t) * 0.25 + finer(t) * 0.1;
    if (layer.jagged) n = Math.pow(1 - Math.abs(fine(t) * 2 - 1), 1.5) * 0.45 + broad(t) * 0.55;
    // Peaks stand out of lower ground: lift the high parts more than the low.
    n = Math.pow(n, 1.6);
    heights[i] = layer.low + (layer.high - layer.low) * n;
  }
  // Ruins on levelled ground (D9: original silhouettes, drawn here): a temple with its pediment, or a colonnade
  // broken off at many heights.
  const blocks: Block[] = [];
  for (let r = 0; r < layer.ruins; r++) {
    const columns = 4 + Math.floor(next() * 5);
    const width = columns * COLUMN + (columns - 1) * GAP;
    const a0 = next();
    const first = Math.floor(a0 * SEGMENTS);
    const last = Math.ceil((a0 + width) * SEGMENTS);
    let level = Infinity;
    for (let i = first; i <= last; i++) level = Math.min(level, heights[i % SEGMENTS]);
    // Level the ground under it, easing into the ridge on either side.
    const ease = 6;
    for (let i = first - ease; i <= last + ease; i++) {
      const j = ((i % SEGMENTS) + SEGMENTS) % SEGMENTS;
      const k = i < first ? (first - i) / ease : i > last ? (i - last) / ease : 0;
      heights[j] = level + (heights[j] - level) * k;
    }
    const tall = (layer.high - layer.low) * (0.55 + 0.25 * next());
    const temple = next() < 0.5;
    for (let c = 0; c < columns; c++) {
      const c0 = a0 + c * (COLUMN + GAP);
      const height = temple ? tall : tall * (0.25 + 0.75 * next());
      blocks.push({
        a0: c0,
        a1: c0 + COLUMN,
        foot: level,
        top0: level + height,
        top1: level + height,
      });
      // Now and then a lintel still lies across two broken columns.
      if (!temple && c > 0 && next() < 0.3) {
        const top = level + height;
        blocks.push({
          a0: c0 - GAP - COLUMN * 0.6,
          a1: c0 + COLUMN,
          foot: top - tall * 0.08,
          top0: top,
          top1: top,
        });
      }
    }
    if (temple) {
      const top = level + tall;
      const beam = tall * 0.12;
      const l0 = a0 - COLUMN * 0.4;
      const l1 = a0 + width + COLUMN * 0.4;
      const mid = (l0 + l1) / 2;
      const apex = top + beam + (l1 - l0) * Math.PI * 2 * 0.22;
      blocks.push({ a0: l0, a1: l1, foot: top, top0: top + beam, top1: top + beam });
      blocks.push({ a0: l0, a1: mid, foot: top + beam, top0: top + beam, top1: apex });
      blocks.push({ a0: mid, a1: l1, foot: top + beam, top0: apex, top1: top + beam });
    }
  }
  return { heights, blocks };
}

const SKY_VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const NOISE_GLSL = /* glsl */ `
float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p *= 2.03;
    a *= 0.5;
  }
  return v;
}
`;

const SKY_FRAGMENT = /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uHaze;
uniform vec3 uGlow;
uniform vec3 uCloud;
uniform vec3 uMoonDir;
uniform vec3 uMoonColor;
uniform vec3 uFlashColor;
uniform float uStars;
uniform float uClouds;
uniform float uFlash;
uniform float uTime;
varying vec3 vDir;
${NOISE_GLSL}
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 c = mix(uHorizon, uZenith, smoothstep(0.0, 0.6, h));
  // The glow that hugs the horizon, warm or cold with the realm; below it, the far land's haze.
  c += uGlow * exp(-max(h, 0.0) * 12.0);
  c = mix(c, uHaze, 1.0 - smoothstep(-0.03, 0.0, h));
  if (uStars > 0.5) {
    // Stars: one cell in a hundred holds one, twinkling; fewer down toward the haze.
    vec3 p = d * 260.0;
    vec3 cell = floor(p);
    float r = hash(cell);
    if (r > 0.99) {
      float s = 1.0 - smoothstep(0.0, 0.32, length(fract(p) - 0.5));
      float twinkle = 0.55 + 0.45 * sin(uTime * 0.0021 + r * 900.0);
      c += vec3(0.85, 0.88, 1.0) * s * twinkle * smoothstep(0.03, 0.3, h) * (0.35 + (r - 0.99) * 120.0);
    }
    // The moon: a pale disc with darker seas, and its halo.
    float a = acos(clamp(dot(d, uMoonDir), -1.0, 1.0));
    float disc = 1.0 - smoothstep(0.046, 0.05, a);
    float seas = 0.82 + 0.18 * noise(d * 90.0);
    c = mix(c, uMoonColor * seas, disc);
    c += uMoonColor * 0.22 * exp(-a * 9.0) * (1.0 - disc);
  }
  if (uClouds > 0.0) {
    // A band of slow clouds over the horizon, lit at the edges by the sky behind them.
    vec3 q = vec3(d.x * 3.0 + uTime * 0.000012, h * 11.0, d.z * 3.0);
    float n = fbm(q * 1.6);
    float band = smoothstep(0.01, 0.07, h) * (1.0 - smoothstep(0.15, 0.5, h));
    float cover = smoothstep(0.62 - uClouds * 0.35, 0.8 - uClouds * 0.3, n) * band;
    vec3 cloud = uCloud + uFlashColor * uFlash * 0.8;
    c = mix(c, cloud, cover * 0.9);
  }
  // Lightning lights the whole sky for a moment.
  c += uFlashColor * uFlash * 0.25 * smoothstep(-0.05, 0.5, h);
  gl_FragColor = vec4(c, 1.0);
}
`;

const LAYER_VERTEX = /* glsl */ `
attribute float aTop;
attribute float aEdge;
varying float vRise;
varying float vTop;
varying float vEdge;
void main() {
  // Height over the horizon (tan of elevation), the ridge's height here, and where its lit edge is.
  vRise = position.y / ${LAYER_RADIUS.toFixed(1)};
  vTop = aTop;
  vEdge = aEdge;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const LAYER_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uBase;
uniform vec3 uRim;
uniform vec3 uFlashColor;
uniform float uFlash;
varying float vRise;
varying float vTop;
varying float vEdge;
void main() {
  // Misty at the foot (the far darkness the world fades into), solid toward the ridge, a faint rim on top.
  float k = smoothstep(-0.006, max(vTop, 0.004) * 0.4, vRise);
  vec3 c = mix(uBase, uColor, k);
  c += uRim * smoothstep(vEdge - 0.003, vEdge, vRise);
  c += uFlashColor * uFlash * 0.12;
  gl_FragColor = vec4(c, 1.0);
}
`;

export class Horizon {
  readonly group = new THREE.Group();
  /** The colour at the horizon: where the world's far darkness fades to (uSky). */
  readonly haze: THREE.Color;
  private readonly sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private readonly layers: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  private readonly flashUniform = { value: 0 };
  private readonly time = { value: 0 };
  private flash = 0;
  private nextFlash = 0;
  /** Game time (s), for lightning: it holds while the run is paused. */
  private clock = 0;
  private readonly next: () => number;

  constructor(private readonly o: HorizonOptions) {
    this.next = random(o.seed);
    const bg = rgb(o.background);
    const ambient = rgb(o.ambient);
    const fog = rgb(o.fog);
    const glow = rgb(o.glow);
    // Under the earth the vault is darker and the glow stronger: firelight on cavern walls.
    const zenith = o.sky ? add([bg, 0.9], [ambient, 0.07]) : add([bg, 0.6], [ambient, 0.03]);
    const horizon = add([ambient, 0.3], [fog, 0.12], [bg, 0.3]);
    const band = o.sky ? add([glow, 0.16], [fog, 0.05]) : add([glow, 0.18], [fog, 0.08]);
    const dark = add([zenith, 0.6], [bg, 0.4]);
    // The far land the world fades into: the glowing horizon, darkened, as land against the sky.
    const haze = add([horizon, 0.3], [band, 0.3], [dark, 0.7]);
    this.haze = new THREE.Color(haze[0], haze[1], haze[2]);
    const flashColor = vec(rgb(o.lightning?.color ?? 0xffffff));

    const moonAzimuth = this.next() * Math.PI * 2;
    const moonElevation = 0.32 + this.next() * 0.25;
    const moonDir = new THREE.Vector3(
      Math.cos(moonAzimuth) * Math.cos(moonElevation),
      Math.sin(moonElevation),
      Math.sin(moonAzimuth) * Math.cos(moonElevation),
    );
    const sky = new THREE.ShaderMaterial({
      uniforms: {
        uZenith: { value: vec(zenith) },
        uHorizon: { value: vec(horizon) },
        uHaze: { value: vec(haze) },
        uGlow: { value: vec(band) },
        uCloud: { value: vec(add([horizon, 0.55], [zenith, 0.35], [ambient, 0.08])) },
        uMoonDir: { value: moonDir },
        uMoonColor: { value: vec(add([ambient, 0.35], [[1, 1, 1], 0.62])) },
        uFlashColor: { value: flashColor },
        uStars: { value: o.sky ? 1 : 0 },
        uClouds: { value: Math.max(0, Math.min(1, o.clouds)) },
        uFlash: this.flashUniform,
        uTime: this.time,
      },
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
      side: THREE.BackSide,
      depthTest: false,
      depthWrite: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS, 48, 24), sky);
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
    this.group.add(this.sky);

    // Three layers, far to near: paler and taller far off, darker and lower near (aerial perspective).
    // Layers from the glowing sky toward the dark: paler far off (aerial perspective), near ones almost black.
    const lit = add([horizon, 1], [band, 1]);
    const tone = (k: number): Rgb => add([lit, 1 - k], [dark, k]);
    const layer = (
      high: number,
      low: number,
      broad: number,
      fine: number,
      ruins: number,
      k: number,
    ): Layer => ({ high, low, broad, fine, jagged: !o.sky, ruins, color: tone(k) });
    const layers: Layer[] = o.sky
      ? [
          layer(0.2, 0.035, 9, 40, 0, 0.38),
          layer(0.12, 0.02, 14, 60, 2, 0.62),
          layer(0.06, 0.008, 22, 90, 1, 0.86),
        ]
      : [
          layer(0.36, 0.12, 12, 50, 0, 0.4),
          layer(0.22, 0.05, 18, 70, 0, 0.65),
          layer(0.09, 0.01, 26, 110, 2, 0.88),
        ];
    layers.forEach((layer, i) => {
      const mesh = this.layer(layer, haze, add([band, 0.6], [ambient, 0.05]));
      mesh.renderOrder = -9 + i;
      this.layers.push(mesh);
      this.group.add(mesh);
    });
    this.scheduleFlash();
  }

  private layer(
    layer: Layer,
    base: Rgb,
    rim: Rgb,
  ): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
    const { heights, blocks } = ridge(this.next, layer);
    // Every layer at the same distance: they never move, so only their order (far first) matters.
    const radius = LAYER_RADIUS;
    const turn = this.next();
    const positions: number[] = [];
    const tops: number[] = [];
    const edges: number[] = [];
    const index: number[] = [];
    const at = (t: number, y: number, top: number, edge: number) => {
      const a = (turn + t) * Math.PI * 2;
      positions.push(Math.cos(a) * radius, y * radius, Math.sin(a) * radius);
      tops.push(top);
      edges.push(edge);
      return tops.length - 1;
    };
    for (let i = 0; i <= SEGMENTS; i++) {
      const top = heights[i % SEGMENTS];
      at(i / SEGMENTS, top, top, top);
      at(i / SEGMENTS, -0.12, top, top);
    }
    for (let i = 0; i < SEGMENTS; i++) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    // Ruins: solid down to their foot, no rim but along the top.
    for (const b of blocks) {
      const p = at(b.a0, b.foot, b.foot, Math.min(b.top0, b.top1));
      at(b.a1, b.foot, b.foot, Math.min(b.top0, b.top1));
      at(b.a1, b.top1, b.foot, Math.min(b.top0, b.top1));
      at(b.a0, b.top0, b.foot, Math.min(b.top0, b.top1));
      index.push(p, p + 1, p + 2, p, p + 2, p + 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('aTop', new THREE.Float32BufferAttribute(tops, 1));
    geometry.setAttribute('aEdge', new THREE.Float32BufferAttribute(edges, 1));
    geometry.setIndex(index);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: vec(layer.color) },
        uBase: { value: vec(base) },
        uRim: { value: vec(rim) },
        uFlashColor: { value: vec(rgb(this.o.lightning?.color ?? 0xffffff)) },
        uFlash: this.flashUniform,
      },
      vertexShader: LAYER_VERTEX,
      fragmentShader: LAYER_FRAGMENT,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    return mesh;
  }

  private scheduleFlash(): void {
    const every = this.o.lightning?.every;
    if (!every) return;
    this.nextFlash = this.clock + every[0] + (every[1] - every[0]) * this.next();
  }

  /**
   * Keeps the sky round the eye and plays its time: twinkling, drifting clouds, lightning. Returns how bright the
   * sky's lightning is (0–1), so the world can flash with it.
   */
  update(eye: THREE.Vector3, time: number, step: number): number {
    this.group.position.copy(eye);
    this.time.value = time;
    this.clock += step;
    const dt = step;
    if (this.o.lightning && this.clock >= this.nextFlash) {
      this.flash = FLASH;
      this.scheduleFlash();
    }
    this.flash = Math.max(0, this.flash - dt);
    // A double flicker, as lightning does.
    const k = this.flash / FLASH;
    this.flashUniform.value = k > 0 ? k * (0.6 + 0.4 * Math.abs(Math.sin(k * 18))) : 0;
    return this.flashUniform.value;
  }

  dispose(): void {
    this.sky.geometry.dispose();
    this.sky.material.dispose();
    for (const l of this.layers) {
      l.geometry.dispose();
      l.material.dispose();
    }
  }
}
