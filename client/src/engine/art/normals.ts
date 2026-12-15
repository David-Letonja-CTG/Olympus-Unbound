/**
 * Normal maps made from heights:
 * - from a picture's outline, for figures without a rendered normal sheet: code-drawn creatures and drawn packs
 *   (spec: visual-atmosphere / figures shaped by light). The blurred alpha is taken as height, so a figure reads as a
 *   soft rounded "pillow": its edges turn away from the viewer, its middle faces it;
 * - from the ground's height field, for the relief of stone at High (spec: visual-atmosphere / stone relief).
 *
 * Normals are stored as colour the way the rendered sheets store them: x right, y up, z toward the viewer, each
 * mapped from -1..1 to 0..255. Transparent pixels get the flat normal (128, 128, 255).
 */

/** How far (px) the outline is softened into height: the width of the rounded rim. */
const RIM = 3;
/** How steep the rim is: larger tilts the edge normals further from the viewer. */
const STEEPNESS = 2.2;

/** RGBA normals for RGBA pixels (`width` × `height`), from their alpha. */
export function pillowNormals(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
): Uint8ClampedArray<ArrayBuffer> {
  const size = width * height;
  let h: Float32Array = new Float32Array(size);
  for (let i = 0; i < size; i++) h[i] = pixels[i * 4 + 3] / 255;
  // Two separable box blurs: close to a gaussian, cheap on a whole sheet.
  for (let pass = 0; pass < 2; pass++) h = blur(blur(h, width, height, true), width, height, false);
  const out = new Uint8ClampedArray(size * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const o = i * 4;
      out[o + 3] = 255;
      if (pixels[o + 3] === 0) {
        out[o] = 128;
        out[o + 1] = 128;
        out[o + 2] = 255;
        continue;
      }
      const left = h[x > 0 ? i - 1 : i];
      const right = h[x < width - 1 ? i + 1 : i];
      const up = h[y > 0 ? i - width : i];
      const down = h[y < height - 1 ? i + width : i];
      // Height rises inward: on the left edge it rises to the right, so the normal leans left (x < 0); on the top
      // edge it rises downward, so the normal leans up (y > 0, y up).
      encode(out, o, -(right - left) * STEEPNESS, (down - up) * STEEPNESS);
    }
  return out;
}

/**
 * RGBA normals of rows `from` to `to` (exclusive) of a height field (`width` wide, 0–255 per pixel, `rows` rows in
 * all), for the stone relief of the ground (spec: visual-atmosphere / stone relief). `steepness` is how far a full
 * step of height over one pixel tilts the normal. Painted a few rows at a time behind the loading screen.
 */
export function heightNormals(
  heights: Uint8Array,
  width: number,
  rows: number,
  from: number,
  to: number,
  steepness: number,
): Uint8ClampedArray<ArrayBuffer> {
  const end = Math.min(to, rows);
  const out = new Uint8ClampedArray(width * Math.max(0, end - from) * 4);
  const k = steepness / 255;
  let o = 0;
  for (let y = from; y < end; y++) {
    const row = y * width;
    const up = (y > 0 ? y - 1 : y) * width;
    const down = (y < rows - 1 ? y + 1 : y) * width;
    for (let x = 0; x < width; x++) {
      const left = heights[row + (x > 0 ? x - 1 : x)];
      const right = heights[row + (x < width - 1 ? x + 1 : x)];
      // Central differences over two pixels; same signs as the outline normals above.
      encode(out, o, -(right - left) * k * 0.5, (heights[down + x] - heights[up + x]) * k * 0.5);
      out[o + 3] = 255;
      o += 4;
    }
  }
  return out;
}

/** Writes the normal (nx, ny, 1), normalised, as colour at `out[o]`. */
function encode(out: Uint8ClampedArray, o: number, nx: number, ny: number): void {
  const length = Math.hypot(nx, ny, 1);
  out[o] = Math.round(((nx / length) * 0.5 + 0.5) * 255);
  out[o + 1] = Math.round(((ny / length) * 0.5 + 0.5) * 255);
  out[o + 2] = Math.round(((1 / length) * 0.5 + 0.5) * 255);
}

/** The normals of a mirrored picture at the same pixels: x turned around (for figures facing the other way). */
export function mirrorNormals(normals: Uint8ClampedArray): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(normals);
  for (let o = 0; o < out.length; o += 4) out[o] = 255 - out[o];
  return out;
}

/** A box blur of radius RIM along the rows (`across`) or the columns. */
function blur(src: Float32Array, width: number, height: number, across: boolean): Float32Array {
  const out = new Float32Array(src.length);
  const span = RIM * 2 + 1;
  const lines = across ? height : width;
  const length = across ? width : height;
  const step = across ? 1 : width;
  for (let line = 0; line < lines; line++) {
    const start = across ? line * width : line;
    let sum = 0;
    // Edges clamp: a figure at a frame's border does not darken from outside.
    for (let k = -RIM; k <= RIM; k++) sum += src[start + clamp(k, length) * step];
    for (let p = 0; p < length; p++) {
      out[start + p * step] = sum / span;
      sum +=
        src[start + clamp(p + RIM + 1, length) * step] - src[start + clamp(p - RIM, length) * step];
    }
  }
  return out;
}

const clamp = (p: number, length: number) => (p < 0 ? 0 : p >= length ? length - 1 : p);
