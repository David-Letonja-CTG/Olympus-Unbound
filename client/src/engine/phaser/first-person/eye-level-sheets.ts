import { recolorCanvas } from '../../art/canvas';
import { AssetManifest, EyeLevelSheet, EyeLevelView, Facing } from '../../data/assets';
import type { QuadFrame } from './billboards';

/**
 * The eye-level sheets of first person (spec: first-person-view / figures in first person, asset-pipeline / eye-level
 * sheets): each loaded the first time a figure of its sheet is drawn at Medium or High, never for top-down or Low.
 * Until it is in, or when it cannot load or is too large for the device, `frame` gives nothing and the figure keeps
 * its top-down sheet (FP-42, FP-43, FF-4).
 *
 * The pictures are plain images, not Phaser textures: only the 3D view draws them, so they take graphics memory
 * once. A recoloured sprite (`file~hex`) gets a recoloured copy, made once, sharing the source's normals (FP-44).
 *
 * A sheet may come in two more facings, side-on and away (spec: first-person-view / figures turn in first person):
 * each is its own sheet, asked for the first time a figure is drawn in that facing (FW-18); until it is in, the
 * view draws the figure from its toward sheet (FW-16).
 */

/** A facing's part of keys and file names: none toward, `_side`, `_away`. */
const suffix = (facing: Facing) => (facing === 'toward' ? '' : `_${facing}`);

/**
 * The eye-level quad's texture key: `<id>__fp` (`__fp_side`, `__fp_away` in the other facings), with `~<hex>`
 * for a recoloured copy.
 */
export const eyeLevelKey = (textureKey: string, facing: Facing = 'toward'): string => {
  const [id, recolor] = textureKey.split('~');
  const key = `${id}__fp${suffix(facing)}`;
  return recolor ? `${key}~${recolor}` : key;
};

type Sheet =
  | { readonly state: 'loading' }
  | { readonly state: 'none' }
  | {
      readonly state: 'ready';
      readonly image: TexImageSource & { readonly width: number; readonly height: number };
      readonly normals?: TexImageSource;
    };

interface Copy {
  /** The sheet it is cut from (`<id>`, `<id>_side`, `<id>_away`). */
  readonly sheet: string;
  readonly facing: Facing;
  readonly source: TexImageSource;
  readonly columns: number;
  readonly frames: QuadFrame[];
  used: number;
}

/** Sheets not drawn for this long are let go, so the endless chain of realms does not pile them up (ms). */
export const RELEASE_AFTER = 60_000;

export class EyeLevelSheets {
  private readonly files = new Map<string, EyeLevelSheet>();
  private readonly sheets = new Map<string, Sheet>();
  /**
   * Per facing, then per top-down texture key (`file` or `file~hex`): the picture and its frames. Two maps, not a
   * joined key, so drawing a figure builds no string each frame.
   */
  private readonly copies: Readonly<Record<Facing, Map<string, Copy>>> = {
    toward: new Map(),
    side: new Map(),
    away: new Map(),
  };
  /** The largest texture the device holds; larger sheets are never asked for (FF-4). */
  maxSize = Infinity;

  constructor(
    manifest: AssetManifest,
    /** A file's top-down sheet size in pixels, once it is in (the eye-level sheet is twice that). */
    private readonly sizeOf: (id: string) => readonly [number, number] | undefined,
    private readonly load: (url: string) => Promise<TexImageSource> = loadImage,
  ) {
    for (const file of manifest.files)
      if (file.firstPerson) this.files.set(file.id, file.firstPerson);
  }

  /** How the sheet behind a top-down texture was rendered in a facing, when it has one. */
  view(textureKey: string, facing: Facing = 'toward'): EyeLevelView | undefined {
    const file = this.files.get(textureKey.split('~')[0]);
    return facing === 'toward' ? file?.view : file?.facings?.[facing]?.view;
  }

  /**
   * Eye-level frame `index` for a top-down texture in a facing once that sheet is in; asks for the sheet otherwise
   * (undefined until it is in, or when the sheet has no such facing).
   */
  frame(
    textureKey: string,
    index: number,
    now: number,
    facing: Facing = 'toward',
  ): QuadFrame | undefined {
    const copies = this.copies[facing];
    let copy = copies.get(textureKey);
    if (!copy) {
      const made = this.make(textureKey, facing);
      if (!made) return undefined;
      copy = made;
      copies.set(textureKey, copy);
    }
    copy.used = now;
    return copy.frames[index] ?? this.cut(copy, textureKey, index);
  }

  /** The normals of an eye-level quad's texture key, when they are in. */
  normals(key: string): TexImageSource | undefined {
    const [id, rest] = key.split('~')[0].split('__fp');
    const sheet = this.sheets.get(id + (rest ?? ''));
    return sheet?.state === 'ready' ? sheet.normals : undefined;
  }

  /** Lets go of sheets not drawn for `RELEASE_AFTER`; returns their pictures, for the view to free its textures. */
  release(now: number): TexImageSource[] {
    const freed: TexImageSource[] = [];
    const all = Object.values(this.copies);
    for (const copies of all)
      for (const [key, copy] of copies) {
        if (now - copy.used < RELEASE_AFTER) continue;
        copies.delete(key);
        freed.push(copy.source);
      }
    for (const [id, sheet] of this.sheets) {
      if (
        sheet.state !== 'ready' ||
        all.some((copies) => [...copies.values()].some((c) => c.sheet === id))
      )
        continue;
      this.sheets.delete(id);
      if (sheet.normals) freed.push(sheet.normals);
    }
    return freed;
  }

  private make(textureKey: string, facing: Facing): Copy | undefined {
    const [id, recolor] = textureKey.split('~');
    const file = this.files.get(id);
    // A code-drawn stand-in (`id~code`) is drawn while the top-down sheet loads: it has no eye-level sheet.
    if (!file || recolor === 'code') return undefined;
    const urls = facing === 'toward' ? file : file.facings?.[facing];
    if (!urls) return undefined;
    const name = id + suffix(facing);
    const sheet = this.sheets.get(name) ?? this.request(id, name, urls);
    if (sheet.state !== 'ready') return undefined;
    const { image } = sheet;
    const source = recolor
      ? recolorCanvas(image as CanvasImageSource, image.width, image.height, parseInt(recolor, 16))
      : image;
    return {
      sheet: name,
      facing,
      source,
      columns: Math.max(1, Math.floor(image.width / file.frameWidth)),
      frames: [],
      used: 0,
    };
  }

  private cut(copy: Copy, textureKey: string, index: number): QuadFrame | undefined {
    const file = this.files.get(textureKey.split('~')[0]);
    const sheet = this.sheets.get(copy.sheet);
    if (!file || sheet?.state !== 'ready') return undefined;
    const x = (index % copy.columns) * file.frameWidth;
    const y = Math.floor(index / copy.columns) * file.frameHeight;
    if (index < 0 || y + file.frameHeight > sheet.image.height) return undefined;
    const q: QuadFrame = {
      key: eyeLevelKey(textureKey, copy.facing),
      source: copy.source,
      sourceWidth: sheet.image.width,
      sourceHeight: sheet.image.height,
      x,
      y,
      width: file.frameWidth,
      height: file.frameHeight,
    };
    copy.frames[index] = q;
    return q;
  }

  private request(id: string, name: string, file: { url: string; normals: string }): Sheet {
    const size = this.sizeOf(id);
    // The top-down sheet is not in yet: ask again on a later frame.
    if (!size) return { state: 'loading' };
    if (Math.max(size[0], size[1]) * 2 > this.maxSize) return this.set(name, { state: 'none' });
    this.set(name, { state: 'loading' });
    Promise.all([this.load(file.url), this.load(file.normals).catch(() => undefined)]).then(
      ([image, normals]) =>
        this.set(name, {
          state: 'ready',
          image: image as TexImageSource & { width: number; height: number },
          normals,
        }),
      () => this.set(name, { state: 'none' }),
    );
    return { state: 'loading' };
  }

  private set(id: string, sheet: Sheet): Sheet {
    this.sheets.set(id, sheet);
    return sheet;
  }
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
