/**
 * The first-person view's direction and how controls turn into world movement (spec: first-person-view / controls).
 * Pure and free of Three.js, so the input reader can use it without loading the 3D view (D24).
 *
 * Angles are in world space: yaw 0 looks east (+x), yaw π/2 looks south (+y, down the top-down map).
 */

/** Where the first-person view looks: presentation state, like the top-down camera (never read by the rules). */
export interface LookState {
  yaw: number;
  /** Up (positive) or down, within ±`MAX_PITCH`. */
  pitch: number;
}

/** A new run looks north, the top-down view's "up". */
export const START_YAW = -Math.PI / 2;
/** Radians per second at full turn from the arrow keys or a gamepad's right stick. */
export const TURN_SPEED = 2.6;
/** Radians per CSS pixel of mouse movement at Look speed 1. */
export const MOUSE_TURN = 0.0024;
/**
 * Radians per CSS pixel of a touch look drag at Look speed 1: a drag across the right half of a phone (about 400 px)
 * turns the view about half round (spec: first-person-view / FP-62).
 */
export const TOUCH_TURN = 0.0075;
/** The view tilts at most this far up or down (the realm is flat). */
export const MAX_PITCH = 0.35;

export function newLook(): LookState {
  return { yaw: START_YAW, pitch: 0 };
}

/**
 * Turns an intent in the view's space (`x` right, `y` down = back, as a stick reads) into world movement: W (y −1)
 * moves along the view's direction, D (x +1) steps to the view's right.
 */
export function toWorldMove(x: number, y: number, yaw: number): { x: number; y: number } {
  const forward = -y;
  const fx = Math.cos(yaw);
  const fy = Math.sin(yaw);
  // The right of a view looking east (+x) is south (+y).
  return { x: forward * fx - x * fy, y: forward * fy + x * fx };
}

/** Turns the view by `dYaw` and tilts it by `dPitch`, keeping yaw within ±π and pitch within its limits. */
export function turn(look: LookState, dYaw: number, dPitch = 0): void {
  let yaw = look.yaw + dYaw;
  if (yaw > Math.PI) yaw -= Math.PI * 2 * Math.ceil((yaw - Math.PI) / (Math.PI * 2));
  if (yaw < -Math.PI) yaw += Math.PI * 2 * Math.ceil((-Math.PI - yaw) / (Math.PI * 2));
  look.yaw = yaw;
  look.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, look.pitch + dPitch));
}

/** Turns and tilts the view by a touch look drag of `dx, dy` CSS pixels at Look speed `speed` (FP-62). */
export function touchTurn(look: LookState, dx: number, dy: number, speed: number): void {
  if (dx === 0 && dy === 0) return;
  turn(look, dx * TOUCH_TURN * speed, -dy * TOUCH_TURN * speed);
}

/** The signed angle from the view's direction to a world bearing, in −π..π (negative: to the left). */
export function relativeAngle(yaw: number, bearing: number): number {
  let a = bearing - yaw;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * A figure this close to the eye (world px) is drawn at NEAR_FIGURE_ALPHA, and fully solid from NEAR_FIGURE_FAR out,
 * so a monster pressed against the god never covers the screen (spec: first-person-view / readability, FP-72).
 */
const NEAR_FIGURE = 28;
const NEAR_FIGURE_FAR = 64;
const NEAR_FIGURE_ALPHA = 0.3;
/** The share of a figure drawn at `distance` from the eye (1: solid). */
export function nearFigure(distance: number): number {
  const k = (distance - NEAR_FIGURE) / (NEAR_FIGURE_FAR - NEAR_FIGURE);
  return NEAR_FIGURE_ALPHA + (1 - NEAR_FIGURE_ALPHA) * Math.min(1, Math.max(0, k));
}
