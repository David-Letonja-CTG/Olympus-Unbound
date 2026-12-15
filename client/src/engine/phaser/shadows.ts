/**
 * Which way a figure's shadow falls in the top-down view (spec: visual-atmosphere / cast shadows): away from the
 * strongest light near it, or away from the moon (toward the lower right; the art is lit from the upper left) when no
 * light reaches it. A figure's own light (a god's, an elite's glow) casts nothing under it.
 */
export interface ShadowCaster {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  /** 0–1. */
  readonly intensity: number;
}

export interface CastShadow {
  /** Radians: the direction the shadow points, 0 = east, π/2 = south. */
  angle: number;
  /** The shadow's length as a share of the figure's height. */
  length: number;
  /** 0–1. */
  alpha: number;
}

/** The moon's shadows: toward the lower right, matching the painted ground's shading under ruins and trees. */
export const MOON_ANGLE = Math.atan2(0.81, 0.58);
const MOON_LENGTH = 0.5;
const MOON_ALPHA = 0.26;
/** A light must reach a figure at least this strongly (intensity × falloff) to cast its shadow. */
const MIN_REACH = 0.12;
/**
 * Only large lights cast shadows: a god's, braziers, elites, the boss, strikes. Passing missiles and burning
 * monsters would swing every shadow around them from frame to frame.
 */
export const MIN_CASTER_RADIUS = 140;
/** Lights within this many of the figure's radii are its own. */
const OWN_LIGHT = 1.5;

/** Writes into `out` (no allocation per figure) and returns it. */
export function castShadow(
  x: number,
  y: number,
  radius: number,
  casters: readonly ShadowCaster[],
  out: CastShadow,
): CastShadow {
  let best: ShadowCaster | undefined;
  let bestReach = MIN_REACH;
  let bestD = 0;
  const own = radius * OWN_LIGHT;
  for (const l of casters) {
    if (l.radius < MIN_CASTER_RADIUS) continue;
    const dx = x - l.x;
    const dy = y - l.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < own * own || d2 >= l.radius * l.radius) continue;
    const d = Math.sqrt(d2);
    const reach = Math.min(1, l.intensity) * (1 - d / l.radius);
    if (reach > bestReach) {
      best = l;
      bestReach = reach;
      bestD = d;
    }
  }
  if (!best) {
    out.angle = MOON_ANGLE;
    out.length = MOON_LENGTH;
    out.alpha = MOON_ALPHA;
    return out;
  }
  out.angle = Math.atan2(y - best.y, x - best.x);
  // Farther from the light, the longer the shadow, as from a low flame.
  out.length = 0.4 + 0.45 * (bestD / best.radius);
  out.alpha = 0.24 + 0.18 * Math.min(1, bestReach * 2);
  return out;
}
