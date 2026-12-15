import Phaser from 'phaser';
import { mirrorNormals, pillowNormals } from '../art/normals';
import { AssetFile, AssetManifest } from '../data/assets';
import { QualityProfile } from './atmosphere';

/** A light of this frame, as the light map drew it. */
export interface FrameLight {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly color: number;
  readonly intensity: number;
}

/** What a submitter takes as a normal map: a texture source (it reads the GL texture from it). */
type GLTexture = Phaser.Textures.TextureSource;

/** A texture's normals, and their mirror for a figure facing the other way. */
interface Normals {
  readonly normal: GLTexture;
  readonly mirrored: GLTexture;
}

/** The part of a submitter render node a sprite calls (SpriteWebGLRenderer). */
interface Submitter {
  run(
    context: unknown,
    sprite: Phaser.GameObjects.Sprite,
    parentMatrix: unknown,
    element: number,
    texturer: unknown,
    transformer: unknown,
    tinter?: unknown,
    normalMap?: GLTexture,
    normalMapRotation?: number,
  ): void;
}

/**
 * Unlit faces keep this much of their colour, and a face turned to a light gets back up to about 1.15: bright
 * clothes on a lit god would clip to white and bloom under more (design: light-and-life §2, D13).
 */
const AMBIENT = 0.85;
/** How much of a light-map light reaches a figure. */
const LIGHT_STRENGTH = 0.3;
/** A light sits this far above the ground, as a share of its radius: high enough to light a figure's front. */
const LIGHT_HEIGHT = 0.3;
/** The moon: far to the upper left and low, so only faces turned up and left catch it (the rim). */
const MOON_DISTANCE = 6000;
const MOON_HEIGHT = 1800;
const MOON_STRENGTH = 0.3;
/**
 * How much of a light reaches the ground's stone relief. The ground is lit with the lights lowered to the ground and
 * a white ambient: flat ground gets nothing, so it looks as before, and only stone faces turned to a light brighten
 * (design: light-and-life §2; nothing is darkened, D13).
 */
const RELIEF_STRENGTH = 0.5;

/**
 * Lighting for the figures the player follows most in the top-down view, and for the ground's stone relief at High (spec: visual-atmosphere / figures shaped
 * by light): gods with their gear layers and crowns, allies, companions, the merchant, elites and bosses. Ordinary
 * monsters stay unlit, because Phaser draws every lit sprite on its own (design: light-and-life §2).
 *
 * - Normals come from the rendered `_n.png` sheets (loaded at Medium and High only), or from the outline for code-drawn
 *   figures and drawn packs. A rendered figure whose sheet is not in yet stays unlit.
 * - The game mirrors figures with `flipX`, which Phaser's lighting does not see, so each normal map has a mirrored
 *   twin, and lit sprites carry a thin submitter that hands the shader the twin while they face the other way.
 * - A face away from every light keeps 85% of its colour; lit figures also carry or stand near light, and monsters
 *   keep their copy above the darkness (D13).
 */
export class FigureLighting {
  private readonly normals = new Map<string, Normals | 'loading' | 'none'>();
  private readonly files = new Map<string, string>();
  private readonly pool: Phaser.GameObjects.Light[] = [];
  private moon?: Phaser.GameObjects.Light;
  private budget = 0;
  private readonly webgl: boolean;
  private readonly submitter: Submitter;
  private readonly groundSubmitter: Submitter;
  /** Each pooled light's intensity and height for figures, and its intensity for the ground. */
  private readonly figureIntensity: number[] = [];
  private readonly figureHeight: number[] = [];
  private readonly groundIntensity: number[] = [];
  private readonly ambient = grey(AMBIENT);
  private ground?: { image: Phaser.GameObjects.Image; normals: GLTexture };
  private relief = false;

  constructor(
    private readonly scene: Phaser.Scene,
    manifest: AssetManifest,
    private readonly moonColor: number,
  ) {
    for (const file of manifest.files) if (file.normals) this.files.set(file.id, file.normals);
    this.webgl = scene.sys.renderer.type === Phaser.WEBGL;
    this.submitter = {
      run: (context, sprite, parentMatrix, element, texturer, transformer) => {
        const base = (sprite.defaultRenderNodes as { Submitter: Submitter }).Submitter;
        const normals = sprite.lighting ? this.ready(sprite.texture.key) : undefined;
        base.run(
          context,
          sprite,
          parentMatrix,
          element,
          texturer,
          transformer,
          undefined,
          normals ? (sprite.flipX ? normals.mirrored : normals.normal) : undefined,
          NaN,
        );
      },
    };
    // The ground is drawn in its own batch, with the lights set for it, then the figures' settings come back. Phaser
    // reads the lights when a batch is drawn, so the batches before and after are finished first.
    this.groundSubmitter = {
      run: (context, image, parentMatrix, element, texturer, transformer) => {
        const base = (image.defaultRenderNodes as { Submitter: Submitter }).Submitter;
        const nodes = (scene.sys.renderer as Phaser.Renderer.WebGL.WebGLRenderer).renderNodes;
        nodes.finishBatch();
        this.mode(true);
        base.run(
          context,
          image,
          parentMatrix,
          element,
          texturer,
          transformer,
          undefined,
          this.ground?.normals,
          0,
        );
        nodes.finishBatch();
        this.mode(false);
      },
    };
    scene.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
      const id = file.key.endsWith('__n') ? file.key.slice(0, -3) : undefined;
      if (id && this.normals.get(id) === 'loading') this.normals.set(id, 'none');
    });
  }

  /** Lights per quality: none at Low (figures unlit, no normal sheets downloaded), then 6 and 10 with the moon. */
  setQuality(profile: QualityProfile): void {
    this.budget = this.webgl ? profile.figureLights : 0;
    const lights = this.scene.lights;
    this.relief = this.budget > 0 && profile.groundRelief;
    this.applyGround();
    if (this.budget === 0) {
      lights.disable();
      return;
    }
    lights.enable().setAmbientColor(this.ambient);
    while (this.pool.length < this.budget) {
      this.pool.push(lights.addLight(0, 0, 1, 0xffffff, 0));
      this.figureIntensity.push(0);
      this.figureHeight.push(0);
      this.groundIntensity.push(0);
    }
    this.moon ??= lights.addLight(
      0,
      0,
      MOON_DISTANCE * 3,
      this.moonColor,
      MOON_STRENGTH,
      MOON_HEIGHT,
    );
  }

  /**
   * The painted ground and its relief normals (High only): lit while the quality allows (spec: visual-atmosphere /
   * stone relief). The normals' texture key follows the ground's, so the scene drops it with the ground.
   */
  setGround(image: Phaser.GameObjects.Image, normals: HTMLCanvasElement): void {
    const key = `${image.texture.key}-n`;
    if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
    const source = this.scene.textures.addCanvas(key, normals)?.source[0];
    this.ground = source ? { image, normals: source } : undefined;
    this.applyGround();
  }

  private applyGround(): void {
    const ground = this.ground;
    if (!ground) return;
    ground.image.setLighting(this.relief);
    (ground.image.customRenderNodes as { Submitter?: Submitter }).Submitter = this.relief
      ? this.groundSubmitter
      : undefined;
  }

  /** The lights as the ground sees them (low, no moon, white ambient) or as figures do. */
  private mode(ground: boolean): void {
    this.scene.lights.setAmbientColor(ground ? 0xffffff : this.ambient);
    for (let i = 0; i < this.pool.length; i++) {
      this.pool[i].z = ground ? 0 : this.figureHeight[i];
      this.pool[i].setIntensity(ground ? this.groundIntensity[i] : this.figureIntensity[i]);
    }
    this.moon?.setIntensity(ground ? 0 : MOON_STRENGTH);
  }

  get enabled(): boolean {
    return this.budget > 0;
  }

  /** Queues the normal sheets of files the run already loads (during the loading screen, at Medium and High). */
  preload(fileIds: Iterable<string>): void {
    if (!this.enabled) return;
    for (const id of fileIds) this.request(id);
  }

  /**
   * Lights a figure's sprite or leaves it unlit. A lit figure whose normals are not in yet is drawn unlit and its
   * normal sheet is requested.
   */
  apply(sprite: Phaser.GameObjects.Sprite, lit: boolean): void {
    const on = lit && this.enabled && this.ready(sprite.texture.key) !== undefined;
    if (sprite.lighting !== on) sprite.setLighting(on);
    if (on) {
      const nodes = sprite.customRenderNodes as { Submitter?: Submitter };
      if (nodes.Submitter !== this.submitter) nodes.Submitter = this.submitter;
    }
  }

  /**
   * Moves the scene's lights to the frame's strongest lights near the view, and the moon to the upper left. The
   * development preview passes a stronger `strength` so the shading is plain to see.
   */
  update(
    lights: readonly FrameLight[],
    view: { x: number; y: number },
    strength = LIGHT_STRENGTH,
  ): void {
    if (!this.enabled) return;
    for (let i = 0; i < this.pool.length; i++) {
      const light = this.pool[i];
      const l = i < this.budget ? lights[i] : undefined;
      if (!l) {
        this.figureIntensity[i] = 0;
        this.groundIntensity[i] = 0;
        light.setIntensity(0);
        continue;
      }
      const intensity = Math.min(1, l.intensity);
      this.figureIntensity[i] = intensity * strength;
      this.figureHeight[i] = l.radius * LIGHT_HEIGHT;
      this.groundIntensity[i] = intensity * RELIEF_STRENGTH;
      light.setPosition(l.x, l.y);
      light.setRadius(l.radius);
      light.setColor(l.color);
      light.setIntensity(this.figureIntensity[i]);
      light.z = this.figureHeight[i];
    }
    this.moon?.setPosition(view.x - MOON_DISTANCE, view.y - MOON_DISTANCE);
  }

  /**
   * A texture's normals as a picture once they are ready, for the first-person view, which shades every figure in
   * its own shader and mirrors them itself (spec: first-person-view / FP-35).
   */
  normalImage(textureKey: string): TexImageSource | undefined {
    return this.ready(textureKey)?.normal.image as TexImageSource | undefined;
  }

  /** The normals of a texture when they are ready; requests them otherwise. */
  private ready(textureKey: string): Normals | undefined {
    // A recoloured copy (`file~hex`) shares its source's normals.
    const id = textureKey.endsWith('~code') ? textureKey : textureKey.split('~')[0];
    const known = this.normals.get(id);
    if (known === 'none') return undefined;
    if (known && known !== 'loading') return known;
    if (this.files.has(id)) {
      if (known === undefined) this.request(id);
      const key = `${id}__n`;
      if (!this.scene.textures.exists(key)) return undefined;
      return this.build(id, this.scene.textures.get(key).getSourceImage());
    }
    // Code-drawn figures and drawn packs: normals from the outline, made once.
    if (!this.scene.textures.exists(textureKey)) return undefined;
    const source = this.scene.textures.get(textureKey).getSourceImage();
    return this.build(id, source, true);
  }

  private request(id: string): void {
    const url = this.files.get(id);
    if (!url || this.normals.has(id) || this.scene.textures.exists(`${id}__n`)) return;
    this.normals.set(id, 'loading');
    const load = this.scene.load;
    load.image(`${id}__n`, url);
    if (!load.isLoading()) load.start();
  }

  private build(id: string, image: unknown, fromOutline = false): Normals | undefined {
    if (!(image instanceof HTMLImageElement || image instanceof HTMLCanvasElement)) {
      this.normals.set(id, 'none');
      return undefined;
    }
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    if (!g) {
      this.normals.set(id, 'none');
      return undefined;
    }
    g.drawImage(image, 0, 0);
    const pixels = g.getImageData(0, 0, canvas.width, canvas.height);
    const normal = fromOutline
      ? pillowNormals(pixels.data, canvas.width, canvas.height)
      : pixels.data;
    const texture = (key: string, data: Uint8ClampedArray<ArrayBuffer>): GLTexture | undefined => {
      const c = document.createElement('canvas');
      c.width = canvas.width;
      c.height = canvas.height;
      c.getContext('2d')?.putImageData(new ImageData(data, c.width, c.height), 0, 0);
      return this.scene.textures.addCanvas(key, c)?.source[0];
    };
    const plain = fromOutline
      ? texture(`${id}__np`, normal)
      : this.scene.textures.get(`${id}__n`).source[0];
    const mirrored = texture(`${id}__nm`, mirrorNormals(normal));
    const normals = plain && mirrored ? { normal: plain, mirrored } : undefined;
    this.normals.set(id, normals ?? 'none');
    return normals;
  }
}

/** Queues the normal sheets of the files a run loads, beside their colour sheets (at Medium and High only). */
export function queueNormals(
  scene: Phaser.Scene,
  manifest: AssetManifest,
  wanted: (file: AssetFile) => boolean,
): void {
  for (const file of manifest.files)
    if (file.normals && wanted(file) && !scene.textures.exists(`${file.id}__n`))
      scene.load.image(`${file.id}__n`, file.normals);
}

/** A grey of brightness `k` (0–1) as a colour. */
function grey(k: number): number {
  const v = Math.round(k * 255);
  return (v << 16) | (v << 8) | v;
}

/** The moon's light: the realm's cold ambient colour brought up to full brightness. */
export function moonlight(ambient: number): number {
  const r = (ambient >> 16) & 0xff;
  const g = (ambient >> 8) & 0xff;
  const b = ambient & 0xff;
  const top = Math.max(r, g, b, 1);
  const lift = (c: number) => Math.round((c / top) * 255);
  return (lift(r) << 16) | (lift(g) << 8) | lift(b);
}
