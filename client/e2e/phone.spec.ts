import { CDPSession, expect, Page, test } from '@playwright/test';
import { debug, inspect, openAsReturningPlayer, startRun } from './run';

/** One finger on the screen, through Chromium's touch input (so the page sees real touch pointer events). */
async function touch(cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) {
  await cdp.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
  });
}

async function playerX(page: Page): Promise<number> {
  return (await inspect(page))?.player.x ?? 0;
}

test('a run on a phone: moving, dashing and pausing by touch (spec: phone-play)', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await startRun(page);
  await debug(page, { type: 'godMode', enabled: true });
  await expect(page.getByTestId('touch-controls')).toBeVisible();

  // The phone HUD leaves the thumbs' corners free (spec: phone-play / phone HUD).
  await expect(page.getByTestId('hud-health')).toBeVisible();
  const overlaps = await page.evaluate(() => {
    const rects = (selector: string) =>
      [...document.querySelectorAll(selector)].map((e) => e.getBoundingClientRect());
    const thumbs = rects('.ou-btn, .ou-stick-hint');
    const hud = rects(
      'app-hud .vessel, app-hud .frieze, app-hud .xp, app-hud .loadout, app-hud .top',
    );
    const hit = (a: DOMRect, b: DOMRect) =>
      a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    return hud.flatMap((h) => thumbs.filter((t) => hit(h, t))).length;
  });
  expect(overlaps).toBe(0);

  // The stick: a thumb lands on the left and drags right; Zeus walks right.
  const cdp = await page.context().newCDPSession(page);
  const height = page.viewportSize()?.height ?? 360;
  const start = await playerX(page);
  await touch(cdp, 'touchStart', 140, height - 120);
  await expect(page.getByTestId('touch-stick')).toBeVisible();
  for (let dx = 10; dx <= 70; dx += 10) await touch(cdp, 'touchMove', 140 + dx, height - 120);
  await expect
    .poll(async () => (await playerX(page)) - start, { timeout: 20_000 })
    .toBeGreaterThan(40);
  await touch(cdp, 'touchEnd');
  await expect(page.getByTestId('touch-stick')).toBeHidden();

  // Lifting the thumb stops him.
  await expect
    .poll(
      async () => {
        const a = await playerX(page);
        await page.waitForTimeout(300);
        return Math.abs((await playerX(page)) - a);
      },
      { timeout: 20_000 },
    )
    .toBeLessThan(1);

  // The dash button carries him well beyond a step the way he faces.
  const beforeDash = await playerX(page);
  await page.getByTestId('touch-dash').tap();
  await expect
    .poll(async () => (await playerX(page)) - beforeDash, { timeout: 20_000 })
    .toBeGreaterThan(100);

  // The on-screen pause button opens the pause menu; Resume goes back to the fight.
  await page.getByTestId('touch-pause').tap();
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  expect((await inspect(page))?.phase).toBe('paused');
  await page.getByTestId('resume').tap();
  await expect(page.getByRole('dialog', { name: 'Paused' })).toHaveCount(0);

  // A level-up choice fits the landscape phone and is answered by a tap.
  await debug(page, { type: 'grantXp', amount: 5 });
  const offer = page.getByTestId('offer-0');
  await expect(offer).toBeInViewport();
  await page.waitForTimeout(350);
  await offer.tap();
  await expect(offer).toHaveCount(0);

  expect(errors).toEqual([]);
});

/** Fingers on the screen at once (each `[x, y]` keeps its id by position), or none. */
async function fingers(
  cdp: CDPSession,
  type: 'touchStart' | 'touchMove' | 'touchEnd',
  points: [number, number][],
) {
  await cdp.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: points.map(([x, y], id) => ({ x, y, id: id + 1 })),
  });
}

interface LookSnapshot {
  player: { x: number; y: number };
  firstPerson?: { active: boolean; yaw: number };
}

test('first person on a phone: chosen in the pause menu, looking with a finger, moving and looking with two thumbs (spec: first-person-view, FP-4, FP-62, FP-63)', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const look = () => inspect(page) as Promise<LookSnapshot | undefined>;
  await startRun(page);
  await debug(page, { type: 'godMode', enabled: true });

  // FP-4: the View setting is in the pause menu on a phone too.
  await page.getByTestId('touch-pause').tap();
  await page.getByTestId('view-first-person').tap();
  await page.getByTestId('resume').tap();
  await expect
    .poll(async () => (await look())?.firstPerson?.active, { timeout: 30_000 })
    .toBe(true);
  await expect(page.getByTestId('touch-controls')).toBeVisible();

  // FP-62: a finger dragged to the right on the right half, away from the buttons, turns the view right.
  const cdp = await page.context().newCDPSession(page);
  const size = page.viewportSize() ?? { width: 740, height: 360 };
  const lookY = 90;
  const yaw = (await look())?.firstPerson?.yaw ?? 0;
  await fingers(cdp, 'touchStart', [[size.width * 0.6, lookY]]);
  for (let dx = 15; dx <= 90; dx += 15)
    await fingers(cdp, 'touchMove', [[size.width * 0.6 + dx, lookY]]);
  await fingers(cdp, 'touchEnd', []);
  await expect
    .poll(async () => ((await look())?.firstPerson?.yaw ?? 0) - yaw, { timeout: 20_000 })
    .toBeGreaterThan(0.3);

  // FP-63: the left thumb pushes the stick up while the right thumb drags left: forward along the view, turning left.
  const before = await look();
  const stick: [number, number] = [140, size.height - 120];
  const right: [number, number] = [size.width * 0.75, lookY];
  await fingers(cdp, 'touchStart', [stick]);
  await fingers(cdp, 'touchStart', [stick, right]);
  for (let d = 10; d <= 70; d += 10)
    await fingers(cdp, 'touchMove', [
      [stick[0], stick[1] - d],
      [right[0] - d, right[1]],
    ]);
  await page.waitForTimeout(500);
  const after = await look();
  await fingers(cdp, 'touchEnd', []);
  const turned = (after?.firstPerson?.yaw ?? 0) - (before?.firstPerson?.yaw ?? 0);
  expect(turned).toBeLessThan(-0.2);
  const dx = (after?.player.x ?? 0) - (before?.player.x ?? 0);
  const dy = (after?.player.y ?? 0) - (before?.player.y ?? 0);
  expect(Math.hypot(dx, dy)).toBeGreaterThan(20);
  // Forward: between where the view looked before and after the turn.
  const middle = ((before?.firstPerson?.yaw ?? 0) + (after?.firstPerson?.yaw ?? 0)) / 2;
  expect(Math.cos(Math.atan2(dy, dx) - middle)).toBeGreaterThan(0.7);

  expect(errors).toEqual([]);
});

test('begun upright and turned sideways while loading, the god stays in view (spec: phone-play)', async ({
  page,
}) => {
  // As on an iPhone: Safari has no element fullscreen, so the window keeps its size.
  await page.addInitScript(() => {
    (Element.prototype as { requestFullscreen?: unknown }).requestFullscreen = undefined;
  });
  await page.setViewportSize({ width: 412, height: 839 });
  await openAsReturningPlayer(page);
  await page.getByRole('link', { name: 'Play' }).tap();
  await page.getByTestId('god-zeus').tap();
  await page.getByRole('button', { name: 'Continue' }).tap();
  await page.getByTestId('begin').tap();
  await expect(page.locator('[data-testid=game-host] canvas')).toBeAttached({ timeout: 30_000 });
  await page.setViewportSize({ width: 863, height: 360 });
  await expect(page.getByTestId('run-loading')).toHaveCount(0, { timeout: 120_000 });
  // Upright when the run became ready: it paused under the rotate overlay.
  const resume = page.getByTestId('resume');
  if (await resume.count()) await resume.tap();
  await expect
    .poll(async () => (await inspect(page))?.time ?? 0, { timeout: 30_000 })
    .toBeGreaterThan(0.5);
  // The camera draws the whole canvas, so the god it follows is in the middle of the screen.
  await expect
    .poll(async () => {
      const view = (await inspect(page))?.view;
      return view && view.camera.join('x') === view.canvas.join('x') ? view.canvas.join('x') : '';
    })
    .toBe('863x360');
});
