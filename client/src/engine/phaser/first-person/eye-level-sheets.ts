import { recolorCanvas } from '../../art/canvas';
import { AssetManifest, EyeLevelSheet, EyeLevelView } from '../../data/assets';
import type { QuadFrame } from './billboards';

/**
 * The eye-level sheets of first person (spec: first-person-view / figures in first person, asset-pipeline / eye-level
 * sheets): each loaded the first time a figure of its sheet is drawn at Medium or High, never for top-down or Low.
 * Until it is in, or when it cannot load or is too large for the device, `frame` gives nothing and the figure keeps
 * its top-down sheet (FP-42, FP-43, FF-4).
 *
 * The pictures are plain images, not Phaser textures: only the 3D view draws them, so they take graphics memory
 * once. A recoloured sprite (`file~hex`) gets a recoloured copy, made once, sharing the source's normals (FP-44).
 */

/** The eye-level quad's texture key: `<id>__fp`, or `<id>__fp~<hex>` for a recoloured copy. */
export const eyeLevelKey = (textureKey: string): string => {
  const [id, recolor] = textureKey.split('~');
  return recolor ? `${id}__fp~${recolor}` : `${id}__fp`;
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
  /** Per top-down texture key (`file` or `file~hex`): the picture drawn from and its frames. */
  private readonly copies = new Map<string, Copy>();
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

  /** How the sheet behind a top-down texture was rendered, when it has an eye-level sheet. */
  view(textureKey: string): EyeLevelView | undefined {
    return this.files.get(textureKey.split('~')[0])?.view;
  }

  /** Eye-level frame `index` for a top-down texture once its sheet is in; asks for the sheet otherwise. */
  frame(textureKey: string, index: number, now: number): QuadFrame | undefined {
    let copy = this.copies.get(textureKey);
    if (!copy) {
      const made = this.make(textureKey);
      if (!made) return undefined;
      copy = made;
      this.copies.set(textureKey, copy);
    }
    copy.used = now;
    return copy.frames[index] ?? this.cut(copy, textureKey, index);
  }

  /** The normals of an eye-level quad's texture key, when they are in. */
  normals(key: string): TexImageSource | undefined {
    const id = key.split('__fp')[0];
    const sheet = this.sheets.get(id);
    return sheet?.state === 'ready' ? sheet.normals : undefined;
  }

  /** Lets go of sheets not drawn for `RELEASE_AFTER`; returns their pictures, for the view to free its textures. */
  release(now: number): TexImageSource[] {
    const freed: TexImageSource[] = [];
    for (const [key, copy] of this.copies) {
      if (now - copy.used < RELEASE_AFTER) continue;
      this.copies.delete(key);
      freed.push(copy.source);
    }
    for (const [id, sheet] of this.sheets) {
      if (sheet.state !== 'ready' || [...this.copies.keys()].some((k) => k.split('~')[0] === id))
        continue;
      this.sheets.delete(id);
      if (sheet.normals) freed.push(sheet.normals);
    }
    return freed;
  }

  private make(textureKey: string): Copy | undefined {
    const [id, recolor] = textureKey.split('~');
    const file = this.files.get(id);
    // A code-drawn stand-in (`id~code`) is drawn while the top-down sheet loads: it has no eye-level sheet.
    if (!file || recolor === 'code') return undefined;
    const sheet = this.sheets.get(id) ?? this.request(id, file);
    if (sheet.state !== 'ready') return undefined;
    const { image } = sheet;
    const source = recolor
      ? recolorCanvas(image as CanvasImageSource, image.width, image.height, parseInt(recolor, 16))
      : image;
    return {
      source,
      columns: Math.max(1, Math.floor(image.width / file.frameWidth)),
      frames: [],
      used: 0,
    };
  }

  private cut(copy: Copy, textureKey: string, index: number): QuadFrame | undefined {
    const file = this.files.get(textureKey.split('~')[0]);
    const sheet = this.sheets.get(textureKey.split('~')[0]);
    if (!file || sheet?.state !== 'ready') return undefined;
    const x = (index % copy.columns) * file.frameWidth;
    const y = Math.floor(index / copy.columns) * file.frameHeight;
    if (index < 0 || y + file.frameHeight > sheet.image.height) return undefined;
    const q: QuadFrame = {
      key: eyeLevelKey(textureKey),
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

  private request(id: string, file: EyeLevelSheet): Sheet {
    const size = this.sizeOf(id);
    // The top-down sheet is not in yet: ask again on a later frame.
    if (!size) return { state: 'loading' };
    if (Math.max(size[0], size[1]) * 2 > this.maxSize) return this.set(id, { state: 'none' });
    this.set(id, { state: 'loading' });
    Promise.all([this.load(file.url), this.load(file.normals).catch(() => undefined)]).then(
      ([image, normals]) =>
        this.set(id, {
          state: 'ready',
          image: image as TexImageSource & { width: number; height: number },
          normals,
        }),
      () => this.set(id, { state: 'none' }),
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
