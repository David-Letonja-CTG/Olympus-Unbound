import { describe, expect, it } from 'vitest';
import { RADIUS, SKY_RADIUS } from './horizon';
import { QUALITY, cameraFar } from './quality';
import { ROOF_TOP } from './skyline';

describe('first-person quality (spec: first-person-view / quality and performance)', () => {
  it('FP-27: Low draws less far, at a lower resolution, with fewer lights; High more', () => {
    const { low, medium, high } = QUALITY;
    for (const key of ['far', 'fogStart', 'ratio', 'lights'] as const) {
      expect(low[key]).toBeLessThan(medium[key]);
      expect(medium[key]).toBeLessThan(high[key]);
    }
    // Low draws below the device's own resolution, even on a plain desktop screen.
    expect(low.ratio).toBeLessThan(1);
  });

  it('FP-41, FP-46: Low keeps hard edges and the top-down sheets; Medium and High smooth outlines and use eye-level sheets', () => {
    expect(QUALITY.low.samples).toBe(0);
    expect(QUALITY.low.eyeLevel).toBe(false);
    for (const q of [QUALITY.medium, QUALITY.high]) {
      expect(q.samples).toBeGreaterThan(0);
      expect(q.eyeLevel).toBe(true);
    }
  });

  it('keeps the whole horizon, a cavern roof included, inside the camera at every quality', () => {
    const reach = Math.max(SKY_RADIUS, RADIUS * Math.hypot(1, ROOF_TOP));
    for (const q of Object.values(QUALITY)) {
      expect(reach).toBeLessThan(cameraFar(q));
    }
  });
});
