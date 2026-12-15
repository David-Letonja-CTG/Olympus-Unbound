import * as THREE from 'three';
import type { Skyline } from '../../data/types';
import { FOOT, Point, SEGMENTS, SkylineShape, heightAt, random, skyline } from './skyline';

/**
 * The first-person horizon (spec: first-person-view / the horizon): a sky that darkens from a glowing horizon to the
 * zenith, with stars, the Milky Way, shooting stars, a moon, clouds and lightning where the realm has them, and
 * layers of distant mountains, cavern walls, ruins and the realm's landmark standing round the arena, with fires on
 * the hills and fog drifting between the ranges. All of it follows the eye, so it never comes closer; its colours
 * come from the realm's own data (D4) and its shapes from `skyline`, seeded by the realm's id.
 */
export interface HorizonOptions {
  /** The realm's id: seeds the skyline. */
  readonly seed: string;
  readonly ambient: number;
  readonly fog: number;
  /** The realm's particle colour tints the glow low on the horizon and lights its fires. */
  readonly glow: number;
  readonly background: number;
  /** False for realms under the earth (no stars, no moon): taller, jagged walls instead of mountains. */
  readonly sky: boolean;
  /** 0–1 cloud cover. */
  readonly clouds: number;
  readonly lightning?: { readonly every: readonly [number, number]; readonly color: number };
  readonly skyline?: Skyline;
}

/** The sky's radius and the layers' (inside the camera's near and far, whatever the quality). */
const SKY_RADIUS = 500;
const RADIUS = 450;
/** How long a lightning flash lasts (s). */
const FLASH = 0.35;
/** Shooting stars: seconds between them, and how long one takes to cross. */
const METEOR_EVERY: readonly [number, number] = [7, 16];
const METEOR_TIME = 0.8;
/** Segments of a lightning bolt, its trunk and one branch. */
const BOLT_TRUNK = 16;
const BOLT_BRANCH = 8;
/** Draw order: the sky first, then each layer (far to near) with what stands on it. */
const ORDER = { sky: -40, layer: -36, step: 4, water: -20, bolt: -35 };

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

/** A point on the horizon's cylinder. */
const place = (t: number, e: number, radius = RADIUS): [number, number, number] => {
  const a = t * Math.PI * 2;
  return [Math.cos(a) * radius, e * radius, Math.sin(a) * radius];
};
/** A direction in the sky at a turn and an elevation angle. */
const direction = (t: number, e: number) => {
  const a = t * Math.PI * 2;
  return new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
};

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
float fbm(vec3 p, int octaves) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    if (i >= octaves) break;
    v += a * noise(p);
    p *= 2.03;
    a *= 0.5;
  }
  return v;
}
float noise2(vec2 p) {
  return noise(vec3(p, 0.5));
}
`;

const SKY_VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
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
uniform vec3 uGalaxy;
uniform vec3 uMeteorFrom;
uniform vec3 uMeteorTo;
uniform float uMeteor;
uniform float uStars;
uniform float uClouds;
uniform float uFlash;
uniform float uTime;
uniform float uDetail;
varying vec3 vDir;
${NOISE_GLSL}
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 c = mix(uHorizon, uZenith, smoothstep(0.0, 0.6, h));
  // The glow that hugs the horizon, warm or cold with the realm, and a wider one above it.
  float above = max(h, 0.0);
  c += uGlow * (exp(-above * 12.0) + 0.35 * exp(-above * 3.5));
  if (uStars > 0.5) {
    // The Milky Way: a faint band of light and dust round the sky, thick with small stars.
    float band = exp(-pow(dot(d, uGalaxy), 2.0) * 30.0) * smoothstep(0.02, 0.3, h);
    float dust = uDetail > 0.5 ? fbm(d * 7.0, 4) : 0.5;
    float rift = exp(-pow(dot(d, uGalaxy) - 0.03, 2.0) * 900.0) * smoothstep(0.45, 0.7, dust);
    c += mix(uMoonColor, uGlow * 3.0, 0.25) * band * (0.35 + 0.9 * dust) * 0.14 * (1.0 - rift * 0.8);
    // Stars: one cell in a hundred holds one, more in the band, twinkling; fewer down toward the haze.
    vec3 p = d * 260.0;
    vec3 cell = floor(p);
    float r = hash(cell);
    float rare = 0.99 - band * 0.02;
    if (r > rare) {
      float s = 1.0 - smoothstep(0.0, 0.32, length(fract(p) - 0.5));
      float twinkle = 0.55 + 0.45 * sin(uTime * 2.1 + r * 900.0);
      c += vec3(0.85, 0.88, 1.0) * s * twinkle * smoothstep(0.03, 0.3, h) * (0.35 + (r - rare) * 80.0);
    }
    // A shooting star: a short bright streak with a fading tail.
    if (uMeteor >= 0.0) {
      vec3 head = normalize(mix(uMeteorFrom, uMeteorTo, uMeteor));
      vec3 tail = normalize(mix(uMeteorFrom, uMeteorTo, max(0.0, uMeteor - 0.3)));
      vec3 seg = head - tail;
      float s = clamp(dot(d - tail, seg) / max(dot(seg, seg), 1e-6), 0.0, 1.0);
      float dist = length(d - (tail + seg * s));
      float fade = sin(uMeteor * 3.14159);
      c += vec3(0.95, 0.95, 1.0) * s * s * exp(-dist * dist * 4.0e6) * fade * 1.4;
    }
    // The moon: a pale disc with darker seas, and its halo.
    float a = acos(clamp(dot(d, uMoonDir), -1.0, 1.0));
    float disc = 1.0 - smoothstep(0.046, 0.05, a);
    float seas = 0.82 + 0.18 * noise(d * 90.0);
    c = mix(c, uMoonColor * seas, disc);
    c += uMoonColor * (0.22 * exp(-a * 9.0) + 0.06 * exp(-a * 2.5)) * (1.0 - disc);
  }
  if (uClouds > 0.0 && h > 0.0) {
    // Clouds on a ceiling over the land, so they flatten and crowd toward the horizon: dark against the glow,
    // silvered near the moon, lit from below by the realm's glow.
    vec2 plane = d.xz / (h + 0.12);
    vec3 q = vec3(plane * 0.9 + vec2(uTime * 0.006, 0.0), uTime * 0.002);
    float n = fbm(q, uDetail > 0.5 ? 4 : 2);
    float threshold = 0.62 - uClouds * 0.4;
    float dense = smoothstep(threshold, threshold + 0.28, n) * smoothstep(0.0, 0.05, h);
    float moonNear = pow(max(dot(d, uMoonDir), 0.0), 8.0) * uStars;
    c = mix(c, uCloud, dense * 0.75);
    c += uMoonColor * dense * moonNear * 0.45;
    c += uGlow * dense * exp(-above * 8.0) * 0.8;
    c += uFlashColor * uFlash * dense * 0.7;
  }
  c = mix(c, uHaze, 1.0 - smoothstep(-0.03, 0.0, h));
  // Lightning lights the whole sky for a moment.
  c += uFlashColor * uFlash * 0.25 * smoothstep(-0.05, 0.5, h);
  gl_FragColor = vec4(c, 1.0);
}
`;

const LAYER_VERTEX = /* glsl */ `
attribute float aTop;
attribute float aEdge;
attribute float aLight;
attribute float aLit;
attribute float aSnow;
attribute float aTurn;
varying float vRise;
varying float vTop;
varying float vEdge;
varying float vLight;
varying float vLit;
varying float vSnow;
varying float vTurn;
void main() {
  // Height over the horizon (tan of elevation), the ridge's height here, where its rim is, and what lights it.
  vRise = position.y / ${RADIUS.toFixed(1)};
  vTop = aTop;
  vEdge = aEdge;
  vLight = aLight;
  vLit = aLit;
  vSnow = aSnow;
  vTurn = aTurn;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const LAYER_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uBase;
uniform vec3 uRim;
uniform vec3 uLightColor;
uniform vec3 uMoonLit;
uniform vec3 uSnow;
uniform vec3 uFlashColor;
uniform float uFlash;
uniform float uTime;
varying float vRise;
varying float vTop;
varying float vEdge;
varying float vLight;
varying float vLit;
varying float vSnow;
varying float vTurn;
float hash1(float x) {
  return fract(sin(x * 12.9898) * 43758.5453);
}
float noise1(float x) {
  float i = floor(x);
  float f = fract(x);
  return mix(hash1(i), hash1(i + 1.0), f * f * (3.0 - 2.0 * f));
}
void main() {
  // Misty at the foot (the far darkness the world fades into), solid toward the ridge.
  float k = smoothstep(-0.006, max(vTop, 0.004) * 0.4, vRise);
  vec3 c = mix(uBase, uColor, k);
  // Slopes facing the moon catch its light, most near the ridge.
  c += uMoonLit * vLit * smoothstep(vTop * 0.3, vTop, vRise) * k;
  if (vSnow > 0.0) {
    // Snow on the heights, its lower edge ragged.
    float line = vTop - vSnow * (0.55 + 0.45 * noise1(vTurn * 2400.0));
    float s = smoothstep(line - 0.0015, line + 0.0015, vRise);
    c = mix(c, uSnow * (0.7 + 0.6 * vLit), s);
  }
  c += uRim * smoothstep(vEdge - 0.003, vEdge, vRise);
  // Lit pieces (a temple's light, lava, windows) flicker a little, as fire does.
  float flicker = 0.85 + 0.15 * noise1(uTime * 3.0 + vTurn * 900.0);
  c = mix(c, uLightColor * flicker, vLight);
  c += uFlashColor * uFlash * 0.12 * (1.0 - vLight);
  gl_FragColor = vec4(c, 1.0);
}
`;

const GLOW_VERTEX = /* glsl */ `
attribute vec2 aCorner;
attribute float aSeed;
attribute float aFlicker;
attribute vec3 aColor;
varying vec2 vCorner;
varying float vSeed;
varying float vFlicker;
varying vec3 vColor;
void main() {
  vCorner = aCorner;
  vSeed = aSeed;
  vFlicker = aFlicker;
  vColor = aColor;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const GLOW_FRAGMENT = /* glsl */ `
uniform float uTime;
varying vec2 vCorner;
varying float vSeed;
varying float vFlicker;
varying vec3 vColor;
void main() {
  float r = length(vCorner);
  float core = 1.0 - smoothstep(0.0, 0.2, r);
  float halo = exp(-r * r * 7.0) * 0.6;
  // Fires flicker; a landmark's light only breathes.
  float fire = 0.72 + 0.2 * sin(uTime * 9.0 + vSeed * 40.0) * sin(uTime * 5.3 + vSeed * 17.0)
    + 0.12 * sin(uTime * 23.0 + vSeed * 7.0);
  float f = mix(0.92 + 0.08 * sin(uTime * 0.8 + vSeed * 6.0), fire, vFlicker);
  gl_FragColor = vec4(vColor * (core * 1.3 + halo) * f, 1.0);
}
`;

const BAND_VERTEX = /* glsl */ `
attribute float aTurn;
attribute float aEnd;
varying float vRise;
varying float vTurn;
varying float vEnd;
void main() {
  vRise = position.y / ${RADIUS.toFixed(1)};
  vTurn = aTurn;
  vEnd = aEnd;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/** Fog lying between two ranges, drifting slowly along them. */
const MIST_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
uniform float uSeed;
uniform float uAlpha;
varying float vRise;
varying float vTurn;
varying float vEnd;
${NOISE_GLSL}
void main() {
  float x = vTurn * 60.0 + uTime * 0.05 + uSeed;
  float n = noise2(vec2(x, vRise * 30.0)) * 0.6 + noise2(vec2(x * 2.3 - uTime * 0.03, vRise * 70.0)) * 0.4;
  float rise = smoothstep(-0.02, 0.0, vRise) * (1.0 - smoothstep(0.0, 0.055, vRise));
  gl_FragColor = vec4(uColor, smoothstep(0.38, 0.75, n) * rise * uAlpha);
}
`;

/** Open sea under the moon: its light in a glittering path, the horizon's glow on the far water. */
const SEA_FRAGMENT = /* glsl */ `
uniform vec3 uWater;
uniform vec3 uMoonColor;
uniform vec3 uGlow;
uniform vec3 uFlashColor;
uniform float uMoonTurn;
uniform float uTime;
uniform float uFlash;
varying float vRise;
varying float vTurn;
varying float vEnd;
${NOISE_GLSL}
void main() {
  float d = vTurn - uMoonTurn;
  d -= floor(d + 0.5);
  float near = max(-vRise, 0.0);
  // Only a sliver of the sea shows over the ground's far edge: the sky's glow on the far water, a bright line
  // where sea meets sky, and the moon's glittering path.
  vec3 c = uWater * 0.8 + uGlow * (1.6 * exp(-near * 45.0) + 1.2 * exp(-near * 600.0));
  float w = 0.01 + near * 0.6;
  float path = exp(-(d * d) / (w * w));
  float glitter = smoothstep(0.5, 0.8, noise2(vec2(vTurn * 2600.0, near * 1800.0 + uTime * 1.6)));
  c += uMoonColor * path * (0.25 + 1.1 * glitter);
  c += uFlashColor * uFlash * 0.25;
  gl_FragColor = vec4(c, vEnd * (1.0 - smoothstep(-0.0005, 0.0, vRise)));
}
`;

/** A glowing river at the foot of the far hills, flowing, with mist rising off it. */
const RIVER_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
varying float vRise;
varying float vTurn;
varying float vEnd;
${NOISE_GLSL}
void main() {
  // Its banks wind: wider where it bends toward the eye, narrowing to nothing at either end.
  float bend = noise2(vec2(vTurn * 90.0, 7.1));
  float width = (0.007 + 0.016 * bend) * pow(vEnd, 0.7);
  float bank = -0.001 - 0.003 * noise2(vec2(vTurn * 140.0, 1.3));
  float core = smoothstep(bank - width - 0.002, bank - width, vRise) * (1.0 - smoothstep(bank - 0.0015, bank, vRise));
  float ripple = smoothstep(0.4, 0.85, noise2(vec2(vTurn * 1500.0 - uTime * 0.7, vRise * 600.0)));
  float mist = exp(-max(vRise - bank, 0.0) * 50.0) * smoothstep(bank - 0.003, bank + 0.002, vRise);
  float drift = noise2(vec2(vTurn * 260.0 + uTime * 0.06, vRise * 90.0 - uTime * 0.15));
  vec3 c = uColor * (core * (0.35 + 0.6 * ripple) + mist * 0.45 * drift * vEnd);
  gl_FragColor = vec4(c, 1.0);
}
`;

const PLUME_VERTEX = /* glsl */ `
attribute vec2 aUv;
varying vec2 vUv;
void main() {
  vUv = aUv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/** A volcano's smoke, lit red from the crater below. */
const PLUME_FRAGMENT = /* glsl */ `
uniform vec3 uSmoke;
uniform vec3 uGlow;
uniform float uTime;
varying vec2 vUv;
${NOISE_GLSL}
void main() {
  vec3 p = vec3(vUv.x * 3.0, vUv.y * 4.0 - uTime * 0.12, uTime * 0.02);
  float n = fbm(p, 3);
  float side = 1.0 - smoothstep(0.15, 0.5, abs(vUv.x - 0.5));
  float a = smoothstep(0.18, 0.5, n) * side * (1.0 - smoothstep(0.55, 1.0, vUv.y)) * smoothstep(0.0, 0.04, vUv.y);
  vec3 c = mix(uGlow, uSmoke, smoothstep(0.0, 0.3, vUv.y));
  gl_FragColor = vec4(c, a * 0.9);
}
`;

const BOLT_VERTEX = /* glsl */ `
attribute float aAcross;
varying float vAcross;
void main() {
  vAcross = aAcross;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const BOLT_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uFlash;
varying float vAcross;
void main() {
  float a = abs(vAcross);
  vec3 c = mix(vec3(1.0), uColor, smoothstep(0.0, 0.5, a)) * (1.0 - smoothstep(0.35, 1.0, a));
  gl_FragColor = vec4(c * uFlash * 1.6, 1.0);
}
`;

type Mesh = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

/**
 * See-through horizon pieces blend over what is behind them yet stay in the opaque pass: three draws transparent
 * objects after the world, where fog and water would cover enemies near the horizon (D13: readable darkness).
 */
const BLEND = {
  blending: THREE.CustomBlending,
  blendSrc: THREE.SrcAlphaFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
} as const;

/** A band round (part of) the horizon, from `e0` to `e1`: `from` to `to` turns, fading at the ends if `taper`. */
function band(
  from: number,
  to: number,
  e0: number,
  e1: number,
  taper: boolean,
): THREE.BufferGeometry {
  const steps = Math.max(8, Math.ceil((to - from) * 360));
  const positions: number[] = [];
  const turns: number[] = [];
  const ends: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = from + ((to - from) * i) / steps;
    const end = taper ? Math.sin((i / steps) * Math.PI) ** 0.6 : 1;
    positions.push(...place(t, e0), ...place(t, e1));
    turns.push(t, t);
    ends.push(end, end);
    if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aTurn', new THREE.Float32BufferAttribute(turns, 1));
  geometry.setAttribute('aEnd', new THREE.Float32BufferAttribute(ends, 1));
  geometry.setIndex(index);
  return geometry;
}

export class Horizon {
  readonly group = new THREE.Group();
  /** The colour at the horizon: where the world's far darkness fades to (uSky). */
  readonly haze: THREE.Color;
  /** The skyline's shapes (for tests). */
  readonly shape: SkylineShape;
  private readonly meshes: Mesh[] = [];
  private readonly sky: Mesh;
  private readonly bolt: Mesh;
  private readonly flash = { value: 0 };
  private readonly time = { value: 0 };
  private readonly detail = { value: 1 };
  private readonly meteor = { value: -1 };
  private readonly meteorFrom = { value: new THREE.Vector3() };
  private readonly meteorTo = { value: new THREE.Vector3() };
  private flashLeft = 0;
  private nextFlash = 0;
  private meteorLeft = 0;
  private nextMeteor = 0;
  /** Game time (s), for lightning and shooting stars: they hold while the run is paused. */
  private clock = 0;
  /** The view's own random for when and where the sky does things. */
  private readonly next: () => number;

  constructor(private readonly o: HorizonOptions) {
    this.next = random(`${o.seed}:sky`);
    const shape = skyline({ seed: o.seed, sky: o.sky, skyline: o.skyline });
    this.shape = shape;
    const bg = rgb(o.background);
    const ambient = rgb(o.ambient);
    const fog = rgb(o.fog);
    const glow = rgb(o.glow);
    const light = rgb(o.skyline?.landmark?.glow ?? o.glow);
    // Under the earth the vault is darker and the glow stronger: firelight on cavern walls.
    const zenith = o.sky ? add([bg, 0.9], [ambient, 0.07]) : add([bg, 0.6], [ambient, 0.03]);
    const horizon = add([ambient, 0.3], [fog, 0.12], [bg, 0.3]);
    const glowBand = o.sky ? add([glow, 0.24], [fog, 0.05]) : add([glow, 0.24], [fog, 0.08]);
    const dark = add([zenith, 0.6], [bg, 0.4]);
    // The far land the world fades into: the glowing horizon, darkened, as land against the sky.
    const haze = add([horizon, 0.3], [glowBand, 0.3], [dark, 0.7]);
    this.haze = new THREE.Color(haze[0], haze[1], haze[2]);
    const moonColor = add([ambient, 0.35], [[1, 1, 1], 0.62]);
    const flashColor = vec(rgb(o.lightning?.color ?? 0xffffff));
    const time = this.time;
    const flash = this.flash;

    this.sky = this.add(
      new THREE.SphereGeometry(SKY_RADIUS, 48, 24),
      new THREE.ShaderMaterial({
        uniforms: {
          uZenith: { value: vec(zenith) },
          uHorizon: { value: vec(horizon) },
          uHaze: { value: vec(haze) },
          uGlow: { value: vec(glowBand) },
          uCloud: { value: vec(add([dark, 0.75], [horizon, 0.35], [ambient, 0.04])) },
          uMoonDir: { value: direction(shape.moon.t, shape.moon.e) },
          uMoonColor: { value: vec(moonColor) },
          uFlashColor: { value: flashColor },
          uGalaxy: { value: new THREE.Vector3(...shape.galaxy) },
          uMeteorFrom: this.meteorFrom,
          uMeteorTo: this.meteorTo,
          uMeteor: this.meteor,
          uStars: { value: o.sky ? 1 : 0 },
          uClouds: { value: o.sky ? Math.max(0, Math.min(1, o.clouds)) : 0 },
          uFlash: flash,
          uTime: time,
          uDetail: this.detail,
        },
        vertexShader: SKY_VERTEX,
        fragmentShader: SKY_FRAGMENT,
        side: THREE.BackSide,
      }),
      ORDER.sky,
    );

    // The ranges, far to near: from the glowing sky toward the dark (aerial perspective), near ones almost black.
    const lit = add([horizon, 1], [glowBand, 1]);
    const tones = [0.4, 0.62, 0.84];
    const rim = add([glowBand, 0.6], [ambient, 0.05]);
    const moonLit = o.sky ? add([moonColor, 0.16]) : add([glowBand, 0.4]);
    const snow = add([moonColor, 0.5], [lit, 0.35]);
    const mist = add([lit, 0.55], [haze, 0.6]);
    shape.layers.forEach((layer, l) => {
      const color = add([lit, 1 - tones[l]], [dark, tones[l]]);
      this.add(
        this.layerGeometry(layer),
        new THREE.ShaderMaterial({
          uniforms: {
            uColor: { value: vec(color) },
            uBase: { value: vec(haze) },
            uRim: { value: vec(rim) },
            uLightColor: { value: vec(light) },
            uMoonLit: { value: vec(moonLit) },
            uSnow: { value: vec(snow) },
            uFlashColor: { value: flashColor },
            uFlash: flash,
            uTime: time,
          },
          vertexShader: LAYER_VERTEX,
          fragmentShader: LAYER_FRAGMENT,
          side: THREE.DoubleSide,
        }),
        ORDER.layer + l * ORDER.step,
      );
      // Its lights: fires on the hills, the landmark's glow.
      const glows = shape.glows.filter((g) => g.layer === l);
      if (glows.length > 0) {
        this.add(
          this.glowGeometry(glows, glow, light),
          new THREE.ShaderMaterial({
            uniforms: { uTime: time },
            vertexShader: GLOW_VERTEX,
            fragmentShader: GLOW_FRAGMENT,
            blending: THREE.AdditiveBlending,
          }),
          ORDER.layer + l * ORDER.step + 1,
        );
      }
      // Fog drifting in front of the far and middle ranges.
      if (l < 2) {
        this.add(
          band(0, 1, -0.03, 0.07, false),
          new THREE.ShaderMaterial({
            uniforms: {
              uColor: { value: vec(mist) },
              uTime: time,
              uSeed: { value: l * 37.0 },
              uAlpha: { value: o.sky ? 0.5 : 0.6 },
            },
            vertexShader: BAND_VERTEX,
            fragmentShader: MIST_FRAGMENT,
            ...BLEND,
          }),
          ORDER.layer + l * ORDER.step + 2,
        );
      }
    });

    // A volcano's smoke, rising behind the nearer ranges.
    if (shape.plume) {
      this.add(
        this.plumeGeometry(shape.plume.t, shape.plume.e),
        new THREE.ShaderMaterial({
          uniforms: {
            uSmoke: { value: vec(add([haze, 1.1], [light, 0.08])) },
            uGlow: { value: vec(add([light, 0.75])) },
            uTime: time,
          },
          vertexShader: PLUME_VERTEX,
          fragmentShader: PLUME_FRAGMENT,
          ...BLEND,
        }),
        ORDER.layer + 3,
      );
    }

    if (shape.water?.kind === 'sea') {
      const { t, half } = shape.water;
      this.add(
        band(t - half, t + half, FOOT, 0, true),
        new THREE.ShaderMaterial({
          uniforms: {
            uWater: { value: vec(add([haze, 0.75], [zenith, 0.25])) },
            uMoonColor: { value: vec(moonColor) },
            uGlow: { value: vec(glowBand) },
            uFlashColor: { value: flashColor },
            uMoonTurn: { value: shape.moon.t },
            uTime: time,
            uFlash: flash,
          },
          vertexShader: BAND_VERTEX,
          fragmentShader: SEA_FRAGMENT,
          ...BLEND,
        }),
        ORDER.water,
      );
    } else if (shape.water?.kind === 'river') {
      const { t, half } = shape.water;
      this.add(
        band(t - half, t + half, -0.04, 0.06, true),
        new THREE.ShaderMaterial({
          uniforms: { uColor: { value: vec(light) }, uTime: time },
          vertexShader: BAND_VERTEX,
          fragmentShader: RIVER_FRAGMENT,
          blending: THREE.AdditiveBlending,
        }),
        ORDER.water,
      );
    }

    // A lightning bolt striking the far range, rebuilt at each strike.
    const verts = (BOLT_TRUNK + BOLT_BRANCH) * 4;
    const boltGeometry = new THREE.BufferGeometry();
    boltGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(verts * 3), 3),
    );
    const across = new Float32Array(verts);
    const boltIndex: number[] = [];
    for (let s = 0; s < BOLT_TRUNK + BOLT_BRANCH; s++) {
      across.set([-1, 1, -1, 1], s * 4);
      const v = s * 4;
      boltIndex.push(v, v + 1, v + 3, v, v + 3, v + 2);
    }
    boltGeometry.setAttribute('aAcross', new THREE.BufferAttribute(across, 1));
    boltGeometry.setIndex(boltIndex);
    this.bolt = this.add(
      boltGeometry,
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: flashColor }, uFlash: flash },
        vertexShader: BOLT_VERTEX,
        fragmentShader: BOLT_FRAGMENT,
        blending: THREE.AdditiveBlending,
      }),
      ORDER.bolt,
    );
    this.bolt.visible = false;

    this.scheduleFlash();
    this.scheduleMeteor();
  }

  /** Full detail (the Milky Way's dust, finer clouds) or less, with the graphics quality. */
  setDetail(high: boolean): void {
    this.detail.value = high ? 1 : 0;
  }

  private add(geometry: THREE.BufferGeometry, material: THREE.ShaderMaterial, order: number): Mesh {
    // Drawn first, in this order, without depth: the world stands in front of all of it.
    material.depthTest = false;
    material.depthWrite = false;
    // Seen from inside, whichever way its triangles wind.
    if (material.side === THREE.FrontSide) material.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    this.meshes.push(mesh);
    this.group.add(mesh);
    return mesh;
  }

  private layerGeometry(layer: SkylineShape['layers'][number]): THREE.BufferGeometry {
    const positions: number[] = [];
    const attrs: Record<'aTop' | 'aEdge' | 'aLight' | 'aLit' | 'aSnow' | 'aTurn', number[]> = {
      aTop: [],
      aEdge: [],
      aLight: [],
      aLit: [],
      aSnow: [],
      aTurn: [],
    };
    const index: number[] = [];
    const at = (t: number, e: number, top: number, edge: number, light = 0, lit = 0, snow = 0) => {
      positions.push(...place(t, e));
      attrs.aTop.push(top);
      attrs.aEdge.push(edge);
      attrs.aLight.push(light);
      attrs.aLit.push(lit);
      attrs.aSnow.push(snow);
      attrs.aTurn.push(t);
      return attrs.aTop.length - 1;
    };
    for (let i = 0; i <= SEGMENTS; i++) {
      const j = i % SEGMENTS;
      const top = layer.heights[j];
      at(i / SEGMENTS, top, top, top, 0, layer.lit[j], layer.snow[j]);
      at(i / SEGMENTS, FOOT, top, top, 0, layer.lit[j], layer.snow[j]);
    }
    for (let i = 0; i < SEGMENTS; i++) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    // What stands on the ridge, in order: later pieces cover earlier ones.
    for (const piece of layer.pieces) {
      const edge = piece.rim ?? 99;
      piece.points.forEach(([t, e]: Point) => index.push(at(t, e, piece.foot, edge, piece.light)));
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    for (const [name, values] of Object.entries(attrs)) {
      geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, 1));
    }
    geometry.setIndex(index);
    return geometry;
  }

  private glowGeometry(
    glows: SkylineShape['glows'],
    fire: Rgb,
    landmark: Rgb,
  ): THREE.BufferGeometry {
    const positions: number[] = [];
    const corners: number[] = [];
    const seeds: number[] = [];
    const flickers: number[] = [];
    const colors: number[] = [];
    const index: number[] = [];
    glows.forEach((g, n) => {
      const color = g.kind === 'fire' ? fire : landmark;
      const dt = g.size / (Math.PI * 2);
      for (const [cx, cy] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        positions.push(...place(g.t + cx * dt, g.e + cy * g.size, RADIUS - 1));
        corners.push(cx, cy);
        seeds.push(n * 1.618);
        flickers.push(g.kind === 'fire' ? 1 : 0);
        colors.push(...color);
      }
      const v = n * 4;
      index.push(v, v + 1, v + 2, v, v + 2, v + 3);
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('aCorner', new THREE.Float32BufferAttribute(corners, 2));
    geometry.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
    geometry.setAttribute('aFlicker', new THREE.Float32BufferAttribute(flickers, 1));
    geometry.setAttribute('aColor', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(index);
    return geometry;
  }

  private plumeGeometry(t: number, e: number): THREE.BufferGeometry {
    // Narrow at the crater, spreading and leaning with the wind as it rises.
    const corners: [number, number, number, number][] = [
      [-0.012, 0, 0, 0],
      [0.012, 0, 1, 0],
      [0.2, 0.32, 1, 1],
      [-0.06, 0.32, 0, 1],
    ];
    const positions: number[] = [];
    const uvs: number[] = [];
    for (const [x, y, u, v] of corners) {
      positions.push(...place(t + x / (Math.PI * 2), e + y, RADIUS - 2));
      uvs.push(u, v);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('aUv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    return geometry;
  }

  /** A jagged bolt from high in the sky down to the far ridge at turn `t`, with one branch. */
  private strike(t: number): void {
    const ground = heightAt(this.shape.layers[0], t);
    const top = ground + 0.3 + this.next() * 0.15;
    const position = this.bolt.geometry.getAttribute('position') as THREE.BufferAttribute;
    const out = position.array as Float32Array;
    const trunk: [number, number][] = [[t, top]];
    let x = t;
    for (let s = 1; s <= BOLT_TRUNK; s++) {
      x += (this.next() - 0.5) * 0.004;
      trunk.push([x, top + ((ground - top) * s) / BOLT_TRUNK]);
    }
    const from = trunk[4 + Math.floor(this.next() * 6)];
    const branch: [number, number][] = [from];
    const lean = this.next() < 0.5 ? -1 : 1;
    let bx = from[0];
    for (let s = 1; s <= BOLT_BRANCH; s++) {
      bx += lean * 0.0012 + (this.next() - 0.5) * 0.003;
      branch.push([bx, from[1] - s * 0.012]);
    }
    let v = 0;
    const segment = (a: [number, number], b: [number, number], width: number) => {
      for (const [p, w] of [
        [a, width],
        [b, width * 0.85],
      ] as const) {
        const half = w / 2 / (Math.PI * 2);
        out.set(place(p[0] - half, p[1], RADIUS - 3), v * 3);
        out.set(place(p[0] + half, p[1], RADIUS - 3), (v + 1) * 3);
        v += 2;
      }
    };
    for (let s = 0; s < BOLT_TRUNK; s++) segment(trunk[s], trunk[s + 1], 0.005);
    for (let s = 0; s < BOLT_BRANCH; s++)
      segment(branch[s], branch[s + 1], 0.0028 * (1 - s / BOLT_BRANCH));
    position.needsUpdate = true;
    this.bolt.visible = true;
  }

  private scheduleFlash(): void {
    const every = this.o.lightning?.every;
    if (!every) return;
    this.nextFlash = this.clock + every[0] + (every[1] - every[0]) * this.next();
  }

  private scheduleMeteor(): void {
    if (!this.o.sky) return;
    const [a, b] = METEOR_EVERY;
    this.nextMeteor = this.clock + a + (b - a) * this.next();
  }

  /**
   * Keeps the sky round the eye and plays its time: twinkling, drifting clouds and fog, fires, shooting stars and
   * lightning (striking where the view `facing`, in turns, can see it). Returns how bright the lightning is (0–1),
   * so the world can flash with it.
   */
  update(eye: THREE.Vector3, time: number, step: number, facing = 0): number {
    this.group.position.copy(eye);
    this.time.value = time / 1000;
    this.clock += step;
    if (this.o.lightning && this.clock >= this.nextFlash) {
      this.flashLeft = FLASH;
      this.strike(facing + (this.next() - 0.5) * 0.22);
      this.scheduleFlash();
    }
    this.flashLeft = Math.max(0, this.flashLeft - step);
    // A double flicker, as lightning does.
    const k = this.flashLeft / FLASH;
    this.flash.value = k > 0 ? k * (0.6 + 0.4 * Math.abs(Math.sin(k * 18))) : 0;
    this.bolt.visible = this.flash.value > 0;

    if (this.o.sky && this.clock >= this.nextMeteor) {
      // High in the sky, ahead of the view, falling at a slant.
      const t = facing + (this.next() - 0.5) * 0.2;
      const e = 0.45 + this.next() * 0.35;
      const side = this.next() < 0.5 ? -1 : 1;
      this.meteorFrom.value.copy(direction(t, e));
      this.meteorTo.value.copy(direction(t + side * 0.06, e - 0.18));
      this.meteorLeft = METEOR_TIME;
      this.scheduleMeteor();
    }
    if (this.meteorLeft > 0) {
      this.meteorLeft = Math.max(0, this.meteorLeft - step);
      this.meteor.value = this.meteorLeft > 0 ? 1 - this.meteorLeft / METEOR_TIME : -1;
    }
    return this.flash.value;
  }

  dispose(): void {
    for (const mesh of this.meshes) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
