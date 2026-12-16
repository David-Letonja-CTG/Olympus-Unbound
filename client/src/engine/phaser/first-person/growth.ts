import * as THREE from 'three';

import { GrowthKind, MapGenConfig } from '../../data/types';
import { ArenaData, distanceToPolyline } from '../../maps/generate-arena';
import { terrainField } from '../../maps/ground';
import { FOG_GLSL, ViewUniforms } from './billboards';

/**
 * The ground up close in first person (spec: first-person-view / the ground up close): grass, reeds, pebbles and
 * shards stand on the terrains that name them, around the eye. The place itself is the seed: the world is cut
 * into cells of CELL units, and each cell's growth (where, how tall, turned how) is a hash of the cell, so the same
 * spot always carries the same growth (FW-8). Everything runs in the vertex shader: each instance is a slot of the
 * grid around the eye; it finds its cell from the eye's, reads what grows there from a map of the arena
 * (`MAP_STEP` units a texel), and folds away if nothing does. Walking costs no CPU and allocates nothing.
 */
export const CELL = 16;
/** World units per texel of the growth map. */
export const MAP_STEP = 8;
/** Kinds as the map stores them; 0 is bare. */
export const GROWTH_CODE: Record<GrowthKind, number> = {
  grass: 1,
  reeds: 2,
  pebbles: 3,
  shards: 4,
};
/** Tufts of grass or reeds, and stones, a cell holds at most. */
const TUFTS = 5;
const STONES = 2;
/** Clear ground kept round what blocks (obstacles, props) and along roads, in world units. */
const MARGIN = 3;

export interface GrowthReach {
  /** World units round the eye that carry growth; it thins over the outer half. */
  readonly reach: number;
  /** 0–1: a share of each terrain's own density. */
  readonly density: number;
}

/**
 * The growth map (RGBA, `cols` × `rows`): the colour of what grows in a texel and, in alpha, its kind × 50 plus
 * its density × 49. Bare: alpha 0, as are obstacles, props, roads, plazas, temple floors and the cliff (FW-9).
 */
export function growthMap(
  arena: ArenaData,
  map: MapGenConfig,
): { readonly cols: number; readonly rows: number; readonly pixels: Uint8Array } {
  const field = terrainField(arena, map, MAP_STEP);
  const { cols, rows } = field;
  const pixels = new Uint8Array(cols * rows * 4);
  const byType = map.terrain.types.map((t) => t.growth);
  const b = arena.bounds;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const g = byType[field.types[r * cols + c]];
      const wx = (c + 0.5) * MAP_STEP;
      const wy = (r + 0.5) * MAP_STEP;
      if (!g || g.density <= 0 || wx < b.minX || wy < b.minY || wx > b.maxX || wy > b.maxY)
        continue;
      const o = (r * cols + c) * 4;
      pixels[o] = (g.color >> 16) & 255;
      pixels[o + 1] = (g.color >> 8) & 255;
      pixels[o + 2] = g.color & 255;
      pixels[o + 3] = GROWTH_CODE[g.kind] * 50 + Math.round(Math.min(1, g.density) * 49);
    }
  // Clears the texels whose centre passes `inside`, within a box (world units).
  const clear = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    inside: (x: number, y: number) => boolean,
  ) => {
    const c0 = Math.max(0, Math.floor(x0 / MAP_STEP));
    const c1 = Math.min(cols - 1, Math.floor(x1 / MAP_STEP));
    const r0 = Math.max(0, Math.floor(y0 / MAP_STEP));
    const r1 = Math.min(rows - 1, Math.floor(y1 / MAP_STEP));
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++)
        if (inside((c + 0.5) * MAP_STEP, (r + 0.5) * MAP_STEP)) pixels[(r * cols + c) * 4 + 3] = 0;
  };
  const disc = (x: number, y: number, radius: number) =>
    clear(
      x - radius,
      y - radius,
      x + radius,
      y + radius,
      (px, py) => (px - x) ** 2 + (py - y) ** 2 < radius ** 2,
    );
  for (const o of arena.obstacles) disc(o.x, o.y, o.radius + MARGIN);
  for (const p of arena.props) disc(p.x, p.y, p.radius + MARGIN);
  for (const p of arena.plazas) disc(p.x, p.y, p.radius);
  for (const t of arena.temples)
    clear(t.x - t.width / 2, t.y - t.depth / 2, t.x + t.width / 2, t.y + t.depth / 2, () => true);
  for (const road of arena.roads) {
    const half = road.width / 2 + MARGIN;
    const xs = road.points.filter((_, i) => i % 2 === 0);
    const ys = road.points.filter((_, i) => i % 2 === 1);
    clear(
      Math.min(...xs) - half,
      Math.min(...ys) - half,
      Math.max(...xs) + half,
      Math.max(...ys) + half,
      (px, py) => distanceToPolyline(px, py, road.points) < half,
    );
  }
  return { cols, rows, pixels };
}

/** Slots per side of the grid round the eye for a reach. */
export const gridSide = (reach: number): number => Math.ceil((2 * reach) / CELL) + 1;

const COMMON = /* glsl */ `
#define CELL ${CELL.toFixed(1)}
attribute vec3 aSlot;
uniform vec2 uEye;
uniform float uTime;
uniform sampler2D uMap;
uniform vec2 uMapSize;
uniform float uReach;
uniform float uDensity;
uniform float uSide;
uniform vec2 uWind;
varying vec3 vColor;
varying vec2 vGround;
float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// The cell this slot stands for, the spot in it, what grows there (kind, density) and how far from the eye.
vec2 cellOf() { return floor(uEye / CELL) + aSlot.xy - floor(uSide * 0.5); }
`;

const PLACE = /* glsl */ `
  vec2 cell = cellOf();
  vec2 seed = cell * 1.37 + vec2(aSlot.z * 7.31, aSlot.z * 3.17);
  vec2 at = (cell + vec2(h1(seed), h1(seed + 3.7))) * CELL;
  vec4 m = texture2D(uMap, at / uMapSize);
  float a = floor(m.a * 255.0 + 0.5);
  float kind = floor(a / 50.0);
  float density = mod(a, 50.0) / 49.0;
  float dist = distance(at, uEye);
  float edge = smoothstep(uReach * 0.5, uReach, dist);
  float keep = density * uDensity * (1.0 - edge);
  float turn = h1(seed + 5.3) * 6.2832;
  float size = h1(seed + 2.9);
  vColor = m.rgb * (0.82 + 0.3 * h1(seed + 8.1));
`;

const FOLD = /* glsl */ `gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return;`;

/** Crossed blades: grass (low) and reeds (taller, thinner), swaying with the realm's wind (FW-7). */
const BLADES_VERTEX = /* glsl */ `
${COMMON}
attribute float aTip;
void main() {
  ${PLACE}
  if ((kind != 1.0 && kind != 2.0) || h1(seed + 9.1) >= keep) { ${FOLD} }
  bool reeds = kind == 2.0;
  // Low enough that gems, warnings and feet stay in sight (FW-10, D13).
  float height = (reeds ? 15.0 + 8.0 * size : 5.5 + 5.5 * size) * (1.0 - 0.45 * edge);
  float width = reeds ? 0.55 : 1.0;
  float c = cos(turn);
  float s = sin(turn);
  vec3 p = position * vec3(width * (height * 0.22 + 1.6), height, width * (height * 0.22 + 1.6));
  p.xz = vec2(p.x * c - p.z * s, p.x * s + p.z * c);
  // The wind bends the tips; gusts roll across the ground.
  float gust = 0.55 + 0.45 * sin(uTime * 1.7 + at.x * 0.045 + at.y * 0.03);
  p.xz += uWind * aTip * gust * height * 0.3;
  vColor *= mix(0.38, 0.98, aTip);
  vec3 world = vec3(at.x + p.x, p.y, at.y + p.z);
  vGround = world.xz;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}`;

/** Small stones: rounded pebbles and flat, sharp shards, lying a little sunk into the ground. */
const STONES_VERTEX = /* glsl */ `
${COMMON}
void main() {
  ${PLACE}
  if ((kind != 3.0 && kind != 4.0) || h1(seed + 9.1) >= keep) { ${FOLD} }
  bool shards = kind == 4.0;
  float r = (shards ? 1.6 + 2.2 * size : 1.0 + 1.6 * size) * (1.0 - 0.4 * edge);
  vec3 scale = shards ? vec3(r * 1.5, r * 0.32, r * 0.8) : vec3(r, r * 0.6, r * (0.8 + 0.4 * h1(seed + 1.3)));
  float c = cos(turn);
  float s = sin(turn);
  vec3 p = position * scale;
  p.xz = vec2(p.x * c - p.z * s, p.x * s + p.z * c);
  // Lit from above: the tops pale, the sides darker.
  vColor *= 0.62 + 0.45 * max(normal.y, 0.0);
  vec3 world = vec3(at.x + p.x, p.y + r * 0.12, at.y + p.z);
  vGround = world.xz;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}`;

const FRAGMENT = /* glsl */ `
varying vec3 vColor;
varying vec2 vGround;
${FOG_GLSL}
void main() {
  // Lit and darkened like the ground under it.
  gl_FragColor = vec4(darken(vColor, vGround, 0.0), 1.0);
}`;

/** Three blades round a tuft, each a tapered triangle leaning out; `aTip` 0 at the root, 1 at the tip. */
function bladeGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const tips: number[] = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const ox = Math.cos(a) * 0.35;
    const oz = Math.sin(a) * 0.35;
    // The blade's face turned across its lean, so it is seen from most sides.
    const fx = -Math.sin(a) * 0.5;
    const fz = Math.cos(a) * 0.5;
    positions.push(ox - fx, 0, oz - fz, ox + fx, 0, oz + fz, ox * 2.4, 1, oz * 2.4);
    tips.push(0, 0, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('aTip', new THREE.Float32BufferAttribute(tips, 1));
  return g;
}

function stoneGeometry(): THREE.BufferGeometry {
  // Already one vertex per face corner: its normals are the faces', flat.
  return new THREE.OctahedronGeometry(1, 0);
}

export class Growth {
  private readonly map: THREE.DataTexture;
  private readonly uniforms: Record<string, THREE.IUniform>;
  private readonly blades: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly stones: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private side = 0;

  constructor(
    private readonly scene: THREE.Scene,
    view: ViewUniforms,
    arena: ArenaData,
    terrain: MapGenConfig,
    wind: number,
  ) {
    const { cols, rows, pixels } = growthMap(arena, terrain);
    this.map = new THREE.DataTexture(pixels, cols, rows, THREE.RGBAFormat);
    this.map.magFilter = THREE.NearestFilter;
    this.map.minFilter = THREE.NearestFilter;
    this.map.needsUpdate = true;
    // The weather's wind (world units a second) as a lean; a still realm still stirs a little.
    const lean = Math.min(0.35, 0.06 + wind * 0.006);
    this.uniforms = {
      ...view,
      uEye: { value: new THREE.Vector2() },
      uTime: { value: 0 },
      uMap: { value: this.map },
      uMapSize: { value: new THREE.Vector2(cols * MAP_STEP, rows * MAP_STEP) },
      uReach: { value: 0 },
      uDensity: { value: 0 },
      uSide: { value: 0 },
      uWind: { value: new THREE.Vector2(lean, lean * 0.4) },
    };
    this.blades = this.mesh(bladeGeometry(), BLADES_VERTEX, TUFTS);
    this.stones = this.mesh(stoneGeometry(), STONES_VERTEX, STONES);
  }

  /** The reach and density for a quality (spec: FW-11); sizes the grid of slots. */
  configure(q: GrowthReach): void {
    this.side = gridSide(q.reach);
    this.uniforms['uReach'].value = q.reach;
    this.uniforms['uDensity'].value = q.density;
    this.uniforms['uSide'].value = this.side;
    for (const [mesh, per] of [
      [this.blades, TUFTS],
      [this.stones, STONES],
    ] as const) {
      const count = this.side * this.side * per;
      const slots = new Float32Array(count * 3);
      let o = 0;
      for (let k = 0; k < per; k++)
        for (let j = 0; j < this.side; j++)
          for (let i = 0; i < this.side; i++) {
            slots[o++] = i;
            slots[o++] = j;
            slots[o++] = k;
          }
      mesh.geometry.setAttribute('aSlot', new THREE.InstancedBufferAttribute(slots, 3));
      mesh.geometry.instanceCount = count;
    }
  }

  update(eyeX: number, eyeY: number, time: number): void {
    (this.uniforms['uEye'].value as THREE.Vector2).set(eyeX, eyeY);
    this.uniforms['uTime'].value = time / 1000;
  }

  /** Instances drawn per frame (tests, perf). */
  get slots(): number {
    return this.blades.geometry.instanceCount + this.stones.geometry.instanceCount;
  }

  dispose(): void {
    for (const mesh of [this.blades, this.stones]) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.map.dispose();
  }

  private mesh(
    base: THREE.BufferGeometry,
    vertexShader: string,
    per: number,
  ): THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
    const geometry = new THREE.InstancedBufferGeometry();
    for (const [name, attribute] of Object.entries(base.attributes))
      geometry.setAttribute(name, attribute);
    geometry.setAttribute(
      'aSlot',
      new THREE.InstancedBufferAttribute(new Float32Array(3 * per), 3),
    );
    geometry.instanceCount = 0;
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader,
      fragmentShader: FRAGMENT,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    // Placed in the shader: the mesh's own bounds mean nothing.
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return mesh;
  }
}
