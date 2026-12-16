import { describe, expect, it } from 'vitest';
import { AssetFile, AssetManifest } from '../../data/assets';
import { EyeLevelSheets, RELEASE_AFTER, eyeLevelKey } from './eye-level-sheets';

const LICENCE = { name: 'CC0-1.0', author: 'test', title: 'test', source: 'test' } as const;
const VIEW = {
  frame: 128,
  feet: [0.5, 0.77],
  feetIso: [0.5, 0.75],
  ortho: 3.6,
  orthoIso: 4.2,
  elevation: 10,
  elevationIso: 30,
} as const;

function sheet(id: string, eyeLevel = true): AssetFile {
  return {
    id,
    type: 'spritesheet',
    url: `assets/${id}.png`,
    frameWidth: 128,
    frameHeight: 128,
    licence: LICENCE,
    ...(eyeLevel && {
      firstPerson: {
        url: `assets/${id}_fp.png`,
        normals: `assets/${id}_fp_n.png`,
        frameWidth: 256,
        frameHeight: 256,
        view: VIEW,
      },
    }),
  };
}

const manifest: AssetManifest = {
  files: [sheet('satyr'), sheet('cyclops'), sheet('flare_skeleton', false)],
  sprites: {},
};

/** A loader whose downloads the test settles by hand. */
function loader() {
  const pending = new Map<string, { resolve: (v: TexImageSource) => void; reject: () => void }>();
  const asked: string[] = [];
  const load = (url: string) =>
    new Promise<TexImageSource>((resolve, reject) => {
      asked.push(url);
      pending.set(url, { resolve, reject: () => reject(new Error('failed')) });
    });
  const picture = (w: number, h: number) =>
    Object.assign(document.createElement('canvas'), { width: w, height: h });
  return { load, asked, pending, picture };
}

const sizes = (id: string): readonly [number, number] | undefined =>
  id === 'cyclops' ? [2048, 2048] : [1024, 1024];
const settle = () => new Promise((r) => setTimeout(r, 0));

describe('eye-level sheets (spec: first-person-view / figures in first person)', () => {
  it('FP-42: asks for a sheet once, draws nothing from it until it is in, then cuts its frames', async () => {
    const l = loader();
    const sheets = new EyeLevelSheets(manifest, sizes, l.load);
    expect(sheets.frame('satyr', 9, 0)).toBeUndefined();
    expect(sheets.frame('satyr', 9, 16)).toBeUndefined();
    expect(l.asked).toEqual(['assets/satyr_fp.png', 'assets/satyr_fp_n.png']);
    const normals = l.picture(1024, 1024);
    l.pending.get('assets/satyr_fp.png')?.resolve(l.picture(2048, 2048));
    l.pending.get('assets/satyr_fp_n.png')?.resolve(normals);
    await settle();
    const q = sheets.frame('satyr', 9, 32);
    expect(q).toMatchObject({ key: 'satyr__fp', x: 256, y: 256, width: 256, height: 256 });
    expect(sheets.normals(q?.key ?? '')).toBe(normals);
    // Frames past the sheet are not made up.
    expect(sheets.frame('satyr', 64, 32)).toBeUndefined();
  });

  it('FP-43: a sheet that fails to load is never asked for again', async () => {
    const l = loader();
    const sheets = new EyeLevelSheets(manifest, sizes, l.load);
    sheets.frame('satyr', 0, 0);
    l.pending.get('assets/satyr_fp.png')?.reject();
    await settle();
    expect(sheets.frame('satyr', 0, 16)).toBeUndefined();
    expect(l.asked.filter((u) => u === 'assets/satyr_fp.png')).toHaveLength(1);
  });

  it('FP-44: a recoloured sprite gets its own copy, sharing the source sheet and its normals', async () => {
    const l = loader();
    const sheets = new EyeLevelSheets(manifest, sizes, l.load);
    sheets.frame('satyr~8a849a', 0, 0);
    const normals = l.picture(1024, 1024);
    l.pending.get('assets/satyr_fp.png')?.resolve(l.picture(2048, 2048));
    l.pending.get('assets/satyr_fp_n.png')?.resolve(normals);
    await settle();
    const tinted = sheets.frame('satyr~8a849a', 0, 16);
    const plain = sheets.frame('satyr', 0, 16);
    expect(tinted?.key).toBe(eyeLevelKey('satyr~8a849a'));
    expect(tinted?.source).not.toBe(plain?.source);
    expect(sheets.normals(tinted?.key ?? '')).toBe(normals);
    expect(l.asked).toHaveLength(2);
  });

  it('FF-4: a sheet larger than the device holds is never downloaded', () => {
    const l = loader();
    const sheets = new EyeLevelSheets(manifest, sizes, l.load);
    sheets.maxSize = 2048;
    expect(sheets.frame('cyclops', 0, 0)).toBeUndefined();
    expect(sheets.frame('satyr', 0, 0)).toBeUndefined();
    expect(l.asked).toEqual(['assets/satyr_fp.png', 'assets/satyr_fp_n.png']);
  });

  it('draws code-drawn stand-ins and sheets without an eye-level version as they are', () => {
    const l = loader();
    const sheets = new EyeLevelSheets(manifest, sizes, l.load);
    expect(sheets.frame('satyr~code', 0, 0)).toBeUndefined();
    expect(sheets.frame('flare_skeleton', 0, 0)).toBeUndefined();
    expect(sheets.view('flare_skeleton')).toBeUndefined();
    expect(sheets.view('satyr~8a849a')).toBe(VIEW);
    expect(l.asked).toEqual([]);
  });

  it('waits for the top-down sheet before asking, so its size is known', () => {
    const l = loader();
    const sheets = new EyeLevelSheets(manifest, () => undefined, l.load);
    expect(sheets.frame('satyr', 0, 0)).toBeUndefined();
    expect(l.asked).toEqual([]);
  });

  it('lets go of sheets not drawn for a minute, and asks again when one is needed', async () => {
    const l = loader();
    const sheets = new EyeLevelSheets(manifest, sizes, l.load);
    sheets.frame('satyr', 0, 0);
    l.pending.get('assets/satyr_fp.png')?.resolve(l.picture(2048, 2048));
    l.pending.get('assets/satyr_fp_n.png')?.resolve(l.picture(1024, 1024));
    await settle();
    const q = sheets.frame('satyr', 0, 1000);
    expect(sheets.release(1000 + RELEASE_AFTER - 1)).toEqual([]);
    const freed = sheets.release(1000 + RELEASE_AFTER);
    expect(freed).toContain(q?.source);
    expect(freed).toHaveLength(2);
    expect(sheets.frame('satyr', 0, 2000 + RELEASE_AFTER)).toBeUndefined();
    expect(l.asked.filter((u) => u === 'assets/satyr_fp.png')).toHaveLength(2);
  });
});
