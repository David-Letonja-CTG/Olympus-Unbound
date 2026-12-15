import { describe, expect, it } from 'vitest';
import { heightNormals, mirrorNormals, pillowNormals } from './normals';

/** A white disc of radius 12 in a 40 × 40 picture. */
function disc(): Uint8ClampedArray {
  const size = 40;
  const pixels = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if ((x - 20) ** 2 + (y - 20) ** 2 <= 144)
        pixels.fill(255, (y * size + x) * 4, (y * size + x) * 4 + 4);
  return pixels;
}

const at = (n: Uint8ClampedArray, x: number, y: number) => {
  const o = (y * 40 + x) * 4;
  return [n[o], n[o + 1], n[o + 2]];
};

describe('pillow normals (spec: visual-atmosphere / figures shaped by light)', () => {
  const normals = pillowNormals(disc(), 40, 40);

  it('the middle faces the viewer', () => {
    const [r, g, b] = at(normals, 20, 20);
    expect(Math.abs(r - 128)).toBeLessThan(6);
    expect(Math.abs(g - 128)).toBeLessThan(6);
    expect(b).toBeGreaterThan(250);
  });

  it('the left edge leans left and the top edge leans up (y up, as the rendered sheets)', () => {
    expect(at(normals, 9, 20)[0]).toBeLessThan(100);
    expect(at(normals, 31, 20)[0]).toBeGreaterThan(156);
    expect(at(normals, 20, 9)[1]).toBeGreaterThan(156);
    expect(at(normals, 20, 31)[1]).toBeLessThan(100);
  });

  it('empty pixels are flat', () => {
    expect(at(normals, 1, 1)).toEqual([128, 128, 255]);
  });

  it('a mirrored figure leans the other way', () => {
    const mirrored = mirrorNormals(normals);
    expect(at(mirrored, 9, 20)[0]).toBe(255 - at(normals, 9, 20)[0]);
    expect(at(mirrored, 9, 20)[1]).toBe(at(normals, 9, 20)[1]);
  });
});

describe('height normals (spec: visual-atmosphere / stone relief)', () => {
  // A 9 × 3 field: low on the left, a step up in the middle, high on the right.
  const width = 9;
  const heights = new Uint8Array(width * 3);
  for (let y = 0; y < 3; y++)
    for (let x = 0; x < width; x++) heights[y * width + x] = x < 4 ? 0 : 255;
  const normals = heightNormals(heights, width, 3, 0, 3, 2);
  const px = (x: number, y: number) =>
    Array.from(normals.slice((y * width + x) * 4, (y * width + x) * 4 + 4));

  it('flat ground faces the viewer', () => {
    expect(px(1, 1)).toEqual([128, 128, 255, 255]);
    expect(px(7, 1)).toEqual([128, 128, 255, 255]);
  });

  it('a step up to the right faces left, toward the low side', () => {
    const [r, g] = px(4, 1);
    expect(r).toBeLessThan(100);
    expect(g).toBe(128);
  });

  it('paints only the rows asked for', () => {
    expect(heightNormals(heights, width, 3, 1, 2, 2).length).toBe(width * 4);
    expect(heightNormals(heights, width, 3, 2, 9, 2).length).toBe(width * 4);
  });
});
