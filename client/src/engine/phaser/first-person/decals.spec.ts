import { describe, expect, it } from 'vitest';
import { Decals } from './decals';

/** The triangles' points on the ground (x, y) after `draw`. */
function drawn(draw: (d: Decals) => void): number[][] {
  const d = new Decals(1);
  d.begin();
  draw(d);
  d.end();
  const geometry = d.mesh.geometry;
  const p = geometry.getAttribute('position');
  return Array.from({ length: geometry.drawRange.count }, (_, i) => [p.getX(i), p.getZ(i)]);
}

describe('Decals', () => {
  it('draws a circle round its centre at its radius, cheaply when small', () => {
    const small = drawn((d) => d.circle(100, 50, 20));
    expect(small).toHaveLength(12 * 3);
    for (const [x, y] of small) {
      const r = Math.hypot(x - 100, y - 50);
      expect(r === 0 || Math.abs(r - 20) < 1e-3).toBe(true);
    }
    expect(drawn((d) => d.circle(0, 0, 300))).toHaveLength(48 * 3);
    expect(drawn((d) => d.circle(0, 0, 0))).toHaveLength(0);
  });
});
