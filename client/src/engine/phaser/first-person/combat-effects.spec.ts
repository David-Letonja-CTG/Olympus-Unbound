import { describe, expect, it } from 'vitest';
import { SimEvent } from '../../sim/types';
import { WorldFrame } from '../../sim/world-frame';
import { CombatEffects, EffectsTarget } from './combat-effects';
import { Decals } from './decals';

/** Records what the effects draw. */
function target() {
  const calls: { shape: string; color: number; alpha: number; args: number[] }[] = [];
  let color = 0;
  let alpha = 0;
  const record =
    (shape: string) =>
    (...args: number[]) =>
      calls.push({ shape, color, alpha, args });
  const fx = {
    fill(c: number, a: number) {
      color = c;
      alpha = a;
      return fx;
    },
    ring: record('ring'),
    band: record('band'),
    circle: record('circle'),
    line: record('line'),
    beam: record('beam'),
  };
  const lights: { radius: number; color: number }[] = [];
  const sparks: number[] = [];
  const puffs: number[] = [];
  const to: EffectsTarget = {
    fx: fx as unknown as Decals,
    lights: { add: (_x, _y, radius, c) => lights.push({ radius, color: c }) },
    eye: { x: 0, y: 52, z: 0 },
    spark: (_x, _y, _h, _s, c) => sparks.push(c),
    puff: (_x, _y, _h, _s, c) => puffs.push(c),
  };
  return { to, calls, lights, sparks, puffs };
}

const world = { players: [] } as unknown as WorldFrame;
const attack = (behavior: string, extra: object = {}): SimEvent =>
  ({
    type: 'attack',
    behavior,
    weaponId: 'w',
    element: 'lightning',
    color: 0x4488ff,
    x: 100,
    y: 200,
    radius: 120,
    angle: 0,
    arc: Math.PI,
    ...extra,
  }) as SimEvent;

describe('CombatEffects', () => {
  it('spreads a nova as a ring of its colour on the ground, lit (FP-23)', () => {
    const effects = new CombatEffects();
    effects.handle(attack('nova'), world, [1]);
    effects.update(0.1);
    const t = target();
    effects.draw(t.to);
    const ring = t.calls.find((c) => c.shape === 'ring');
    expect(ring?.color).toBe(0x4488ff);
    expect(ring?.args[0]).toBe(100);
    expect(ring?.args[1]).toBe(200);
    expect(t.lights.some((l) => l.color === 0x4488ff)).toBe(true);
    // And it is gone once its time is up.
    effects.update(1);
    const after = target();
    effects.draw(after.to);
    expect(after.calls.filter((c) => c.shape === 'ring')).toHaveLength(0);
  });

  it('draws chain lightning and strikes as bolts through the air', () => {
    const effects = new CombatEffects();
    effects.handle(attack('chain', { points: [0, 0, 100, 0, 200, 50] }), world, [1]);
    effects.handle(attack('strike'), world, [1]);
    const t = target();
    effects.draw(t.to);
    const beams = t.calls.filter((c) => c.shape === 'beam');
    expect(beams.length).toBeGreaterThan(10);
    // The strike falls from the sky to the ground.
    expect(beams.some((b) => b.args[2] > 300)).toBe(true);
    expect(beams.some((b) => b.args[5] === 0)).toBe(true);
  });

  it('floats damage numbers over the hit only when they are on (FP-24)', () => {
    const hit = {
      type: 'hit',
      x: 50,
      y: 60,
      amount: 12.4,
      crit: false,
      element: 'physical',
      enemyId: 3,
    } as SimEvent;
    const effects = new CombatEffects();
    effects.handle(hit, world, [1]);
    expect(effects.labels).toHaveLength(1);
    expect(effects.labels[0].text).toBe('12');
    const rise = effects.labels[0].h;
    effects.update(0.2);
    expect(effects.labels[0].h).toBeGreaterThan(rise);
    effects.update(1);
    expect(effects.labels).toHaveLength(0);

    const quiet = new CombatEffects();
    quiet.damageNumbers = false;
    quiet.handle(hit, world, [1]);
    expect(quiet.labels).toHaveLength(0);
  });

  it("flashes the edge red for this screen's own god only (FP-25)", () => {
    const effects = new CombatEffects();
    const hurt = (playerId: number) =>
      ({ type: 'playerHurt', playerId, amount: 5, x: 0, y: 0 }) as SimEvent;
    effects.handle(hurt(2), world, [1]);
    expect(effects.hurt).toBe(0);
    effects.handle(hurt(1), world, [1]);
    expect(effects.hurt).toBeGreaterThan(0);
    effects.update(1);
    expect(effects.hurt).toBe(0);
  });

  it('bursts sparks and dust on a kill, fewer at lower quality', () => {
    const kill = { type: 'kill', x: 0, y: 0, color: 0x88aa44, elite: true } as SimEvent;
    const full = new CombatEffects();
    full.handle(kill, world, [1]);
    const a = target();
    full.draw(a.to);
    expect(a.puffs.length).toBe(18);
    expect(a.sparks.length).toBe(30);

    const low = new CombatEffects();
    low.particleScale = 0.5;
    low.handle(kill, world, [1]);
    const b = target();
    low.draw(b.to);
    expect(b.puffs.length).toBe(9);
  });

  it('holds still while the run is paused (no time passes)', () => {
    const effects = new CombatEffects();
    effects.handle(attack('nova'), world, [1]);
    for (let i = 0; i < 100; i++) effects.update(0);
    const t = target();
    effects.draw(t.to);
    expect(t.calls.some((c) => c.shape === 'ring')).toBe(true);
  });
});
