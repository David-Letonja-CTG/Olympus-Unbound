import { describe, expect, it } from 'vitest';

import { FACING_EDGES, FacingMemory, HOLD, HYSTERESIS, facingFor, turnFacing } from './facing';

/** A fresh memory, toward, long settled. */
const memory = (): FacingMemory => ({ facing: 'toward', since: -10_000 });

describe('figures turn in first person (spec: first-person-view / figures turn in first person)', () => {
  // The eye at the origin; the monster 200 units ahead (+x), so the way to the eye is -x.
  const toEye = [-200, 0] as const;

  it('FW-12 a monster crossing the view is drawn side-on', () => {
    expect(turnFacing(memory(), 0, 3, ...toEye, 0, false)).toBe('side');
  });

  it('FW-13 a monster walking away is drawn from behind', () => {
    expect(turnFacing(memory(), 3, 0, ...toEye, 0, false)).toBe('away');
  });

  it('FW-14 a monster coming at the god, standing, winding up or dying is drawn toward it', () => {
    expect(turnFacing(memory(), -3, 0.5, ...toEye, 0, false)).toBe('toward');
    expect(turnFacing(memory(), 0, 0, ...toEye, 0, false)).toBe('toward');
    const m = memory();
    turnFacing(m, 3, 0, ...toEye, 0, false);
    // A wind-up turns it toward at once, without waiting for the hold.
    expect(turnFacing(m, 3, 0, ...toEye, 10, true)).toBe('toward');
  });

  it('FW-15 keeps its facing along an edge, and past one only after the hold', () => {
    const edge = FACING_EDGES.away;
    // Wobbling within the hysteresis round the side/away edge never changes the facing.
    for (const a of [edge - 6, edge + 6, edge - 10, edge + 10])
      expect(facingFor(a, 'side')).toBe('side');
    for (const a of [edge - 6, edge + 6, edge - 10, edge + 10])
      expect(facingFor(a, 'away')).toBe('away');
    expect(facingFor(edge + HYSTERESIS + 1, 'side')).toBe('away');
    expect(facingFor(edge - HYSTERESIS - 1, 'away')).toBe('side');
    // Turned clearly, it still waits HOLD after its last change.
    const m = memory();
    expect(turnFacing(m, 0, 3, ...toEye, 1000, false)).toBe('side');
    expect(turnFacing(m, 3, 0, ...toEye, 1000 + HOLD / 2, false)).toBe('side');
    expect(turnFacing(m, 3, 0, ...toEye, 1000 + HOLD, false)).toBe('away');
  });

  it('chooses by angle alone, whatever the distance or speed', () => {
    for (const scale of [0.01, 1, 500])
      expect(turnFacing(memory(), 0, scale, -scale * 40, 0, 0, false)).toBe('side');
  });
});
