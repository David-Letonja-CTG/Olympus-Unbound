# Design

## Context

- First person (D24) draws the world with Three.js inside `engine/phaser/first-person/`. Static things come from `WorldView.statics`: the top-down Phaser images of obstacles, decorations, props and features, which `drawStatics` stands upright as billboards.
- Props are code-drawn (`engine/art/world.ts`, `props.ts`, `features.ts`), seen from above.
- Lighting in first person is shader code shared through `ViewUniforms`: point lights (`uLights`), the moon, the ambient and the fog (`FOG_GLSL`).
- Sound: `SoundPlayer` (`engine/audio/sound-player.ts`) synthesizes cues from oscillators and filtered noise, with optional recordings, on buses through a limiter. `setListener` places sounds in both views.
- Eye-level sheets (`*_fp.png`) are Flare renders with `VIEW=eye`, row 5 (three-quarters toward the viewer). `EyeLevelSheets` loads them lazily; `eye-level.ts` holds each sheet's placement.

## Goals / Non-Goals

- **Goals:** the four gaps of the proposal, with no simulation, save or protocol change, and no frame-time cost at any quality.
- **Non-goals:**
  - Solid landmarks (each is a one-off set piece).
  - Solid shapes in top-down.
  - Recorded ambience files (everything is synthesized).
  - Turning gods and bosses: allies and bosses mostly face the fight, and bosses' sheets are the largest.

## Decisions

### 1. Solid props: shape recipes beside the art

- **Recipes.** A `ModelRecipe` is plain data (shape kind, size in world units relative to the obstacle's radius, colours, facets), kept in `engine/art/models.ts` keyed by sprite id, beside the code-drawn art it matches. It is engine data with no Three.js import. Kinds:
  - `column`: a fluted shaft with a capital and a base, optionally broken: a jagged top and a fallen drum;
  - `rock`: a jittered, flattened icosahedron;
  - `block`: a box with chipped edges, for walls, slabs, crates and the crusher;
  - `altar`: a plinth and a top;
  - `lathe`: a profile turned round, for urns, amphorae, braziers' bowls and a stele's round top;
  - `tree`: a trunk with canopy blobs (round, cone or bare branches);
  - `statue`: a plinth with a robed figure (a lathe body and a head).
  - Colours come from the art's own palette, written in the recipe.
- **Building.** `first-person/props-3d.ts` builds one merged `BufferGeometry` per sprite id from its recipe, with vertex colours and flat normals (a low-poly look like the Blender figures). It draws every instance of a sprite with one `InstancedMesh`. Each instance's matrix comes from the static image (position, scale, flip), with a turn hashed from its position.
- **Shading.** A `ShaderMaterial` reuses `FOG_GLSL` and the shading loop of the figures (`SHADE`: floor, light strength, moon) on the mesh's real normals, so props and figures are lit alike.
- **Sway.** A per-instance sway (from `WorldView`'s swaying list) bends the canopy by height in the vertex shader.
- **Which statics.** `StaticSprite` gains the sprite id, so first person can ask for a recipe; a static with one is drawn by `props-3d`, the rest stay billboards. Broken props and fallen columns follow the image's `visible` and position, as billboards do now.
- **Low.** Low has fewer facets: the recipe's facets are halved, at least 6.
- **Draw order.** Props are opaque and drawn in the main pass before the late layer, so warnings and enemy missiles still draw over them (D13).

### 2. The ground up close

- **Data.** `TerrainType.growth?: { kind: 'grass' | 'reeds' | 'pebbles' | 'shards', color, density }` and `TerrainType.footing?.sound`. Footing already exists as an object; the sound is added to it.
- **Growth.**
  - `first-person/growth.ts` keeps a grid of cells (16 world units) around the eye. Each cell hashes its coordinates into what grows there: count, offsets, height, lean. The hash takes no randomness stream: the place itself is the seed.
  - The terrain at a point is read from the arena's terrain field, the same function the painted ground uses (`engine/maps/ground.ts`). Obstacles' discs and the plaza are excluded.
  - Instances are written into one instanced batch per kind: crossed blades for grass and reeds, small flat-topped stones for pebbles and shards. They are rebuilt only when the eye crosses into a new cell, so there is no per-frame allocation.
  - Wind is a vertex sway from the realm's weather wind.
- **Reach and density** are in `QUALITY`: Low 240 units, at half density; Medium 300; High 360; it thins over the outer half. Looking level from the eye (52 units up, 62° field), the nearest ground in view is about 86 units out, so a shorter reach would show nothing.
- **Detail texture.** A small tiling noise texture, generated once, is multiplied into the ground shader near the eye at Medium and High, fading out by 300 units.

### 3. Sounds of the world

- **`engine/audio/soundscape.ts`** (no Phaser): `Soundscape` takes the `SoundPlayer`'s context and a soundscape bus of its own (`soundscapeOutput`).
  - **Beds:** each layer is a looping noise buffer through filters, with slow gain and filter LFOs made from summed slow sines of unrelated periods, so it never audibly loops:
    - wind: band-passed noise, slow sweep;
    - water: low-passed noise with fast shimmer;
    - waves: noise swelling on a 7–11 s cycle;
    - fire: crackle impulses over a low bed;
    - insects: chirp trains;
    - frogs: croaks;
    - drips: pitched plinks with reverb;
    - lava: low bubbles.
  - **Timing:** random timings use `Math.random` in the audio layer, which is outside the simulation (D5 applies to gameplay only).
  - **Points:** braziers, torches and vents come from the realm's static lights and feature data that `WorldView` already knows. The nearest few within reach play a crackle or bubble loop, placed with `placement`.
  - **Ducking:** the bed's gain follows the count of cues played in the last half second and the boss's presence.
- **Footsteps.** `SoundPlayer` gains step cues per footing sound: short noise bursts and thumps, varied. A step falls every 105 units the local god walks (at full walk, the hands' 1.9 steps a second), so a slow walk steps slower; it is quieter in top-down. A dash plays one heavy step.
- **Horde.**
  - The murmur is a looping low bed whose gain follows the count of live monsters within 420 units, square-rooted, and whose pan follows their mean direction.
  - Growls are a cue per voice class (`beast`, `flyer`, `shade`, `brute`, `serpent`), named on each enemy kind in content (`voice?`) and defaulting to `beast`. One plays at most every 0.7 s, from a random near monster.
- **Realm data.** `atmosphere.soundscape: [{ layer, gain }]`, on every realm, event realms included. (`atmosphere.ambience` already names the view's ambient life.) Monsters name a `voice`.
- **Lifecycle.** The arena scene owns `WorldSounds` (`engine/phaser/world-sounds.ts`: steps, growls, and the `Soundscape` it feeds): it starts it with the realm, swaps it on a realm change, and suspends it on pause and at the run's end.

### 4. Monsters that turn

- **Renders.** `render-all.mjs` takes `FP_FACING=side|away`, which sets Flare's row 4 (side) or 3 (away) through `FP_ROW` and writes `<name>_fp_side.png` and `<name>_fp_away.png`, each with `_n` normals. The cast is the monsters and companions of `FP_CAST`; bosses and gods are left out (non-goal).
- **Manifest.** `EyeLevelSheet` (`engine/data/assets.ts`) gains `facings?: { side?, away? }`, each with its own url, normals and `view`; `eye-level.mjs` writes `EYE_LEVEL_FACINGS` from `anchors/*_fp_side.json` and `*_fp_away.json`. `assets:check` validates them like the toward sheet (same size, normals at half, a view of the right frame). The service worker's lazy first-person group takes `*_fp_side*` and `*_fp_away*` too, since `*_fp.png` does not match them.
- **Choice.**
  - `first-person/facing.ts` (pure, tested) takes the way the monster means to walk and the direction from it to the eye: |angle| < 60° is toward, 60°–125° is side-on, beyond is away.
  - The way it means to walk is the enemy's heading (`headX`, `headY`), which the world frame now carries, not its velocity: a knocked-back monster moves away from the god, and by velocity it turned its back at every hit. A room's guest has no heading and uses the velocity.
  - Hysteresis of 12° and a minimum hold of 0.25 s stop flicker; the facing state is kept on the figure, per enemy id.
  - The mirror is the one the toward sheet already uses (`facesLeft`, by which way it crosses the view), so a monster crossing to the viewer's right faces right.
  - Standing, a wind-up and death force toward at once, without waiting for the hold; so do bosses, which have no facings.
- **Loading.** `EyeLevelSheets` loads a facing sheet the first time it is chosen, and uses the toward sheet until it is in.
- **Placement.** Each facing places by its own render (`eyeLevelPlacement` over its own view), worked out once per sprite and facing. The plan was to reuse the toward placement, since camera and pivot are the same; but the curete's away facing clipped at the usual zoom and was rendered wider (`FP_ZOOM=0.97`), so its feet sit elsewhere in the frame.

### PR order

1. Solid props.
2. The ground up close.
3. Sounds.
4. Turning monsters. Its renders run in the background from the start, since they take hours.

Each PR is checked, played at Low and High, and merged on green CI. The change is archived in PR 4, and one release follows.

## Risks / Trade-offs

- **Download (facings):** about 75 MB in the lazy group. It is fetched per facing seen, never at Low and never in advance; recorded in architecture.
- **Clipped facings:** a side view is wider (the centaur, the crab). Packing's `--edges` check catches it, and those scripts get a facing-specific zoom.
- **Synthesized ambience can sound artificial:** layered, filtered and slowly modulated, and kept quiet under the action. Played and tuned by ear in the running game.
- **Props cost:** instancing keeps draw calls to one per prop kind in view (well under 40). Measured at Low and High.
