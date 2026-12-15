# Design

## Context

The simulation is already a flat world: circles on a plane in world pixels (D6), with no camera of its own. Phaser draws it top-down with pre-rendered isometric figures (D15), a screen-space light map (D13), and the minimap and effects in the same scene. Phaser 4 draws only 2D. Weapons aim themselves at the nearest monster and fall back to the god's facing (`weapons/behaviors.ts`), so the rules need no aim from the view.

## Goals / Non-goals

Goals:

- An optional first-person view of the same run, switchable live.
- The simulation, saves of runs and the room protocol stay untouched.
- The top-down game does not download the 3D code.

Non-goals are listed in the proposal. The main ones: no aiming by view, no new art, no touch, no split screen.

## Decisions

### 1. Three.js draws the first-person view (new decision D24)

- `three` (MIT) draws the view: a perspective camera, the ground as a textured plane, and figures as camera-facing quads.
- Only `client/src/engine/phaser/first-person/` imports it. Lint enforces this.
- The module is loaded by a dynamic `import()` the first time first person is used, so it gets its own chunk.

*Alternatives considered:*

- A raycaster drawn on a 2D canvas. Our realms are open fields of round obstacles, not grid walls. Hundreds of sprites per frame would need a depth buffer we would have to write ourselves.
- A hand-written WebGL renderer. It would cost more code than the Three.js parts we use, for no gain.
- Tilting the top-down canvas with CSS 3D. Figures would lie flat on the ground, so it is not first person.

### 2. The view lives in the Phaser layer, beside the top-down view

- `ArenaScene` keeps everything that is not drawing: the loop, input devices, the driver, sounds, events, the HUD and the loader.
- In first person:
  - its Phaser canvas is hidden, and the 2D views (`WorldView` sync, `Effects`, light map, atmosphere, ambience, minimap) are not updated;
  - a `FirstPersonView` draws the same `WorldFrame`, interpolated by the same `alpha`, onto its own canvas in the game's parent element.
- Switching back to top-down shows the Phaser canvas again. The next `sync` puts every sprite in place.
- The 2D views are still built during loading, so switching is instant both ways.
- The view reads textures through Phaser's texture manager: the source image and the frame rectangles. So the cast is drawn from the same sheets, recolours and code-drawn fallbacks (D15, D12).

### 3. Figures are instanced billboards

- One `InstancedBufferGeometry` quad per texture source.
- Per instance: the anchor (x, y on the ground and a lift), the size in world pixels, the UV rectangle (flipped for left-facing figures), an RGBA tint and a flash.
- The vertex shader turns each quad to face the camera's yaw (cylindrical billboards), so figures stay upright when the view tilts.
- The fragment shader:
  - discards transparent texels (alpha test), so figures write depth and need no sorting;
  - applies the distance fog itself, with a floor brightness for monsters (readability, D13).
- Glowing things (projectile glows, hostile missiles) go in a second, additive batch that writes no depth and ignores fog.
- Batches grow as needed and are refilled every frame from the frame's entities. Entities beyond the draw distance, or behind the camera, are skipped.
- A figure's size is its frame size times its sprite scale, the same numbers the top-down view uses, so world units stay one-to-one.

### 4. Animation without Phaser sprites

- Animation names are chosen like `WorldView` chooses them: death when dead, walk when moving, idle otherwise. Gods also have attack and cast.
- Frames come from the manifest's `SpriteAnimation` (frames, fps, repeat). The view keeps a start time per entity and animation.
- A walk's rate follows movement through the same `walkRate` as the top-down view.
- A god's gear layers (armour, weapon) come from `playerLook` and are drawn as extra quads with the body's frame index, slightly in front of it.

### 5. Ground and floors

- The ground is one plane with the run's painted ground canvas as its texture (`GroundBuilder.canvas`).
- The marble floors that `WorldView` bakes into textures (`arena-ground-*-floor-*`) are exposed by `WorldView` as rectangles. The view draws them as flat quads just above the ground.
- Warnings are flat meshes just above the floors: circles, rings, cones and lines, in the top-down view's colours, with no fog or depth write.

### 6. Controls: view-relative input, read in the Phaser layer

- The view keeps the yaw and pitch. They are presentation state, like the top-down camera.
- `InputReader` gets the yaw while first person is on. It then:
  - turns the keyboard's and gamepads' intent from view space into world space before it becomes a `PlayerInput`;
  - turns the view with the left/right arrows (in place of strafing) and a gamepad's right stick.
- The simulation still receives world-space movement. Dash, sprint and facing follow movement as before, so dashing while holding W dashes forward (FP-15). Rooms see nothing new.
- `MouseLook` (in the first-person module) handles the pointer:
  - a click on the 3D canvas requests pointer lock;
  - `mousemove` deltas turn the view while locked;
  - when the lock is lost during play, the scene pauses a solo run, as on blur.
- Phaser's own mouse input stays off.

### 7. The overlay and threat markers

A 2D canvas over the 3D canvas, scaled for the device pixel ratio, draws:

- the crosshair;
- the edge markers: bearings bucketed into 32 sectors, with strength from count and nearness; missiles closing on the god; the boss in gold;
- the minimap: the same `paintMinimapBase` picture and `minimapMarks`, with a view cone;
- the "click to look around" hint.

`threatMarkers` (pure, unit-tested) turns positions, the god and the yaw into markers.

### 8. Settings and save

- `GameSettings` gains `view: 'top-down' | 'first-person'` and `lookSpeed` (0.25–2, default 1).
- Save version 13 migrates `12 → 13` with defaults. Validation falls back to the defaults.
- `PlayScreen` passes `firstPersonAllowed` (not touch, one local player) to the session, as it already decides the touch scheme.
- The scene draws first person only when the setting and that permission are both on.

## Risks / Trade-offs

- **The sheets are pre-rendered from above** (D15), so figures seen at eye level look a little like they are seen from above. This is accepted, in the style of classic sprite shooters. New 3D art is a non-goal.
- **Two WebGL contexts** (Phaser's hidden canvas and Three's). Phaser draws nothing while hidden: its camera is made invisible. Measured in step 3.
- **Pointer lock and Escape:** browsers swallow the Escape that ends pointer lock. Pausing on `pointerlockchange` covers it.
- **Readability at eye level:** a horde surrounds the god, and most of it is out of view. The edge markers and auto-aim carry this, and playtests check it.

## Migration Plan

- `SAVE_VERSION` goes from 12 to 13, with the `12 → 13` migration and its tests.
- Nothing else is stored.
