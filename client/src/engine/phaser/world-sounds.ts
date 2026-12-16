import { SoundCue, SoundPlayer } from '../audio/sound-player';
import { HORDE_REACH, Soundscape, SoundscapeFrame } from '../audio/soundscape';
import { EnemyVoice, FootingSound, MapGenConfig, RealmDefinition } from '../data/types';
import { ArenaData } from '../maps/generate-arena';
import { RunPhase } from '../sim/types';
import { WorldFrame } from '../sim/world-frame';

/** World units between two steps at a walk: a god walks about 200 a second at 1.9 steps (hands-motion WALK). */
export const STRIDE = 105;
/** Footsteps' loudness in top-down, where the god is small and far (spec: world-sound / footsteps). */
export const TOP_DOWN_STEPS = 0.55;
/** Seconds between two growls at least (WS-10). */
export const GROWL_GAP = 0.7;
/** World units within which a monster may growl. */
const GROWL_REACH = 360;

export const STEP_CUES: Record<FootingSound, SoundCue> = {
  soft: 'stepSoft',
  hard: 'stepHard',
  wet: 'stepWet',
  sand: 'stepSand',
  crunch: 'stepCrunch',
  ice: 'stepIce',
};

export const GROWL_CUES: Record<EnemyVoice, SoundCue> = {
  beast: 'growlBeast',
  flyer: 'growlFlyer',
  shade: 'growlShade',
  brute: 'growlBrute',
  serpent: 'growlSerpent',
};

/** The step cue of each terrain index of the arena (soft when the terrain names none, FW-20). */
export function stepCues(arena: ArenaData, map: MapGenConfig): SoundCue[] {
  const types = new Map(map.terrain.types.map((t) => [t.id, t]));
  return arena.terrainTypes.map((id) => STEP_CUES[types.get(id)?.footing?.sound ?? 'soft']);
}

/**
 * Counts steps from the distance walked (spec: world-sound / footsteps): one each `STRIDE`, none while standing
 * still, and the first soon after setting off. Returns whether a step falls this frame.
 */
export class StrideClock {
  private walked = STRIDE * 0.6;

  advance(distance: number, moving: boolean): boolean {
    if (!moving) {
      this.walked = STRIDE * 0.6;
      return false;
    }
    this.walked += distance;
    if (this.walked < STRIDE) return false;
    this.walked %= STRIDE;
    return true;
  }
}

/**
 * The world's sounds that are not events (spec: world-sound): the realm's soundscape and its fires and vents, the
 * local god's footsteps, and the horde's murmur and growls. Owned by the arena scene, one per realm.
 */
export class WorldSounds {
  private readonly soundscape: Soundscape;
  private readonly steps: SoundCue[];
  private readonly vents: { x: number; y: number }[];
  private readonly stride = new StrideClock();
  private lastX = NaN;
  private lastY = NaN;
  private dashing = false;
  private growlIn = 0;
  private fires: readonly { x: number; y: number }[] = [];
  private firesIn = 0;
  private readonly frame: {
    state: SoundscapeFrame['state'];
    fires: readonly { x: number; y: number }[];
    vents: readonly { x: number; y: number }[];
    horde: { count: number; x: number; y: number };
    boss: boolean;
  };

  constructor(
    private readonly sound: SoundPlayer,
    realm: RealmDefinition,
    private readonly arena: ArenaData,
  ) {
    this.soundscape = new Soundscape(sound, realm.atmosphere.soundscape ?? []);
    this.steps = stepCues(arena, realm.map);
    const rules = realm.map.features ?? [];
    this.vents = arena.features
      .filter((f) => rules[f.rule]?.type === 'vent')
      .map((f) => ({ x: f.x, y: f.y }));
    this.frame = {
      state: 'off',
      fires: [],
      vents: this.vents,
      horde: { count: 0, x: 0, y: 0 },
      boss: false,
    };
  }

  /**
   * One frame: `fires` gives the arena's lit fires (asked for a few times a second); `firstPerson` makes the steps
   * louder.
   */
  update(
    dt: number,
    world: WorldFrame,
    localId: number,
    phase: RunPhase,
    paused: boolean,
    firstPerson: boolean,
    fires: () => readonly { x: number; y: number }[],
  ): void {
    const playing = !paused && phase === 'playing';
    const me = world.players.find((p) => p.id === localId);
    const listener = this.sound.heardFrom;
    // The horde round the god: how many, where on average, and one of them at random to growl (no allocation).
    let count = 0;
    let sx = 0;
    let sy = 0;
    let pick: WorldFrame['enemies'][number] | undefined;
    let near = 0;
    for (const e of world.enemies) {
      if (e.dead || e.boss) continue;
      const dx = e.x - listener.x;
      const dy = e.y - listener.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > HORDE_REACH * HORDE_REACH) continue;
      count++;
      sx += e.x;
      sy += e.y;
      if (d2 < GROWL_REACH * GROWL_REACH && Math.random() * ++near < 1) pick = e;
    }
    this.firesIn -= dt;
    if (this.firesIn <= 0) {
      this.fires = fires();
      this.firesIn = 0.25;
    }
    const f = this.frame;
    f.state =
      paused || phase === 'paused' || phase === 'ended'
        ? 'off'
        : phase === 'choosing'
          ? 'dim'
          : 'on';
    f.fires = this.fires;
    f.horde.count = count;
    f.horde.x = count ? sx / count : listener.x;
    f.horde.y = count ? sy / count : listener.y;
    f.boss = !!world.boss && !world.boss.dead;
    this.soundscape.update(dt, f);

    // Now and then a monster near the god growls, more often in a crowd, never closer than GROWL_GAP (WS-10).
    this.growlIn -= dt;
    if (playing && pick && this.growlIn <= 0 && Math.random() < dt * (0.5 + near * 0.12)) {
      this.sound.play(GROWL_CUES[pick.def.voice ?? 'beast'], pick);
      this.growlIn = GROWL_GAP;
    }

    // Footsteps of the local god only (spec: world-sound / footsteps).
    if (!me || me.left) return;
    const moved = Number.isNaN(this.lastX) ? 0 : Math.hypot(me.x - this.lastX, me.y - this.lastY);
    this.lastX = me.x;
    this.lastY = me.y;
    const walking = playing && me.alive && me.moving;
    const loud = firstPerson ? 1 : TOP_DOWN_STEPS;
    const dash = me.dashTime > 0;
    if (dash && !this.dashing && playing && me.alive) {
      // A dash: one quick, heavier step.
      this.sound.play(this.stepAt(me.x, me.y), undefined, loud * 1.7);
      this.stride.advance(0, false);
    } else if (!dash && this.stride.advance(moved, walking)) {
      this.sound.play(this.stepAt(me.x, me.y), undefined, loud);
    }
    this.dashing = dash;
  }

  destroy(): void {
    this.soundscape.destroy();
  }

  private stepAt(x: number, y: number): SoundCue {
    const a = this.arena;
    const tx = Math.min(a.widthTiles - 1, Math.max(0, Math.floor(x / a.tileSize)));
    const ty = Math.min(a.heightTiles - 1, Math.max(0, Math.floor(y / a.tileSize)));
    return this.steps[a.terrain[ty * a.widthTiles + tx]] ?? 'stepSoft';
  }
}
