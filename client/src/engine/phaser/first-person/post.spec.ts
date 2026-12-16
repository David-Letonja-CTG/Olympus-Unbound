import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Billboards, QuadFrame, viewUniforms } from './billboards';
import { grade, LATE_LAYER } from './post';
import { QUALITY } from './quality';

/** Phaser's `ColorMatrix.saturate(-0.22)` then `contrast(0.12, true)`, as atmosphere.ts grades the top-down view. */
function phaserGrade(rgb: readonly number[]): number[] {
  const x = (-0.22 * 2) / 3 + 1;
  const y = (x - 1) * -0.5;
  const s = [x, y, y, 0, 0, y, x, y, 0, 0, y, y, x, 0, 0, 0, 0, 0, 1, 0];
  const v = 1.12;
  const o = -0.5 * (v - 1);
  const c = [v, 0, 0, 0, o, 0, v, 0, 0, o, 0, 0, v, 0, o, 0, 0, 0, 1, 0];
  // ColorMatrix.multiply(a, true): the current matrix (saturate) times the new one (contrast).
  const m: number[] = [];
  for (let row = 0; row < 4; row++)
    for (let col = 0; col < 5; col++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += s[row * 5 + k] * c[k * 5 + col];
      m.push(col === 4 ? sum + s[row * 5 + 4] : sum);
    }
  return [0, 1, 2].map((r) =>
    Math.min(
      1,
      Math.max(0, m[r * 5] * rgb[0] + m[r * 5 + 1] * rgb[1] + m[r * 5 + 2] * rgb[2] + m[r * 5 + 4]),
    ),
  );
}

const channels = (c: number): [number, number, number] => [
  ((c >> 16) & 0xff) / 255,
  ((c >> 8) & 0xff) / 255,
  (c & 0xff) / 255,
];

describe('first-person glow and grade (spec: first-person-view / light and colour)', () => {
  it('grades colours exactly as the top-down camera does', () => {
    for (const c of [0x000000, 0xffffff, 0x808080, 0xff2a1a, 0x3a6e2a, 0x9fdcff, 0xd8ccb0]) {
      const ours = grade(channels(c));
      const theirs = phaserGrade(channels(c));
      for (let i = 0; i < 3; i++) expect(ours[i]).toBeCloseTo(theirs[i], 5);
    }
  });

  it('FP-39: warnings keep their colour under the grade', () => {
    // The warning fills and edges of drawWarnings, and the enemy missiles' glow.
    for (const c of [0xff2a1a, 0xff4a2a, 0xff5a3a, 0xff3a1a, 0xffffff, 0xff5a2a]) {
      const before = channels(c);
      const after = grade(before);
      // The top-down view grades its warnings the same way: red stays bright and first, the order of hues holds.
      expect(after[0]).toBeGreaterThan(0.9);
      if (before[0] > before[1]) expect(after[0]).toBeGreaterThan(after[1]);
      if (before[1] >= before[2]) expect(after[1]).toBeGreaterThanOrEqual(after[2]);
      for (let i = 0; i < 3; i++) expect(Math.abs(after[i] - before[i])).toBeLessThan(0.1);
    }
  });

  it('FP-39: missiles drawn late go to the layer drawn after the glow, the rest stay in the world', () => {
    const scene = new THREE.Scene();
    const billboards = new Billboards(scene, viewUniforms(), 1);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 8;
    const frame: QuadFrame = {
      key: 'soft',
      source: canvas,
      sourceWidth: 8,
      sourceHeight: 8,
      x: 0,
      y: 0,
      width: 8,
      height: 8,
    };
    const at = { x: 0, y: 0, scale: 1, originX: 0.5, originY: 0.5 };
    billboards.begin();
    billboards.push(frame, at, 'glow');
    billboards.push(frame, at, 'glow', true);
    billboards.end();
    const late = new THREE.Layers();
    late.set(LATE_LAYER);
    const world = new THREE.Layers();
    const meshes = scene.children;
    expect(meshes).toHaveLength(2);
    expect(meshes.filter((m) => m.layers.test(late))).toHaveLength(1);
    expect(meshes.filter((m) => m.layers.test(world))).toHaveLength(1);
    billboards.dispose();
  });

  it('FP-38: nothing glows at Low; Medium and High glow', () => {
    expect(QUALITY.low.glow).toBe(false);
    expect(QUALITY.medium.glow).toBe(true);
    expect(QUALITY.high.glow).toBe(true);
  });
});
