import * as THREE from 'three';
import { AssetFile, AssetManifest, HandsSheet, StrikeGroup } from '../../data/assets';
import { playerLook, skinnedSprite } from '../../sim/look';
import { FramePlayer } from '../../sim/world-frame';
import { MAX_LIGHTS, SHADE, ViewUniforms } from './billboards';

/**
 * The god's hands in first person (spec: first-person-view / the god's hands in first person): its arms and the held
 * weapon from their hands sheets (art/blender/hands.py), drawn last into the picture, after the glow was taken and
 * before the grade (post.ts): graded like the world, but never blooming or lost in the fog (D13). Each sheet's frame
 * is the whole 16:9 view from the god's eyes, so it covers the screen at its height and keeps first person's
 * perspective; the arms come first and the weapon over them (its layer already hides what the fist covers).
 */

/** Sheets not drawn for this long are let go (ms): a weapon changed hands, the god changed. */
export const HANDS_RELEASE_AFTER = 30_000;
/** The hands' height above the ground (world px), for the angle the lights reach them at: about the chest. */
const HANDS_HEIGHT = 34;

type Loaded =
  | { readonly state: 'loading' }
  | { readonly state: 'none' }
  | {
      readonly state: 'ready';
      readonly colour: THREE.Texture;
      readonly normals?: THREE.Texture;
      used: number;
    };

/**
 * Hands sheets, each loaded the first time it is drawn, at every quality (FH-15: never for top-down). A sheet that
 * fails is not drawn and not asked for again (FH-11).
 */
export class HandsSheets {
  private readonly sheets = new Map<string, Loaded>();

  constructor(
    private readonly load: (url: string) => Promise<TexImageSource> = loadImage,
    private readonly texture: (source: TexImageSource) => THREE.Texture = makeTexture,
  ) {}

  /** The sheet's textures once in; asks for it otherwise. */
  get(
    sheet: HandsSheet,
    now: number,
  ): { colour: THREE.Texture; normals?: THREE.Texture } | undefined {
    const loaded = this.sheets.get(sheet.url) ?? this.request(sheet);
    if (loaded.state !== 'ready') return undefined;
    loaded.used = now;
    return loaded;
  }

  /** Lets go of sheets not drawn for `HANDS_RELEASE_AFTER`, freeing their textures. */
  release(now: number): void {
    for (const [url, loaded] of this.sheets) {
      if (loaded.state !== 'ready' || now - loaded.used < HANDS_RELEASE_AFTER) continue;
      loaded.colour.dispose();
      loaded.normals?.dispose();
      this.sheets.delete(url);
    }
  }

  dispose(): void {
    this.release(Infinity);
  }

  private request(sheet: HandsSheet): Loaded {
    const loading: Loaded = { state: 'loading' };
    this.sheets.set(sheet.url, loading);
    Promise.all([this.load(sheet.url), this.load(sheet.normals).catch(() => undefined)]).then(
      ([colour, normals]) =>
        this.sheets.set(sheet.url, {
          state: 'ready',
          colour: this.texture(colour),
          normals: normals ? this.texture(normals) : undefined,
          used: 0,
        }),
      () => this.sheets.set(sheet.url, { state: 'none' }),
    );
    return loading;
  }
}

/**
 * Where a sheet's frame `index` lies in its sheet, as a share of the sheet (u, v from the top left, width, height),
 * for a sheet of `columns` frames across and `rows` down.
 */
export function frameRect(
  index: number,
  columns: number,
  rows: number,
): readonly [number, number, number, number] {
  return [(index % columns) / columns, Math.floor(index / columns) / rows, 1 / columns, 1 / rows];
}

/** What the hands show this frame. */
export interface HandsDraw {
  readonly arms?: HandsSheet;
  readonly weapon?: HandsSheet;
  /** The sheet frame, the same for both layers. */
  readonly frame: number;
  /** Offsets from rest (screen heights) and roll (radians), hands-motion.ts. */
  readonly x: number;
  readonly y: number;
  readonly roll: number;
  /** Shade by the normal sheets (Medium and High). */
  readonly shaded: boolean;
  /** The skin's recolour of the arms (multiplied, as `recolorCanvas`); white for none (spec: FH-3). */
  readonly armsTint: number;
  /** An evolved weapon's glow added over it: its colour and how much (the pulse; 0 for none, spec: FH-3). */
  readonly weaponGlow: number;
  readonly glowAmount: number;
  /** Where the god stands and which way the view faces (world), for the lights. */
  readonly eyeX: number;
  readonly eyeY: number;
  readonly dirX: number;
  readonly dirY: number;
  readonly time: number;
}

/** What the hands show of the god, apart from the frame and its motion. */
export type HandsLook = Pick<HandsDraw, 'arms' | 'weapon' | 'armsTint' | 'weaponGlow'> & {
  readonly group: StrikeGroup;
};

/**
 * The god's arms and held weapon (spec: first-person-view / the god's hands in first person): the arms from the
 * god's figure file, the held weapon (the one top-down draws, `playerLook`) from its layer file, in the strike group
 * that layer's hands name; a weapon without hands shows the arms casting, empty-handed (FH-2). A skin's recolour of
 * the figure tints the arms, and an evolved weapon glows in its colour (FH-3). Undefined for a god without a figure.
 */
export function handsLook(
  manifest: AssetManifest,
  files: ReadonlyMap<string, AssetFile>,
  me: Pick<FramePlayer, 'god' | 'skin' | 'gear' | 'loadout'>,
): HandsLook | undefined {
  const figure = me.god.figure;
  if (!figure) return undefined;
  const gear = me.gear ?? (me.loadout ? playerLook(me.loadout) : undefined);
  const weaponHands = gear?.weapon
    ? files.get(`weapon_${figure.body}_${gear.weapon}`)?.hands
    : undefined;
  const group = (weaponHands && (Object.keys(weaponHands)[0] as StrikeGroup)) || 'cast';
  return {
    group,
    arms: files.get(figure.sprite)?.hands?.[group],
    weapon: weaponHands?.[group],
    armsTint: manifest.sprites[skinnedSprite(figure.sprite, me.skin)]?.recolor ?? 0xffffff,
    weaponGlow: gear?.evolutionColor ?? 0,
  };
}

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
#define MAX_LIGHTS ${MAX_LIGHTS}
uniform sampler2D map;
uniform sampler2D uNormals;
uniform vec4 uRect;
uniform float uShaded;
uniform vec2 uEye;
uniform vec2 uRight;
uniform vec2 uForward;
uniform vec3 uMoon;
uniform vec4 uLights[MAX_LIGHTS];
uniform vec3 uLightColors[MAX_LIGHTS];
uniform int uLightCount;
uniform vec3 uTint;
uniform vec3 uGlow;
varying vec2 vUv;
void main() {
  vec2 uv = uRect.xy + vec2(vUv.x, 1.0 - vUv.y) * uRect.zw;
  vec4 c = texture2D(map, uv);
  if (c.a < 0.01) discard;
  // The sheet's normals are in the eyes' own space (x right, y up, z toward the viewer): a light is turned into it.
  vec3 n = normalize(texture2D(uNormals, uv).xyz * 2.0 - 1.0);
  vec3 light = vec3(uShaded > 0.5 ? ${SHADE.floor.toFixed(2)} : 1.0);
  for (int i = 0; i < MAX_LIGHTS; i++) {
    if (i >= uLightCount) break;
    vec4 l = uLights[i];
    vec2 d = l.xy - uEye;
    float k = 1.0 - smoothstep(0.0, l.z, length(d));
    vec3 tint = uLightColors[i] * (min(l.w, 1.0) * k * k * ${SHADE.strength.toFixed(2)});
    vec3 dir = normalize(vec3(dot(d, uRight), l.z * ${SHADE.height.toFixed(2)} - ${HANDS_HEIGHT.toFixed(1)}, -dot(d, uForward)) + vec3(0.0, 0.0, 1e-3));
    light += uShaded > 0.5 ? tint * max(dot(n, dir), 0.0) : tint;
  }
  vec2 moon = vec2(-1.0, -1.0);
  light += uShaded > 0.5 ? uMoon * max(dot(n, normalize(vec3(dot(moon, uRight), 0.3, -dot(moon, uForward)))), 0.0) : vec3(0.0);
  // The glow is added unlit, as the top-down view's additive copy of the weapon layer tinted in the glow's colour.
  gl_FragColor = vec4(c.rgb * uTint * min(light, vec3(1.2)) + c.rgb * uGlow, c.a);
}
`;

interface Layer {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  readonly uniforms: Record<string, THREE.IUniform>;
}

/** The hands' own little scene: two quads in screen space over the finished picture. */
export class HandsView {
  private readonly scene = new THREE.Scene();
  /** x across the screen (screen heights, 0 at the centre), y up from the bottom edge (0–1). */
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, 0, -1, 1);
  private readonly geometry = new THREE.PlaneGeometry(16 / 9, 1).translate(0, 0.5, 0);
  private readonly arms: Layer;
  private readonly weapon: Layer;
  private readonly flatNormal = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);

  constructor(
    view: ViewUniforms,
    private readonly sheets = new HandsSheets(),
  ) {
    this.flatNormal.needsUpdate = true;
    this.arms = this.layer(view, 0);
    this.weapon = this.layer(view, 1);
  }

  /** Draws the hands into the renderer's target (the picture, post.ts), over what is there. */
  render(renderer: THREE.WebGLRenderer, aspect: number, d: HandsDraw): void {
    this.camera.left = -aspect / 2;
    this.camera.right = aspect / 2;
    this.camera.updateProjectionMatrix();
    const shown = [
      this.show(this.arms, d.arms, d, d.armsTint, 0, 0),
      this.show(this.weapon, d.weapon, d, 0xffffff, d.weaponGlow, d.glowAmount),
    ];
    if (!shown.some(Boolean)) return;
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.render(this.scene, this.camera);
    renderer.autoClear = autoClear;
  }

  /** Lets go of sheets no longer drawn. */
  release(now: number): void {
    this.sheets.release(now);
  }

  dispose(): void {
    this.sheets.dispose();
    this.geometry.dispose();
    this.arms.mesh.material.dispose();
    this.weapon.mesh.material.dispose();
    this.flatNormal.dispose();
  }

  private show(
    layer: Layer,
    sheet: HandsSheet | undefined,
    d: HandsDraw,
    tint: number,
    glow: number,
    glowAmount: number,
  ): boolean {
    const textures = sheet && this.sheets.get(sheet, d.time);
    layer.mesh.visible = !!textures;
    if (!sheet || !textures) return false;
    const u = layer.uniforms;
    const image = textures.colour.image as { width: number; height: number };
    const columns = Math.max(1, Math.round(image.width / sheet.frameWidth));
    const rows = Math.max(1, Math.round(image.height / sheet.frameHeight));
    const [x, y, w, h] = frameRect(d.frame, columns, rows);
    u['map'].value = textures.colour;
    u['uNormals'].value = textures.normals ?? this.flatNormal;
    (u['uRect'].value as THREE.Vector4).set(x, y, w, h);
    u['uShaded'].value = d.shaded && textures.normals ? 1 : 0;
    (u['uEye'].value as THREE.Vector2).set(d.eyeX, d.eyeY);
    // The view's right of east is south: the world's (x, y) right of (dirX, dirY) is (-dirY, dirX).
    (u['uRight'].value as THREE.Vector2).set(-d.dirY, d.dirX);
    (u['uForward'].value as THREE.Vector2).set(d.dirX, d.dirY);
    setColour(u['uTint'].value as THREE.Vector3, tint, 1);
    setColour(u['uGlow'].value as THREE.Vector3, glow, glowAmount);
    layer.mesh.position.set(d.x, d.y, 0);
    layer.mesh.rotation.z = d.roll;
    return true;
  }

  private layer(view: ViewUniforms, order: number): Layer {
    const uniforms: Record<string, THREE.IUniform> = {
      map: { value: null },
      uNormals: { value: this.flatNormal },
      uRect: { value: new THREE.Vector4(0, 0, 1, 1) },
      uShaded: { value: 0 },
      uEye: { value: new THREE.Vector2() },
      uRight: { value: new THREE.Vector2(1, 0) },
      uForward: { value: new THREE.Vector2(0, 1) },
      uTint: { value: new THREE.Vector3(1, 1, 1) },
      uGlow: { value: new THREE.Vector3() },
      // The world's lights and moon, as the frame chose them (lights.ts).
      uMoon: view.uMoon,
      uLights: view.uLights,
      uLightColors: view.uLightColors,
      uLightCount: view.uLightCount,
    };
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.geometry, material);
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    mesh.visible = false;
    this.scene.add(mesh);
    return { mesh, uniforms };
  }
}

/** A 0xRRGGBB colour as raw 0–1 channels, times `k`. */
function setColour(v: THREE.Vector3, c: number, k: number): void {
  v.set(((c >> 16) & 0xff) / 255, ((c >> 8) & 0xff) / 255, (c & 0xff) / 255).multiplyScalar(k);
}

/** Raw colours (no colour space), as the billboards' textures, so the hands match the world's figures. */
function makeTexture(source: TexImageSource): THREE.Texture {
  const texture = new THREE.Texture(source as THREE.Texture['image']);
  texture.flipY = false;
  texture.needsUpdate = true;
  return texture;
}

/** Loads a picture from the site (relative to the page, like the rest of the assets). */
function loadImage(url: string): Promise<TexImageSource> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`${url} did not load`));
    image.src = url;
  });
}
