# Design: first person — aim, feedback, speed and phones

## Context

First person (D24) is a second drawing of the same run. Input is turned from the view's direction into world movement (`toWorldMove` in `InputReader.read`), and the simulation never knows the view exists.

**How weapons aim today.** The behaviors in `engine/weapons/behaviors.ts` aim on their own:
- `projectile` fires at the nearest enemy, or along the facing when none is near.
- `sweep` swings at the nearest one.
- `chain` starts at the nearest one.
- `strike` picks random enemies in range.
- `nova` and `orbit` work all around.

Abilities and companions use the same behaviors. A companion fires through a stand-in `Player` copied from its owner.

**What the view knows today:**
- `hit` and `kill` events do not say who dealt them.
- `damagePlayer` already stores the blow's direction on the player (`hurtX/hurtY`, from the `fromX/fromY` the callers pass), and the snapshot already sends it to guests. Only the boss's own attacks pass no position.

**Speed.** With the CPU slowed four times, first person at High averages 41.6 fps with a median of 16.7 ms and a 95th percentile of 33.4 ms (2026-12-17, 1280 × 720, Mount Olympus, about 300 enemies). The profile:
- 38% `(program)`: native work, the GPU calls, garbage collection and canvas drawing.
- 8.7% enemy `separate`.
- 3% the 3D world's `drawWorld`.
- 2.9% `bufferSubData`.
- 2.7% `rebuildEnemyGrid`.
- About 3% creating Web Audio nodes (`createGain`, `createOscillator`, `createBiquadFilter`).
- Then many small items: the threat markers, `fit`, `circle`.

**Touch today.** `TouchControls` owns the stick (the left half of the screen) and three buttons (on the right). `PlayScreen.firstPersonOffered()` and the settings hide first person on touch.

## Goals / Non-Goals

**Goals:**
- Aim enters the simulation as input only, deterministic and shared by rooms.
- The markers are drawn by the first-person view from events and the world frame.
- The speed-ups are measured before and after, and leave the run bit-identical.

**Non-Goals:**
- Aim in top-down.
- Aim with pitch.
- Rebalancing weapons for manual aim.
- A new rendering backend.
- Gyroscope look.

## Decisions

### 1. Aim is an optional world angle in `PlayerInput`

`PlayerInput.aim?: number` holds radians in world space, measured as `look.yaw` is. Each step, `Player.aim` is set from the input (`undefined` means automatic).
- `InputReader.read` adds `aim: view.yaw` only while the first-person view is drawn and the Aim setting is `look`.
- The arena scene sets `InputReader.aimWhereLooking` from the settings.
- Bots build their own inputs and leave it out.
- The companion stand-in sets `aim: undefined`, so companions keep automatic aim (spec: FP-54 to FP-59).

**Alternative:** a run option "manual aim" with the angle sent separately. Rejected: the direction changes every step and belongs with the step's input, as movement does. Rooms already carry inputs in order.

**Rooms:**
- The guest's `input` message gains `aim?: number`.
- The host keeps it only if it is a finite number, and normalises it into (−π, π]; otherwise it plays automatic aim (FP-61).
- The guest's prediction moves only the god, so it needs no aim.

### 2. Behaviors read the aim through one helper

`aimAt(player)` returns the aim angle or `undefined`. The aim cone, 30° to either side, sits in `balance.aim.cone`, so it is data, not a literal in the code. `RunState.nearestEnemyInCone(x, y, range, angle, cone, exclude?)` filters the spatial hash's candidates, as `nearestEnemy` does.

| Behavior | Automatic (unchanged) | Where I look |
|---|---|---|
| projectile | nearest enemy, else facing | along the aim, always fires |
| sweep | toward nearest enemy in reach | toward the aim; fires only if an enemy in reach is inside the arc there (or touching the god) |
| chain | nearest enemy in range, then jumps | nearest enemy in range inside the cone, then jumps as before |
| strike | random enemies in range | random enemies in range inside the cone |
| nova, orbit | all around | all around |

Homing keeps working (`steerProjectile` is unchanged). When nothing is in the cone, `fire` returns `false`, so the existing retry applies (the combat spec's "no valid target").

### 3. Who dealt a hit

- `dealDamage` and `killEnemy` gain an optional `by?: number` (a player id), and the `hit` and `kill` events carry it.
- `hitEnemy` passes `source.ownerId`.
- Damage over time calls `dealDamage` without it, so burning shows no marker (FP-69).
- Companions' hits carry their owner's id, as their damage already does, so they count as the god's (spec: "weapons, ability or companions").

Events reach guests as JSON already (`net/host.ts`), so nothing else changes in rooms.

### 4. The markers are the view's own state

`CombatEffects` (first-person) keeps:
- `hitMarker`: seconds left, and whether it was a critical hit.
- `killPulse`: seconds left.
- `wounds`: at most 4 entries, each a world angle and an age.

On `playerHurt` for a local id, the wound's world angle is `atan2(−hurtY, −hurtX)`, read from that player in the world frame. A zero vector means a blow with no place, so only the all-round edge flashes.

`Overlay` draws each wound as a red crescent on the edge at `angle − yaw`, turned like the threat markers (`markerPosition`). The edge's red gradient is shifted toward the newest wound.

The crosshair takes three things from the frame:
- the aim mode, drawn as a ring with four notches when Where I look is on;
- a lit state;
- the markers.

**Lit state:** a monster is in the aim cone within the held weapon's reach. The view computes it from `world.enemies`, taking the reach from the held weapon's definition (`stats.range`, or `size` for sweeps) out of the content the view already reads. The overlay draws the markers.

`boss.ts` passes the boss's position to `damagePlayer`, so its blows have a side too.

### 5. Speed: measure, cut, prove equal

**The loop:**
- Run `PERF_DEVICE=desktop PERF_VIEW=first-person PERF_CPU=4 PERF_QUALITY=high PERF_PROFILE=1 node scripts/perf/phone.mjs`.
- Fix the top item, measure again, and stop at the target (FP-70: at least 50 fps on average).
- Keep each fix that helps, and drop each one that does not.

**Candidates, in the profile's order:**
1. Enemy separation and the grid rebuild (shared with top-down).
2. Garbage in the hot loops: per-frame arrays and closures in the 3D view and the overlay.
3. Web Audio voices made per hit: cap or reuse voices of the same sound within a frame.
4. Draw calls in the 3D view (`drawWorld`/`fit`, `bufferSubData` sizes).

**Determinism guard (FP-71):**
- Record a hash of the run state after 90 simulated seconds of an autopilot run with a fixed seed, before any simulation change.
- A unit test asserts the same hash afterwards.
- Simulation speed-ups keep the order of every floating-point sum and every random draw.

**Alternative:** Web Workers for the simulation. Rejected: a large architectural change, out of scope, and the profile does not need it.

### 6. Touch look in first person

- `TouchControls` gains a look mode, switched on while the first-person view is drawn (`setLook(on)`).
- In look mode, a pointer that lands outside the stick's half and outside the buttons becomes a look finger. Its movement in CSS pixels adds up as `lookDelta()`, which the arena scene drains each frame into `host.look` through the same function as the mouse (`turn`/`tilt` × Look speed × a touch factor).
- A pointer that lands on a button stays that button's finger (FP-64).
- In top-down, such a finger is ignored, as today.

**Offering first person on touch:**
- `PlayScreen.firstPersonOffered()` drops the `!touch()` test.
- The settings show View (and Aim) on touch.
- `MouseLook` does not take the pointer, and the click hint is off, while the controls are touch.

### 7. Settings and save v14

`GameSettings.aim: 'auto' | 'look'`, default `'auto'`. `SAVE_VERSION` becomes 14, and a v13 save migrates with `aim: 'auto'`. An unknown value becomes `'auto'` (meta-progression: save format version 14). The Aim segment shows under View only while View is First person.

### Decisions relied on

- **D24 is amended:** aim from the view enters the input, the owner's request, and first person is offered on touch.
- **D5:** the aim is input, and the speed-ups keep every random draw and sum order.
- **D16:** the host checks and plays the guest's aim.
- **D2/D3:** Angular sees only the setting; Three.js stays in `first-person/`.
- **D13:** markers sit at the crosshair and the edge, never over warnings.
- **D8:** the save version is bumped with a migration.

### State ownership

| State | Owner |
|---|---|
| Aim setting | Angular (`Progression`, `SaveData`) |
| Aim each step | Phaser layer (`InputReader`), then the simulation (`Player.aim`) |
| `by` on events | the simulation |
| Hit markers, wound marks, crosshair lit | the first-person view (Phaser layer) |
| Touch look fingers | `TouchControls` (Phaser layer); the look itself is the host's `LookState` |

## Risks / Trade-offs

- **[Manual aim is harder]** → It is a choice, and Automatic stays the default. Strikes and chains keep a wide 60° cone, so a near miss still lands.
- **[Hit markers flood with orbits and novas]** → One marker replaces the last (no stacking), so it reads as "landing".
- **[The frame-rate target is not met by safe cuts]** → Report it honestly, keep what helped, and propose the next step rather than weaken FP-70 silently.
- **[Phones in first person may be slow on real hardware]** → Low quality keeps the draw distance and resolution down. Emulation measures only the CPU side, as for top-down. The phone check stays manual.
- **[A touch-capable laptop with a mouse]** → The main pointer decides, as today: a mouse-first device keeps pointer lock and the hint.

## Migration Plan

- Save v13 → v14 adds `aim: 'auto'`.
- Rooms of old and new builds never mix: the guest's `input` message changes, so the protocol version is bumped, and rooms only join games of the same version.
- Rollback: the release is reverted. An older build treats a v14 save as newer than it knows and starts fresh, as with every earlier version bump.

## Delivery

Four PRs, each verified and merged before the next:
1. Hit markers and the side of a blow.
2. Aim where you look (and save v14).
3. Speed.
4. Phones.

The OpenSpec change is archived in the last PR. A release follows.
