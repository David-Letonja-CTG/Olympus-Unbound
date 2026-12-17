## Why

v0.24.0 made monsters turn in first person: side-on as they cross the view, their backs as they walk away (companions too, since they wear monster sheets). Bosses and other gods were left out, so they still always face the viewer, and other gods are not even drawn at eye level: they keep their hunched top-down look. The owner asked for them to turn as well.

## What Changes

- The five bosses with sheets of their own (Cyclops, Cerberus, Hydra, Scylla, Asterion) get side-on and away eye-level sheets, and bosses turn like monsters. Bosses that recolour a monster's sheet (Kronos, the event bosses) turn with it.
- Other gods (in rooms) are drawn at eye level in first person, with their armour and held weapon, and turn. Each god body and each gear layer gets eye-level sheets in all three facings. A god switches to eye level only once its body and every worn layer are in, in that facing, so a god is never drawn half at eye level.
- The rest is unchanged: Low and top-down download nothing new, and a figure keeps its top-down or toward look until the sheets it needs are in.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `first-person-view`: "Figures in first person" covers other gods and their gear; "Figures turn in first person" covers bosses and gods.

## Impact

- Renders: `art/blender/render-all.mjs` `FP_CAST` adds the gods' bodies and their gear layers; new `*_fp*.png` sheets and anchors; `content/eye-level.ts` regenerated.
- `engine/phaser/first-person/first-person-view.ts`: bosses no longer forced toward; `drawGod` draws the body and gear layers from eye-level sheets in a facing.
- Downloads: the new sheets load lazily, only when such a figure is first seen in first person at Medium or High.
- No rules, saves or server changes.
