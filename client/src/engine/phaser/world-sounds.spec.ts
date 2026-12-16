import { describe, expect, it } from 'vitest';

import { MapGenConfig } from '../data/types';
import { generateArena } from '../maps/generate-arena';
import { CONTENT } from '../testing/content';
import { GROWL_CUES, STEP_CUES, STRIDE, StrideClock, stepCues } from './world-sounds';

const olympus = CONTENT.realms.find((r) => r.id === 'mount_olympus')?.map as MapGenConfig;

describe('footsteps and voices (spec: world-sound)', () => {
  it('WS-6 steps sound soft on grass and hard on marble', () => {
    const arena = generateArena(olympus, 847291);
    const cues = stepCues(arena, olympus);
    expect(cues[arena.terrainTypes.indexOf('grass')]).toBe('stepSoft');
    expect(cues[arena.terrainTypes.indexOf('marble')]).toBe('stepHard');
  });

  it('FW-20 a terrain naming no footing sound steps soft', () => {
    const arena = generateArena(olympus, 847291);
    const bare: MapGenConfig = {
      ...olympus,
      terrain: {
        ...olympus.terrain,
        types: olympus.terrain.types.map((t) => ({ ...t, footing: undefined })),
      },
    };
    expect(new Set(stepCues(arena, bare))).toEqual(new Set(['stepSoft']));
  });

  it('WS-6, WS-7 steps once a stride while walking, and never standing still', () => {
    const clock = new StrideClock();
    let steps = 0;
    // Two seconds' walk at 200 units a second: about 1.9 steps a second.
    for (let i = 0; i < 120; i++) if (clock.advance(200 / 60, true)) steps++;
    expect(steps).toBeGreaterThanOrEqual(3);
    expect(steps).toBeLessThanOrEqual(4);
    expect(STRIDE).toBeCloseTo(200 / 1.9, -1);
    let still = 0;
    for (let i = 0; i < 120; i++) if (clock.advance(0, false)) still++;
    expect(still).toBe(0);
  });

  it('has a step for every footing sound and a growl for every voice, and each monster voice is known', () => {
    expect(Object.keys(STEP_CUES)).toHaveLength(6);
    expect(Object.keys(GROWL_CUES)).toHaveLength(5);
    for (const e of CONTENT.enemies) if (e.voice) expect(GROWL_CUES[e.voice], e.id).toBeDefined();
  });
});
