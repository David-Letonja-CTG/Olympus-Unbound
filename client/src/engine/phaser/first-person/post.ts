import * as THREE from 'three';

/**
 * Glow and colour for the first-person picture (spec: first-person-view / FP-37, FP-38, FP-39; design §6).
 *
 * The world is drawn into an off-screen picture. At Medium and High its bright parts are taken out at half size,
 * blurred across and down, and added back as glow. Warnings and enemy missiles live on `LATE_LAYER`: they are
 * drawn into the picture after the glow is taken, with the world's depth, so they never bloom or bleed into other
 * colours (D13). One last pass grades the colours as the top-down camera does and darkens the edges.
 *
 * Small passes of its own rather than three.js's composer: the late layer has to be drawn between the glow and the
 * grade, into the first pass's depth.
 */

/** The camera layer of things the player must read at once: drawn after the glow is taken (D13). */
export const LATE_LAYER = 1;

/**
 * Only light brighter than this glows. Higher than the top-down bloom's 0.7 (atmosphere.ts): a monster at the eye fills
 * the screen, and its hit flash (60% white) must not bloom into a white blot (D13); added light still reaches 1.
 */
export const GLOW_THRESHOLD = 0.8;
/** How strongly the glow is added back, as in the top-down view. */
export const GLOW_STRENGTH = 0.75;
/** The blur's steps, in half-size pixels, one pass across and one down for each. */
const GLOW_SPREAD = [1, 2] as const;

/**
 * The top-down grade (atmosphere.ts): Phaser's `saturate(-0.22)` then `contrast(0.12, true)`, which apply the
 * contrast first. As a 3×3 matrix (column-major, three.js order) and an offset added before the saturation.
 */
const SATURATION = -0.22;
const CONTRAST = 0.12;
const SAT_DIAGONAL = 1 + (SATURATION * 2) / 3;
const SAT_OTHER = (SAT_DIAGONAL - 1) * -0.5;
const CONTRAST_SCALE = 1 + CONTRAST;
const CONTRAST_OFFSET = -0.5 * CONTRAST;

/** The vignette, as the top-down texture draws it (textures.ts): clear inside 0.28 of the size, 85% at 0.72. */
const VIGNETTE = { inner: 0.28, outer: 0.72, strength: 0.85 } as const;

/** The grade of one colour (0–1 channels), as the shader computes it: for tests and for the docs' table. */
export function grade(rgb: readonly [number, number, number]): [number, number, number] {
  const c = rgb.map((v) => v * CONTRAST_SCALE + CONTRAST_OFFSET);
  const out = [0, 1, 2].map((i) =>
    [0, 1, 2].reduce((sum, j) => sum + c[j] * (i === j ? SAT_DIAGONAL : SAT_OTHER), 0),
  );
  return out.map((v) => Math.min(1, Math.max(0, v))) as [number, number, number];
}

const FULLSCREEN = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;

const BRIGHT = /* glsl */ `
  uniform sampler2D map;
  uniform vec2 uTexel;
  uniform float uThreshold;
  varying vec2 vUv;
  void main() {
    // Four taps of the full picture for each half-size pixel, so thin bolts are not skipped.
    vec3 c = texture2D(map, vUv + uTexel * vec2(-0.5, -0.5)).rgb;
    c += texture2D(map, vUv + uTexel * vec2(0.5, -0.5)).rgb;
    c += texture2D(map, vUv + uTexel * vec2(-0.5, 0.5)).rgb;
    c += texture2D(map, vUv + uTexel * vec2(0.5, 0.5)).rgb;
    c *= 0.25;
    float bright = max(c.r, max(c.g, c.b));
    // A soft knee: light just over the threshold glows a little, not with a hard edge.
    float k = smoothstep(uThreshold, uThreshold + 0.2, bright);
    gl_FragColor = vec4(c * k, 1.0);
  }`;

const BLUR = /* glsl */ `
  uniform sampler2D map;
  uniform vec2 uStep;
  varying vec2 vUv;
  void main() {
    // Nine weights of a Gaussian, read in five linearly filtered taps.
    vec3 c = texture2D(map, vUv).rgb * 0.2270270270;
    c += texture2D(map, vUv + uStep * 1.3846153846).rgb * 0.3162162162;
    c += texture2D(map, vUv - uStep * 1.3846153846).rgb * 0.3162162162;
    c += texture2D(map, vUv + uStep * 3.2307692308).rgb * 0.0702702703;
    c += texture2D(map, vUv - uStep * 3.2307692308).rgb * 0.0702702703;
    gl_FragColor = vec4(c, 1.0);
  }`;

const FINAL = /* glsl */ `
  uniform sampler2D map;
  uniform sampler2D uGlow;
  uniform float uGlowStrength;
  uniform mat3 uGrade;
  uniform float uOffset;
  uniform vec3 uVignette;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(map, vUv).rgb + texture2D(uGlow, vUv).rgb * uGlowStrength;
    float d = length(vUv - 0.5);
    c *= 1.0 - uVignette.z * clamp((d - uVignette.x) / (uVignette.y - uVignette.x), 0.0, 1.0);
    gl_FragColor = vec4(clamp(uGrade * (c * ${CONTRAST_SCALE.toFixed(4)} + uOffset), 0.0, 1.0), 1.0);
  }`;

function target(width: number, height: number, depth: boolean): THREE.WebGLRenderTarget {
  const t = new THREE.WebGLRenderTarget(width, height, {
    depthBuffer: depth,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: false,
  });
  return t;
}

export class PostChain {
  /** The world at the canvas's drawing size, with depth for the late layer. */
  private readonly picture = target(1, 1, true);
  /** The glow at half the view's size (CSS pixels), blurred back and forth. */
  private readonly glowA = target(1, 1, false);
  private readonly glowB = target(1, 1, false);
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly bright: THREE.ShaderMaterial;
  private readonly blur: THREE.ShaderMaterial;
  private readonly final: THREE.ShaderMaterial;
  /** Black, for Low: the final pass adds no glow. */
  private readonly noGlow = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);

  constructor() {
    this.bright = new THREE.ShaderMaterial({
      uniforms: {
        map: { value: null },
        uTexel: { value: new THREE.Vector2() },
        uThreshold: { value: GLOW_THRESHOLD },
      },
      vertexShader: FULLSCREEN,
      fragmentShader: BRIGHT,
      depthTest: false,
      depthWrite: false,
    });
    this.blur = new THREE.ShaderMaterial({
      uniforms: { map: { value: null }, uStep: { value: new THREE.Vector2() } },
      vertexShader: FULLSCREEN,
      fragmentShader: BLUR,
      depthTest: false,
      depthWrite: false,
    });
    this.noGlow.needsUpdate = true;
    const g = SAT_DIAGONAL;
    const o = SAT_OTHER;
    this.final = new THREE.ShaderMaterial({
      uniforms: {
        map: { value: this.picture.texture },
        uGlow: { value: this.noGlow },
        uGlowStrength: { value: 0 },
        uGrade: { value: new THREE.Matrix3().set(g, o, o, o, g, o, o, o, g) },
        uOffset: { value: CONTRAST_OFFSET },
        uVignette: { value: new THREE.Vector3(VIGNETTE.inner, VIGNETTE.outer, VIGNETTE.strength) },
      },
      vertexShader: FULLSCREEN,
      fragmentShader: FINAL,
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.final);
    this.quad.frustumCulled = false;
  }

  /**
   * Multisamples the picture (Medium and High), capped by the device; a change remakes the target. The late pass draws
   * into the same target, so its depth test still works.
   */
  setSamples(renderer: THREE.WebGLRenderer, samples: number): number {
    const n = Math.max(0, Math.min(samples, renderer.capabilities.maxSamples));
    if (n !== this.picture.samples) {
      this.picture.samples = n;
      this.picture.dispose();
    }
    return n;
  }

  /** Sizes the targets: the picture at the drawing buffer's size, the glow at half the CSS size. */
  setSize(drawWidth: number, drawHeight: number, cssWidth: number, cssHeight: number): void {
    this.picture.setSize(Math.max(1, drawWidth), Math.max(1, drawHeight));
    const w = Math.max(1, Math.round(cssWidth / 2));
    const h = Math.max(1, Math.round(cssHeight / 2));
    this.glowA.setSize(w, h);
    this.glowB.setSize(w, h);
  }

  /**
   * Draws the scene through the chain onto the canvas; `glow` at Medium and High only. `over` draws into the
   * picture last, after the glow was taken and before the grade: first person's hands (hands.ts).
   */
  render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    glow: boolean,
    over?: (renderer: THREE.WebGLRenderer) => void,
  ): void {
    const autoClear = renderer.autoClear;
    renderer.setRenderTarget(this.picture);
    camera.layers.set(0);
    renderer.render(scene, camera);

    if (glow) {
      const { width, height } = this.glowA;
      this.bright.uniforms['map'].value = this.picture.texture;
      this.bright.uniforms['uTexel'].value.set(1 / this.picture.width, 1 / this.picture.height);
      this.pass(renderer, this.bright, this.glowA);
      // Twice across and down, the second time twice as wide: a soft halo, not a tight rim.
      for (const spread of GLOW_SPREAD) {
        this.blur.uniforms['map'].value = this.glowA.texture;
        this.blur.uniforms['uStep'].value.set(spread / width, 0);
        this.pass(renderer, this.blur, this.glowB);
        this.blur.uniforms['map'].value = this.glowB.texture;
        this.blur.uniforms['uStep'].value.set(0, spread / height);
        this.pass(renderer, this.blur, this.glowA);
      }
    }

    // Warnings and enemy missiles: into the picture, after the glow was taken, behind what stands in front of them.
    // A colour background clears the target even without autoClear (three.js WebGLBackground): none for this pass.
    const background = scene.background;
    scene.background = null;
    renderer.setRenderTarget(this.picture);
    renderer.autoClear = false;
    camera.layers.set(LATE_LAYER);
    renderer.render(scene, camera);
    camera.layers.set(0);
    over?.(renderer);
    renderer.autoClear = autoClear;
    scene.background = background;

    this.final.uniforms['uGlow'].value = glow ? this.glowA.texture : this.noGlow;
    this.final.uniforms['uGlowStrength'].value = glow ? GLOW_STRENGTH : 0;
    this.pass(renderer, this.final, null);
  }

  private pass(
    renderer: THREE.WebGLRenderer,
    material: THREE.ShaderMaterial,
    to: THREE.WebGLRenderTarget | null,
  ): void {
    this.quad.material = material;
    renderer.setRenderTarget(to);
    renderer.render(this.quad, this.camera);
  }

  dispose(): void {
    this.picture.dispose();
    this.glowA.dispose();
    this.glowB.dispose();
    this.quad.geometry.dispose();
    this.bright.dispose();
    this.blur.dispose();
    this.final.dispose();
    this.noGlow.dispose();
  }
}
