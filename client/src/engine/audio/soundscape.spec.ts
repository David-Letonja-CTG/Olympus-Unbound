import { describe, expect, it } from 'vitest';

import { CONTENT } from '../testing/content';
import { drift, duckAmount, murmurGain, pointPlace, Soundscape } from './soundscape';
import { SoundPlayer } from './sound-player';

describe('the sounds of the world (spec: world-sound)', () => {
  it('WS-1, WS-2 every realm, events included, names its soundscape', () => {
    for (const realm of CONTENT.realms)
      expect(realm.atmosphere.soundscape?.length, realm.id).toBeGreaterThan(0);
    const layers = (id: string) =>
      CONTENT.realms.find((r) => r.id === id)?.atmosphere.soundscape?.map((l) => l.layer);
    expect(layers('mount_olympus')).toContain('wind');
    expect(layers('aegean_shore')).toEqual(expect.arrayContaining(['waves', 'wind']));
    expect(layers('the_underworld')).toEqual(expect.arrayContaining(['drips', 'fire']));
    expect(layers('the_underworld')).not.toContain('waves');
  });

  it('WS-1 drifts slowly and stays within its range, never repeating within a minute', () => {
    let low = 1;
    let high = 0;
    for (let t = 0; t < 600; t += 0.1) {
      const v = drift(t, 3);
      low = Math.min(low, v);
      high = Math.max(high, v);
      // Slow: a tenth of a second moves it little.
      expect(Math.abs(drift(t + 0.1, 3) - v)).toBeLessThan(0.05);
    }
    expect(low).toBeGreaterThanOrEqual(0);
    expect(high).toBeLessThanOrEqual(1);
    // Not periodic within a minute: no lag under 60 s brings the curve back onto itself.
    for (let lag = 5; lag < 60; lag += 0.5) {
      let diff = 0;
      for (let t = 0; t < 120; t += 0.5) diff += Math.abs(drift(t + lag, 3) - drift(t, 3));
      expect(diff / 240, `lag ${lag}`).toBeGreaterThan(0.02);
    }
  });

  it('WS-3 a fire is heard louder near, from its side, and not at all from afar', () => {
    const listener = { x: 0, y: 0, halfWidth: 640, yaw: 0 };
    // Looking along +x, +y is to the right.
    const near = pointPlace(0, 60, listener, 320);
    const far = pointPlace(0, 250, listener, 320);
    expect(near.gain).toBeGreaterThan(far.gain);
    expect(near.pan).toBeGreaterThan(0);
    expect(pointPlace(0, -60, listener, 320).pan).toBeLessThan(0);
    expect(pointPlace(0, 400, listener, 320).gain).toBe(0);
  });

  it('WS-8, WS-9 the murmur grows with the crowd and is silent with none', () => {
    expect(murmurGain(0)).toBe(0);
    expect(murmurGain(30)).toBeGreaterThan(murmurGain(5));
    expect(murmurGain(200)).toBeLessThanOrEqual(1);
  });

  it('dips while the fight is loud or a boss is out, never to silence', () => {
    expect(duckAmount(0, false)).toBe(0);
    expect(duckAmount(10, false)).toBeGreaterThan(0);
    expect(duckAmount(10, true)).toBeGreaterThan(duckAmount(10, false));
    expect(duckAmount(500, true)).toBeLessThan(0.6);
  });

  it('stays silent and safe without audio', () => {
    const sound = new SoundPlayer(0.6);
    const scape = new Soundscape(sound, [{ layer: 'wind', gain: 1 }]);
    scape.update(1 / 60, {
      state: 'on',
      fires: [{ x: 10, y: 10 }],
      vents: [],
      horde: { count: 12, x: 50, y: 0 },
      boss: false,
    });
    scape.destroy();
  });
});
