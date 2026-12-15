import { Rng } from '../core/rng';
import { Ctx, SpriteSpec } from './canvas';

/**
 * The marks a fight leaves on the ground (spec: visual-atmosphere / battle marks): scorches where lightning and fire
 * land, stains where monsters fall, cracks under a fallen elite or boss. Drawn in greys on transparency and tinted by
 * the view (a stain takes its monster's colour), three variants each so a field of marks never repeats one shape.
 * Original shapes (D9); each variant's randomness is fixed by its own seed.
 */
export type MarkKind = 'scorch' | 'stain' | 'cracks';
export const MARK_KINDS: readonly MarkKind[] = ['scorch', 'stain', 'cracks'];
export const MARK_VARIANTS = 3;
const SIZE = 128;

export const markKey = (kind: MarkKind, variant: number) => `mark_${kind}_${variant}`;

/** A blackened burst: a soft core, jagged soot rays, flecks of ash around it. */
function scorch(seed: number): SpriteSpec {
  return {
    size: SIZE,
    paint: (g: Ctx, s: number) => {
      const rng = new Rng(`mark-scorch:${seed}`);
      const c = s / 2;
      const core = g.createRadialGradient(c, c, 0, c, c, s * 0.34);
      core.addColorStop(0, 'rgba(70,70,70,0.95)');
      core.addColorStop(0.55, 'rgba(110,110,110,0.7)');
      core.addColorStop(1, 'rgba(160,160,160,0)');
      g.fillStyle = core;
      g.fillRect(0, 0, s, s);
      const rays = rng.int(9, 13);
      for (let i = 0; i < rays; i++) {
        const a = (i / rays) * Math.PI * 2 + rng.range(-0.2, 0.2);
        const len = s * rng.range(0.26, 0.46);
        const w = rng.range(0.08, 0.16);
        g.beginPath();
        g.moveTo(c + Math.cos(a - w) * s * 0.12, c + Math.sin(a - w) * s * 0.12);
        g.lineTo(c + Math.cos(a) * len, c + Math.sin(a) * len);
        g.lineTo(c + Math.cos(a + w) * s * 0.12, c + Math.sin(a + w) * s * 0.12);
        g.closePath();
        g.fillStyle = `rgba(90,90,90,${rng.range(0.35, 0.6)})`;
        g.fill();
      }
      for (let i = 0; i < 26; i++) {
        const a = rng.range(0, Math.PI * 2);
        const d = s * rng.range(0.18, 0.46);
        g.fillStyle = `rgba(80,80,80,${rng.range(0.3, 0.7)})`;
        g.fillRect(c + Math.cos(a) * d, c + Math.sin(a) * d, s * 0.012 + 1, s * 0.012 + 1);
      }
    },
  };
}

/** A splash: a lumpy pool with a few drops thrown out from it. */
function stain(seed: number): SpriteSpec {
  return {
    size: SIZE,
    paint: (g: Ctx, s: number) => {
      const rng = new Rng(`mark-stain:${seed}`);
      const c = s / 2;
      const lobes = rng.int(7, 10);
      g.beginPath();
      for (let i = 0; i <= lobes * 4; i++) {
        const a = (i / (lobes * 4)) * Math.PI * 2;
        const r = s * (0.22 + 0.06 * Math.sin(a * lobes + seed) + rng.range(-0.015, 0.015));
        const [x, y] = [c + Math.cos(a) * r, c + Math.sin(a) * r * 0.8];
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.closePath();
      const pool = g.createRadialGradient(c, c, 0, c, c, s * 0.3);
      pool.addColorStop(0, 'rgba(255,255,255,0.85)');
      pool.addColorStop(0.8, 'rgba(235,235,235,0.75)');
      pool.addColorStop(1, 'rgba(200,200,200,0.55)');
      g.fillStyle = pool;
      g.fill();
      for (let i = 0; i < 9; i++) {
        const a = rng.range(0, Math.PI * 2);
        const d = s * rng.range(0.28, 0.44);
        const r = s * rng.range(0.012, 0.035);
        g.beginPath();
        g.arc(c + Math.cos(a) * d, c + Math.sin(a) * d * 0.8, r, 0, Math.PI * 2);
        g.fillStyle = `rgba(240,240,240,${rng.range(0.5, 0.8)})`;
        g.fill();
      }
    },
  };
}

/** Ground split by a heavy fall: branching cracks from a crushed centre. */
function cracks(seed: number): SpriteSpec {
  return {
    size: SIZE,
    paint: (g: Ctx, s: number) => {
      const rng = new Rng(`mark-cracks:${seed}`);
      const c = s / 2;
      const crush = g.createRadialGradient(c, c, 0, c, c, s * 0.16);
      crush.addColorStop(0, 'rgba(60,60,60,0.7)');
      crush.addColorStop(1, 'rgba(60,60,60,0)');
      g.fillStyle = crush;
      g.fillRect(0, 0, s, s);
      g.lineCap = 'round';
      g.lineJoin = 'round';
      const branch = (
        x: number,
        y: number,
        a: number,
        len: number,
        width: number,
        depth: number,
      ) => {
        let [px, py] = [x, y];
        const steps = 4;
        g.beginPath();
        g.moveTo(px, py);
        for (let i = 0; i < steps; i++) {
          a += rng.range(-0.45, 0.45);
          px += (Math.cos(a) * len) / steps;
          py += (Math.sin(a) * len) / steps;
          g.lineTo(px, py);
        }
        g.strokeStyle = 'rgba(40,40,40,0.9)';
        g.lineWidth = width;
        g.stroke();
        if (depth > 0 && rng.chance(0.8))
          branch(px, py, a + rng.range(-0.9, 0.9), len * 0.55, width * 0.6, depth - 1);
        if (depth > 0 && rng.chance(0.5))
          branch(px, py, a + rng.range(-0.6, 0.6), len * 0.5, width * 0.55, depth - 1);
      };
      const arms = rng.int(5, 7);
      for (let i = 0; i < arms; i++) {
        const a = (i / arms) * Math.PI * 2 + rng.range(-0.3, 0.3);
        branch(c, c, a, s * rng.range(0.2, 0.3), s * 0.028, 2);
      }
    },
  };
}

const PAINTERS: Record<MarkKind, (seed: number) => SpriteSpec> = { scorch, stain, cracks };

export const MARKS: Record<string, SpriteSpec> = Object.fromEntries(
  MARK_KINDS.flatMap((kind) =>
    Array.from({ length: MARK_VARIANTS }, (_, v) => [markKey(kind, v), PAINTERS[kind](v + 1)]),
  ),
);
