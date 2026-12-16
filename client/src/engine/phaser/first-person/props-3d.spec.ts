import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import { MODELS } from '../../art/models';
import { CONTENT } from '../../testing/content';
import { viewUniforms } from './billboards';
import { buildProp, sidesOf, SolidProps, yawOf } from './props-3d';

/** Landmarks and one-off set pieces stay pictures (FW-5): anything this wide or wider. */
const LANDMARK_RADIUS = 50;
/** Placed obstacles that keep their picture on purpose: a wreck is a set piece of its own. */
const PICTURES = new Set(['shipwreck']);

/** Every obstacle and breakable prop the realms (with the events') place, with its radius. */
function placed(): Map<string, number> {
  const out = new Map<string, number>();
  for (const realm of CONTENT.realms) {
    for (const k of realm.map.obstacles) out.set(k.visual.sprite, k.radius);
    for (const k of realm.map.props?.kinds ?? []) out.set(k.visual.sprite, k.radius);
  }
  return out;
}

describe('solid props in first person (spec: first-person-view / solid props in first person)', () => {
  it('gives every column, statue, rock, tree, altar, brazier, wall and pot placed a solid shape', () => {
    const missing = [...placed()]
      .filter(([sprite, radius]) => radius < LANDMARK_RADIUS && !PICTURES.has(sprite))
      .filter(([sprite]) => !MODELS[sprite])
      .map(([sprite]) => sprite);
    expect(missing).toEqual([]);
  });

  it('FW-1 stands a column taller than the god, fluted, with a capital', () => {
    const column = MODELS['column'];
    const g = buildProp(column, false);
    // Radii of 16 world units; the eye stands at 52.
    expect(g.height * 16).toBeGreaterThan(90);
    expect(column.parts.some((p) => p.kind === 'cylinder' && (p.flutes ?? 0) > 0)).toBe(true);
    const top = Math.max(...column.parts.map((p) => p.y ?? 0));
    expect(column.parts.find((p) => (p.y ?? 0) === top)?.kind).toBe('box');
  });

  it('FW-2 builds trees from a trunk and a canopy that sways', () => {
    for (const id of ['olive_tree', 'cypress', 'oak_tree', 'snowy_pine', 'apple_tree']) {
      const tree = MODELS[id];
      expect(tree.parts[0].kind, id).toBe('cylinder');
      expect(
        tree.parts.slice(1).every((p) => (p.sway ?? 0) === 1),
        id,
      ).toBe(true);
    }
  });

  it('FW-3 keeps each shape within the ground its prop blocks', () => {
    for (const [sprite] of placed()) {
      const recipe = MODELS[sprite];
      if (!recipe) continue;
      const { reach } = buildProp(recipe, false);
      // In radii: about the blocked disc, never a shape that spills far past it.
      expect(reach, sprite).toBeGreaterThan(0.5);
      expect(reach, sprite).toBeLessThan(2.2);
    }
  });

  it('FW-6 draws fewer facets at Low', () => {
    const column = MODELS['column'];
    expect(sidesOf(column, true)).toBeLessThan(sidesOf(column, false));
    expect(sidesOf({ parts: [], sides: 8 }, true)).toBe(6);
    expect(buildProp(MODELS['rock'], true).positions.length).toBeLessThan(
      buildProp(MODELS['rock'], false).positions.length,
    );
  });

  it('turns the same prop the same way every time, and maze walls not at all', () => {
    expect(yawOf(MODELS['rock'], 320, 512)).toBe(yawOf(MODELS['rock'], 320, 512));
    expect(yawOf(MODELS['rock'], 320, 512)).not.toBe(yawOf(MODELS['rock'], 390, 512));
    expect(yawOf(MODELS['labyrinth_wall'], 320, 512)).toBe(0);
    expect((yawOf(MODELS['altar'], 320, 512) / (Math.PI / 2)) % 1).toBeCloseTo(0);
  });

  it('draws only what is pushed this frame, one instanced mesh per sprite', () => {
    const scene = new THREE.Scene();
    const props = new SolidProps(scene, viewUniforms());
    props.begin(0);
    for (let i = 0; i < 40; i++)
      props.push({ sprite: 'column', x: i * 50, y: 0, radius: 16, rotation: 0 });
    props.push({ sprite: 'rock', x: 0, y: 90, radius: 18, rotation: 0 });
    props.end();
    const meshes = scene.children as THREE.InstancedMesh[];
    expect(meshes.map((m) => m.count).sort((a, b) => a - b)).toEqual([1, 40]);
    // FW-4: a prop no longer pushed (broken, hidden) is no longer drawn.
    props.begin(16);
    props.push({ sprite: 'column', x: 0, y: 0, radius: 16, rotation: 0 });
    props.end();
    expect(meshes.map((m) => (m.visible ? m.count : 0)).sort((a, b) => a - b)).toEqual([0, 1]);
    props.dispose();
  });
});
