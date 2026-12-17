## Context

`first-person-world` (v0.24.0) gave 20 monsters side-on and away eye-level sheets, chosen by `facing.ts` and loaded on demand by `EyeLevelSheets`. Bosses were forced toward; other gods are drawn in first person from their top-down sheets (body plus armour and weapon layers, `drawGod`), Companions in runs wear monster sheets (the eagle, hound and serpent) and turn already; the `ally_*` figures appear only in the intro cutscene.

## Goals / Non-Goals

**Goals:** bosses and other gods turn like monsters, and other gods stand at eye level.

**Non-Goals:** the intro's `ally_*` figures (never in first person); the local god (never drawn in first person); the old one-piece `zeus` sprite (a fallback only); new animations.

## Decisions

### 1. Renders

`FP_CAST` adds `<god>_body` for the four gods, and every `armour_<body>_<look>` and `weapon_<body>_<weapon>` layer; bosses get `FP_FACING=side|away`. Layers render on their source with the body as a holdout, as top-down does. The god scripts' `FP_DROP` only moves the camera's aim, and every sheet places by its own recorded feet and scale (`eyeLevelPlacement`), so layers line up with any body of their kind. A layer is placed with its body's top-down scale and origin, as top-down draws it.

### 2. Bosses

The `!!e.boss` that forced toward goes. A boss without facings already falls back to toward (no facing view, `place`).

### 3. Gods

`drawGod` chooses a facing with `turnFacing` (toward while striking, standing or fallen) and asks for the body's and each worn layer's eye-level frame in it. If all are in, all are drawn from them, each placed by its own sheet; if not, it tries the toward facing for all; if that is not all in either, everything is drawn top-down as before. Asking for a frame is what loads a sheet, so every needed sheet loads on the first try. A skinned body (`zeus_body~hex` and similar) gets a recoloured copy, as recoloured monsters do.

### 4. Size

About 3 MB per figure for all three facings. They load only when such a figure is first seen at Medium or High in first person; top-down and Low fetch nothing.

## Risks / Trade-offs

- Render time: 30 god sheets in three facings (90 renders), 10 boss facings. They run in the background while the code is written.
- A layer whose eye-level frame clips is re-rendered wider (`FP_ZOOM`), as the curete was.
