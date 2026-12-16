# first-person-view Specification

## Purpose
Lets a player see a run through their god's eyes, as an optional view beside top-down, with the same rules, aim and readability, each realm standing under its own sky.

## Requirements

### Requirement: Choosing the view

The settings screen and the pause menu SHALL offer a View setting with two choices, Top-down and First person, and a Look speed setting. Top-down SHALL be the default. The choices SHALL be saved with the other settings. Changing the view during a run SHALL switch the run's view at once, without restarting or pausing it longer than the menu does. First person SHALL be offered only on a device whose main pointer is not touch. A run with more than one player at the screen SHALL be drawn top-down, whatever the setting. In an online room, each player's own setting SHALL decide that player's view only.

#### Scenario: FP-1 Top-down by default

- **WHEN** a player starts the game for the first time
- **THEN** the View setting is Top-down and runs are drawn top-down

#### Scenario: FP-2 Switching during a run

- **WHEN** the player pauses a run, chooses First person and resumes
- **THEN** the run continues from where it was, drawn in first person

#### Scenario: FP-3 The choice is remembered

- **WHEN** the player chooses First person and reloads the game
- **THEN** the View setting is still First person

#### Scenario: FP-4 Not on touch devices

- **WHEN** the settings are opened on a device whose main pointer is touch
- **THEN** the View setting is not shown and runs are drawn top-down

#### Scenario: FP-5 Local co-op stays top-down

- **WHEN** two players at one screen start a run while the View setting is First person
- **THEN** the run is drawn top-down

#### Scenario: FP-6 Each player in a room chooses

- **WHEN** a room's host plays in first person and a guest plays top-down
- **THEN** each sees the same run in their own view

### Requirement: The first-person camera

In first person, the run SHALL be drawn from the eyes of the player's god: the camera SHALL stand at the god's position at about the height of its eyes and SHALL follow it every frame. The player SHALL turn the view freely around the god and tilt it up or down a little. The ground SHALL be the realm's painted ground with its floors. Obstacles, decorations, props, features, monsters, the boss, other gods, companions, the merchant, pickups and projectiles SHALL stand upright at their places, turned to face the viewer. Figures SHALL be animated as in the top-down view, and a figure SHALL face left or right by the direction it moves across the view. The god's own figure SHALL NOT be drawn. The realm's darkness SHALL close in with distance in the realm's ambient colour. The world SHALL NOT be drawn beyond a draw distance. When the god has fallen and waits for revival, the camera SHALL stay where the god fell.

#### Scenario: FP-7 The view follows the god

- **WHEN** the god walks across the arena in first person
- **THEN** the camera moves with it and stays at its position

#### Scenario: FP-8 Monsters stand and face the viewer

- **WHEN** a monster is in view in first person
- **THEN** it is drawn upright at its place, animated, and turned toward the camera

#### Scenario: FP-9 Darkness with distance

- **WHEN** a monster walks away from the god in first person
- **THEN** it fades into the realm's darkness and is not drawn past the draw distance

### Requirement: First-person controls

In first person, W and S (or the up and down arrows) SHALL move the god forward and back along the view's direction, and A and D SHALL move it sideways. The left and right arrows SHALL turn the view. Once the player clicks into the game, moving the mouse SHALL turn the view by the Look speed setting, and the pointer SHALL be hidden and held. A gamepad's left stick SHALL move the god relative to the view, and its right stick SHALL turn the view. Sprint, dash and the ability SHALL work as in the top-down view. While the mouse is not held during play, a hint SHALL tell the player to click to look around. Releasing the mouse (Escape) SHALL pause a solo run as Escape does in the top-down view.

#### Scenario: FP-10 Forward is where the view looks

- **WHEN** the player turns the view toward the east and holds W
- **THEN** the god moves east

#### Scenario: FP-11 Stepping sideways

- **WHEN** the view looks north and the player holds D
- **THEN** the god moves east, and the view still looks north

#### Scenario: FP-12 Mouse look

- **WHEN** the player clicks into the game and moves the mouse to the right
- **THEN** the view turns right, faster with a higher Look speed

#### Scenario: FP-13 Turning without a mouse

- **WHEN** the player holds the right arrow or pushes a gamepad's right stick to the right
- **THEN** the view turns right

#### Scenario: FP-14 Releasing the mouse pauses

- **WHEN** the player presses Escape while the mouse is held in a solo run
- **THEN** the mouse is released and the run pauses

#### Scenario: FP-15 Dashing forward

- **WHEN** the player holds W and presses the dash key
- **THEN** the god dashes along the view's direction

### Requirement: The same run in both views

First person SHALL change only how the run is drawn and how the controls are read. The rules, weapons, aim, spawns and rewards SHALL be the same in both views. Weapons SHALL keep aiming themselves at monsters, wherever they are around the god, also behind the view.

#### Scenario: FP-16 Weapons aim behind the view

- **WHEN** a monster approaches from behind the god in first person
- **THEN** the god's weapons attack it as they would in the top-down view

#### Scenario: FP-17 Same seed, same run

- **WHEN** the same run is played with the same inputs in either view
- **THEN** it unfolds the same way

### Requirement: Threat awareness in first person

In first person, a crosshair SHALL mark the view's centre. Monsters within a short distance of the god and outside the view SHALL be shown by red markers on the screen's edge in their direction, stronger the nearer and the more they are. Enemy missiles flying at the god from outside the view SHALL be shown the same way, brighter. While the boss lives and is outside the view, a gold marker SHALL point toward it. The minimap SHALL stay in its corner and SHALL show the direction the view looks.

#### Scenario: FP-18 Monsters behind

- **WHEN** monsters close in behind the god in first person
- **THEN** red markers appear at the bottom edge of the screen

#### Scenario: FP-19 The boss off to the side

- **WHEN** the boss is alive and to the god's left, outside the view
- **THEN** a gold marker on the left edge points toward it

#### Scenario: FP-20 The view on the minimap

- **WHEN** the player turns the view in first person
- **THEN** the minimap shows the god's mark with the view's direction turning with it

### Requirement: Readability in first person

Everything the player must react to SHALL stay readable in first person at every graphics quality (D13). The warnings of attacks (the boss's, the Director's, charging monsters' paths) SHALL be drawn on the ground in their usual colours and SHALL NOT be darkened by distance or darkness. Enemy missiles SHALL NOT be darkened by distance or darkness. Monsters within the god's light SHALL be drawn at no less than a minimum brightness. Pickups SHALL be drawn bright enough to be seen.

#### Scenario: FP-21 A warning in the dark

- **WHEN** the boss winds up an area attack at the edge of the view in a dark realm
- **THEN** its warning on the ground is drawn in full colour, filling up as in the top-down view

#### Scenario: FP-22 Missiles in the dark

- **WHEN** a monster fires at the god from far away in first person
- **THEN** the missile is drawn bright all the way to the god

### Requirement: The horizon in first person

In first person, the realm SHALL stand under its own sky. Near the horizon the sky SHALL glow in the realm's own colours, darkening toward the zenith.

Distant ranges of rocky mountains, their stone rough and cut by gullies, SHALL stand round the arena, with the ruins of temples and colonnades on them. Their slopes SHALL catch the moonlight, and snow SHALL lie on the highest peaks where the realm has snow. Fog SHALL drift between the ranges.

Realms open to the sky SHALL show stars, the Milky Way, now and then a shooting star, and a moon. They SHALL also show clouds where the realm has them, and lightning bolts striking the far ranges where the realm has lightning. Realms under the earth SHALL show no sky: tall cavern walls stand round them instead.

A realm MAY name one great sight on its horizon, and the view SHALL draw it:
- a summit with a lit temple on top;
- a volcano with a glowing crater, lava and smoke;
- a bay of open sea under the moon;
- a glowing river;
- a vast tree, with glowing fruit if the realm gives it a glow;
- a stepped palace with lit windows.

A great sight SHALL stand whole: nearer hills fall away in front of it.

A realm MAY also name, all in the realm's own glow unless it names a colour:
- a number of fires burning on the far hills;
- a number of wisps (souls, marsh lights) drifting over the far hills, fading in and out;
- an aurora: curtains of light wavering over one side of the sky (realms open to the sky);
- a meteor shower: shooting stars every few seconds instead of now and then (realms open to the sky);
- a cavern: under the earth, a rock vault overhead, stalactites hanging from it with their tips lit from below, and specks of light glowing in the rock.

The same realm SHALL always show the same skyline. The far ground SHALL fade into the foot of the skyline without a visible seam. Nothing on the horizon SHALL ever be drawn in front of the world.

#### Scenario: FP-29 A night sky over an open realm

- **WHEN** the player looks around in first person on Mount Olympus
- **THEN** stars, the moon and layers of distant mountains with ruins stand over the horizon

#### Scenario: FP-30 Under the earth

- **WHEN** the player looks around in first person in the Underworld
- **THEN** cavern walls stand round the arena, with no stars or moon

#### Scenario: FP-32 The realm's great sight

- **WHEN** the player looks around in first person on Mount Olympus, the Aegean Shore or the Underworld
- **THEN** respectively a summit with a lit temple, a bay of sea with the moon's glittering path, or a glowing river stands on the horizon

#### Scenario: FP-33 Fires on the far hills

- **WHEN** the realm names fires on its skyline
- **THEN** that many fires flicker on the far hills, clear of its great sight

#### Scenario: FP-34 What moves on the skyline

- **WHEN** the player looks around in first person in the Underworld, the Lernaean Marsh, or a realm named with an aurora or a meteor shower
- **THEN** respectively a cavern roof with stalactites hangs overhead and souls drift over the far walls, marsh lights drift over the far hills, an aurora wavers over the sky, or shooting stars fall every few seconds

#### Scenario: FP-31 The same skyline

- **WHEN** the player enters the same realm again
- **THEN** its mountains and ruins stand where they stood before

### Requirement: Combat feedback in first person

In first person, the weapons' and abilities' effects (novas, chains, strikes, sweeps, orbits, hits and deaths) SHALL be drawn in the 3D view. Lights (braziers, fire, glowing missiles, strikes) SHALL light the ground and figures near them, and an eclipse SHALL darken the view. Damage numbers and enemy health bars SHALL be shown over the figures when their settings are on. When the player's god is hurt, the screen's edge SHALL flash red, and screen shake SHALL follow its setting. Sounds SHALL be placed left or right by the view's direction.

#### Scenario: FP-23 A nova in first person

- **WHEN** the god's nova fires in first person
- **THEN** a ring of the nova's colour spreads over the ground around the god

#### Scenario: FP-24 Damage numbers over figures

- **WHEN** the god hits a monster in view and Damage numbers is on
- **THEN** the damage rises above that monster

#### Scenario: FP-25 Hurt

- **WHEN** the god is hit in first person
- **THEN** the screen's edge flashes red

#### Scenario: FP-26 Sound from the left

- **WHEN** a monster dies to the left of the view
- **THEN** its sound plays from the left

### Requirement: First-person quality and performance

The graphics quality SHALL scale the first-person view: the draw distance, the 3D view's resolution and the number of lights. A full horde SHALL keep the first-person view as smooth as the top-down view at the same quality on the same desktop machine. The 3D drawing code SHALL be loaded only when first person is first used, so the top-down game loads no more than before.

#### Scenario: FP-27 Low quality

- **WHEN** the player chooses Low quality in first person
- **THEN** the draw distance is shorter and the 3D view draws at a lower resolution

#### Scenario: FP-28 Not loaded for top-down players

- **WHEN** a player who never chose First person plays a run
- **THEN** the 3D drawing code is not downloaded

### Requirement: Light and colour in first person

The first-person view SHALL share the top-down view's light and life: at Medium and High quality, figures SHALL be shaded by the lights near them and lined by the realm's moonlight, as in top-down; battle marks and ground clutter SHALL lie on its ground. Bright things (lightning, fire, crits, glowing missiles, lit braziers) SHALL glow at Medium and High. The realm's colour grading and a vignette SHALL be applied at every quality. None of it SHALL darken a warning, an enemy missile or a pickup (D13).

#### Scenario: FP-35 A fire lights the side facing it

- **WHEN** the god's `flaming_sword` sweeps past monsters in first person at Medium quality
- **THEN** the sides of the nearby monsters facing the fire are lit in its colour

#### Scenario: FP-36 Marks in first person

- **WHEN** a monster is slain in front of the god in first person
- **THEN** its stain lies on the ground where it fell, as in the top-down view

#### Scenario: FP-37 Lightning glows

- **WHEN** Zeus's `wrath_of_olympus` strikes in first person at High quality
- **THEN** the bolts glow beyond their edges

#### Scenario: FP-38 No glow at Low

- **WHEN** the graphics quality is Low in first person
- **THEN** nothing glows, the colour grading and vignette still apply, and the frame time is no worse than before

#### Scenario: FP-39 Warnings keep their colour

- **WHEN** the boss's area warning lies near a glowing strike in first person
- **THEN** the warning is drawn in its usual colour and strength

### Requirement: Figures in first person

Figures in first person SHALL hold up when seen close.

- **Edges.** At Medium and High quality, the outlines of figures SHALL be smooth, not stair-stepped. Low SHALL keep its current look and cost.
- **Eye-level sheets.** At Medium and High, a monster or companion whose sheet has an eye-level version SHALL be drawn from it:
  - seen from near eye level, three-quarters toward the viewer;
  - at twice the detail of its top-down sheet;
  - with the same height on screen, the same place on the ground, the same animations, tints, hit flash and shading as before.
- **Fallback.** Until a figure's eye-level sheet has loaded, or when it cannot load, or at Low, or for a figure without one, the figure SHALL be drawn from its top-down sheet as before, and the run SHALL go on.
- **Readability.** Nothing in this SHALL make a monster, warning, missile or pickup harder to see (D13).

#### Scenario: FP-40 A satyr up close

- **WHEN** a `satyr` stands just in front of the god in first person at Medium quality, after its eye-level sheet has loaded
- **THEN** it is drawn from its eye-level sheet, standing upright and turned toward the god, with smooth outlines

#### Scenario: FP-41 Low quality keeps the top-down sheets

- **WHEN** the graphics quality is Low in first person
- **THEN** no eye-level sheet is downloaded, monsters are drawn from their top-down sheets, and the frame time is no worse than before

#### Scenario: FP-42 Still loading

- **WHEN** a monster first appears in first person before its eye-level sheet has arrived
- **THEN** it is drawn from its top-down sheet at the same size and place, and switches to the eye-level sheet once it is ready

#### Scenario: FP-43 A failed download

- **WHEN** an eye-level sheet fails to load
- **THEN** the run goes on, and that monster is drawn from its top-down sheet

#### Scenario: FP-44 Recoloured monsters

- **WHEN** a run on `mount_othrys` shows a `gigas` in first person at High quality
- **THEN** it is drawn from the Cyclops's eye-level sheet in the gigas's colour, shaded by that sheet's normals

#### Scenario: FP-45 Same size, same place

- **WHEN** a monster switches from its top-down sheet to its eye-level sheet
- **THEN** its feet stay on the same spot of ground and its height on screen changes by no more than a tenth

#### Scenario: FP-46 Drawn packs

- **WHEN** a `corrupted_hoplite` (a drawn Flare pack) is seen in first person at High quality
- **THEN** it is drawn from its own sheet with smooth outlines

### Requirement: Missiles in first person

In first person, a missile (the god's or a monster's) SHALL point where it flies, as in the top-down view. It SHALL be turned to its heading as seen from the eye, and shortened as it flies toward or away from the eye, never shown lying sideways. An orbiting missile SHALL spin as in the top-down view. Enemy missiles SHALL stay as readable as before (D13).

#### Scenario: FP-47 A spear thrown ahead

- **WHEN** the god's `thunder_spear` flies straight ahead of the god in first person
- **THEN** it points up the screen toward the horizon, shorter than when seen from the side

#### Scenario: FP-48 An arrow crossing the view

- **WHEN** a centaur's arrow crosses the view from left to right
- **THEN** it points to the right, at its full length
