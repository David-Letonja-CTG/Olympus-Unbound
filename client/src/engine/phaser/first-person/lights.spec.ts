import { describe, expect, it } from 'vitest';
import { viewUniforms } from './billboards';
import { PointLights } from './lights';

describe('PointLights', () => {
  const eye = { x: 0, y: 0 };
  // Looking east.
  const end = (lights: PointLights) => {
    const u = viewUniforms();
    lights.end(u, eye, 1, 0, 1000);
    return u;
  };

  it('keeps the budget, strongest priority first, then the nearest', () => {
    const lights = new PointLights();
    lights.budget = 2;
    lights.begin();
    lights.add(500, 0, 100, 0xff0000, 1, 0);
    lights.add(100, 0, 100, 0x00ff00, 1, 0);
    lights.add(900, 0, 100, 0x0000ff, 1, 9);
    const u = end(lights);
    expect(u.uLightCount.value).toBe(2);
    expect(u.uLights.value[0].x).toBe(900);
    expect(u.uLights.value[1].x).toBe(100);
    expect(u.uLightColors.value[1].y).toBe(1);
  });

  it('leaves out lights beyond the draw distance and wholly behind the eye', () => {
    const lights = new PointLights();
    lights.budget = 16;
    lights.begin();
    lights.add(1500, 0, 100, 0xffffff, 1);
    lights.add(-400, 0, 100, 0xffffff, 1);
    // Behind, but near enough to light the ground in view.
    lights.add(-50, 0, 120, 0xffffff, 1);
    const u = end(lights);
    expect(u.uLightCount.value).toBe(1);
    expect(u.uLights.value[0].x).toBe(-50);
  });

  it('starts every frame empty', () => {
    const lights = new PointLights();
    lights.begin();
    lights.add(10, 0, 100, 0xffffff, 1);
    end(lights);
    lights.begin();
    expect(end(lights).uLightCount.value).toBe(0);
  });
});
