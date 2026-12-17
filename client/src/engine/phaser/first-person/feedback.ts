import { WeaponBehaviorId, WeaponStats } from '../../data/types';
import { SimEvent } from '../../sim/types';
import { WorldFrame } from '../../sim/world-frame';
import { relativeAngle } from './view-math';

/**
 * The first-person view's hit markers and wound marks (spec: first-person-view / combat feedback): what the overlay
 * draws round the crosshair when this screen's god lands a hit, and on the screen's edge toward where a blow came from.
 * Drawing only: it reads events and the world frame and changes nothing in the run. Pure, so it is unit-tested.
 */

/** Seconds a hit's ticks and a kill's pulse show. */
export const HIT_SECONDS = 0.14;
export const KILL_SECONDS = 0.32;
/** Seconds a wound's mark takes to fade, and how many show at once. */
export const WOUND_SECONDS = 1;
export const MAX_WOUNDS = 4;
/** A blow's direction shorter than this (the snapshot's rounding of a zero vector) has no side. */
const NO_SIDE = 0.5;

/** A wound's mark: the world bearing from the god toward where the blow came from, and how long ago it landed. */
export interface Wound {
  angle: number;
  age: number;
}

export class Feedback {
  /** Seconds left of the hit ticks, and whether the last hit was critical. */
  hit = 0;
  crit = false;
  /** Seconds left of the kill pulse. */
  kill = 0;
  /** The newest last. */
  readonly wounds: Wound[] = [];

  handle(event: SimEvent, world: WorldFrame, localIds: readonly number[]): void {
    switch (event.type) {
      case 'hit':
        // Hits by this screen's god (its weapons, ability and companions); damage over time names nobody.
        if (event.by === undefined || !localIds.includes(event.by)) return;
        // A critical hit keeps its gold until the ticks fade, even if plain hits follow in the same moment.
        this.crit = event.crit || (this.crit && this.hit > 0);
        this.hit = HIT_SECONDS;
        return;
      case 'kill':
        if (event.by !== undefined && localIds.includes(event.by)) this.kill = KILL_SECONDS;
        return;
      case 'playerHurt': {
        if (!localIds.includes(event.playerId)) return;
        const p = world.players.find((q) => q.id === event.playerId);
        // The god was pushed along (hurtX, hurtY), away from the blow: the blow came from the other way.
        if (!p || Math.hypot(p.hurtX, p.hurtY) < NO_SIDE) return;
        if (this.wounds.length >= MAX_WOUNDS) this.wounds.shift();
        this.wounds.push({ angle: Math.atan2(-p.hurtY, -p.hurtX), age: 0 });
        return;
      }
      default:
        return;
    }
  }

  /** Ages the markers by `dt` seconds (0 while paused: they hold). */
  update(dt: number): void {
    this.hit = Math.max(0, this.hit - dt);
    if (this.hit === 0) this.crit = false;
    this.kill = Math.max(0, this.kill - dt);
    for (let i = this.wounds.length - 1; i >= 0; i--) {
      const w = this.wounds[i];
      w.age += dt;
      if (w.age >= WOUND_SECONDS) this.wounds.splice(i, 1);
    }
  }

  clear(): void {
    this.hit = 0;
    this.crit = false;
    this.kill = 0;
    this.wounds.length = 0;
  }
}

/** How far a god's aimed attacks reach when its weapons are not in the frame (a room's guest). */
export const GUEST_REACH = 420;

/** The reach of a weapon's aimed attack: missiles, chains and strikes by their range, a sweep by its size. */
export function aimedReach(
  weapons: readonly {
    readonly def: { readonly behavior: WeaponBehaviorId };
    readonly stats: WeaponStats;
  }[],
): number {
  let reach = 0;
  for (const w of weapons) {
    const b = w.def.behavior;
    if (b === 'sweep') reach = Math.max(reach, w.stats.size);
    else if (b === 'projectile' || b === 'chain' || b === 'strike')
      reach = Math.max(reach, w.stats.range);
  }
  return reach;
}

/**
 * Whether a living monster stands within `reach` of the god inside the aim cone around `yaw`: the crosshair lights up
 * (spec: first-person-view / FP-60). The same cone the weapons use (`balance.aim.cone`).
 */
export function aimLit(
  god: { readonly x: number; readonly y: number },
  yaw: number,
  cone: number,
  reach: number,
  monsters: readonly {
    readonly x: number;
    readonly y: number;
    readonly radius: number;
    readonly dead: boolean;
  }[],
): boolean {
  for (const m of monsters) {
    if (m.dead) continue;
    const dx = m.x - god.x;
    const dy = m.y - god.y;
    const d2 = dx * dx + dy * dy;
    const r = reach + m.radius;
    if (d2 > r * r) continue;
    if (d2 <= m.radius * m.radius || Math.abs(relativeAngle(yaw, Math.atan2(dy, dx))) <= cone)
      return true;
  }
  return false;
}
