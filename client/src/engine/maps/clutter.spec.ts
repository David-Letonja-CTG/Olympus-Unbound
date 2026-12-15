import { describe, expect, it } from 'vitest';
import { CONTENT } from '../testing/content';
import { MapGenConfig } from '../data/types';
import { generateArena } from './generate-arena';
import { scatterClutter } from './clutter';

const map = (id: string) => CONTENT.realms.find((r) => r.id === id)?.map as MapGenConfig;

describe('ground clutter (spec: visual-atmosphere / ground clutter)', () => {
  it('LL-15: the Underworld’s ash carries scattered bones and cinders', () => {
    const underworld = map('the_underworld');
    const arena = generateArena(underworld, 31337);
    const items = scatterClutter(arena, underworld);
    const ash = arena.terrainTypes.indexOf('ash');
    const onAsh = items.filter((i) => {
      const tx = Math.floor(i.x / arena.tileSize);
      const ty = Math.floor(i.y / arena.tileSize);
      return arena.terrain[ty * arena.widthTiles + tx] === ash;
    });
    expect(onAsh.length).toBeGreaterThan(20);
    expect(new Set(onAsh.map((i) => i.kind))).toEqual(new Set(['bones', 'cinders']));
  });

  it('is sparse: a few items per screen, not a carpet', () => {
    const olympus = map('mount_olympus');
    const arena = generateArena(olympus, 847291);
    const items = scatterClutter(arena, olympus);
    const screens = (arena.width * arena.height) / (1440 * 840);
    expect(items.length / screens).toBeGreaterThan(20);
    expect(items.length / screens).toBeLessThan(500);
  });

  it('LL-16: the same arena gets the same clutter', () => {
    const labyrinth = map('labyrinth_of_crete');
    const a = scatterClutter(generateArena(labyrinth, 5), labyrinth);
    const b = scatterClutter(generateArena(labyrinth, 5), labyrinth);
    expect(a.length).toBeGreaterThan(0);
    expect(a).toEqual(b);
  });

  it('LL-17: ground that names no clutter gets none', () => {
    const olympus = map('mount_olympus');
    const bare: MapGenConfig = {
      ...olympus,
      terrain: {
        ...olympus.terrain,
        types: olympus.terrain.types.map(({ clutter: _c, clutterDensity: _d, ...t }) => t),
      },
    };
    expect(scatterClutter(generateArena(bare, 9), bare)).toEqual([]);
  });

  it('a terrain’s clutter lies only on that terrain', () => {
    const aegean = map('aegean_shore');
    const arena = generateArena(aegean, 77);
    const withClutter = new Set(
      aegean.terrain.types
        .filter((t) => t.clutter?.length)
        .map((t) => arena.terrainTypes.indexOf(t.id)),
    );
    for (const i of scatterClutter(arena, aegean)) {
      const tx = Math.floor(i.x / arena.tileSize);
      const ty = Math.floor(i.y / arena.tileSize);
      expect(withClutter.has(arena.terrain[ty * arena.widthTiles + tx])).toBe(true);
      expect(i.kind).toBe('shells');
    }
  });
});
