import { Element } from '../../data/types';
import { SimEvent } from '../../sim/types';
import { WorldFrame } from '../../sim/world-frame';
import { LightSink } from '../atmosphere';
import { Decals } from './decals';
import { Feedback } from './feedback';

/**
 * Combat feedback in first person (spec: first-person-view / combat feedback): the top-down `Effects` turned to
 * three dimensions. The same simulation events make rings and arcs on the ground, lightning through the air, sparks
 * and dust, lights and floating numbers; nothing here changes the run (D7).
 */

const ELEMENT_COLOR: Record<Element, number> = {
  lightning: 0xfff27a,
  fire: 0xff8a3d,
  physical: 0xf2efe6,
  shadow: 0xc49bff,
};
/** The Director's colours (effects.ts): violet for threats, pale gold for blessings. */
const OMEN = 0xb07cff;
const BLESSING = 0xfff0c0;
const DASH_STREAK = 150;
/** Lightning hangs at about a figure's chest; a strike falls from this high. */
const CHEST = 24;
const SKY = 420;
/** Rings and arcs are drawn this much wider than top-down: seen at a slant, they would be too thin. */
const WIDE = 1.5;
/** Bolts thin out within this distance of the eye (world px). */
const NEAR_BOLT = 160;
const MAX_TRANSIENTS = 120;
const MAX_PARTICLES = 500;
const MAX_LABELS = 60;
const GRAVITY = 420;

type Kind = 'nova' | 'sweep' | 'chain' | 'strike' | 'impact' | 'burst' | 'streak';

interface Transient {
  kind: Kind;
  x: number;
  y: number;
  radius: number;
  angle: number;
  arc: number;
  color: number;
  points?: readonly number[];
  age: number;
  ttl: number;
  seed: number;
}

interface Particle {
  glow: boolean;
  x: number;
  y: number;
  h: number;
  vx: number;
  vy: number;
  vh: number;
  age: number;
  ttl: number;
  size: number;
  color: number;
}

/** A floating number or word over the world, drawn by the overlay where it stands on screen. */
export interface Label {
  x: number;
  y: number;
  h: number;
  vh: number;
  life: number;
  ttl: number;
  text: string;
  color: string;
  scale: number;
}

/** Where the effects are drawn: additive shapes, lights, and billboards for sparks and dust. */
export interface EffectsTarget {
  readonly fx: Decals;
  readonly lights: LightSink;
  /** The eye in three.js axes (x, height, world y): bolts turn to face it. */
  readonly eye: { readonly x: number; readonly y: number; readonly z: number };
  spark(x: number, y: number, h: number, size: number, color: number, alpha: number): void;
  puff(x: number, y: number, h: number, size: number, color: number, alpha: number): void;
}

export class CombatEffects {
  private readonly transients: Transient[] = [];
  private readonly particles: Particle[] = [];
  private readonly free: Particle[] = [];
  readonly labels: Label[] = [];
  private seed = 1;
  /** Seconds left of the red edge after the local god is hurt, and of a full-screen flash. */
  hurt = 0;
  flash = 0;
  flashColor = 0xffe496;
  damageNumbers = true;
  particleScale = 1;
  /** The hit markers and wound marks round the crosshair and on the edge (spec: FP-25, FP-65 to FP-69). */
  readonly feedback = new Feedback();

  /** Turns a simulation event into effects (effects.ts `handle`). */
  handle(event: SimEvent, world: WorldFrame, localIds: readonly number[]): void {
    this.feedback.handle(event, world, localIds);
    switch (event.type) {
      case 'hit':
        if (this.damageNumbers) this.number(event);
        if (event.crit) this.burst(true, event.x, event.y, 4, ELEMENT_COLOR[event.element]);
        return;
      case 'featureSprung':
        if (event.kind === 'column') this.burst(false, event.x, event.y, 10, 0xd8d0bf);
        else this.burst(true, event.x, event.y, 14, 0xffb04a);
        return;
      case 'propBroken':
        this.burst(false, event.x, event.y, 8, event.color);
        this.burst(true, event.x, event.y, 6, event.color);
        return;
      case 'kill':
        this.burst(false, event.x, event.y, event.boss ? 40 : event.elite ? 18 : 6, event.color);
        if (event.elite || event.boss) this.burst(true, event.x, event.y, 30, 0xffd34d);
        return;
      case 'attack':
        this.attack(event);
        return;
      case 'levelUp':
        // The level is shared: every living god glows.
        for (const p of world.players)
          if (p.alive && !p.left) this.ring(p.x, p.y, 140, 0x8fe8ff, 0.5, 20);
        return;
      case 'gateOpened':
        this.ring(event.x, event.y, 220, 0xffd27a, 0.8, 50);
        return;
      case 'splash':
        if (this.transients.length >= 90) return;
        this.add({
          kind: 'burst',
          x: event.x,
          y: event.y,
          radius: event.radius,
          color: event.color,
          ttl: 0.3,
        });
        return;
      case 'fusionTaken':
        this.ring(
          event.x,
          event.y,
          140 * event.tier,
          0xffd98a,
          0.6 + 0.25 * event.tier,
          30 * event.tier,
        );
        // The crown of the tree: a golden flash over the screen, as top-down.
        if (event.tier >= 3) this.screenFlash(0xffe496, 0.5);
        return;
      case 'gathered':
        this.ring(event.x, event.y, 320, 0x7fe8d0, 0.9, 36);
        return;
      case 'playerRevived':
        this.ring(event.x, event.y, 260, 0xff8a3d, 0.6, 40);
        return;
      case 'merchantArrived':
        this.ring(event.x, event.y, 120, 0xffc870, 0.7, 30);
        return;
      case 'playerHurt':
        // Only this screen's own god's wounds (spec: first-person-view / FP-25).
        if (localIds.includes(event.playerId)) this.hurt = 0.45;
        return;
      case 'dash':
        this.add({
          kind: 'streak',
          x: event.x,
          y: event.y,
          radius: DASH_STREAK,
          angle: Math.atan2(event.dy, event.dx),
          color: 0xe8dcb4,
          ttl: 0.32,
        });
        this.burst(false, event.x, event.y, 8, 0xb9ab92);
        return;
      case 'perfectDodge':
        this.label(event.x, event.y, 60, 'Perfect dodge!', '#ffe680', 1.5, 1.2, 40);
        this.ring(event.x, event.y, 150, 0xfff0a0, 0.5, 26);
        return;
      case 'partFell':
        this.add({ kind: 'impact', x: event.x, y: event.y, radius: 60, color: 0xffd27a, ttl: 0.4 });
        this.burst(false, event.x, event.y, 20, 0x5a7a4a);
        return;
      case 'partGrew':
        this.burst(false, event.x, event.y, 14, 0x3a5a3a);
        return;
      case 'wallsRose':
        this.burst(false, event.x, event.y, 30, 0x9a8a6a);
        return;
      case 'hazardResolved':
        if (event.shape === 'circle') {
          this.add({
            kind: 'impact',
            x: event.x,
            y: event.y,
            radius: event.radius,
            color: 0xffb070,
            ttl: 0.35,
          });
          this.burst(false, event.x, event.y, 14, 0x9e8f7e);
        }
        return;
      case 'pickup':
        if (event.kind === 'chest') this.burst(true, event.x, event.y, 24, 0xffd34d);
        return;
      case 'encounter':
        if (event.phase === 'telegraph' && (event.x || event.y))
          this.ring(event.x, event.y, 160, OMEN, 0.7, 24);
        return;
      case 'escaped':
        this.label(event.x, event.y, 50, 'Escaped', '#d9b8ff', 1.3, 1.2, 36);
        this.burst(false, event.x, event.y, 30, OMEN);
        return;
      case 'blessed':
        this.ring(event.x, event.y, 130, BLESSING, 0.6, 26);
        return;
      default:
        return;
    }
  }

  /** A full-screen flash (the crown of a fusion tree). */
  screenFlash(color: number, seconds: number): void {
    this.flashColor = color;
    this.flash = seconds;
  }

  private attack(e: Extract<SimEvent, { type: 'attack' }>): void {
    const base = { x: e.x, y: e.y, radius: e.radius, angle: e.angle, arc: e.arc, color: e.color };
    switch (e.behavior) {
      case 'nova':
        this.add({ ...base, kind: 'nova', ttl: 0.35 });
        this.burst(false, e.x, e.y, 10, 0xc9b28a);
        return;
      case 'sweep':
        this.add({ ...base, kind: 'sweep', ttl: 0.22 });
        return;
      case 'chain':
        this.add({ ...base, kind: 'chain', points: e.points, ttl: 0.18 });
        if (e.points)
          for (let i = 2; i < e.points.length; i += 2)
            this.burst(true, e.points[i], e.points[i + 1], 5, e.color, CHEST);
        return;
      case 'strike':
        this.add({ ...base, kind: 'strike', ttl: 0.3 });
        this.burst(true, e.x, e.y, 10, e.color);
        return;
      default:
        return;
    }
  }

  /** A widening ring and sparks: the top-down view's `burst` transient. */
  private ring(
    x: number,
    y: number,
    radius: number,
    color: number,
    ttl: number,
    sparks: number,
  ): void {
    this.add({ kind: 'burst', x, y, radius, color, ttl });
    this.burst(true, x, y, sparks, color);
  }

  private add(
    t: Omit<Transient, 'age' | 'seed' | 'angle' | 'arc'> & { angle?: number; arc?: number },
  ): void {
    if (this.transients.length >= MAX_TRANSIENTS) this.transients.shift();
    this.transients.push({ angle: 0, arc: 0, ...t, age: 0, seed: this.seed++ });
  }

  /** A cheap repeatable random in [0, 1): views need no seeded streams, but nothing here may use the rules' (D5). */
  private random(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return (this.seed - 1) / 2147483646;
  }

  /** Sparks (glowing, falling) or dust (soft, rising and spreading) bursting out from a place. */
  private burst(glow: boolean, x: number, y: number, count: number, color: number, h = 0): void {
    const n = Math.max(1, Math.round(count * this.particleScale));
    for (let i = 0; i < n; i++) {
      if (this.particles.length >= MAX_PARTICLES) return;
      const p = this.free.pop() ?? ({} as Particle);
      const angle = this.random() * Math.PI * 2;
      const speed = glow ? 70 + 160 * this.random() : 20 + 90 * this.random();
      p.glow = glow;
      p.x = x;
      p.y = y;
      p.h = h + (glow ? 14 : 6);
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.vh = glow ? 60 + 140 * this.random() : 10 + 30 * this.random();
      p.age = 0;
      p.ttl = glow ? 0.32 + 0.15 * this.random() : 0.48 + 0.2 * this.random();
      p.size = glow ? 9 : 26;
      p.color = color;
      this.particles.push(p);
    }
  }

  private number(e: Extract<SimEvent, { type: 'hit' }>): void {
    // A shielded part takes no damage: it says so.
    if (e.amount <= 0) {
      this.label(e.x, e.y, 44, 'shielded', '#b8b8b8', 0.8, 0.5, 30);
      return;
    }
    const color = e.crit
      ? '#ffe14d'
      : e.element === 'fire'
        ? '#ffc29a'
        : e.element === 'shadow'
          ? '#e2ccff'
          : '#ffffff';
    this.label(
      e.x,
      e.y,
      44,
      String(Math.max(1, Math.round(e.amount))),
      color,
      e.crit ? 1.45 : 1,
      e.crit ? 0.8 : 0.6,
      e.crit ? 70 : 52,
    );
  }

  private label(
    x: number,
    y: number,
    h: number,
    text: string,
    color: string,
    scale: number,
    ttl: number,
    vh: number,
  ): void {
    const reused = this.labels.length >= MAX_LABELS ? this.labels.shift() : undefined;
    const l = reused ?? ({} as Label);
    // A little to one side or the other, so numbers in a row do not stack.
    l.x = x + ((this.seed++ % 7) - 3) * 3;
    l.y = y;
    l.h = h;
    l.vh = vh;
    l.life = ttl;
    l.ttl = ttl;
    l.text = text;
    l.color = color;
    l.scale = scale;
    this.labels.push(l);
  }

  /** Ages everything by `dt` seconds (0 while paused: the effects hold, as top-down). */
  update(dt: number): void {
    this.feedback.update(dt);
    this.hurt = Math.max(0, this.hurt - dt);
    this.flash = Math.max(0, this.flash - dt);
    for (let i = this.labels.length - 1; i >= 0; i--) {
      const l = this.labels[i];
      l.life -= dt;
      l.h += l.vh * dt;
      l.vh *= Math.pow(0.92, dt * 60);
      if (l.life <= 0) this.labels.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.ttl) {
        this.free.push(p);
        this.particles[i] = this.particles[this.particles.length - 1];
        this.particles.pop();
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.h = Math.max(1, p.h + p.vh * dt);
      if (p.glow) p.vh -= GRAVITY * dt;
      else {
        p.vx *= Math.pow(0.1, dt);
        p.vy *= Math.pow(0.1, dt);
      }
    }
    for (let i = this.transients.length - 1; i >= 0; i--) {
      const t = this.transients[i];
      t.age += dt;
      if (t.age >= t.ttl) this.transients.splice(i, 1);
    }
  }

  draw(to: EffectsTarget): void {
    const fx = to.fx;
    for (const t of this.transients) {
      const k = t.age / t.ttl;
      const fade = 1 - k;
      this.light(t, fade, to.lights);
      switch (t.kind) {
        case 'nova':
        case 'burst':
          fx.fill(t.color, 0.8 * fade).ring(
            t.x,
            t.y,
            t.radius * (0.3 + 0.7 * Math.sqrt(k)),
            (10 * fade + 2) * WIDE,
          );
          break;
        case 'impact':
          fx.fill(t.color, 0.35 * fade).circle(t.x, t.y, t.radius);
          fx.fill(0xffffff, 0.6 * fade).ring(
            t.x,
            t.y,
            t.radius * (0.8 + 0.3 * k),
            (6 * fade + 1) * WIDE,
          );
          break;
        case 'sweep': {
          const sweep = t.arc * Math.min(1, k * 2.2);
          const start = t.angle - t.arc / 2;
          fx.fill(t.color, 0.75 * fade).band(
            t.x,
            t.y,
            t.radius * 0.9,
            (14 * fade + 2) * WIDE,
            start,
            sweep,
          );
          fx.fill(0xffffff, 0.6 * fade).band(t.x, t.y, t.radius * 0.97, 4 * WIDE, start, sweep);
          break;
        }
        case 'streak': {
          const dx = Math.cos(t.angle);
          const dy = Math.sin(t.angle);
          const reach = t.radius * Math.min(1, k * 4);
          for (let s = 0; s < 4; s++) {
            const a = s / 4;
            const b = (s + 1) / 4;
            fx.fill(t.color, 0.12 + 0.4 * b * fade).line(
              t.x + dx * reach * a,
              t.y + dy * reach * a,
              t.x + dx * reach * b,
              t.y + dy * reach * b,
              (4 + 14 * b * fade) * WIDE,
            );
          }
          break;
        }
        case 'chain':
          if (t.points) {
            const pts: number[] = [];
            for (let i = 0; i < t.points.length; i += 2)
              pts.push(t.points[i], t.points[i + 1], CHEST);
            this.lightning(to, pts, t.color, fade, t.seed);
          }
          break;
        case 'strike':
          this.lightning(to, [t.x + 20, t.y, SKY, t.x, t.y, 0], t.color, fade, t.seed);
          fx.fill(t.color, 0.35 * fade).circle(t.x, t.y, t.radius * (0.6 + 0.4 * k));
          break;
      }
    }
    for (const p of this.particles) {
      const fade = 1 - p.age / p.ttl;
      if (p.glow) to.spark(p.x, p.y, p.h, p.size * (0.3 + 0.7 * fade), p.color, fade);
      else to.puff(p.x, p.y, p.h, p.size * (1.4 - fade), p.color, 0.75 * fade);
    }
  }

  /** Jagged bolts through `points` (x, y, height triples), a wide coloured one under a thin white one. */
  private lightning(
    to: EffectsTarget,
    points: readonly number[],
    color: number,
    alpha: number,
    seed: number,
  ): void {
    for (const [width, c, a] of [
      [9, color, 0.45 * alpha],
      [3, 0xffffff, alpha],
    ] as const) {
      to.fx.fill(c, a);
      for (let i = 3; i < points.length; i += 3) {
        const [x0, y0, h0] = [points[i - 3], points[i - 2], points[i - 1]];
        const [x1, y1, h1] = [points[i], points[i + 1], points[i + 2]];
        let px = x0;
        let py = y0;
        let ph = h0;
        const segments = 5;
        for (let s = 1; s <= segments; s++) {
          const f = s / segments;
          // The same jitter as top-down: fixed per bolt, so it does not flicker between frames.
          const j =
            s === segments
              ? 0
              : (((seed * 9301 + i * 49297 + s * 233) % 233280) / 233280 - 0.5) * 26;
          const nx = x0 + (x1 - x0) * f + j;
          const ny = y0 + (y1 - y0) * f + j * 0.4;
          const nh = h0 + (h1 - h0) * f - j * 0.6;
          // Thinner close to the eye: a bolt from the god's own hand would otherwise fill the screen.
          const near = Math.hypot((px + nx) / 2 - to.eye.x, (py + ny) / 2 - to.eye.z);
          const w = width * Math.min(1, Math.max(0.2, near / NEAR_BOLT));
          to.fx.beam(px, py, ph, nx, ny, nh, w, to.eye);
          px = nx;
          py = ny;
          ph = nh;
        }
      }
    }
  }

  /** Attacks light the night as they happen (effects.ts `light`). */
  private light(t: Transient, fade: number, lights: LightSink): void {
    switch (t.kind) {
      case 'strike':
        lights.add(t.x, t.y, Math.max(260, t.radius * 3.5), 0xdcefff, fade * 1.2, 6);
        return;
      case 'chain':
        if (t.points)
          for (let i = 2; i < t.points.length; i += 2)
            lights.add(t.points[i], t.points[i + 1], 150, t.color, fade, 4);
        return;
      case 'nova':
      case 'burst':
        lights.add(t.x, t.y, t.radius * 1.5, t.color, fade * 0.8, 4);
        return;
      case 'sweep':
        lights.add(
          t.x + Math.cos(t.angle) * t.radius * 0.6,
          t.y + Math.sin(t.angle) * t.radius * 0.6,
          t.radius * 1.3,
          t.color,
          fade * 0.7,
          3,
        );
        return;
      case 'impact':
        lights.add(t.x, t.y, t.radius * 1.6, 0xff9a4a, fade, 4);
        return;
    }
  }

  clear(): void {
    this.transients.length = 0;
    for (const p of this.particles) this.free.push(p);
    this.particles.length = 0;
    this.labels.length = 0;
    this.hurt = 0;
    this.flash = 0;
    this.feedback.clear();
  }
}
