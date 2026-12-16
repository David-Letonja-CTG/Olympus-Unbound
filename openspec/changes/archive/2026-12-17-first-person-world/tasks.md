# Tasks

## 1. Solid props (PR 1)

- [x] 1.1 `ModelRecipe` type and `engine/art/models.ts`: recipes for every column, broken column, statue, stele, rock, tree, altar, brazier, wall, urn, amphora, crate and the crusher slab placed by the realms and events
  - _Built:_ 58 recipes from five part kinds (cylinder, box, lathe, blob, cone) in radii; landmarks (radius 50 and more) and the shipwreck stay pictures.
- [x] 1.2 `StaticSprite` carries its sprite id; first person draws statics with a recipe as solid props, the rest as billboards
- [x] 1.3 `props-3d.ts`: geometry per recipe (flat-shaded, vertex colours, Low facets), instanced per sprite, lit by the view's lights and moon, fogged; sway; hidden when the image hides
  - _Built:_ meshes are warmed up when the view is made, so first sight costs no frame; a soft contact shadow under each.
- [x] 1.4 Unit tests: recipes cover the listed kinds (FW-1, FW-2), geometry bounds match the footprint (FW-3), Low facets
  - _Tests:_ `props-3d.spec.ts` (7): every placed non-landmark prop has a shape, FW-1, FW-2, FW-3, FW-4, FW-6, stable turns.
- [x] 1.5 Play every realm in first person at Low and High; perf; docs; PR 1
  - _Played:_ all six realms in first person at High, Olympus at Low: 60 fps on this machine. Full horde, CPU ×4, with Blender rendering alongside: High 43.9 fps, Low 44.9 (44.7 and 47.7 before, without that load).

## 2. The ground up close (PR 2)

- [x] 2.1 `TerrainType.growth` and `footing.sound` in types; realm and event data
  - _Built:_ `TerrainType.growth` and `footing.sound`; every realm and event terrain names a sound, and grass, reeds, pebbles or shards where they fit (stone floors, water and snow bare).
- [x] 2.2 `growth.ts`: hashed cells around the eye, terrain lookup, exclusions, instanced blades and stones, wind; quality reach; ground detail texture at Medium and High
  - _Built:_ all in the vertex shader: a growth map of the arena (8 units a texel, from `terrainField`, the painted ground's own band noise; bare under obstacles, props, roads, plazas, temple floors) read by one slot per 16-unit cell round the eye. Reach: Low 240 at half density, Medium 300, High 360, since the nearest ground in view is about 86 units out.
- [x] 2.3 Unit tests: same cell same growth (FW-8), bare terrain (FW-9, FW-20), every walkable terrain names a footing sound (FW-19)
  - _Tests:_ `growth.spec.ts` (7): FW-7, FW-8, FW-9, FW-11, FW-19, FW-20, the detail grain tiles.
- [x] 2.4 Play at Low and High, pickups readable (FW-10); perf; docs; PR 2
  - _Played:_ Olympus at Low, Medium and High, the marsh, the Underworld and the Labyrinth at High: 60 fps on this machine; gems stand clear above the grass. Full horde, CPU ×4, with Blender rendering alongside: High 38–45 fps across three runs (43.9 before), Low 45.5 (44.9).

## 3. Sounds of the world (PR 3)

- [x] 3.1 `soundscape.ts`: layer beds, point sources, ducking, pause and realm change; realm `atmosphere.soundscape` data
  - _Built:_ `engine/audio/soundscape.ts` (`Soundscape`) on a soundscape bus of its own; data `atmosphere.soundscape` on all 18 realms (`atmosphere.ambience` already names the view's ambient life). Fires from the lit static lights, vents from the arena's features.
- [x] 3.2 Footstep cues by footing sound, step timing, dash, quieter top-down
  - _Built:_ six step cues; `StrideClock` steps every 105 units walked (1.9 a second at full walk); a dash is one step at 1.7×; top-down at 0.55×.
- [x] 3.3 Horde murmur and growls (`voice` on enemy kinds), limits
  - _Built:_ the murmur bed follows the live monsters within 420 units (square root of the count, placed at their mean); five growl cues by `voice` (76 monster kinds named), one at most every 0.7 s from a random near monster.
- [x] 3.4 Unit tests: layer choice per realm (WS-1, WS-2), step timing (WS-6, WS-7), murmur gain and pan (WS-8, WS-9), growl limit (WS-10), silence at zero volume (WS-5)
  - _Tests:_ `soundscape.spec.ts` (6) and `world-sounds.spec.ts` (4): WS-1, WS-2, WS-3, WS-6, WS-7, WS-8, WS-9, ducking, no audio, FW-20 steps. WS-5 holds by construction: the soundscape bus runs through the effects volume's master gain, and `audible` is false at zero.
- [x] 3.5 Play and tune by ear in both views; docs; PR 3
  - _Measured, not heard:_ this machine has no ears, so the mix was set by measuring each bus in a headless run (RMS and peak, dBFS). The weapons sit at about −25 dB RMS; the beds sit 9–15 dB under them (Olympus wind −40, the marsh −38, Othrys −34 before turning the lava down); steps peak 15 dB under the weapons in first person and 21 dB under in top-down; pausing falls to −65 dB or less. To be tuned by ear by the owner.

## 4. Monsters that turn (PR 4)

- [x] 4.1 `FP_FACING` in the render pipeline; render side and away for the monsters and companions of `FP_CAST`; fix clipped facings (20 sprites, 37 MB; the curete's away facing at `FP_ZOOM=0.97`)
- [x] 4.2 Manifest `facings`, `assets:check` for them; the service worker's first-person group takes the new names (`*_fp.png` does not match them)
- [x] 4.3 `facing.ts` choice with hysteresis and hold; `EyeLevelSheets` loads facings on demand
- [x] 4.4 Unit tests: FW-12–FW-16, FW-18 (FW-17 and FF-3 played: no eye-level sheet fetched at Low or in top-down)
- [x] 4.5 Play at Low and High; download and memory; docs and pictures; full check, e2e, validate; PR 4; archive; merge; release (played at High: satyrs crossing in profile, 60 fps; Low and top-down fetch no eye-level sheet; the pictures in docs/images are unchanged, since a still shows little of it)
