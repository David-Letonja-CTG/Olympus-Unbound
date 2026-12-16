# Tasks

## 1. Battle marks, clutter and cast shadows (PR 1)

- [x] 1.1 Code-drawn mark textures (scorch, stain, cracks) in `engine/art/marks.ts`, shown on `/dev/art`
- [x] 1.2 A view-side marks store: age-ordered list capped by quality (24/64/128), oldest-first, 30 s life with an 8 s fade in run time, kinds from `attack`/`kill` events by behavior and element; unit tests for LL-10, LL-11, LL-12 and that the simulation's events and state are unchanged (LL-14)
- [x] 1.3 Top-down marks layer: pooled images between ground and decoration depth, under shadows, telegraphs and pickups (LL-13)
- [x] 1.4 First-person marks: one indexed mesh of quads just above the ground, below the warnings, fogged like the ground (FP-36)
- [x] 1.5 `clutter`/`clutterDensity` on terrain types, painted in `GroundBuilder.decorate()` with the ground's stream and blend weights; unit tests for LL-15, LL-16, LL-17
- [x] 1.6 Clutter data for the six realms and the event realms, recorded in `docs/content.md`
- [x] 1.7 Silhouette shadows in top-down at Medium and High: the figure's frame, black, squashed, skewed away from the strongest near large light or toward the lower right; Low keeps ellipses; unit test of the direction choice (LL-7, LL-8, LL-9)
- [x] 1.8 Measure a full horde in both views at Low, Medium and High; play Olympus, the Underworld and the Labyrinth in both views; `npm run check`, `npm run e2e`; PR

## 2. Figures and stone shaped by light (PR 2)

- [x] 2.1 Normal render in `flare_render.py` (material override, camera-space normals, 1 sample, shadow catcher hidden) and `pack-sheet.mjs --normals` packing with the colour sheet's crop; try it on one character and check it with a moving light on `/dev/art`
- [x] 2.2 Render normal sheets for the whole cast and every layer sheet; add them to the manifest (`normals: true`) and credits; `assets:check` fails on a missing or mis-sized normal sheet (LL-18)
- [x] 2.3 Silhouette normals for drawn packs and code-drawn figures (`engine/art/normals.ts`), with a unit test on a disc
- [x] 2.4 Run loader: queue normal sheets only at Medium and High, background-load on raising the quality mid-run, leave a figure unlit on failure; recoloured sheets share their source's normals (LL-3, LL-4, LL-19, LL-20)
- [x] 2.5 Top-down: lighting on gods with gear layers and crowns, allies, companions, the merchant, elites and bosses at Medium and High (ordinary monsters unlit, LL-2b), mirrored normals for left-facing figures; a pool of scene lights fed from the frame's lights (6/10) plus the moon; ambient floor tuned so nothing is darker than ~0.85 of today (LL-1, LL-2)
  - *Found in play:* with a white ambient the god's own light washed his white robes out to white; the floor is 0.85 and lights reach figures at 30%. Phaser reads a passed normal map as a texture source (it takes its GL texture itself).
- [x] 2.6 Ground relief at High: a height canvas for slabs, cobbles and cracks, turned into a normal map, the ground lit with it (LL-5, LL-6)
  - *Found in play:* lit with the figures' ambient, the whole ground at High came out 15% darker. The ground is drawn in its own batch with the lights lowered to the ground and a white ambient, so only stone faces turned to a light brighten.
- [x] 2.7 First person: normal sampling in the billboard shader with the same lights, moon and floor (FP-35)
  - *Found in play:* only figures are shaded (a `shaded` quad option): shading pickups dimmed the gems (D13).
- [x] 2.8 Check D13 on `the_underworld` at Low and High in both views; record the light values in `docs/art-direction.md`
- [x] 2.9 Measure a full horde in both views at Medium and High, and the download size per run; `npm run check`, `npm run e2e`; PR
  - *Measured* (desktop, CPU ×4, full horde on `mount_olympus`): top-down Medium 33.4 ms median, High 33–50 ms (all lighting off also gave 49.9 ms: this machine sits on the 33/50 ms frame boundary, and the lighting adds nothing measurable); first person 16.7 ms at Medium and High. A run fetches about 1 MB of normal sheets at Medium and High (22 sheets, 1.05 MB on `mount_olympus`), none at Low.

## 3. Glow and colour in first person (PR 3)

- [x] 3.1 Post-processing chain in the first-person chunk: render, half-resolution bloom at Medium and High, one grading-and-vignette pass at every quality (FP-37, FP-38)
  - *Found in play:* own passes rather than three.js's composer (design §6); the glow starts at 0.8, not 0.7, so a monster flashing at the eye does not bloom into a blot.
- [x] 3.2 Warnings and enemy missiles drawn after the glow, unbloomed; a test that a warning keeps its colour (FP-39)
- [x] 3.3 Measure the first-person chunk size and frame times at Low, Medium and High; top-down downloads nothing new (FP-28)
  - *Measured* (desktop, CPU ×4, full horde, first person, before → after): Low 46 → 49 fps, Medium 47.5 → 45.4 fps, High 45.4 → 43–46 fps (one run 38.7); median 16.7 ms throughout. The first-person chunk grew 613.10 → 617.86 kB (133.84 → 135.21 kB transferred); the initial and top-down chunks are unchanged.

## 4. Validation

- [x] 4.1 `npm run check`, `npm run e2e` (and `E2E_NO_GPU=1` for first person), `openspec validate light-and-life --strict`
- [x] 4.2 Play each realm in both views at Low and High; compare against every LL and FP scenario
  - *Played* (2026-12-16): every realm in first person and in top-down at Low and High; the Cyclops's warnings beside glowing strikes, Zeus's bolts at High.
- [x] 4.3 Docs: `docs/art-direction.md` (light, marks, clutter, shadows, first-person glow), `docs/architecture.md` (the new layers and their cost), `art/blender/README.md` (the normal pass), and new docs pictures
