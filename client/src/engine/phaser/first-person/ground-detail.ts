import * as THREE from 'three';

/** Texels per side of the ground's detail texture; it tiles. */
const SIZE = 128;

/**
 * A small grey grain that tiles, generated once (spec: first-person-view / the ground up close): value noise over
 * a few octaves, wrapped at the edge so no seam shows. Multiplied into the ground near the eye at Medium and High.
 */
export function detailPixels(size = SIZE): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  const lattice = (x: number, y: number, period: number) => {
    const xi = ((x % period) + period) % period;
    const yi = ((y % period) + period) % period;
    // An integer hash: the same every load.
    let h = Math.imul(xi * 374761393 + yi * 668265263 + period * 2246822519, 3266489917);
    h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  };
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const noise = (x: number, y: number, period: number) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = smooth(x - x0);
    const fy = smooth(y - y0);
    const a =
      lattice(x0, y0, period) + (lattice(x0 + 1, y0, period) - lattice(x0, y0, period)) * fx;
    const b =
      lattice(x0, y0 + 1, period) +
      (lattice(x0 + 1, y0 + 1, period) - lattice(x0, y0 + 1, period)) * fx;
    return a + (b - a) * fy;
  };
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let v = 0;
      let weight = 0;
      for (let octave = 0, period = 8, w = 1; octave < 4; octave++, period *= 2, w *= 0.55) {
        v += noise((x / size) * period, (y / size) * period, period) * w;
        weight += w;
      }
      const g = Math.round((v / weight) * 255);
      const o = (y * size + x) * 4;
      out[o] = out[o + 1] = out[o + 2] = g;
      out[o + 3] = 255;
    }
  return out;
}

export function detailTexture(): THREE.DataTexture {
  const texture = new THREE.DataTexture(detailPixels(), SIZE, SIZE, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
