import Phaser from 'phaser';
import * as THREE from 'three';
import {
  AnimationName,
  AssetFile,
  AssetManifest,
  eyeLevelPlacement,
  Facing,
  walkRate,
} from '../../data/assets';
import { MapGenConfig } from '../../data/types';
import { ArenaData } from '../../maps/generate-arena';
import { GraphicsQuality } from '../../session';
import { playerLook, skinnedSprite } from '../../sim/look';
import { GATE_STAND_SECONDS } from '../../sim/realms';
import { STEP } from '../../sim/run-state';
import { SimEvent } from '../../sim/types';
import { FramePlayer, WorldFrame } from '../../sim/world-frame';
import { ResolvedSprite, SpriteResolver } from '../assets';
import { LightSink } from '../atmosphere';
import { WalkHold } from '../walk-hold';
import { StaticSprite } from '../world-view';
import { Billboards, FOG_GLSL, QuadFrame, QuadOptions, SHADE, viewUniforms } from './billboards';
import { moonlight } from '../figure-lighting';
import { CombatEffects } from './combat-effects';
import { Decals } from './decals';
import { Horizon, HorizonOptions } from './horizon';
import { PointLights } from './lights';
import { MouseLook } from './mouse-look';
import { Overlay, ScreenBar, ScreenLabel } from './overlay';
import { threatMarkers } from './threat-markers';
import {
  aimedReach,
  aimLit,
  GUEST_REACH,
  HIT_SECONDS,
  KILL_SECONDS,
  WOUND_SECONDS,
} from './feedback';
import { QUALITY, cameraFar } from './quality';
import { LookState, nearFigure, relativeAngle } from './view-math';
import { GroundMarks } from './ground-marks';
import { BattleMarks } from '../battle-marks';
import { PostChain } from './post';
import { SolidProps } from './props-3d';
import { FacingMemory, turnFacing, wholeFacing } from './facing';
import { Growth } from './growth';
import { detailTexture } from './ground-detail';
import { EyeLevelSheets } from './eye-level-sheets';
import { MissilePose, missilePose } from './missiles';
import { HandsDraw, HandsView, handsLook } from './hands';
import { handsMotion, moveHands, strikeClock, strikeFrame } from './hands-motion';

/** The god's eyes above the ground (world px): about two thirds of a god's figure. */
const EYE = 52;
/** Vertical field of view (degrees); about 95° across on a wide screen. */
const FOV = 62;
/** Phaser's camera shake moves the picture by `intensity` of its size; here it turns the view by this much per unit. */
const SHAKE_ANGLE = 1.6;
/** New figures fade in over this long (ms): monsters spawn inside the drawn distance (the rules spawn off the top-down view). */
const FADE_IN = 350;
/** Heights above the ground (world px) of the floors, the warnings and the marks over them. */
const FLOOR_LIFT = 0.6;
/** Battle marks lie on the floors, under the warnings. */
const BATTLE_MARK_LIFT = 0.9;
const DECAL_LIFT = 1.2;
const MARK_LIFT = 1.8;
const FX_LIFT = 2.4;
/** Missiles fly at about the height of a figure's chest. */
const MISSILE_LIFT = 26;
/** The merchant is the intro's smith, a little warmed (world-view.ts). */
const MERCHANT_SPRITE = 'ally_smith';
const MERCHANT_TINT = 0xfff2dc;
const WALL_SPRITE = 'labyrinth_wall';
const WALL_RISE = 0.3;
const SITE_COLOR = {
  rift: 0xb07cff,
  arrival: 0xff6a8a,
  shrine: 0xfff0c0,
  altar: 0xd9b8ff,
} as const;
/** A warning flashes white in its last quarter-second (effects.ts). */
const FLASH_SECONDS = 0.25;
const ELEMENT_GLOW: Partial<Record<string, number>> = {
  lightning: 0xbfe6ff,
  fire: 0xff8a3d,
  shadow: 0x9a6aff,
};
/** Sparks and dust fade out within twice this distance of the eye (world px). */
const NEAR_FADE = 40;
/** Health bars sit this far above a figure's head (world px). */
const BAR_GAP = 10;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const rgb = (c: number) =>
  new THREE.Color(((c >> 16) & 0xff) / 255, ((c >> 8) & 0xff) / 255, (c & 0xff) / 255);

export interface FirstPersonOptions {
  readonly scene: Phaser.Scene;
  /** The game's element: the view's canvases are placed over Phaser's. */
  readonly parent: HTMLElement;
  readonly resolver: SpriteResolver;
  /** The run's assets: which sheets have an eye-level version (spec: first-person-view / figures in first person). */
  readonly manifest: AssetManifest;
  readonly arena: ArenaData;
  /** The realm's map: what grows on each terrain near the eye (spec: first-person-view / the ground up close). */
  readonly terrain: MapGenConfig;
  /** The realm's weather wind (world units a second), for the grass. */
  readonly wind: number;
  readonly ground: HTMLCanvasElement;
  /** The top-down view's static figures and floors (obstacles, props, features), drawn upright or flat here. */
  readonly statics: readonly StaticSprite[];
  /** The realm's ambient light (multiply) and the colour of the void. */
  readonly ambient: number;
  readonly background: number;
  /** A texture's normal sheet once it is ready (Medium and High), for shading figures (spec: FP-35). */
  readonly normalsOf?: (key: string) => TexImageSource | undefined;
  /** The realm's sky and skyline (spec: first-person-view / the horizon). */
  readonly horizon: Omit<HorizonOptions, 'ambient' | 'background'>;
  readonly look: LookState;
  readonly tokenSprite?: string;
  /** The aim cone's half-width (radians, `balance.aim.cone`): the crosshair lights up for a monster inside it. */
  readonly aimCone: number;
  /** The player let go of the mouse while it was held (Escape): a solo run pauses. */
  readonly onRelease: () => void;
  /**
   * The player looks with a finger (a touch device): no pointer hold and no hint to click; the scene turns the view
   * from the touch controls instead (spec: first-person-view / FP-62).
   */
  readonly touch?: boolean;
}

/** What the view shows besides the world (the game's settings). */
export interface FirstPersonSettings {
  readonly quality: GraphicsQuality;
  readonly lookSpeed: number;
  readonly damageNumbers: boolean;
  readonly enemyHealthBars: boolean;
  /** Share of burst particles (the quality profile's). */
  readonly particles: number;
  /** Screen shake on: off, the hands hold still too (spec: first-person-view / FH-7). */
  readonly screenShake: boolean;
  /** Weapons aim where the view looks: the crosshair shows it (spec: first-person-view / FP-60). */
  readonly aimWhereLooking: boolean;
}

export interface FirstPersonFrame {
  readonly world: WorldFrame;
  readonly alpha: number;
  /** Scene time and the real frame time (ms). */
  readonly time: number;
  readonly delta: number;
  /** Seconds the effects age this frame: 0 while the run is not being played (paused, choosing). */
  readonly step: number;
  /** Adds the arena's own lights (braziers, soul lights) as the top-down view lights them. */
  readonly arenaLights: (lights: LightSink) => void;
  readonly localId: number;
  /** Where the view stands when the local god is gone (a guest who left, a spectator). */
  readonly focus: { readonly x: number; readonly y: number };
  /** Ask the player to click to look around (playing, not paused). */
  readonly playing: boolean;
  /** The marks fights left on the ground (spec: first-person-view / FP-36). */
  readonly marks: BattleMarks;
}

/** Animation state per figure: which animation, how far into it, when first seen and which way it faced. */
interface Figure {
  anim: string | undefined;
  phase: number;
  born: number;
  seen: number;
  left: boolean;
  casts: number;
  until: number;
  pose: AnimationName;
  /** The frame last shown, so gear layers take the same one. */
  frameName: string | number | undefined;
  /** Which way it is drawn from its eye-level sheets, and since when (spec: figures turn in first person). */
  turn: FacingMemory;
}

/**
 * The first-person view (D24, spec: first-person-view): the same `WorldFrame` the top-down view draws, from the
 * eyes of the local god. Three.js draws the ground, the floors and every figure as camera-facing billboards from the
 * same sheets (D15); a 2D overlay draws the crosshair, threat markers and the minimap. It never touches the rules.
 */
export class FirstPersonView {
  private readonly root: HTMLDivElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene3 = new THREE.Scene();
  /** Warnings and enemy missiles: drawn after the glow is taken (post.ts, D13). */
  private readonly late3 = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly uniforms = viewUniforms();
  private readonly billboards: Billboards;
  private readonly solid: SolidProps;
  private readonly growth: Growth;
  private readonly ground: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly decals = new Decals(DECAL_LIFT);
  /** Attack warnings: drawn after the glow is taken, so they never bloom (D13, FP-39). */
  private readonly warnings = new Decals(DECAL_LIFT);
  private readonly post = new PostChain();
  private readonly marks = new Decals(MARK_LIFT);
  private readonly fx = new Decals(FX_LIFT, true);
  private readonly battleMarks: GroundMarks;
  private readonly lights = new PointLights();
  private readonly effects = new CombatEffects();
  private readonly overlay: Overlay;
  /** Health bars over figures this frame (world), and bars and labels on screen, reused. */
  private readonly worldBars: WorldBar[] = [];
  private readonly bars: ScreenBar[] = [];
  private readonly labels: ScreenLabel[] = [];
  private barCount = 0;
  private readonly projected = new THREE.Vector3();
  private readonly drawing = new THREE.Vector2();
  private enemyHealthBars = true;
  private aimWhereLooking = false;
  /** Shake: when it ends (scene ms), how long it lasts and how hard. */
  private shakeUntil = 0;
  private shakeLength = 1;
  private shakeIntensity = 0;
  private shakeSeed = 1;
  /** The eclipse's darkness, eased as the top-down light map eases it. */
  private darkness = 0;
  readonly mouse: MouseLook;
  private readonly figures = new Map<string, Figure>();
  private readonly quads = new WeakMap<Phaser.Textures.Frame, QuadFrame>();
  private readonly walk = new WalkHold();
  private readonly ambient: THREE.Color;
  private readonly horizon: Horizon;
  private quality = QUALITY.medium;
  private active = false;
  private width = 0;
  private height = 0;
  private ratio = 0;
  /**
   * The parent's size changed since `fit` read it. Reading it every frame forced the page's layout every frame
   * (spec: first-person-view / FP-70); where the browser cannot tell (tests), it is read every frame as before.
   */
  private resized = true;
  private readonly sizes =
    typeof ResizeObserver === 'undefined'
      ? undefined
      : new ResizeObserver(() => (this.resized = true));
  private pruned = 0;
  private readonly eyeLevel: EyeLevelSheets;
  /** The god's hands (spec: first-person-view / the god's hands in first person). */
  private readonly hands: HandsView;
  /** The player looks with a finger (FP-62). */
  private readonly touch: boolean;
  private readonly handsMotion = handsMotion();
  private readonly strikes = strikeClock();
  private readonly files = new Map<string, AssetFile>();
  private lastYaw: number | undefined;
  private screenShake = true;
  /** The missile pose `missilePose` writes into; reused, so the missile loop allocates nothing. */
  private readonly pose: MissilePose = { angle: 0, length: 1 };
  /** Placements on eye-level sheets per resolved sprite and facing, worked out once (FP-45). */
  private readonly placements = new WeakMap<
    ResolvedSprite,
    Partial<Record<Facing, { scale: number; originX: number; originY: number } | null>>
  >();
  /** Another god's parts (body, armour, weapon), their tints and eye-level frames; reused each frame. */
  private readonly godParts: ResolvedSprite[] = [];
  private readonly godTints: (number | undefined)[] = [];
  private readonly godFrames: (QuadFrame | undefined)[] = [];
  /** The quad and placement `place` picked; reused, so the figure loop allocates nothing. */
  private readonly placed = {
    frame: undefined as unknown as QuadFrame,
    scale: 1,
    originX: 0,
    originY: 0,
  };

  constructor(private readonly o: FirstPersonOptions) {
    this.sizes?.observe(o.parent);
    this.root = document.createElement('div');
    this.root.style.cssText = 'position:absolute;inset:0;display:none;overflow:hidden';
    this.root.dataset['testid'] = 'first-person';
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    });
    const canvas = this.renderer.domElement;
    canvas.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;display:block;cursor:crosshair';
    this.root.append(canvas);
    this.overlay = new Overlay(o.arena, o.ground);
    this.root.append(this.overlay.canvas);
    o.parent.append(this.root);

    this.camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 4, 4000);
    this.ambient = rgb(o.ambient);
    this.horizon = new Horizon({ ...o.horizon, ambient: o.ambient, background: o.background });
    this.scene3.add(this.horizon.group);
    // The world's far darkness fades into the haze at the foot of the sky.
    const sky = this.horizon.haze;
    this.uniforms.uSky.value.copy(sky);
    // Under the sky dome nothing shows of the background; it is the haze all the same. The world is drawn off-screen
    // (post.ts), where three.js clears with the working colour space's values: the haze's raw values, as the shaders.
    this.scene3.background = new THREE.Color(sky.r, sky.g, sky.b);
    // Higher anisotropy turned the mipmapped ground black on some GPUs; 4 is sharp enough at eye level.
    const anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    this.eyeLevel = new EyeLevelSheets(o.manifest, (id) => {
      const t = o.scene.textures;
      const source = t.exists(id) ? t.get(id).source[0] : undefined;
      return source ? [source.width, source.height] : undefined;
    });
    this.eyeLevel.maxSize = this.renderer.capabilities.maxTextureSize;
    this.billboards = new Billboards(this.scene3, this.late3, this.uniforms, anisotropy, (key) =>
      key.includes('__fp') ? this.eyeLevel.normals(key) : o.normalsOf?.(key),
    );
    this.solid = new SolidProps(this.scene3, this.uniforms);
    for (const s of o.statics)
      if (!s.flat && this.solid.has(s.sprite)) this.solid.prepare(s.sprite);
    this.uniforms.uMoon.value.copy(rgb(moonlight(o.ambient))).multiplyScalar(SHADE.moon);
    this.ground = this.makeGround(o.arena, o.ground, anisotropy);
    this.scene3.add(this.ground);
    this.growth = new Growth(this.scene3, this.uniforms, o.arena, o.terrain, o.wind);
    this.battleMarks = new GroundMarks(this.uniforms, BATTLE_MARK_LIFT);
    this.scene3.add(this.battleMarks.mesh);
    this.scene3.add(this.decals.mesh);
    this.late3.add(this.warnings.mesh);
    this.scene3.add(this.marks.mesh);
    this.scene3.add(this.fx.mesh);
    this.mouse = new MouseLook(canvas, o.look, o.onRelease, !o.touch);
    this.touch = !!o.touch;
    for (const file of o.manifest.files) this.files.set(file.id, file);
    this.hands = new HandsView(this.uniforms);
  }

  /** Shows or hides the view; hidden, it draws nothing and lets go of the mouse. */
  setActive(active: boolean): void {
    if (active === this.active) return;
    this.active = active;
    this.root.style.display = active ? 'block' : 'none';
    if (!active) {
      // Shown again (V or the settings), the scene turns the mouse on and it takes the pointer back (FP-49).
      this.mouse.hidden();
      // Effects caught while hidden would burst all at once when the view comes back.
      this.effects.clear();
    }
  }

  /** Look speed, from the settings: a touch drag turns the view by it too. */
  get lookSpeed(): number {
    return this.mouse.speed;
  }

  configure(settings: FirstPersonSettings): void {
    this.quality = QUALITY[settings.quality];
    this.lights.budget = this.quality.lights;
    this.uniforms.uShade.value = this.quality.shading ? 1 : 0;
    // Smooth outlines only where the picture really is multisampled (a device may offer no samples).
    this.uniforms.uEdge.value =
      this.post.setSamples(this.renderer, this.quality.samples) > 0 ? 1 : 0;
    this.horizon.setDetail(settings.quality !== 'low');
    this.solid.setLow(settings.quality === 'low');
    this.growth.configure(this.quality.growth);
    this.ground.material.uniforms['uDetail'].value = this.quality.detail ? 1 : 0;
    this.mouse.speed = settings.lookSpeed;
    this.aimWhereLooking = settings.aimWhereLooking;
    this.effects.damageNumbers = settings.damageNumbers;
    this.effects.particleScale = settings.particles;
    this.enemyHealthBars = settings.enemyHealthBars;
    this.screenShake = settings.screenShake;
    this.ratio = 0; // resize at the next frame
  }

  /** A simulation event's effects (spec: first-person-view / combat feedback). */
  handle(event: SimEvent, world: WorldFrame, localIds: readonly number[]): void {
    if (this.active) this.effects.handle(event, world, localIds);
  }

  /** Shakes the view, as the top-down camera's shake (duration ms, intensity a share of the screen). */
  shake(duration: number, intensity: number, time: number): void {
    if (time + duration < this.shakeUntil && intensity <= this.shakeIntensity) return;
    this.shakeUntil = time + duration;
    this.shakeLength = duration;
    this.shakeIntensity = intensity;
  }

  private makeGround(
    arena: ArenaData,
    canvas: HTMLCanvasElement,
    anisotropy: number,
  ): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = anisotropy;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    const geometry = new THREE.PlaneGeometry(arena.width, arena.height);
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(arena.width / 2, 0, arena.height / 2);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        ...this.uniforms,
        map: { value: texture },
        detail: { value: detailTexture() },
        uDetail: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec2 vGround;
        void main() {
          vUv = uv;
          vec4 world = modelMatrix * vec4(position, 1.0);
          // The distance is taken per pixel: the plane is two huge triangles, and distance is not linear.
          vGround = world.xz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D map;
        uniform sampler2D detail;
        uniform float uDetail;
        varying vec2 vUv;
        varying vec2 vGround;
        ${FOG_GLSL}
        void main() {
          vec3 c = texture2D(map, vUv).rgb;
          // Fine grain of its own near the eye (Medium, High), fading out with distance (spec: the ground up close).
          float near = uDetail * (1.0 - smoothstep(40.0, 300.0, distance(vGround, cameraPosition.xz)));
          if (near > 0.0) {
            float n = texture2D(detail, vGround / 71.0).r * 0.55 + texture2D(detail, vGround / 19.0).r * 0.45;
            c *= 1.0 + (n - 0.5) * 0.5 * near;
          }
          gl_FragColor = vec4(darken(c, vGround, 0.0), 1.0);
        }`,
    });
    return new THREE.Mesh(geometry, material);
  }

  /** Draws one frame. */
  render(f: FirstPersonFrame): void {
    if (!this.active) return;
    this.fit();
    const { world, alpha, time, localId } = f;
    const me = world.players.find((p) => p.id === localId);
    const eyeX = me && !me.left ? lerp(me.px, me.x, alpha) : f.focus.x;
    const eyeY = me && !me.left ? lerp(me.py, me.y, alpha) : f.focus.y;
    const { yaw, pitch } = this.o.look;
    const dirX = Math.cos(yaw);
    const dirY = Math.sin(yaw);
    // A shake turns the view a little, fading out (spec: first-person-view / combat feedback).
    let shakeYaw = 0;
    let shakePitch = 0;
    if (time < this.shakeUntil) {
      const k = ((this.shakeUntil - time) / this.shakeLength) * this.shakeIntensity * SHAKE_ANGLE;
      shakeYaw = (this.jitter() - 0.5) * 2 * k;
      shakePitch = (this.jitter() - 0.5) * 2 * k;
    }
    const lookYaw = yaw + shakeYaw;
    this.camera.position.set(eyeX, EYE, eyeY);
    this.camera.lookAt(
      eyeX + Math.cos(lookYaw),
      EYE + Math.tan(pitch + shakePitch),
      eyeY + Math.sin(lookYaw),
    );
    this.camera.far = cameraFar(this.quality);
    this.camera.updateProjectionMatrix();
    // Missiles are turned by projecting their heading with this frame's camera (missiles.ts).
    this.camera.updateMatrixWorld();
    const lightning = this.horizon.update(this.camera.position, time, f.step, yaw / (Math.PI * 2));
    // Billboards turn to the camera's right; the view's right of east is south (+z).
    this.uniforms.uRight.value.set(-dirY, 0, dirX);
    // An eclipse darkens the realm further, falling and lifting over about a second (spec: first-person-view).
    this.darkness += (world.darkness - this.darkness) * Math.min(1, (f.delta / 1000) * 1.5);
    const dim = 1 - 0.6 * this.darkness;
    // Lightning in the sky lights the world for a moment.
    this.uniforms.uAmbient.value
      .copy(this.ambient)
      .multiplyScalar(dim)
      .addScalar(0.35 * lightning);
    this.uniforms.uFog.value.set(this.quality.fogStart, this.quality.far);

    const view: View = { x: eyeX, y: eyeY, dirX, dirY, far: this.quality.far };
    this.billboards.begin();
    this.solid.begin(time);
    this.growth.update(eyeX, eyeY, time);
    this.decals.begin();
    this.warnings.begin();
    this.marks.begin();
    this.fx.begin();
    this.lights.begin();
    this.barCount = 0;
    f.arenaLights(this.lights);
    this.drawStatics(view);
    this.drawWorld(world, alpha, time, f.delta, localId, view);
    this.drawWarnings(world, time);
    this.battleMarks.update(f.marks);
    this.effects.update(f.step);
    this.drawEffects(eyeX, eyeY);
    this.billboards.end();
    this.solid.end();
    this.decals.end();
    this.warnings.end();
    this.marks.end();
    this.fx.end();
    this.lights.end(this.uniforms, view, dirX, dirY, this.quality.far);
    const hands = this.handsDraw(f, me, eyeX, eyeY, dirX, dirY);
    const aspect = this.camera.aspect;
    this.post.render(
      this.renderer,
      this.scene3,
      this.late3,
      this.camera,
      this.quality.glow,
      (renderer) => {
        if (hands) this.hands.render(renderer, aspect, hands);
      },
    );

    const halfFov = Math.atan(Math.tan((FOV * Math.PI) / 360) * this.camera.aspect);
    const boss = world.boss && !world.boss.dead ? world.boss : undefined;
    const feedback = this.effects.feedback;
    const newest = feedback.wounds[feedback.wounds.length - 1];
    this.overlay.draw({
      world,
      localId,
      x: eyeX,
      y: eyeY,
      yaw,
      halfFov,
      time,
      hint: f.playing && !this.mouse.held && !this.touch,
      bars: this.screenBars(view),
      labels: this.screenLabels(view),
      hurt: Math.min(1, this.effects.hurt / 0.3),
      // The red edge leans to the side of the blow that made it (spec: first-person-view / FP-25).
      hurtSide: newest && newest.age < 0.5 ? relativeAngle(yaw, newest.angle) : undefined,
      wounds: feedback.wounds.map((w) => ({
        angle: relativeAngle(yaw, w.angle),
        strength: 1 - w.age / WOUND_SECONDS,
      })),
      hit: feedback.hit / HIT_SECONDS,
      crit: feedback.crit,
      kill: feedback.kill / KILL_SECONDS,
      aimed: this.aimWhereLooking,
      // A room's guest has no weapons in the frame: a usual reach (spec: FP-60).
      lit:
        this.aimWhereLooking &&
        !!me?.alive &&
        aimLit(
          { x: eyeX, y: eyeY },
          yaw,
          this.o.aimCone,
          me.loadout ? aimedReach(me.loadout.weapons) : GUEST_REACH,
          world.enemies,
        ),
      flash: Math.min(1, this.effects.flash / 0.5),
      flashColor: this.effects.flashColor,
      markers: threatMarkers(
        { x: eyeX, y: eyeY },
        yaw,
        halfFov * 0.92,
        world.enemies.filter((e) => !e.dead && !e.boss),
        world.hostileProjectiles,
        boss,
      ),
    });
    if (time - this.pruned > 2000) this.prune(time);
  }

  /**
   * The god's arms and held weapon this frame (spec: first-person-view / the god's hands in first person): the arms
   * from the god's figure, the weapon's layer in the weapon's strike group; a weapon without hands shows the arms
   * casting, empty-handed; a skin's recolour on the arms and an evolved weapon's glow. Nothing for a spectator or a
   * god who left.
   */
  private handsDraw(
    f: FirstPersonFrame,
    me: FramePlayer | undefined,
    eyeX: number,
    eyeY: number,
    dirX: number,
    dirY: number,
  ): HandsDraw | undefined {
    const yaw = this.o.look.yaw;
    let turned = this.lastYaw === undefined ? 0 : yaw - this.lastYaw;
    turned = Math.atan2(Math.sin(turned), Math.cos(turned));
    this.lastYaw = yaw;
    const look = me && !me.left ? handsLook(this.o.manifest, this.files, me) : undefined;
    if (!me || !look) return undefined;
    const dt = f.step;
    moveHands(this.handsMotion, {
      dt,
      moving: me.moving,
      dashing: me.dashTime > 0,
      alive: me.alive,
      hurtFlash: me.hurtFlash,
      // The hit pushes the hands the way it pushed the god, across the view (its right is (-dirY, dirX)).
      hurtSide: Math.sign(-me.hurtX * dirY + me.hurtY * dirX),
      turned,
      shake: this.screenShake,
    });
    const m = this.handsMotion;
    return {
      ...look,
      // The weapon's glow pulses as in top-down (world-view.ts).
      glowAmount: look.weaponGlow ? 0.45 + 0.2 * Math.sin(f.time / 160 + me.id) : 0,
      frame: strikeFrame(this.strikes, me.strikes, me.casts, dt),
      x: m.x,
      y: m.y,
      roll: m.roll,
      shaded: this.quality.shading,
      eyeX,
      eyeY,
      dirX,
      dirY,
      time: f.time,
    };
  }

  /** Matches the canvases to the game's element and the quality's pixel ratio. */
  private fit(): void {
    const ratio = Math.min(window.devicePixelRatio || 1, this.quality.ratio);
    if (this.sizes && !this.resized && ratio === this.ratio) return;
    this.resized = false;
    const width = this.o.parent.clientWidth;
    const height = this.o.parent.clientHeight;
    if (width === this.width && height === this.height && ratio === this.ratio) return;
    this.width = width;
    this.height = height;
    this.ratio = ratio;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    const size = this.renderer.getDrawingBufferSize(this.drawing);
    this.post.setSize(size.x, size.y, width, height);
    this.camera.aspect = width / Math.max(1, height);
    this.overlay.resize(width, height, Math.min(window.devicePixelRatio || 1, 2));
  }

  /** Obstacles, decorations, props, features and floors, as the top-down view shows them now. */
  private drawStatics(view: View): void {
    for (const s of this.o.statics) {
      const o = s.object;
      if (!o.visible || !inView(view, o.x, o.y, 220)) continue;
      const flat = s.flat;
      if (!flat && this.solid.has(s.sprite)) {
        // A solid prop stands in its picture's place, on a soft contact shadow (FW-1, FW-3).
        const radius = s.radius ?? o.displayWidth * 0.35;
        this.solid.push({ sprite: s.sprite, x: o.x, y: o.y, radius, rotation: o.rotation });
        this.decals.fill(0x000000, 0.3).circle(o.x, o.y + 2, radius * 1.25);
        continue;
      }
      const frame = this.quad(o.frame);
      this.billboards.push(frame, {
        x: o.x,
        y: o.y,
        lift: flat ? FLOOR_LIFT : 0,
        scale: o.scaleX,
        scaleY: o.scaleY,
        originX: o.originX,
        originY: o.originY,
        flip: o.flipX,
        alpha: 1,
        flat,
        rotation: flat ? o.rotation : 0,
      });
    }
  }

  private drawWorld(
    world: WorldFrame,
    alpha: number,
    time: number,
    delta: number,
    localId: number,
    view: View,
  ): void {
    const dt = delta / 1000;
    const perStep = STEP / world.span;
    const shadow = (x: number, y: number, radius: number) =>
      this.decals.fill(0x000000, 0.32).circle(x, y, radius);

    for (const pl of world.players) {
      // The local god is the camera: never drawn (spec: first-person-view / the first-person camera).
      if (pl.id === localId || pl.left) continue;
      const x = pl.alive ? lerp(pl.px, pl.x, alpha) : pl.x;
      const y = pl.alive ? lerp(pl.py, pl.y, alpha) : pl.y;
      if (!inView(view, x, y, 80)) continue;
      this.drawGod(pl, x, y, world, time, dt, view);
      if (pl.alive) {
        shadow(x, y + 2, pl.radius * 1.2);
        // Another god carries its light, as top-down (the local god's is the fog's start).
        this.lights.add(x, y, 360, 0xffe9c8, 0.95, 5);
      } else
        this.lights.add(pl.x, pl.y, 150 + 120 * pl.revive, 0x9fdcff, 0.55 + 0.4 * pl.revive, 6);
    }

    for (const e of world.enemies) {
      const x = lerp(e.px, e.x, alpha);
      const y = lerp(e.py, e.y, alpha);
      // Elites and the boss light the dark around them even out of sight (world-view.ts).
      if ((e.elite || e.boss) && !e.dead)
        this.lights.add(
          x,
          y,
          e.boss ? 280 : 150,
          e.boss ? 0xff5a2a : 0xffcc66,
          e.boss ? 0.75 : 0.55,
          e.boss ? 8 : 5,
        );
      if (!inView(view, x, y, e.radius * 4)) continue;
      const vx = (e.x - e.px) * perStep;
      const vy = (e.y - e.py) * perStep;
      const moving = this.walk.walking(e.id, vx * vx + vy * vy > 0.01, time);
      const r = this.o.resolver.resolve(e.def.visual.sprite);
      const scale = e.radius / e.def.radius;
      const speed = Math.sqrt(vx * vx + vy * vy) / STEP;
      const key = `e${e.id}`;
      const fig = this.figure(key, time);
      const anim: AnimationName = e.dead ? 'death' : moving ? 'walk' : 'idle';
      const frame = this.animate(fig, r, anim, dt, walkRate(r.walkCycle, r.stride, scale, speed));
      const left = this.facesLeft(fig, view, moving ? vx : e.facing, moving ? vy : 0);
      // Side-on or away as it walks past or off; toward when it stands, winds up an attack or dies (FW-12 to FW-14).
      // By the way it means to walk, so a knockback does not turn its back (velocity for a room's guest).
      const heading = e.headX !== undefined && (e.headX !== 0 || e.headY !== 0);
      const facing = turnFacing(
        fig.turn,
        heading ? (e.headX ?? 0) : vx,
        heading ? (e.headY ?? 0) : vy,
        view.x - x,
        view.y - y,
        time,
        e.dead || !moving || e.mode === 'windup' || !!e.boss?.current,
      );
      const s = e.status;
      const tint =
        e.mode === 'windup'
          ? 0xff6040
          : s.stun > 0
            ? 0xfff27a
            : s.burn > 0
              ? 0xffa060
              : s.shock > 0
                ? 0xa8e6ff
                : s.slow > 0
                  ? 0xc8a8ff
                  : e.guarded
                    ? 0x8a8a8a
                    : e.boss?.enraged
                      ? 0xff7a60
                      : 0xffffff;
      const p = this.place(r, frame, fig, time, facing);
      this.billboards.push(p.frame, {
        x,
        y,
        scale: p.scale * scale,
        originX: p.originX,
        originY: p.originY,
        flip: r.faces === 'right' ? left : !left,
        shaded: true,
        tint,
        // A monster at the eye would fill the screen: it is drawn see-through there (spec: FP-72).
        alpha:
          Math.min(1, (time - fig.born) / FADE_IN) * nearFigure(Math.hypot(x - view.x, y - view.y)),
        flash: e.hitFlash > 0 ? 0.6 : 0,
        readable: true,
      });
      if (s.burn > 0) this.lights.add(x, y, 70, 0xff8a3d, 0.45, 1);
      if (!e.dead) {
        shadow(x, y + 2, e.radius * 1.1);
        // Health bars over the head: common monsters once hurt (Settings), elites always (effects.ts `drawBars`).
        // From the top-down frame: an eye-level frame leaves more room above the head, at the same height (FP-45).
        const head = frame.height * r.scale * scale * r.originY + BAR_GAP;
        if (e.elite && !e.boss)
          this.bar(x, y, head, e.radius * 2.2, 5, e.health / e.maxHealth, 0xffcc33);
        else if (!e.elite && !e.boss && this.enemyHealthBars && e.health < e.maxHealth)
          this.bar(x, y, head, Math.max(18, e.radius * 1.8), 3, e.health / e.maxHealth, 0xe0453a);
      }
      if ((e.elite || e.boss) && !e.dead) {
        const pulse = 1 + Math.sin(time / 180 + e.id) * 0.08;
        this.glow(x, y, e.radius * 2.8 * pulse, e.boss ? 0xff4422 : 0xffcc33, 0.5, e.radius * 0.6);
      }
    }

    for (const pr of world.projectiles) {
      const x = lerp(pr.px, pr.x, alpha);
      const y = lerp(pr.py, pr.y, alpha);
      if (!inView(view, x, y, 40)) continue;
      const r = this.o.resolver.resolve(pr.sprite);
      // Turned to where it heads on screen, as top-down turns it to its heading; an orbiting one spins (FP-47).
      const pose = pr.orbit
        ? this.spin(time)
        : missilePose(
            this.camera,
            this.width,
            this.height,
            x,
            y,
            MISSILE_LIFT,
            pr.vx,
            pr.vy,
            this.pose,
          );
      this.billboards.push(this.still(r), {
        x,
        y,
        lift: MISSILE_LIFT,
        scale: r.scale * pose.length,
        scaleY: r.scale,
        originX: 0.5,
        originY: 0.5,
        rotation: pose.angle,
        readable: true,
      });
      const color = ELEMENT_GLOW[pr.source.element];
      if (color) {
        this.glow(x, y, pr.orbit ? 90 : 70, color, 0.55, MISSILE_LIFT);
        this.lights.add(x, y, pr.orbit ? 120 : 95, color, 0.7, 1);
      }
    }

    // Enemy missiles: drawn glowing, never darkened (spec: first-person-view / readability, FP-22).
    for (const h of world.hostileProjectiles) {
      const x = lerp(h.px, h.x, alpha);
      const y = lerp(h.py, h.y, alpha);
      if (!inView(view, x, y, 40)) continue;
      const r = this.o.resolver.resolve(h.sprite);
      // Drawn after the glow is taken: an enemy missile never blooms into a blot (D13, FP-39).
      this.glow(x, y, 46, 0xff5a2a, 0.8, MISSILE_LIFT, 1, true);
      this.lights.add(x, y, 55, 0xff5a2a, 0.45, 0);
      const pose = missilePose(
        this.camera,
        this.width,
        this.height,
        x,
        y,
        MISSILE_LIFT,
        h.vx,
        h.vy,
        this.pose,
      );
      this.billboards.push(
        this.still(r),
        {
          x,
          y,
          lift: MISSILE_LIFT,
          scale: r.scale * 1.2 * pose.length,
          scaleY: r.scale * 1.2,
          originX: 0.5,
          originY: 0.5,
          rotation: pose.angle,
        },
        'glow',
        true,
      );
    }

    for (const pk of world.pickups) {
      if (!inView(view, pk.x, pk.y, 30)) continue;
      const key =
        pk.kind === 'xp'
          ? pk.value >= 5
            ? 'xp_large'
            : 'xp_small'
          : pk.kind === 'token'
            ? (this.o.tokenSprite ?? 'token')
            : pk.kind;
      const r = this.o.resolver.resolve(key);
      const frame = this.still(r);
      const bob = Math.sin(time / 250 + pk.id) * 2;
      const height = frame.height * r.scale;
      this.billboards.push(frame, {
        x: pk.x,
        y: pk.y,
        lift: height * 0.5 + 4 + bob,
        scale: r.scale,
        originX: 0.5,
        originY: 0.5,
        readable: true,
      });
      if (pk.kind === 'chest') {
        this.glow(pk.x, pk.y, 90, 0xffd27a, 0.45, 10);
        this.lights.add(pk.x, pk.y, 120, 0xffd27a, 0.7, 3);
      }
    }

    for (const c of world.companions) {
      const x = lerp(c.px, c.x, alpha);
      const y = lerp(c.py, c.y, alpha);
      if (!inView(view, x, y, 60)) continue;
      const r = this.o.resolver.resolve(c.def.visual.sprite);
      const fig = this.figure(`c${c.id}`, time);
      const speed = Math.hypot(c.x - c.px, c.y - c.py) / world.span;
      const frame = this.animate(
        fig,
        r,
        c.moving ? 'walk' : 'idle',
        dt,
        walkRate(r.walkCycle, r.stride, c.def.visual.scale, speed),
      );
      const left = this.facesLeft(
        fig,
        view,
        c.moving ? c.x - c.px : c.facingX,
        c.moving ? c.y - c.py : 0,
      );
      const facing = turnFacing(
        fig.turn,
        c.x - c.px,
        c.y - c.py,
        view.x - x,
        view.y - y,
        time,
        !c.moving,
      );
      const p = this.place(r, frame, fig, time, facing);
      this.billboards.push(p.frame, {
        x,
        y,
        scale: p.scale * c.def.visual.scale,
        originX: p.originX,
        originY: p.originY,
        flip: r.faces === 'right' ? left : !left,
        shaded: true,
        tint: c.def.visual.tint,
      });
      shadow(x, y + 2, c.def.radius * 1.1);
      this.lights.add(x, y, 90, c.def.visual.color, 0.45, 2);
    }

    for (const w of world.walls) {
      if (!inView(view, w.x, w.y, 80)) continue;
      const r = this.o.resolver.resolve(WALL_SPRITE);
      const rise = Math.min(1, w.age / WALL_RISE, w.left / WALL_RISE);
      this.billboards.push(this.still(r), {
        x: w.x,
        y: w.y,
        scale: r.scale,
        scaleY: r.scale * (0.3 + 0.7 * rise),
        originX: r.originX,
        originY: r.originY,
        alpha: 0.35 + 0.65 * rise,
      });
    }

    const m = world.merchant;
    if (m && inView(view, m.x, m.y, 80)) {
      const r = this.o.resolver.resolve(MERCHANT_SPRITE);
      const fig = this.figure('merchant', time);
      this.billboards.push(this.animate(fig, r, 'idle', dt, 1), {
        x: m.x,
        y: m.y,
        scale: r.scale * 1.1,
        originX: r.originX,
        originY: r.originY,
        flip: r.faces === 'right',
        shaded: true,
        tint: MERCHANT_TINT,
        readable: true,
      });
      const pulse = 0.55 + Math.sin(time / 420) * 0.2;
      this.marks.fill(0xffc870, 0.08).circle(m.x, m.y, m.radius);
      this.marks.fill(0xffc870, pulse + 0.2).ring(m.x, m.y, m.radius, 3);
      this.glow(m.x, m.y, 130, 0xffc870, 0.4, 40);
      this.lights.add(m.x, m.y, 240, 0xffc870, 0.95, 8);
    }

    const gate = world.gate;
    if (gate) {
      const r = gate.radius;
      this.marks.fill(0xffe6a8, 0.14).circle(gate.x, gate.y, r);
      this.marks.fill(0xffd27a, 0.9).ring(gate.x, gate.y, r, 4);
      const progress = Math.min(1, gate.standing / GATE_STAND_SECONDS);
      if (progress > 0)
        this.marks
          .fill(0xffffff, 0.95)
          .arc(gate.x, gate.y, r + 9, -Math.PI / 2, progress * Math.PI * 2);
      // A column of light, seen from afar.
      this.glow(gate.x, gate.y, r * 1.6, 0xffe0a0, 0.55, r * 1.4, 4);
      this.lights.add(gate.x, gate.y, r * 2.4, 0xffe0a0, 0.8, 7);
    }

    for (const s of world.sites) {
      const color = SITE_COLOR[s.kind];
      const fill = s.total > 0 ? Math.min(1, Math.max(0, 1 - s.left / s.total)) : 1;
      this.marks
        .fill(color, 0.12 + 0.2 * fill)
        .circle(s.x, s.y, s.radius * (s.kind === 'arrival' ? fill : 1));
      this.marks.fill(color, 0.85).ring(s.x, s.y, s.radius, 3);
      this.glow(s.x, s.y, s.radius * 1.6, color, 0.45, s.radius, 2.5);
    }

    // Fallen allies' revival rings.
    if (world.players.length > 1)
      for (const p of world.players) {
        if (p.alive || p.left) continue;
        this.marks.fill(0x9fdcff, 0.35).ring(p.x, p.y, 34, 3);
        if (p.revive > 0)
          this.marks.fill(0xd8f2ff, 0.95).arc(p.x, p.y, 34, -Math.PI / 2, p.revive * Math.PI * 2);
      }

    // The boss arena's ritual circle of dried blood.
    const b = this.o.arena.bossArena;
    if (inView(view, b.x, b.y, b.radius)) {
      this.decals.fill(0x5a1414, 0.55).ring(b.x, b.y, b.radius - 24, 6);
      this.decals.fill(0x5a1414, 0.45).ring(b.x, b.y, b.radius - 46, 2);
    }
  }

  /** Another god: the figure with its gear, or the spirit of a fallen one (world-view.ts). */
  private drawGod(
    pl: FramePlayer,
    x: number,
    y: number,
    world: WorldFrame,
    time: number,
    dt: number,
    view: View,
  ): void {
    const fig = this.figure(`p${pl.id}`, time);
    const figure = pl.god.figure;
    const bare = figure && this.skinned(figure.sprite, pl.skin);
    const r = bare && !bare.codeDrawn ? bare : this.skinned(pl.god.visual.sprite, pl.skin);
    if (!pl.alive) {
      const frame = this.animate(fig, r, 'idle', dt, 1);
      this.billboards.push(frame, {
        x,
        y,
        lift: 14 + Math.sin(time / 420 + pl.id) * 4,
        scale: r.scale * 1.15,
        originX: r.originX,
        originY: r.originY,
        tint: 0x9fdcff,
        alpha: 1,
        readable: true,
      });
      this.glow(x, y, 90, 0x9fdcff, 0.3 + 0.3 * pl.revive, 30);
      return;
    }
    // The swing the ability started (world-view.ts `swing`).
    if (fig.casts !== pl.casts) {
      fig.casts = pl.casts;
      const key = r.animations.attack;
      const anim = key ? this.o.scene.anims.get(key) : undefined;
      if (anim) {
        fig.until = time + anim.duration;
        fig.pose = 'attack';
        fig.anim = undefined; // restart
      }
    }
    const pose = time < fig.until ? fig.pose : undefined;
    const speed = Math.hypot(pl.x - pl.px, pl.y - pl.py) / world.span;
    const frame = this.animate(
      fig,
      r,
      pose ?? (pl.moving ? 'walk' : 'idle'),
      dt,
      pose ? 1 : walkRate(r.walkCycle, r.stride, 1.15, speed),
    );
    const left = this.facesLeft(
      fig,
      view,
      pl.moving ? pl.x - pl.px : pl.facingX,
      pl.moving ? pl.y - pl.py : 0,
    );
    const flip = r.faces === 'right' ? left : !left;
    const base = {
      x,
      y,
      scale: r.scale * 1.15,
      originX: r.originX,
      originY: r.originY,
      flip,
      shaded: true,
      flash: pl.hurtFlash > 0 ? 0.5 : 0,
      alpha: pl.invulnerable > 0.4 && Math.floor(time / 80) % 2 === 0 ? 0.45 : 1,
    };
    // The body, then the gear it wears, which takes the body's frame (world-view.ts `gear`).
    const g =
      figure && r === bare
        ? (pl.gear ?? (pl.loadout ? playerLook(pl.loadout) : undefined))
        : undefined;
    const parts = this.godParts;
    const tints = this.godTints;
    parts.length = 0;
    tints.length = 0;
    parts.push(r);
    tints.push(undefined);
    if (g && figure && g.look > 0) {
      parts.push(this.o.resolver.resolve(`armour_${figure.body}_${g.look}`));
      tints.push(g.armourColor ?? 0xffffff);
    }
    if (g && figure && g.weapon) {
      parts.push(this.o.resolver.resolve(`weapon_${figure.body}_${g.weapon}`));
      tints.push(undefined);
    }
    // At eye level, turned like a monster, when the body and all its gear are in (spec: figures turn in first
    // person, FT-1 to FT-4); toward while it strikes or stands.
    const index = Number(fig.frameName ?? r.frame ?? 0);
    const facing = turnFacing(
      fig.turn,
      pl.x - pl.px,
      pl.y - pl.py,
      view.x - x,
      view.y - y,
      time,
      !pl.moving || pose !== undefined,
    );
    const eye = this.godFrames;
    const drawn =
      this.quality.eyeLevel && Number.isInteger(index)
        ? wholeFacing(
            facing,
            parts.length,
            (i, f) => this.eyeLevel.frame(parts[i].texture, index, time, f),
            eye,
          )
        : undefined;
    if (drawn) {
      for (let i = 0; i < parts.length; i++) {
        const v = this.eyeLevel.view(parts[i].texture, drawn);
        // Every part placed by its own render, from the body's top-down placement, as top-down draws the gear.
        const at = v && eyeLevelPlacement(v, r.scale, r.originX, r.originY);
        const q = eye[i];
        if (!at || !q) continue;
        this.billboards.push(q, {
          ...base,
          scale: at.scale * 1.15,
          originX: at.originX,
          originY: at.originY,
          tint: tints[i],
        });
      }
      return;
    }
    this.billboards.push(frame, base);
    for (let i = 1; i < parts.length; i++) {
      const lr = parts[i];
      if (lr.codeDrawn || !fig.frameName) continue;
      const lf = this.o.scene.textures.getFrame(lr.texture, fig.frameName);
      if (lf) this.billboards.push(this.quad(lf), { ...base, tint: tints[i] });
    }
  }

  private skinned(sprite: string, skin: string | undefined): ResolvedSprite {
    const r = this.o.resolver.resolve(skinnedSprite(sprite, skin));
    return r.codeDrawn && skin ? this.o.resolver.resolve(sprite) : r;
  }

  /** Attack warnings and charging paths on the ground, never darkened (effects.ts `drawTelegraphs`, D13). */
  private drawWarnings(world: WorldFrame, time: number): void {
    const d = this.warnings;
    for (const h of world.hazards) {
      const progress = h.warn > 0 ? 1 - Math.max(0, h.timer) / h.warn : 1;
      const flash = h.timer <= FLASH_SECONDS && Math.floor(time / 50) % 2 === 0;
      const edge = flash ? 0xffffff : 0xff5a3a;
      const width = flash ? 6 : 4;
      if (h.wall !== undefined) {
        d.fill(0x8a7e6a, 0.18 + 0.4 * progress).circle(h.x, h.y, h.radius * (0.4 + 0.6 * progress));
        d.fill(flash ? 0xffffff : 0xd8ccb0, 0.9).ring(h.x, h.y, h.radius, flash ? 5 : 3);
      } else if (h.shape === 'circle') {
        d.fill(0xff2a1a, 0.2).circle(h.x, h.y, h.radius);
        d.fill(0xff4a2a, 0.4).circle(h.x, h.y, h.radius * progress);
        d.fill(edge, 0.95).ring(h.x, h.y, h.radius, width);
      } else if (h.shape === 'cone') {
        const a = h.angle ?? 0;
        const half = (h.arc ?? 0) / 2;
        d.fill(0xff2a1a, 0.2).arc(h.x, h.y, h.radius, a - half, half * 2);
        d.fill(0xff4a2a, 0.4).arc(h.x, h.y, h.radius * progress, a - half, half * 2);
        const pts = [h.x, h.y];
        for (let i = 0; i <= 12; i++) {
          const t = a - half + ((2 * half) / 12) * i;
          pts.push(h.x + Math.cos(t) * h.radius, h.y + Math.sin(t) * h.radius);
        }
        d.fill(edge, 0.95).outline(pts, width);
      } else {
        const angle = Math.atan2(h.y2 - h.y, h.x2 - h.x);
        const length = Math.hypot(h.x2 - h.x, h.y2 - h.y);
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        d.fill(0xff2a1a, 0.2).line(h.x, h.y, h.x2, h.y2, h.width);
        d.fill(0xff4a2a, 0.4).line(
          h.x,
          h.y,
          h.x + cos * length * progress,
          h.y + sin * length * progress,
          h.width,
        );
        const nx = -sin * (h.width / 2);
        const ny = cos * (h.width / 2);
        d.fill(edge, 0.95).outline(
          [h.x + nx, h.y + ny, h.x2 + nx, h.y2 + ny, h.x2 - nx, h.y2 - ny, h.x - nx, h.y - ny],
          width,
        );
      }
    }
    // Chargers show where they will dash while they wind up.
    for (const e of world.enemies) {
      if (e.mode !== 'windup' || e.def.behavior.type !== 'charger') continue;
      const reach = e.def.behavior.dashSpeed * e.def.behavior.dashDuration;
      d.fill(0xff3a1a, 0.3).line(
        e.x,
        e.y,
        e.x + e.dirX * reach,
        e.y + e.dirY * reach,
        e.radius * 1.6,
      );
    }
  }

  /** A soft additive glow standing at a place (`soft` texture), never darkened. */
  private glow(
    x: number,
    y: number,
    size: number,
    color: number,
    alpha: number,
    lift: number,
    tall = 1,
    late = false,
  ): void {
    const frame = this.quad(this.o.scene.textures.getFrame('soft'));
    const scale = size / frame.width;
    this.billboards.push(
      frame,
      { x, y, lift, scale, scaleY: scale * tall, originX: 0.5, originY: 0.5, tint: color, alpha },
      'glow',
      late,
    );
  }

  /** The combat effects of this frame: shapes, lights, sparks and dust. */
  private drawEffects(eyeX: number, eyeY: number): void {
    const spark = this.quad(this.o.scene.textures.getFrame('spark'));
    const soft = this.quad(this.o.scene.textures.getFrame('soft'));
    const put = (
      frame: QuadFrame,
      blend: 'glow' | 'soft',
      x: number,
      y: number,
      h: number,
      size: number,
      color: number,
      alpha: number,
    ) => {
      // Sparks and dust right at the eye would be blots over the screen: they fade out there.
      const near = Math.hypot(x - eyeX, y - eyeY);
      alpha *= Math.min(1, Math.max(0, (near - NEAR_FADE) / NEAR_FADE));
      if (alpha <= 0.01) return;
      const scale = size / frame.width;
      const o: QuadOptions = {
        x,
        y,
        lift: h,
        scale,
        originX: 0.5,
        originY: 0.5,
        tint: color,
        alpha,
      };
      this.billboards.push(frame, o, blend);
    };
    this.effects.draw({
      fx: this.fx,
      lights: this.lights,
      eye: { x: eyeX, y: EYE, z: eyeY },
      spark: (x, y, h, size, color, alpha) => put(spark, 'glow', x, y, h, size, color, alpha),
      puff: (x, y, h, size, color, alpha) => put(soft, 'soft', x, y, h, size, color, alpha),
    });
  }

  /** A health bar to draw over a figure this frame, at height `h` (world px); placed on screen after the world. */
  private bar(
    x: number,
    y: number,
    h: number,
    width: number,
    height: number,
    fill: number,
    color: number,
  ): void {
    let b = this.worldBars[this.barCount];
    if (!b) {
      b = { x: 0, y: 0, h: 0, width: 0, height: 0, fill: 0, color: 0 };
      this.worldBars.push(b);
    }
    this.barCount++;
    b.x = x;
    b.y = y;
    b.h = h;
    b.width = width;
    b.height = height;
    b.fill = fill;
    b.color = color;
  }

  /** The frame's bars on screen, sized by distance; those out of sight are left out. */
  private screenBars(view: View): ScreenBar[] {
    let n = 0;
    for (let i = 0; i < this.barCount; i++) {
      const b = this.worldBars[i];
      if (!this.toScreen(view, b.x, b.y, b.h)) continue;
      const s = this.screenS;
      let out = this.bars[n];
      if (!out) {
        out = { x: 0, y: 0, width: 0, height: 0, fill: 0, color: 0 };
        this.bars.push(out);
      }
      n++;
      out.x = s.x;
      out.y = s.y;
      out.width = Math.max(14, b.width * s.k);
      out.height = Math.max(2, b.height * s.k * 0.6);
      out.fill = b.fill;
      out.color = b.color;
    }
    this.bars.length = n;
    return this.bars;
  }

  /** The floating numbers on screen: smaller with distance, fading at the end of their life. */
  private screenLabels(view: View): ScreenLabel[] {
    const out = this.labels;
    out.length = 0;
    for (const l of this.effects.labels) {
      if (!this.toScreen(view, l.x, l.y, l.h)) continue;
      const s = this.screenS;
      out.push({
        x: s.x,
        y: s.y,
        size: Math.min(26, Math.max(10, 15 * s.k)) * l.scale,
        text: l.text,
        color: l.color,
        alpha: Math.min(1, l.life / 0.25),
      });
    }
    return out;
  }

  /** Where a world point is on screen (`screenS`: CSS px and px per world px), if in front and within reach. */
  private toScreen(view: View, x: number, y: number, h: number): boolean {
    const depth = (x - view.x) * view.dirX + (y - view.y) * view.dirY;
    if (depth < 8 || depth > view.far) return false;
    const v = this.projected.set(x, h, y).project(this.camera);
    if (v.x < -1.1 || v.x > 1.1 || v.y < -1.1 || v.y > 1.1) return false;
    this.screenS.x = ((v.x + 1) / 2) * this.width;
    this.screenS.y = ((1 - v.y) / 2) * this.height;
    this.screenS.k = this.height / 2 / (Math.tan((FOV * Math.PI) / 360) * depth);
    return true;
  }
  private readonly screenS = { x: 0, y: 0, k: 1 };

  private jitter(): number {
    this.shakeSeed = (this.shakeSeed * 16807) % 2147483647;
    return (this.shakeSeed - 1) / 2147483646;
  }

  private figure(key: string, time: number): Figure {
    let f = this.figures.get(key);
    if (!f) {
      f = {
        anim: undefined,
        phase: 0,
        born: time,
        seen: time,
        left: false,
        casts: -1,
        until: 0,
        pose: 'attack',
        frameName: undefined,
        turn: { facing: 'toward', since: time },
      };
      this.figures.set(key, f);
    }
    f.seen = time;
    return f;
  }

  /** Which way a figure faces on screen, by its movement across the view; kept while it moves along it. */
  private facesLeft(fig: Figure, view: View, dx: number, dy: number): boolean {
    const across = dx * -view.dirY + dy * view.dirX;
    if (Math.abs(across) > 1e-3) fig.left = across < 0;
    return fig.left;
  }

  /** The figure's frame of `name` (or idle) advanced by `dt` at `rate`; its still frame when it has no animation. */
  private animate(
    fig: Figure,
    r: ResolvedSprite,
    name: AnimationName,
    dt: number,
    rate: number,
  ): QuadFrame {
    const key = r.animations[name] ?? r.animations.idle;
    const anim = key ? this.o.scene.anims.get(key) : undefined;
    if (!anim || anim.frames.length === 0) {
      fig.frameName = undefined;
      return this.still(r);
    }
    if (fig.anim !== key) {
      fig.anim = key;
      fig.phase = 0;
    } else fig.phase += dt * anim.frameRate * rate;
    const n = anim.frames.length;
    const i =
      anim.repeat === 0 ? Math.min(n - 1, Math.floor(fig.phase)) : Math.floor(fig.phase) % n;
    const frame = anim.frames[i].frame;
    fig.frameName = frame.name;
    return this.quad(frame);
  }

  private still(r: ResolvedSprite): QuadFrame {
    return this.quad(this.o.scene.textures.getFrame(r.texture, r.frame));
  }

  /** A Phaser frame as a quad's source rectangle, made once per frame. */
  private quad(frame: Phaser.Textures.Frame): QuadFrame {
    let q = this.quads.get(frame);
    if (!q) {
      const source = frame.source;
      q = {
        key: frame.texture.key,
        source: source.image as TexImageSource,
        sourceWidth: source.width,
        sourceHeight: source.height,
        x: frame.cutX,
        y: frame.cutY,
        width: frame.cutWidth,
        height: frame.cutHeight,
      };
      this.quads.set(frame, q);
    }
    return q;
  }

  /**
   * A monster's or companion's quad and placement: its eye-level sheet's frame at Medium and High once that sheet is
   * in, else the top-down frame as it is (spec: first-person-view / figures in first person, FP-40 to FP-45).
   */
  private place(
    r: ResolvedSprite,
    frame: QuadFrame,
    fig: Figure,
    time: number,
    facing: Facing = 'toward',
  ): typeof this.placed {
    const p = this.placed;
    p.frame = frame;
    p.scale = r.scale;
    p.originX = r.originX;
    p.originY = r.originY;
    if (!this.quality.eyeLevel) return p;
    const index = Number(fig.frameName ?? r.frame ?? 0);
    if (!Number.isInteger(index)) return p;
    // The facing's own sheet once it is in; the toward sheet until then, or when there is none (FW-16).
    // A sprite without that facing (a boss, a god) skips straight to the toward sheet.
    let eye =
      facing === 'toward' || !this.placement(r, facing)
        ? undefined
        : this.eyeLevel.frame(r.texture, index, time, facing);
    const drawn: Facing = eye ? facing : 'toward';
    const at = this.placement(r, drawn);
    if (!at) return p;
    eye ??= this.eyeLevel.frame(r.texture, index, time);
    if (!eye) return p;
    p.frame = eye;
    p.scale = at.scale;
    p.originX = at.originX;
    p.originY = at.originY;
    return p;
  }

  /** A sprite's placement on its eye-level sheet in a facing, worked out once; null without that sheet. */
  private placement(
    r: ResolvedSprite,
    facing: Facing,
  ): { scale: number; originX: number; originY: number } | null {
    let all = this.placements.get(r);
    if (!all) {
      all = {};
      this.placements.set(r, all);
    }
    let at = all[facing];
    if (at === undefined) {
      const view = this.eyeLevel.view(r.texture, facing);
      at = view ? eyeLevelPlacement(view, r.scale, r.originX, r.originY) : null;
      all[facing] = at;
    }
    return at;
  }

  /** An orbiting missile spins at top-down's rate, its whole length showing. */
  private spin(time: number): MissilePose {
    this.pose.angle = time / 150;
    this.pose.length = 1;
    return this.pose;
  }

  private prune(time: number): void {
    this.pruned = time;
    for (const source of this.eyeLevel.release(time)) this.billboards.forget(source);
    this.walk.prune(time);
    this.hands.release(time);
    for (const [key, f] of this.figures) if (time - f.seen > 2000) this.figures.delete(key);
  }

  destroy(): void {
    this.sizes?.disconnect();
    this.mouse.destroy();
    this.billboards.dispose();
    this.solid.dispose();
    this.growth.dispose();
    this.hands.dispose();
    this.decals.dispose();
    this.warnings.dispose();
    this.post.dispose();
    this.marks.dispose();
    this.battleMarks.dispose();
    this.fx.dispose();
    this.horizon.dispose();
    this.ground.geometry.dispose();
    this.ground.material.uniforms['map'].value.dispose();
    this.ground.material.uniforms['detail'].value.dispose();
    this.ground.material.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.root.remove();
  }
}

interface WorldBar {
  x: number;
  y: number;
  h: number;
  width: number;
  height: number;
  fill: number;
  color: number;
}

/** The camera's place and direction, for culling. */
interface View {
  readonly x: number;
  readonly y: number;
  readonly dirX: number;
  readonly dirY: number;
  readonly far: number;
}

/** Within the draw distance and not behind the camera (with `margin` for the figure's size). */
function inView(view: View, x: number, y: number, margin: number): boolean {
  const dx = x - view.x;
  const dy = y - view.y;
  const d2 = dx * dx + dy * dy;
  const reach = view.far + margin;
  if (d2 > reach * reach) return false;
  return dx * view.dirX + dy * view.dirY > -margin - 40;
}
