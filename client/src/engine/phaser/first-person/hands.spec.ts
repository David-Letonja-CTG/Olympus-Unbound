import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../testing/content';
import { HandsSheet } from '../../data/assets';
import { HANDS_RELEASE_AFTER, HandsSheets, frameRect, handsLook } from './hands';
import { DEFAULT_STATS } from '../../core/stats';
import { createWeapon } from '../../progression/loadout';
import { WeaponInstance } from '../../sim/types';

const SHEET: HandsSheet = {
  url: 'assets/olympus/zeus_hands_thrust.png',
  normals: 'assets/olympus/zeus_hands_thrust_n.png',
  frameWidth: 768,
  frameHeight: 432,
};

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Sheets with a loader that answers from `answers` (a url missing fails) and counts what it was asked. */
function sheets(answers: Record<string, boolean>) {
  const asked: string[] = [];
  const disposed: string[] = [];
  const loader = new HandsSheets(
    (url) => {
      asked.push(url);
      return answers[url]
        ? Promise.resolve({ url } as unknown as TexImageSource)
        : Promise.reject(new Error(url));
    },
    (source) => {
      const t = new THREE.Texture();
      t.name = (source as unknown as { url: string }).url;
      t.addEventListener('dispose', () => disposed.push(t.name));
      return t;
    },
  );
  return { loader, asked, disposed };
}

describe('hands sheets (spec: first-person-view / hands load with first person)', () => {
  it('finds each frame of a 4 by 4 sheet', () => {
    expect(frameRect(0, 4, 4)).toEqual([0, 0, 0.25, 0.25]);
    expect(frameRect(6, 4, 4)).toEqual([0.5, 0.25, 0.25, 0.25]);
    expect(frameRect(15, 4, 4)).toEqual([0.75, 0.75, 0.25, 0.25]);
  });

  it('draws nothing until a sheet is in, then its colours and normals; asks once (FH-11)', async () => {
    const { loader, asked } = sheets({ [SHEET.url]: true, [SHEET.normals]: true });
    expect(loader.get(SHEET, 0)).toBeUndefined();
    expect(loader.get(SHEET, 0)).toBeUndefined();
    await flush();
    const ready = loader.get(SHEET, 10);
    expect(ready?.colour.name).toBe(SHEET.url);
    expect(ready?.normals?.name).toBe(SHEET.normals);
    expect(asked).toEqual([SHEET.url, SHEET.normals]);
  });

  it('draws a sheet without its normals flat, and never a sheet that failed, without asking again', async () => {
    const flat = sheets({ [SHEET.url]: true });
    flat.loader.get(SHEET, 0);
    await flush();
    expect(flat.loader.get(SHEET, 0)?.normals).toBeUndefined();

    const broken = sheets({});
    broken.loader.get(SHEET, 0);
    await flush();
    expect(broken.loader.get(SHEET, 0)).toBeUndefined();
    expect(broken.asked).toHaveLength(2);
  });

  it('lets go of a sheet no longer drawn, and loads it again when asked', async () => {
    const { loader, asked, disposed } = sheets({ [SHEET.url]: true, [SHEET.normals]: true });
    loader.get(SHEET, 0);
    await flush();
    loader.get(SHEET, 1000);
    loader.release(1000 + HANDS_RELEASE_AFTER - 1);
    expect(disposed).toEqual([]);
    loader.release(1000 + HANDS_RELEASE_AFTER);
    expect(disposed).toEqual([SHEET.url, SHEET.normals]);
    expect(loader.get(SHEET, 0)).toBeUndefined();
    expect(asked).toHaveLength(4);
  });
});

describe('hands in the content (spec: asset-pipeline / hands sheets)', () => {
  const files = new Map(CONTENT.assets.files.map((f) => [f.id, f]));

  it("gives each weapon's hands the weapon's own strike, and the god's arms the same group (FH-14)", () => {
    let weapons = 0;
    for (const weapon of CONTENT.weapons)
      for (const body of ['hero', 'heroine']) {
        const hands = files.get(`weapon_${body}_${weapon.id}`)?.hands;
        if (!hands) continue;
        weapons++;
        expect(Object.keys(hands)).toEqual([weapon.strike]);
      }
    expect(weapons).toBeGreaterThan(0);
    const zeus = CONTENT.gods.find((g) => g.id === 'zeus');
    const arms = zeus?.figure && files.get(zeus.figure.sprite)?.hands;
    expect(arms?.thrust?.url).toBe('assets/olympus/zeus_hands_thrust.png');
  });

  it('keeps hands sheets out of what a run loads for top-down (FH-15)', () => {
    for (const f of CONTENT.assets.files)
      expect([f.url, f.data, f.normals, f.firstPerson?.url].join(' ')).not.toContain('_hands');
  });
});

describe("the god's hands (spec: first-person-view / the god's hands in first person)", () => {
  const files = new Map(CONTENT.assets.files.map((f) => [f.id, f]));
  const god = (id: string) => CONTENT.gods.find((g) => g.id === id)!;
  const weapon = (id: string, level = 1): WeaponInstance => ({
    ...createWeapon(
      CONTENT.weapons.find((w) => w.id === id)!,
      DEFAULT_STATS,
    ),
    level,
  });
  const look = (godId: string, weapons: WeaponInstance[], skin?: string) =>
    handsLook(CONTENT.assets, files, {
      god: god(godId),
      skin,
      loadout: { weapons, armour: undefined, relics: [] },
    });

  it("shows the god's arms in the held weapon's strike, with that weapon in the hand (FH-1)", () => {
    const zeus = look('zeus', [weapon('thunder_spear')]);
    expect(zeus?.group).toBe('thrust');
    expect(zeus?.arms?.url).toBe('assets/olympus/zeus_hands_thrust.png');
    expect(zeus?.weapon?.url).toBe('assets/olympus/weapon_hero_thunder_spear_hands.png');
    const athena = look('athena', [weapon('divine_bow')]);
    expect(athena?.group).toBe('draw');
    expect(athena?.weapon?.url).toBe('assets/olympus/weapon_heroine_divine_bow_hands.png');
  });

  it('changes to a stronger weapon when it takes over, and keeps the first on a tie (FH-2)', () => {
    expect(look('zeus', [weapon('thunder_spear'), weapon('war_hammer')])?.group).toBe('thrust');
    expect(look('zeus', [weapon('thunder_spear'), weapon('war_hammer', 2)])?.group).toBe('chop');
  });

  it("casts empty-handed with no weapon, in the god's own skin, and an evolved weapon glows (FH-3)", () => {
    const bare = look('hades', []);
    expect(bare?.group).toBe('cast');
    expect(bare?.weapon).toBeUndefined();
    expect(bare?.arms?.url).toBe('assets/olympus/hades_hands_cast.png');
    expect(bare?.armsTint).toBe(0xffffff);
    const skin = CONTENT.skins.find((s) => s.god === 'zeus')!;
    expect(look('zeus', [weapon('thunder_spear')], skin.id)?.armsTint).toBe(skin.recolor);
    const evolution = CONTENT.evolutions[0];
    const evolved = { ...weapon('thunder_spear'), evolution };
    expect(look('zeus', [evolved])?.weaponGlow).toBe(evolution.visual.color);
    expect(look('zeus', [weapon('thunder_spear')])?.weaponGlow).toBe(0);
  });
});
