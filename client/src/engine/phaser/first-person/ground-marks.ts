import * as THREE from 'three';
import { MARK_KINDS, MARK_VARIANTS, markKey } from '../../art/marks';
import { paintSprite } from '../../art/sprites';
import { BattleMarks, MARK_CAP } from '../battle-marks';
import { FOG_GLSL, ViewUniforms } from './billboards';

/** One cell of the marks' atlas (px): kinds across, variants down. */
const CELL = 128;
const MAX_MARKS = MARK_CAP.high;

const VERTEX = /* glsl */ `
attribute vec4 color;
varying vec4 vColor;
varying vec2 vUv;
varying vec2 vGround;
void main() {
  vColor = color;
  vUv = uv;
  vGround = position.xz;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform sampler2D map;
varying vec4 vColor;
varying vec2 vUv;
varying vec2 vGround;
${FOG_GLSL}
void main() {
  vec4 t = texture2D(map, vUv);
  float a = t.a * vColor.a;
  if (a < 0.01) discard;
  // Darkened with distance and lit by the frame's lights exactly as the ground under it.
  gl_FragColor = vec4(darken(t.rgb * vColor.rgb, vGround, 0.0), a);
}
`;

/**
 * The battle marks in first person (spec: first-person-view / FP-36): flat quads a hair above the ground and its
 * floors, below the warnings, lit and fogged like the ground so they belong to it.
 */
export class GroundMarks {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly positions = new Float32Array(MAX_MARKS * 4 * 3);
  private readonly uvs = new Float32Array(MAX_MARKS * 4 * 2);
  private readonly colors = new Float32Array(MAX_MARKS * 4 * 4);
  private readonly texture: THREE.CanvasTexture;
  /** A turned quad's corner offsets, reused for every mark (no allocation per frame). */
  private readonly corners = new Float32Array(8);

  constructor(
    uniforms: ViewUniforms,
    private readonly lift: number,
  ) {
    const atlas = document.createElement('canvas');
    atlas.width = CELL * MARK_KINDS.length;
    atlas.height = CELL * MARK_VARIANTS;
    const g = atlas.getContext('2d');
    for (const [k, kind] of MARK_KINDS.entries())
      for (let v = 0; v < MARK_VARIANTS; v++)
        g?.drawImage(paintSprite(markKey(kind, v), 0, CELL), k * CELL, v * CELL);
    this.texture = new THREE.CanvasTexture(atlas);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(this.uvs, 2));
    geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 4));
    const index = new Uint16Array(MAX_MARKS * 6);
    for (let i = 0; i < MAX_MARKS; i++)
      index.set(
        // Wound to face up (+y): the corners go clockwise seen from above, x → x and world y → z.
        [0, 2, 1, 0, 3, 2].map((c) => i * 4 + c),
        i * 6,
      );
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    geometry.setDrawRange(0, 0);
    const material = new THREE.ShaderMaterial({
      uniforms: { ...uniforms, map: { value: this.texture } },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    // After the ground and its floors, before the warnings (Decals draw at 1).
    this.mesh.renderOrder = 0.5;
  }

  update(marks: BattleMarks): void {
    const { positions: p, uvs, colors } = this;
    let n = 0;
    marks.forEach((m) => {
      const alpha = marks.alpha(m);
      if (alpha <= 0.01 || n >= MAX_MARKS) return;
      const half = m.size / 2;
      const c = Math.cos(m.rotation) * half;
      const s = Math.sin(m.rotation) * half;
      // Corners (-1,-1), (1,-1), (1,1), (-1,1), turned; world x → x, world y → z.
      const corners = this.corners;
      corners[0] = -c + s;
      corners[1] = -s - c;
      corners[2] = c + s;
      corners[3] = s - c;
      corners[4] = c - s;
      corners[5] = s + c;
      corners[6] = -c - s;
      corners[7] = -s + c;
      const k = MARK_KINDS.indexOf(m.kind);
      const u0 = (k * CELL) / (CELL * MARK_KINDS.length);
      const u1 = ((k + 1) * CELL) / (CELL * MARK_KINDS.length);
      // Canvas textures are flipped: row 0 is at the top, v = 1.
      const v1 = 1 - (m.variant * CELL) / (CELL * MARK_VARIANTS);
      const v0 = 1 - ((m.variant + 1) * CELL) / (CELL * MARK_VARIANTS);
      const r = ((m.tint >> 16) & 0xff) / 255;
      const g = ((m.tint >> 8) & 0xff) / 255;
      const b = (m.tint & 0xff) / 255;
      for (let i = 0; i < 4; i++) {
        const at = n * 4 + i;
        p[at * 3] = m.x + corners[i * 2];
        p[at * 3 + 1] = this.lift;
        p[at * 3 + 2] = m.y + corners[i * 2 + 1];
        colors[at * 4] = r;
        colors[at * 4 + 1] = g;
        colors[at * 4 + 2] = b;
        colors[at * 4 + 3] = alpha;
      }
      const uv = n * 8;
      uvs[uv] = u0;
      uvs[uv + 1] = v1;
      uvs[uv + 2] = u1;
      uvs[uv + 3] = v1;
      uvs[uv + 4] = u1;
      uvs[uv + 5] = v0;
      uvs[uv + 6] = u0;
      uvs[uv + 7] = v0;
      n++;
    });
    const geometry = this.mesh.geometry;
    geometry.setDrawRange(0, n * 6);
    // Only the marks drawn go to the GPU (spec: first-person-view / FP-70): 4 corners each. None, none: a range of
    // length 0 would upload the whole array.
    if (n === 0) return;
    for (const [name, size] of [
      ['position', 3],
      ['uv', 2],
      ['color', 4],
    ] as const) {
      const attribute = geometry.getAttribute(name) as THREE.BufferAttribute;
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, n * 4 * size);
      attribute.needsUpdate = true;
    }
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.texture.dispose();
  }
}
