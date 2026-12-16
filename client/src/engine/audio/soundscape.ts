import { SoundscapeLayer } from '../data/types';
import { Listener, placement, SoundPlayer } from './sound-player';

/**
 * A realm's soundscape (spec: world-sound / realm ambience), synthesized like every cue (D9): steady beds of
 * filtered noise (wind, water, waves, a fire's low roar, the lava's rumble) whose loudness and colour drift on slow
 * sines of unrelated periods, so no loop can be followed; little sounds scheduled at random (crackles, chirps,
 * croaks, drips, bubbles), each panned somewhere of its own; the realm's fires and vents near the god, heard where
 * they are; and the horde's murmur, from where most of it stands (spec: world-sound / the horde's sound). It dips
 * while the fight is loud and falls silent while the game is paused. Randomness here is cosmetic (D5 is gameplay).
 */
export interface SoundscapeFrame {
  /** on: the run plays; dim: a choice is open; off: paused or over. */
  readonly state: 'on' | 'dim' | 'off';
  readonly fires: readonly { readonly x: number; readonly y: number }[];
  readonly vents: readonly { readonly x: number; readonly y: number }[];
  /** Live monsters near the god (within `HORDE_REACH`) and where they stand on average. */
  readonly horde: { readonly count: number; readonly x: number; readonly y: number };
  readonly boss: boolean;
}

/** World units within which monsters add to the murmur (design: 420). */
export const HORDE_REACH = 420;
/** World units within which a fire crackles or a vent bubbles. */
export const POINT_REACH = 320;
/** Fires and vents heard at once at most: the nearest. */
const POINTS = 3;

/** How loud the murmur is for `count` monsters near: silent with none, growing with the square root (WS-8, WS-9). */
export const murmurGain = (count: number): number =>
  count <= 0 ? 0 : Math.min(1, Math.sqrt(count / 40));

/** How much the bed dips for how busy the fight is and whether a boss is out (0 none … 0.55). */
export const duckAmount = (busy: number, boss: boolean): number =>
  Math.min(0.55, Math.min(0.4, busy / 20) + (boss ? 0.25 : 0));

/** A loudness that drifts: slow sines of unrelated periods, 0–1, never repeating within minutes. */
export const drift = (t: number, seed: number): number =>
  0.5 +
  0.25 * Math.sin(t / 7.3 + seed) +
  0.15 * Math.sin(t / 17.9 + seed * 2.1) +
  0.1 * Math.sin(t / 3.1 + seed * 3.7);

/** A point source's loudness (falling off with distance) and pan. */
export function pointPlace(
  x: number,
  y: number,
  listener: Listener,
  reach: number,
): { gain: number; pan: number } {
  const d = Math.hypot(x - listener.x, y - listener.y);
  const k = Math.max(0, 1 - d / reach);
  const { pan } = placement(x, y, { ...listener, halfWidth: Math.max(1, listener.halfWidth) });
  return { gain: k * k, pan };
}

interface Bed {
  readonly layer: SoundscapeLayer | 'murmur';
  readonly gain: number;
  readonly filter: BiquadFilterNode;
  readonly out: GainNode;
  readonly pan: StereoPannerNode;
  readonly source: AudioBufferSourceNode;
  readonly seed: number;
}

/** Each bed's filter and its centre frequency, and how far the drift moves it. */
const BEDS: Partial<
  Record<
    SoundscapeLayer | 'murmur',
    { type: BiquadFilterType; hz: number; sweep: number; q: number; level: number }
  >
> = {
  wind: { type: 'bandpass', hz: 520, sweep: 0.6, q: 0.8, level: 0.242 },
  water: { type: 'lowpass', hz: 700, sweep: 0.25, q: 0.5, level: 0.154 },
  waves: { type: 'lowpass', hz: 520, sweep: 0.9, q: 0.6, level: 0.264 },
  fire: { type: 'lowpass', hz: 260, sweep: 0.2, q: 0.7, level: 0.11 },
  lava: { type: 'lowpass', hz: 140, sweep: 0.25, q: 1.2, level: 0.198 },
  murmur: { type: 'lowpass', hz: 300, sweep: 0.15, q: 0.9, level: 0.264 },
};

/** Little sounds per second on average per layer (scheduled at random). */
const RATES: Partial<Record<SoundscapeLayer, number>> = {
  fire: 4,
  insects: 0.7,
  frogs: 0.45,
  drips: 1.1,
  lava: 0.8,
};

export class Soundscape {
  private readonly out: ReturnType<SoundPlayer['soundscapeOutput']>;
  /** Everything of the realm's own (beds and little sounds) goes through here: the dip and the pause. */
  private readonly master: GainNode | undefined;
  private readonly beds: Bed[] = [];
  private murmur: Bed | undefined;
  private readonly layers: Map<SoundscapeLayer, number>;
  private readonly next = new Map<string, number>();
  private noise: AudioBuffer | undefined;
  private time = 0;
  private level = 0;

  constructor(
    private readonly sound: SoundPlayer,
    layers: readonly { readonly layer: SoundscapeLayer; readonly gain: number }[],
  ) {
    this.layers = new Map(layers.map((l) => [l.layer, l.gain]));
    this.out = sound.soundscapeOutput();
    if (!this.out) return;
    const ctx = this.out.context;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.out.bus);
    for (const [layer, gain] of this.layers) {
      const bed = this.bed(layer, gain, this.master);
      if (bed) this.beds.push(bed);
    }
    // The murmur does not dip with the fight: it is the fight. It goes straight to the bus.
    this.murmur = this.bed('murmur', 1, this.out.bus);
  }

  /** Advances the soundscape by one frame (seconds), heard from where the sound player listens. */
  update(dt: number, f: SoundscapeFrame): void {
    const out = this.out;
    if (!out || !this.master) return;
    const ctx = out.context;
    const now = ctx.currentTime;
    this.time += dt;
    const audible = this.sound.audible && f.state !== 'off';
    const target = !audible
      ? 0
      : (f.state === 'dim' ? 0.5 : 1) * (1 - duckAmount(this.sound.busy, f.boss));
    // Eased, so the dip and the pause do not click.
    this.level += (target - this.level) * Math.min(1, dt / 0.25);
    this.master.gain.setTargetAtTime(this.level, now, 0.05);
    for (const bed of this.beds) this.drive(bed, now);
    const listener = this.sound.heardFrom;
    if (this.murmur) {
      const place = pointPlace(f.horde.x, f.horde.y, listener, HORDE_REACH * 2.5);
      const gain = audible && f.state === 'on' ? murmurGain(f.horde.count) : 0;
      this.murmur.out.gain.setTargetAtTime(
        gain * (BEDS.murmur?.level ?? 0) * (0.85 + 0.3 * drift(this.time * 3, 1.7)),
        now,
        0.3,
      );
      this.murmur.pan.pan.setTargetAtTime(f.horde.count ? place.pan : 0, now, 0.3);
    }
    if (!audible || f.state !== 'on') return;
    // The realm's little sounds, scheduled a moment ahead.
    for (const [layer, gain] of this.layers) {
      const rate = RATES[layer];
      if (rate) this.schedule(layer, now, rate, (at) => this.little(layer, gain, undefined, at));
    }
    // Fires and vents near the god, heard where they are (WS-3).
    this.points(f.fires, listener, 'fire', 6, now);
    this.points(f.vents, listener, 'vent', 1.2, now);
  }

  destroy(): void {
    for (const bed of [...this.beds, ...(this.murmur ? [this.murmur] : [])]) {
      bed.source.stop();
      bed.out.disconnect();
    }
    this.master?.disconnect();
    this.beds.length = 0;
    this.murmur = undefined;
  }

  /** Plays `play` at random times, `rate` a second on average (`key`: its own clock). */
  private schedule(key: string, now: number, rate: number, play: (at: number) => void): void {
    let at = this.next.get(key);
    if (at === undefined || at < now - 1) at = now + Math.random() / rate;
    while (at < now + 0.12) {
      play(Math.max(at, now));
      at += (-Math.log(1 - Math.random() * 0.999) / rate) * 1;
    }
    this.next.set(key, at);
  }

  private points(
    spots: readonly { readonly x: number; readonly y: number }[],
    listener: Listener,
    kind: 'fire' | 'vent',
    rate: number,
    now: number,
  ): void {
    // The nearest few within reach; no allocation for the common case of none.
    let heard = 0;
    for (let i = 0; i < spots.length && heard < POINTS; i++) {
      const s = spots[i];
      if (Math.abs(s.x - listener.x) > POINT_REACH || Math.abs(s.y - listener.y) > POINT_REACH)
        continue;
      const place = pointPlace(s.x, s.y, listener, POINT_REACH);
      if (place.gain < 0.02) continue;
      heard++;
      this.schedule(`${kind}:${i}`, now, rate, (at) =>
        this.little(kind === 'fire' ? 'fire' : 'lava', place.gain * 1.6, place.pan, at),
      );
    }
  }

  /** A steady bed: looped noise → filter → gain → pan. */
  private bed(layer: SoundscapeLayer | 'murmur', gain: number, into: AudioNode): Bed | undefined {
    const def = BEDS[layer];
    const out = this.out;
    if (!def || !out) return undefined;
    const ctx = out.context;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer(ctx);
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = def.type;
    filter.frequency.value = def.hz;
    filter.Q.value = def.q;
    const g = ctx.createGain();
    g.gain.value = 0;
    const pan = ctx.createStereoPanner();
    source.connect(filter);
    filter.connect(g);
    g.connect(pan);
    pan.connect(into);
    // Each bed starts somewhere else in the noise, so two never sound alike.
    source.start(ctx.currentTime, Math.random() * 5);
    return { layer, gain, filter, out: g, pan, source, seed: Math.random() * 100 };
  }

  /** Moves a bed's loudness, colour and place on its slow drift (WS-1). */
  private drive(bed: Bed, now: number): void {
    const def = BEDS[bed.layer];
    if (!def) return;
    let swell = drift(this.time, bed.seed);
    if (bed.layer === 'waves') {
      // Waves come in on a 7–11 s cycle: a swell and a long draw back.
      const cycle = 9 + 2 * Math.sin(this.time / 23 + bed.seed);
      const phase = (this.time / cycle + bed.seed) % 1;
      swell = Math.pow(Math.sin(Math.PI * Math.min(1, phase * 1.6)), 2) * 0.85 + 0.15;
    }
    bed.out.gain.setTargetAtTime(def.level * bed.gain * (0.35 + 0.65 * swell), now, 0.4);
    bed.filter.frequency.setTargetAtTime(def.hz * (1 + def.sweep * (swell - 0.5)), now, 0.4);
    bed.pan.pan.setTargetAtTime(0.35 * Math.sin(this.time / 11.3 + bed.seed), now, 0.6);
  }

  /** One little sound of a layer at `at` (seconds, context time), panned `pan` or somewhere at random. */
  private little(layer: SoundscapeLayer, gain: number, pan: number | undefined, at?: number): void {
    const out = this.out;
    const master = this.master;
    if (!out || !master) return;
    const ctx = out.context;
    const start = at ?? ctx.currentTime;
    const p = ctx.createStereoPanner();
    p.pan.value = pan ?? Math.random() * 1.6 - 0.8;
    p.connect(master);
    const env = ctx.createGain();
    env.connect(p);
    let length = 0.2;
    const tone = (
      type: OscillatorType,
      from: number,
      to: number,
      duration: number,
      level: number,
    ) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(from, start);
      osc.frequency.exponentialRampToValueAtTime(to, start + duration);
      osc.connect(env);
      osc.start(start);
      osc.stop(start + duration + 0.02);
      env.gain.setValueAtTime(0.0001, start);
      env.gain.exponentialRampToValueAtTime(level, start + Math.min(0.02, duration / 3));
      env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      length = duration;
    };
    switch (layer) {
      case 'fire': {
        // A crackle: a click of bright noise.
        const noise = ctx.createBufferSource();
        noise.buffer = this.noiseBuffer(ctx);
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 1800 + Math.random() * 3000;
        noise.connect(hp);
        hp.connect(env);
        const d = 0.008 + Math.random() * 0.025;
        env.gain.setValueAtTime(0.0001, start);
        env.gain.exponentialRampToValueAtTime(0.09 * gain * (0.4 + Math.random()), start + 0.002);
        env.gain.exponentialRampToValueAtTime(0.0001, start + d);
        noise.start(start, Math.random() * 4);
        noise.stop(start + d + 0.01);
        length = d;
        break;
      }
      case 'insects': {
        // A chirp train: a few quick pulses of a high tone.
        const hz = 3800 + Math.random() * 1600;
        const pulses = 3 + Math.floor(Math.random() * 4);
        const osc = ctx.createOscillator();
        osc.frequency.value = hz;
        osc.connect(env);
        env.gain.setValueAtTime(0.0001, start);
        for (let i = 0; i < pulses; i++) {
          const t = start + i * 0.045;
          env.gain.setValueAtTime(0.0001, t);
          env.gain.linearRampToValueAtTime(0.012 * gain, t + 0.008);
          env.gain.linearRampToValueAtTime(0.0001, t + 0.03);
        }
        length = pulses * 0.045 + 0.03;
        osc.start(start);
        osc.stop(start + length);
        break;
      }
      case 'frogs': {
        // A croak: a buzzing low tone through a vocal-ish band.
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 500 + Math.random() * 300;
        bp.Q.value = 3;
        bp.connect(env);
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        const hz = 110 + Math.random() * 70;
        const d = 0.14 + Math.random() * 0.14;
        osc.frequency.setValueAtTime(hz, start);
        osc.frequency.linearRampToValueAtTime(hz * 0.85, start + d);
        osc.connect(bp);
        env.gain.setValueAtTime(0.0001, start);
        env.gain.exponentialRampToValueAtTime(0.05 * gain, start + 0.03);
        env.gain.exponentialRampToValueAtTime(0.0001, start + d);
        osc.start(start);
        osc.stop(start + d + 0.02);
        length = d;
        break;
      }
      case 'drips': {
        // A drip in the cavern: a falling plink, ringing in the stone.
        const hz = 1300 + Math.random() * 1400;
        tone('sine', hz, hz * 0.55, 0.07, 0.03 * gain);
        const send = ctx.createGain();
        send.gain.value = 0.8;
        env.connect(send);
        send.connect(out.reverb);
        setTimeout(() => send.disconnect(), 2000);
        break;
      }
      case 'lava':
        // A bubble: a short low tone rising as it breaks.
        tone(
          'sine',
          55 + Math.random() * 50,
          140 + Math.random() * 90,
          0.09 + Math.random() * 0.08,
          0.07 * gain,
        );
        break;
      default:
        break;
    }
    setTimeout(
      () => {
        env.disconnect();
        p.disconnect();
      },
      (start - ctx.currentTime + length + 0.3) * 1000,
    );
  }

  /** Five seconds of noise of its own (the beds start at random places in it). */
  private noiseBuffer(ctx: AudioContext): AudioBuffer {
    if (!this.noise) {
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      // Gently pinked, so the beds sound like air and water rather than hiss.
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        last = 0.97 * last + 0.03 * (Math.random() * 2 - 1);
        data[i] = (Math.random() * 2 - 1) * 0.5 + last * 4;
      }
    }
    return this.noise;
  }
}
