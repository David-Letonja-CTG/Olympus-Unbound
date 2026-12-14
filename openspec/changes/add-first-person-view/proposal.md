# Proposal

## Why

The owner asked for first person on 2026-12-14 and chose its scope:

- First person is an **optional view mode** beside today's top-down view. It is not a replacement.
- **Weapons keep aiming themselves.** The player gets help seeing what is out of view: a crosshair, markers at the screen's edges for threats behind, and the minimap.

Seeing the horde from the god's own eyes makes the realms feel larger and the monsters more menacing. Players who prefer the overview keep it. Only the camera and the controls change: the simulation, and so the rules, balance, saves of runs and rooms, stay the same (D5, D16).

## What Changes

Delivered in three steps (three pull requests):

1. **The first-person view and its controls.**
   - A **View** setting (Top-down / First person) in the settings screen and the pause menu, saved with the other settings (save version 13), together with a **Look speed** setting.
   - It applies live, also during a run.
   - In first person, a 3D view draws the realm from the god's eyes:
     - the painted ground and its marble floors;
     - ruins, trees, props and the realm's features standing upright;
     - every monster, god, companion, the merchant, pickups and projectiles as figures that turn to face the viewer, animated like in the top-down view;
     - the boss's and the Director's warnings on the ground;
     - the realm's darkness closing in with distance.
   - Controls:
     - W/S move forward and back, A/D step sideways, and the mouse turns the view once the player clicks into the game.
     - The arrow keys and a gamepad's right stick also turn.
     - Releasing the mouse (Escape) pauses a solo run.
   - A crosshair, red markers at the screen's edges for monsters and missiles close behind or beside the god, a gold marker toward the boss, and the minimap with the view's direction.
   - First person is offered only to one player at a screen on a device with a keyboard or a gamepad. It is not offered on touch devices or in local co-op on one screen. In an online room each player chooses their own view.
2. **Combat feedback in first person.**
   - The weapons' and abilities' effects (novas, chains, strikes, sweeps, orbits, hits, deaths) in 3D.
   - Lights: braziers, glowing missiles, strikes, an eclipse's darkness.
   - Damage numbers and enemy health bars over the figures.
   - A red flash at the screen's edge when the god is hurt.
   - Sounds placed left or right by the view's direction.
3. **Quality, performance and documentation.**
   - Graphics quality (Low/Medium/High) scales the draw distance, the 3D resolution and the lights.
   - Frame times are measured with a full horde, and the view is tuned where the numbers call for it.
   - The README, gameplay, architecture, art-direction and docs images are updated.

## Capabilities

### New Capabilities

- `first-person-view`: choosing the view, the first-person camera and drawing, its controls, threat awareness, readability, combat feedback and performance in first person.

### Modified Capabilities

- `meta-progression`: save format version 13 holds the view and the look speed.

## Non-goals

- Aiming by looking: weapons aim themselves in both views, so the rules stay the same in rooms and for balance.
- New art: figures are the existing sprite sheets shown upright. No first-person hands or weapon model, and no new 3D models of monsters.
- First person on touch devices, or split-screen first person for local co-op.
- First-person cutscenes: the intro and other cutscenes stay as they are.
- Jumping, looking far up or down, or height in the world: the realm stays a flat plane, as the simulation knows it.
