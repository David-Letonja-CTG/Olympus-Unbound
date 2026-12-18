import * as THREE from 'three';

import { MODELS, ModelPart, ModelRecipe } from '../../art/models';
import { FOG_GLSL, ViewUniforms } from './billboards';

/**
 * Solid props in first person (spec: first-person-view / solid props in first person): each prop with a shape recipe
 * (`engine/art/models.ts`) is a flat-shaded mesh built once per sprite and drawn instanced, lit by the frame's point
 * lights and the moon and darkened like the world. Instances are written each frame from the top-down images (place,
 * visibility, sway), so first person follows what top-down shows without state of its own.
 */

/** A merged, non-indexed mesh: positions, flat normals, colours, sway weight and glow. */
export interface PropGeometry {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly colors: Float32Array;
  readonly sway: Float32Array;
  readonly glow: Float32Array;
  /** Its top, in radii. */
  readonly height: number;
  /** Its widest reach from the axis, in radii. */
  readonly reach: number;
}

/** A small, stable hash of a number pair in [0, 1): the same spot always gives the same value. */
export function hash2(x: number, y: number): number {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/** Sides of a round part: the recipe's, halved at Low, never fewer than 6. */
export function sidesOf(recipe: ModelRecipe, low: boolean): number {
  const sides = recipe.sides ?? 12;
  return Math.max(6, low ? Math.round(sides / 2) : sides);
}

function partGeometry(part: ModelPart, sides: number, low: boolean): THREE.BufferGeometry {
  let g: THREE.BufferGeometry;
  // Upright parts stand on their base at `y`; tilted parts and blobs are placed by their centre (by default, resting
  // on the ground).
  let lift = 0;
  switch (part.kind) {
    case 'cylinder': {
      const segments = part.flutes ? Math.max(sides, part.flutes * 2) : sides;
      g = new THREE.CylinderGeometry(
        part.top ?? part.radius,
        part.radius,
        part.height,
        segments,
        1,
      );
      const pos = g.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const r = Math.hypot(x, z);
        if (part.flutes && r > 1e-4) {
          // Grooves: every other ring vertex a little inward.
          const a = Math.atan2(z, x);
          const k = 1 - 0.07 * (0.5 + 0.5 * Math.cos(a * part.flutes));
          pos.setX(i, x * k);
          pos.setZ(i, z * k);
        }
        if (part.jag && pos.getY(i) > part.height / 2 - 1e-4)
          pos.setY(i, pos.getY(i) - part.jag * (r > 1e-4 ? hash2(x * 7.1, z * 3.3) : 0.5));
      }
      lift = part.height / 2;
      break;
    }
    case 'box': {
      g = new THREE.BoxGeometry(part.width, part.height, part.depth);
      if (part.chip) {
        const pos = g.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const y = pos.getY(i);
          const z = pos.getZ(i);
          // The same corner moves the same way in each face it belongs to.
          const h = hash2(x * 3.7 + y * 1.3, z * 5.1 - y * 2.2);
          pos.setXYZ(i, x * (1 - part.chip * h), y, z * (1 - part.chip * (1 - h)));
        }
      }
      lift = part.height / 2;
      break;
    }
    case 'cone':
      g = new THREE.ConeGeometry(part.radius, part.height, sides, 1);
      lift = part.height / 2;
      break;
    case 'lathe':
      g = new THREE.LatheGeometry(
        part.profile.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y)),
        sides,
      );
      break;
    case 'blob': {
      g = new THREE.IcosahedronGeometry(part.radius, low ? 0 : 1);
      const pos = g.getAttribute('position') as THREE.BufferAttribute;
      const squash = part.squash ?? 1;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const k = 1 + (part.jitter ?? 0) * (hash2(x * 9.7 + z * 1.9, y * 6.3) - 0.5) * 2;
        pos.setXYZ(i, x * k, y * k * squash, z * k);
      }
      lift = part.radius * squash;
      break;
    }
  }
  if (part.tilt) g.rotateX(part.tilt);
  if (part.yaw) g.rotateY(part.yaw);
  const centred = part.kind === 'blob' || part.tilt !== undefined;
  g.translate(part.x ?? 0, centred ? (part.y ?? lift) : (part.y ?? 0) + lift, part.z ?? 0);
  const flat = g.index ? g.toNonIndexed() : g;
  if (flat !== g) g.dispose();
  flat.computeVertexNormals();
  return flat;
}

/** Builds a recipe into one flat-shaded mesh (spec: first-person-view / FW-1, FW-6). */
export function buildProp(recipe: ModelRecipe, low: boolean): PropGeometry {
  const sides = sidesOf(recipe, low);
  const parts = recipe.parts.map((part) => ({ part, g: partGeometry(part, sides, low) }));
  const count = parts.reduce((n, { g }) => n + g.getAttribute('position').count, 0);
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sway = new Float32Array(count);
  const glow = new Float32Array(count);
  let at = 0;
  let height = 0;
  let reach = 0;
  for (const { part, g } of parts) {
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const nor = g.getAttribute('normal') as THREE.BufferAttribute;
    // The art's colours as they are: first person's shaders take raw values (first-person-view.ts, rgb).
    const r = ((part.color >> 16) & 0xff) / 255;
    const gr = ((part.color >> 8) & 0xff) / 255;
    const bl = (part.color & 0xff) / 255;
    for (let i = 0; i < pos.count; i++, at++) {
      positions.set([pos.getX(i), pos.getY(i), pos.getZ(i)], at * 3);
      normals.set([nor.getX(i), nor.getY(i), nor.getZ(i)], at * 3);
      colors.set([r, gr, bl], at * 3);
      sway[at] = part.sway ?? 0;
      glow[at] = part.glow ? 1 : 0;
      height = Math.max(height, pos.getY(i));
      reach = Math.max(reach, Math.hypot(pos.getX(i), pos.getZ(i)));
    }
    g.dispose();
  }
  return { positions, normals, colors, sway, glow, height, reach };
}

const VERTEX = /* glsl */ `
attribute vec3 aColor;
attribute float aSway;
attribute float aGlow;
attribute vec2 iLean;
varying vec3 vColor;
varying vec3 vNormal;
varying vec3 vWorld;
varying float vGlow;
varying float vFlicker;
uniform float uTime;
void main() {
  vec4 world = instanceMatrix * vec4(position, 1.0);
  // A tree bends in the wind and a teetering column leans, as their pictures turn in top-down: along the world's x,
  // more the higher (iLean.x radians; iLean.y the instance's own phase).
  world.x += sin(iLean.x) * world.y * aSway;
  vWorld = world.xyz;
  vNormal = normalize(mat3(instanceMatrix) * normal);
  vColor = aColor;
  vGlow = aGlow;
  vFlicker = 0.85 + 0.1 * sin(uTime * 0.011 + iLean.y * 40.0) + 0.05 * sin(uTime * 0.037 + iLean.y * 13.0);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const FRAGMENT = /* glsl */ `
uniform vec3 uMoon;
varying vec3 vColor;
varying vec3 vNormal;
varying vec3 vWorld;
varying float vGlow;
varying float vFlicker;
${FOG_GLSL}
void main() {
  if (vGlow > 0.5) {
    // Fire and lamplight: bright enough to glow (post.ts takes what is above 0.8).
    gl_FragColor = vec4(darken(vColor * 1.6 * vFlicker, vWorld.xz, 1.0), 1.0);
    return;
  }
  vec3 n = normalize(vNormal);
  // The shape: lit from above and from the moon's side, so faces read at every quality.
  vec3 moonDir = normalize(vec3(-1.0, 0.7, -1.0));
  vec3 light = vec3(0.5 + 0.22 * n.y + 0.3 * max(dot(n, moonDir), 0.0)) + uMoon * max(dot(n, moonDir), 0.0);
  for (int i = 0; i < MAX_LIGHTS; i++) {
    if (i >= uLightCount) break;
    vec4 l = uLights[i];
    vec3 d = vec3(l.x, l.z * 0.3, l.y) - vWorld;
    float k = 1.0 - smoothstep(0.0, l.z, length(d.xz));
    light += uLightColors[i] * (min(l.w, 1.0) * k * k * 0.6) * max(dot(n, normalize(d)), 0.0);
  }
  gl_FragColor = vec4(darken(vColor * light, vWorld.xz, 0.0), 1.0);
}
`;

/** One sprite's instances. */
interface Batch {
  readonly mesh: THREE.InstancedMesh;
  readonly lean: THREE.InstancedBufferAttribute;
  readonly geometry: THREE.BufferGeometry;
  readonly capacity: number;
  count: number;
}

/** What first person needs of a static picture to stand a solid prop in its place. */
export interface PropInstance {
  readonly sprite: string;
  readonly x: number;
  readonly y: number;
  /** The ground it blocks (world units). */
  readonly radius: number;
  /** Its picture's turn in top-down: sway or lean (radians). */
  readonly rotation: number;
}

/** The turn of an instance about its axis: hashed from where it stands, so the same prop always looks the same. */
export function yawOf(recipe: ModelRecipe, x: number, y: number): number {
  const h = hash2(x * 0.013, y * 0.017);
  if (recipe.turn === 'none') return 0;
  if (recipe.turn === 'square') return Math.floor(h * 4) * (Math.PI / 2);
  return h * Math.PI * 2;
}

export class SolidProps {
  private readonly batches = new Map<string, Batch>();
  private readonly geometries = new Map<string, PropGeometry>();
  private readonly material: THREE.ShaderMaterial;
  private readonly matrix = new THREE.Matrix4();
  private readonly quaternion = new THREE.Quaternion();
  private readonly position = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private low = false;

  constructor(
    private readonly scene: THREE.Scene,
    uniforms: ViewUniforms,
  ) {
    this.material = new THREE.ShaderMaterial({
      uniforms: { ...uniforms, uTime: { value: 0 } },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
    });
  }

  /** Whether a sprite has a solid shape. */
  has(sprite: string | undefined): sprite is string {
    return sprite !== undefined && MODELS[sprite] !== undefined;
  }

  /** Fewer facets at Low (FW-6): the meshes are built again on a change. */
  setLow(low: boolean): void {
    if (low === this.low) return;
    this.low = low;
    const sprites = [...this.batches.keys()];
    for (const b of this.batches.values()) this.drop(b);
    this.batches.clear();
    this.geometries.clear();
    for (const sprite of sprites) this.prepare(sprite);
  }

  /** Builds a sprite's mesh ahead of its first sight (while the run loads), so seeing it costs no frame. */
  prepare(sprite: string): void {
    const recipe = MODELS[sprite];
    if (recipe && !this.batches.has(sprite))
      this.grow(sprite, recipe, undefined).mesh.visible = false;
  }

  begin(time: number): void {
    (this.material.uniforms['uTime'] as { value: number }).value = time;
    for (const b of this.batches.values()) b.count = 0;
  }

  push(p: PropInstance): void {
    const recipe = MODELS[p.sprite];
    if (!recipe) return;
    let b = this.batches.get(p.sprite);
    if (!b || b.count >= b.capacity) b = this.grow(p.sprite, recipe, b);
    this.position.set(p.x, 0, p.y);
    this.quaternion.setFromAxisAngle(this.up, yawOf(recipe, p.x, p.y));
    this.scale.setScalar(p.radius);
    this.matrix.compose(this.position, this.quaternion, this.scale);
    b.mesh.setMatrixAt(b.count, this.matrix);
    b.lean.setXY(b.count, p.rotation, hash2(p.x, p.y));
    b.count++;
  }

  end(): void {
    for (const b of this.batches.values()) {
      b.mesh.count = b.count;
      b.mesh.visible = b.count > 0;
      if (b.count) {
        // Only the instances in use go to the GPU, not the whole capacity (spec: first-person-view / FP-70).
        for (const [attribute, size] of [
          [b.mesh.instanceMatrix, 16],
          [b.lean, 2],
        ] as const) {
          attribute.clearUpdateRanges();
          attribute.addUpdateRange(0, b.count * size);
          attribute.needsUpdate = true;
        }
      }
    }
  }

  /** The mesh's height and reach for a sprite, in radii (tests and shadows). */
  geometry(sprite: string): PropGeometry | undefined {
    const recipe = MODELS[sprite];
    if (!recipe) return undefined;
    let g = this.geometries.get(sprite);
    if (!g) {
      g = buildProp(recipe, this.low);
      this.geometries.set(sprite, g);
    }
    return g;
  }

  dispose(): void {
    for (const b of this.batches.values()) this.drop(b);
    this.batches.clear();
    this.material.dispose();
  }

  private grow(sprite: string, recipe: ModelRecipe, old: Batch | undefined): Batch {
    const capacity = old ? old.capacity * 2 : 32;
    const built = this.geometry(sprite) ?? buildProp(recipe, this.low);
    const geometry = old?.geometry ?? new THREE.BufferGeometry();
    if (!old) {
      geometry.setAttribute('position', new THREE.BufferAttribute(built.positions, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(built.normals, 3));
      geometry.setAttribute('aColor', new THREE.BufferAttribute(built.colors, 3));
      geometry.setAttribute('aSway', new THREE.BufferAttribute(built.sway, 1));
      geometry.setAttribute('aGlow', new THREE.BufferAttribute(built.glow, 1));
    }
    const lean = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 2), 2);
    lean.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('iLean', lean);
    const mesh = new THREE.InstancedMesh(geometry, this.material, capacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Instances span the arena: culled by the view's own reach, not three.js's bounding sphere.
    mesh.frustumCulled = false;
    const batch: Batch = { mesh, lean, geometry, capacity, count: 0 };
    if (old) {
      for (let i = 0; i < old.count; i++) {
        old.mesh.getMatrixAt(i, this.matrix);
        mesh.setMatrixAt(i, this.matrix);
        lean.setXY(i, old.lean.getX(i), old.lean.getY(i));
      }
      batch.count = old.count;
      this.scene.remove(old.mesh);
      old.mesh.dispose();
    }
    this.scene.add(mesh);
    this.batches.set(sprite, batch);
    return batch;
  }

  private drop(b: Batch): void {
    this.scene.remove(b.mesh);
    b.mesh.dispose();
    b.geometry.dispose();
  }
}
