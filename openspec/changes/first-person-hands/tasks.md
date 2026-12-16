# Tasks

## 1. Hands for one god, end to end (PR 1)

- [ ] 1.1 `heldWeapon(loadout)` in `look.ts`, used by `playerLook`; a `strikes` counter on `Player` (u8, wrapping) incremented in `updateWeapons` when the held weapon fires; `strikes` in the snapshot and `SNAPSHOT_FORMAT` 12; unit tests: held weapon ties, counting only the held weapon, orbit never counting, the snapshot round trip (FH-10)
- [ ] 1.2 `VIEW=hands` in `flare_render.py`: camera at the head bone (offset back and up), facing along the figure, FOV 62°, head hidden by bone weight, the stance and the strike frames by kind, cropped 512 × 288 frame, normals at half size, holdouts as `gear.py`
- [ ] 1.3 A hands pass in `render-all.mjs` (`HANDS=1`): `<god>_hands`, `armour_<body>_<look>_hands`, `weapon_<body>_<weapon>_hands`, the `STRIKE` table by kind, the frame layout (arms and armour 32 frames, weapons 16); README section
- [ ] 1.4 Render Zeus's arms, the hero's three armour looks and the hero's thunder spear; tune the camera offset in play until the swing reads from the eye (or record the code-made fallback for the kind)
- [ ] 1.5 `hands` on `AssetFile`, `figure.hands` on gods, the gear files' hands entries; `assets:check` checks hands sheets, frame counts and normals; unit test (FH-13, FH-15)
- [ ] 1.6 `handsMotion()`: walk bob and sway, turn lag, dash dip, hit jolt, fallen drop, Screen shake off; unit tests (FH-4, FH-5, FH-6, FH-7)
- [ ] 1.7 Strike pacing (start, remember one, halfway restart) from `strikes` and `casts`; unit tests (FH-8, FH-9)
- [ ] 1.8 `HandsView` in `first-person/hands.ts`: lazy sheets through the eye-level loading path, the layers on one frame, placement (desktop, phone), lit-sprite shader (normals at Medium and High, Low flat), armour tint, drawn after the post effects; release on god, weapon and realm change; `screenShake` in `FirstPersonSettings`; unit tests for placement and loading (FH-1, FH-11)
- [ ] 1.9 Service worker: hands sheets in the lazy group (`ngsw-config.json`); check the built `ngsw.json` (FH-16)
- [ ] 1.10 Play Zeus in first person at Low and High: walk, turn, dash, take a hit, fall in a room and be revived, a fast spear; check that the centre stays clear (D13) and on a phone viewport; measure a full horde in first person at Low, Medium and High; `npm run check`, `npm run e2e`; PR

## 2. Every god and weapon (PR 2)

- [ ] 2.1 Render the arms of Hades, Poseidon and Athena, the heroine's three armour looks, and all 10 weapons on both bodies; tune per-kind framing where a strike leaves the frame
- [ ] 2.2 The evolution glow quad (additive, pulsing in the evolution's colour); skins: `withSkins` adds `<god>_hands@<skin>`; unit test (FH-3)
- [ ] 2.3 Play every god with each kind of weapon (staff, sword, bow, wand, rod) in first person at Low and High, with armour looks, a skin, an evolved weapon, a stronger weapon taking over (FH-2), and a lit realm (FH-12); check the layers line up (FH-14)
- [ ] 2.4 Measure download (sheets per run, total), and a full horde in first person; record in `docs/architecture.md`; amend D24 in `docs/decisions.md`; update `docs/gameplay.md`, `docs/art-direction.md`, `docs/content.md` (credits) and `art/blender/README.md`; redraw the first-person docs pictures
- [ ] 2.5 `npm run check`, `npm run e2e`, `openspec validate first-person-hands --strict`; compare the finished change against every FH scenario; PR
