import { HANDS_FRAMES } from '../../data/assets';

/**
 * How first person's hands move (spec: first-person-view / hands move with the god): drawing only, worked out from
 * what the frame already says of the god, so the rules never wait on it. Offsets are in screen heights; `roll` in
 * radians. Pure, so the feel can be tuned and tested without a renderer.
 */
export interface HandsMotion {
  /** Walk cycle (radians) and how much of the walk shows (0 standing, 1 walking). */
  phase: number;
  walk: number;
  /** The view's turn speed, smoothed (radians a second). */
  turn: number;
  /** 0–1: the dash's dip, the hit's jolt (decaying) and the drop while fallen. */
  dash: number;
  hit: number;
  /** Which side the hit pushes the hands to (-1 left, 1 right). */
  hitSide: number;
  drop: number;
  /** The god's hurt flash last frame, to see a new hit. */
  hurtFlash: number;
  /** The offsets to draw this frame. */
  x: number;
  y: number;
  roll: number;
}

export interface HandsInput {
  /** Seconds since the last frame (0 while the run is not played). */
  readonly dt: number;
  readonly moving: boolean;
  readonly dashing: boolean;
  readonly alive: boolean;
  /** The god's hurt flash (seconds left) and the hit's push across the view (-1 left … 1 right). */
  readonly hurtFlash: number;
  readonly hurtSide: number;
  /** How far the view turned since the last frame (radians, positive to the right). */
  readonly turned: number;
  /** Screen shake on: off holds the hands still (only the strike and the fall remain, FH-7). */
  readonly shake: boolean;
}

/** Steps a second while walking, and the bob's size (screen heights). */
export const WALK = { steps: 1.9, sway: 0.012, bob: 0.018, ease: 0.15 } as const;
/** The turn's lag: at most this far across (screen heights) and this much roll per radian a second. */
export const TURN = { most: 0.03, shift: 0.012, roll: 0.02, ease: 0.12 } as const;
/** The dash's dip and the hit's jolt (screen heights), and how fast they come and go (seconds). */
export const DASH = { dip: 0.06, roll: 0.05, ease: 0.08 } as const;
export const HIT = { push: 0.03, drop: 0.02, length: 0.12 } as const;
/** Fallen: the hands sink out of view over this long (seconds). */
export const FALL = 0.4;

export function handsMotion(): HandsMotion {
  return {
    phase: 0,
    walk: 0,
    turn: 0,
    dash: 0,
    hit: 0,
    hitSide: 0,
    drop: 0,
    hurtFlash: 0,
    x: 0,
    y: 0,
    roll: 0,
  };
}

/** Eases `from` toward `to` with time constant `tau` over `dt`. */
const ease = (from: number, to: number, tau: number, dt: number) =>
  from + (to - from) * Math.min(1, dt / Math.max(tau, 1e-6));

/** Advances the motion by one frame and writes the offsets to draw. */
export function moveHands(m: HandsMotion, input: HandsInput): void {
  const { dt } = input;
  // The fall works with shake off too: a fallen god has no hands to show.
  m.drop = Math.min(1, Math.max(0, m.drop + (input.alive ? -dt : dt) / FALL));
  if (input.hurtFlash > m.hurtFlash) {
    m.hit = 1;
    m.hitSide = input.hurtSide;
  }
  m.hurtFlash = input.hurtFlash;
  if (!input.shake) {
    m.walk = m.turn = m.dash = m.hit = 0;
    m.x = 0;
    m.y = -m.drop;
    m.roll = 0;
    return;
  }
  m.walk = ease(m.walk, input.moving && input.alive ? 1 : 0, WALK.ease, dt);
  m.phase = (m.phase + dt * Math.PI * WALK.steps * (m.walk > 0.01 ? 1 : 0)) % (Math.PI * 2);
  const rate = dt > 0 ? input.turned / dt : 0;
  m.turn = ease(m.turn, rate, TURN.ease, dt);
  m.dash = ease(m.dash, input.dashing ? 1 : 0, DASH.ease, dt);
  m.hit = Math.max(0, m.hit - dt / HIT.length);
  const lag = Math.max(-TURN.most, Math.min(TURN.most, -m.turn * TURN.shift));
  // A figure eight: across once a step pair, up and down once a step.
  m.x = Math.sin(m.phase) * WALK.sway * m.walk + lag + m.hit * HIT.push * m.hitSide;
  m.y =
    -Math.abs(Math.cos(m.phase)) * WALK.bob * m.walk -
    m.dash * DASH.dip -
    m.hit * HIT.drop -
    m.drop;
  m.roll = -m.turn * TURN.roll + m.dash * DASH.roll;
}

/**
 * When the strike plays (spec: first-person-view / the strike in first person): it starts when the held weapon's
 * attacks or the ability's casts change, plays once, and a strike that comes before half of one has played is kept
 * and starts at that halfway point (FH-9).
 */
export interface StrikeClock {
  /** The counters last seen; undefined until the first frame. */
  strikes?: number;
  casts?: number;
  /** Seconds into the strike playing, or -1 at rest. */
  at: number;
  /** A strike waiting for the halfway point. */
  queued: boolean;
  /** Seconds the ready pose has looped. */
  idle: number;
}

/** The strike's length (seconds) and its halfway point. */
export const STRIKE_SECONDS = (HANDS_FRAMES.strike[1] - HANDS_FRAMES.strike[0]) / HANDS_FRAMES.fps;

export function strikeClock(): StrikeClock {
  return { at: -1, queued: false, idle: 0 };
}

/** Advances the clock and returns the sheet frame to show. */
export function strikeFrame(c: StrikeClock, strikes: number, casts: number, dt: number): number {
  // Orbs always at work never count as strikes (the simulation's `strikes`), so they strike on the ability only.
  const struck = c.strikes !== undefined && (strikes !== c.strikes || casts !== c.casts);
  c.strikes = strikes;
  c.casts = casts;
  if (c.at >= 0) c.at += dt;
  if (struck) {
    if (c.at < 0 || c.at >= STRIKE_SECONDS / 2) c.at = 0;
    else c.queued = true;
  }
  if (c.queued && c.at >= STRIKE_SECONDS / 2) {
    c.queued = false;
    c.at = 0;
  }
  if (c.at >= STRIKE_SECONDS) c.at = -1;
  if (c.at >= 0) {
    const [first, end] = HANDS_FRAMES.strike;
    return Math.min(end - 1, first + Math.floor(c.at * HANDS_FRAMES.fps));
  }
  c.idle += dt;
  const [first, end] = HANDS_FRAMES.ready;
  return first + (Math.floor(c.idle * HANDS_FRAMES.readyFps) % (end - first));
}
