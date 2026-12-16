/**
 * Asset manifest schema (D12, spec: asset-pipeline). Content refers to sprite keys; the manifest decides whether a
 * key is drawn from an external file (a licensed pack) or by the code-drawn fallback in `engine/art`.
 */

/** Licences external files may use. "commercial" requires a receipt reference in `notes`. */
export type AssetLicenceName =
  | 'CC0-1.0'
  | 'CC-BY-3.0'
  | 'CC-BY-4.0'
  | 'CC-BY-SA-3.0'
  | 'CC-BY-SA-4.0'
  | 'OFL-1.1'
  | 'commercial';

export const ALLOWED_LICENCES: readonly AssetLicenceName[] = [
  'CC0-1.0',
  'CC-BY-3.0',
  'CC-BY-4.0',
  'CC-BY-SA-3.0',
  'CC-BY-SA-4.0',
  'OFL-1.1',
  'commercial',
];

/** Licences whose terms require visible credit (shown on the Credits panel). */
export const ATTRIBUTION_LICENCES: readonly AssetLicenceName[] = [
  'CC-BY-3.0',
  'CC-BY-4.0',
  'CC-BY-SA-3.0',
  'CC-BY-SA-4.0',
];

export interface AssetLicence {
  readonly name: AssetLicenceName;
  readonly author: string;
  /** Where the file was obtained. */
  readonly source: string;
  /** Title of the work as the author names it (for attribution). */
  readonly title: string;
  /** Changes made (conversion, cropping) and, for commercial licences, the receipt reference. */
  readonly notes?: string;
}

/**
 * An external file under `client/public/`. `url` is relative to the site root (e.g. `assets/pack/skeleton.png`);
 * every path in `files` (url, data) must exist and be listed exactly once across the manifest.
 */
export interface AssetFile {
  readonly id: string;
  readonly type: 'image' | 'atlas' | 'spritesheet' | 'font' | 'sound';
  readonly url: string;
  /** Atlas JSON (Phaser/TexturePacker hash or array format), for `atlas`. */
  readonly data?: string;
  /** Frame size, for `spritesheet`. */
  readonly frameWidth?: number;
  readonly frameHeight?: number;
  /**
   * The sheet's normals, frame for frame at half the size, for lighting at Medium and High (spec: asset-pipeline /
   * normal sheets). Recoloured copies of the sheet share them.
   */
  readonly normals?: string;
  /** The sheet rendered again from eye level, for first person at Medium and High (spec: asset-pipeline / eye-level sheets). */
  readonly firstPerson?: EyeLevelSheet;
  /**
   * First person's hands from this figure or weapon layer, per strike group (spec: asset-pipeline / hands sheets): a
   * god's empty-handed figure has its arms, a weapon layer the weapon in the hand.
   */
  readonly hands?: Readonly<Partial<Record<StrikeGroup, HandsSheet>>>;
  readonly licence: AssetLicence;
}

/**
 * How first person's hands strike with a weapon (spec: first-person-view / the strike in first person): a thrust for
 * the spears, a chop for hammers and scythes, a slash for swords, a cast for wands and rods, a draw for bows.
 */
export type StrikeGroup = 'thrust' | 'chop' | 'slash' | 'cast' | 'draw';

/**
 * A hands sheet's frames (art/blender/hands.py): the ready pose, a slow breath looping at `readyFps`, then the strike
 * at `fps` (0.4 s, as long as a god's swing in top-down).
 */
export const HANDS_FRAMES = { ready: [0, 8], strike: [8, 16], fps: 20, readyFps: 5 } as const;

/** A hands sheet: the whole 16:9 view of first person per frame, with its normals at half the size. */
export interface HandsSheet {
  readonly url: string;
  readonly normals: string;
  readonly frameWidth: number;
  readonly frameHeight: number;
}

/**
 * How an eye-level sheet was rendered (art/blender/flare_render.py, VIEW=eye): where the figure's feet fall in its
 * frame and in the top-down frame (0–1 from the top left), both cameras' orthographic scales and elevations
 * (degrees), and the top-down frame size in pixels.
 */
export interface EyeLevelView {
  readonly frame: number;
  readonly feet: readonly [number, number];
  readonly feetIso: readonly [number, number];
  readonly ortho: number;
  readonly orthoIso: number;
  readonly elevation: number;
  readonly elevationIso: number;
}

/** Which way an eye-level figure is turned (spec: first-person-view / figures turn in first person). */
export type Facing = 'toward' | 'side' | 'away';

/** An eye-level sheet in another facing: the same frames and frame size, its own render's placement. */
export interface EyeLevelFacing {
  readonly url: string;
  readonly normals: string;
  readonly view: EyeLevelView;
}

/**
 * An eye-level sheet: frame for frame the top-down sheet's, at twice its frame size, with its own normals; it faces
 * the viewer, and may come in two more `facings` (side-on, away), each loaded only when first drawn (FW-18).
 */
export interface EyeLevelSheet {
  readonly url: string;
  readonly normals: string;
  readonly frameWidth: number;
  readonly frameHeight: number;
  readonly view: EyeLevelView;
  readonly facings?: Readonly<Partial<Record<Exclude<Facing, 'toward'>, EyeLevelFacing>>>;
}

/**
 * A sprite's scale and origin on its eye-level sheet, worked out from how both sheets were rendered (spec:
 * first-person-view / FP-45): the feet stay where the top-down origin puts them, and the figure keeps its height on
 * screen (the top-down camera squashes height by the cosine of its elevation, so the eye-level figure is brought back
 * by the ratio of the two cosines; its proportions stay true).
 */
export function eyeLevelPlacement(
  view: EyeLevelView,
  scale: number,
  originX: number,
  originY: number,
): { readonly scale: number; readonly originX: number; readonly originY: number } {
  const rad = Math.PI / 180;
  const k =
    (view.ortho / (2 * view.orthoIso)) *
    (Math.cos(view.elevationIso * rad) / Math.cos(view.elevation * rad));
  return {
    scale: scale * k,
    originX: view.feet[0] + (originX - view.feetIso[0]) / (2 * k),
    originY: view.feet[1] + (originY - view.feetIso[1]) / (2 * k),
  };
}

export type AnimationName = 'idle' | 'walk' | 'attack' | 'cast' | 'death';

export interface SpriteAnimation {
  /** Frame names (atlas) or indices (sprite sheet). */
  readonly frames: readonly (string | number)[];
  readonly fps: number;
  readonly repeat?: boolean;
}

/** How one sprite key is drawn from a file. */
export interface SpriteAsset {
  readonly file: string;
  /** The still frame (atlas frame name or sheet index); the image itself when omitted. */
  readonly frame?: string | number;
  readonly animations?: Partial<Record<AnimationName, SpriteAnimation>>;
  /** Display scale relative to the file's pixels. */
  readonly scale?: number;
  /** Origin within the frame (0–1); feet should sit at the entity position. */
  readonly originX?: number;
  readonly originY?: number;
  /** Which way the art faces; the view flips it to face movement. Defaults to right. */
  readonly faces?: 'left' | 'right';
  /**
   * Ground covered by one walk cycle, in world pixels at this sprite's scale. With it, the walk animation plays as
   * fast as the figure actually moves, so feet do not slide (a sprinting god and a lumbering giant share sheets
   * timed for one speed). Without it, the walk plays at its own frame rate.
   */
  readonly stride?: number;
  /** The frame menus show as the character's portrait (defaults to `frame`). */
  readonly portrait?: string | number;
  /** The sheet multiplied by this colour (spec: asset-pipeline / recoloured sheets), e.g. Kronos in gold. */
  readonly recolor?: number;
  /** Top of the head per frame, 0–1 from the frame's top left: where a god's crown sits (content/heads.ts). */
  readonly heads?: readonly (readonly [number, number] | null)[];
}

export interface AssetManifest {
  readonly files: readonly AssetFile[];
  /** Sprite key → external sprite. Keys not listed use the code-drawn art. */
  readonly sprites: Readonly<Record<string, SpriteAsset>>;
}

/** Walk speed-ups and slow-downs beyond these look wrong; past them the feet may slide a little. */
const MIN_WALK_RATE = 0.2;
const MAX_WALK_RATE = 3;

/**
 * Playback rate for a walk cycle of `walkCycle` seconds so that one cycle covers `stride` (world px at scale 1)
 * while moving at `speed` px/s, drawn at `scale`. 1 when the sprite has no stride or the speed is unknown.
 */
export function walkRate(
  walkCycle: number | undefined,
  stride: number | undefined,
  scale: number,
  speed: number | undefined,
): number {
  if (speed === undefined || !stride || !walkCycle) return 1;
  const rate = (walkCycle * speed) / (stride * scale);
  return Math.min(MAX_WALK_RATE, Math.max(MIN_WALK_RATE, rate));
}

export const EMPTY_MANIFEST: AssetManifest = { files: [], sprites: {} };

/** Every file path a manifest refers to (for the licence check). */
export function manifestPaths(manifest: AssetManifest): string[] {
  const paths: string[] = [];
  for (const f of manifest.files) {
    paths.push(f.url);
    if (f.data) paths.push(f.data);
  }
  return paths;
}

/**
 * The texture key of a sprite's code-drawn art. A sprite named like a sheet (`satyr`) keeps its fallback under
 * another key: under the sheet's own key the fallback would pass for the loaded sheet, and a sheet loaded later
 * (runFiles) could never take its place.
 */
export function codeDrawnKey(manifest: AssetManifest, key: string): string {
  return manifest.files.some((f) => f.id === key) ? `${key}~code` : key;
}
