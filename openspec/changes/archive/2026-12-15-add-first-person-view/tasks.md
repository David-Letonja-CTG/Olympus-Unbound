# Tasks

## 1. The first-person view and its controls (PR 1)

- [x] 1.1 D24 in `docs/decisions.md`; `three` dependency; lint: only `engine/phaser/first-person` imports it
- [x] 1.2 `view` and `lookSpeed` settings, save version 13 with migration and tests; View and Look speed controls (hidden on touch)
- [x] 1.3 `firstPersonAllowed` from the play screen; `ArenaScene` switches views live and loads the module on demand
- [x] 1.4 `FirstPersonView`: renderer, camera, fog, ground with floors, billboard batches with animations and gear layers
- [x] 1.5 Pickups, projectiles, hostile missiles, warnings, gate, walls, merchant, companions, sites
- [x] 1.6 View-relative input, turning keys and right stick, `MouseLook` with pointer lock and pause on release
- [x] 1.7 Overlay: crosshair, threat markers (unit-tested), minimap with view cone, click hint
- [x] 1.8 Unit tests; e2e (switch to first person, W moves along the view); `npm run check`, `npm run e2e`; playtest

## 2. Combat feedback in first person (PR 2)

- [x] 2.1 Weapon and ability effects in 3D: nova, chain, strike, sweep, orbit, hits, deaths
- [x] 2.2 Lights: static lights, missiles, strikes; eclipse darkness
- [x] 2.3 Damage numbers and enemy health bars over figures; hurt flash; screen shake
- [x] 2.4 Sounds panned by the view's direction
- [x] 2.5 Tests, `npm run check`, `npm run e2e`; playtest
- [x] 2.6 The horizon: a sky with glow, stars, the Milky Way, shooting stars, moon, clouds and lightning bolts; rocky ranges with moonlit slopes, snow, drifting fog, cavern walls and ruins; rough stone; each realm's `skyline` (a great sight, fires, snow, wisps, an aurora, a meteor shower, a cavern roof)

## 3. Quality, performance and documentation (PR 3)

- [x] 3.1 Quality levels in first person: draw distance, resolution, lights (`quality.ts`, FP-27 unit-tested)
- [x] 3.2 Frame times with a full horde in both views (`scripts/perf/phone.mjs` on a desktop); shadows from a circle table
- [x] 3.3 Docs (README, gameplay, architecture, art-direction, docs images); `npm run check`, `npm run e2e`; playtest
