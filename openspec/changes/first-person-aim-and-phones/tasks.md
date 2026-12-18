# Tasks

## 1. Hit markers and the side of a blow (PR 1)

- [x] 1.1 `dealDamage`/`killEnemy` take an optional `by` (player id) and the `hit`/`kill` events carry it; `hitEnemy` passes `source.ownerId`; damage over time passes none. Verify: combat unit tests (a weapon hit names its owner, a burn tick names none, a kill by a hit names its owner).
- [x] 1.2 The boss's own attacks pass its position to `damagePlayer`, so `hurtX/hurtY` point away from it. Verify: a boss unit test.
- [x] 1.3 First-person `CombatEffects` keeps the hit marker (crit), the kill pulse and up to 4 wound angles from the local player's `playerHurt` (zero vector: no mark). Verify: unit tests for FP-65 to FP-69 and FP-25 (left), FP-68 (behind), and expiry.
- [x] 1.4 `Overlay` draws the hit ticks, the kill pulse, wound crescents at `angle − yaw` and the red edge strongest on the newest wound's side. Verify: unit test of the crescent placement math; seen in the running game at Low and High (D13: warnings and missiles stay readable).
- [x] 1.5 A monster at the eye is drawn see-through (screen-door alpha for solid figures, which also smooths their fade-in). Verify: view-math unit test (FP-72); seen in the running game.
- [x] 1.6 Docs: `docs/gameplay.md` (first-person feedback), `docs/architecture.md` (the `by` on events). Verify: `npm run check`, `npm run e2e`, `openspec validate --strict`.

## 2. Aim where you look (PR 2)

- [x] 2.1 `GameSettings.aim` (`auto` | `look`), `SAVE_VERSION` 14 with migration and the fallback for unknown values. Verify: save unit tests (v13 → v14, broken aim).
- [x] 2.2 `PlayerInput.aim`, `Player.aim` set each step from input; companions' stand-in and bots without aim; `balance.aim.cone`. Verify: player unit test.
- [x] 2.3 Before touching behaviors: record the determinism hash of a fixed autopilot run (used again in group 3). Verify: the new test passes on main's behavior.
- [x] 2.4 `RunState.nearestEnemyInCone`; `projectile`, `sweep`, `chain`, `strike` follow the aim; nova and orbit unchanged; automatic exactly as before. Verify: weapon unit tests FP-55 to FP-57, combat "Aimed by the player" and "An aim that finds nothing"; the determinism hash is unchanged.
- [x] 2.5 Rooms: the guest's `input` message carries `aim`; the host keeps only finite values, normalised; protocol version bumped. Verify: room unit tests (FP-59, FP-61).
- [x] 2.6 `InputReader` adds `aim: view.yaw` in first person when the setting is `look`; the arena scene passes the setting. Verify: the first-person e2e (the aim equals the view's yaw after choosing Where I look; none in top-down, FP-58); `InputReader` needs a Phaser scene, so it has no unit test.
- [x] 2.7 Settings: the Aim segment under View, shown only for First person; the pause menu has it too. Verify: settings component test (FP-54).
- [x] 2.8 The crosshair shows the aim mode and lights with a monster in the cone within the held weapon's reach. Verify: unit test of the lit check (FP-60); seen in the running game.
- [x] 2.9 D24 amended in `docs/decisions.md`; `docs/systems.md` (aiming), `docs/gameplay.md`, `docs/architecture.md`. Verify: `npm run check`, `npm run e2e` (an e2e step: Aim set to Where I look fires along the view), playtest in the browser.

## 3. Speed (PR 3)

- [x] 3.1 Measure the baseline (first person, High, CPU ×4, three runs) and profile. Verify: numbers recorded in the PR. Done: 38.5–39.9 fps, 19.1 ms of work a frame (docs/architecture.md#performance).
- [x] 3.2 Cut the hot spots in profile order (separation/grid, per-frame garbage in the view and overlay, Web Audio voices, 3D draw calls), measuring after each and keeping only what helps. Verify: the determinism hash unchanged (FP-71); `npm test`. Done: the layout read, overlay batching, interleaved buffers, the late scene; three sim tries dropped (no gain, or a changed run).
- [x] 3.3 Reach FP-70 (≥ 50 fps average) or report the shortfall honestly; check top-down did not slow down (High and Low, CPU ×4, and phone emulation at Low). Verify: perf numbers in `docs/architecture.md#performance`. Done: FP-70 **not reached** (37.9–41.2 fps, work 17.5 ms against 19.1); the shortfall and the next steps are in docs/architecture.md#performance.

## 4. First person on phones (PR 4)

- [x] 4.1 `TouchControls` look mode: a finger outside the stick's half and the buttons becomes a look finger whose drag is drained each frame; buttons keep their fingers. Verify: touch-controls unit tests (FP-62, FP-64, top-down ignores it).
- [x] 4.2 The arena scene turns and tilts `host.look` from the touch drag by the Look speed; no pointer lock or click hint on touch. Verify: unit test of the look conversion; FP-63 in the running game under phone emulation.
- [x] 4.3 First person is offered on touch: `PlayScreen.firstPersonOffered()`, the settings' View (and Aim) on touch. Verify: settings and play-screen component tests (FP-4).
- [x] 4.4 The perf script measures first person on a phone; tune Low for phones in first person if the median is above 33 ms. Verify: the phone-play scenario "A full horde in first person on a phone"; numbers in `docs/architecture.md`. Measured 2026-12-18: 51–55 fps, median 16.7 ms at Low on an emulated phone (CPU ×4, 285–371 enemies), so Low needed no tuning.
- [x] 4.5 Docs: `docs/gameplay.md` (touch look), `docs/architecture.md` (touch input in first person). Verify: `npm run check`, `npm run e2e` (a phone e2e step: first person offered and the view turns by a drag).

## 5. Validation and release

- [ ] 5.1 Each PR: `npm run check`, `npm run e2e`, `openspec validate first-person-aim-and-phones --strict`, the changed files reviewed against the scenarios and hard rules, playtest in the browser at Low and High.
- [ ] 5.2 Archive the change in PR 4 on green CI; merge; release; check the live site serves the new build.
