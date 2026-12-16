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
- The same layering as top-down, so skins and the evolution glow work without per-combination renders.
- No new cost to top-down players; a few MB, loaded lazily, for first person.

**Non-Goals:**

- Other gods' hands, a hide-hands setting, hands in top-down, new rules, 3D models (see proposal).
- Inverse kinematics, or hands that reach for pickups or react to specific monsters.

## Decisions

### 1. A third Blender view: `VIEW=hands`, with poses made for it

**Found by a test render (2026-12-16).** Flare's own frames were rendered from the eyes first:

- In the stance and the walk the hands hang some 50° below the line of sight, outside first person's 31° half view.
- In the cast and the shot the camera sits inside the shoulders.

So the hands are **posed for first person** instead (`hands.py`), still on Flare's models and rig:

- **Only the arms.** Every vertex weighted mostly to a bone other than the arms' is deleted, and parts attached to other bones (head, laurel, helm, cuirass, cape) are hidden.
- **The fingers** keep their grip from Flare's first stance frame; every other bone starts at rest.
- **Hands by IK.** An IK constraint (chain of two) puts each hand at a keyed point given in metres from the eyes (forward, right, up), with the elbow toward a pole out and down.
- **The weapon's direction.** A Copy Rotation on the hand turns it so the weapon's working end points along a keyed direction, with the knuckles toward a second one. The weapon's axis in the hand's own space was measured per body type and strike group in the rest pose of Flare's layer files (`AXES`). A per-body roll (`ROLLS`) fixes the heroine's bow.
- **Keys.** Source frames 1–4 are the ready pose, breathing a centimetre; 5–8 are the strike. With the in-between frames (D15 pipeline) that is **16 frames**: ready 0–7, strike 8–15. The ready pose loops (4 → 1), and the strike's last in-between leads back to the ready pose (8 → 1).
- **Camera.** Perspective at the eyes (the head bone's root, 12 cm up, in the rest pose), looking along the figure's facing, 62° vertical field of view like first person's, near clip 5 cm.

The strike groups, from the test renders:

| Group  | Weapons                                         | Strike                                                             |
| ------ | ----------------------------------------------- | ------------------------------------------------------------------ |
| thrust | thunder spear, trident, bident, spear of Athena | cocked back, then thrust toward the centre, the point forward      |
| chop   | war hammer, soul scythe                         | raised over the shoulder, then brought down forward                |
| slash  | flaming sword                                   | wound up over the right shoulder, then swept across to the left    |
| cast   | lightning orb, thunderbolt                      | lifted, then pushed forward, the tip toward the centre             |
| draw   | divine bow (left hand)                          | the right hand takes the string, draws it back and lets go         |

Alternatives considered:

- **Flare's frames from the eyes.** Shown above not to work.
- **Flare's frames from a camera behind and above the shoulder.** The hands would show, but the perspective would not be first person's, and the swing would still leave the view.
- **Re-using the eye-level or isometric sheets.** These are seen from outside the figure, so the arm would face the wrong way.
- **A hand-drawn or procedural arm.** It would break D15 (one cast, one look) and not match the skins.

### 2. The sheets

| Layer   | Sheets                                                         | Count |
| ------- | -------------------------------------------------------------- | ----- |
| Arms    | `<god>_hands_<group>` (Zeus, Hades, Poseidon, Athena × 5 groups) | 20    |
| Weapons | `weapon_<body>_<weapon>_hands` (10 weapons × hero, heroine)     | 20    |

- **Arms per group.** The arm moves differently in each strike, so a god has one arms sheet per strike group. A run loads only the held weapon's group (two sheets: arms and weapon).
- **Armour is not drawn.** The armour looks' only parts on the arms are the shoulder plates, which never came into view in the test renders.
- **Weapon layers** are rendered on Flare's layer file for the weapon's kind (`WEAPON_KINDS`). Its body is already a holdout there, so it is stripped to the arms and hides the shaft inside the fist. The weapon sheet uses its own strike group.
- **Frame size.** The whole 16:9 camera frame, so a sheet is drawn over the whole view and the perspective is first person's. The bow's arms reach both sides of the centre, so the frame is not cropped.
  - Rendered at 1536 × 864, packed at half that: **768 × 432 per frame**, 16 frames in a 4 × 4 sheet (3072 × 1728, about 21 MB of graphics memory).
  - Drawn at about 2.5× on a 1080p screen. If that looks soft in play, the frames grow in step 2 (more download and memory).
- **Size estimate.** Each sheet is mostly transparent: about 0.3–0.8 MB, plus normals at half the size. About 25–35 MB for all 40, of which a run loads 2.
- **The manifest.** `AssetFile` gains `hands?: Partial<Record<StrikeGroup, { url, normals, frameWidth, frameHeight }>>`. It is nested like `firstPerson`, so a run never preloads it. _Built (step 1):_ the god's arms sit on its figure's own file (`<god>_body`) rather than on a new `figure.hands`, and each weapon's sit on its layer file (`weapon_<body>_<weapon>`). That way the view finds both from what it already draws, with no new content field. Each weapon names its strike group in its content (`strike`), and a weapon's hands sheet is keyed by that group. With these, `assets:check` can check:
  - every god has all five groups and every weapon both bodies;
  - frame counts and sizes;
  - normals at half size (FH-13).
- **Skins.** _Built (step 2):_ a skin is one colour multiplied over the god's figure (`recolor`, which `withSkins` already sets on `<god>_body@<skin>`). The arms take the same colour as a tint in the shader, so a skin needs no sheets or entries of its own.

### 3. Drawing: a hands layer in the first-person view

A new `hands.ts` holds a `HandsView` class. It owns a small orthographic Three.js scene. _Built (step 1):_ it is drawn last into the picture, after the glow is taken and before the final grade and vignette (`PostChain.render`'s `over`). The 2D overlay (minimap, markers, HUD) stays above it.

- **Why there.** Taken after the glow, the world's bloom never bleeds onto the arm, and the hands are drawn outside the fog, so the realm's darkness never hides them. Drawn before the grade, they take the same colour grade and vignette as the world. Drawn after the grade, they looked brighter and more saturated than everything around them.
- **Quads.** One quad per layer (arms, weapon) with the same frame index, fitted to the screen's height:
  - The frame covers the view: its height is the screen's height, centred, so on a screen wider or narrower than 16:9 the perspective holds and the sides are cut or left empty.
  - **Phones** (touch controls): the same, so the arm meets the screen's edge; the joystick and dash button are DOM above it.
  - The HUD is DOM above the canvas, so it stays on top without work.
- **Shading.** A small lit-sprite shader:
  - colour times (ambient + the nearest lights at the god's position), with the normal sheet at Medium and High;
  - flat ambient plus light at Low, like the billboards' Low path;
  - _Built (step 2):_ no glow quad. The weapon's shader adds its own colour times `evolutionColor`, pulsing as in top-down (0.45 + 0.2 sin), which is what top-down's additive copy of the layer amounts to.
  - The lights come from the view's existing light list (`lights.ts`) at the god's position, so a brazier lights the arm (FH-12).
- **Loading.** `HandsView` loads the sheets it needs the first time they are needed, as plain images the way `EyeLevelSheets` does (not Phaser's loader):
  - a part whose sheet is not ready, or failed, is skipped (FH-11);
  - unused hands textures are released 30 s after they were last drawn (a weapon or god changed), and with the view on realm change.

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
- **Which strike.** The held weapon's strike group picks the arms sheet; both sheets share the frame index.

### State ownership

| State                                                         | Owner                                                           |
| ------------------------------------------------------------- | --------------------------------------------------------------- |
| `strikes` counter                                             | Simulation (`Player`), carried by the snapshot                  |
| Which weapon is held, its evolution colour, the skin           | Simulation-derived (`playerLook`), read by the view             |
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

- **Flare's animations from the eyes** were the main risk, and the test render confirmed it (decision 1). Posing the arms for first person resolves it.
  - The remaining risk is taste: the poses are tuned by eye on test renders, and again in play (tasks).
  - The heroine's bow still needs tuning in step 2.
- **Low-poly up close.** The Flare meshes are low-poly, and the fists are simple.
  - In the test renders, smooth shading makes them read as hands, not as polygons.
  - A 768 × 432 frame is drawn at about 2.5× on a 1080p screen. If it looks soft in play, the frames grow in step 2 (more download and memory).
- **Covering threats.** At rest the weapon stands to the right of the centre and the arm meets the screen's edge low. A strike crosses toward the centre for about a tenth of a second.
  - FH-1 is checked in play at Low and High.
- **Graphics memory.** Two sheets of about 21 MB, plus normals at a quarter of that, while first person is on. They are released when the god's weapon changes group and when first person is left.
- **Motion sickness.** Bob and sway can make some players ill. They are small, and Screen shake off removes them.
- **Snapshot format bump.** Hosts and guests on different builds cannot play together across the release, as with every format bump.
- **Render time.** 40 sheets × 1.5–3 minutes on the GPU.
