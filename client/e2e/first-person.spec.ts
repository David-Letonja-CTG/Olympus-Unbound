import { expect, Page, test } from '@playwright/test';
import { debug, fillSeed, inspect, openAsReturningPlayer } from './run';

interface FirstPersonSnapshot {
  player: { x: number; y: number };
  firstPerson?: { active: boolean; yaw: number };
}

const snapshot = (page: Page) => inspect(page) as Promise<FirstPersonSnapshot | undefined>;

test('first person: the run opens in it, W walks where the view looks, and the view switches live, also with V (spec: first-person-view)', async ({
  page,
}) => {
  // A returning player who chose First person (FP-3: the choice is saved with the settings).
  await openAsReturningPlayer(page, { settings: { quality: 'low', view: 'first-person' } });
  await page.getByRole('link', { name: 'Play' }).click();
  await page.getByTestId('god-zeus').click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await fillSeed(page, '847291');
  await page.getByTestId('begin').click();
  await expect(page.getByTestId('run-loading')).toHaveCount(0, { timeout: 120_000 });
  await expect
    .poll(async () => (await snapshot(page))?.firstPerson?.active, { timeout: 30_000 })
    .toBe(true);
  await expect(page.getByTestId('first-person')).toBeVisible();
  await debug(page, { type: 'godMode', enabled: true });

  // FP-10: forward is where the view looks (a new run looks north).
  const before = await snapshot(page);
  await page.keyboard.down('w');
  await page.waitForTimeout(700);
  await page.keyboard.up('w');
  const after = await snapshot(page);
  const yaw = before?.firstPerson?.yaw ?? 0;
  const dx = (after?.player.x ?? 0) - (before?.player.x ?? 0);
  const dy = (after?.player.y ?? 0) - (before?.player.y ?? 0);
  expect(Math.hypot(dx, dy)).toBeGreaterThan(40);
  expect(Math.cos(Math.atan2(dy, dx) - yaw)).toBeGreaterThan(0.95);

  // FP-13: the right arrow turns the view right, without stepping sideways.
  const still = await snapshot(page);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(400);
  await page.keyboard.up('ArrowRight');
  const turned = await snapshot(page);
  expect((turned?.firstPerson?.yaw ?? 0) - yaw).toBeGreaterThan(0.3);
  expect(
    Math.hypot(
      (turned?.player.x ?? 0) - (still?.player.x ?? 0),
      (turned?.player.y ?? 0) - (still?.player.y ?? 0),
    ),
  ).toBeLessThan(5);

  // FP-2: switch to top-down in the pause menu; the run goes on in the other view.
  await page.keyboard.press('Escape');
  await page.getByTestId('view-top-down').click();
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect
    .poll(async () => (await snapshot(page))?.firstPerson?.active, { timeout: 10_000 })
    .toBe(false);
  await expect(page.getByTestId('first-person')).toBeHidden();
  const time = (await inspect(page))?.time ?? 0;
  await expect.poll(async () => (await inspect(page))?.time ?? 0).toBeGreaterThan(time + 0.5);

  // FP-49: V switches the view during play, both ways.
  await page.keyboard.press('v');
  await expect
    .poll(async () => (await snapshot(page))?.firstPerson?.active, { timeout: 10_000 })
    .toBe(true);
  await page.keyboard.press('v');
  await expect
    .poll(async () => (await snapshot(page))?.firstPerson?.active, { timeout: 10_000 })
    .toBe(false);
});
