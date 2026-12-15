# Proposal

## Why

On 2026-12-15 the owner asked what would make the renders better in both views, and chose "light and life" first:

- Figures look flat. Light only brightens or darkens the area around it: a fireball never lights the side of a monster that faces it, and stone never catches the light.
- The ground is mostly empty: a fight leaves no trace, and the realms' floors carry little debris.
- Monsters are dark shapes on dark ground.
- Top-down shadows are the same round blob whatever the light.
- First person has no glow on bright things and no colour grading, so spells look flat next to top-down.

These changes are all drawing: the simulation, the rules and the saves stay as they are (D5). Readability (D13) and the frame times of a full horde must hold.

## What Changes

Delivered in three steps (three pull requests):

1. **Battle marks, clutter and cast shadows.**
   - Fights mark the ground:
     - Lightning and fire leave scorch marks.
     - Slain monsters leave a stain in their own colour.
     - A boss's or an elite's fall cracks the ground.
     - Marks fade away within half a minute.
     - How many marks lie at once depends on the graphics quality.
   - Each terrain type can name its clutter, painted into the ground while the realm loads: fallen leaves, marble shards, bones, ash and cinders, shells, reeds.
   - In top-down at Medium and High, a figure's shadow is its own silhouette laid on the ground, cast away from the strongest light near it, or from the moon. Low keeps the round soft shadows.
2. **Figures and stone shaped by light.**
   - Every rendered character sheet gets a matching normal sheet from the same Blender render, recording which way each surface faces. Figures without one (the two drawn Flare packs, the code-drawn figures) get normals worked out from their silhouette.
   - At Medium and High, figures are shaded by the lights near them in both views: the side facing a fire is lit and the far side stays in shade. Moonlight from the upper left gives every figure a thin cold rim, so monsters stand out from the ground.
   - At High, stone paving, cobbles and cracked rock get relief that nearby lights rake across.
   - Low stays unlit, as today, and doesn't download the normal sheets.
3. **Glow and colour in first person.**
   - Bright things glow at Medium and High: lightning, fire, crits, glowing missiles.
   - First person gets the realm's colour grading and vignette, as top-down has.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `visual-atmosphere`:
  - Dynamic lighting: figures and stone shaped by nearby lights, and the moon's cold rim.
  - Atmosphere effects: shadows cast away from the light.
  - Painted ground: clutter and stone relief.
  - New requirement for battle marks.
- `first-person-view`: new requirement for light and colour in first person (figures shaped by light, marks, glow, grading).
- `asset-pipeline`: Character art: every rendered sheet has a normal sheet.

## Impact

- **Blender pipeline** (`art/blender/`): a normal pass beside the colour render, packed into `<sheet>_n.png`.
  - A full re-render of the cast takes about 1.5–3 hours.
  - Normal sheets add to the download, but only at Medium and High.
- **Asset manifest and check** (`content/assets.ts`, `scripts/check-assets`): normal sheets listed and checked; recoloured sheets share their source's normals.
- **Top-down view** (`engine/phaser/`):
  - Phaser 4's built-in lighting for figures and the ground.
  - Lights fed from the existing light sink.
  - A marks layer.
  - Silhouette shadows.
- **First-person view** (`engine/phaser/first-person/`):
  - Normal sampling in the billboard shader.
  - Marks on the ground.
  - A glow and grading pass (Three.js post-processing).
- **Content:**
  - `clutter` on terrain types in the realms and event realms.
  - A realm's moonlight colour comes from its existing atmosphere.
- **Performance risks:**
  - Lit sprites cost more per pixel.
  - Silhouette shadows double the figures drawn.
  - Bloom in first person.
  - All are measured with `scripts/perf/phone.mjs` in both views, and switched by quality.
- **Unchanged:** the save format, rooms, the simulation, and Low quality's look and cost.
