import { CONTENT } from '../testing/content';
import { armsFirst, playRun } from '../testing/autopilot';
import { RunSimulation } from './run-simulation';

/**
 * The same run, bit for bit (spec: first-person-view / FP-71, D5): a fingerprint of a full autopilot run recorded
 * before the first-person speed-ups and the player's aim. Changes that only make the game faster, or that add an aim
 * the autopilot never gives, must leave it unchanged. A deliberate change of the rules (balance, content, a new system)
 * updates it, and says so in its PR.
 */

/** FNV-1a over the exact bits of every number, so any difference in any step shows. */
class Fingerprint {
  private h = 0x811c9dc5;
  private readonly view = new DataView(new ArrayBuffer(8));

  add(n: number): void {
    this.view.setFloat64(0, n);
    for (let i = 0; i < 8; i++) {
      this.h ^= this.view.getUint8(i);
      this.h = Math.imul(this.h, 0x01000193) >>> 0;
    }
  }

  get value(): string {
    return this.h.toString(16).padStart(8, '0');
  }
}

function fingerprint(sim: RunSimulation): string {
  const f = new Fingerprint();
  const s = sim.state;
  f.add(s.time);
  f.add(s.kills);
  f.add(s.level);
  f.add(s.enemies.length);
  f.add(s.projectiles.length);
  f.add(s.pickups.length);
  for (const p of s.players) {
    f.add(p.x);
    f.add(p.y);
    f.add(p.health);
    f.add(p.stamina);
    f.add(p.loadout.weapons.length);
    for (const w of p.loadout.weapons) f.add(w.damageDealt);
  }
  for (const e of s.enemies) {
    f.add(e.id);
    f.add(e.x);
    f.add(e.y);
    f.add(e.health);
  }
  for (const pr of s.projectiles) {
    f.add(pr.x);
    f.add(pr.y);
  }
  f.add(s.combatRng.next());
  f.add(s.lootRng.next());
  return f.value;
}

const run = (godId: string, seed: number) =>
  new RunSimulation(
    {
      runId: `fingerprint-${godId}-${seed}`,
      godId,
      realmId: 'mount_olympus',
      seed,
      // Strong enough to live through the horde, so every system keeps working the whole time.
      modifiers: [
        { stat: 'maxHealth', flat: 2000 },
        { stat: 'regen', flat: 10 },
      ],
    },
    CONTENT,
  );

/** Recorded on 2026-12-17, before the speed-ups and the aim. */
const FINGERPRINTS: Record<string, string> = { zeus: '7bdbfcf1', hades: '5ed60f02' };

describe('the same run, bit for bit (spec: first-person-view / FP-71)', () => {
  it.each([
    ['zeus', 2026],
    ['hades', 77],
  ])('%s, seed %i, 120 s', (godId, seed) => {
    const sim = run(godId, seed);
    playRun(sim, 120, armsFirst);
    expect(sim.state.kills).toBeGreaterThan(30);
    expect(fingerprint(sim)).toBe(FINGERPRINTS[godId]);
  });
});
