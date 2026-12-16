# Tasks

## 1. Sharp edges, and first person ready for its own sheets (PR 1)

- [x] 1.1 `samples` and `eyeLevel` in `quality.ts` (Low 0/false, Medium and High 4/true) with tests; multisampled picture target in `post.ts`; alpha-to-coverage edges for solid billboards behind `uEdge`, Low keeps `discard` at 0.5 (FP-41, FP-46)
- [x] 1.2 `VIEW=eye` in `flare_render.py`: camera orbited around the isometric frame's centre to `EYE_ELEVATION`, `FP_ROW`, `FP_ZOOM`, no shadow catcher, render at twice the frame; feet anchors of both cameras in `anchors/<name>_fp.json`
  - _Found in play:_ row 3 turns the figure away; row 5 faces the viewer. At zoom 0.75 the death fall clipped (frames 43–45); zoom 0.85 with the aim dropped 0.06 fits every frame.
- [x] 1.3 `render-all.mjs` `FP=1` pass and `FP_CAST`; `pack-sheet.mjs --edges` fails on a frame touching its border (FF-2); README section
- [x] 1.4 `eye-level.mjs` writes `content/eye-level.ts` (scale factor, origin per sheet) with a unit test of the placement math (FP-45)
- [x] 1.5 `firstPerson` on `AssetFile` and `rendered()`; the placement reaches the engine with the manifest; `assets:check` checks eye-level sheets, normals and placement (FF-1)
- [x] 1.6 `EyeLevelSheets`: lazy load at Medium and High, `none` on failure, too-large sheets skipped, recoloured copies sharing normals; unit tests (FP-41, FP-42, FP-43, FP-44, FF-3, FF-4)
- [x] 1.7 The view draws from the eye-level sheet when ready: same frame index, placement scale and origin, eye-level normals, baked-shadow rule off for those sheets; release on realm change
  - _Found in play:_ health bars kept the eye-level frame's head room and floated high; they use the top-down frame's height again.
- [x] 1.8 Render the satyr at eye level; tune elevation and zoom in play; play Olympus in first person at Low and High; measure a full horde in first person at Low, Medium and High; `npm run check`, `npm run e2e`; PR
  - Measured 2026-12-16 (desktop, CPU 4x, a satyr horde): Low 48.3 fps, Medium 44.7, High 42.3, median 16.7 ms, within the earlier runs' spread; check 719 tests, e2e 25/25, software-WebGL first person passed; PR #96.

## 2. The whole cast at eye level (PR 2)

- [x] 2.1 Render the other 20 monster sheets and the 5 boss sheets at eye level; check the Troll, Horse and beast stagings' facing on the first of each; widen `FP_ZOOM` where `--edges` fails
  - _Done:_ 25 sheets; seven re-rendered with their own framing after `--edges` caught clipped frames (see design, PR 2).
- [x] 2.2 Manifest, placement and credits for the whole cast; `assets:check`
  - _Done:_ `rendered()` adds them from `content/eye-level.ts`; `assets:check` passes (227 files).
- [x] 2.3 Play all six realms and Mount Othrys in first person at Low and High, with companions; check readability (D13) and the three-quarter facing of companions
  - _Done:_ every realm's horde and boss seen at High, four realms at Low, the hound companion at eye level. Readable at both. Kronos's glare and point-blank blur are the same with the top-down sheets.
- [x] 2.4 Measure a full horde in first person at Low, Medium and High and record it in `docs/architecture.md`; amend D24 in `docs/decisions.md`; update `docs/art-direction.md`, `docs/content.md` and `art/blender/README.md`; redraw the first-person docs pictures
  - _Done:_ Olympus Low 47.7 fps, Medium 45.1, High 44.7; the Underworld at High 48.7.
- [x] 2.5 `npm run check`, `npm run e2e`, `openspec validate first-person-figures --strict`; PR
  - _Done:_ 725 unit tests, 24 e2e (the first-person test timed out once with two dev servers running; it passes alone, with GPU and without).
- [x] 2.6 Missiles point where they fly (asked for in play, 2026-12-16): turned in their upright plane to their heading on screen, shortened toward or away from the eye, orbiting ones spin; unit tests (FP-47, FP-48)
  - _Found in play:_ every missile used to be an unturned card: arrows and spears always lay sideways, mirrored only by their sideways motion, and enemy missiles always pointed right.
- [x] 2.7 The service worker keeps the eye-level sheets lazily (`ngsw-config.json`, a group before `assets`): the whole cast is 36 MB, and in advance it would grow every install and update from 24 MB to 60 MB; `installable-app` amended (FF-5, FF-6)
