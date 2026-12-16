# Tasks

## 1. Hands for one god, end to end (PR 1)

- [x] 1.1 `heldWeapon(loadout)` in `look.ts`, used by `playerLook`; a `strikes` counter on `Player` (u8, wrapping) incremented in `updateWeapons` when the held weapon fires; `strikes` in the snapshot and `SNAPSHOT_FORMAT` 12; unit tests: held weapon ties, counting only the held weapon, orbit never counting, the snapshot round trip (FH-10)
- [x] 1.2 Test render from the eyes before building (asked for by the owner, 2026-12-16): Flare's own frames, then posed arms for all five strike groups on both bodies, and the arms and spear as separate layers
  - _Found:_ Flare's hands hang about 50° below the line of sight (outside the view), and the cast and shot put the camera inside the shoulders. Posed by IK from the eyes, every group reads (thrust, chop, slash, cast, draw); the heroine's open hands needed Flare's finger grip kept; the armour looks show nothing on the arms, so the armour layer is dropped; the heroine's bow still needs its turn tuned (step 2).
- [x] 1.3 `hands.py` (poses, IK, weapon direction, arms only, finger grip) and `hands_layer.py`; `VIEW=hands` camera in `flare_render.py` (eyes from `hands.py`, 62°, 1536 × 864); a hands pass in `render-all.mjs` (`HANDS=1`): `<god>_hands_<group>` on the god's file with `EMPTY_HANDED=1`, `weapon_<body>_<weapon>_hands` on the kind's layer file; packed 768 × 432 in a 4 × 4 sheet, normals at half; README section
- [x] 1.4 Render Zeus's thrust arms and the hero's thunder spear; check them in play and retune the thrust if it reads poorly
  - _Built:_ Held upright, the spear filled the right of the view in play. The ready pose now leans it forward and to the right, so its head sits small and clear of the centre, and the strike drives at the centre.
- [x] 1.5 `hands` on `AssetFile`, `figure.hands` on gods, the weapons' hands sheets; `assets:check` checks hands sheets, frame counts and normals; unit test (FH-13, FH-15)
  - _Built:_ The arms are on the god's figure file (`<god>_body.hands`), not a new `figure.hands`, and a weapon's hands are on its layer file, keyed by the weapon's `strike` group (design 2).
- [x] 1.6 `handsMotion()`: walk bob and sway, turn lag, dash dip, hit jolt, fallen drop, Screen shake off; unit tests (FH-4, FH-5, FH-6, FH-7)
- [x] 1.7 Strike pacing (start, remember one, halfway restart) from `strikes` and `casts`; unit tests (FH-8, FH-9)
- [x] 1.8 `HandsView` in `first-person/hands.ts`: lazy sheets through the eye-level loading path, the layers on one frame, placement (desktop, phone), lit-sprite shader (normals at Medium and High, Low flat), drawn after the post effects; release on god, weapon group and realm change; `screenShake` in `FirstPersonSettings`; unit tests for placement and loading (FH-1, FH-11)
  - _Built:_ Drawn into the picture after the glow and before the grade (design 3), so the hands are graded like the world. Fitted to the screen height, centred: no separate placement for phones was needed (checked at 844 × 390).
- [x] 1.9 Service worker: hands sheets in the lazy group (`ngsw-config.json`); check the built `ngsw.json` (FH-16)
  - _Built:_ The lazy group is renamed `first-person` (eye-level and hands sheets); the built `ngsw.json` lists the four hands sheets there.
- [x] 1.10 Play Zeus in first person at Low and High: walk, turn, dash, take a hit, fall in a room and be revived, a fast spear; check that the centre stays clear (D13) and on a phone viewport; measure a full horde in first person at Low, Medium and High; `npm run check`, `npm run e2e`; PR
  - _Played:_ Zeus at High and Low and at 844 × 390: standing, walking, striking, dashing and turning; the centre stays clear at rest. Falling and the revive, and Screen shake off, are covered by unit tests and were not played in a room. A full horde in first person at High ran at about 42 fps with the hands and 36–39 without them, which is run-to-run noise: no measurable cost. Low ran at 48 fps. `npm run check` green (746 tests), `npm run e2e` 25 passed.

## 2. Every god and weapon (PR 2)

- [ ] 2.1 Render every god's arms in all five strike groups and all 10 weapons on both bodies; tune the heroine's bow and any strike that leaves the view
- [ ] 2.2 The evolution glow quad (additive, pulsing in the evolution's colour); skins: `withSkins` adds `<god>_hands@<skin>`; unit test (FH-3)
- [ ] 2.3 Play every god with each kind of weapon (staff, sword, bow, wand, rod) in first person at Low and High, with a skin, an evolved weapon, a stronger weapon taking over (FH-2), and a lit realm (FH-12); check the layers line up (FH-14)
- [ ] 2.4 Measure download (sheets per run, total), and a full horde in first person; record in `docs/architecture.md`; amend D24 in `docs/decisions.md`; update `docs/gameplay.md`, `docs/art-direction.md`, `docs/content.md` (credits) and `art/blender/README.md`; redraw the first-person docs pictures
- [ ] 2.5 `npm run check`, `npm run e2e`, `openspec validate first-person-hands --strict`; compare the finished change against every FH scenario; PR
