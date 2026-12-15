import { describe, expect, it } from 'vitest';
import { SimEvent } from '../sim/types';
import { BattleMarks, MARK_CAP, MARK_FADE, MARK_LIFE, Mark } from './battle-marks';

const kill = (
  x = 100,
  y = 200,
  extra: Partial<Extract<SimEvent, { type: 'kill' }>> = {},
): SimEvent => ({
  type: 'kill',
  x,
  y,
  enemyId: 1,
  defId: 'satyr',
  elite: false,
  boss: false,
  color: 0x8a5a3a,
  ...extra,
});

const strike = (element: 'lightning' | 'fire' | 'physical' = 'lightning'): SimEvent => ({
  type: 'attack',
  behavior: 'strike',
  weaponId: 'wrath_of_olympus',
  element,
  color: 0xfff27a,
  x: 300,
  y: 400,
  radius: 40,
  angle: 0,
  arc: 0,
});

const list = (m: BattleMarks) => {
  const out: Mark[] = [];
  m.forEach((mark) => out.push(mark));
  return out;
};

describe('battle marks (spec: visual-atmosphere / battle marks)', () => {
  it('LL-10: a lightning strike leaves a scorch where the bolt fell', () => {
    const marks = new BattleMarks(1);
    marks.handle(strike('lightning'));
    const [mark] = list(marks);
    expect(mark).toMatchObject({ kind: 'scorch', x: 300, y: 400 });
    expect(mark.size).toBeGreaterThan(40);
  });

  it('marks only lightning and fire attacks, never physical ones', () => {
    const marks = new BattleMarks(1);
    marks.handle(strike('physical'));
    expect(marks.count).toBe(0);
  });

  it('a fire sweep scorches the heart of its arc', () => {
    const marks = new BattleMarks(1);
    marks.handle({
      ...strike('fire'),
      behavior: 'sweep',
      weaponId: 'flaming_sword',
      radius: 150,
    } as SimEvent);
    const [mark] = list(marks);
    expect(mark.kind).toBe('scorch');
    expect(mark.x).toBeCloseTo(300 + 150 * 0.66);
    expect(mark.y).toBeCloseTo(400);
  });

  it('LL-11: a slain monster leaves a stain in its colour, darkened, gone after 30 s', () => {
    const marks = new BattleMarks(1);
    marks.handle(kill());
    const [stain] = list(marks);
    expect(stain.kind).toBe('stain');
    // Darker than the monster, still leaning toward its hue (red over blue).
    expect((stain.tint >> 16) & 0xff).toBeLessThan(0x8a);
    expect((stain.tint >> 16) & 0xff).toBeGreaterThan(stain.tint & 0xff);
    expect(marks.alpha(stain)).toBeCloseTo(stain.strength);
    marks.advance(MARK_LIFE - MARK_FADE / 2);
    expect(marks.alpha(stain)).toBeCloseTo(stain.strength / 2);
    marks.advance(MARK_FADE);
    expect(marks.count).toBe(0);
  });

  it('an elite or a boss also cracks the ground, larger', () => {
    const marks = new BattleMarks(1);
    marks.handle(kill(0, 0, { elite: true }));
    marks.handle(kill(0, 0, { boss: true }));
    const kinds = list(marks).map((m) => m.kind);
    expect(kinds).toEqual(['stain', 'cracks', 'stain', 'cracks']);
    const [eliteStain, , bossStain] = list(marks);
    expect(bossStain.size).toBeGreaterThan(eliteStain.size);
  });

  it('LL-12: more deaths than the cap drop the oldest first and never exceed it', () => {
    const marks = new BattleMarks(1);
    marks.setQuality('low');
    for (let i = 0; i < MARK_CAP.low + 10; i++) marks.handle(kill(i, 0));
    expect(marks.count).toBe(MARK_CAP.low);
    expect(list(marks)[0].x).toBe(10);
    marks.setQuality('high');
    for (let i = 0; i < MARK_CAP.high * 2; i++) marks.handle(kill(i, 0));
    expect(marks.count).toBe(MARK_CAP.high);
  });

  it('lowering the quality keeps the newest marks', () => {
    const marks = new BattleMarks(1);
    marks.setQuality('high');
    for (let i = 0; i < 100; i++) marks.handle(kill(i, 0));
    marks.setQuality('low');
    expect(marks.count).toBe(MARK_CAP.low);
    expect(list(marks).at(-1)?.x).toBe(99);
  });

  it('marks do not age while the run is paused', () => {
    const marks = new BattleMarks(1);
    marks.handle(kill());
    marks.advance(0);
    marks.advance(MARK_LIFE - 1);
    expect(marks.count).toBe(1);
  });

  it('is the same for the same arena, and a new realm starts with clean ground', () => {
    const a = new BattleMarks('seed-7');
    const b = new BattleMarks('seed-7');
    for (const m of [a, b]) for (let i = 0; i < 5; i++) m.handle(kill(i * 10, 0));
    expect(list(a)).toEqual(list(b));
    a.handle({ type: 'realmEntered', realmId: 'the_underworld', depth: 2 });
    expect(a.count).toBe(0);
  });

  it('LL-14: marks are the view’s own: handling events changes nothing in them', () => {
    const marks = new BattleMarks(1);
    const event = kill();
    const before = JSON.stringify(event);
    marks.handle(event);
    expect(JSON.stringify(event)).toBe(before);
  });
});
