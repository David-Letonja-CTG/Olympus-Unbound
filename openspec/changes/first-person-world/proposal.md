# Proposal

## Why

On 2026-12-16 the owner asked what would still make the game more realistic, smoother and more beautiful. A look at a run in both views at High (steady 60 fps, no frame over 17 ms: smoothness holds) found four gaps, almost all in first person, and the owner approved all four, as separate pull requests with one release at the end:

1. **Props are flat pictures seen from above.** First person stands the top-down art of every column, statue, rock, tree, altar and wall upright. Olympus's columns, drawn from above as fluted circles, show as rows of grey wheels; trees are blobs of canopy.
2. **The ground up close is bare.** Near the feet the ground is the top-down map stretched flat: mostly plain colour, with a few tufts.
3. **The world is silent between fights.** There are weapon, hit and boss sounds, but no wind, water or fire, no footsteps and no sound of the horde closing in.
4. **Monsters always face the viewer.** Eye-level sheets show every monster three-quarters toward the eye, so one walking past or away still looks at the god.

**Playable outcome:** in first person, the realms are built of solid shapes lit by their fires and the moon; grass, stones and reeds grow around the god's feet; each realm sounds like itself and the god's steps sound on its ground; and monsters turn side-on as they cross the view and show their backs as they walk away.

## What Changes

Four steps (four pull requests), one release after the last:

1. **Solid props in first person.**
   - Columns, broken columns, statues, steles, rocks, trees, altars, braziers, walls, urns and crates are drawn in first person as real 3D shapes, built in code from a small set of shape recipes beside each prop's top-down art (no download).
   - They are lit by the same point lights and moon as the figures, darken with distance like everything else, and keep their place and footprint (the obstacle's radius).
   - Props without a recipe (the large landmarks, small decorations) stay as they are.
   - Low draws them too, plainer (fewer sides).
2. **The ground up close.**
   - Around the god in first person, grass blades, reeds, pebbles or shards stand on the ground, chosen by the terrain underfoot from realm data, placed the same way every time a place is seen, and swaying with the realm's wind.
   - A fine detail texture breaks up the ground near the eye.
   - Their reach and density follow the quality level; Low has a short reach.
3. **Sounds of the world.**
   - **Ambience:** each realm has a soundscape from realm data, synthesized in code: wind, water, waves, fire, night insects, frogs, cavern drips, bubbling lava. It plays in both views at the effects volume and dips while the action is loud.
   - **Footsteps:** the god's steps sound while it walks, by the terrain underfoot (soft on grass, hard on stone, wet in mud and shallows, crunching on ash and ice).
   - **The horde:** a low murmur of the horde grows with the number of monsters near the god, placed toward where most of them are; now and then a near monster gives a growl, panned to where it is.
4. **Monsters that turn.**
   - Eye-level sheets are rendered twice more in Blender: side-on and turned away.
   - At Medium and High, a monster is drawn from the facing nearest to how it walks relative to the eye: toward, side-on or away, mirrored left and right.
   - The side-on and away sheets load like the toward sheet: lazily, kept by the service worker once loaded, falling back to the toward sheet until in.

## Capabilities

### New Capabilities

- `world-sound`: the realms' ambience, the god's footsteps and the horde's sound.

### Modified Capabilities

- `first-person-view`: solid props, the ground up close, figures that turn.
- `asset-pipeline`: eye-level sheets in three facings.
- `visual-atmosphere`: realm terrain data names what grows on it up close and how it sounds underfoot.

## Impact

- **Client, view only** (no simulation, save or protocol change):
  - `engine/phaser/first-person/`: new prop meshes, ground growth, facing choice.
  - `engine/art/`: prop shape recipes.
  - `engine/audio/`: ambience, footsteps, horde.
  - Content: realm ambience, terrain growth and footstep kinds; asset entries for the new sheets.
- **Art pipeline:** `art/blender/flare_render.py` and `render-all.mjs` render a facing; about 52 new eye-level sheet files.
- **Offline:** the new facings are eye-level sheets, so the service worker treats them as it does today (kept once loaded, never in advance); `installable-app` needs no change.
- **Download:** props, ground and sound cost nothing. The new facings add about 75 MB to the lazy first-person group, loaded only as a monster is seen in that facing; none at Low.
- **Performance:** measured per step in both views at Low and High; frame time must stay as today.
- **Docs:** architecture, art direction, gameplay, content, the Blender README, the README and the first-person pictures.
