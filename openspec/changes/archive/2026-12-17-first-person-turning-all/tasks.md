## 1. Renders

- [x] 1.1 Side and away sheets for cyclops, cerberus, hydra, scylla, asterion (the hydra's side and Cerberus's away facings clipped at the usual zoom and were rendered at `FP_ZOOM=1.0`)
- [x] 1.2 `FP_CAST` adds the god bodies and their gear layers; render all three facings; fix clipped frames (the hero's thunder spear, trident and spear of Athena away facings clipped at one frame and were rendered at `FP_ZOOM=0.95`)
- [x] 1.3 Regenerate `content/eye-level.ts`; `assets:check` passes (56 sheets, 55 with facings; 587 files licensed)

## 2. View

- [x] 2.1 Bosses turn (toward only while an attack winds up, as the host knows it)
- [x] 2.2 `drawGod` at eye level with its gear, in a facing, all or nothing
- [x] 2.3 Unit tests for the all-or-nothing choice (`facing.spec.ts`)

## 3. Check

- [x] 3.1 Play at High: a boss turning, another god (room or debug); Low and top-down fetch nothing new (Asterion fetched and drawn turned in the Labyrinth; Hades and Athena in a room turn with armour and weapon; the top-down Low guest fetched no eye-level sheet)
- [x] 3.2 Measure frame time; docs; full check, e2e, validate; PR; archive; merge; release (High 39.1 to 39.7 fps against 38.7 to 41.3 before; PR #104 green; released with the mouse fix as v0.24.1)
