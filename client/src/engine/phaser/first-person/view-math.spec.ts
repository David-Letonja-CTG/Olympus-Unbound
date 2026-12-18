import { describe, expect, it } from 'vitest';
import { markerPosition, THREAT_RANGE, threatMarkers } from './threat-markers';
import {
  MAX_PITCH,
  nearFigure,
  TOUCH_TURN,
  touchTurn,
  newLook,
  relativeAngle,
  START_YAW,
  toWorldMove,
  turn,
} from './view-math';

const close = (a: { x: number; y: number }, b: { x: number; y: number }) => {
  expect(a.x).toBeCloseTo(b.x, 5);
  expect(a.y).toBeCloseTo(b.y, 5);
};

describe('first-person movement (spec: first-person-view / first-person controls)', () => {
  it('FP-10: W moves along the view', () => {
    close(toWorldMove(0, -1, 0), { x: 1, y: 0 }); // looking east
    close(toWorldMove(0, -1, START_YAW), { x: 0, y: -1 }); // looking north
    close(toWorldMove(0, 1, 0), { x: -1, y: 0 }); // S: back
  });

  it("FP-11: D steps to the view's right", () => {
    close(toWorldMove(1, 0, START_YAW), { x: 1, y: 0 }); // north → east
    close(toWorldMove(1, 0, 0), { x: 0, y: 1 }); // east → south
    close(toWorldMove(-1, 0, Math.PI / 2), { x: 1, y: 0 }); // looking south, A → east
  });

  it('keeps diagonal intent at its length', () => {
    const m = toWorldMove(1, -1, 0.7);
    expect(Math.hypot(m.x, m.y)).toBeCloseTo(Math.SQRT2, 5);
  });

  it('starts looking north, wraps yaw and holds pitch within its limits', () => {
    const look = newLook();
    expect(look.yaw).toBe(START_YAW);
    turn(look, Math.PI * 3, 5);
    expect(look.yaw).toBeGreaterThanOrEqual(-Math.PI);
    expect(look.yaw).toBeLessThanOrEqual(Math.PI);
    expect(Math.cos(look.yaw)).toBeCloseTo(Math.cos(START_YAW + Math.PI * 3), 5);
    expect(look.pitch).toBe(MAX_PITCH);
    turn(look, -Math.PI * 7, -9);
    expect(look.yaw).toBeGreaterThanOrEqual(-Math.PI);
    expect(look.pitch).toBe(-MAX_PITCH);
  });

  it('measures angles from the view, negative to the left', () => {
    expect(relativeAngle(0, -Math.PI / 2)).toBeCloseTo(-Math.PI / 2, 5);
    expect(relativeAngle(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(0.2, 5);
  });
});

describe('threat markers (spec: first-person-view / threat awareness)', () => {
  const god = { x: 1000, y: 1000 };
  const half = 0.6;

  it('FP-18: marks monsters close behind at the bottom of the screen', () => {
    const markers = threatMarkers(god, 0, half, [{ x: 900, y: 1000 }], [], undefined);
    expect(markers).toHaveLength(1);
    expect(markers[0].kind).toBe('monster');
    expect(Math.abs(markers[0].angle)).toBeGreaterThan(Math.PI * 0.9);
    const at = markerPosition(markers[0].angle, 1000, 600, 20);
    expect(at.y).toBeCloseTo(580, 0);
  });

  it('ignores monsters in view or out of range, and adds up a crowd', () => {
    expect(threatMarkers(god, 0, half, [{ x: 1200, y: 1000 }], [], undefined)).toEqual([]);
    expect(
      threatMarkers(god, 0, half, [{ x: 1000 - THREAT_RANGE - 10, y: 1000 }], [], undefined),
    ).toEqual([]);
    const one = threatMarkers(god, 0, half, [{ x: 930, y: 1400 }], [], undefined);
    const crowd = threatMarkers(
      god,
      0,
      half,
      [
        { x: 930, y: 1400 },
        { x: 932, y: 1405 },
        { x: 928, y: 1395 },
      ],
      [],
      undefined,
    );
    expect(crowd).toHaveLength(1);
    expect(crowd[0].strength).toBeGreaterThan(one[0].strength);
  });

  it('marks missiles closing in, not those flying away', () => {
    const coming = threatMarkers(
      god,
      0,
      half,
      [],
      [{ x: 1000, y: 800, vx: 0, vy: 300 }],
      undefined,
    );
    expect(coming.map((m) => m.kind)).toEqual(['missile']);
    const going = threatMarkers(
      god,
      0,
      half,
      [],
      [{ x: 1000, y: 800, vx: 0, vy: -300 }],
      undefined,
    );
    expect(going).toEqual([]);
  });

  it('FP-19: points to the boss on the left edge when it is to the left', () => {
    // Looking north, the boss to the west.
    const markers = threatMarkers(god, START_YAW, half, [], [], { x: 200, y: 1000 });
    expect(markers).toHaveLength(1);
    expect(markers[0].kind).toBe('boss');
    expect(markers[0].angle).toBeCloseTo(-Math.PI / 2, 5);
    const at = markerPosition(markers[0].angle, 1000, 600, 20);
    expect(at.x).toBeCloseTo(20, 0);
    expect(at.y).toBeCloseTo(300, 0);
  });
});

describe('figures at the eye (spec: first-person-view / FP-72)', () => {
  it('draws a monster pressed against the god see-through, and solid a little further out', () => {
    expect(nearFigure(0)).toBeCloseTo(0.3);
    expect(nearFigure(20)).toBeCloseTo(0.3);
    expect(nearFigure(46)).toBeGreaterThan(0.3);
    expect(nearFigure(46)).toBeLessThan(1);
    expect(nearFigure(64)).toBe(1);
    expect(nearFigure(500)).toBe(1);
  });
});

describe('touch look (spec: first-person-view / FP-62)', () => {
  it('turns right for a drag to the right, faster with a higher Look speed, and tilts with an upward drag', () => {
    const slow = { yaw: 0, pitch: 0 };
    const fast = { yaw: 0, pitch: 0 };
    touchTurn(slow, 40, 0, 1);
    touchTurn(fast, 40, 0, 2);
    expect(slow.yaw).toBeCloseTo(40 * TOUCH_TURN);
    expect(fast.yaw).toBeCloseTo(2 * slow.yaw);
    const tilt = { yaw: 0, pitch: 0 };
    touchTurn(tilt, 0, -20, 1);
    expect(tilt.pitch).toBeGreaterThan(0);
    expect(tilt.pitch).toBeLessThanOrEqual(MAX_PITCH);
  });

  it('turns about half round for a drag across the right half of a phone', () => {
    const look = { yaw: 0, pitch: 0 };
    touchTurn(look, 400, 0, 1);
    expect(look.yaw).toBeGreaterThan(Math.PI / 2);
    expect(look.yaw).toBeLessThan(Math.PI);
  });
});
