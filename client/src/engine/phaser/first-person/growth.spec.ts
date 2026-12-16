import { describe, expect, it } from 'vitest';

import { MapGenConfig } from '../../data/types';
import { distanceToPolyline, generateArena } from '../../maps/generate-arena';
import { terrainField } from '../../maps/ground';
import { CONTENT } from '../../testing/content';
import { detailPixels } from './ground-detail';
import { GROWTH_CODE, MAP_STEP, growthMap } from './growth';
import { QUALITY } from './quality';

const olympus = CONTENT.realms.find((r) => r.id === 'mount_olympus')?.map as MapGenConfig;
const arena = generateArena(olympus, 847291);
const grown = growthMap(arena, olympus);
/** What the growth map holds at a world point: its kind code (0 bare) and density. */
const at = (x: number, y: number) => {
  const a =
    grown.pixels[(Math.floor(y / MAP_STEP) * grown.cols + Math.floor(x / MAP_STEP)) * 4 + 3];
  return { kind: Math.floor(a / 50), density: (a % 50) / 49 };
};

describe('the ground up close (spec: first-person-view / the ground up close)', () => {
  it('FW-7 grows grass on Olympus grass, with its own colour', () => {
    const field = terrainField(arena, olympus, MAP_STEP);
    const grass = olympus.terrain.types.findIndex((t) => t.id === 'grass');
    let grassy = 0;
    let growing = 0;
    for (let i = 0; i < field.types.length; i++) {
      if (field.types[i] !== grass) continue;
      grassy++;
      if (Math.floor(grown.pixels[i * 4 + 3] / 50) === GROWTH_CODE.grass) growing++;
    }
    // Most grass grows grass; the rest is under obstacles, props and roads.
    expect(grassy).toBeGreaterThan(1000);
    expect(growing / grassy).toBeGreaterThan(0.6);
  });

  it('FW-8 is the same for the same arena, so a spot carries the same growth on every visit', () => {
    const again = growthMap(arena, olympus).pixels;
    // A plain loop: toEqual over a megabyte is far too slow.
    expect(again.length).toBe(grown.pixels.length);
    expect(again.every((v, i) => v === grown.pixels[i])).toBe(true);
  });

  it('FW-9 leaves marble paving, plazas, roads and what blocks bare', () => {
    for (const p of arena.plazas) expect(at(p.x, p.y).kind).toBe(0);
    for (const o of arena.obstacles.slice(0, 40)) expect(at(o.x, o.y).kind).toBe(0);
    const road = arena.roads[0];
    expect(at(road.points[2], road.points[3]).kind).toBe(0);
    // Every texel that grows lies off the roads.
    for (let r = 0; r < grown.rows; r += 7)
      for (let c = 0; c < grown.cols; c += 7) {
        const x = (c + 0.5) * MAP_STEP;
        const y = (r + 0.5) * MAP_STEP;
        if (at(x, y).kind)
          for (const road of arena.roads)
            expect(distanceToPolyline(x, y, road.points)).toBeGreaterThan(road.width / 2);
      }
  });

  it('FW-19 every walkable terrain names a footing sound; Olympus grass names grass', () => {
    for (const realm of CONTENT.realms)
      for (const t of realm.map.terrain.types)
        if (t.id !== realm.map.terrain.border)
          expect(t.footing?.sound, `${realm.id} ${t.id}`).toBeDefined();
    expect(olympus.terrain.types.find((t) => t.id === 'grass')?.growth?.kind).toBe('grass');
  });

  it('FW-20 a terrain that names no growth stays bare', () => {
    const bare: MapGenConfig = {
      ...olympus,
      terrain: {
        ...olympus.terrain,
        types: olympus.terrain.types.map((t) => ({ ...t, growth: undefined })),
      },
    };
    expect(growthMap(arena, bare).pixels.every((v, i) => i % 4 !== 3 || v === 0)).toBe(true);
  });

  it('FW-11 reaches less far and grows sparser at Low', () => {
    expect(QUALITY.low.growth.reach).toBeLessThan(QUALITY.high.growth.reach);
    expect(QUALITY.low.growth.density).toBeLessThan(QUALITY.high.growth.density);
    // The nearest ground in view, looking level from the eye, is about 86 units out: the reach must pass it.
    expect(QUALITY.low.growth.reach).toBeGreaterThan(2 * 86);
  });

  it('gives the ground a fine grain that tiles without a seam, the same every load', () => {
    const size = 64;
    const a = detailPixels(size);
    expect(detailPixels(size)).toEqual(a);
    let seam = 0;
    let inner = 0;
    for (let y = 0; y < size; y++) {
      seam += Math.abs(a[(y * size + size - 1) * 4] - a[y * size * 4]);
      inner += Math.abs(a[(y * size + 31) * 4] - a[(y * size + 32) * 4]);
    }
    expect(seam).toBeLessThan(inner * 3 + size * 8);
  });
});
