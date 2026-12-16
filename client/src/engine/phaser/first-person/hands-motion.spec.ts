import { describe, expect, it } from 'vitest';
import { HANDS_FRAMES } from '../../data/assets';
import {
  DASH,
  FALL,
  HIT,
  HandsInput,
  STRIKE_SECONDS,
  TURN,
  WALK,
  handsMotion,
  moveHands,
  strikeClock,
  strikeFrame,
} from './hands-motion';

const DT = 1 / 60;
const STILL: HandsInput = {
  dt: DT,
  moving: false,
  dashing: false,
  alive: true,
  hurtFlash: 0,
  hurtSide: 0,
  turned: 0,
  shake: true,
};

/** Runs the motion for `seconds` and returns the offsets seen. */
function run(m = handsMotion(), seconds: number, input: Partial<HandsInput> = {}) {
  const seen = { x: [] as number[], y: [] as number[], roll: [] as number[] };
  for (let t = 0; t < seconds; t += DT) {
    moveHands(m, { ...STILL, ...input });
    seen.x.push(m.x);
    seen.y.push(m.y);
    seen.roll.push(m.roll);
  }
  return { m, ...seen };
}

describe('hands motion (spec: first-person-view / hands move with the god)', () => {
  it('holds still while the god stands', () => {
    const { m } = run(undefined, 1);
    expect([m.x, m.y, m.roll]).toEqual([0, -0, 0].map((v) => expect.closeTo(v, 6)));
  });

  it('bobs and sways while walking, within the bob, and settles when the god stops (FH-4)', () => {
    const walking = run(undefined, 3, { moving: true });
    const last = (a: number[]) => a.slice(-120);
    expect(Math.max(...last(walking.x))).toBeGreaterThan(WALK.sway * 0.8);
    expect(Math.min(...last(walking.x))).toBeLessThan(-WALK.sway * 0.8);
    expect(Math.min(...last(walking.y))).toBeLessThan(-WALK.bob * 0.8);
    expect(Math.min(...walking.y)).toBeGreaterThanOrEqual(-WALK.bob - 1e-9);
    const stopped = run(walking.m, 1);
    expect(Math.abs(stopped.m.x) + Math.abs(stopped.m.y)).toBeLessThan(1e-3);
  });

  it('lags behind a turn, never further than its most, and rolls with it (FH-5)', () => {
    const turning = run(undefined, 1, { turned: 0.1 }); // 6 radians a second to the right
    expect(turning.m.x).toBeCloseTo(-TURN.most, 6);
    expect(turning.m.roll).toBeLessThan(0);
    const left = run(undefined, 1, { turned: -0.01 });
    expect(left.m.x).toBeGreaterThan(0);
    expect(left.m.x).toBeLessThanOrEqual(TURN.most);
  });

  it('dips while dashing (FH-6)', () => {
    const { m } = run(undefined, 0.5, { dashing: true });
    expect(m.y).toBeCloseTo(-DASH.dip, 3);
  });

  it('jolts toward the hit, and the jolt is gone within its length (FH-6)', () => {
    const m = handsMotion();
    moveHands(m, { ...STILL, hurtFlash: 0.2, hurtSide: 1 });
    expect(m.x).toBeGreaterThan(HIT.push * 0.8);
    expect(m.y).toBeLessThan(0);
    run(m, HIT.length + DT, { hurtFlash: 0.1 });
    expect(m.x).toBeCloseTo(0, 6);
    // The same flash fading is not a new hit.
    expect(m.hit).toBe(0);
  });

  it('sinks out of view while fallen and comes back on revival (FH-6)', () => {
    const fallen = run(undefined, FALL + DT, { alive: false });
    expect(fallen.m.y).toBeLessThanOrEqual(-1);
    const revived = run(fallen.m, FALL + DT);
    expect(revived.m.y).toBeCloseTo(0, 6);
  });

  it('holds still with screen shake off, but still falls (FH-7)', () => {
    const { x, y, roll, m } = run(undefined, 2, {
      moving: true,
      dashing: true,
      turned: 0.05,
      hurtFlash: 0.3,
      hurtSide: -1,
      shake: false,
    });
    expect([...x, ...y, ...roll].every((v) => v === 0)).toBe(true);
    run(m, FALL + DT, { alive: false, shake: false });
    expect(m.y).toBe(-1);
  });

  it('moves nothing while the run is not played', () => {
    const { m } = run(undefined, 1, { moving: true });
    const before = [m.x, m.y, m.phase];
    run(m, 1, { moving: true, dt: 0 });
    expect([m.x, m.y, m.phase]).toEqual(before);
  });
});

describe('the strike in first person (spec: first-person-view / FH-8, FH-9)', () => {
  const [readyFrom, readyEnd] = HANDS_FRAMES.ready;
  const [strikeFrom, strikeEnd] = HANDS_FRAMES.strike;

  /** Frames shown for `seconds` with the counters held. */
  const frames = (c: ReturnType<typeof strikeClock>, s: number, k: number, seconds: number) =>
    Array.from({ length: Math.round(seconds / DT) }, () => strikeFrame(c, s, k, DT));

  it('loops the ready pose at rest, and the first frame seen never strikes', () => {
    const c = strikeClock();
    const seen = frames(c, 7, 3, 3);
    expect(seen.every((f) => f >= readyFrom && f < readyEnd)).toBe(true);
    expect(new Set(seen).size).toBe(readyEnd - readyFrom);
  });

  it('plays the strike once through its frames when the held weapon attacks, then rests', () => {
    const c = strikeClock();
    strikeFrame(c, 0, 0, DT);
    const first = strikeFrame(c, 1, 0, DT);
    expect(first).toBe(strikeFrom);
    const rest = frames(c, 1, 0, STRIKE_SECONDS + 2 * DT);
    expect(rest).toContain(strikeEnd - 1);
    expect([first, ...rest].filter((f) => f >= strikeFrom)).toEqual(
      [first, ...rest].filter((f) => f >= strikeFrom).sort((a, b) => a - b),
    );
    expect(rest.at(-1)).toBeLessThan(readyEnd);
  });

  it('strikes on the ability too, and counts across the wrap', () => {
    const c = strikeClock();
    strikeFrame(c, 255, 255, DT);
    expect(strikeFrame(c, 255, 0, DT)).toBe(strikeFrom);
    const d = strikeClock();
    strikeFrame(d, 255, 0, DT);
    expect(strikeFrame(d, 0, 0, DT)).toBe(strikeFrom);
  });

  it('keeps a strike that comes before half has played and starts it at the halfway point', () => {
    const c = strikeClock();
    strikeFrame(c, 0, 0, DT);
    strikeFrame(c, 1, 0, DT);
    frames(c, 1, 0, STRIKE_SECONDS / 4);
    expect(strikeFrame(c, 2, 0, DT)).toBeGreaterThan(strikeFrom); // not restarted
    const until = frames(c, 2, 0, STRIKE_SECONDS / 2);
    expect(until).toContain(strikeFrom); // restarted at half
    expect(until.at(-1)).toBeGreaterThanOrEqual(strikeFrom);
  });

  it('restarts a strike that comes past half', () => {
    const c = strikeClock();
    strikeFrame(c, 0, 0, DT);
    strikeFrame(c, 1, 0, DT);
    frames(c, 1, 0, STRIKE_SECONDS * 0.7);
    expect(strikeFrame(c, 2, 0, DT)).toBe(strikeFrom);
  });
});
