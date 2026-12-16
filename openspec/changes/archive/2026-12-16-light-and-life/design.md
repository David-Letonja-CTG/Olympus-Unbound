# Design

## Context

- **Top-down view** (Phaser 4.2):
  - The world is drawn in depth bands. The y-sorted figures and obstacles are darkened by the light map: a low-resolution texture cleared to the realm's ambient colour, with every frame light stamped in, laid over the world with MULTIPLY.
  - A silhouette layer above the darkness keeps monsters readable (D13).
  - Figures cast a round shadow image from a pool.
  - Effects listen to `SimEvent`s (`attack`, `hit`, `kill`, `splash`, …) through `Effects`.
- **First-person view** (Three.js, D24):
  - The same ground canvas, figures as instanced billboards.
  - Lights arrive through the shared `LightSink`, and the strongest near the eye go into the shaders as point lights: 4, 8 or 16 by quality.
  - It has no post-processing.
- **The ground canvas** is painted once per run by `GroundBuilder` from the arena data: base colours and patterns by `GroundPainter`, then grass strokes, pebbles, roads and shading in `decorate()`. Both views use it.
- **Character sheets** are rendered in Blender (`art/blender/flare_render.py`, Cycles, one shared camera and sun, D15) and packed by `client/scripts/pack-sheet.mjs`.
  - They load with the run (`asset-pipeline / character sheets load with the run`).
  - Recoloured monsters are copies of a sheet multiplied by a colour, made at load.
- **Phaser 4** has built-in per-pixel lighting: `setLighting(true)` on a game object with a normal map, scene lights from `this.lights`, and a renderer-wide `maxLights`.

## Goals / Non-Goals

**Goals:**

- Figures shaded by direction in both views at Medium and High, from rendered normals.
- Battle marks and ground clutter in both views.
- Shadows cast away from the light in top-down.
- Glow, grading and a vignette in first person.
- Stone relief at High.
- Low: same look and cost as today.
- Medium and High: a full horde keeps 60 fps on the reference desktop (GTX 1660, 1280×720), and first person stays at least as smooth as top-down.

**Non-Goals:**

- Eye-level or 8-direction sprites, real 3D walls, and the god's hand in first person. These are the next change.
- Shadows cast by figures in first person, which keep their blob shadows.
- Specular highlights or materials per character: diffuse light only.
- Lighting the HUD, projectiles, pickups or telegraphs: these stay unlit for readability.
- Changing the simulation, saves or room messages.

## Decisions

Relies on:

| Decision | What this change needs from it |
|---|---|
| D2/D3 | Layers: all of this lives in `engine/phaser/` and `engine/phaser/first-person/`; content only adds data. |
| D4 | Clutter is data on terrain types; marks come from event kinds and elements, never from weapon IDs. |
| D5 | No gameplay randomness: marks and clutter use their own view-side streams, seeded by the arena's seed. |
| D9/D12/D15 | Normals come from the same Blender sources, camera and sun; no new external art. |
| D13 | Readability. |
| D24 | Three.js only in `first-person/`. |

### 1. Normal sheets from a second Blender pass

- `flare_render.py` renders each frame twice:
  - the colour render as today;
  - then a normal render, with the view layer's material override set to an emission shader that outputs the camera-space normal as colour (`n * 0.5 + 0.5`). It uses 1 sample, no denoising, the shadow catcher hidden and the same alpha.
- Frames go to `<out>/normals/`.
- `pack-sheet.mjs` gains `--normals <dir>`. It packs the normal frames into `<sheet>_n.png` with the colour frames' crop and placement, so the two sheets line up pixel for pixel. The colour alpha includes the baked soft shadow; there, the normal sheet's alpha is 0 and its normal faces the viewer.
- *Alternative rejected:* deriving normals from the colour sheets in code. It reads shading as shape, so the baked sun would fight the new lights.
- *Alternative rejected:* Cycles' normal pass. It is in world space and needs compositor math that Blender's CLI cannot check easily.
- **Code-drawn and drawn-pack figures** (`flare/minotaur`, `flare/skeleton`, `engine/art/creatures.ts`) get normals made at load (`art/normals.ts`):
  - a blurred alpha as height, then its gradient as the normal, giving a rounded "pillow";
  - computed once per texture, on a canvas, cached.
  - The same code serves as the fallback.
- **Recoloured sheets** reuse the source's normal texture: normals don't depend on colour.
- **Loading:** normal sheets are listed in the asset manifest beside their sheet (`normals: true` on a `SpriteAsset`).
  - The run loader queues them only at Medium and High.
  - Raising the quality mid-run starts a background load; figures stay unlit until a sheet arrives.
  - A failed normal sheet leaves its figure unlit; there is no fallback to pillow normals for a rendered figure.
- **`assets:check`** fails when a `normals: true` sheet lacks its `_n.png` or the sizes differ.

### 2. Top-down: Phaser's lighting on figures

- *Measured before building:* Phaser's lighting draws every lit sprite as its own batch (no multi-texturing) and re-sends the lights each time. Lighting every figure of a full horde took a 4×-throttled desktop at High from 33 ms to 183 ms a frame; lighting only the god's sprites left it at 33 ms. So in top-down only gods with their gear layers and crowns, allies, companions, the merchant, elites and bosses are lit; ordinary monsters stay unlit (LL-2b). First person lights every figure in its own shader.
- Lit figures get `setLighting(true)` at Medium and High, and their textures get the normal map (`texture.setDataSource(normalImage)`). At Low, or without normals, lighting is off.
- **Facing left:** the game mirrors figures with `flipX`, which Phaser's lighting does not see: a mirrored figure would be lit on the side away from the light. Each normal sheet also gets a mirrored twin (red channel inverted, made once on a canvas at load), and lit sprites carry a thin submitter (`customRenderNodes.Submitter`) that passes the twin as the normal map while `flipX` is set. Colour textures and animations stay as they are.
- **Lights:**
  - `LightMap.add` keeps its role (darkness).
  - A new `FigureLights` sink takes the same frame lights. It updates a fixed pool of Phaser scene lights: the strongest near the view centre, 6 at Medium and 10 at High, set through the renderer's `maxLights`.
  - The moon is one more scene light: far to the upper left, huge radius, cold tint from the realm's `atmosphere.ambient`, brightened.
- **No darkening (D13):** Phaser shades as `texture × (ambient + Σ lights)`.
  - The ambient term is set so that a surface facing away from every light keeps about 0.85.
  - A surface facing a light or the moon goes up to about 1.3.
  - The light map then multiplies as today, so shading adds shape but never makes a figure darker than ~0.85 of today's.
  - The silhouette layer still lifts monsters in the dark.
  - Tune by eye against `/dev/art` and a run; record the values in `docs/art-direction.md`.
- **Rim:** the moon light from the upper left is the rim. Faces turned up-left, which are the figure's upper-left edge in the Flare camera's normals, catch it. No separate rim pass.
- **Ground relief (High):**
  - `GroundBuilder` paints a height canvas beside the colour canvas for `slabs`, `cobbles` and `cracks`: grout and cracks low, stone faces high.
  - `art/normals.ts` turns it into a normal canvas.
  - The ground image gets lighting with that normal map at High. Medium and Low don't paint it, so loading costs nothing there.
  - *Found in play:* Phaser's ambient light is one per scene, and the figures' 0.85 floor made the whole ground at High 15% darker. The ground is drawn in its own batch with a white ambient and the lights lowered to the ground (z = 0), at 50% strength, so flat ground gets nothing from them and only stone faces turned to a light brighten; the figures' settings come back after it. Phaser reads the lights when a batch is drawn, so the batches before and after the ground are finished first.

### 3. Cast shadows (top-down, Medium and High)

- The shadow pool draws the figure's current frame as a black, half-transparent image:
  - squashed to 35% height;
  - skewed so it falls away from the strongest frame light within that light's radius, or toward the lower right (away from the moon) when none is near;
  - *Found in play:* only lights of radius 140 or more cast (a god's, braziers, elites, the boss, strikes). A passing missile's small light swung every nearby shadow from frame to frame;
  - its length grows a little as the light comes closer.
- The light is picked with a per-frame light list (at most 16) by squared distance. That is O(figures × lights) at ≤16 lights, with no allocation.
- Low keeps `SHADOW_TEXTURE` ellipses.
- **Owner:** Phaser layer (`WorldView`).
- *Alternative rejected:* a render-to-texture shadow map. It costs more, and phones are already Low.

### 4. Battle marks

- A `MarksLayer` per view takes `SimEvent`s:
  - `attack` with behavior `strike` or `chain`, element `lightning` or `fire`: a scorch;
  - `splash` and `nova` with element `fire`: a scorch ring;
  - `kill`: a stain in `color`, darkened and desaturated;
  - `kill` with `elite` or `boss`: cracks as well.
- **Storage:** a list of marks in age order (x, y, kind, size, rotation, tint, age), capped by quality: Low 24, Medium 64, High 128. The oldest goes first. *Built:* a plain array instead of a ring buffer: at 128 entries, dropping from the front costs nothing measurable and the code stays simple. Kinds come from `attack` and `kill` events; `splash` added nothing that `attack` does not already mark.
- **Fading:** marks fade over their last 8 s and are gone at 30 s, in run time, so pausing pauses them.
- **Rotation and variant** come from a view-only `Rng` seeded by the arena's seed and the mark's index. This is not the simulation's stream (D5).
- **Top-down drawing:** pooled images at a depth between `ground` and `decoration`, below shadows, telegraphs and pickups. They are drawn before the light map, so marks are darkened with the ground.
- **First-person drawing:** instanced flat quads just above the ground (`MARK_HEIGHT`), below the decals' warnings, fogged like the ground.
- **Textures:** three code-drawn mark textures (scorch, stain, cracks) in `art/marks.ts`, original (D9).
- **Owner:** the view layer; the simulation never sees them.

### 5. Ground clutter

- `TerrainType` gains `clutter?: readonly ClutterKind[]` and `clutterDensity?: number`.
  - `ClutterKind` is `'leaves' | 'shards' | 'bones' | 'cinders' | 'shells' | 'reeds'`.
  - `decorate()` scatters small code-drawn shapes for each kind, with the existing `ground-detail` stream, thinning by the blend weight `GroundPainter` gives.
- **Realm data:**
  - `mount_olympus` grass and earth: leaves, shards;
  - `the_underworld` ash and basalt: bones, cinders;
  - `lernaean_marsh` mud and reedbed: reeds, bones;
  - `aegean_shore` sand: shells;
  - `labyrinth_of_crete` flagstone: shards, bones;
  - `mount_othrys`: cinders, bones;
  - event realms by theme.
- **Cost:** loading time only. It is painted into the canvas both views use, so first person gets it for free.

### 6. First person: shading, glow, grading

- **Billboards:**
  - The billboard shader gains a normal sampler from the same normal textures, as a second texture array or atlas matching the colour atlas. It is fed by the figures' sheets at Medium and High.
  - The normal's xy is turned by the billboard's facing, and z points at the camera.
  - The diffuse term uses the existing point lights plus a moon direction, with the same floor as top-down: about 0.85 away, up to about 1.3 lit.
- **Post-processing:** a small chain of its own (`post.ts`), within the lazy first-person chunk:
  - the world is drawn into an off-screen picture at the canvas's drawing size, with depth;
  - at Medium and High, a bright pass takes what is brighter than 0.8 at half the view's CSS size, then a blur runs across and down twice, the second time twice as wide;
  - one final pass adds the glow back (0.75), darkens the edges as the top-down vignette does, and grades the colours with the top-down matrix (saturation −0.22, contrast +0.12, contrast applied first, as Phaser's `ColorMatrix` does).
  - *Changed in implementation:* three.js's `EffectComposer` and `UnrealBloomPass` were not used. The late layer below has to be drawn between the glow and the grade, into the first pass's depth, which the composer does not offer; the bloom pass's five levels also cost more than this view needs.
- **Low:** the off-screen picture and the final pass only, without glow.
- **Readability:**
  - Warnings (their own `Decals`) and enemy missiles with their glows (late billboard batches) are on a second camera layer. It is drawn into the picture after the glow is taken, against the world's depth, so they are never blurred or bloomed into other colours.
  - The grade applies to them as in top-down; FP-39 is checked in a test against Phaser's matrix.
  - *Found in play:* at the top-down threshold (0.7), a monster at the eye in its hit flash (60% white) bloomed into a white blot filling the screen. The threshold is 0.8; added light still reaches 1 and glows.
  - *Found in play:* a colour background makes three.js clear the target on every render, even without `autoClear`; the late pass draws with no background.
- **Size:** measured +4.8 kB raw, +1.4 kB transferred on the first-person chunk. Top-down loads nothing new (FP-28).

### State ownership

| State | Owner |
|---|---|
| Normal textures, figure lights, shadows, marks (both views), the post-processing chain | Phaser layer (`engine/phaser/`, `first-person/`) |
| Clutter painting | Phaser layer (`GroundBuilder`), from content data |
| Quality choice | Angular settings, as today |
| Simulation | Unchanged |

## Risks / Trade-offs

- **Lit sprites break batching or cost too much per pixel.**
  - Phaser 4 batches lit sprites by texture pair. With ~40 sheets in a run, batches grow by about one per sheet.
  - Mitigation: lights capped at 6/10, measured with `scripts/perf/phone.mjs` at Medium and High in both views.
  - Fallback: Medium lights fewer figures (elites and the boss only), recorded in `docs/content.md`.
- **Double darkening** (lighting, then the light map). The ambient floor is chosen against D13 and checked on the darkest realm (`the_underworld`) at Low and High.
- **Normals that don't match the Flare camera**, so the rim shows on the wrong edge: check one sheet in `/dev/art` with a moving light before rendering the whole cast.
- **Render time:**
  - The whole cast twice is about 1.5–3 h of Blender.
  - The normal pass is 1 sample, so mostly scene setup.
  - Run in the background between other steps; the existing render-all script takes names, so failures re-run alone.
- **Download at Medium and High:** normal sheets compress worse than colour, about +50–70% of the sheets' bytes. They load only for the run's cast, and not at all at Low (phones).
- **Bloom washing out warnings in first person:** warnings are drawn after the bloom, in an overlay scene.
- **Marks flooding the ground in a big fight:** the cap with oldest-first removal, and low alpha.
