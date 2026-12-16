import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MIN_LENGTH, MissilePose, missilePose } from './missiles';

/** The eye 52 px up at the origin, looking east (+x); the view's right is south (+z, the world's +y). */
function camera(): THREE.PerspectiveCamera {
  const c = new THREE.PerspectiveCamera(62, 16 / 9, 4, 4000);
  c.position.set(0, 52, 0);
  c.lookAt(1, 52, 0);
  c.updateProjectionMatrix();
  c.updateMatrixWorld();
  return c;
}

const pose = (vx: number, vy: number, x = 200, y = 0): MissilePose =>
  missilePose(camera(), 1280, 720, x, y, 20, vx, vy, { angle: 0, length: 1 });

describe('missiles in first person (spec: first-person-view / combat feedback, FP-47)', () => {
  it('a missile crossing the view to the right points right, at full length', () => {
    const p = pose(0, 1);
    expect(p.angle).toBeCloseTo(0, 1);
    expect(p.length).toBeCloseTo(1, 1);
  });

  it('one crossing to the left points left', () => {
    expect(Math.abs(pose(0, -1).angle)).toBeCloseTo(Math.PI, 1);
  });

  it('one shot straight ahead points up the screen, toward the horizon, and shows only part of its length', () => {
    const p = pose(1, 0);
    expect(p.angle).toBeCloseTo(Math.PI / 2, 1);
    expect(p.length).toBe(MIN_LENGTH);
  });

  it('one flying at the eye points down the screen', () => {
    expect(pose(-1, 0).angle).toBeCloseTo(-Math.PI / 2, 1);
  });

  it('one flying ahead and to the right points between the two, at part of its length', () => {
    const p = pose(1, 0.6, 300, 0);
    expect(p.angle).toBeGreaterThan(0.02);
    expect(p.angle).toBeLessThan(Math.PI / 2 - 0.1);
    expect(p.length).toBeGreaterThan(MIN_LENGTH);
    expect(p.length).toBeLessThan(1);
  });

  it('a missile standing still is drawn level and whole', () => {
    expect(pose(0, 0)).toEqual({ angle: 0, length: 1 });
  });
});
