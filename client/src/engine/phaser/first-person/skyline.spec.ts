import { describe, expect, it } from 'vitest';
import { ROOF_TOP, SEGMENTS, heightAt, skyline, turnDelta } from './skyline';

const top = (heights: Float32Array) => Math.max(...heights);

describe('skyline', () => {
  it('stands the same skyline for the same realm, another for another (FP-31)', () => {
    const a = skyline({ seed: 'mount_olympus', sky: true });
    const b = skyline({ seed: 'mount_olympus', sky: true });
    const c = skyline({ seed: 'aegean_shore', sky: true });
    expect(a.layers[1].heights).toEqual(b.layers[1].heights);
    expect(a.layers[1].heights).not.toEqual(c.layers[1].heights);
  });

  it('raises taller cavern walls under the earth than mountains under the sky (FP-30)', () => {
    const open = skyline({ seed: 'mount_olympus', sky: true });
    const under = skyline({ seed: 'the_underworld', sky: false });
    expect(top(under.layers[2].heights)).toBeGreaterThan(top(open.layers[2].heights));
  });

  it('towers a summit over the far range, a temple lit on its top (FP-32)', () => {
    const plain = skyline({ seed: 'mount_olympus', sky: true });
    const s = skyline({
      seed: 'mount_olympus',
      sky: true,
      skyline: { landmark: { kind: 'summit' } },
    });
    expect(s.landmark?.kind).toBe('summit');
    expect(heightAt(s.layers[0], s.landmark!.t)).toBeGreaterThan(
      top(plain.layers[0].heights) + 0.1,
    );
    expect(s.layers[0].pieces.some((p) => p.light === 1)).toBe(true);
    expect(s.glows.some((g) => g.kind === 'landmark' && g.layer === 0)).toBe(true);
  });

  it('opens a bay of sea under the moon (FP-32)', () => {
    const s = skyline({ seed: 'aegean_shore', sky: true, skyline: { landmark: { kind: 'sea' } } });
    expect(s.water?.kind).toBe('sea');
    // Every range falls below the horizon over the open water, and the moon hangs over it.
    for (const layer of s.layers) expect(heightAt(layer, s.water!.t)).toBeLessThanOrEqual(0);
    expect(s.moon.t).toBe(s.water!.t);
  });

  it('lets a volcano smoke, and a tree bear glowing fruit when the realm gives it a glow (FP-32)', () => {
    const volcano = skyline({
      seed: 'mount_othrys',
      sky: true,
      skyline: { landmark: { kind: 'volcano' } },
    });
    expect(volcano.plume).toBeDefined();
    const tree = skyline({
      seed: 'x',
      sky: true,
      skyline: { landmark: { kind: 'tree', glow: 0xffd040 } },
    });
    expect(tree.layers[1].pieces.length).toBeGreaterThan(30);
    expect(tree.glows.some((g) => g.kind === 'landmark')).toBe(true);
    const bare = skyline({ seed: 'x', sky: true, skyline: { landmark: { kind: 'tree' } } });
    expect(bare.glows.some((g) => g.kind === 'landmark')).toBe(false);
  });

  it('lowers the near hills before a palace or a tree, so it stands whole (FP-32)', () => {
    for (const kind of ['palace', 'tree'] as const) {
      const s = skyline({
        seed: 'labyrinth_of_crete',
        sky: false,
        skyline: { landmark: { kind } },
      });
      expect(heightAt(s.layers[2], s.landmark!.t)).toBeLessThan(0.01);
    }
  });

  it('hangs a cavern’s roof with stalactites only under the earth (FP-34)', () => {
    const s = skyline({ seed: 'the_underworld', sky: false, skyline: { cavern: true } });
    const roof = s.roof!;
    expect(roof).toBeDefined();
    expect(Math.max(...roof)).toBeLessThan(ROOF_TOP);
    // Long stalactites hang well below the vault, yet above the cavern walls' feet.
    expect(Math.min(...roof)).toBeLessThan(0.55);
    expect(Math.min(...roof)).toBeGreaterThan(0.2);
    expect(skyline({ seed: 'x', sky: true, skyline: { cavern: true } }).roof).toBeUndefined();
    expect(skyline({ seed: 'x', sky: false }).roof).toBeUndefined();
  });

  it('sets the realm’s wisps drifting over the hills, leaving the rest of the skyline as it was (FP-34)', () => {
    const plain = skyline({ seed: 'lernaean_marsh', sky: false });
    const s = skyline({ seed: 'lernaean_marsh', sky: false, skyline: { wisps: 10 } });
    expect(plain.wisps).toHaveLength(0);
    expect(s.wisps).toHaveLength(10);
    for (const w of s.wisps) expect(w.e).toBeGreaterThan(heightAt(s.layers[w.layer], w.t));
    expect(s.layers[0].heights).toEqual(plain.layers[0].heights);
  });

  it('lights the realm’s fires on the hills, clear of its landmark (FP-33)', () => {
    const s = skyline({
      seed: 'mount_olympus',
      sky: true,
      skyline: { landmark: { kind: 'summit' }, fires: 4 },
    });
    const fires = s.glows.filter((g) => g.kind === 'fire');
    expect(fires).toHaveLength(4);
    for (const f of fires) {
      expect(f.layer).toBeGreaterThan(0);
      expect(Math.abs(turnDelta(f.t, s.landmark!.t))).toBeGreaterThan(0.05);
      expect(f.e).toBeGreaterThanOrEqual(heightAt(s.layers[f.layer], f.t));
    }
  });

  it('lays snow on the heights only where the realm has snow', () => {
    const snowy = skyline({ seed: 'peaks_of_thrace', sky: true, skyline: { snow: true } });
    const bare = skyline({ seed: 'peaks_of_thrace', sky: true });
    expect(snowy.layers[0].snow.some((d) => d > 0)).toBe(true);
    expect(bare.layers.every((l) => l.snow.every((d) => d === 0))).toBe(true);
    // Under the earth there is no snow, whatever the data says.
    const under = skyline({ seed: 'x', sky: false, skyline: { snow: true } });
    expect(under.layers.every((l) => l.snow.every((d) => d === 0))).toBe(true);
  });

  it('lights slopes facing the moon, smoothly', () => {
    const s = skyline({ seed: 'mount_olympus', sky: true });
    const lit = s.layers[0].lit;
    expect(Math.max(...lit)).toBeGreaterThan(0.2);
    expect(Math.min(...lit)).toBeGreaterThanOrEqual(0);
    for (let i = 0; i < SEGMENTS; i++) {
      expect(Math.abs(lit[i] - lit[(i + 1) % SEGMENTS])).toBeLessThan(0.3);
    }
  });
});
