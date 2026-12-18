import { minimapMarks, minimapScale, paintMinimapBase, SEAT_COLORS } from '../../art/minimap';
import { ArenaData } from '../../maps/generate-arena';
import { WorldFrame } from '../../sim/world-frame';
import { markerPosition, ThreatMarker } from './threat-markers';

/** The minimap's size, margin and place: the top-down minimap's (minimap.ts), so the HUD's plaques fit around it. */
const MAP_SIZE = 172;
const MAP_MARGIN = 16;
const MAP_TOP = 12;
const MAP_RESOLUTION = 2;
/**
 * Milliseconds between redraws of the minimap's marks, as often as the top-down HUD's minimap (10 Hz): a horde is hundreds
 * of dots, and drawing them every frame cost more than the rest of the overlay (spec: first-person-view / FP-70). The
 * god's arrow and the view's cone still follow every frame.
 */
const MARKS_EVERY = 100;
/** Markers keep this far from the screen's edges (CSS px). */
const INSET = 34;
/** A wound's crescent: the circle it is cut from and half its span (radians). */
const WOUND_RADIUS = 64;
const WOUND_SPAN = 0.5;
/** How far the wound's red glow leans away from the blow's side (share of the screen). */
const SIDE_SHIFT = 0.28;
const css = (color: number, alpha = 1) =>
  `rgba(${(color >> 16) & 0xff},${(color >> 8) & 0xff},${color & 0xff},${alpha})`;

export interface OverlayFrame {
  readonly world: WorldFrame;
  readonly localId: number;
  /** The god's position and the view's direction and half field of view (world radians). */
  readonly x: number;
  readonly y: number;
  readonly yaw: number;
  readonly halfFov: number;
  readonly markers: readonly ThreatMarker[];
  /** Ask the player to click into the view to look around. */
  readonly hint: boolean;
  readonly time: number;
  /** Health bars and floating numbers where they stand on screen this frame. */
  readonly bars: readonly ScreenBar[];
  readonly labels: readonly ScreenLabel[];
  /** 0–1: the red edge of a wound, and a full-screen flash in `flashColor`. */
  readonly hurt: number;
  /** Where the newest wound came from (angle from the view's direction, as markers), if it has a side. */
  readonly hurtSide: number | undefined;
  /** Wounds' marks on the edge: angle from the view's direction, and 0–1 how strongly to draw it. */
  readonly wounds: readonly WoundMark[];
  /** 0–1: the hit ticks round the crosshair (gold when critical), and the kill pulse. */
  readonly hit: number;
  readonly crit: boolean;
  readonly kill: number;
  /** Weapons aim where the view looks (the crosshair shows notches), and a monster in reach stands in the cone. */
  readonly aimed: boolean;
  readonly lit: boolean;
  readonly flash: number;
  readonly flashColor: number;
}

/** A wound's mark on the screen's edge (spec: first-person-view / FP-25, FP-68). */
export interface WoundMark {
  readonly angle: number;
  readonly strength: number;
}

/** A health bar on screen (CSS px): centre, width, height, the share of health left and its colour. */
export interface ScreenBar {
  x: number;
  y: number;
  width: number;
  height: number;
  fill: number;
  color: number;
}

/** A floating number or word on screen (CSS px). */
export interface ScreenLabel {
  x: number;
  y: number;
  size: number;
  text: string;
  color: string;
  alpha: number;
}

/**
 * What the first-person view draws flat over the 3D picture (spec: first-person-view / threat awareness, combat
 * feedback): health bars and damage numbers over the figures, the red edge of a wound, the crosshair, threat markers
 * on the screen's edges, the minimap with the view's direction, and the click hint.
 */
export class Overlay {
  readonly canvas: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D;
  private readonly map: HTMLCanvasElement;
  private readonly marks: HTMLCanvasElement;
  private readonly mg: CanvasRenderingContext2D | null;
  private marksAt = -Infinity;
  private readonly markerGroups = new Map<number, ThreatMarker[]>();
  private readonly k: number;
  private readonly ox: number;
  private readonly oy: number;
  private width = 0;
  private height = 0;

  constructor(arena: ArenaData, ground: HTMLCanvasElement) {
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    this.g = this.canvas.getContext('2d') as CanvasRenderingContext2D;
    this.map = document.createElement('canvas');
    this.map.width = this.map.height = MAP_SIZE * MAP_RESOLUTION;
    const m = this.map.getContext('2d');
    if (m) paintMinimapBase(m, MAP_SIZE * MAP_RESOLUTION, arena, ground);
    this.marks = document.createElement('canvas');
    this.marks.width = this.marks.height = MAP_SIZE * MAP_RESOLUTION;
    this.mg = this.marks.getContext('2d');
    ({ k: this.k, ox: this.ox, oy: this.oy } = minimapScale(arena, MAP_SIZE));
  }

  resize(width: number, height: number, ratio: number): void {
    this.width = width;
    this.height = height;
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.g.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  draw(f: OverlayFrame): void {
    const g = this.g;
    g.clearRect(0, 0, this.width, this.height);
    for (const b of f.bars) this.bar(b);
    this.labels(f.labels);
    if (f.hurt > 0) this.hurtEdge(f.hurt, f.hurtSide);
    for (const w of f.wounds) this.wound(w);
    this.crosshair(f.aimed, f.lit);
    if (f.hit > 0 || f.kill > 0) this.hitMarker(f.hit, f.crit, f.kill);
    this.markers(f.markers, f.time);
    this.minimap(f);
    if (f.hint) this.hint();
    if (f.flash > 0) {
      g.fillStyle = css(f.flashColor, 0.6 * f.flash);
      g.fillRect(0, 0, this.width, this.height);
    }
  }

  private bar(b: ScreenBar): void {
    const g = this.g;
    const x = Math.round(b.x - b.width / 2);
    const y = Math.round(b.y);
    g.fillStyle = 'rgba(0,0,0,0.7)';
    g.fillRect(x - 1, y - 1, Math.round(b.width) + 2, Math.round(b.height) + 2);
    g.fillStyle = css(b.color);
    g.fillRect(x, y, Math.round(b.width * Math.max(0, Math.min(1, b.fill))), Math.round(b.height));
  }

  /** Bold serif numbers with a dark edge, as the top-down damage numbers. */
  private labels(labels: readonly ScreenLabel[]): void {
    if (labels.length === 0) return;
    const g = this.g;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.strokeStyle = '#000000';
    for (const l of labels) {
      g.globalAlpha = l.alpha;
      g.font = `bold ${Math.round(l.size)}px Georgia, serif`;
      g.lineWidth = Math.max(2, l.size * 0.2);
      g.strokeText(l.text, l.x, l.y);
      g.fillStyle = l.color;
      g.fillText(l.text, l.x, l.y);
    }
    g.globalAlpha = 1;
  }

  /**
   * The screen's edge flushes red when the god is hurt (spec: first-person-view / FP-25): the glow's centre moves away
   * from the side the blow came from, so that side's edge is the reddest.
   */
  private hurtEdge(k: number, side: number | undefined): void {
    const g = this.g;
    const w = this.width;
    const h = this.height;
    const cx = side === undefined ? w / 2 : w / 2 - Math.sin(side) * w * SIDE_SHIFT;
    const cy = side === undefined ? h / 2 : h / 2 + Math.cos(side) * h * SIDE_SHIFT;
    const glow = g.createRadialGradient(cx, cy, Math.min(w, h) * 0.3, cx, cy, Math.hypot(w, h) / 2);
    glow.addColorStop(0, 'rgba(200,20,10,0)');
    glow.addColorStop(1, `rgba(200,20,10,${0.6 * k})`);
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
  }

  /** A red crescent on the edge, bulging outward toward where the blow came from (spec: FP-25, FP-68). */
  private wound(m: WoundMark): void {
    const g = this.g;
    const at = markerPosition(m.angle, this.width, this.height, INSET + 8);
    g.save();
    g.translate(at.x, at.y);
    g.rotate(m.angle);
    g.lineCap = 'round';
    g.beginPath();
    g.arc(0, WOUND_RADIUS, WOUND_RADIUS, -Math.PI / 2 - WOUND_SPAN, -Math.PI / 2 + WOUND_SPAN);
    g.strokeStyle = `rgba(0,0,0,${0.5 * m.strength})`;
    g.lineWidth = 11;
    g.stroke();
    g.strokeStyle = `rgba(235,40,24,${0.95 * m.strength})`;
    g.lineWidth = 7;
    g.stroke();
    g.restore();
  }

  /**
   * Ticks round the crosshair when the god's hit lands, gold for a critical one, and a wider red-gold pulse for a kill
   * (spec: first-person-view / FP-65, FP-66).
   */
  private hitMarker(hit: number, crit: boolean, kill: number): void {
    const g = this.g;
    const x = this.width / 2;
    const y = this.height / 2;
    // Full strength for most of their short life, then a quick fade: a glance is enough to see them.
    const k = Math.min(1, Math.max(hit, kill) * 2.5);
    // A kill's ticks stand out further.
    const inner = 9 + 3 * kill;
    const outer = inner + 9 + 3 * kill;
    g.lineCap = 'round';
    for (const [color, width] of [
      ['rgba(0,0,0,' + 0.7 * k + ')', 5],
      [
        kill > 0
          ? `rgba(255,96,64,${k})`
          : crit
            ? `rgba(255,210,77,${k})`
            : `rgba(255,255,255,${k})`,
        2.5,
      ],
    ] as const) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + (i * Math.PI) / 2;
        g.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner);
        g.lineTo(x + Math.cos(a) * outer, y + Math.sin(a) * outer);
      }
      g.stroke();
    }
    if (kill > 0) {
      g.strokeStyle = `rgba(255,120,60,${0.8 * kill})`;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y, 12 + 14 * (1 - kill), 0, Math.PI * 2);
      g.stroke();
    }
  }

  /**
   * A ring and a dot; aiming where the view looks adds four notches, gold while a monster in reach stands in the aim
   * cone (spec: first-person-view / FP-60).
   */
  private crosshair(aimed: boolean, lit: boolean): void {
    const g = this.g;
    const x = this.width / 2;
    const y = this.height / 2;
    if (aimed) {
      g.lineCap = 'butt';
      for (const [color, width] of [
        ['rgba(0,0,0,0.55)', 4],
        [lit ? 'rgba(255,200,72,1)' : 'rgba(255,226,160,0.6)', 2],
      ] as const) {
        g.strokeStyle = color;
        g.lineWidth = width;
        g.beginPath();
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          g.moveTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10);
          g.lineTo(x + Math.cos(a) * (lit ? 16 : 14), y + Math.sin(a) * (lit ? 16 : 14));
        }
        g.stroke();
      }
    }
    g.strokeStyle = 'rgba(0,0,0,0.55)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(x, y, 7, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = 'rgba(255,226,160,0.85)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(x, y, 7, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = 'rgba(255,226,160,0.9)';
    g.fillRect(x - 1, y - 1, 2, 2);
  }

  /** A chevron on the edge, pointing out toward the threat. */
  /**
   * The threat markers. Markers of one colour and strength share one path, drawn with one stroke and one fill: a horde
   * all round makes dozens, and a save, turn and restore for each cost more than the rest of the overlay (spec:
   * first-person-view / FP-70). Monsters' strengths are rounded to eighths for that (under 4% of opacity).
   */
  private markers(markers: readonly ThreatMarker[], time: number): void {
    const groups = this.markerGroups;
    groups.clear();
    for (const m of markers) {
      const strength = m.kind === 'monster' ? Math.round(m.strength * 8) / 8 : m.strength;
      // Monsters first, then missiles, then the boss: the order they were always drawn in.
      const key = (m.kind === 'monster' ? 0 : m.kind === 'missile' ? 100 : 200) + strength * 8;
      let group = groups.get(key);
      if (!group) {
        group = [];
        groups.set(key, group);
      }
      group.push(m);
    }
    const g = this.g;
    g.lineWidth = 2;
    for (const key of [...groups.keys()].sort((p, q) => p - q)) {
      const group = groups.get(key) as ThreatMarker[];
      const first = group[0];
      const pulse = first.kind === 'missile' ? 0.75 + 0.25 * Math.sin(time / 60) : 1;
      const color =
        first.kind === 'boss' ? 0xffc94a : first.kind === 'missile' ? 0xff8a3a : 0xff3b24;
      const alpha = first.kind === 'monster' ? 0.35 + 0.6 * ((key % 100) / 8) : 0.95 * pulse;
      g.beginPath();
      for (const m of group) {
        const at = markerPosition(m.angle, this.width, this.height, INSET);
        const size = m.kind === 'boss' ? 16 : m.kind === 'missile' ? 12 : 9 + 6 * m.strength;
        // The marker's own direction on screen: up is ahead, so a marker at angle a points that way.
        const c = Math.cos(m.angle);
        const s = Math.sin(m.angle);
        const w = size * 0.8;
        const h = size * 0.4;
        g.moveTo(at.x + size * s, at.y - size * c);
        g.lineTo(at.x + w * c - h * s, at.y + w * s + h * c);
        g.lineTo(at.x, at.y);
        g.lineTo(at.x - w * c - h * s, at.y - w * s + h * c);
        g.closePath();
      }
      g.fillStyle = css(color, alpha);
      g.strokeStyle = `rgba(0,0,0,${0.6 * alpha})`;
      g.stroke();
      g.fill();
    }
  }

  /** The top-down minimap's picture and marks, with a cone for the view (spec: first-person-view / FP-20). */
  private minimap(f: OverlayFrame): void {
    const g = this.g;
    const fit = Math.min(
      Math.max(0.7, Math.min(1, this.width / 1280)),
      Math.max(0.5, this.height / 700),
    );
    const size = MAP_SIZE * fit;
    const left = this.width - MAP_MARGIN - size;
    const top = MAP_TOP;
    g.save();
    g.translate(left, top);
    g.scale(fit, fit);
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(-5, -5, MAP_SIZE + 10, MAP_SIZE + 10);
    g.strokeStyle = '#6b5a3a';
    g.lineWidth = 2;
    g.strokeRect(-4, -4, MAP_SIZE + 8, MAP_SIZE + 8);
    g.strokeStyle = 'rgba(201,165,90,0.8)';
    g.lineWidth = 1;
    g.strokeRect(-1, -1, MAP_SIZE + 2, MAP_SIZE + 2);
    g.drawImage(this.map, 0, 0, MAP_SIZE, MAP_SIZE);
    g.beginPath();
    g.rect(0, 0, MAP_SIZE, MAP_SIZE);
    g.clip();
    const at = (x: number, y: number): [number, number] => [
      this.ox + x * this.k,
      this.oy + y * this.k,
    ];

    // The view's cone, as far as the draw distance reaches on the map.
    const [cx, cy] = at(f.x, f.y);
    const reach = 900 * this.k;
    g.fillStyle = 'rgba(255,240,200,0.16)';
    g.beginPath();
    g.moveTo(cx, cy);
    g.arc(cx, cy, reach, f.yaw - f.halfFov, f.yaw + f.halfFov);
    g.closePath();
    g.fill();

    if (f.time < this.marksAt || f.time - this.marksAt >= MARKS_EVERY) {
      this.marksAt = f.time;
      this.paintMarks(f);
    }
    g.drawImage(this.marks, 0, 0, MAP_SIZE, MAP_SIZE);

    // The god: an arrowhead along the view's direction, every frame.
    const seat = f.world.players.findIndex((p) => p.id === f.localId);
    const me = f.world.players[seat];
    if (me?.alive) {
      const [x, y] = at(me.x, me.y);
      g.translate(x, y);
      g.rotate(f.yaw);
      g.beginPath();
      g.moveTo(7, 0);
      g.lineTo(-4.5, 4.5);
      g.lineTo(-2, 0);
      g.lineTo(-4.5, -4.5);
      g.closePath();
      g.fillStyle = css(SEAT_COLORS[seat % SEAT_COLORS.length]);
      g.fill();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 1.2;
      g.stroke();
    }
    g.restore();
  }

  /** The minimap's marks but the god's own arrow, into their canvas (see MARKS_EVERY). */
  private paintMarks(f: OverlayFrame): void {
    const g = this.mg;
    if (!g) return;
    const size = MAP_SIZE * MAP_RESOLUTION;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, size, size);
    g.setTransform(MAP_RESOLUTION, 0, 0, MAP_RESOLUTION, 0, 0);
    const marks = minimapMarks(f.world, f.localId);
    // The horde: one path, one fill.
    g.fillStyle = '#ff5a40';
    g.beginPath();
    for (const m of marks)
      if (m.kind === 'enemy')
        g.rect(this.ox + m.x * this.k - 1.25, this.oy + m.y * this.k - 1.25, 2.5, 2.5);
    g.fill();
    for (const m of marks) {
      const x = this.ox + m.x * this.k;
      const y = this.oy + m.y * this.k;
      const seat = css(SEAT_COLORS[(m.seat ?? 0) % SEAT_COLORS.length]);
      switch (m.kind) {
        case 'elite':
          dot(g, x, y, 3, '#ffcc33');
          break;
        case 'gate':
          ring(g, x, y, 5, '#9fdcff', 2);
          break;
        case 'merchant':
          g.fillStyle = '#ffc870';
          g.beginPath();
          g.moveTo(x, y - 5);
          g.lineTo(x + 4, y);
          g.lineTo(x, y + 5);
          g.lineTo(x - 4, y);
          g.closePath();
          g.fill();
          break;
        case 'omen':
          ring(g, x, y, 4.5, '#b07cff', 2);
          dot(g, x, y, 2, '#b07cff');
          break;
        case 'shrine':
          ring(g, x, y, 4.5, '#fff0c0', 2);
          break;
        case 'boss':
          dot(g, x, y, 5, '#ff3b1f');
          ring(g, x, y, 5, '#ffffff', 1.5);
          break;
        case 'fallen':
          ring(g, x, y, 3.5, seat, 1.5);
          break;
        case 'player':
          dot(g, x, y, 3.5, seat);
          ring(g, x, y, 3.5, 'rgba(0,0,0,0.8)', 1);
          break;
      }
    }
  }

  private hint(): void {
    const g = this.g;
    const text = 'Click to look around  ·  V for top-down';
    g.font = '600 17px Cinzel, Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const x = this.width / 2;
    const y = this.height * 0.62;
    const w = g.measureText(text).width + 36;
    g.fillStyle = 'rgba(10,8,6,0.72)';
    g.fillRect(x - w / 2, y - 18, w, 36);
    g.strokeStyle = 'rgba(201,165,90,0.8)';
    g.lineWidth = 1;
    g.strokeRect(x - w / 2 + 0.5, y - 17.5, w - 1, 35);
    g.fillStyle = '#f1d9a0';
    g.fillText(text, x, y + 1);
  }
}

function dot(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function ring(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  width: number,
): void {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.stroke();
}
