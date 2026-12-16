# Design

## Context

- **First person** (`engine/phaser/first-person/`, D24) draws the world with Three.js. It draws every figure as an upright billboard from its sheet. The god's own figure is skipped: the camera sits at its eyes (FOV 62° vertical).
- **Top-down** draws the god from three layers on the same frame (spec: god-appearance, `world-view.ts` `gear()`):
  - `<god>_body`, the empty-handed figure;
  - `armour_<body>_<1-3>`, tinted by the armour's colour;
  - `weapon_<body>_<weapon>`, plus a pulsing glow copy in the evolution's colour.
- **The held weapon** is `playerLook(loadout).weapon`: the highest level, the first on a tie (`engine/sim/look.ts`). A room's guests get it from the snapshot (`FramePlayer.gear`).
- **The swing.** The top-down swing plays when the ability fires, seen as a change in the per-god counter `casts` (u8, in the snapshot). No counter exists for weapon attacks; the `attack` event has no player id and only sweeps and novas emit it.
- **Rendering.** The Blender pipeline already renders the gear layers (`gear.py`, `weapon_layer.py`, `armour_layer.py`) with holdouts, plus normal sheets and eye-level sheets (`VIEW=eye`).
- **Settings.** Screen shake is a save setting (`screenShake`) the top-down scene already reads.

## Goals / Non-Goals

**Goals:**

- The god's arms and held weapon on screen in first person, at every quality, from Blender renders of the same models.
- Walk bob and sway, turn lag, dash dip, hit jolt, fall and rise in code. The weapon's own strike comes from the render.
- The same layering as top-down, so armour colour, skins and the evolution glow work without per-combination renders.
- No new cost to top-down players; a few MB, loaded lazily, for first person.

**Non-Goals:**

- Other gods' hands, a hide-hands setting, hands in top-down, new rules, 3D models (see proposal).
- Inverse kinematics, or hands that reach for pickups or react to specific monsters.

## Decisions

### 1. A third Blender view: `VIEW=hands`

`flare_render.py` gains `VIEW=hands`:

- **Camera.** Perspective, at the `Head` bone's world position, offset a little back and up so the near clip does not cut the cheek. Aimed along the figure's facing (Flare's row 4, the right-facing direction it already renders) and tilted down by first person's default pitch. Field of view 62° vertical, aspect 16:9.
- **Head hidden.** The head and hair vertices are hidden by bone weight (Head and Neck groups) so nothing of the face crosses the lens. A fixed head-hiding radius is the fallback, for meshes without those groups.
- **Frames.** Only the frames the hands need:
  - the stance (source 0–3);
  - one strike per weapon kind: staff, longsword, hammer and scythe use the swing (12–15); wand and rod use the cast (24–27); longbow uses the shot (28–31).
  - With the in-between frames (D15 pipeline) that is 8 + 8 = **16 frames**: stance 0–7, strike 8–15.
  - The sheet holds the stance and the strike only; walking is done in code (decision 4).
- **Frame size.** 512 × 288 (16:9), cropped to the lower right two thirds of the camera frame. The sheets hold only the region where the arm and weapon can appear, and a 16:9 frame maps onto the screen without distortion at any aspect by fitting the height.
- **Normals and holdouts.** Normals come from the same render at half size. Each layer is rendered with the others as holdouts, exactly as `gear.py` does for top-down, so the layers stack on the same frame.

Alternatives considered:

- **Re-using the eye-level or isometric sheets, cropped.** These are seen from outside the figure; the arm would face the wrong way.
- **A hand-drawn or procedural arm.** It would break D15 (one cast, one look) and not match the skins.

### 2. The sheets

All sheets are per body type (hero or heroine), as the top-down layers are:

| Layer   | Sheets                                             | Count |
| ------- | -------------------------------------------------- | ----- |
| Arms    | `<god>_hands` (Zeus, Hades, Poseidon, Athena)      | 4     |
| Armour  | `armour_<body>_<look>_hands`, neutral grey, tinted | 6     |
| Weapons | `weapon_<body>_<weapon>_hands` (10 weapons)        | 20    |

- **Strike per sheet.** The arms and armour sheets need the strike of every weapon kind, because the arm moves differently in a swing, a cast and a shot. So arms and armour sheets hold the stance plus **three** strikes: 8 + 3 × 8 = 32 frames, in the order swing, cast, shot. Weapon sheets hold the stance and their own kind's strike: 16 frames, with the strike in the slot its kind uses (the frame layout table in the README).
- **Weapon kinds.** `WEAPON_KINDS` in `render-all.mjs` (staff, longsword, longbow, wand, rod) names each weapon's Flare file. A `STRIKE` table maps each kind to swing, cast or shot.
- **Size estimate.** 30 sheets, each mostly transparent, about 0.2–0.6 MB: about 10–15 MB for all, of which a run loads 2–3 sheets.
- **The manifest.** `AssetFile` gains `hands?: { frames, frameWidth, frameHeight }`. Gods' figures name their arms sheet (`figure.hands`), the gear files their hands versions, so `assets:check` can check:
  - every god, armour look and weapon has hands;
  - frame counts and sizes;
  - normals at half size (FH-13).
- **Skins.** `withSkins` adds `<god>_hands@<skin>` with the skin's recolour, as it does for the figure.

### 3. Drawing: a hands layer in the first-person view

A new `hands.ts` holds a `HandsView` class. It owns a small orthographic Three.js scene, drawn after the world and its post effects and before the 2D overlay (minimap, markers, HUD).

- **Why after the post effects.** Glow and grading would otherwise bleed the world's bloom onto the arm, and the arm must never be fogged by the realm's darkness.
- **Quads.** One quad per layer (arms, armour, weapon, weapon glow) with the same frame index, placed by `handsPlacement(width, height, phone)`:
  - **Desktop.** The sheet's frame is fitted to 0.62 of the screen height, anchored to the bottom right. Its left edge stays right of the screen's centre (FH-1).
  - **Phones** (narrow screens, touch controls). The frame is 0.5 of the height and sits lower, so the dash button and joystick stay clear.
  - The HUD is DOM above the canvas, so it stays on top without work.
- **Shading.** A small lit-sprite shader:
  - colour times (ambient + the nearest lights at the god's position), with the normal sheet at Medium and High;
  - flat ambient plus light at Low, like the billboards' Low path;
  - the armour tinted by `armourColor`; the glow quad additive, pulsing in `evolutionColor` as in top-down.
  - The lights come from the view's existing light list (`lights.ts`) at the god's position, so a brazier lights the arm (FH-12).
- **Loading.** `HandsView` asks Phaser's loader for the sheets it needs, the first time they are needed, through the same lazy path `EyeLevelSheets` uses:
  - a part whose sheet is not ready, or failed, is skipped (FH-11);
  - unused hands textures are released when the god or the weapon changes and on realm change.

### 4. Motion in code

`handsMotion(state, input, dt)` is a pure function, unit-tested, so the numbers can be tuned without Three.js. It returns an offset (x, y), a roll and a drop, all in screen-height units:

- **Walk.** A phase advances with the god's speed (its position change per frame over its walk speed). The bob is a figure-eight: x = sin(phase) · 0.012, y = |cos(phase)| · 0.018. Its amplitude eases in and out over 0.15 s, so stopping settles it (FH-4).
- **Turn lag.** The view's yaw change per second, low-pass filtered, shifts x opposite to the turn (at most 0.03) and rolls a little.
- **Dash.** On a `dash` event of the local god the hands drop 0.06 and roll back over the dash's length, then ease back (FH-5).
- **Hit.** On `playerHurt` of the local god, a 0.12 s jolt away from the hit's side.
- **Fallen.** While the god is down the drop eases to 1 (out of view) over 0.4 s, and back on `playerRevived` (FH-6).
- **Screen shake off.** All offsets are 0; the strike frames still play (FH-7).
- **Idle.** The stance frames loop as the sheet's idle (breathing), with no offset.

### 5. The strike, and the counter it needs

- **The trigger.** The strike plays when either per-god counter changes:
  - `casts` (the ability, already there);
  - a new counter **`strikes`** (u8, wrapping at 256), incremented in `updateWeapons` when the god's held weapon fires and `fire` returns true.
- **Shared helper.** `look.ts` gains `heldWeapon(loadout)`, used by both `playerLook` and `updateWeapons`, so "held" has one definition.
  - It is a loop over at most six weapons per successful fire.
  - It is drawing-only state, like `casts`: no rule reads it.
  - Determinism (D5) is untouched: it is derived state, it consumes no RNG, and it does not change any rule's input.
- **Always-on weapons.** A weapon whose behavior is `continuous` (orbit) never fires in this sense, so its strike plays only on the ability (spec scenario in "The strike in first person").
- **Rooms.** `strikes` goes into the snapshot next to `casts`; `SNAPSHOT_FORMAT` goes 11 → 12, so mismatched builds refuse each other as they do today (D16). Guests see their own strikes (FH-10).
- **Pacing.** The strike plays its sheet frames at 20 fps (0.4 s, as top-down's swing). A new strike while one is less than half played is remembered and starts at the halfway point. Further ones are dropped. A strike past halfway restarts at once (FH-9).
- **Which strike.** The weapon kind's slot in the arms and armour sheets (swing, cast or shot) and the weapon sheet's strike frames; the frame index is shared by all layers.

### State ownership

| State                                                         | Owner                                                           |
| ------------------------------------------------------------- | --------------------------------------------------------------- |
| `strikes` counter                                             | Simulation (`Player`), carried by the snapshot                  |
| Which weapon is held, armour look, colours                    | Simulation-derived (`playerLook`), read by the view             |
| Hands motion, strike timing, loaded textures                  | Phaser layer (`first-person/hands.ts`), per view, never saved   |
| Screen shake                                                  | Angular settings (save), passed to the view in `FirstPersonSettings` |
| Sheets, placement data                                        | Content (`content/assets.ts`), through the manifest             |

Angular gains nothing new: no component, no per-frame update.

### Decisions relied on

- **D2/D3:** Three.js stays in `first-person/`, and content reaches the engine through the manifest.
- **D5:** determinism; the counter uses no RNG.
- **D9 and D15:** Flare-derived renders, credited, one cast and one look.
- **D13:** readability; the centre stays clear, the hands are never fogged, the HUD stays on top.
- **D16:** host authority, with the snapshot format bumped.
- **D18:** the service worker; hands sheets are lazy like the eye-level group.
- **D24:** first person, amended to say the god's hands are drawn.

## Risks / Trade-offs

- **Flare's animations were made to be seen from outside.** From the eye, a swing may pass through the lens or leave the frame, and a cast may hide the hand behind the forearm.
  - Mitigation: tune the camera offset per body, and per kind if needed (script overrides, as eye-level framing does).
  - If a kind's strike still reads poorly, that kind uses its stance frame with a code-made motion instead (a thrust or arc of the quad), recorded in tasks.
- **Low-poly up close.** The Flare meshes are low-poly and their textures small. Seen at 0.62 of the screen height, the arm may look rough.
  - Mitigation: render at 512 px with Cycles' smooth shading, and fit the arm so it fills the frame.
  - If it still looks poor, render at 768 × 432 (more download).
- **Covering threats.** The lower right shows enemies close to the god's right.
  - Mitigation: the placement keeps the arm right of the centre; the arm is drawn opaque but small. FH-1 checks it in play at Low and High.
- **Motion sickness.** Bob and sway can make some players ill. They are small, and Screen shake off removes them.
- **Snapshot format bump.** Hosts and guests on different builds cannot play together across the release, as with every format bump.
- **Render time.** About 30 sheets × 1–3 minutes on the GPU.
