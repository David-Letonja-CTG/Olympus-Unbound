import * as THREE from 'three';

/**
 * How a missile flying along the ground looks from the eye (spec: first-person-view / combat feedback, FP-47): which
 * way it points on screen and how much of its length shows. Missile art points right, as in top-down, where it is
 * turned to its heading; here it is turned in its own upright plane to where it heads on screen, and shortened as it
 * flies toward or away from the eye, so an arrow shot ahead reads as flying ahead, not as one lying sideways.
 */
export interface MissilePose {
  /** Radians, counterclockwise from the screen's right. */
  angle: number;
  /** Share of the art's length that shows: 1 across the view, down to `MIN_LENGTH` head-on. */
  length: number;
}

/** A missile flying straight at or away from the eye still shows a little of its length. */
export const MIN_LENGTH = 0.35;
/** How far along its heading the second point is taken (world px): short enough to stay in front of the eye. */
const STEP = 6;

const a = new THREE.Vector3();
const b = new THREE.Vector3();
const toward = new THREE.Vector3();

/**
 * The pose of a missile at (x, y) on the ground, `lift` above it, heading (vx, vy), seen by `camera` (its matrices up
 * to date), in a view `width` × `height` pixels. Written into `out`; allocates nothing.
 */
export function missilePose(
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
  x: number,
  y: number,
  lift: number,
  vx: number,
  vy: number,
  out: MissilePose,
): MissilePose {
  const speed = Math.hypot(vx, vy);
  if (speed < 1e-6) {
    out.angle = 0;
    out.length = 1;
    return out;
  }
  const dx = vx / speed;
  const dy = vy / speed;
  // The world's ground y is the 3D view's z (the first-person view's convention).
  a.set(x, lift, y);
  toward.copy(a).sub(camera.position).normalize();
  // Foreshortening: the part of the heading across the line of sight.
  const along = dx * toward.x + dy * toward.z;
  out.length = Math.max(MIN_LENGTH, Math.sqrt(Math.max(0, 1 - along * along)));
  b.set(x + dx * STEP, lift, y + dy * STEP);
  a.project(camera);
  b.project(camera);
  const sx = (b.x - a.x) * width;
  const sy = (b.y - a.y) * height;
  // Behind the eye or straight along the line of sight: keep the art level.
  out.angle = a.z < 1 && b.z < 1 && Math.abs(sx) + Math.abs(sy) > 1e-6 ? Math.atan2(sy, sx) : 0;
  return out;
}
