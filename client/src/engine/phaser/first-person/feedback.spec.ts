import { SimEvent } from '../../sim/types';
import { WorldFrame } from '../../sim/world-frame';
import {
  aimedReach,
  aimLit,
  Feedback,
  HIT_SECONDS,
  KILL_SECONDS,
  MAX_WOUNDS,
  WOUND_SECONDS,
} from './feedback';
import { relativeAngle } from './view-math';

const ME = 1;
const OTHER = 2;

/** A world frame with this screen's god pushed along (hurtX, hurtY) by its last blow. */
function world(hurtX: number, hurtY: number): WorldFrame {
  return {
    players: [{ id: ME, hurtX, hurtY }],
  } as unknown as WorldFrame;
}

const hit = (by: number | undefined, crit = false): SimEvent => ({
  type: 'hit',
  x: 0,
  y: 0,
  amount: 5,
  crit,
  element: 'lightning',
  enemyId: 7,
  ...(by === undefined ? {} : { by }),
});

const kill = (by: number | undefined): SimEvent => ({
  type: 'kill',
  x: 0,
  y: 0,
  enemyId: 7,
  defId: 'satyr',
  elite: false,
  boss: false,
  color: 0,
  ...(by === undefined ? {} : { by }),
});

const hurt: SimEvent = { type: 'playerHurt', playerId: ME, amount: 3, x: 0, y: 0 };

describe('first-person hit markers (spec: first-person-view / combat feedback)', () => {
  it('FP-65: this god’s hit flashes the ticks, gold when critical', () => {
    const f = new Feedback();
    f.handle(hit(ME), world(0, 0), [ME]);
    expect(f.hit).toBe(HIT_SECONDS);
    expect(f.crit).toBe(false);
    f.handle(hit(ME, true), world(0, 0), [ME]);
    expect(f.crit).toBe(true);
    // A plain hit in the same moment keeps the gold; the ticks fading clear it.
    f.handle(hit(ME), world(0, 0), [ME]);
    expect(f.crit).toBe(true);
    f.update(HIT_SECONDS);
    expect(f.hit).toBe(0);
    expect(f.crit).toBe(false);
  });

  it('FP-66: this god’s kill shows the pulse', () => {
    const f = new Feedback();
    f.handle(kill(ME), world(0, 0), [ME]);
    expect(f.kill).toBe(KILL_SECONDS);
    f.update(KILL_SECONDS / 2);
    expect(f.kill).toBeCloseTo(KILL_SECONDS / 2);
  });

  it('FP-67: another player’s hits and kills show nothing', () => {
    const f = new Feedback();
    f.handle(hit(OTHER), world(0, 0), [ME]);
    f.handle(kill(OTHER), world(0, 0), [ME]);
    expect(f.hit).toBe(0);
    expect(f.kill).toBe(0);
  });

  it('FP-69: damage over time shows no marker', () => {
    const f = new Feedback();
    f.handle(hit(undefined), world(0, 0), [ME]);
    f.handle(kill(undefined), world(0, 0), [ME]);
    expect(f.hit).toBe(0);
    expect(f.kill).toBe(0);
  });

  it('holds while paused', () => {
    const f = new Feedback();
    f.handle(hit(ME), world(0, 0), [ME]);
    f.update(0);
    expect(f.hit).toBe(HIT_SECONDS);
  });
});

describe('first-person wound marks (spec: first-person-view / FP-25, FP-68)', () => {
  it('FP-25: a blow from the left marks the left of a view looking north', () => {
    const f = new Feedback();
    // The monster stands west of the god; the god was pushed east.
    f.handle(hurt, world(1, 0), [ME]);
    expect(f.wounds).toHaveLength(1);
    const north = -Math.PI / 2;
    // Negative angles are to the left of the view.
    expect(relativeAngle(north, f.wounds[0].angle)).toBeCloseTo(-Math.PI / 2);
  });

  it('FP-68: a blow from behind marks the bottom edge', () => {
    const f = new Feedback();
    // Looking north, the monster to the south pushed the god north.
    f.handle(hurt, world(0, -1), [ME]);
    expect(Math.abs(relativeAngle(-Math.PI / 2, f.wounds[0].angle))).toBeCloseTo(Math.PI);
  });

  it('a blow at the god’s own spot has no side', () => {
    const f = new Feedback();
    f.handle(hurt, world(0, 0), [ME]);
    expect(f.wounds).toHaveLength(0);
  });

  it('another god’s wound is not this screen’s', () => {
    const f = new Feedback();
    f.handle({ ...hurt, playerId: OTHER }, world(1, 0), [ME]);
    expect(f.wounds).toHaveLength(0);
  });

  it('keeps the newest few and fades each within a second', () => {
    const f = new Feedback();
    for (let i = 0; i < MAX_WOUNDS + 2; i++) {
      f.handle(hurt, world(Math.cos(i), Math.sin(i)), [ME]);
      f.update(0.01);
    }
    expect(f.wounds).toHaveLength(MAX_WOUNDS);
    expect(f.wounds[MAX_WOUNDS - 1].angle).toBeCloseTo(
      Math.atan2(-Math.sin(MAX_WOUNDS + 1), -Math.cos(MAX_WOUNDS + 1)),
    );
    f.update(WOUND_SECONDS);
    expect(f.wounds).toHaveLength(0);
  });
});

describe('the crosshair lights up (spec: first-person-view / FP-60)', () => {
  const god = { x: 0, y: 0 };
  const cone = Math.PI / 6;
  const monster = (x: number, y: number, dead = false) => ({ x, y, radius: 14, dead });

  it('for a living monster in reach inside the aim cone, and not outside it', () => {
    expect(aimLit(god, 0, cone, 400, [monster(300, 50)])).toBe(true);
    expect(aimLit(god, 0, cone, 400, [monster(0, 300)])).toBe(false);
    expect(aimLit(god, 0, cone, 400, [monster(600, 0)])).toBe(false);
    expect(aimLit(god, 0, cone, 400, [monster(300, 0, true)])).toBe(false);
    // Looking south (π/2), the monster to the south is ahead.
    expect(aimLit(god, Math.PI / 2, cone, 400, [monster(0, 300)])).toBe(true);
  });

  it('for a monster on the god, whatever the aim', () => {
    expect(aimLit(god, 0, cone, 400, [monster(-5, 0)])).toBe(true);
  });

  it('reaches as far as the aimed weapons: range for missiles, chains and strikes, size for sweeps', () => {
    const weapon = (behavior: 'projectile' | 'sweep' | 'nova', range: number, size: number) => ({
      def: { behavior },
      stats: { range, size } as never,
    });
    expect(aimedReach([weapon('projectile', 420, 10), weapon('sweep', 160, 135)])).toBe(420);
    expect(aimedReach([weapon('sweep', 160, 135)])).toBe(135);
    expect(aimedReach([weapon('nova', 0, 150)])).toBe(0);
  });
});
