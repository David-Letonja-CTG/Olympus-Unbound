# Proposal

## Why

On 2026-12-16 the owner pointed out that monsters look low quality in first person, and chose the fullest fix ("C"): sharper edges, larger sheets for first person, and renders from eye level.

Why they look rough today:

- **Small sheets, seen up close.** First person draws each monster from the same sheet as top-down:
  - Most monsters have 128 px frames; bosses have 256 px frames.
  - Top-down shows a frame at about its own size. First person magnifies a near monster 4–10×, so it turns soft and blocky.
- **Jagged edges.** Figures are cut out with a hard alpha test, and the 3D picture has no anti-aliasing, so every outline stair-steps. At Low the picture also draws at 0.75 of the screen's resolution.
- **The wrong angle.** Every sheet is rendered from the isometric camera, which looks down at 30°. Standing up in first person, monsters therefore look hunched and squashed. Their feet and the ground shadow baked into the sheet are seen from above.

A test render of the satyr from 10° above the horizon (2026-12-16, scratch) shows it standing upright, with its face and chest toward the viewer when turned three-quarters.

## What Changes

Two steps (two pull requests):

1. **Sharp edges, and first person ready for its own sheets.**
   - At Medium and High, the 3D picture is multisampled. Solid figures turn their alpha edge into coverage, so outlines are smooth instead of stair-stepped. Low keeps today's alpha test and cost.
   - The Blender pipeline gains an **eye-level render**:
     - the camera 10° above the horizon instead of 30°;
     - the figure turned three-quarters toward the viewer, facing right;
     - framed more tightly, with no baked ground shadow;
     - frames twice the top-down size: 256 px for most monsters, 512 px for the bosses that have 256 px sheets;
     - a normal sheet from the same render, at half that size;
     - the feet's position in each frame recorded, so the game places the figure without hand-tuned numbers.
   - The asset manifest names a sheet's eye-level version, and `npm run assets:check` checks it.
   - First person loads a monster's eye-level sheet the first time it needs it, at Medium and High only. Until the sheet arrives, or if it fails to load, the monster is drawn from its top-down sheet, as today.
   - Recoloured monsters (the event casts) use a recoloured copy of the eye-level sheet.
   - One character (the satyr) is rendered this way to prove the path end to end.
2. **The whole cast at eye level, and missiles that point where they fly.**
   - In play the owner also saw that arrows and spears point the wrong way in first person. Every missile was drawn as an upright card that was never turned. Missiles now point to their heading on screen, shorten as they fly toward or away from the eye, and orbiting ones spin, as in top-down.
   - Every rendered sheet that first person shows as a monster or companion is rendered at eye level (26 sheets; see design).
   - Measured in a full horde; the docs pictures are redrawn.

Not in this change:

- **Other players' gods in co-op.** They are made of body, armour and weapon layers (30 sheets); they get the sharp edges only.
- **The two drawn Flare packs** (`flare_skeleton`, `flare_minotaur`). There is no model to re-render, so they get the sharp edges only.
- **Top-down**, which keeps its sheets, cost and look.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `first-person-view`: new requirements for how figures are drawn in first person (sharp edges, eye-level sheets, fallback) and for missiles pointing where they fly.
- `asset-pipeline`: a new requirement for eye-level sheets (rendering, manifest, check, loading).
- `installable-app`: the service worker keeps the eye-level sheets once they are used, not in advance. The 26 sheets are 36 MB, which would make every install and update two and a half times as large (24 MB to 60 MB) for sheets most players never load. Offline, a sheet never loaded falls back to the top-down one.

## Impact

- **Decision D24.** Its line "Figures are the same sheets" becomes: the same models and the same cast (D15). First person may draw a figure from an eye-level sheet rendered from the same model, and falls back to the top-down sheet. This change records the amendment in `docs/decisions.md`.
- **Blender pipeline** (`art/blender/`):
  - an eye-level camera option in `flare_render.py`;
  - feet anchors;
  - an `fp` pass in `render-all.mjs`;
  - an edge check in `pack-sheet.mjs`, which fails a frame that touches the border.
  - Rendering the cast takes about 2.5–3 hours on the GPU.
- **Download and memory.** These apply only to first person at Medium and High, and only for the realm's monsters:
  - **Repository:** about 50–60 MB of new PNGs.
  - **Per run:** about 10–15 MB more.
  - **Graphics memory:** an eye-level sheet takes 4× the memory of its top-down sheet; a boss's 512 px sheet is 4096 × 4096.
  - A device whose largest texture is smaller than that keeps the top-down sheet.
  - Top-down and Low download nothing new.
- **Asset manifest and check** (`engine/data/assets.ts`, `content/assets.ts`, the asset check script): a `firstPerson` entry on rendered files, and its normals.
- **First-person view** (`engine/phaser/first-person/`):
  - a multisampled picture target in `post.ts`;
  - alpha-to-coverage edges in the billboard shader;
  - the choice of sheet, scale and origin per figure;
  - lazy loading through Phaser's loader, as the normal sheets are loaded today.
- **Performance risks:**
  - multisampling at High (2× pixel ratio);
  - larger textures sampled by every near monster.
  - Both are measured with `scripts/perf/phone.mjs` in first person at Low, Medium and High.
- **Unchanged:** the simulation, saves, rooms, the top-down view, and Low quality's look and cost.
