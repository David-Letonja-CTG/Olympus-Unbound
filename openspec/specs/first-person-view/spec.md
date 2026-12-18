# first-person-view Specification

## Purpose
Lets a player see a run through their god's eyes, as an optional view beside top-down, with the same rules, aim and readability, each realm standing under its own sky.

## Requirements

### Requirement: Choosing the view on any device

The settings screen and the pause menu SHALL offer a View setting with two choices, Top-down and First person, and a Look speed setting. Top-down SHALL be the default. The choices SHALL be saved with the other settings. Changing the view during a run SHALL switch the run's view at once, without restarting or pausing it longer than the menu does. First person SHALL be offered on computers and on touch devices alike. A run with more than one player at the screen SHALL be drawn top-down, whatever the setting. In an online room, each player's own setting SHALL decide that player's view only. Where first person is offered, the V key SHALL switch the View setting between the two during a run, as the setting itself does, and the switch SHALL be saved.

#### Scenario: FP-1 Top-down by default

- **WHEN** a player starts the game for the first time
- **THEN** the View setting is Top-down and runs are drawn top-down

#### Scenario: FP-2 Switching during a run

- **WHEN** the player pauses a run, chooses First person and resumes
- **THEN** the run continues from where it was, drawn in first person

#### Scenario: FP-3 The choice is remembered

- **WHEN** the player chooses First person and reloads the game
- **THEN** the View setting is still First person

#### Scenario: FP-4 On touch devices too

- **WHEN** the settings are opened on a device whose main pointer is touch
- **THEN** the View setting is shown, and choosing First person draws runs in first person

#### Scenario: FP-5 Local co-op stays top-down

- **WHEN** two players at one screen start a run while the View setting is First person
- **THEN** the run is drawn top-down

#### Scenario: FP-6 Each player in a room chooses

- **WHEN** a room's host plays in first person and a guest plays top-down
- **THEN** each sees the same run in their own view

#### Scenario: FP-49 Switching with a key

- **WHEN** the player presses V during a top-down run on a computer with a keyboard
- **THEN** the run is drawn in first person at once, and the View setting reads First person
- **AND WHEN** the player presses V again
- **THEN** the run is drawn top-down again

#### Scenario: FP-50 No key where first person is not offered

- **WHEN** two players at one screen play a run and one presses V
- **THEN** the run stays top-down and the View setting is unchanged

### Requirement: The first-person camera

In first person, the run SHALL be drawn from the eyes of the player's god: the camera SHALL stand at the god's position at about the height of its eyes and SHALL follow it every frame. The player SHALL turn the view freely around the god and tilt it up or down a little. The ground SHALL be the realm's painted ground with its floors. Obstacles, decorations, props, features, monsters, the boss, other gods, companions, the merchant, pickups and projectiles SHALL stand upright at their places, turned to face the viewer. Figures SHALL be animated as in the top-down view, and a figure SHALL face left or right by the direction it moves across the view. The god's own figure SHALL NOT be drawn; only its hands and held weapon are (see "The god's hands in first person"). The realm's darkness SHALL close in with distance in the realm's ambient colour. The world SHALL NOT be drawn beyond a draw distance. When the god has fallen and waits for revival, the camera SHALL stay where the god fell.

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

In first person, W and S (or the up and down arrows) SHALL move the god forward and back along the view's direction, and A and D SHALL move it sideways. The left and right arrows SHALL turn the view. Once the player clicks into the game, moving the mouse SHALL turn the view by the Look speed setting, and the pointer SHALL be hidden and held. A gamepad's left stick SHALL move the god relative to the view, and its right stick SHALL turn the view. Sprint, dash and the ability SHALL work as in the top-down view.

On a touch device, the touch stick SHALL move the god relative to the view, pushed up meaning forward. A finger that touches down outside the stick's half and outside the buttons SHALL turn the view as it drags: across to turn, up and down to tilt, by the Look speed setting. The stick, a looking finger and a button SHALL work at the same time.

While the mouse is not held during play on a computer, a hint SHALL tell the player to click to look around. On a touch device no such hint SHALL show. Releasing the mouse (Escape) SHALL pause a solo run as Escape does in the top-down view. When play resumes after a menu (an upgrade chosen, the shop left, the pause menu resumed), or the view is switched to first person during play, the mouse SHALL be held again without another click, where the browser allows it; where it does not, the hint SHALL show as before.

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

#### Scenario: FP-51 Back to the fight after an upgrade

- **WHEN** the player, in first person with the mouse held, levels up and chooses an upgrade
- **THEN** play resumes with the mouse held, and moving it turns the view without a click

#### Scenario: FP-52 Resuming from the pause menu

- **WHEN** the player presses Escape in a solo run in first person, then chooses Resume
- **THEN** the run resumes with the mouse held

#### Scenario: FP-53 The browser refuses

- **WHEN** the browser refuses to hold the mouse as play resumes
- **THEN** the hint to click into the game shows, and a click holds the mouse

#### Scenario: FP-62 Looking by touch

- **WHEN** on a phone in first person the player drags a finger to the right on the right half of the screen, away from the buttons
- **THEN** the view turns right, faster with a higher Look speed, and no hint to click shows

#### Scenario: FP-63 Moving and looking with two thumbs

- **WHEN** on a phone in first person the player pushes the stick up with the left thumb while dragging the right thumb to the left
- **THEN** the god walks forward along the view while the view turns left

#### Scenario: FP-64 A button is not a look

- **WHEN** on a phone in first person the player touches the dash button and slides off it
- **THEN** the god dashes and the view does not turn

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

Everything the player must react to SHALL stay readable in first person at every graphics quality (D13). The warnings of attacks (the boss's, the Director's, charging monsters' paths) SHALL be drawn on the ground in their usual colours and SHALL NOT be darkened by distance or darkness. Enemy missiles SHALL NOT be darkened by distance or darkness. Monsters within the god's light SHALL be drawn at no less than a minimum brightness. Pickups SHALL be drawn bright enough to be seen. A monster or boss standing so close to the eye that it would cover the screen SHALL be drawn see-through there, solid again a little further out, so the fight around it stays in sight.

#### Scenario: FP-21 A warning in the dark

- **WHEN** the boss winds up an area attack at the edge of the view in a dark realm
- **THEN** its warning on the ground is drawn in full colour, filling up as in the top-down view

#### Scenario: FP-22 Missiles in the dark

- **WHEN** a monster fires at the god from far away in first person
- **THEN** the missile is drawn bright all the way to the god

#### Scenario: FP-72 A monster in the face

- **WHEN** a monster presses against the god and stands at the eye in first person
- **THEN** it is drawn see-through, and the monsters and warnings behind it stay in sight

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

In first person, the weapons' and abilities' effects (novas, chains, strikes, sweeps, orbits, hits and deaths) SHALL be drawn in the 3D view. Lights (braziers, fire, glowing missiles, strikes) SHALL light the ground and figures near them, and an eclipse SHALL darken the view. Damage numbers and enemy health bars SHALL be shown over the figures when their settings are on. Sounds SHALL be placed left or right by the view's direction.

**Hit markers.** When a hit from the god's weapons, ability or companions lands on a monster, short ticks SHALL flash around the crosshair, gold for a critical hit. When such a hit kills the monster, a stronger pulse SHALL show. Damage over time (burning, poison) SHALL show no marker. Another player's hits SHALL show no marker on this player's screen. Hit markers SHALL be drawn whatever the Damage numbers setting is.

**Wounds.** When the player's god is hurt, the screen's edge SHALL flash red, strongest on the side the blow came from. A red mark on the edge SHALL point toward where it came from, and SHALL fade within about a second. Blows from several sides SHALL each show their own mark. A blow with no place of its own (one at the god's own spot) SHALL flash the edge all around. Screen shake SHALL follow its setting.

#### Scenario: FP-23 A nova in first person

- **WHEN** the god's nova fires in first person
- **THEN** a ring of the nova's colour spreads over the ground around the god

#### Scenario: FP-24 Damage numbers over figures

- **WHEN** the god hits a monster in view and Damage numbers is on
- **THEN** the damage rises above that monster

#### Scenario: FP-25 Hurt

- **WHEN** a monster to the left of the view strikes the god in first person
- **THEN** the screen's edge flashes red, strongest on the left, and a red mark on the left edge points toward the monster

#### Scenario: FP-26 Sound from the left

- **WHEN** a monster dies to the left of the view
- **THEN** its sound plays from the left

#### Scenario: FP-65 A hit lands

- **WHEN** the god's `thunder_spear` hits a monster in first person
- **THEN** ticks flash around the crosshair, gold if the hit was critical

#### Scenario: FP-66 A kill

- **WHEN** the god's hit kills a monster in first person
- **THEN** a stronger pulse shows around the crosshair

#### Scenario: FP-67 Another player's hit

- **WHEN** in a room another player's weapon hits a monster in this player's view
- **THEN** no hit marker shows on this player's screen

#### Scenario: FP-68 Hurt from behind

- **WHEN** a monster behind the god strikes it
- **THEN** a red mark at the bottom edge points back toward the monster

#### Scenario: FP-69 Burning shows no marker

- **WHEN** a monster the god set on fire loses health to its burning
- **THEN** no hit marker shows

### Requirement: First-person quality and performance

The graphics quality SHALL scale the first-person view: the draw distance, the 3D view's resolution and the number of lights. A full horde SHALL keep the first-person view as smooth as the top-down view at the same quality on the same desktop machine. With the CPU slowed four times on the reference desktop (1280 × 720, Mount Olympus, about 300 monsters), first person at High SHALL average at least 50 frames a second, where it averaged about 40 before this change. Speed-ups SHALL change only how the run is drawn and computed, never its rules, caps or randomness. The 3D drawing code SHALL be loaded only when first person is first used, so the top-down game loads no more than before.

#### Scenario: FP-27 Low quality

- **WHEN** the player chooses Low quality in first person
- **THEN** the draw distance is shorter and the 3D view draws at a lower resolution

#### Scenario: FP-28 Not loaded for top-down players

- **WHEN** a player who never chose First person plays a run
- **THEN** the 3D drawing code is not downloaded

#### Scenario: FP-70 A full horde on a slower computer

- **WHEN** a run with about 300 monsters is measured in first person at High on the reference desktop with the CPU slowed four times
- **THEN** it averages at least 50 frames a second and the simulation keeps real time

#### Scenario: FP-71 The same run after the speed-ups

- **WHEN** the same seed is played with the same inputs before and after the speed-ups
- **THEN** the simulation produces the same run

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
- **Eye-level sheets.** At Medium and High, a monster, boss, companion or other god whose sheet has an eye-level version SHALL be drawn from it:
  - seen from near eye level, three-quarters toward the viewer;
  - at twice the detail of its top-down sheet;
  - with the same height on screen, the same place on the ground, the same animations, tints, hit flash and shading as before.
- **Gods' gear.** Another god SHALL be drawn at eye level only when its body and every gear layer it wears (armour, held weapon) have eye-level sheets that have loaded; its layers SHALL then be drawn at eye level on the same frame as its body. Otherwise the god and its gear SHALL be drawn from their top-down sheets, never a mix of the two.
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

#### Scenario: FT-1 Another god up close

- **WHEN** in a room, another player's `athena` holding a sword and wearing armour stands in front of the god in first person at High quality, after her sheets have loaded
- **THEN** she is drawn at eye level, her armour and sword on her at eye level too, at the same place and height as before

#### Scenario: FT-2 Gear still loading

- **WHEN** another god's body sheet has loaded at eye level but its held weapon's eye-level sheet has not
- **THEN** the god, armour and weapon are all drawn from their top-down sheets until the weapon's sheet is in

### Requirement: Missiles in first person

In first person, a missile (the god's or a monster's) SHALL point where it flies, as in the top-down view. It SHALL be turned to its heading as seen from the eye, and shortened as it flies toward or away from the eye, never shown lying sideways. An orbiting missile SHALL spin as in the top-down view. Enemy missiles SHALL stay as readable as before (D13).

#### Scenario: FP-47 A spear thrown ahead

- **WHEN** the god's `thunder_spear` flies straight ahead of the god in first person
- **THEN** it points up the screen toward the horizon, shorter than when seen from the side

#### Scenario: FP-48 An arrow crossing the view

- **WHEN** a centaur's arrow crosses the view from left to right
- **THEN** it points to the right, at its full length

### Requirement: The god's hands in first person

In first person the player's god SHALL show its arms holding its held weapon (the strongest, as on its run figure in top-down), in front of the world, low in the view and beside its centre: a weapon of the right hand to the right, the bow in the left hand to the left. The arms SHALL be the god's own, in its skin, and an evolved weapon SHALL glow in its evolution's colour. At rest they SHALL NOT cover the screen's centre; a strike MAY cross it for a moment. The HUD SHALL stay above them.

#### Scenario: FH-1 Zeus's hands

- **WHEN** Zeus, holding the thunder spear, plays in first person
- **THEN** his arm and the thunder spear are drawn in the lower right of the view, and the centre of the view stays clear

#### Scenario: FH-2 A stronger weapon

- **WHEN** the god's lightning orb rises above the thunder spear as its strongest weapon
- **THEN** the hands hold the lightning orb from then on, as the run figure does in top-down

#### Scenario: FH-3 Skin and evolution

- **WHEN** the god plays in a skin and its held weapon has evolved
- **THEN** the arms show the skin's colours, and the weapon glows in its evolution's colour

#### Scenario: FH-17 The bow

- **WHEN** the god holds the divine bow in first person
- **THEN** the bow is drawn in the left hand to the left of the view's centre, and the right hand draws its string when it shoots

### Requirement: Hands move with the god

The hands SHALL rest still while the god stands, bob and sway in step with its walking while it walks, settle back when it stops, lag a little behind the view as it turns, dip back on a dash and jolt when the god is struck. While the god is fallen they SHALL be lowered out of view, and they SHALL rise when it is revived. With Screen shake off they SHALL stay at rest, apart from the strike. The movement SHALL be drawing only, and SHALL NOT change aim, attacks or any rule.

#### Scenario: FH-4 Walking

- **WHEN** the god walks in first person and then stops
- **THEN** the hands bob and sway in step with the walk, then settle back to rest

#### Scenario: FH-5 Dash and hit

- **WHEN** the god dashes, and later an enemy strikes it
- **THEN** the hands dip back during the dash, and jolt at the hit

#### Scenario: FH-6 Fallen

- **WHEN** the god falls in a room and waits for revival
- **THEN** the hands are lowered out of view, and they rise again when the god is revived

#### Scenario: FH-7 Screen shake off

- **WHEN** the player turns Screen shake off and walks and dashes in first person
- **THEN** the hands stay at rest, and still strike when the weapon attacks

### Requirement: The strike in first person

When the held weapon attacks, or the god's ability fires, the hands SHALL play the weapon's strike: a thrust for the spears, a chop for the hammer and the scythe, a slash for the sword, a cast for the orb and the bolt, and a draw for the bow. A strike SHALL NOT restart before half of it has played, so a fast weapon strikes in a steady rhythm. A weapon that is always at work (orbiting orbs) SHALL strike only when the ability fires. In a room a guest SHALL see their own god's strikes. The strike SHALL be drawing only.

#### Scenario: FH-8 The spear strikes

- **WHEN** Zeus's thunder spear throws in first person
- **THEN** the hands thrust the spear forward once and return to rest

#### Scenario: FH-9 A fast weapon

- **WHEN** the held weapon attacks again before its strike is half played
- **THEN** the strike plays on and the next one starts after its halfway point, without stuttering

#### Scenario: FH-10 A guest's strikes

- **WHEN** a guest in a room plays in first person and their held weapon attacks
- **THEN** the guest sees their hands strike

### Requirement: Hands load with first person

The hands' sheets SHALL load the first time first person needs them, at every quality, and only those of the god's arms for the held weapon's strike and of the held weapon. Until a sheet has arrived, or if it fails to load, its part SHALL NOT be drawn (no placeholder) and the run SHALL play on. The hands SHALL be shaded by the lights at the god and the realm's ambient light, from their normal sheets at Medium and High.

#### Scenario: FH-11 A sheet that fails

- **WHEN** the held weapon's hands sheet fails to load
- **THEN** the arms are drawn without the weapon, and the run plays on

#### Scenario: FH-12 Lit by the realm

- **WHEN** the god walks past a brazier in a dark realm at High
- **THEN** the side of the hands toward the brazier lights up, and they darken again as the god walks away

### Requirement: Solid props in first person

In first person, props SHALL be drawn as solid shapes standing on the ground rather than as their top-down pictures stood upright.

- **Which props.** Every column, broken column, statue, stele, rock, tree, altar, brazier, wall, urn, amphora and crate that a realm places SHALL have a solid shape in first person. Each shape SHALL keep the colours of its top-down art. Props without a shape (the large landmarks, small ground decorations) SHALL be drawn as before.
- **Place and size.** A solid prop SHALL stand where its top-down picture stands, with a footprint that matches the space it blocks, and the same prop SHALL look the same each time it is seen. Props of one kind SHALL vary in turn so a row does not look stamped.
- **Light.** Solid props SHALL be lit by the same point lights and moon as the figures, with faces turned away from every light darker. They SHALL darken with distance and fade into the sky at the draw distance like the rest of the world.
- **Motion.** A tree that sways in top-down SHALL sway in first person too. A prop that is broken SHALL disappear as its picture does.
- **Quality.** Every quality level SHALL draw solid props; Low MAY draw them with fewer facets.
- **Readability.** No solid prop SHALL hide a warning or an enemy missile drawn on top of the world (D13).

#### Scenario: FW-1 Columns on Olympus

- **WHEN** a run of `mount_olympus` is seen in first person at High quality, looking at a `column` obstacle
- **THEN** the column stands as a round, fluted shaft with a capital and a base, taller than the god, lit on the side facing the nearest brazier

#### Scenario: FW-2 Trees are trees

- **WHEN** an `olive_tree` obstacle is seen in first person
- **THEN** it is drawn as a trunk carrying a canopy, and its canopy sways as the top-down tree sways

#### Scenario: FW-3 Same place, same footprint

- **WHEN** the view switches between top-down and first person while standing beside a `rock` obstacle
- **THEN** the rock stands on the same spot, and its footprint is the size of the ground it blocks

#### Scenario: FW-4 A broken prop

- **WHEN** a breakable `prop_amphora` is broken in first person
- **THEN** its solid shape is no longer drawn

#### Scenario: FW-5 A prop without a shape

- **WHEN** a landmark such as `fallen_colossus` is seen in first person
- **THEN** it is drawn from its top-down picture as before

#### Scenario: FW-6 Low quality

- **WHEN** the graphics quality is Low in first person
- **THEN** props are drawn as solid shapes, and the frame time is no worse than before this change

### Requirement: The ground up close in first person

In first person, the ground near the god SHALL carry what grows or lies on it.

- **What.** A terrain type MAY name its near growth (see `visual-atmosphere`). Around the god, small upright growth SHALL stand on the ground of that terrain: grass blades on grass, reeds on reedbeds, pebbles or shards on earth and stone. A terrain that names none SHALL stay bare.
- **Placement.** Growth SHALL be placed by the place itself: the same spot of ground SHALL always carry the same growth, also after walking away and back, and in every run of the same arena. Growth SHALL NOT stand on obstacles, water features or the shrine's paving unless its terrain names it.
- **Reach.** Growth SHALL fill a reach around the god and thin out toward its edge. The reach and the density SHALL follow the quality level; Low SHALL keep the shortest reach and the sparsest growth.
- **Motion and light.** Grass and reeds SHALL sway with the realm's wind. Growth SHALL be lit and darkened like the ground under it.
- **Detail.** At Medium and High, the ground near the eye SHALL show fine detail of its own, fading out with distance, so that close ground is not plain colour.
- **Readability.** Growth SHALL be low enough not to hide pickups, warnings or monsters' feet (D13).

#### Scenario: FW-7 Grass on Olympus

- **WHEN** the god walks over `grass` on `mount_olympus` in first person at High quality
- **THEN** grass blades stand around its feet, thinning with distance, and sway

#### Scenario: FW-8 Same ground, same grass

- **WHEN** the god walks away from a spot and comes back to it
- **THEN** the same growth stands on that spot as before

#### Scenario: FW-9 Bare ground

- **WHEN** the god stands on `marble` paving
- **THEN** no grass grows there

#### Scenario: FW-10 A pickup in the grass

- **WHEN** an XP gem lies in grass in first person
- **THEN** the gem is clearly visible above the growth

#### Scenario: FW-11 Low quality

- **WHEN** the graphics quality is Low in first person
- **THEN** growth is sparser and reaches less far than at High, and the frame time is no worse than before this change

### Requirement: Figures turn in first person

At Medium and High quality, a monster, boss, companion or other god with eye-level sheets in more than one facing SHALL be drawn in the facing nearest to how it walks relative to the eye:

- **toward** when it comes at the god or stands still, which is today's look;
- **side-on** when it crosses the view;
- **away** when it walks away from the god;
- mirrored so that it faces left or right as it walks.

A monster or boss attacking, casting or dying SHALL be drawn toward the god, as today; so SHALL another god while it strikes or lies fallen. The facing SHALL NOT flicker between two facings when the figure walks along the border between them. Until a facing's sheet has loaded, or when it cannot load, the figure SHALL be drawn from its toward sheet, and the run SHALL go on. Another god SHALL be drawn in a facing only when its body and every gear layer it wears have that facing's sheet loaded.

#### Scenario: FW-12 Walking past

- **WHEN** a `satyr` walks across the view from left to right in front of the god at High quality, after its side-on sheet has loaded
- **THEN** it is drawn side-on, facing right

#### Scenario: FW-13 Walking away

- **WHEN** a `satyr` walks away from the god
- **THEN** it is drawn from behind

#### Scenario: FW-14 Coming at the god

- **WHEN** a `satyr` walks toward the god
- **THEN** it is drawn toward the god, as before this change

#### Scenario: FW-15 No flicker

- **WHEN** a monster walks along the border between side-on and away
- **THEN** it keeps one facing until it has clearly turned

#### Scenario: FW-16 A facing not yet loaded

- **WHEN** a monster walks away before its away sheet has arrived
- **THEN** it is drawn from its toward sheet and switches once the away sheet is ready

#### Scenario: FW-17 Low quality

- **WHEN** the graphics quality is Low in first person
- **THEN** no side-on or away sheet is downloaded, and monsters are drawn as before

#### Scenario: FT-3 A boss turns

- **WHEN** `asterion` walks across the view in first person at High quality, after his side-on sheet has loaded
- **THEN** he is drawn side-on; when he winds up a charge he turns toward the god

#### Scenario: FT-4 A god walks away

- **WHEN** in a room, another player's god walks away from the god in first person at High quality, with its body's and gear's away sheets loaded
- **THEN** the god is drawn from behind, its armour and weapon on its back view

### Requirement: Aiming where the player looks

Where first person is offered, the settings screen and the pause menu SHALL offer an Aim setting with two choices, Automatic and Where I look. Automatic SHALL be the default. The choice SHALL be saved with the other settings.

While a run is drawn in first person with Aim set to Where I look, the god's weapons and ability SHALL aim along the view's direction across the ground. The view's tilt SHALL NOT matter.
- Missiles SHALL fly along the view's direction. Several missiles SHALL fan out around it as they do around a target.
- A sweep SHALL swing toward the view's direction. It SHALL strike only when a monster within its reach lies inside its arc there, and otherwise SHALL wait as it does when no monster is near.
- A chain SHALL start at the nearest monster within its range inside the aim cone, 30 degrees to either side of the view's direction, and SHALL then jump as before.
- A strike SHALL fall only on monsters within its range inside the aim cone.
- A weapon that finds no monster in the aim cone SHALL wait as it does when no monster is near.
- Novas and orbits SHALL work all around the god as before.
- A missile that homes SHALL still home.

The aim SHALL be part of the player's input, so a room's host and every guest play the same run. Each player's own setting SHALL decide that player's aim only. Bots, companions, the top-down view and local co-op SHALL keep automatic aim. The crosshair SHALL show which aim is in use, and with Where I look it SHALL light up while a monster within reach stands in the aim cone.

#### Scenario: FP-54 Automatic by default

- **WHEN** a player chooses First person for the first time
- **THEN** the Aim setting is Automatic and `thunder_spear` fires at the nearest monster as in top-down

#### Scenario: FP-55 Shooting where the view looks

- **WHEN** Aim is Where I look, the view looks east, and the only monster near the god stands to its north
- **THEN** `thunder_spear` fires east, not at the monster

#### Scenario: FP-56 A sweep waits for a monster in front

- **WHEN** Aim is Where I look and a monster stands within a sweep's reach behind the god
- **THEN** the sweep does not swing until a monster is inside its arc in the view's direction

#### Scenario: FP-57 A chain starts where the god looks

- **WHEN** Aim is Where I look, one monster stands close to the god's right and another farther away straight ahead within range
- **THEN** the chain strikes the monster ahead first

#### Scenario: FP-58 Back to automatic in top-down

- **WHEN** Aim is Where I look and the player switches the run to top-down
- **THEN** the weapons aim at the nearest monsters again

#### Scenario: FP-59 Each player aims their own way in a room

- **WHEN** a room's host plays in first person with Where I look and a guest plays in first person with Automatic
- **THEN** the host's weapons fire along the host's view, the guest's at the nearest monsters, and both see the same run

#### Scenario: FP-60 The crosshair shows a target

- **WHEN** Aim is Where I look and a monster within the held weapon's reach stands in the aim cone
- **THEN** the crosshair lights up, and it dims again once no monster is there

#### Scenario: FP-61 A broken aim from a guest

- **WHEN** a guest's input carries an aim that is not a finite number
- **THEN** the host plays that input with automatic aim
