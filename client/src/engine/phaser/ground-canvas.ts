import { Rng } from '../core/rng';
import { MapGenConfig } from '../data/types';
import { ArenaData } from '../maps/generate-arena';
import { GROUND_SCALE, GroundPainter } from '../maps/ground';
import { GraphicsQuality } from '../session';
import { ClutterItem, scatterClutter } from '../maps/clutter';
import { heightNormals } from '../art/normals';

/** Rows painted per slice; slices continue until the frame's time budget is spent. */
const SLICE = 16;
/** Share of the progress bar the base painting (and the relief's normals) take; the strokes, roads and shading take the rest. */
const BASE_SHARE = 0.9;
/**
 * How far a full step of relief over one ground pixel tilts the stone's normal: about 45° over a slab's bevel at
 * High (design: light-and-life §2).
 */
const RELIEF_STEEPNESS = 3;

/**
 * Builds a run's ground texture behind the loading screen (spec: visual-atmosphere / painted ground; run-loading
 * / progress stages): the base colours from `GroundPainter`, a few rows per frame within a time budget, then grass
 * strokes and pebbles, the worn roads, and soft shadows under ruins, walls and trees. Deterministic: every random
 * choice comes from the arena's seed.
 *
 * With `relief` (High quality), the painter's stone heights become a normal map of the ground, `normals`, a few rows
 * per frame after the colours (spec: visual-atmosphere / stone relief). Only slabs, cobbles and cracks rise.
 */
export class GroundBuilder {
  readonly canvas: HTMLCanvasElement;
  readonly scale: number;
  /** The stone relief as a normal map, at the ground's size; only with `relief`. */
  readonly normals?: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D;
  private readonly painter: GroundPainter;
  private heights?: Uint8Array;
  private row = 0;
  private normalRow = 0;
  private done = false;

  constructor(
    private readonly arena: ArenaData,
    private readonly map: MapGenConfig,
    quality: GraphicsQuality,
    relief = false,
  ) {
    this.scale = GROUND_SCALE[quality];
    this.painter = new GroundPainter(arena, map, this.scale);
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.painter.width;
    this.canvas.height = this.painter.height;
    this.g = this.canvas.getContext('2d') as CanvasRenderingContext2D;
    if (relief) {
      this.heights = new Uint8Array(this.painter.width * this.painter.height);
      this.normals = document.createElement('canvas');
      this.normals.width = this.painter.width;
      this.normals.height = this.painter.height;
    }
  }

  /** 0–1. */
  get progress(): number {
    if (this.done) return 1;
    const rows = this.painter.height;
    return this.normals
      ? (BASE_SHARE * (this.row + this.normalRow)) / (2 * rows)
      : (BASE_SHARE * this.row) / rows;
  }

  /** Paints for about `budgetMs`; true once the ground is complete. */
  advance(budgetMs: number): boolean {
    if (this.done) return true;
    const start = performance.now();
    const { width, height } = this.painter;
    while (this.row < height && performance.now() - start < budgetMs) {
      const rows = Math.min(SLICE, height - this.row);
      const pixels = this.painter.paintRows(this.row, this.row + rows, this.heights);
      this.g.putImageData(new ImageData(pixels, width, rows), 0, this.row);
      this.row += rows;
    }
    // The relief's normals need the heights of the row below, so they follow once the colours are done.
    const heights = this.heights;
    const normals = this.normals?.getContext('2d');
    while (heights && normals && this.row >= height && this.normalRow < height) {
      if (performance.now() - start >= budgetMs) return false;
      const rows = Math.min(SLICE * 4, height - this.normalRow);
      const n = heightNormals(
        heights,
        width,
        height,
        this.normalRow,
        this.normalRow + rows,
        RELIEF_STEEPNESS,
      );
      normals.putImageData(new ImageData(n, width, rows), 0, this.normalRow);
      this.normalRow += rows;
    }
    if (this.row >= height && (!heights || this.normalRow >= height)) {
      this.heights = undefined;
      this.decorate();
      this.done = true;
    }
    return this.done;
  }

  private decorate(): void {
    const { g, arena, scale } = this;
    const rng = new Rng(`ground-detail:${arena.seed}`);
    const kindAt = (wx: number, wy: number) => {
      const tx = Math.floor(wx / arena.tileSize);
      const ty = Math.floor(wy / arena.tileSize);
      return arena.terrainTypes[arena.terrain[ty * arena.widthTiles + tx]];
    };
    const b = arena.bounds;

    // Grass blades and pebbles: short strokes and dots over the natural ground.
    const strokes = Math.round((this.canvas.width * this.canvas.height) / 240);
    for (let i = 0; i < strokes; i++) {
      const wx = rng.range(b.minX, b.maxX);
      const wy = rng.range(b.minY, b.maxY);
      const kind = kindAt(wx, wy);
      const [x, y] = [wx * scale, wy * scale];
      if (kind === 'grass' || kind === 'meadow') {
        const length = rng.range(2, 5) * scale * 2;
        const lean = rng.range(-0.5, 0.5);
        g.strokeStyle = rng.chance(0.5) ? 'rgba(178,196,120,0.16)' : 'rgba(18,26,10,0.22)';
        g.lineWidth = Math.max(1, scale * 2);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + lean * length, y - length);
        g.stroke();
      } else if (kind === 'earth') {
        g.fillStyle = rng.chance(0.5) ? 'rgba(160,140,112,0.22)' : 'rgba(30,22,16,0.28)';
        g.fillRect(x, y, Math.max(1, scale * 3), Math.max(1, scale * 3));
      }
    }

    // Debris the realm names for its ground (spec: visual-atmosphere / ground clutter), under the roads.
    for (const item of scatterClutter(arena, this.map)) paintClutter(g, item, scale);

    // Soft shadows under everything that stands on the ground (lit from the upper left).
    for (const o of arena.obstacles) {
      const cx = (o.x + o.radius * 0.25) * scale;
      const cy = (o.y + o.radius * 0.35) * scale;
      const r = o.radius * 1.8 * scale;
      const shade = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      shade.addColorStop(0, 'rgba(0,0,0,0.32)');
      shade.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = shade;
      g.fillRect(cx - r, cy - r, r * 2, r * 2);
    }

    // Roads: a dark worn edge, packed dirt, a paler beaten middle, loose stones.
    for (const road of arena.roads) {
      const w = road.width * scale;
      const trace = () => {
        const p = road.points;
        g.beginPath();
        g.moveTo(p[0] * scale, p[1] * scale);
        for (let i = 2; i + 3 < p.length; i += 2) {
          // Through the midpoints, with the waypoints as control points: a smooth, winding road.
          const mx = ((p[i] + p[i + 2]) / 2) * scale;
          const my = ((p[i + 1] + p[i + 3]) / 2) * scale;
          g.quadraticCurveTo(p[i] * scale, p[i + 1] * scale, mx, my);
        }
        g.lineTo(p[p.length - 2] * scale, p[p.length - 1] * scale);
      };
      g.lineCap = 'round';
      g.lineJoin = 'round';
      for (const [width, color] of [
        [1.15, 'rgba(26,20,14,0.35)'],
        [0.95, 'rgba(98,80,60,0.92)'],
        [0.45, 'rgba(124,104,80,0.55)'],
      ] as const) {
        trace();
        g.lineWidth = w * width;
        g.strokeStyle = color;
        g.stroke();
      }
      const p = road.points;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const stones = Math.round(Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]) / 18);
        for (let s = 0; s < stones; s++) {
          const t = rng.next();
          const off = rng.range(-0.45, 0.45) * road.width;
          const len = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]) || 1;
          const nx = -(p[i + 3] - p[i + 1]) / len;
          const ny = (p[i + 2] - p[i]) / len;
          const x = (p[i] + (p[i + 2] - p[i]) * t + nx * off) * scale;
          const y = (p[i + 1] + (p[i + 3] - p[i + 1]) * t + ny * off) * scale;
          g.fillStyle = rng.chance(0.5) ? 'rgba(150,132,104,0.7)' : 'rgba(40,30,22,0.45)';
          g.fillRect(x, y, Math.max(1, 4 * scale), Math.max(1, 3 * scale));
        }
      }
    }

    // Ariadne's thread: a fine line of colour along the road to the boss arena, wavering a little about the road's
    // middle (spec: realm-labyrinth / Ariadne's thread).
    const thread = this.map.roads?.thread;
    if (thread !== undefined) {
      const color = `#${thread.toString(16).padStart(6, '0')}`;
      for (const road of arena.roads.filter((r) => r.toBoss)) {
        const p = road.points;
        g.beginPath();
        let first = true;
        for (let i = 0; i + 3 < p.length; i += 2) {
          const len = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]) || 1;
          const [nx, ny] = [-(p[i + 3] - p[i + 1]) / len, (p[i + 2] - p[i]) / len];
          const steps = Math.max(1, Math.round(len / 24));
          for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            const sway = Math.sin((i * 7 + t * len) / 37) * road.width * 0.12;
            const x = (p[i] + (p[i + 2] - p[i]) * t + nx * sway) * scale;
            const y = (p[i + 1] + (p[i + 3] - p[i + 1]) * t + ny * sway) * scale;
            if (first) g.moveTo(x, y);
            else g.lineTo(x, y);
            first = false;
          }
        }
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.strokeStyle = 'rgba(0,0,0,0.45)';
        g.lineWidth = Math.max(2, 6 * scale);
        g.stroke();
        g.strokeStyle = color;
        g.lineWidth = Math.max(1, 3 * scale);
        g.stroke();
      }
    }

    // The temple's footprint darkens the ground around its steps.
    for (const t of arena.temples) {
      g.fillStyle = 'rgba(0,0,0,0.3)';
      const m = 30;
      g.fillRect(
        (t.x - t.width / 2 - m + 10) * scale,
        (t.y - t.depth / 2 - m + 14) * scale,
        (t.width + 2 * m) * scale,
        (t.depth + 2 * m) * scale,
      );
    }
  }
}

/**
 * One piece of clutter, small and dull so it reads as ground and never as a pickup (spec: LL-15). Lit from the upper
 * left like the rest of the art; colours stay in the realm's desaturated earth and stone (docs/art-direction.md).
 */
function paintClutter(g: CanvasRenderingContext2D, item: ClutterItem, scale: number): void {
  const s = Math.max(1.5, item.size * scale);
  const t = item.tone;
  g.save();
  g.translate(item.x * scale, item.y * scale);
  g.rotate(item.rotation);
  switch (item.kind) {
    case 'leaves': {
      const tones = ['rgba(160,142,84,0.8)', 'rgba(170,128,70,0.75)', 'rgba(128,128,74,0.8)'];
      g.fillStyle = tones[Math.floor(t * tones.length)];
      g.beginPath();
      g.ellipse(0, 0, s / 2, s / 4.5, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(30,26,14,0.35)';
      g.lineWidth = Math.max(0.5, s / 12);
      g.beginPath();
      g.moveTo(-s / 2, 0);
      g.lineTo(s / 2, 0);
      g.stroke();
      break;
    }
    case 'shards': {
      g.fillStyle = t < 0.5 ? 'rgba(214,208,192,0.9)' : 'rgba(186,180,164,0.85)';
      g.beginPath();
      g.moveTo(-s / 2, s / 4);
      g.lineTo((s / 4) * (0.5 + t), -s / 2);
      g.lineTo(s / 2, s / 3);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(20,18,16,0.45)';
      g.lineWidth = Math.max(0.5, s / 10);
      g.stroke();
      break;
    }
    case 'bones': {
      // Weathered, dull and half sunk in the ground: they read as ground, not as things to pick up.
      const bone = t < 0.5 ? 'rgba(150,142,124,0.55)' : 'rgba(128,120,104,0.5)';
      if (t > 0.93) {
        // Now and then a skull.
        g.fillStyle = bone;
        g.beginPath();
        g.arc(0, 0, s / 3.4, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(16,12,10,0.55)';
        g.fillRect(-s / 7, -s / 14, s / 10, s / 10);
        g.fillRect(s / 20, -s / 14, s / 10, s / 10);
        break;
      }
      g.strokeStyle = bone;
      g.lineCap = 'round';
      g.lineWidth = Math.max(0.7, s / 9);
      g.beginPath();
      g.moveTo(-s / 2, s * 0.05);
      g.quadraticCurveTo(0, -s * 0.08 * (t - 0.5), s / 2, 0);
      g.stroke();
      g.fillStyle = bone;
      g.beginPath();
      g.arc(s / 2, 0, Math.max(0.6, s / 9), 0, Math.PI * 2);
      g.fill();
      if (t < 0.35) {
        // A second, shorter bone across it.
        g.beginPath();
        g.moveTo(-s / 5, -s / 4);
        g.lineTo(s / 6, s / 5);
        g.stroke();
      }
      break;
    }
    case 'cinders': {
      g.fillStyle = 'rgba(18,14,12,0.7)';
      g.beginPath();
      g.arc(0, 0, s / 2, 0, Math.PI * 2);
      g.fill();
      if (t > 0.7) {
        // A few still glow faintly; too small and dim to be mistaken for a pickup.
        g.fillStyle = 'rgba(210,96,40,0.55)';
        g.beginPath();
        g.arc(0, 0, s / 5, 0, Math.PI * 2);
        g.fill();
      }
      break;
    }
    case 'shells': {
      g.fillStyle = t < 0.5 ? 'rgba(228,212,192,0.9)' : 'rgba(212,182,164,0.85)';
      g.beginPath();
      g.moveTo(0, s / 3);
      g.arc(0, s / 3, s / 2, Math.PI * 1.1, Math.PI * 1.9);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(60,46,38,0.4)';
      g.lineWidth = Math.max(0.4, s / 14);
      for (const a of [1.3, 1.5, 1.7]) {
        g.beginPath();
        g.moveTo(0, s / 3);
        g.lineTo((Math.cos(Math.PI * a) * s) / 2, s / 3 + (Math.sin(Math.PI * a) * s) / 2);
        g.stroke();
      }
      break;
    }
    case 'reeds': {
      g.strokeStyle = t < 0.5 ? 'rgba(132,140,76,0.85)' : 'rgba(156,132,80,0.8)';
      g.lineCap = 'round';
      g.lineWidth = Math.max(0.6, s / 12);
      for (let i = -1; i <= 1; i++) {
        g.beginPath();
        g.moveTo((i * s) / 6, s / 2);
        g.lineTo((i * s) / 4 + ((t - 0.5) * s) / 3, -s / 2);
        g.stroke();
      }
      break;
    }
  }
  g.restore();
}
