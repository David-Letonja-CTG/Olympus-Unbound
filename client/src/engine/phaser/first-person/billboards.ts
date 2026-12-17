import * as THREE from 'three';
import { LATE_LAYER } from './post';

/**
 * Upright figures for the first-person view (D24, design §3): one instanced quad per figure, batched by texture.
 * A quad stands at its anchor on the ground and turns to the camera's yaw only (cylindrical), so figures stay upright.
 * A flat quad lies on the ground instead, turned by its rotation (fallen columns, floors). An upright quad may turn
 * in its own plane (missiles, to where they head on screen).
 *
 * The opaque batches test alpha and write depth (no sorting); the glow batches add light, write no depth and ignore
 * fog (readability, D13); the soft batches blend smoke and dust over them. Batches are refilled every frame: `begin()`, `push(...)`, `end()`.
 *
 * At Medium and High, upright solid figures are shaded by the frame's lights and the moon through their normal
 * sheets, as in the top-down view: the same floor, strength and moon (spec: first-person-view / FP-35).
 */

/** The most point lights a first-person frame lights the world with (High; Low and Medium use fewer). */
export const MAX_LIGHTS = 16;

/**
 * Shared uniforms of every first-person material: the camera's right, the realm's darkness, the fog and the frame's
 * point lights (x, y on the ground, radius, intensity; colour).
 */
export interface ViewUniforms {
  readonly uRight: { value: THREE.Vector3 };
  readonly uAmbient: { value: THREE.Color };
  readonly uSky: { value: THREE.Color };
  /** Fog start, fog end (world px). */
  readonly uFog: { value: THREE.Vector2 };
  readonly uLights: { value: THREE.Vector4[] };
  readonly uLightColors: { value: THREE.Vector3[] };
  readonly uLightCount: { value: number };
  /** The moon's colour times its strength, and 1 when figures are shaded (Medium, High). */
  readonly uMoon: { value: THREE.Color };
  readonly uShade: { value: number };
  /** 1 when the picture is multisampled: solid figures smooth their outline into coverage (FP-40, FP-46). */
  readonly uEdge: { value: number };
}

export function viewUniforms(): ViewUniforms {
  return {
    uRight: { value: new THREE.Vector3(1, 0, 0) },
    uAmbient: { value: new THREE.Color(0.5, 0.5, 0.6) },
    uSky: { value: new THREE.Color(0.05, 0.05, 0.08) },
    uFog: { value: new THREE.Vector2(150, 1000) },
    uLights: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector4()) },
    uLightColors: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector3()) },
    uLightCount: { value: 0 },
    uMoon: { value: new THREE.Color(0, 0, 0) },
    uShade: { value: 0 },
    uEdge: { value: 0 },
  };
}

/** The shading of figures, as `figure-lighting.ts` sets Phaser's lights in the top-down view. */
export const SHADE = {
  /** A face turned away from every light keeps this much of its colour. */
  floor: 0.85,
  /** How much of a light reaches a figure. */
  strength: 0.3,
  /** A light's height above the ground, as a share of its radius. */
  height: 0.3,
  /** The moon's strength; it shines from the map's upper left, low. */
  moon: 0.3,
} as const;

/**
 * The darkness with distance, shared by billboards and the ground: colour multiplied toward the realm's ambient light
 * as it leaves the god's light, then faded into the sky at the draw distance. Point lights add to the light as the
 * top-down light map's stamps do (braziers, fire, strikes), and a lit place shows through the far darkness.
 * `readable` holds monsters and pickups at a minimum brightness (spec: first-person-view / readability).
 */
export const FOG_GLSL = /* glsl */ `
#define MAX_LIGHTS ${MAX_LIGHTS}
uniform vec3 uAmbient;
uniform vec3 uSky;
uniform vec2 uFog;
uniform vec4 uLights[MAX_LIGHTS];
uniform vec3 uLightColors[MAX_LIGHTS];
uniform int uLightCount;
vec3 darken(vec3 c, vec2 ground, float readable) {
  float dist = distance(ground, cameraPosition.xz);
  float f = smoothstep(uFog.x, uFog.y, dist);
  f = mix(f, min(f, 0.5), readable);
  vec3 lit = vec3(0.0);
  for (int i = 0; i < MAX_LIGHTS; i++) {
    if (i >= uLightCount) break;
    vec4 l = uLights[i];
    float k = 1.0 - smoothstep(0.0, l.z, distance(ground, l.xy));
    lit += uLightColors[i] * (l.w * k * k);
  }
  // A little above white, so a fire tints what stands in the god's own light.
  c *= min(vec3(1.2), mix(vec3(1.0), uAmbient, f) + lit);
  float far = smoothstep(uFog.y * 0.85, uFog.y * 1.15, dist);
  far *= 1.0 - 0.7 * min(1.0, max(lit.r, max(lit.g, lit.b)));
  return mix(c, uSky, far * (1.0 - 0.5 * readable));
}
`;

const VERTEX = /* glsl */ `
attribute vec2 corner;
attribute vec3 iAnchor;
attribute vec4 iSize;
attribute vec4 iUv;
attribute vec4 iTint;
attribute vec4 iExtra;
uniform vec3 uRight;
varying vec2 vUv;
varying vec4 vTint;
varying vec2 vExtra;
varying vec2 vGround;
varying vec3 vWorld;
varying float vFlip;
void main() {
  vec2 local = vec2((corner.x - iSize.z) * iSize.x, (iSize.w - corner.y) * iSize.y);
  vec3 p;
  if (iExtra.z > 0.5 && iExtra.z < 1.5) {
    // Flat on the ground: image x along the world's x, image down along the world's y (+z), turned by the rotation.
    float c = cos(iExtra.w);
    float s = sin(iExtra.w);
    vec2 g = vec2(local.x, -local.y);
    p = iAnchor + vec3(g.x * c - g.y * s, 0.0, g.x * s + g.y * c);
  } else {
    // Upright, turned in its own plane by the rotation (missiles to where they head on screen; 0 for the rest).
    float c = cos(iExtra.w);
    float s = sin(iExtra.w);
    vec2 t = vec2(local.x * c - local.y * s, local.x * s + local.y * c);
    p = iAnchor + uRight * t.x + vec3(0.0, t.y, 0.0);
  }
  vUv = iUv.xy + corner * iUv.zw;
  vTint = iTint;
  vExtra = iExtra.xy;
  // Distance is taken per pixel (large flat floors would darken wrongly if interpolated).
  vGround = p.xz;
  vWorld = p;
  // Only figures are shaded (0 leaves the rest as before); a mirrored one turns its normals' x around.
  vFlip = iExtra.z > 1.5 ? sign(iUv.z) : 0.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform sampler2D map;
uniform sampler2D uNormals;
uniform float uMode;
uniform float uHasNormals;
uniform float uShade;
uniform float uEdge;
uniform float uBakedShadow;
uniform vec3 uRight;
uniform vec3 uMoon;
varying vec2 vUv;
varying vec4 vTint;
varying vec2 vExtra;
varying vec2 vGround;
varying vec3 vWorld;
varying float vFlip;
${FOG_GLSL}
// The sheet's normals (x right, y up, z toward the viewer) stood up on the billboard, which faces the camera.
vec3 shade(vec2 uv) {
  vec3 t = texture2D(uNormals, uv).xyz * 2.0 - 1.0;
  vec3 toward = vec3(-uRight.z, 0.0, uRight.x);
  vec3 n = normalize(uRight * (t.x * vFlip) + vec3(0.0, t.y, 0.0) + toward * t.z);
  vec3 light = vec3(${SHADE.floor.toFixed(2)});
  for (int i = 0; i < MAX_LIGHTS; i++) {
    if (i >= uLightCount) break;
    vec4 l = uLights[i];
    vec3 d = vec3(l.x, l.z * ${SHADE.height.toFixed(2)}, l.y) - vWorld;
    float k = 1.0 - smoothstep(0.0, l.z, length(d.xz));
    light += uLightColors[i] * (min(l.w, 1.0) * k * k * ${SHADE.strength.toFixed(2)}) * max(dot(n, normalize(d)), 0.0);
  }
  // The moon from the map's upper left, low over the horizon.
  light += uMoon * max(dot(n, normalize(vec3(-1.0, 0.3, -1.0))), 0.0);
  return light;
}
void main() {
  vec4 tex = texture2D(map, vUv);
  vec4 c = tex * vTint;
  if (uMode > 1.5) {
    // Soft: smoke and dust, blended and darkened like the world.
    if (c.a < 0.01) discard;
    gl_FragColor = vec4(darken(c.rgb, vGround, 0.0), c.a);
    return;
  }
  if (uMode > 0.5) {
    if (c.a < 0.01) discard;
    gl_FragColor = vec4(c.rgb * c.a, 1.0);
    return;
  }
  // A solid figure's alpha (fading in, or standing at the eye) is a screen door: a fine scatter of its pixels is left
  // out, so it reads as see-through without sorting; the outline below tests the sheet's own alpha.
  if (vTint.a < 0.999) {
    float door = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
    if (door >= vTint.a) discard;
  }
  c.a = tex.a;
  // The outline: with multisampling (Medium, High) the alpha's 0.5 crossing becomes coverage over about a screen
  // pixel, so magnified sheets keep a smooth edge instead of stair steps; Low keeps the hard test.
  float cover = 1.0;
  if (uEdge > 0.5) {
    cover = clamp((c.a - 0.5) / max(fwidth(c.a), 1e-4) + 0.5, 0.0, 1.0);
    if (cover <= 0.0) discard;
  } else if (c.a < 0.5) discard;
  // The top-down sheets carry soft shadows cast on the ground (D15); standing up they would be black shapes: drop
  // them. Eye-level sheets have none (uBakedShadow 0), so their dark, translucent parts stay.
  if (uBakedShadow > 0.5 && tex.a < 0.97 && max(tex.r, max(tex.g, tex.b)) < 0.1) discard;
  // A hit flashes the figure white (vExtra.x), as the top-down view's fill tint.
  c.rgb = mix(c.rgb, vec3(1.0), vExtra.x);
  if (uShade * uHasNormals > 0.5 && vFlip != 0.0) c.rgb *= shade(vUv);
  gl_FragColor = vec4(darken(c.rgb, vGround, vExtra.y), cover);
}
`;

/** What one quad shows: a rectangle of a texture source, in pixels of that source. */
export interface QuadFrame {
  /** The Phaser texture's key, to find its normal sheet. */
  readonly key: string;
  readonly source: TexImageSource;
  readonly sourceWidth: number;
  readonly sourceHeight: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface QuadOptions {
  /** World position on the ground and the height of the anchor above it. */
  readonly x: number;
  readonly y: number;
  readonly lift?: number;
  /** Size of one source pixel in world px (the sprite's scale). */
  readonly scale: number;
  readonly scaleY?: number;
  readonly originX: number;
  readonly originY: number;
  readonly flip?: boolean;
  /** Multiply tint (0xRRGGBB) and alpha. */
  readonly tint?: number;
  readonly alpha?: number;
  /** 0–1 toward white (a hit). */
  readonly flash?: number;
  /** Kept at a minimum brightness in the dark (monsters, pickups). */
  readonly readable?: boolean;
  /**
   * Lies on the ground, turned by `rotation`. An upright quad is turned in its own plane by `rotation` instead
   * (radians, counterclockwise on screen, about its origin).
   */
  readonly flat?: boolean;
  readonly rotation?: number;
  /** A figure (god, monster, companion, merchant), shaded by the lights at Medium and High (FP-35). */
  readonly shaded?: boolean;
}

const STRIDE = { anchor: 3, size: 4, uv: 4, tint: 4, extra: 4 } as const;

/**
 * How a quad is drawn: solid (alpha-tested, writes depth), glow (added light, never darkened) or soft (blended
 * smoke and dust, darkened, writes no depth).
 */
export type Blend = 'solid' | 'glow' | 'soft';
const MODE: Record<Blend, number> = { solid: 0, glow: 1, soft: 2 };

class Batch {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private capacity = 0;
  count = 0;
  private anchor!: THREE.InstancedBufferAttribute;
  private size!: THREE.InstancedBufferAttribute;
  private uv!: THREE.InstancedBufferAttribute;
  private tint!: THREE.InstancedBufferAttribute;
  private extra!: THREE.InstancedBufferAttribute;
  /** Solid batches look for their normal sheet once a frame until it is in. */
  normals: 'wanted' | 'found' | 'none';
  checked = -1;

  constructor(texture: THREE.Texture, uniforms: ViewUniforms, blend: Blend, bakedShadow = true) {
    const glow = blend === 'glow';
    const solid = blend === 'solid';
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('corner', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    // three.js wants a position attribute to count vertices; the shader builds positions itself.
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Array(12).fill(0), 3));
    geometry.setIndex([0, 2, 1, 0, 3, 2]);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        ...uniforms,
        map: { value: texture },
        uMode: { value: MODE[blend] },
        uNormals: { value: texture },
        uHasNormals: { value: 0 },
        uBakedShadow: { value: bakedShadow ? 1 : 0 },
      },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      side: THREE.DoubleSide,
      transparent: !solid,
      depthWrite: solid,
      blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
      // Only takes effect in a multisampled picture; without one the shader's hard test decides.
      alphaToCoverage: solid,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = glow ? 3 : solid ? 0 : 2;
    this.normals = solid ? 'wanted' : 'none';
    this.grow(64);
  }

  setNormals(texture: THREE.Texture): void {
    this.mesh.material.uniforms['uNormals'].value = texture;
    this.mesh.material.uniforms['uHasNormals'].value = 1;
    this.normals = 'found';
  }

  private grow(capacity: number): void {
    const geometry = this.mesh.geometry;
    const make = (name: string, n: number, old?: THREE.InstancedBufferAttribute) => {
      const array = new Float32Array(capacity * n);
      if (old) array.set((old.array as Float32Array).subarray(0, this.count * n));
      const attribute = new THREE.InstancedBufferAttribute(array, n);
      attribute.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(name, attribute);
      return attribute;
    };
    this.anchor = make('iAnchor', STRIDE.anchor, this.anchor);
    this.size = make('iSize', STRIDE.size, this.size);
    this.uv = make('iUv', STRIDE.uv, this.uv);
    this.tint = make('iTint', STRIDE.tint, this.tint);
    this.extra = make('iExtra', STRIDE.extra, this.extra);
    this.capacity = capacity;
  }

  push(frame: QuadFrame, o: QuadOptions): void {
    if (this.count >= this.capacity) this.grow(this.capacity * 2);
    const i = this.count++;
    const a = this.anchor.array as Float32Array;
    a[i * 3] = o.x;
    a[i * 3 + 1] = o.lift ?? 0;
    a[i * 3 + 2] = o.y;
    const s = this.size.array as Float32Array;
    s[i * 4] = frame.width * o.scale;
    s[i * 4 + 1] = frame.height * (o.scaleY ?? o.scale);
    s[i * 4 + 2] = o.originX;
    s[i * 4 + 3] = o.originY;
    const u = this.uv.array as Float32Array;
    const u0 = frame.x / frame.sourceWidth;
    const du = frame.width / frame.sourceWidth;
    u[i * 4] = o.flip ? u0 + du : u0;
    u[i * 4 + 1] = frame.y / frame.sourceHeight;
    u[i * 4 + 2] = o.flip ? -du : du;
    u[i * 4 + 3] = frame.height / frame.sourceHeight;
    const t = this.tint.array as Float32Array;
    const tint = o.tint ?? 0xffffff;
    t[i * 4] = ((tint >> 16) & 0xff) / 255;
    t[i * 4 + 1] = ((tint >> 8) & 0xff) / 255;
    t[i * 4 + 2] = (tint & 0xff) / 255;
    t[i * 4 + 3] = o.alpha ?? 1;
    const e = this.extra.array as Float32Array;
    e[i * 4] = o.flash ?? 0;
    e[i * 4 + 1] = o.readable ? 1 : 0;
    // 0 upright, 1 flat on the ground, 2 an upright figure that is shaded.
    e[i * 4 + 2] = o.flat ? 1 : o.shaded ? 2 : 0;
    e[i * 4 + 3] = o.rotation ?? 0;
  }

  end(): void {
    const geometry = this.mesh.geometry;
    geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    if (this.count === 0) return;
    for (const attribute of [this.anchor, this.size, this.uv, this.tint, this.extra]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.count * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** A batch's key: its blend, and `-late` for quads drawn after the glow is taken (see post.ts, D13). */
type BatchKey = Blend | `${Blend}-late`;

/** Every billboard of the view, one batch per texture source, blend and layer. */
export class Billboards {
  private readonly batches = new Map<TexImageSource, Partial<Record<BatchKey, Batch>>>();
  private readonly textures = new Map<TexImageSource, THREE.Texture>();
  private frame = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly uniforms: ViewUniforms,
    private readonly anisotropy: number,
    /** A texture's normal sheet once it is ready (Medium and High; see figure-lighting.ts). */
    private readonly normalsOf: (key: string) => TexImageSource | undefined = () => undefined,
  ) {}

  begin(): void {
    this.frame++;
    for (const entry of this.batches.values())
      for (const b of Object.values(entry)) if (b) b.count = 0;
  }

  /** Queues a quad; `late` ones are drawn after the glow is taken, so they never bloom (enemy missiles, D13). */
  push(frame: QuadFrame, options: QuadOptions, blend: Blend = 'solid', late = false): void {
    let entry = this.batches.get(frame.source);
    if (!entry) {
      entry = {};
      this.batches.set(frame.source, entry);
    }
    const key: BatchKey = late ? `${blend}-late` : blend;
    let batch = entry[key];
    if (!batch) {
      // Eye-level sheets carry no baked ground shadow (spec: asset-pipeline / eye-level sheets).
      const baked = !frame.key.includes('__fp');
      batch = new Batch(this.texture(frame.source), this.uniforms, blend, baked);
      if (late) batch.mesh.layers.set(LATE_LAYER);
      this.scene.add(batch.mesh);
      entry[key] = batch;
    }
    if (batch.normals === 'wanted' && batch.checked !== this.frame && this.uniforms.uShade.value) {
      batch.checked = this.frame;
      const normals = this.normalsOf(frame.key);
      if (normals) batch.setNormals(this.texture(normals));
    }
    batch.push(frame, options);
  }

  end(): void {
    for (const entry of this.batches.values()) for (const b of Object.values(entry)) b?.end();
  }

  /** The source as a texture, made once: raw colours (no colour space), like the top-down view draws them. */
  texture(source: TexImageSource): THREE.Texture {
    let texture = this.textures.get(source);
    if (!texture) {
      texture =
        source instanceof HTMLCanvasElement
          ? new THREE.CanvasTexture(source)
          : new THREE.Texture(source as THREE.Texture['image']);
      texture.flipY = false;
      texture.anisotropy = this.anisotropy;
      texture.needsUpdate = true;
      this.textures.set(source, texture);
    }
    return texture;
  }

  /** Frees a source's batches and texture (an eye-level sheet let go, see eye-level-sheets.ts). */
  forget(source: TexImageSource): void {
    const entry = this.batches.get(source);
    if (entry)
      for (const b of Object.values(entry)) {
        if (!b) continue;
        this.scene.remove(b.mesh);
        b.dispose();
      }
    this.batches.delete(source);
    this.textures.get(source)?.dispose();
    this.textures.delete(source);
  }

  dispose(): void {
    for (const entry of this.batches.values()) for (const b of Object.values(entry)) b?.dispose();
    for (const t of this.textures.values()) t.dispose();
    this.batches.clear();
    this.textures.clear();
  }
}
