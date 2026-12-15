import { describe, expect, it } from 'vitest';
import { CastShadow, MOON_ANGLE, castShadow } from './shadows';

const out = (): CastShadow => ({ angle: 0, length: 0, alpha: 0 });
const brazier = { x: 100, y: 100, radius: 240, intensity: 0.9 };

describe('cast shadows (spec: visual-atmosphere / cast shadows)', () => {
  it('LL-7: a monster just right of a lit brazier casts its shadow to the right', () => {
    const s = castShadow(160, 100, 14, [brazier], out());
    expect(s.angle).toBeCloseTo(0);
  });

  it('a monster above the brazier casts upward, away from it', () => {
    const s = castShadow(100, 20, 14, [brazier], out());
    expect(s.angle).toBeCloseTo(-Math.PI / 2);
  });

  it('LL-8: outside every light, the shadow falls toward the lower right', () => {
    const s = castShadow(1000, 1000, 14, [brazier], out());
    expect(s.angle).toBe(MOON_ANGLE);
    expect(Math.cos(s.angle)).toBeGreaterThan(0);
    expect(Math.sin(s.angle)).toBeGreaterThan(0);
  });

  it('a figure’s own light casts nothing: an elite takes the next light or the moon', () => {
    const glow = { x: 500, y: 500, radius: 150, intensity: 0.55 };
    expect(castShadow(500, 500, 20, [glow], out()).angle).toBe(MOON_ANGLE);
  });

  it('the strongest reach wins: a near fire over a far bright one', () => {
    const far = { x: 400, y: 100, radius: 360, intensity: 1 };
    const near = { x: 100, y: 160, radius: 240, intensity: 0.9 };
    const s = castShadow(100, 100, 14, [far, near], out());
    expect(s.angle).toBeCloseTo(-Math.PI / 2);
  });

  it('a passing missile’s small light casts nothing', () => {
    const spear = { x: 140, y: 100, radius: 95, intensity: 0.7 };
    expect(castShadow(160, 100, 14, [brazier, spear], out()).angle).toBeCloseTo(0);
    expect(castShadow(1000, 1000, 14, [{ ...spear, x: 980, y: 1000 }], out()).angle).toBe(
      MOON_ANGLE,
    );
  });

  it('a shadow grows longer away from the light', () => {
    const close = castShadow(140, 100, 14, [brazier], out()).length;
    const away = castShadow(300, 100, 14, [brazier], out()).length;
    expect(away).toBeGreaterThan(close);
  });
});
