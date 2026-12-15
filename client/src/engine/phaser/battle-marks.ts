import { Rng } from '../core/rng';
import { MarkKind, MARK_VARIANTS } from '../art/marks';
import { SimEvent } from '../sim/types';
import { GraphicsQuality } from '../session';

/**
 * The marks a fight leaves on the ground (spec: visual-atmosphere / battle marks; first-person-view / light and colour
 * in first person). Kept by the arena scene for both views, so marks stay when the player switches view. View-only:
 * the simulation never sees them (D5); their sizes, turns and variants come from their own stream, seeded by the
 * arena, never from the run's.
 */

/** How many marks may lie at once, by graphics quality; the oldest go first. */
export const MARK_CAP: Readonly<Record<GraphicsQuality, number>> = {
  low: 24,
  medium: 64,
  high: 128,
};
/** Seconds a mark lies, the last `MARK_FADE` of them fading out. */
export const MARK_LIFE = 30;
export const MARK_FADE = 8;

/** A scorch's colour: soot. */
const SOOT = 0x16120e;
/** Cracks: deep shadow in the split ground. */
const CRACK = 0x0c0a08;
/** A slain monster's stain is its colour, darkened and dulled so it never competes with a living figure. */
const STAIN_DARKEN = 0.45;
const STAIN_DULL = 0.35;
/** World px across a slain monster's stain; an elite's and a boss's are larger. */
const STAIN_SIZE = 46;

export interface Mark {
  x: number;
  y: number;
  kind: MarkKind;
  variant: number;
  /** World px across. */
  size: number;
  rotation: number;
  tint: number;
  /** 0–1, how strongly it is drawn when fresh. */
  strength: number;
  /** Run time (s) it was made. */
  born: number;
}

export class BattleMarks {
  /** Oldest first; at most `cap` (≤ 128), so dropping from the front is cheap. */
  private readonly marks: Mark[] = [];
  private cap = MARK_CAP.medium;
  private rng: Rng;
  /** Run time in seconds; marks age only while the run plays. */
  private clock = 0;
  /** Bumped whenever the set of marks changes, so views can skip work when nothing did. */
  revision = 0;

  constructor(private seed: string | number) {
    this.rng = new Rng(`battle-marks:${seed}`);
  }

  get count(): number {
    return this.marks.length;
  }

  get time(): number {
    return this.clock;
  }

  setQuality(quality: GraphicsQuality): void {
    const cap = MARK_CAP[quality];
    if (cap === this.cap) return;
    this.cap = cap;
    // Keep the newest `cap` marks.
    if (this.marks.length > cap) this.marks.splice(0, this.marks.length - cap);
    this.revision++;
  }

  /** A new realm (an endless run's next arena) starts with clean ground. */
  reset(seed: string | number): void {
    this.seed = seed;
    this.rng = new Rng(`battle-marks:${seed}`);
    this.marks.length = 0;
    this.revision++;
  }

  /** Ages the marks by `dt` seconds of play and drops the expired ones. */
  advance(dt: number): void {
    if (dt <= 0) return;
    this.clock += dt;
    let expired = 0;
    while (expired < this.marks.length && this.clock - this.marks[expired].born >= MARK_LIFE)
      expired++;
    if (expired > 0) {
      this.marks.splice(0, expired);
      this.revision++;
    }
  }

  /** How strongly a mark is drawn now: full while fresh, fading out over its last `MARK_FADE` seconds. */
  alpha(mark: Mark): number {
    const left = MARK_LIFE - (this.clock - mark.born);
    return mark.strength * Math.max(0, Math.min(1, left / MARK_FADE));
  }

  /** Every mark, oldest first. */
  forEach(fn: (mark: Mark) => void): void {
    for (const m of this.marks) fn(m);
  }

  /** Turns a simulation event into marks; events that mark nothing are ignored. */
  handle(event: SimEvent): void {
    switch (event.type) {
      case 'attack': {
        const { element, behavior } = event;
        if (element !== 'lightning' && element !== 'fire') return;
        if (behavior === 'strike')
          this.add('scorch', event.x, event.y, event.radius * 1.6, SOOT, 0.8);
        else if (element === 'fire' && behavior === 'nova')
          this.add('scorch', event.x, event.y, Math.min(event.radius, 140) * 1.2, SOOT, 0.55);
        else if (element === 'fire' && behavior === 'sweep') {
          // The arc's heart, two thirds of the way out.
          const d = event.radius * 0.66;
          const [x, y] = [event.x + Math.cos(event.angle) * d, event.y + Math.sin(event.angle) * d];
          this.add('scorch', x, y, event.radius * 0.7, SOOT, 0.5);
        }
        return;
      }
      case 'kill': {
        const scale = event.boss ? 3 : event.elite ? 1.6 : 1;
        this.add('stain', event.x, event.y, STAIN_SIZE * scale, stainTint(event.color), 0.7);
        if (event.boss || event.elite)
          this.add('cracks', event.x, event.y, STAIN_SIZE * scale * 1.5, CRACK, 0.85);
        return;
      }
      case 'realmEntered':
        this.reset(`${this.seed}:${event.realmId}:${event.depth}`);
        return;
      default:
        return;
    }
  }

  private add(
    kind: MarkKind,
    x: number,
    y: number,
    size: number,
    tint: number,
    strength: number,
  ): void {
    const rng = this.rng;
    const mark: Mark = {
      x,
      y,
      kind,
      variant: rng.int(0, MARK_VARIANTS - 1),
      size: size * rng.range(0.85, 1.15),
      rotation: rng.range(0, Math.PI * 2),
      tint,
      strength,
      born: this.clock,
    };
    this.marks.push(mark);
    // Over the cap: the oldest goes first (spec: LL-12).
    if (this.marks.length > this.cap) this.marks.shift();
    this.revision++;
  }
}

function stainTint(color: number): number {
  const r = (color >> 16) & 0xff;
  const g = (color >> 8) & 0xff;
  const b = color & 0xff;
  const grey = (r + g + b) / 3;
  const ch = (v: number) => Math.round((v + (grey - v) * STAIN_DULL) * STAIN_DARKEN);
  return (ch(r) << 16) | (ch(g) << 8) | ch(b);
}
