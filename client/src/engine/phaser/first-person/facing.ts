import { Facing } from '../../data/assets';

/**
 * Which way a figure is drawn in first person (spec: first-person-view / figures turn in first person): from the
 * angle between where it walks and where the eye is. Under 60° it comes at the eye (toward), past 125° it walks
 * away, between it crosses the view (side-on). Pure, so it can be tested without the 3D view.
 */
export const FACING_EDGES = { side: 60, away: 125 } as const;
/** Degrees a figure must turn past an edge before its facing changes (FW-15). */
export const HYSTERESIS = 12;
/** Milliseconds a facing is kept at least once chosen (FW-15). */
export const HOLD = 250;

/** The facing for an angle (degrees, 0 = straight at the eye), staying in `current` near its edges. */
export function facingFor(angle: number, current: Facing): Facing {
  const h = HYSTERESIS;
  const { side, away } = FACING_EDGES;
  switch (current) {
    case 'toward':
      return angle > away + h ? 'away' : angle > side + h ? 'side' : 'toward';
    case 'side':
      return angle < side - h ? 'toward' : angle > away + h ? 'away' : 'side';
    case 'away':
      return angle < side - h ? 'toward' : angle < away - h ? 'side' : 'away';
  }
}

/** What a figure's facing remembers between frames. */
export interface FacingMemory {
  facing: Facing;
  /** When it last changed (ms). */
  since: number;
}

/**
 * The facing to draw this frame. `motion` is where the figure walks (any length; zero standing), `toEye` from it to
 * the eye. Standing, attacking, casting or dying draw it toward the eye at once (FW-14); otherwise a change waits
 * for `HOLD` after the last one.
 */
export function turnFacing(
  memory: FacingMemory,
  motionX: number,
  motionY: number,
  toEyeX: number,
  toEyeY: number,
  time: number,
  toward: boolean,
): Facing {
  const m = Math.hypot(motionX, motionY);
  const e = Math.hypot(toEyeX, toEyeY);
  let next: Facing = 'toward';
  if (!toward && m > 1e-6 && e > 1e-6) {
    const cos = (motionX * toEyeX + motionY * toEyeY) / (m * e);
    const angle = (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
    next = facingFor(angle, memory.facing);
  }
  if (next !== memory.facing && (toward || time - memory.since >= HOLD)) {
    memory.facing = next;
    memory.since = time;
  }
  return memory.facing;
}

/**
 * The facing a figure made of parts (a god's body and the gear it wears) is drawn in: `facing` when every part has
 * its frame there, else toward when every part has one there, else none, and the figure stays top-down (spec:
 * first-person-view / figures in first person, gods' gear). `frame` is asked for every part in each facing tried,
 * since asking is what loads a sheet; `out` receives the chosen facing's frames.
 */
export function wholeFacing<T>(
  facing: Facing,
  parts: number,
  frame: (part: number, facing: Facing) => T | undefined,
  out: (T | undefined)[],
): Facing | undefined {
  for (const f of facing === 'toward' ? TOWARD : [facing, 'toward' as const]) {
    let all = true;
    for (let i = 0; i < parts; i++) {
      out[i] = frame(i, f);
      if (!out[i]) all = false;
    }
    if (all) return f;
  }
  out.length = 0;
  return undefined;
}
const TOWARD: readonly Facing[] = ['toward'];
