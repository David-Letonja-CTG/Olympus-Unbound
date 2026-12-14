import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Horizon, HorizonOptions } from './horizon';

const olympus: HorizonOptions = {
  seed: 'mount_olympus',
  ambient: 0x5a6282,
  fog: 0x8a93ad,
  glow: 0xff9a4a,
  background: 0x16141c,
  sky: true,
  clouds: 0.35,
  lightning: { every: [14, 26], color: 0xdde6ff },
};

type Mesh = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
const meshes = (h: Horizon) => h.group.children as Mesh[];
const heights = (m: Mesh) => Array.from(m.geometry.getAttribute('position').array as Float32Array);
const uniform = (h: Horizon, name: string) => meshes(h)[0].material.uniforms[name].value as unknown;

describe('Horizon', () => {
  it('stands the same skyline for the same realm, another for another (FP-31)', () => {
    const a = new Horizon(olympus);
    const b = new Horizon(olympus);
    const c = new Horizon({ ...olympus, seed: 'aegean_shore' });
    expect(heights(meshes(a)[1])).toEqual(heights(meshes(b)[1]));
    expect(heights(meshes(a)[1])).not.toEqual(heights(meshes(c)[1]));
  });

  it('shows stars and a moon over open realms, cavern walls under the earth (FP-29, FP-30)', () => {
    const open = new Horizon(olympus);
    const under = new Horizon({ ...olympus, seed: 'the_underworld', sky: false });
    expect(uniform(open, 'uStars')).toBe(1);
    expect(uniform(under, 'uStars')).toBe(0);
    // Sky dome and three layers each.
    expect(meshes(open)).toHaveLength(4);
    // Cavern walls rise higher than mountains.
    const top = (h: Horizon) =>
      Math.max(
        ...meshes(h)
          .slice(1)
          .flatMap((m) => heights(m).filter((_, i) => i % 3 === 1)),
      );
    expect(top(under)).toBeGreaterThan(top(open));
  });

  it('fades the far land into a haze darker than the glowing horizon above it', () => {
    const h = new Horizon(olympus);
    const glow = uniform(h, 'uHorizon') as THREE.Vector3;
    const haze = h.haze;
    expect(haze.r + haze.g + haze.b).toBeLessThan(glow.x + glow.y + glow.z);
  });

  it('flashes with lightning only as game time passes', () => {
    const h = new Horizon(olympus);
    const eye = new THREE.Vector3(10, 52, 20);
    // Paused: no time passes, no lightning, however long.
    for (let i = 0; i < 100; i++) expect(h.update(eye, i * 1000, 0)).toBe(0);
    expect(h.group.position.x).toBe(10);
    let flashed = false;
    for (let i = 0; i < 60 * 30; i++) flashed ||= h.update(eye, i * 16, 1 / 60) > 0;
    expect(flashed).toBe(true);
    // Without lightning in the realm, never.
    const calm = new Horizon({ ...olympus, lightning: undefined });
    let any = false;
    for (let i = 0; i < 60 * 30; i++) any ||= calm.update(eye, i * 16, 1 / 60) > 0;
    expect(any).toBe(false);
  });
});
