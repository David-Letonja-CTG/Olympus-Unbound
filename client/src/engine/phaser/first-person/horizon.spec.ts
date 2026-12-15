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
  skyline: { landmark: { kind: 'summit', glow: 0xffd890 }, fires: 4, snow: true },
};

type Mesh = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
const meshes = (h: Horizon) => h.group.children as Mesh[];
const sky = (h: Horizon) => meshes(h)[0].material.uniforms;
/** The pieces that have a uniform of this name, to tell them apart. */
const has = (h: Horizon, name: string) => meshes(h).filter((m) => name in m.material.uniforms);

describe('Horizon', () => {
  it('shows stars and a moon over open realms, none under the earth (FP-29, FP-30)', () => {
    const open = new Horizon(olympus);
    const under = new Horizon({ ...olympus, seed: 'the_underworld', sky: false });
    expect(sky(open)['uStars'].value).toBe(1);
    expect(sky(under)['uStars'].value).toBe(0);
    expect(sky(under)['uClouds'].value).toBe(0);
  });

  it('draws three ranges, their lights and fog, all before the world and in the opaque pass (D13)', () => {
    const h = new Horizon(olympus);
    expect(has(h, 'uBase')).toHaveLength(3);
    expect(has(h, 'uSeed')).toHaveLength(2);
    for (const m of meshes(h)) {
      expect(m.renderOrder).toBeLessThan(0);
      expect(m.material.transparent).toBe(false);
      expect(m.material.depthTest).toBe(false);
      // Seen from the middle of the circle, whichever way its triangles wind.
      expect(m.material.side).not.toBe(THREE.FrontSide);
    }
  });

  it('draws the realm’s sea or river (FP-32)', () => {
    const sea = new Horizon({ ...olympus, skyline: { landmark: { kind: 'sea' } } });
    expect(has(sea, 'uWater')).toHaveLength(1);
    const river = new Horizon({ ...olympus, sky: false, skyline: { landmark: { kind: 'river' } } });
    expect(has(river, 'uColor').some((m) => !('uBase' in m.material.uniforms))).toBe(true);
  });

  it('fades the far land into a haze darker than the glowing horizon above it', () => {
    const h = new Horizon(olympus);
    const glow = sky(h)['uHorizon'].value as THREE.Vector3;
    const haze = h.haze;
    expect(haze.r + haze.g + haze.b).toBeLessThan(glow.x + glow.y + glow.z);
  });

  it('flashes with lightning, striking where the view looks, only as game time passes', () => {
    const h = new Horizon(olympus);
    const eye = new THREE.Vector3(10, 52, 20);
    // Paused: no time passes, no lightning, however long.
    for (let i = 0; i < 100; i++) expect(h.update(eye, i * 1000, 0, 0.25)).toBe(0);
    expect(h.group.position.x).toBe(10);
    const bolt = meshes(h).find((m) => m.geometry.getAttribute('aAcross') !== undefined)!;
    let flashed = false;
    for (let i = 0; i < 60 * 30 && !flashed; i++) flashed = h.update(eye, i * 16, 1 / 60, 0.25) > 0;
    expect(flashed).toBe(true);
    expect(bolt.visible).toBe(true);
    // The bolt stands within about 40° of where the view looks (a quarter turn: +z).
    const p = bolt.geometry.getAttribute('position');
    const turn = Math.atan2(p.getZ(0), p.getX(0)) / (Math.PI * 2);
    expect(Math.abs(turn - 0.25)).toBeLessThan(0.12);
    // Without lightning in the realm, never.
    const calm = new Horizon({ ...olympus, lightning: undefined });
    let any = false;
    for (let i = 0; i < 60 * 30; i++) any ||= calm.update(eye, i * 16, 1 / 60) > 0;
    expect(any).toBe(false);
  });

  it('sends shooting stars over open realms only', () => {
    const eye = new THREE.Vector3();
    const open = new Horizon(olympus);
    const under = new Horizon({ ...olympus, sky: false });
    let seen = false;
    for (let i = 0; i < 60 * 20; i++) {
      open.update(eye, i * 16, 1 / 60);
      under.update(eye, i * 16, 1 / 60);
      seen ||= sky(open)['uMeteor'].value >= 0;
      expect(sky(under)['uMeteor'].value).toBe(-1);
    }
    expect(seen).toBe(true);
  });
});
