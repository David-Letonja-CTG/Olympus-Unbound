# Proposal: first person — aim, feedback, speed and phones

## Why

The owner plays in first person and asked (2026-12-17) for five things: higher frame rates, hit markers, a sign of which side a blow came from, first person on phones, and weapons that aim and fire where the player looks. Today first person only shows a red edge all around when the god is hurt. Nothing tells the player that their attacks land. Weapons always aim at the nearest monster, so the crosshair means nothing. With the CPU slowed four times (the stand-in for a weaker machine) first person at High drops to about 40 frames a second. Phones cannot use first person at all.

## What Changes

- **Hit markers:** the crosshair shows a short tick when the god's attacks land. A critical hit shows it in gold, and a kill shows a pulse.
- **Which side hit me:** when the god is hurt, a red mark on the screen's edge points toward where the blow came from, and the red edge is strongest on that side.
- **A monster in the face:** a monster pressed against the god no longer fills the screen; it is drawn see-through at the eye (found while checking the hit markers).
- **Aim where you look (a new Aim setting, first person only):**
  - **Automatic**, the default, keeps today's aiming.
  - **Where I look:** missiles fly along the view's direction, sweeps swing toward it, and chains and strikes pick monsters inside a cone around it.
  - Novas and orbits stay all around.
  - Bots, companions and top-down play keep automatic aim.
  - The setting is saved (save format version 14). **BREAKING** for D24's "only the drawing and the controls change": the simulation now takes an optional aim direction from the input, a rule change the owner chose. D24 is amended.
- **Higher frame rate:** first person at High, with a full horde and the CPU slowed four times, rises from about 40 to at least 50 frames a second. The view and the simulation are profiled, and the hot spots shared by both views are cut, with no change to the rules.
- **First person on phones:**
  - The View setting is offered on touch devices.
  - The left thumb's stick moves the god relative to the view, and dragging anywhere else on the screen (outside the buttons) turns the view.
  - Low quality keeps phones within the phone performance budget in first person.
  - Local co-op stays top-down.

Playable outcome: in first person a player can turn toward a monster and shoot it, see each hit land, know at once where a blow came from, play smoothly on a weaker computer, and play the same way on a phone.

### Non-goals

- No manual aim in top-down, and no aiming with the view's pitch (aim is a direction across the ground).
- No new weapons or abilities, and no balance changes to make up for manual aim.
- No gyroscope aiming, no first person in local co-op, no split screen.
- No change to the top-down picture beyond what the shared speed-ups make faster.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `first-person-view`:
  - Choosing the view (offered on touch, and the Aim setting).
  - First-person controls (touch look and touch moving).
  - Combat feedback (hit markers and the side of a blow).
  - Readability (a monster at the eye is see-through).
  - First-person quality and performance (the frame-rate target, and the phone budget in first person).
  - A new requirement: aiming where the player looks.
- `combat`: automatic weapons (targeting follows the player's aim when it is given).
- `meta-progression`: save format version 14 (the Aim setting).
- `phone-play`:
  - Touch controls (dragging to look in first person).
  - Phone performance (first person at Low).

## Impact

- **Simulation:**
  - `PlayerInput` and `Player` gain an optional aim angle.
  - The `projectile`, `sweep`, `chain` and `strike` behaviors follow the aim.
  - `hit` and `kill` events name the player who dealt them.
  - Boss blows pass where they came from.
- **Rooms:** the guest's `input` message carries the aim; the host checks it.
- **Phaser layer:** `InputReader` adds the aim in first person, and the touch controls add a look drag. `TouchControls` and the first-person view's overlay change, and the hot spots found by profiling are fixed.
- **Angular:**
  - The settings show Aim, and show View on touch.
  - `PlayScreen` offers first person on touch.
  - `SaveData` goes to v14 with a migration.
- **Docs:** `docs/decisions.md` (D24 amended), `docs/gameplay.md`, `docs/architecture.md` (input, perf numbers), `docs/systems.md` (aiming).
- No new dependencies.
