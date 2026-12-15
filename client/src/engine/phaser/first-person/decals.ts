import * as THREE from 'three';

/**
 * Shapes painted on the ground in the first-person view, rebuilt every frame like a Phaser Graphics: attack warnings,
 * the gate's and the Director's rings, shadows under figures. Coloured per vertex; no fog, no darkness, so warnings
 * stay readable at any distance and quality (spec: first-person-view / readability, D13).
 */
const VERTEX = /* glsl */ `
attribute vec4 color;
varying vec4 vColor;
void main() {
  vColor = color;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
varying vec4 vColor;
void main() {
  gl_FragColor = vColor;
}
`;

/** Segments of a full circle. */
const ROUND = 40;
/**
 * A full circle's points, worked out once: a full horde's shadows are hundreds of circles a frame, and fresh sines
 * and cosines for each were a quarter of the main thread (measured, docs/architecture.md#performance).
 */
const CIRCLE = 48;
const COS = Float32Array.from({ length: CIRCLE + 1 }, (_, i) =>
  Math.cos((i / CIRCLE) * Math.PI * 2),
);
const SIN = Float32Array.from({ length: CIRCLE + 1 }, (_, i) =>
  Math.sin((i / CIRCLE) * Math.PI * 2),
);

export class Decals {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private positions = new Float32Array(0);
  private colors = new Float32Array(0);
  private count = 0;
  private r = 1;
  private g = 1;
  private b = 1;
  private a = 1;

  constructor(
    /** Height above the ground; later batches sit higher, so they never fight for depth. */
    private readonly lift: number,
    additive = false,
  ) {
    const geometry = new THREE.BufferGeometry();
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.grow(1024);
  }

  begin(): void {
    this.count = 0;
  }

  fill(color: number, alpha: number): this {
    this.r = ((color >> 16) & 0xff) / 255;
    this.g = ((color >> 8) & 0xff) / 255;
    this.b = (color & 0xff) / 255;
    this.a = alpha;
    return this;
  }

  /** A filled circle: 12 segments for a figure's shadow, more as it grows. */
  circle(x: number, y: number, radius: number): void {
    if (radius <= 0) return;
    const step = radius < 32 ? 4 : radius < 96 ? 2 : 1;
    for (let i = 0; i < CIRCLE; i += step) {
      const j = i + step;
      this.tri(
        x,
        y,
        x + COS[i] * radius,
        y + SIN[i] * radius,
        x + COS[j] * radius,
        y + SIN[j] * radius,
      );
    }
  }

  /** A filled wedge from `start` over `sweep` radians (a cone). */
  arc(x: number, y: number, radius: number, start: number, sweep: number): void {
    if (radius <= 0) return;
    const n = Math.max(3, Math.ceil((ROUND * Math.abs(sweep)) / (Math.PI * 2)));
    for (let i = 0; i < n; i++) {
      const a0 = start + (sweep * i) / n;
      const a1 = start + (sweep * (i + 1)) / n;
      this.tri(
        x,
        y,
        x + Math.cos(a0) * radius,
        y + Math.sin(a0) * radius,
        x + Math.cos(a1) * radius,
        y + Math.sin(a1) * radius,
      );
    }
  }

  /** A ring `width` wide on the inside of `radius`. */
  ring(x: number, y: number, radius: number, width: number): void {
    this.band(x, y, radius, width, 0, Math.PI * 2);
  }

  /** Part of a ring, from `start` over `sweep` radians (a sweeping blade's arc). */
  band(x: number, y: number, radius: number, width: number, start: number, sweep: number): void {
    const inner = Math.max(0, radius - width);
    const n = Math.max(2, Math.ceil((ROUND * Math.abs(sweep)) / (Math.PI * 2)));
    for (let i = 0; i < n; i++) {
      const a0 = start + (sweep * i) / n;
      const a1 = start + (sweep * (i + 1)) / n;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      this.quad(
        x + c0 * inner,
        y + s0 * inner,
        x + c0 * radius,
        y + s0 * radius,
        x + c1 * radius,
        y + s1 * radius,
        x + c1 * inner,
        y + s1 * inner,
      );
    }
  }

  /** A band `width` wide from one point to another. */
  line(x1: number, y1: number, x2: number, y2: number, width: number): void {
    const length = Math.hypot(x2 - x1, y2 - y1);
    if (length < 1e-3) return;
    const nx = (-(y2 - y1) / length) * (width / 2);
    const ny = ((x2 - x1) / length) * (width / 2);
    this.quad(x1 + nx, y1 + ny, x2 + nx, y2 + ny, x2 - nx, y2 - ny, x1 - nx, y1 - ny);
  }

  /** The outline of a polygon, `width` wide, closed. */
  outline(points: readonly number[], width: number): void {
    const n = points.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      this.line(points[i * 2], points[i * 2 + 1], points[j * 2], points[j * 2 + 1], width);
    }
  }

  /**
   * A band `width` wide through the air from one point to another (heights `h1`, `h2` above the ground), turned
   * to face the eye: a lightning bolt.
   */
  beam(
    x1: number,
    y1: number,
    h1: number,
    x2: number,
    y2: number,
    h2: number,
    width: number,
    eye: { readonly x: number; readonly y: number; readonly z: number },
  ): void {
    // World axes here: x, height, y (three.js x, y, z). Side = segment × (eye − middle), normalized.
    const sx = x2 - x1;
    const sy = h2 - h1;
    const sz = y2 - y1;
    const ex = eye.x - (x1 + x2) / 2;
    const ey = eye.y - (h1 + h2) / 2;
    const ez = eye.z - (y1 + y2) / 2;
    let cx = sy * ez - sz * ey;
    let cy = sz * ex - sx * ez;
    let cz = sx * ey - sy * ex;
    const length = Math.hypot(cx, cy, cz);
    if (length < 1e-6) return;
    const k = width / 2 / length;
    cx *= k;
    cy *= k;
    cz *= k;
    if (this.count + 6 > this.positions.length / 3) this.grow((this.positions.length / 3) * 2);
    this.vertex(x1 + cx, y1 + cz, h1 + cy);
    this.vertex(x2 + cx, y2 + cz, h2 + cy);
    this.vertex(x2 - cx, y2 - cz, h2 - cy);
    this.vertex(x1 + cx, y1 + cz, h1 + cy);
    this.vertex(x2 - cx, y2 - cz, h2 - cy);
    this.vertex(x1 - cx, y1 - cz, h1 - cy);
  }

  quad(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    cx: number,
    cy: number,
    dx: number,
    dy: number,
  ): void {
    this.tri(ax, ay, bx, by, cx, cy);
    this.tri(ax, ay, cx, cy, dx, dy);
  }

  private tri(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): void {
    if (this.count + 3 > this.positions.length / 3) this.grow((this.positions.length / 3) * 2);
    this.vertex(ax, ay);
    this.vertex(bx, by);
    this.vertex(cx, cy);
  }

  private vertex(x: number, y: number, height = this.lift): void {
    const i = this.count++;
    const p = this.positions;
    p[i * 3] = x;
    p[i * 3 + 1] = height;
    p[i * 3 + 2] = y;
    const c = this.colors;
    c[i * 4] = this.r;
    c[i * 4 + 1] = this.g;
    c[i * 4 + 2] = this.b;
    c[i * 4 + 3] = this.a;
  }

  private grow(vertices: number): void {
    const positions = new Float32Array(vertices * 3);
    positions.set(this.positions.subarray(0, this.count * 3));
    const colors = new Float32Array(vertices * 4);
    colors.set(this.colors.subarray(0, this.count * 4));
    this.positions = positions;
    this.colors = colors;
    const geometry = this.mesh.geometry;
    geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage),
    );
    geometry.setAttribute(
      'color',
      new THREE.BufferAttribute(colors, 4).setUsage(THREE.DynamicDrawUsage),
    );
  }

  end(): void {
    const geometry = this.mesh.geometry;
    geometry.setDrawRange(0, this.count);
    this.mesh.visible = this.count > 0;
    if (this.count === 0) return;
    for (const name of ['position', 'color'] as const) {
      const attribute = geometry.getAttribute(name) as THREE.BufferAttribute;
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.count * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
