import { relativeAngle } from './view-math';

/**
 * Markers at the screen's edges for what threatens the god out of view (spec: first-person-view / threat awareness):
 * monsters close by, missiles flying at the god, and the living boss. Pure, so it is unit-tested without a renderer.
 */

/** Monsters this close (world px) and out of view are marked. */
export const THREAT_RANGE = 520;
/** Missiles this close and closing in are marked. */
export const MISSILE_RANGE = 420;
/** Bearings are bucketed into this many sectors around the god. */
export const SECTORS = 32;

export interface ThreatInput {
  readonly x: number;
  readonly y: number;
}

export interface MissileInput extends ThreatInput {
  readonly vx: number;
  readonly vy: number;
}

export interface ThreatMarker {
  /** Angle from the view's direction, −π..π (negative: to the left). */
  readonly angle: number;
  /** 0–1: how strongly to draw it (nearness and numbers). */
  readonly strength: number;
  readonly kind: 'monster' | 'missile' | 'boss';
}

/**
 * The markers for this frame. Things within `halfFov` of the view's direction are in view and get none. Monsters in
 * the same sector add up; the nearest one sets the base strength.
 */
export function threatMarkers(
  god: ThreatInput,
  yaw: number,
  halfFov: number,
  monsters: readonly ThreatInput[],
  missiles: readonly MissileInput[],
  boss: ThreatInput | undefined,
): ThreatMarker[] {
  const sectors = new Float32Array(SECTORS);
  const width = (Math.PI * 2) / SECTORS;
  const sectorOf = (angle: number) => Math.min(SECTORS - 1, Math.floor((angle + Math.PI) / width));
  for (const m of monsters) {
    const dx = m.x - god.x;
    const dy = m.y - god.y;
    const d = Math.hypot(dx, dy);
    if (d > THREAT_RANGE || d < 1) continue;
    const angle = relativeAngle(yaw, Math.atan2(dy, dx));
    if (Math.abs(angle) <= halfFov) continue;
    // A monster at the god counts 1, one at the edge of the range a little; numbers add up.
    sectors[sectorOf(angle)] += 0.25 + 0.75 * (1 - d / THREAT_RANGE);
  }
  const markers: ThreatMarker[] = [];
  for (let i = 0; i < SECTORS; i++) {
    if (sectors[i] <= 0) continue;
    markers.push({
      angle: -Math.PI + (i + 0.5) * width,
      strength: Math.min(1, sectors[i]),
      kind: 'monster',
    });
  }
  for (const m of missiles) {
    const dx = m.x - god.x;
    const dy = m.y - god.y;
    const d = Math.hypot(dx, dy);
    // Only missiles closing in: their velocity points toward the god.
    if (d > MISSILE_RANGE || d < 1 || m.vx * dx + m.vy * dy >= 0) continue;
    const angle = relativeAngle(yaw, Math.atan2(dy, dx));
    if (Math.abs(angle) <= halfFov) continue;
    markers.push({ angle, strength: 0.6 + 0.4 * (1 - d / MISSILE_RANGE), kind: 'missile' });
  }
  if (boss) {
    const angle = relativeAngle(yaw, Math.atan2(boss.y - god.y, boss.x - god.x));
    if (Math.abs(angle) > halfFov) markers.push({ angle, strength: 1, kind: 'boss' });
  }
  return markers;
}

/**
 * Where a marker at `angle` sits on a screen `width` × `height`: on the ellipse touching the edges (inset by
 * `inset`), straight ahead at the top, behind at the bottom.
 */
export function markerPosition(
  angle: number,
  width: number,
  height: number,
  inset: number,
): { x: number; y: number } {
  const rx = width / 2 - inset;
  const ry = height / 2 - inset;
  // Push toward the rectangle's edge: the ellipse point, scaled until it meets the inset box.
  const ex = Math.sin(angle);
  const ey = -Math.cos(angle);
  const k = 1 / Math.max(Math.abs(ex), Math.abs(ey), 1e-6);
  const x = Math.max(-rx, Math.min(rx, ex * k * rx));
  const y = Math.max(-ry, Math.min(ry, ey * k * ry));
  return { x: width / 2 + x, y: height / 2 + y };
}
