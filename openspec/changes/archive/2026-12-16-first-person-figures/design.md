# Design

## Context

First person (D24) draws every figure as an upright, camera-facing quad from the figure's top-down sheet (`billboards.ts`). Three facts make monsters look rough up close.

**Small sheets.**

- The rendered sheets come from 512 px Cycles renders of the Flare models (D15), packed to 128 px frames; five bosses use 256 px frames.
- The first-person camera has a 62° vertical field of view and sits 52 px above the ground.
- A monster 60 px away therefore gets several screen pixels per sheet pixel: 4–10× at 720p.

**Hard edges.**

- Solid billboards `discard` below alpha 0.5 and write depth.
- The 3D picture (`post.ts`) has no multisampling, and the renderer is made with `antialias: false`.
- So outlines stair-step. The rule that drops the sheet's baked soft shadows (dark, semi-transparent texels) also eats into dark translucent figures.

**The isometric angle.**

- `flare_render.py` keeps each Flare file's camera: orthographic, rotation (60°, 0°, 45°), so it looks down 30°.
- Orthographic scale 4.245 for the hero and heroine files, 7.493 for the Troll.
- Stood up, the figure is squashed by cos 30° = 0.87 and leans into the screen.

**The test render.** A scratch render of the satyr (2026-12-16) used the camera orbited to 10° above the horizon around the isometric frame's centre (0, 0, 1.22).

- The figure stands upright.
- Turned three-quarters toward the viewer (Flare row 3 instead of row 4), its face and chest show, and it still faces right, so the game's mirroring keeps working.
- At the same orthographic scale it fills less than half the frame, so the eye-level render can be framed tighter.

## Goals / Non-Goals

**Goals:**

- Monsters, bosses and companions that look sharp, upright and turned toward the god in first person at Medium and High.
- Same size, place, animation, tints and shading as today (FP-45).
- A clean fallback to today's sheets.

**Non-Goals:**

- Eye-level sheets for the gods' layered figures (co-op), the drawn Flare packs, or code-drawn art.
- A back view for figures walking away.
- Compressed texture formats.
- Any change to top-down.

## Decisions

### 1. Edges: multisampling plus alpha-to-coverage (Medium and High)

- `PostChain`'s picture target gets `samples` from `quality.ts`: 0 at Low, 4 at Medium and High.
  - three.js resolves the multisampled picture before the final pass reads it.
  - The late pass (warnings, enemy missiles) draws into the same target with its depth, as now.
  - The glow targets stay single-sampled.
- Solid billboards set `alphaToCoverage` when samples > 0. The shader then turns the texture's alpha into a sharp, anti-aliased edge:

  ```glsl
  a = clamp((a - 0.5) / max(fwidth(a), 1e-4) + 0.5, 0, 1)
  ```

  It discards only where `a` is 0. At Low it keeps `discard` below 0.5 (uniform `uEdge`), so Low's look and cost are unchanged (FP-41).

- The same holds for ground props, which share the solid batches, and for the drawn packs (FP-46).
- _Alternative rejected:_ blending solid figures with sorting. Thousands of quads would have to be sorted every frame, and depth would be lost.
- _Risk:_ 4× MSAA at High's pixel ratio 2. It is measured; if the frame time suffers, High drops to 2 samples (High already draws at twice the resolution).

### 2. The eye-level render (`flare_render.py`, `VIEW=eye`)

The same script, source file and character script, with these settings:

- **Camera.**
  - First, the isometric frame's centre is worked out: the point where the file camera's view ray passes closest to the platform's vertical axis.
  - The camera then orbits that point to `EYE_ELEVATION` (default 10°), keeping the 45° azimuth.
  - Orthographic scale × `FP_ZOOM`, default 0.75. A character script may set its own; the beasts and bosses whose death falls sideways need more room.
  - 10° matches what the god sees: the eye is 52 px up, and a monster 150–300 px away is seen 5–15° from above at its middle.
- **Facing.** `FP_ROW`, default 3: three-quarters toward the viewer, facing right. The Troll, Horse and beast stagings are checked on their first render, because their platform rows may be turned differently.
- **No shadow.** The shadow catcher is hidden; first person draws its own ground shadow.
- **Size.**
  - The render is `2 × fp frame` (512 for 256 px frames, 1024 for the 512 px boss frames), halved once by the packer.
  - With the tighter framing that is about 2.7× the figure's pixels of today.
- **Same frames.** The same source frames, in-betweens and loops, so the eye-level sheet matches the top-down sheet frame for frame.
- **Normals.** The normal pass runs the same way at the eye-level camera.
- **Anchors** (`anchors/<name>_fp.json`):
  - the feet: the platform origin projected into the eye-level frame, and into the isometric frame from the original camera;
  - both cameras' orthographic scales;
  - the elevation;
  - the head anchors per frame.

`render-all.mjs` gets an `fp` pass. `FP=1` renders the eye-level sheets of the characters in `FP_CAST`, or of the names given, and packs:

- `<name>_fp.png` at twice the frame size, with `--measure` and a new `--edges` check, which fails when any frame has opaque pixels on its border (FF-2);
- `<name>_fp_n.png` at half that.

### 3. Placement from the anchors (no hand-tuned numbers)

`art/blender/eye-level.mjs`, like `heads.mjs`, writes `client/src/content/eye-level.ts`: for each sheet, a scale factor and an origin. They are worked out so the figure keeps its world size and its feet stay where the top-down sheet puts them (FP-45).

- **Scale.** Let `k = scale_fp / scale_td`. Then

  `k = (frame_td / frame_fp) × (ortho_fp / ortho_td) × (cos 30° / cos elevation)`

  - The first two factors keep world size per pixel.
  - The last keeps the on-screen height. The isometric render squashes height by cos 30°; seen from 10° it would grow by 14%, so it is brought back.

- **Origin.** The top-down origin sits a little below the feet. That world offset, `(origin_td − feet_td) × frame_td × scale_td`, is carried over and divided by `frame_fp × scale_fp`, then added to the eye-level feet.
- The generator is a plain function with a unit test (FP-45).

### 4. The manifest (`engine/data/assets.ts`, `content/assets.ts`)

- `AssetFile` gets `firstPerson?: { url; normals; frameWidth; frameHeight }`. `rendered()` adds it for sheets in the eye-level cast.
- `content/eye-level.ts` supplies the placement per file id. It reaches the engine with the manifest, as the rest of the content does: the engine never imports content.
- `npm run assets:check` checks each eye-level sheet: the file is present, each frame is twice the top-down frame size, the frame count matches the top-down sheet, a normal sheet of half the frame size exists, and a placement entry exists (FF-1).

### 5. Loading and choosing a sheet (`engine/phaser/`)

An `EyeLevelSheets` helper sits beside `figure-lighting.ts`, and the first-person view owns it.

- **Loading.**
  - `sheet(textureKey)` returns the eye-level frame source for a top-down texture when it is ready.
  - Otherwise it asks Phaser's loader for `<id>__fp`, and its normals `<id>__fp_n`, once, and returns nothing (FP-42). A failed load marks the sheet `none` (FP-43).
  - It is used only when the first-person quality has `eyeLevel` (Medium and High), so Low and top-down never ask (FP-41, FF-3).
- **Recolours.** A `file~hex` texture gets a recoloured copy of the eye-level sheet, made once with `recolorCanvas` as the top-down copies are. Its normals are the source's (FP-44).
- **Too large.** A sheet whose packed size exceeds `renderer.capabilities.maxTextureSize` is never requested (FF-4).
- **Drawing.**
  - `animate()` still picks the frame index from the top-down animation, so timing, death and walk rate are unchanged.
  - The view then takes that index from the eye-level texture and uses the placement's scale factor and origin.
  - The billboard batch for that texture takes the eye-level normals.
  - A uniform turns off the baked-shadow rule for eye-level sheets, which have no baked shadow. Translucent spirits (the shade) keep their dark parts.
- **Releasing.** When the realm changes, the eye-level sheets of monsters not seen for a while are released, which bounds graphics memory over the endless chain. This uses the same time-out as the view's figure cache.

### 6. The cast

There are 26 sheets: every rendered sheet that first person shows as a monster, boss or companion, recolours included.

- **Monster sheets** (21, 256 px frames): satyr, harpy, stymphalian_bird, centaur_archer, fallen_oracle, marble_sentinel, shade, fury, lampad, orthrus, swamp_serpent, giant_crab, lamia, naiad, siren, triton, drowned_sailor, curete, bronze_guardian, snake_priestess, and zeus (Boreas).
  - Kronos, Hecate, Nyx and Boreas are bosses drawn from 128 px monster sheets at large scale. They get these sheets' 256 px eye-level frames.
- **Boss sheets** (5, 512 px frames): cyclops, cerberus, hydra, scylla, asterion.
- **Render time** is about 21 × 3 min plus 5 × 12 min, roughly 2–2.5 hours.
- **PNG sizes:** about 1.2 MB per monster sheet and 4.5 MB per boss sheet, plus their normals.

### State ownership

- Render settings and placement are data in `art/blender/` and `content/eye-level.ts`.
- The loaded eye-level textures and their recoloured copies belong to Phaser's texture manager.
- Which sheet is ready, loading or `none` belongs to `EyeLevelSheets`, owned by the first-person view.
- The simulation knows nothing of any of it (D5).

### Changed in implementation (PR 1)

- **Facing: row 5, not row 3.** The full satyr render showed that row 3 turns the figure three-quarters _away_ from the viewer; the scratch test had been misread. Row 5 turns it toward the viewer, still facing right, so mirroring works as planned.
- **Framing.** At zoom 0.75 the death fall ran off the bottom and side of three frames, and `--edges` caught it.
  - The default is now `FP_ZOOM` 0.85, with the camera aimed `FP_DROP` 0.06 of the isometric frame lower, leaving room below the feet for a fall toward the viewer.
  - The render stays at the character's own resolution (512 for 128 px sheets), halved once into 256 px frames. That is about 2.35× the figure's pixels of before.
- **Placement in the engine.**
  - `content/eye-level.ts` holds each render's raw view: the feet in both frames, both orthographic scales and elevations, and the frame size.
  - `eyeLevelPlacement` (`engine/data/assets.ts`) works out scale and origin per sprite. Sprites sharing a sheet may have their own scale and origin (Kronos on the marble sentinel's sheet), so one precomputed origin per sheet would not do.
  - The scale is uniform: proportions stay true, and the height matches the top-down sheet's.
- **Plain images, not Phaser's loader.** A Phaser texture is also uploaded into Phaser's own WebGL context, which would double the graphics memory of every eye-level sheet. `EyeLevelSheets` loads them as images that only the 3D view uploads. It lets a sheet go after a minute unseen, which bounds the endless chain without watching realm changes.
- **Smooth edges only where samples exist.** `uEdge` follows the sample count the device actually grants. A device with no multisampling keeps the hard test, rather than outlines that grow by half a texel.
- **Health bars** keep the top-down sheet's head height. The eye-level frame has more room above the head, at the same figure height.
- **Asset check.** `check-assets.mjs` imports `content/assets.ts` with Node, which now imports the generated `eye-level.ts`. A resolve hook maps extensionless relative imports to their `.ts` file.

## Risks / Trade-offs

- **Graphics memory.** A 2048 px monster sheet takes 16 MB, plus 5 MB of mipmaps; a 4096 px boss sheet takes 64 MB. With about six monster types, a boss and normals, a realm needs about 250 MB at High. This is acceptable for desktop GPUs at Medium and High. Low stays as today, and releasing sheets bounds the endless chain.
- **Repository size.** The PNGs add about 50–60 MB. WebP or KTX2 compression is a possible follow-up, not part of this change.
- **Always three-quarters front.**
  - A monster walking away still faces the viewer.
  - Companions often walk beside or ahead of the god, and may look as though they walk backwards. This is checked in play.
  - A back view is a follow-up that would double renders and download.
- **Framing.** The tighter framing can clip the beasts' deaths and wide weapon swings. The `--edges` check catches it at pack time, and a character script widens its `FP_ZOOM`.
- **Two looks of one monster.** Top-down and first person differ in angle on purpose. Colours, recolours, tints and normals come from the same model, so the cast stays one source (D15). D24 is amended to say so.
- **Performance.** Multisampling and larger textures are measured with `PERF_DEVICE=desktop PERF_VIEW=first-person node scripts/perf/phone.mjs`, at Low, Medium and High, before and after.

## Migration Plan

- No save changes.
- A player at Low, or a player who never uses first person, sees no difference.
- Rollback is reverting the PRs; the top-down sheets are untouched throughout.

## Open Questions

None. The elevation (10°) and zoom (0.75) are starting values and are tuned on the satyr in PR 1.

### Changed in implementation (PR 2)

- **Framing per character.** Seven of the 25 sheets touched the frame's edge at the default framing, so their scripts set their own: Zeus, the Stymphalian bird, the swamp serpent and the giant crab aim lower (their falls and legs reach toward the viewer); the centaur, the Cyclops and Asterion aim higher and wider (a raised bow, overhead swings). `render-all.mjs` now renders the whole list, reports every clipped sheet at the end and fails, instead of stopping at the first.
- **Missiles.** In play the owner saw arrows and spears pointing the wrong way. Upright quads may now turn in their own plane, and missiles turn to their heading on screen and shorten toward or away from the eye (FP-47, FP-48).
- **Offline cache.** The 26 sheets are 36 MB. Kept in advance, as every other file is, they would make each install and update two and a half times as large, so the service worker keeps them once used (FF-5, FF-6).
