import type { Skyline } from '../../data/types';

/**
 * The shapes of a realm's far horizon (spec: first-person-view / the horizon): layers of ridges, the ruins and the
 * realm's one great sight standing on them, fires on the hills, which slopes the moon lights and where snow lies.
 * Plain numbers only, so the horizon can draw it and tests can read it. Points are `[turn, elevation]`: the turn
 * round the circle (0–1, east = 0, toward south) and the elevation as the tangent of the angle above the horizon.
 * Seeded by the realm's id, so a realm keeps its skyline (D9: original silhouettes, drawn here).
 */

/** Segments round a layer: half a degree each. */
export const SEGMENTS = 720;
/** How far below the horizon the layers reach (tan): under the far edge of the ground. */
export const FOOT = -0.12;
/** Segments round a cavern's roof: finer, for the stalactites' points. */
export const ROOF_SEGMENTS = 1440;
/** How high a cavern's roof reaches (tan): above it the sky draws the same rock. */
export const ROOF_TOP = 1.5;
/** Column width and gap, in turns. */
const COLUMN = 0.4 / 360;
const GAP = 0.6 / 360;
/** One radian round the horizon, in turns: shapes are drawn in tan units both ways, then wrapped. */
const RADIAN = 1 / (Math.PI * 2);

export type Rand = () => number;
export type Point = readonly [number, number];

/** A small seeded random for the skyline: the same realm always gets the same one. */
export function random(seed: string): Rand {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  let s = (h >>> 0) % 2147483646 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Periodic smooth noise round the circle (`points` control points), in 0–1. */
export function ring(next: Rand, points: number): (t: number) => number {
  const v = Array.from({ length: points }, () => next());
  return (t) => {
    const x = (((t % 1) + 1) % 1) * points;
    const i = Math.floor(x);
    const f = x - i;
    const k = (1 - Math.cos(f * Math.PI)) / 2;
    return v[i % points] * (1 - k) + v[(i + 1) % points] * k;
  };
}

/** The signed distance from turn `b` to turn `a`, in -0.5–0.5. */
export const turnDelta = (a: number, b: number): number => {
  const d = (((a - b) % 1) + 1) % 1;
  return d >= 0.5 ? d - 1 : d;
};

/**
 * A flat piece standing on a layer: triangles (every three points). `light` 1 is lit (a temple's light, lava,
 * windows, fruit), 0 the layer's own colour. Its mist fades up from `foot`; its top edge at `rim` catches the light.
 */
export interface Piece {
  readonly points: Point[];
  readonly light: number;
  readonly foot: number;
  readonly rim?: number;
}

/** A light on the skyline: a fire on the hills (flickering) or the realm's landmark (steady). */
export interface Glow {
  readonly layer: number;
  readonly t: number;
  readonly e: number;
  /** Its halo's radius (tan). */
  readonly size: number;
  readonly kind: 'fire' | 'landmark';
}

export interface SkylineLayer {
  /** Ridge height (tan) per segment. */
  readonly heights: Float32Array;
  /** 0–1 per segment: how much the slope faces the moon (or, under the earth, the realm's glow). */
  readonly lit: Float32Array;
  /** Per segment: how deep snow lies below the ridge (tan), 0 for none. */
  readonly snow: Float32Array;
  readonly pieces: Piece[];
}

export interface SkylineShape {
  /** Far to near. */
  readonly layers: SkylineLayer[];
  readonly glows: Glow[];
  /** The moon's turn and elevation (radians); under the earth, where the light comes from. */
  readonly moon: { readonly t: number; readonly e: number };
  /** The Milky Way's pole: the band is the great circle round it. */
  readonly galaxy: readonly [number, number, number];
  readonly landmark?: {
    readonly kind: NonNullable<Skyline['landmark']>['kind'];
    readonly t: number;
    /** Its top (tan). */
    readonly e: number;
  };
  /** A sea or river: its middle turn and half width (turns). */
  readonly water?: { readonly kind: 'sea' | 'river'; readonly t: number; readonly half: number };
  /** Where a volcano's smoke rises from. */
  readonly plume?: { readonly t: number; readonly e: number };
  /** Under a cavern's roof: its lower edge (tan) per roof segment, stalactites hanging from it. */
  readonly roof?: Float32Array;
  /** Where wisps drift: over the middle or near ridge. */
  readonly wisps: readonly { readonly t: number; readonly e: number; readonly layer: number }[];
}

export interface SkylineOptions {
  readonly seed: string;
  /** False under the earth: tall, jagged cavern walls, no moon. */
  readonly sky: boolean;
  readonly skyline?: Skyline;
}

interface LayerSpec {
  readonly high: number;
  readonly low: number;
  readonly broad: number;
  readonly fine: number;
  readonly jagged: boolean;
  readonly ruins: number;
  /** Snow lies above this share of the layer's range (when the realm has snow). */
  readonly snowline?: number;
}

/** Far to near: taller and rockier far off, lower near. */
const OPEN: LayerSpec[] = [
  { high: 0.27, low: 0.04, broad: 9, fine: 44, jagged: false, ruins: 0, snowline: 0.5 },
  { high: 0.15, low: 0.022, broad: 14, fine: 64, jagged: false, ruins: 2, snowline: 0.72 },
  { high: 0.065, low: 0.008, broad: 22, fine: 96, jagged: false, ruins: 1 },
];
const UNDER: LayerSpec[] = [
  { high: 0.4, low: 0.13, broad: 12, fine: 50, jagged: true, ruins: 0 },
  { high: 0.24, low: 0.05, broad: 18, fine: 70, jagged: true, ruins: 0 },
  { high: 0.09, low: 0.01, broad: 26, fine: 110, jagged: true, ruins: 2 },
];

const index = (t: number) => ((Math.round(t * SEGMENTS) % SEGMENTS) + SEGMENTS) % SEGMENTS;

/** The ridge's height at a turn, between segments. */
export function heightAt(layer: { readonly heights: Float32Array }, t: number): number {
  const x = (((t % 1) + 1) % 1) * SEGMENTS;
  const i = Math.floor(x);
  const f = x - i;
  return layer.heights[i % SEGMENTS] * (1 - f) + layer.heights[(i + 1) % SEGMENTS] * f;
}

function ridge(next: Rand, spec: LayerSpec): Float32Array {
  const broad = ring(next, spec.broad);
  const fine = ring(next, spec.fine);
  const crag = ring(next, spec.fine * 4);
  const range = spec.high - spec.low;
  const heights = new Float32Array(SEGMENTS);
  for (let i = 0; i < SEGMENTS; i++) {
    const t = i / SEGMENTS;
    // Sharp crests (1 - |2n - 1|) over a broad swell: rocky ridges rather than rolling hills.
    const crest = 1 - Math.abs(fine(t) * 2 - 1);
    let n = spec.jagged
      ? Math.pow(crest, 1.5) * 0.45 + broad(t) * 0.55
      : broad(t) * 0.6 + crest * 0.3 + crag(t) * 0.1;
    // Peaks stand out of lower ground: lift the high parts more than the low.
    n = Math.pow(n, 1.7);
    heights[i] = spec.low + range * n + (crag(t) - 0.5) * range * 0.05;
  }
  return heights;
}

/** Levels the ground from turn `a0` to `a1` at its lowest, easing into the ridge either side; returns the level. */
function level(heights: Float32Array, a0: number, a1: number, ease = 6): number {
  const first = Math.floor(a0 * SEGMENTS);
  const last = Math.ceil(a1 * SEGMENTS);
  let low = Infinity;
  for (let i = first; i <= last; i++) low = Math.min(low, heights[index(i / SEGMENTS)]);
  for (let i = first - ease; i <= last + ease; i++) {
    const j = index(i / SEGMENTS);
    const k = i < first ? (first - i) / ease : i > last ? (i - last) / ease : 0;
    heights[j] = low + (heights[j] - low) * k;
  }
  return low;
}

/** A quad as two triangles: foot from `a0` to `a1`, its top rising from `top0` to `top1`. */
function quad(a0: number, a1: number, foot: number, top0: number, top1: number): Point[] {
  return [
    [a0, foot],
    [a1, foot],
    [a1, top1],
    [a0, foot],
    [a1, top1],
    [a0, top0],
  ];
}

const block = (
  a0: number,
  a1: number,
  foot: number,
  top: number,
  light = 0,
  rim = true,
): Piece => ({
  points: quad(a0, a1, foot, top, top),
  light,
  foot,
  rim: rim ? top : undefined,
});

/** A temple: a row of columns under a lintel and pediment; its cella lit from within if `lit`. */
function temple(at: number, ground: number, columns: number, tall: number, lit: boolean): Piece[] {
  const width = columns * COLUMN + (columns - 1) * GAP;
  const pieces: Piece[] = [];
  if (lit)
    pieces.push(block(at + COLUMN, at + width - COLUMN, ground, ground + tall * 0.92, 1, false));
  for (let c = 0; c < columns; c++) {
    const c0 = at + c * (COLUMN + GAP);
    pieces.push(block(c0, c0 + COLUMN, ground, ground + tall));
  }
  const top = ground + tall;
  const beam = tall * 0.12;
  const l0 = at - COLUMN * 0.4;
  const l1 = at + width + COLUMN * 0.4;
  const mid = (l0 + l1) / 2;
  const apex = top + beam + (l1 - l0) * Math.PI * 2 * 0.22;
  pieces.push(block(l0, l1, top, top + beam));
  pieces.push({ points: quad(l0, mid, top + beam, top + beam, apex), light: 0, foot: ground });
  pieces.push({ points: quad(mid, l1, top + beam, apex, top + beam), light: 0, foot: ground });
  return pieces;
}

/** Ruins on levelled ground: a temple with its pediment, or a colonnade broken off at many heights. */
function ruins(next: Rand, spec: LayerSpec, heights: Float32Array, at: number): Piece[] {
  const columns = 4 + Math.floor(next() * 5);
  const width = columns * COLUMN + (columns - 1) * GAP;
  const ground = level(heights, at, at + width);
  const tall = (spec.high - spec.low) * (0.55 + 0.25 * next());
  if (next() < 0.5) return temple(at, ground, columns, tall, false);
  const pieces: Piece[] = [];
  for (let c = 0; c < columns; c++) {
    const c0 = at + c * (COLUMN + GAP);
    const top = ground + tall * (0.25 + 0.75 * next());
    pieces.push(block(c0, c0 + COLUMN, ground, top));
    // Now and then a lintel still lies across two broken columns.
    if (c > 0 && next() < 0.3)
      pieces.push(block(c0 - GAP - COLUMN * 0.6, c0 + COLUMN, top - tall * 0.08, top));
  }
  return pieces;
}

/** Raises a mountain round `at` on the ridge: `shape(x)` (0 at the edge, 1 on top) over `half` turns either side. */
function raise(
  heights: Float32Array,
  at: number,
  half: number,
  tall: number,
  shape: (x: number) => number,
): void {
  const base = heightAt({ heights }, at);
  const first = Math.floor((at - half) * SEGMENTS);
  const last = Math.ceil((at + half) * SEGMENTS);
  for (let i = first; i <= last; i++) {
    const j = index(i / SEGMENTS);
    const x = Math.abs(i / SEGMENTS - at) / half;
    if (x >= 1) continue;
    // A little roughness on the flanks, none on top.
    const rough = 1 + (Math.sin(i * 2.7) * 0.5 + Math.sin(i * 7.3) * 0.5) * 0.04 * x;
    heights[j] = Math.max(heights[j], base + tall * shape(1 - x) * rough);
  }
}

/** A summit towering over the far range, a temple lit on its top. */
function summit(layer: SkylineLayer, at: number, glows: Glow[]): number {
  raise(layer.heights, at, 0.05, 0.4, (x) => Math.pow(x, 1.5));
  const columns = 6;
  const width = columns * COLUMN + (columns - 1) * GAP;
  const ground = level(layer.heights, at - width / 2, at + width / 2, 3);
  const tall = 0.026;
  layer.pieces.push(...temple(at - width / 2, ground, columns, tall, true));
  glows.push({ layer: 0, t: at, e: ground + tall * 0.55, size: 0.055, kind: 'landmark' });
  return ground + tall * 1.6;
}

/** A volcano: a cone with a broken crater, lava running down its flanks. */
function volcano(next: Rand, layer: SkylineLayer, at: number, glows: Glow[]): number {
  const half = 0.07;
  const tall = 0.33;
  const rim = 0.88;
  raise(layer.heights, at, half, tall, (x) => {
    const p = Math.pow(x, 1.25);
    // The crater: cut off at the rim, a dip in the middle.
    return p < rim ? p : rim - (p - rim) * 0.3;
  });
  const top = heightAt(layer, at + half * 0.08);
  // Lava pouring from the crater down the mountain's face, winding and narrowing as it cools.
  for (let s = 0; s < 3; s++) {
    let t = at + (s - 1) * half * 0.05;
    let e = top - 0.002;
    let width = 0.006 * RADIAN;
    const drift = (s - 1) * 0.35 + (next() - 0.5) * 0.3;
    const points: Point[] = [];
    for (let k = 0; k < 12; k++) {
      const t1 = t + (drift + (next() - 0.5) * 0.8) * half * 0.05;
      const e1 = e - tall * (0.04 + 0.03 * next());
      // Kept on the mountain: never past its flank.
      const limit = half * 0.8 * Math.max(0.05, (top - e1) / tall);
      const t2 = at + Math.max(-limit, Math.min(limit, t1 - at));
      const w = width * 0.88;
      points.push(
        [t - width, e],
        [t + width, e],
        [t2 + w, e1],
        [t - width, e],
        [t2 + w, e1],
        [t2 - w, e1],
      );
      t = t2;
      e = e1;
      width = w;
    }
    layer.pieces.push({ points, light: 1, foot: top });
  }
  glows.push({ layer: 0, t: at, e: top + 0.004, size: 0.06, kind: 'landmark' });
  return top;
}

/** A vast tree, its limbs forking to leafy crowns; glowing fruit among the leaves if `fruit`. */
function tree(next: Rand, layer: SkylineLayer, at: number, fruit: boolean, glows: Glow[]): number {
  const ground = level(layer.heights, at - 0.012, at + 0.012, 8);
  const size = 0.25;
  const pieces: Piece[] = [];
  const crowns: Point[] = [];
  let top = ground;
  const toTurn = (x: number) => at + x * RADIAN;
  // Roots flaring into the ground.
  pieces.push({
    points: [
      [toTurn(-size * 0.09), ground],
      [toTurn(size * 0.09), ground],
      [toTurn(size * 0.03), ground + size * 0.08],
      [toTurn(-size * 0.09), ground],
      [toTurn(size * 0.03), ground + size * 0.08],
      [toTurn(-size * 0.03), ground + size * 0.08],
    ],
    light: 0,
    foot: ground,
  });
  const limb = (
    x: number,
    y: number,
    angle: number,
    length: number,
    width: number,
    depth: number,
  ) => {
    const x1 = x + Math.cos(angle) * length;
    const y1 = y + Math.sin(angle) * length;
    const w1 = width * 0.68;
    // Across the limb: perpendicular to it.
    const px = -Math.sin(angle);
    const py = Math.cos(angle);
    const a: Point = [toTurn(x - px * width), y - py * width];
    const b: Point = [toTurn(x + px * width), y + py * width];
    const c: Point = [toTurn(x1 + px * w1), y1 + py * w1];
    const d: Point = [toTurn(x1 - px * w1), y1 - py * w1];
    pieces.push({ points: [a, b, c, a, c, d], light: 0, foot: ground });
    top = Math.max(top, y1);
    if (depth === 0) {
      crowns.push([x1, y1]);
      return;
    }
    const forks = next() < 0.3 ? 3 : 2;
    for (let k = 0; k < forks; k++) {
      const spread = (k / (forks - 1) - 0.5) * (0.7 + 0.5 * next());
      // Limbs lean back toward the sky as they spread.
      const lean = (Math.PI / 2 - angle) * 0.25;
      limb(x1, y1, angle + spread + lean, length * (0.72 + 0.1 * next()), w1, depth - 1);
    }
  };
  limb(0, ground, Math.PI / 2 + (next() - 0.5) * 0.1, size * 0.34, size * 0.05, 5);
  // Crowns of leaves at the limbs' ends: rough discs.
  for (const [x, y] of crowns) {
    const r = size * (0.08 + 0.05 * next());
    const sides = 9;
    const points: Point[] = [];
    for (let s = 0; s < sides; s++) {
      const a0 = (s / sides) * Math.PI * 2;
      const a1 = ((s + 1) / sides) * Math.PI * 2;
      const r0 = r * (0.8 + 0.2 * Math.sin(s * 2.1 + x * 40));
      const r1 = r * (0.8 + 0.2 * Math.sin((s + 1) * 2.1 + x * 40));
      points.push(
        [toTurn(x), y],
        [toTurn(x + Math.cos(a0) * r0), y + Math.sin(a0) * r0],
        [toTurn(x + Math.cos(a1) * r1), y + Math.sin(a1) * r1],
      );
    }
    pieces.push({ points, light: 0, foot: ground });
    top = Math.max(top, y + r);
    if (fruit && next() < 0.45) {
      const fx = x + (next() - 0.5) * r;
      const fy = y + (next() - 0.5) * r;
      glows.push({ layer: 1, t: toTurn(fx), e: fy, size: 0.009, kind: 'landmark' });
    }
  }
  layer.pieces.push(...pieces);
  return top;
}

/** A stepped palace, its windows lit here and there, a lit gate in the middle. */
function palace(next: Rand, layer: SkylineLayer, at: number, glows: Glow[]): number {
  const half = 0.042;
  const ground = level(layer.heights, at - half, at + half, 8);
  const tier = 0.05;
  const pieces: Piece[] = [];
  let top = ground;
  const tiers = [1, 0.74, 0.46];
  tiers.forEach((w, k) => {
    const foot = ground + k * tier;
    top = foot + tier;
    pieces.push(block(at - half * w, at + half * w, ground, top));
    // A row of windows on each tier, about half of them lit.
    const pitch = 0.0028;
    const count = Math.floor((half * w * 2 - pitch) / pitch);
    for (let i = 0; i < count; i++) {
      if (next() < 0.45) continue;
      const x = at - half * w + pitch * (i + 0.75);
      pieces.push(block(x, x + pitch * 0.4, foot + tier * 0.3, foot + tier * 0.7, 1, false));
    }
  });
  // A tower over the middle, and the lit gate below.
  pieces.push(block(at - half * 0.08, at + half * 0.08, ground, top + tier * 1.4));
  pieces.push(block(at - half * 0.05, at + half * 0.05, ground, ground + tier * 0.6, 1, false));
  glows.push({
    layer: 1,
    t: at - half * 0.1,
    e: ground + tier * 0.4,
    size: 0.014,
    kind: 'landmark',
  });
  glows.push({
    layer: 1,
    t: at + half * 0.1,
    e: ground + tier * 0.4,
    size: 0.014,
    kind: 'landmark',
  });
  layer.pieces.push(...pieces);
  return top + tier * 1.4;
}

/** Lowers every layer (or only `which`) toward the horizon round `at`: a bay of open sea or a river valley. */
function carve(
  layers: SkylineLayer[],
  at: number,
  half: number,
  floor: number,
  which?: number,
): void {
  layers.forEach((layer, l) => {
    if (which !== undefined && l !== which) return;
    for (let i = 0; i < SEGMENTS; i++) {
      const x = Math.abs(turnDelta(i / SEGMENTS, at)) / half;
      if (x >= 1) continue;
      const k = x < 0.6 ? 0 : (1 - Math.cos(((x - 0.6) / 0.4) * Math.PI)) / 2;
      layer.heights[i] = Math.min(layer.heights[i], floor + (layer.heights[i] - floor) * k);
    }
  });
}

/** Which way the slopes face the light: 1 where a slope turns fully toward it. */
function lighting(layer: SkylineLayer, light: number): void {
  const h = layer.heights;
  for (let i = 0; i < SEGMENTS; i++) {
    const slope = (h[(i + 1) % SEGMENTS] - h[(i + SEGMENTS - 1) % SEGMENTS]) * (SEGMENTS / 2);
    // The light lies toward rising turns where this is positive: slopes falling that way face it.
    const side = Math.sin((light - i / SEGMENTS) * Math.PI * 2);
    layer.lit[i] =
      Math.max(0, Math.min(1, -slope * Math.sign(side) * 0.12)) * (0.35 + 0.65 * Math.abs(side));
  }
  // Smoothed over a few degrees, so faces catch the light rather than single segments.
  const raw = layer.lit.slice();
  for (let i = 0; i < SEGMENTS; i++) {
    let sum = 0;
    for (let k = -4; k <= 4; k++) sum += raw[(i + k + SEGMENTS) % SEGMENTS];
    layer.lit[i] = sum / 9;
  }
}

function snowfall(layer: SkylineLayer, spec: LayerSpec): void {
  if (spec.snowline === undefined) return;
  const line = spec.low + (spec.high - spec.low) * spec.snowline;
  for (let i = 0; i < SEGMENTS; i++) {
    const h = layer.heights[i];
    layer.snow[i] = h > line ? (h - line) * 0.4 + 0.003 : 0;
  }
}

/** A cavern's roof: a rough vault with stalactites of every size hanging from it, some in clusters. */
function roof(next: Rand): Float32Array {
  const broad = ring(next, 10);
  const fine = ring(next, 70);
  const edge = new Float32Array(ROOF_SEGMENTS);
  for (let i = 0; i < ROOF_SEGMENTS; i++) {
    const t = i / ROOF_SEGMENTS;
    edge[i] = 0.62 + 0.22 * broad(t) + 0.06 * fine(t);
  }
  const hang = (at: number, length: number, half: number) => {
    const first = Math.floor((at - half) * ROOF_SEGMENTS);
    const last = Math.ceil((at + half) * ROOF_SEGMENTS);
    const top =
      edge[((Math.round(at * ROOF_SEGMENTS) % ROOF_SEGMENTS) + ROOF_SEGMENTS) % ROOF_SEGMENTS];
    for (let i = first; i <= last; i++) {
      const j = ((i % ROOF_SEGMENTS) + ROOF_SEGMENTS) % ROOF_SEGMENTS;
      const x = Math.abs(i / ROOF_SEGMENTS - at) / half;
      if (x >= 1) continue;
      edge[j] = Math.min(edge[j], top - length * Math.pow(1 - x, 1.8));
    }
  };
  for (let c = 0; c < 26; c++) {
    // A cluster: one long stalactite among shorter ones.
    const at = next();
    const length = 0.1 + 0.2 * next() * next();
    hang(at, length, 0.003 + 0.004 * next());
    for (let k = 0; k < 4; k++) {
      const l = length * (0.2 + 0.5 * next());
      hang(at + (next() - 0.5) * 0.02, l, 0.0015 + 0.003 * next());
    }
  }
  return edge;
}

/** Picks a turn for something that should keep clear of the turns in `clear` (each `[turn, half width]`). */
function clearTurn(next: Rand, clear: readonly (readonly [number, number])[]): number {
  let t = next();
  for (let tries = 0; tries < 12; tries++) {
    if (clear.every(([c, half]) => Math.abs(turnDelta(t, c)) > half)) return t;
    t = next();
  }
  return t;
}

export function skyline(o: SkylineOptions): SkylineShape {
  const next = random(o.seed);
  const specs = o.sky ? OPEN : UNDER;
  const moon = { t: next(), e: 0.32 + next() * 0.25 };
  const gx = next() - 0.5;
  const gz = next() - 0.5;
  const gl = Math.hypot(gx, 0.7, gz);
  const galaxy: [number, number, number] = [gx / gl, 0.7 / gl, gz / gl];
  const sight = o.skyline?.landmark;
  const at = next();
  const layers: SkylineLayer[] = specs.map((spec) => ({
    heights: ridge(next, spec),
    lit: new Float32Array(SEGMENTS),
    snow: new Float32Array(SEGMENTS),
    pieces: [],
  }));
  const glows: Glow[] = [];
  const clear: [number, number][] = [];
  let water: SkylineShape['water'];
  let landmark: SkylineShape['landmark'];
  let plume: SkylineShape['plume'];

  if (sight?.kind === 'sea') {
    // Open sea under the moon: every layer falls away to a bay, and the moon hangs low over it.
    water = { kind: 'sea', t: at, half: 0.11 };
    carve(layers, at, water.half, -0.004);
    moon.t = at;
    moon.e = 0.2 + next() * 0.08;
    landmark = { kind: 'sea', t: at, e: 0 };
  } else if (sight?.kind === 'river') {
    // A river along the foot of the far walls: the near ground falls away before it.
    water = { kind: 'river', t: at, half: 0.13 };
    carve(layers, at, water.half, 0.002, 2);
    landmark = { kind: 'river', t: at, e: 0 };
  } else if (sight?.kind === 'summit') {
    landmark = { kind: 'summit', t: at, e: summit(layers[0], at, glows) };
  } else if (sight?.kind === 'volcano') {
    const top = volcano(next, layers[0], at, glows);
    landmark = { kind: 'volcano', t: at, e: top };
    plume = { t: at, e: top };
  } else if (sight?.kind === 'tree') {
    // The near hills fall away before it, so it stands whole from its roots.
    carve(layers, at, 0.035, 0.004, 2);
    landmark = {
      kind: 'tree',
      t: at,
      e: tree(next, layers[1], at, sight.glow !== undefined, glows),
    };
  } else if (sight?.kind === 'palace') {
    carve(layers, at, 0.075, 0.004, 2);
    landmark = { kind: 'palace', t: at, e: palace(next, layers[1], at, glows) };
  }
  if (landmark) clear.push([at, water ? water.half + 0.01 : 0.07]);

  // Ruins on the middle and near ridges, clear of the landmark.
  specs.forEach((spec, l) => {
    for (let r = 0; r < spec.ruins; r++) {
      const t = clearTurn(next, clear);
      layers[l].pieces.push(...ruins(next, spec, layers[l].heights, t));
      clear.push([t, 0.02]);
    }
  });

  // Fires on the hills: on the middle and near ridges by turns.
  const fires = o.skyline?.fires ?? 0;
  for (let f = 0; f < fires; f++) {
    const l = 1 + (f % 2);
    const t = clearTurn(next, clear);
    const size = 0.016 + next() * 0.006;
    glows.push({ layer: l, t, e: heightAt(layers[l], t) + size * 0.15, size, kind: 'fire' });
    clear.push([t, 0.015]);
  }

  layers.forEach((layer, l) => {
    lighting(layer, moon.t);
    if (o.skyline?.snow && o.sky) snowfall(layer, specs[l]);
  });
  // The summit keeps its snow whatever the realm's snowline.
  if (landmark?.kind === 'summit' && o.skyline?.snow) {
    const layer = layers[0];
    for (let i = 0; i < SEGMENTS; i++) {
      if (Math.abs(turnDelta(i / SEGMENTS, at)) < 0.05) {
        layer.snow[i] = Math.max(layer.snow[i], (layer.heights[i] - 0.24) * 0.5);
      }
    }
  }
  // Drawn last from the random, so the shapes above stay as they were.
  const wisps: { t: number; e: number; layer: number }[] = [];
  for (let w = 0; w < (o.skyline?.wisps ?? 0); w++) {
    const l = 1 + (w % 2);
    const t = next();
    wisps.push({ t, e: heightAt(layers[l], t) + 0.004 + next() * 0.02, layer: l });
  }
  const vault = o.skyline?.cavern && !o.sky ? roof(next) : undefined;
  return { layers, glows, moon, galaxy, landmark, water, plume, roof: vault, wisps };
}
