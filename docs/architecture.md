# Architecture

How OLYMPUS UNBOUND is put together. Binding decisions are in [decisions.md](decisions.md) (D1–D11); this page explains how they fit.

## Overview

```mermaid
flowchart LR
  subgraph Angular["Angular app (client/src/app)"]
    Menus["Menus & selection"]
    Play["PlayScreen<br/>HUD · level-up · pause"]
    Prog["Progression service<br/>save · rewards · settings"]
  end
  subgraph Engine["Engine (client/src/engine)"]
    Session["GameSession<br/>(session.ts)"]
    subgraph PhaserLayer["Phaser layer (engine/phaser)"]
      Scene["ArenaScene<br/>loop · input · camera"]
      Views["WorldView · Effects"]
    end
    Sim["RunSimulation<br/>(pure TypeScript)"]
  end
  Content[("Typed content<br/>client/src/content")]
  Storage[("localStorage<br/>versioned save")]
  Server["Game server (server/, D21)<br/>rooms relay · open rooms · world boards"]
  Menus --> Play
  Play -- "commands" --> Session
  Session -- "events · HUD ≤10 Hz" --> Play
  Session --> Scene
  Scene -- "step(1/60, inputs)" --> Sim
  Sim -- "SimEvents" --> Scene
  Scene --> Views
  Content --> Play
  Content --> Menus
  Play -- "run result" --> Prog
  Prog <--> Storage
  Menus -- "rooms (WebSocket) · open rooms · world boards (HTTPS)" --> Server
```

## Repository layout

```text
client/
  src/app/                 Angular
    core/                  Progression, RunSetup, SaveStore + save model/rewards/glory, injection tokens, debug and
                           admin flags, TouchScreen, the installed app (AppUpdate, InstallPrompt, Connectivity),
                           rooms (RoomService lobby, Quick Play; RoomNetwork: ServerNetwork through the game
                           server, or BroadcastChannel), GameServer (address, requests), WorldScores
    features/              main-menu, god-selection, realm-selection, coop (lobby), game (play screen, HUD,
                           dialogs, loading), run-summary, progression, glory (Hall of Glory), admin (statistics,
                           balance report), settings
    shared/                item icons, settings controls
  src/engine/              gameplay
    index.ts               public surface — the only engine import Angular and content may use
    session.ts             GameSession contract + createGameSession (lazy-loads Phaser)
    core/                  Rng, vectors, stats/modifiers, spatial hash, collision
    data/                  content schema (types, asset manifest, cutscenes) + ContentIndex + validateContent
    maps/                  value noise + generateArena
    sim/                   RunSimulation, RunState, players, movement, pickups, merchant (shop, wares), companions,
                           types/events, WorldFrame
    net/                   rooms (D16): PeerLink, protocol, binary snapshots, RunDriver (LocalDriver, GuestDriver),
                           RoomHost
    combat/                damage pipeline, status effects
    weapons/               behaviors, stat resolution, weapon/projectile systems
    enemies/               behaviors, enemy system
    bosses/                boss behavior, telegraphed hazards
    spawning/              SpawnDirector
    chaos/                 the Director of Chaos: Observer (pressure), ChaosDirector (pacing, selection, lifecycle,
                           realm state, report), ENCOUNTER_BEHAVIORS, boons
    progression/           loadout, stat refresh, synergies, level-up offers
    art/                   code-drawn art (Canvas 2D): canvas helpers, characters, world objects, icons
    cutscene/              CutsceneTimeline (pure timing of cutscenes)
    audio/                 sound cues (recordings and Web Audio synthesis) and the adaptive battle music
    phaser/                Phaser games: ArenaScene, CutsceneScene, WorldView, Effects, LightMap + Atmosphere,
                           asset loading + SpriteResolver, InputReader + TouchControls, textures
      first-person/        the first-person view (Three.js, D24): billboards, decals, overlay, mouse look
    analysis/              the autopilot bot and BalanceReport (admin mode's balance report)
    testing/               fixtures for engine tests (re-exports the autopilot)
  src/content/             gods, weapons, items (armour/relics/skills/synergies), enemies (+ bosses), realms, balance,
                           assets (external art manifest), cutscenes
  public/ui/               SVG ornaments for the UI (frame, divider, stone grain)
  public/assets/           external art packs (licensed, see docs/content.md)
  scripts/check-assets.mjs licence check for external files
  scripts/perf/phone.mjs   frame times of a full horde under phone emulation, or on a desktop in either view (see Performance)
  scripts/serve-dist.mjs   serves a production build (the offline e2e test)
  scripts/pwa-icons.mjs    renders the installed app's icons
  ngsw-config.json         what the service worker keeps (D18)
  public/manifest.webmanifest, public/icons/   the installable app
  e2e/                     Playwright tests
server/                    the game server (D21)
  src/domain/              room codes, listings, score figures and their checks (pure)
  src/application/         RoomRelay, Leaderboards, RateLimiter; ports (ScoreStore, Clock)
  src/infrastructure/      PostgresScoreStore + migrations, MemoryScoreStore
  src/api/                 Fastify app (HTTP routes), the /rooms WebSocket, main (configuration)
deploy/                    the image (the game and its server), its container and Caddy site on the VM, install.sh,
                           smoke test, and a stand-in host stack for testing (test/)
docs/  openspec/  .github/workflows/  .claude/
```

## The session boundary

```ts
createGameSession({ parent, content, run: { runId, godId, realmId, seed, modifiers, party? }, settings, debug,
                    room?: { role: 'host', guests } | { role: 'guest', slot, host } })
  → Promise<GameSession>

GameSession.send(command)       pause | resume | chooseUpgrade(choiceId, index) | abandon | updateSettings | debug
GameSession.subscribe(listener) ready | hud | choice | choiceResolved | paused | resumed | announcement | uiInput | runEnded
GameSession.inspect()           debug sessions only (tests)
GameSession.destroy()

createCutsceneSession({ parent, content, cutsceneId, settings }) → Promise<CutsceneSession>
CutsceneSession.subscribe(listener)  loadProgress | ready | captions | uiInput | ended
CutsceneSession.skip() / destroy()
```

`createGameSession` dynamically imports the Phaser layer, so the ~1.45 MB Phaser chunk loads only when a run starts (menus: ~375 kB initial); the room network loads only when a room is opened or joined. `debug` is true only in development builds opened with `?debug` (used by Playwright).

## A frame

```mermaid
sequenceDiagram
  participant P as Phaser loop
  participant S as ArenaScene
  participant D as RunDriver
  participant R as RunSimulation
  participant A as Angular PlayScreen
  P->>S: update(time, delta)
  S->>S: read keyboard/gamepad/touch → PlayerInput
  S->>D: advance(dt, input)
  loop while accumulator ≥ 1/60 s (≤ 250 ms per frame)
    D->>R: step(1/60, inputs by slot)
  end
  S->>D: events()
  S->>S: effects + sounds per event
  S->>A: choice / announcement / runEnded (via session)
  S->>S: WorldView.sync (interpolated), camera, telegraphs
  S-->>A: hud snapshot (every 100 ms)
```

## Input (D17)

`InputReader` (`engine/phaser/input.ts`) turns devices into one `PlayerInput` per local seat's `ControlScheme`, and into gamepad `UiInput` edges for the menus.

- **Keyboards** are read by `KeyboardEvent.code` from window listeners. Taps shorter than a frame are latched until the simulation has stepped.
- **Gamepads** are read by index.
- **Touch:** `TouchControls` (`engine/phaser/touch-controls.ts`, no Phaser import) is a DOM layer inside the game's parent, above the canvas and below the Angular HUD and dialogs. The game host is its own stacking context, and the HUD has `pointer-events: none`.
  - Pointer events bind each finger to the control it first touched: the stick (left half) or a button.
  - The pure `stickVector` maps a drag to a move: the share of the radius, nothing inside the simulation's dead zone. `followThumb` drags the base behind a thumb past the rim.
  - Taps are latched like keys. Sprint is a toggle.
  - At the HUD's 10 Hz tick, `ArenaScene` passes the ability's cooldown and the dash's affordability to `InputReader.showHud`, which the buttons show.
- **First person (D24):** while the first-person view is drawn, `InputReader.view` holds its direction (`LookState`). Movement is read in the view's space (W forward, A/D sideways) and turned into world movement by `toWorldMove` (`engine/phaser/first-person/view-math.ts`), so the simulation and rooms see ordinary `PlayerInput`. The side arrows and the first gamepad's right stick turn the view (`turnInput`). The mouse turns it through `MouseLook` (pointer lock); losing the lock while playing pauses a solo run. A lock lost to a menu or to the player is requested again once when play resumes (or the view is shown again during play), inside the click or key press that resumed it; a refused request leaves the click hint. V in `PlayScreen` flips the saved View setting where first person is offered. With the Aim setting on *Where I look*, `InputReader` also puts the view's `yaw` into the input as `aim` (`aimWhereLooking`, set each frame by `ArenaScene.chooseView`): the one piece of the view the simulation sees (D24 amended). A guest's `input` message carries it to the host.
- **Schemes:** `'touch'` is the touch controls plus the whole keyboard and the first gamepad, as `'keyboard'` has. `PlayScreen` passes `local: ['touch']` when `TouchScreen` (`app/core/touch-screen.ts`) reports a coarse main pointer.
- **The phone screen** (Angular):
  - `TouchScreen` also knows portrait and touch-only devices, and asks for fullscreen and a landscape lock from the taps that start a run. A guest asks on the first touch of the run.
  - `PlayScreen` adds the pause button and the rotate overlay, which pauses a solo run. During a run it blocks scroll, pull to refresh and the long-press menu. Zoom is blocked everywhere: by the viewport (`maximum-scale=1`), by `touch-action: pan-x pan-y` on the page, and in `App` by cancelling Safari's gesture events.

## The installed app (D18)

- **Service worker:** Angular's (`@angular/service-worker`), in production builds only. It is registered once the first screen is idle.
  - `ngsw-config.json` keeps every file of the build in advance (about 24 MB): code, art, sounds, fonts and the styles' `media/`. The eye-level and hands sheets of first person (`*_fp.png`, `*_fp_n.png`, `*_fp_side*.png`, `*_fp_away*.png`, `*_hands*.png`) are a lazy group (`first-person`) kept once first person loads them; offline, an eye-level sheet never loaded falls back to the top-down one, and hands never loaded are not drawn.
  - Navigations are answered with the cached `index.html`, so deep links work offline.
  - Its paths are relative to its own location, so it works under any `--base-href`.
- **Manifest:** `public/manifest.webmanifest`, with `start_url` and `scope` set to `./`. It asks for full screen and landscape, and lists the icons from `scripts/pwa-icons.mjs`. `index.html` links it and adds what iOS reads instead: the touch icon, `apple-mobile-web-app-capable` and the status bar.
- **Services:**
  - `AppUpdate` wraps `SwUpdate`: it checks at launch and every 30 minutes, and the main menu offers to reload. Nothing reloads by itself.
  - `InstallPrompt` keeps Chrome's `beforeinstallprompt` for the menu's button, knows the installed display mode, and recognises iOS Safari.
  - `Connectivity` disables rooms offline.
  - `TouchScreen` asks for no fullscreen in the installed app.
- **Saves** stay in `localStorage` (D8); the worker never touches them.

## Presentation layers (D12, D13)

Drawing order in a run, back to front:

```text
ground image + grain → marble plazas → cliff shadow → decorations → shadows → elite/boss auras
→ y-sorted world (obstacles, enemies) → fog → LIGHT MAP (multiply) → embers
→ readability layer: enemy copies, telegraphs, pickups, player ring → player → projectiles → effects
→ bars, damage numbers, boss pointer → vignette          (Angular HUD above the canvas)
```

- **Assets:** each scene's `preload` queues the manifest's files and reports `loadProgress`; `SpriteResolver` answers per sprite key with the pack frame/animation or the code-drawn texture (2× resolution, shown at half scale).
- **Run-scoped sheets:** `runFiles(content, realm, gods)` (`engine/data/run-files.ts`) picks the files a run needs: its gods' bodies and gear layers, the realm's monsters and boss, and shared art. `preload` queues only those. `SpriteResolver.request` loads any other sheet lazily the first time it is asked for, such as an ally joining or the next realm's monsters. In-between frames doubled the cast's texture memory, and this keeps a run's share near what it was.
- **The god's figure** (spec: god-appearance): `WorldView` draws each god empty-handed (`<god>_body`, skinned via `skinnedSprite`). Its armour layer (`armour_<body>_<1-3>`, tinted) and weapon layer (`weapon_<body>_<weapon>`) are drawn on the same animation frame, then the evolution glow, relic motes and crown. All are pooled per player like other sprites. Pose (swing, cast, lean, knockback) is chosen from `FramePlayer` fields, never from rules in the view.
- **Light map:** a screen-sized dynamic texture cleared to the realm's ambient colour; every light this frame (player, braziers, strikes, chains, novas, fire, projectiles, elites, boss, chests) is stamped additively, nearest first, up to the quality budget; the result is multiplied over the world. The view rectangle is computed from the camera target (`viewAround`) so the light map never lags a frame.
- **Cast shadows** (`phaser/shadows.ts`): the light map keeps the lights it drew; `castShadow` picks, per figure, the large light (radius ≥ 140) that reaches it most, skipping the figure's own, and `WorldView` draws the figure's frame black and squashed away from it (Medium, High). No light: the moon's lower right.
- **Figure lighting** (`phaser/figure-lighting.ts`, Medium and High): Phaser's lighting with a pool of scene lights (6 or 9) copied each frame from the light map's strongest lights, plus a moon far to the upper left. Only gods with their gear and crowns, allies, companions, the merchant, elites and bosses are lit, because Phaser draws every lit sprite as its own batch (measured: lighting a full horde took a throttled desktop from 33 to 183 ms a frame).
  - **Normals:** rendered sheets have a half-size `_n.png` beside them (`AssetFile.normals`), queued with the run's files at Medium and High only. Code-drawn figures and drawn packs get outline normals made once (`art/normals.ts`). A figure whose normals are not in yet is drawn unlit.
  - **Facing left:** `flipX` mirrors the picture but Phaser does not mirror the normals, so each normal map has a mirrored twin, and lit sprites carry a thin submitter that hands the shader the twin while they face left.
  - **Stone relief** (High): `GroundPainter` writes a height per pixel for slabs, cobbles and cracks, and `GroundBuilder` turns it into a normal canvas after the colours. The ground image is drawn in its own batch with the lights lowered to the ground and a white ambient, so only stone faces turned to a light brighten; the figures' settings come back after it (`renderNodes.finishBatch` around it, since Phaser reads the lights when a batch is drawn).
  - `/dev/art` shows a few figures unlit and lit both ways under a circling light (`lighting-preview.ts`).
- **Battle marks** (`phaser/battle-marks.ts`): a view-side store fed by `attack` and `kill` events, capped by quality (24/64/128, oldest dropped), aged in run time (30 s, fading the last 8 s), cleared on `realmEntered`. It never feeds back into the simulation. `MarksView` draws it just above the ground in top-down, `GroundMarks` as quads above the ground in first person; the store lives in `ArenaScene`, so marks stay when the view switches.
- **Ground clutter** (`engine/maps/clutter.ts`): `scatterClutter` places items from the terrain types' `clutter` with its own seeded stream (never a gameplay stream). `GroundBuilder` paints them into the ground canvas, which both views use, so they cost nothing per frame.
- **Atmosphere:** two drifting fog layers, embers around the camera, a vignette, and camera filters (colour grade, bloom with a high threshold) switched by quality.
- **Quality profiles** (`phaser/atmosphere.ts`): Low 16 lights at ¼ resolution, no fog/embers/bloom/grade, enemies drawn once above the light map with a night tint (no copy, no ground shadow for ordinary ones); Medium 48 lights; High 96 lights at ½ resolution with denser fog and embers.
- **Culling:** enemies further than a margin outside the camera's view get no sprites (their lights still count).

### The first-person view (D24)

`FirstPersonView` (`engine/phaser/first-person/`, the only code that imports Three.js) draws the same `WorldFrame` from the local god's eyes when the `view` setting is first person and the session allows it (`firstPerson`: one player at the screen, on any device). On a touch device, `TouchControls` has a look mode while first person is drawn: a finger landing on the right half away from the buttons becomes a look finger, its drag adds up in CSS pixels, and the arena scene drains it each frame into the look (`touchTurn`, Look speed × `TOUCH_TURN`); the view takes no pointer hold and shows no click hint.

- **Loading:** `ArenaScene` loads the module with a dynamic `import()` (`loadFirstPerson`, its own chunk). The session starts the load while the art loads when the run will open in first person.
- **Switching:** `chooseView` runs every frame:
  - in first person, it hides Phaser's canvas and camera and skips the 2D views (`WorldView` entities, `Effects`, light map, atmosphere, ambience, minimap). `WorldView.syncStatic` still runs, so broken props and lit braziers show;
  - back in top-down, the next `sync` puts every sprite in place.
- **Drawing:**
  - The ground is a plane with the run's painted ground texture.
  - Figures are instanced billboards (`Billboards`), batched per texture source and turned to the camera's yaw. Static figures and baked floors come from `WorldView.statics` as `WorldView` shows them. Entities use `SpriteResolver` and Phaser's animations, advanced per figure.
  - Props with a shape recipe (`engine/art/models.ts`, by sprite id) are solid meshes (`SolidProps`, `props-3d.ts`): one flat-shaded, vertex-coloured geometry per sprite, built once while the run loads (fewer facets at Low), drawn instanced. Each frame the instances are written from `WorldView.statics` (place, visibility; the picture's turn as sway or lean, bending by height), turned by a hash of the place. Their shader shades the real normals with the figures' lights and moon and darkens them with `FOG_GLSL`. Statics without a recipe stay billboards. `StaticSprite` carries the sprite id and the radius it blocks.
  - Growth near the eye (`Growth`, `growth.ts`) costs no CPU while walking. A growth map of the arena (8 units a texel: the colour, kind and density of what grows, bare under obstacles, props, roads, plazas and temple floors) is built once from `terrainField` (`maps/ground.ts`, the painted ground's own band noise). Two instanced meshes (crossed blades; small stones) hold one slot per 16-unit cell round the eye; the vertex shader finds each slot's cell from the eye, hashes it into a spot, size and turn, reads the map there and folds away when nothing grows. Reach and density per quality are in `QUALITY.growth`. The ground shader multiplies a tiling detail texture (`ground-detail.ts`) near the eye at Medium and High.
  - Warnings, rings and shadows are `Decals`: per-vertex coloured triangles rebuilt each frame, with no fog.
  - A 2D `Overlay` canvas draws the crosshair, the threat markers (`threatMarkers`, pure) and the minimap with a view cone.
- **Combat feedback:** `ArenaScene.handle` gives each event to the view that is drawn: `Effects` top-down, `CombatEffects` in first person. `CombatEffects` turns the same events into:
  - rings, arcs and streaks on the ground, and lightning as camera-facing beams (an additive `Decals`);
  - sparks (glow) and dust (`soft` billboards, blended and darkened);
  - floating numbers, which the view projects to the screen for the `Overlay`, with the health bars it gathers over figures;
  - the red edge of the local god's wounds and the fusion flash;
  - through `Feedback` (`first-person/feedback.ts`), the hit markers and wound marks. `hit` and `kill` events name the player whose hit it was (`by`, from the `HitSource`'s owner; damage over time names nobody), so only the local god's hits flash the crosshair. A wound's side is read from the god's `hurtX/hurtY` in the frame (every blow passes where it came from, the boss's too) and kept as a world bearing, so the mark turns with the view.
    Screen shake turns the camera a little instead of moving Phaser's.
- **Lights:** `PointLights` takes the same `add` calls as the top-down `LightMap` (both are a `LightSink`): the arena's lights through `WorldView.addArenaLights`, plus figures, missiles and effects. The strongest near the eye, up to the quality's budget (4, 8 or 16), go to the shaders as uniforms.
- **See-through figures:** a solid billboard's tint alpha is drawn as a screen door (a fixed scatter of pixels left out), so figures need no sorting. It smooths a figure's fade-in, and `nearFigure` (`view-math.ts`) draws a monster within 28 to 64 px of the eye at 30% to full, so one pressed against the god never covers the screen.
- **Shading** (Medium, High): solid figure billboards (`shaded`: gods and gear, monsters, companions, the merchant) sample their texture's normal sheet, found through `FigureLighting.normalImage` once per batch per frame until it is in. The shader stands the sheet's normals up on the billboard (x along the camera's right, mirrored for flipped quads), and lights them with the same point lights and moon as the top-down view, with the same floor and strength (`SHADE`). Pickups, missiles and props are not shaded (D13).
- **Sound:** in first person the listener carries the view's `yaw`, so `placement` pans by left and right of where the god looks.

**The sounds of the world** (spec: world-sound). `WorldSounds` (`engine/phaser/world-sounds.ts`), one per realm and owned by `ArenaScene`, reads the `WorldFrame` each frame:
- the local god's steps: `StrideClock` counts one step every 105 units walked, and the cue follows the tile's `footing.sound`;
- the horde: the live monsters within 420 units (their count and mean place) and, at most every 0.7 s, a growl by a random near monster's `voice`;
- `Soundscape` (`engine/audio/soundscape.ts`, no Phaser): the realm's `atmosphere.soundscape` layers. Beds of looped, filtered noise drift on slow sines of unrelated periods. Little sounds (crackles, chirps, croaks, drips, bubbles) are scheduled a moment ahead. The nearest lit fires and vents play where they stand. The murmur's bed follows the horde.

The soundscape plays on its own bus under the effects volume, dips by `SoundPlayer.busy` (cues in the last half second) and a boss, and fades out while paused or at the run's end. Its randomness is cosmetic (`Math.random`, outside the simulation, D5).
- **Horizon:** `skyline.ts` builds the realm's skyline as plain numbers, seeded by the realm's id. That is three ranges (mountains, or cavern walls where the realm has `moon: false`), ruins, the realm's `atmosphere.skyline` landmark, fires and wisps, moonlit slopes, snow and a cavern's roof. `Horizon` draws it with the sky dome (glow, stars, Milky Way, shooting stars, moon, clouds, aurora, or a cavern's rock), drifting fog, water, smoke and lightning bolts. The roof stays inside the shortest far plane (Low). Its colours come from the realm's atmosphere; clouds and lightning follow the realm's ambience.
  - It is centred on the eye and drawn first, without depth. Every piece stays in the opaque pass with blending, because three draws transparent objects after the world, where they would cover enemies (D13).
  - Its `haze` is the colour the world's far darkness fades into, so the ground meets the skyline without a seam.
  - Only a sliver of the horizon below eye level shows past the ground's far edge, so seas and rivers are drawn to read in it.
- **Figures up close** (`eye-level-sheets.ts`, spec: first-person-view / figures in first person):
  - At Medium and High the picture is multisampled (4 samples) and solid billboards use alpha-to-coverage, so outlines are smooth. Low keeps the hard alpha test.
  - A monster or companion whose sheet has an eye-level version (`firstPerson` in the manifest) is drawn from it once `EyeLevelSheets` has loaded it. The sheet is a plain image, not a Phaser texture, so it takes graphics memory once. It is loaded the first time a figure needs it, and let go after a minute unseen.
  - The frame index still comes from the top-down animation; scale and origin come from `eyeLevelPlacement` over the render's recorded feet and cameras.
  - Recolours get a recoloured copy, sharing the source's normals. A sheet larger than the device's largest texture is never asked for.
  - **Turning** (`facing.ts`, spec: first-person-view / figures turn in first person): Every rendered monster and boss, and every god body and gear layer, also has side-on and away sheets (`firstPerson.facings`); recoloured monsters and bosses (Kronos, the events' casts) turn with the sheet they recolour. The angle between the way a monster means to walk (its heading, so a knockback does not turn its back; a room's guest uses its velocity) and the way to the eye picks the facing: under 60° toward, past 125° away, side-on between. 12° of hysteresis and a 0.25 s hold keep it from flickering; standing, winding up (a boss's attack too) and dying turn it toward at once. Each facing is its own sheet with its own placement, loaded the first time a figure is drawn in it; until then the toward sheet is drawn. The mirror is the toward sheet's.
  - **Other gods** (`drawGod`): a god in a room is drawn at eye level with the gear it wears, its body and its armour and weapon layers in one facing, each placed by its own render from the body's top-down placement (as top-down draws the gear). `wholeFacing` asks for every part in the wanted facing, then toward, and draws all of them in the first facing where all are in; until then the god and its gear stay top-down, never mixed. A god faces the viewer while it stands or strikes.
- **The god's hands** (`hands.ts`, `hands-motion.ts`, spec: first-person-view / the god's hands in first person):
  - The arms come from the god's figure file (`<god>_body`, its `hands` per strike group), the weapon from the held weapon's layer file (`weapon_<body>_<weapon>`). The strike group is the one the weapon layer's `hands` names; the weapon's content gives it (`strike`). Without a weapon sheet the arms cast, empty-handed.
  - `HandsSheets` loads each sheet as a plain image the first time it is drawn, at every quality, and lets go of it 30 s after it was last drawn. It is never loaded in top-down.
  - `HandsView` draws two quads (arms, then weapon) on one frame in its own orthographic scene, into the picture after the glow is taken and before the grade (`PostChain.render`'s `over`). A frame is the whole 16:9 view from the eyes, fitted to the screen's height, so the perspective matches the camera's. The skin's recolour multiplies the arms; an evolved weapon's glow is added over the weapon, pulsing as in top-down.
  - `moveHands` (bob, sway, turn lag, dash dip, hit jolt, fallen drop; still with Screen shake off) and `strikeFrame` (the ready loop, the strike on a change of `strikes` or `casts`, a strike before half played kept for the halfway point) are pure functions over the frame.
  - `strikes` is counted by `updateWeapons` for the held weapon (`heldWeapon`, the one `playerLook` draws) when it fires and is not always at work. It is drawing only, like `casts`, and is in the snapshot so a guest's own hands strike.
- **Missiles** (`missiles.ts`): an upright quad may turn in its own plane. A missile's heading is projected with the frame's camera, so it points where it flies on screen, and it is shortened by how much of its heading runs along the line of sight (to 0.35 at least). Orbiting missiles spin as in top-down.
- **Glow and grade** (`post.ts`, `PostChain`): the world is drawn into an off-screen picture. At Medium and High (`glow`), its bright parts (above 0.8) are taken at half the CSS size and blurred across and down twice. Then the late camera layer (`LATE_LAYER`: the warnings' own `Decals` and late billboard batches, the enemy missiles and their glows) is drawn into the same picture against its depth, so it never blooms. A final pass adds the glow, the vignette and the top-down colour grade onto the canvas. Low runs only that final pass. Its own passes rather than three.js's composer, because the late layer must be drawn between the glow and the grade.
- **Darkness:** the shaders darken by distance toward the realm's ambient colour, then fade into the sky at the draw distance. Point lights add to the light, and a lit place shows through the far darkness. Monsters and pickups keep a minimum brightness. Enemy missiles and warnings ignore it (D13). An eclipse dims the ambient colour, eased like the light map's.

## Loading a run

`ArenaScene` loads in stages and emits `loadProgress` with a `stage`: `art` (Phaser's loader, the asset manifest), `realm` (`GroundBuilder` paints the arena's ground a few rows per frame within a 10 ms budget — base colours from the pure `GroundPainter` in `engine/maps/ground.ts`, then grass, roads and shading on a canvas; at High also the stone relief's normal canvas) and `scene` (the `WorldView`, light map and atmosphere are built). Only then does it emit `ready` and start stepping the simulation, so a run starts at 00:00. `PlayScreen` shows `RunLoading` (realm, party, stage, tips) until `ready` and fades it out. The ground's resolution follows the graphics quality (`GROUND_SCALE`).

**Between realms** (spec: endless-run): travel happens inside a simulation step. `RunState.enterRealm` swaps the realm, arena and collision, and `realmEntered` follows.

- **Host:** `LocalDriver` stops stepping (not loaded) and `RoomHost.newRealm` sends a `waiting` frame at once. `ArenaScene` emits `realmEntered` to Angular and calls `scene.restart()`. `create` rebuilds the realm through the same stages, drops the old ground texture and calls `markLoaded` again. Assets, textures and animations already exist, so `preload` is quick.
- **Guests:** a snapshot with a larger `depth` makes the guest rebuild the same realm and arena (`realmAt`, `realmSeed`). It drops its buffered frames and prediction, emits its own `realmEntered`, and reports `loaded { depth }` when its scene is ready. The host resumes when every guest has loaded that depth.

## Rooms (D16)

```mermaid
flowchart LR
  subgraph HostBrowser["Host's browser"]
    HP["PlayScreen"] --> HS["ArenaScene"]
    HS --> LD["LocalDriver"]
    LD --> Sim["RunSimulation"]
    LD --> RH["RoomHost"]
  end
  subgraph GuestBrowser["Guest's browser"]
    GP["PlayScreen"] --> GS["ArenaScene"]
    GS --> GD["GuestDriver<br/>replica · prediction"]
  end
  RS1["RoomService<br/>(lobby)"] -. "PeerLink" .- RS2["RoomService"]
  RH -- "frame 20 Hz (binary snapshot + events) · hud 10 Hz · choice · ended" --> GD
  GD -- "input 60 Hz · choose · loaded" --> RH
```

- **Lobby** (`app/core/rooms/room-service.ts`): the host opens a room through a `RoomNetwork` and keeps the member list (seat, name, god, ready, and each member's skins and crowns as `looks`, cleaned of anything unknown). Guests send `hello` (with the room version: protocol, snapshot format and a hash of the content), then `update`s. `start` gives every member the same run ID, realm, seed and party in seat order. `RoomNetwork` is `ServerNetwork` (`server-network.ts`, a lazy chunk), through the game server (see below), or a `BroadcastChannel` between tabs with `?debug&net=local` (docs capture). A public lobby publishes its listing (`RoomListing.publish`), and `quickPlay` joins the fullest open room or opens a public one (spec: matchmaking). The session receives the links as `RoomSeat` (`room` in `GameSessionOptions`).
- **Driver:** `ArenaScene` runs on a `RunDriver` (`engine/net/driver.ts`). `LocalDriver` steps the simulation (solo, or with a `RoomHost` for a host). On a shared screen (`GameSessionOptions.local`, one `ControlScheme` per local seat) `InputReader` reads one input per scheme (keys by `KeyboardEvent.code`, gamepads by number), `LocalDriver` passes them in seat order, forwards every local player's choices and accepts their answers, and `focus()`/`spread()` frame the living local gods for the camera. `GuestDriver` (`engine/net/guest.ts`) builds a `WorldFrame` between the two snapshots around _newest − 100 ms_, and releases each frame's events when the drawn time reaches it. It moves the guest's own god at once with the same movement and collision rules, and corrects it by the host's error at the acknowledged input. The views (`WorldView`, `Effects`) read only `WorldFrame`, which `RunState` satisfies as it is.
- **Host:** `RoomHost` (`engine/net/host.ts`) applies each guest's inputs one per step, in order (none queued: the god stands still). It routes each choice to its player and sends frames, HUDs (every 10th with the result so far) and `ended`. A closed link calls `RunSimulation.leave`.
- **Loading:** after the scene is built, a room's run waits in the `party` stage until every guest has loaded (host) or the first frame has come (guest). In rooms, pause and lost focus do not stop the run.

## Cutscenes (D14)

`CutsceneTimeline` answers which cues fire between two times, the eased camera and fade at a time, and the active captions. `CutsceneScene` builds the realm's arena from the scene's seed and plays cues (spawn, move, remove, horde, strike, light, burst, shake, sound) with the same `WorldView`, `LightMap`, `Atmosphere` and `Effects` as a run; no simulation runs. `IntroScreen` (route `/intro`) shows loading, captions and the skip prompt; the root route's guard sends a player who has not seen the intro there once per page load.

## The Director of Chaos

`ChaosDirector` (`engine/chaos/director.ts`, spec: director-of-chaos) lives in `RunSimulation` for the whole run and steps after the spawn director. It owns its encounters, cooldowns, realm state and memory of decisions; the encounters' effects are ordinary run state the other systems already read: monsters it spawns (with `champion` set for hunters), hazards from `placeAttack`, pickups for rewards, `Player.boons` (through `collectModifiers`), `RunState.omen` (enemy speed in the enemy system, spawn rate in the spawn director, darkness for the light map) and `RunState.sites` (markers). Behaviors (`ENCOUNTER_BEHAVIORS`) are one rule per kind; the scheduler never asks which kind it runs.

```mermaid
stateDiagram-v2
  [*] --> telegraph: selected (eligible, weighted, chaos stream)
  telegraph --> active: warning over
  active --> resolving: an ending (announced, pieces cleared)
  resolving --> completed: success (reward, realm state, once)
  resolving --> failed: failure (realm state, once)
  telegraph --> cancelled: gate, boss
  active --> cancelled: gate, no room
  resolving --> cancelled
```

- **Rooms:** the host's simulation alone directs. Guests get the markers, darkness and champion flag in the snapshot (since format 6; format 7 adds the broken props, 8 the map features), the encounters and their blessings in their HUD, and the announcements and `encounter`/`escaped`/`blessed` events in the frames. Stepping into a shrine or altar is any god's position on the host, so no message was added.
- **Presentation:** `Effects` draws markers and champions above the light map with pointers; `LightMap.setDarkness` eases the ambient toward night violet, keeping 40% of it; the minimap marks them; the HUD lists encounters and blessings (`hud.encounters`, `hud.boons`).
- **Debugging:** `DebugAction` `director` (on/off) and `encounter` (start one); `RunSimulation.directorReport()` and `inspect().director`; `?debug&director` shows the report over the run (`DirectorPanel`). `RunRules.director: false` turns it off for a run.

## Run rules and variants

`RunConfig.rules` changes how a run plays on top of the content, as deterministic data (D5):

- `pace` speeds the realm's clock against the run's. The merchant's arrivals follow the realm's clock, and `skipTo` moves the run's clock by the realm time skipped divided by the pace.
- `modifiers` are added to every seat of the party, bots included.

A quick run is `pace: 2` plus `xpGain +1`.

`RunConfig.variant` (`quick`, `daily` or `challenge`) is not read by the simulation. It comes back in `RunResult.variant`, so the application files the result in the right high-score table.

`RunRules.enemies` multiplies every enemy's health, damage and speed when it is created, and the spawn rate in the director.

## Daily Trial and challenges (D19)

- **The trial:** `dailyTrialFor(date, content)` (`app/core/daily-trial.ts`) picks the day's god, realm, seed and twist from the date alone (FNV-1a into a small LCG, as for the daily quests).
  - Twists are content (`content/daily.ts`, `TwistDefinition`), checked by `validateContent`. They change only gods' stats and enemy multipliers.
  - `RunSetup.special` carries the trial, or a challenge, to `PlayScreen`, which starts it solo with `trialRun` / `challengeRun` (rules and variant).
- **Records:** `applyGlory` files a result by `tableOf(result)`. Daily Trials and twisted challenges enter no table. The day's best goes to `SaveData.dailyTrial` (save v8).
- **Sharing:**
  - `drawShareCard` (`app/core/share-card.ts`) paints a 1200 × 630 PNG on a canvas: the player's name as the headline, the god's portrait before the boss's silhouette, the score to beat.
  - The player's name lives in `SaveData.playerName` (save v9); Settings and the Co-op name field write it, and challenge links carry it as `n`.
  - The summary has two buttons, since chat apps such as Messenger keep a share's text and drop its picture. `sharePicture` shares the picture alone (Web Share API with files), else downloads it. `shareLink` shares the dare and the challenge link, else copies them.
  - `scripts/entry-pages.mjs` gives the shared routes (`challenge`, `coop`, `daily`) their own HTML files in the build, so their links answer 200 and chat apps show the preview card.
- **Invites:** `inviteLink` (`app/core/rooms/invite.ts`) makes `coop?join=CODE`; the lobby shares it with `shareLink` (share sheet, else clipboard). The Co-op screen reads `join` through `invitedCode`, fills the code in and waits for a tap: joining stays the player's choice.
  - `challengeLink` / `parseChallenge` (`app/core/challenge.ts`) write and read `challenge?g=…&r=…&s=…[&q=1][&t=…]&b=…`, relative to the base URL. The `/challenge` route opens the challenge, and a broken link goes to the menu.
- **Link preview:** `index.html` carries Open Graph and Twitter tags with absolute URLs on the game's address and `public/og-image.jpg`. The docs-media script's `og` scene renders that image.

## Simulation step order

`RunSimulation.step` does nothing unless the phase is `playing`. Then, in order: players (movement, collision, regen, ability) → revives → spawn director → Director of Chaos (boons, encounters, observation, a decision) → enemies (flow field refresh, status, behavior or boss, knockback, separation, world collision, contact damage; grid rebuilt) → weapons → projectiles → enemy projectiles → hazards → pickups → remove dead → a fallen boss opens the gate (its gold counts even if the party falls in the same step) → defeat when every god is down → the gate (standing, countdown, travel) → open a pending level-up/chest choice.

## State ownership and phases

| State                                                                                                                                                                           | Owner                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Selected god, realm, seed; last run result and rewards                                                                                                                          | Angular `RunSetup` (memory)                              |
| Gold, permanent upgrades, codex, statistics, settings (incl. graphics quality), intro seen                                                                                      | Angular `Progression` over `SaveStore` (localStorage)    |
| Run phase, timer, entities, loadout, stats, XP, run gold                                                                                                                        | `RunSimulation`                                          |
| Director of Chaos: pressure, encounters under way, cooldowns, realm state (corruption, grudge), decisions; realm modifiers (`omen`), world markers (`sites`), blessings on gods | `ChaosDirector` and `RunState` (simulation, one per run) |
| Sprites, particles, camera, input devices, sounds                                                                                                                               | Phaser layer                                             |

Application states are routes (`/`, `/gods`, `/realms`, `/coop`, `/play`, `/summary`, `/progression`, `/settings`); guards keep `/play` and `/summary` unreachable without a setup (or a room's started run) or a result. A room's lobby lives in `RoomService` (memory) and lasts until its run ends. Run phases: `playing ⇄ choosing`, `playing|choosing → paused → back`, `* → ended` (terminal, entered once).

## Data flow of a run's end

`RunSimulation.end(outcome)` (once) → `runEnded` event → `PlayScreen` ignores repeats → `Progression.recordRun(result)` → pure `applyRunResult` (skips a run ID already processed; applies gold, discoveries, statistics and glory: history, high scores, achievements, daily quests) → save written → summary.

## Testing

| Level      | Tool                                                                               | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Simulation | Vitest (`ng test`), Node + jsdom                                                   | the Director of Chaos (determinism, eligibility, pacing and recovery, lifecycle, endings once, cleanup, the grudge chain, adaptive bounds, blessings, contracts, snapshots), RNG, stats, collision, arena generation, damage/status, every weapon and enemy behavior, spawning, offers, synergies, boss attacks, run phases, co-op, deterministic replays, headless autopilot runs through the gate and to defeat, endless realms and reviving, content validation; rooms over in-memory links (`engine/testing/memory-link.ts`): snapshots, host + guest, prediction, leaving                                                                                                                                                                                                                         |
| Angular    | Vitest + TestBed, stubbed `GAME_SESSION_FACTORY`, `ROOM_NETWORK` and storage       | save parsing/migration, rewards, progression, screens, guards, PlayScreen ↔ session, the lobby protocol                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Browser    | Playwright (Chromium, dev server, `?debug`; `E2E_NO_GPU=1` for software rendering) | the Daily Trial (from the menu to its summary, Share saving the picture and copying the link, the Hall showing the best, the challenge link starting the same run), a quick run (the boss at 3:30, the Quick table), the installed game offline (a production build served by `scripts/serve-dist.mjs`, whose connections are dropped once the service worker has every file: a deep link, the Co-op screen offline, a solo run), the intro (first launch, skip, no replay, replay from the menu), a run on a phone (Pixel 7 sideways: moving, dashing and pausing by touch, the HUD clear of the thumbs, a choice by tap), the full vertical-slice path, defeat, pause/abandon, buying upgrades and persistence, a room played by two tabs (`net=local`; the guest joins from the host's invite link) |
| Assets     | `npm run assets:check`                                                             | every external file has an allowed licence entry, every entry has a file                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

## Performance

Targets: 60 fps at 1080p with ~300 enemies at High. Measured 2026-10-11 (GTX 1660, Chromium, 1920×1080, 331 enemies, lighting and atmosphere on): **High 79 fps, worst frame 14 ms; Medium 78 fps**. Software rendering (no GPU, Low, 960×540, 331 enemies): ~9 fps with the simulation still in real time — enough for CI, not a player target. Simulation step **0.8 ms** with ~300 enemies (Node). Means: global caps (400 enemies, 300 projectiles, 400 pickups with XP merging), spatial hashing, in-place compaction of dead entities, sprite pooling by entity in `WorldView`, a budgeted light map, ≤ 60 pooled damage numbers, separation limited to 4 neighbours, one shared flow field for the whole horde (refreshed ≤ 10 Hz; about 0.03 ms per step in the Labyrinth, measured 2026-10-21) instead of per-enemy pathfinding, one Graphics object per effect layer, static floor art baked into textures (a Graphics is re-triangulated every frame), HUD at 10 Hz.

**Phones** (measured 2026-10-20 with `node scripts/perf/phone.mjs`, against the development build):

- Setup: Pixel 7 emulation held sideways (863 × 360, touch), CPU slowed 4× through the DevTools protocol, this machine's GPU, Zeus on Mount Olympus with 300–400 enemies.
- Before tuning, at Low: about 18 fps, median frame 50 ms, 95th percentile 100 ms.
- The main thread was saturated. About 80% of it went to drawing (Phaser and the WebGL calls behind it), about 16% to the simulation, and about 10% to the HUD's repainting.
- Tuning, presentation only:
  - The spatial hash's query finds the same items in the same order without a per-query set; the simulation's runs are unchanged.
  - Enemies off screen are not drawn.
  - On Low, enemies are drawn once above the darkness (D13 amended), without ordinary ground shadows.
  - On touch devices, the HUD has no transitions or endless glows.
- After tuning, at Low: **26 fps, median 33 ms, 95th percentile 50 ms**, the simulation in real time. High: 19 fps, median 50 ms.
- 2026-10-22: a profile showed the arena's marble floors (plazas and temples, hundreds of slab lines in one Graphics) re-triangulated every frame, about a quarter of the main thread. They are now drawn once into canvas textures (`WorldView.bake`) and look the same. Low: 29 → **50 fps, median 17 ms, 95th percentile 33 ms**; High: 20 → **28 fps, median 33 ms**.
- Emulation is not a phone: the GPU and the browser differ. Check a real phone before trusting these numbers.

**First person** (measured 2026-12-15 with `PERF_DEVICE=desktop PERF_VIEW=first-person node scripts/perf/phone.mjs`, against the development build; GTX 1660, Chromium, Zeus on Mount Olympus with 280–385 enemies):

- Both views hold 60 fps (the display's rate; median, 95th percentile and worst frame 16.7 ms) at Low, Medium and High in a 1280 × 720 window, and at High in 1920 × 1080.
- With the CPU slowed 4× (Medium, 1280 × 720), first person first ran at 26 fps (median 33 ms) against top-down's 28. A profile put a quarter of the main thread in the ground shadows: every figure's shadow was a 40-segment circle with fresh sines and cosines. `Decals.circle` now reads a table worked out once and gives a figure's shadow 12 segments. First person: **48 fps, median 17 ms, 95th percentile 33 ms**; top-down at the same slowdown: 28 fps, median 33 ms.
- The 3D view is its own chunk (about 600 kB, three.js included), loaded only when first person is first used (FP-28): a player who stays top-down never downloads it.
- Glow and grade (measured 2026-12-16, CPU slowed 4×, 1280 × 720): Low 46 → 49 fps, Medium 47.5 → 45.4, High 45.4 → 43–46, median 16.7 ms throughout: within the runs' spread. The chunk grew by 4.8 kB (1.4 kB transferred).
- Smooth edges and the satyr's eye-level sheet (measured 2026-12-16, CPU slowed 4×, 1280 × 720, a horde of satyrs): Low 48.3 fps, Medium 44.7, High 42.3, median 16.7 ms throughout: within the spread of the runs above.
- The whole cast at eye level (measured 2026-12-16, the same way): Mount Olympus Low 47.7 fps, Medium 45.1, High 44.7; the Underworld at High 48.7; median 16.7 ms throughout. A sheet is decoded once, when first person first meets the monster, and released a minute after it was last drawn.
- Monsters that turn (measured 2026-12-17, the same way, desktop window, Mount Olympus): High 41.1, 39.3 and 41.1 fps against 41.2 with every monster drawn toward the viewer, Low 45.2. The first try cost about 2.5 fps: it built a lookup string per monster per frame, so copies are now kept per facing in their own maps, and a sprite without a facing skips its lookup.
- Bosses and other gods that turn (measured 2026-12-17, the same way): High 39.1 to 39.7 fps against 38.7 to 41.3 for the build before, within the spread of runs; a single run has no other god, and a god's parts are looked up only when one is in the room.
- The god's hands (measured 2026-12-16, the same way, Zeus with the thunder spear): High about 42 fps with the hands and 36–39 without them, within the spread. Low ran at 48 fps. A run downloads two hands sheets with their normals when first person first draws them, about 1.1–1.7 MB together; all 40 are 25 MB, in the service worker's lazy group. Decoded, the two take about 53 MB of graphics memory (3072 × 1728 colour, half that for normals), released 30 s after a weapon of another strike group takes over.
- Speed-ups (`first-person-aim-and-phones`, measured 2026-12-17, CPU slowed 4×, High, 1280 × 720, three runs each; *work* is the time spent in animation frames, which does not jump between one and two display refreshes as fps does): the build before took 19.1 ms of work a frame on average (median 18.2, 69% of frames over 16.7 ms) and ran at 38.5–39.9 fps. After: 17.5 ms (median 16.5, 47% over), 37.9–41.2 fps. The aim of 50 fps (FP-70) is **not reached**. What changed, each measured on its own:
  - `fit` read the parent's size every frame, which forced the page's layout every frame. A `ResizeObserver` now says when it changed: the largest single gain (1.5 to 2.5 ms of work in the runs).
  - The overlay's minimap draws its marks into a canvas of their own ten times a second (as the top-down HUD), the horde as one path; threat markers of one colour and strength share one path, without a save, turn and restore each. Canvas calls fell from about 810 to 330 a frame.
  - A billboard batch keeps its five per-quad attributes in one interleaved buffer (one upload a frame, not five); props and battle marks upload only what is drawn. Buffer uploads fell from 167 to about 60 a frame.
  - Warnings and enemy missiles are a small scene of their own, so the late pass walks a few meshes instead of the whole world.
  - Tried and dropped: a finer neighbour index for separation (the run stays the same only if neighbours are met in the grid's order; in a packed horde the index scanned as many monsters and ran 2.5× slower), collecting neighbours without a callback (slower: the callback is inlined), and keeping the grid's buckets between steps (no gain). The simulation is unchanged, bit for bit (`sim/determinism.spec.ts`).
  - Where the rest goes: without the 2D overlay the view would reach about 50 fps, and with no 3D drawing about 53. The overlay costs as much in the browser's painting of a full-screen canvas each frame as in drawing it. Separation takes about 40% of a step in a packed horde, and a slow frame runs two steps. The next steps would be drawing the overlay with WebGL, packing the monsters' sheets into fewer textures, and a cheaper separation that changes the run.
  - Top-down did not slow down: High 24.9 fps, Low 38.2, a phone at Low 43.7.
- First person on a phone (`PERF_VIEW=first-person node scripts/perf/phone.mjs`, measured 2026-12-18: an emulated phone held sideways, CPU slowed 4×, Low, 285–371 enemies, three runs): 51.1–55.1 fps, median frame 16.7 ms, 95th percentile 33.4 ms. Top-down on the same phone ran at 40 fps. Low is draw distance, resolution and lights already cut down, so it needed no further tuning (the bar was a median under 33 ms).

## The game server (D21)

`server/` is one Node.js service in TypeScript, layered as a modular monolith. It serves the game's files, carries rooms, lists open rooms and keeps the world boards. It runs no game rules and holds no saves.

```mermaid
flowchart TB
  Api["<b>api</b><br/>Fastify routes, /rooms WebSocket,<br/>configuration (main.ts)"]
  App["<b>application</b><br/>RoomRelay (rooms in memory), Leaderboards,<br/>RateLimiter · ports: ScoreStore, Clock"]
  Domain["<b>domain</b><br/>room codes, listings, score figures,<br/>checks, the glory score"]
  Infra["<b>infrastructure</b><br/>PostgresScoreStore (pg, migrations),<br/>MemoryScoreStore (tests, local)"]
  Api --> App --> Domain
  Api --> Infra
  Infra --> App
  Infra --> Domain
```

- **Dependencies:** `domain` imports nothing, `application` only `domain`, and `infrastructure` implements `application`'s ports. `api` composes everything. ESLint enforces these rules (`server/eslint.config.js`); tests may cross them.
- **Rooms** (`/rooms`, design: Rooms over WebSocket):
  - **Pairing:** a host's socket opens a code, each guest's socket joins it, and the relay pairs them.
  - **Binary frames** go host → guest as `[u32 guest][payload]` and guest → host as `payload`, which the host receives with the guest's number. The relay never reads a payload.
  - **Codec:** the game encodes its messages with `client/src/app/core/rooms/wire.ts`: JSON plus the snapshots' `ArrayBuffer`s.
  - **Ending:** a room ends with its host, and its guests are closed with code 4001.
- **Limits:** frame size, frames per 5 s, sockets per address, guests per room, and runs per address per hour. Addresses are held in memory only.
- **Routes:**

| Route                                            | What                                                                    |
| ------------------------------------------------ | ----------------------------------------------------------------------- |
| `GET /health`                                    | 200 when the database answers                                           |
| `GET /api/rooms?version=`                        | open public rooms of a game version, fullest first                      |
| `POST /api/scores`                               | a finished run: checked, scored by the server, each run once            |
| `GET /api/leaderboards/:board?date=&god=&limit=` | the best of a board (`solo`, `allies`, `coop`, `quick`, `daily` + date) |
| `POST /api/admin/scores/:id/hide`                | hides an entry (`Authorization: Bearer ADMIN_TOKEN`)                    |

**A room through the server:**

```mermaid
sequenceDiagram
  participant H as Host (ServerNetwork)
  participant R as RoomRelay
  participant G as Guest (ServerNetwork)
  H->>R: {t:"host", code, version}
  R-->>H: {t:"hosting"}
  G->>R: {t:"join", code}
  R-->>G: {t:"joined"}
  R-->>H: {t:"guest", guest: 1}
  G->>R: payload (hello)
  R-->>H: [1][payload]
  H->>R: [1][payload] (welcome, lobby, frames…)
  R-->>G: payload
```

**Data:** PostgreSQL holds one table, `scores`: run ID (unique), board and date, names, god, realm, party, figures, score, version, time and a hidden flag. Migrations run at startup (`infrastructure/migrations.ts`). Rooms and listings live only in memory.

**The game's side:**

- `GameServer` (`app/core/game-server.ts`) knows the address from the build (`OLYMPUS_SERVER`). Without one, co-op and the World tables are not offered.
- `WorldScores` sends finished runs (co-op by the host, with the party's names) and queues those it could not send.

**Deployment:** `deploy/` and [hosting.md](hosting.md#the-game-server).
