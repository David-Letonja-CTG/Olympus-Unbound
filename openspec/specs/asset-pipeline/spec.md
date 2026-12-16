# asset-pipeline Specification

## Purpose
Lets real artwork (licensed asset packs, later commissioned art) replace the code-drawn placeholder art without gameplay changes, while keeping the game playable when an asset is missing and keeping every external file's licence on record.

## Requirements

### Requirement: Asset manifest
Every sprite key used by content, effects and UI SHALL resolve through one asset manifest to either an external asset (an image, an atlas frame, or an animation of atlas frames, with scale and anchor) or the code-drawn fallback. Content SHALL keep referring to sprite keys, never to file paths.

#### Scenario: Pack sprite replaces the fallback
- **WHEN** the manifest maps sprite key `satyr` to frames of an installed pack
- **THEN** satyrs are drawn with the pack's frames and the content definition of `satyr` is unchanged

#### Scenario: Key without an external asset
- **WHEN** the manifest has no external asset for a sprite key, such as the relic `zeus_eye`
- **THEN** that sprite is drawn with the code-drawn art

### Requirement: Loading with progress
External assets SHALL load before they are needed, behind a loading screen that shows progress. Gameplay SHALL NOT start until the assets a run needs have loaded or failed.

#### Scenario: First load
- **WHEN** the game starts with external assets in the manifest
- **THEN** a loading screen shows progress until they have loaded

### Requirement: Fallback on failure
An external asset that fails to load or is malformed SHALL fall back to the code-drawn sprite for that key, and the failure SHALL be logged once; the game SHALL keep running.

#### Scenario: Missing file
- **WHEN** an asset file listed in the manifest returns 404
- **THEN** its sprite keys use the code-drawn art and the run plays normally

### Requirement: Licence registry
Every external asset file SHALL have an entry recording its source, author and licence, and the licence SHALL be one that permits use in this game. An automated check that runs with the other project checks SHALL fail when an asset file in the project has no entry or an entry points to no file.

#### Scenario: Unlicensed file
- **WHEN** an image is added to the asset folder without a licence entry
- **THEN** the project check fails, naming the file

### Requirement: Character art
Every character the player sees (gods, enemies, bosses and cutscene actors) SHALL be drawn from an external sprite sheet with at least idle, walk and death animations, and all character sheets SHALL share one art source and render setup so the cast has one look. Every animation frame SHALL exist in its sheet, and the licence check SHALL fail otherwise. Sheets SHALL hold an in-between frame between each pair of the source animation's frames, and the animations SHALL play at twice the frame rate so their timing is unchanged. A god's run figure SHALL be rendered empty-handed, with its armour looks and every weapon as separate layer sheets on the same frames for its body type, and the head's position SHALL be recorded for every frame.

#### Scenario: Every character is animated
- **WHEN** the content's gods, enemies, bosses and cutscene actors are checked against the manifest
- **THEN** each sprite key has idle, walk and death animations from a sheet

#### Scenario: Frame outside the sheet
- **WHEN** an animation refers to a frame beyond the end of its sprite sheet
- **THEN** `npm run assets:check` fails and names the sprite and frames

#### Scenario: In-between frames
- **WHEN** the `cyclops` walk is played
- **THEN** it has 16 frames at 20 fps and covers the same stride in the same time as before

#### Scenario: A layer out of step
- **WHEN** a weapon layer sheet has a different frame count from the god sheets it is drawn on
- **THEN** `npm run assets:check` fails and names the layer

#### Scenario: Missing look
- **WHEN** a god's body type has no layer sheet for one of the armour looks 1–3 or for one of the weapons
- **THEN** `npm run assets:check` fails and names the missing layer

### Requirement: Character portraits in menus
Menus that picture a character (god selection, main menu, realm selection, codex) SHALL show the character's sheet art when it has a sheet, and the code-drawn picture while the sheet loads or if it fails.

#### Scenario: Choosing a god
- **WHEN** the god selection screen shows `zeus`
- **THEN** his portrait is cut from his sheet's first frame

### Requirement: Walk animation follows movement
A walking character's animation SHALL play at a rate that covers its stride at its actual speed, within limits, so feet do not slide; the same SHALL hold for cutscene actors.

#### Scenario: Fast god
- **WHEN** Zeus moves at twice the speed his walk cycle covers at its own frame rate
- **THEN** his walk animation plays twice as fast

### Requirement: Credits dialog
The works whose licences ask for credit SHALL be listed in a credits dialog opened by a Credits button in Settings, grouped by work — each work once, with its author, licence and source, and the game's uses of it listed under it. The dialog SHALL close with Escape, its close button or a click outside it.

#### Scenario: Reading the credits
- **WHEN** the player opens Settings and presses Credits
- **THEN** a dialog lists each credited work once with its uses, and Escape closes it

### Requirement: Recoloured sheets
A sprite in the asset manifest MAY name a `recolor`. The game SHALL then draw it from a copy of its sheet multiplied by that colour, with the sheet's transparency kept, made once when the art loads. Status and warning tints SHALL still show on top. Menu portraits of such a sprite SHALL be recoloured the same way. A recoloured sprite SHALL keep its sheet's frames, animations and licence entry.

#### Scenario: Kronos in gold
- **WHEN** `kronos` is drawn
- **THEN** the marble sentinel's sheet appears in dark gold at Kronos's scale, and a burning Kronos still shows the burn tint

### Requirement: Character sheets load with the run
The looks, skins and weapon layers of a god SHALL load when a run with that god starts (in a room, every player's god), not with the menus. While a look is still loading, the god SHALL be drawn in a look already loaded.

#### Scenario: Run with Hades only
- **WHEN** a solo run starts as `hades`
- **THEN** the looks of the other gods are not loaded for that run

### Requirement: Normal sheets

Every rendered character sheet and layer sheet SHALL have a normal sheet from the same render, with the same frames, recording which way each surface of the figure faces. A recoloured sheet SHALL use its source's normal sheet. A figure without a rendered normal sheet (a drawn pack or code-drawn art) SHALL get normals worked out from its silhouette. Normal sheets SHALL load with the run only at Medium and High quality, and a normal sheet that fails to load SHALL leave its figure unlit rather than stop the run.

#### Scenario: LL-18 A missing normal sheet

- **WHEN** a rendered sheet has no normal sheet, or its normal sheet has a different size
- **THEN** `npm run assets:check` fails and names the sheet

#### Scenario: LL-19 A recoloured cast

- **WHEN** a run on `mount_othrys` loads its recoloured monsters at Medium quality
- **THEN** they are shaded with their source sheets' normals

#### Scenario: LL-20 A failed download

- **WHEN** a normal sheet fails to load
- **THEN** the run starts, and that figure is drawn unlit

### Requirement: Eye-level sheets

A rendered character sheet MAY have an **eye-level sheet**, used by first person:

- rendered from the same model and source frames as the top-down sheet (D15);
- the camera near eye level, with the figure three-quarters toward the viewer and facing right;
- no ground shadow baked in;
- frames twice the size of the top-down sheet's;
- the same animations frame for frame;
- the feet's position in each frame recorded with the sheet.

A character with an eye-level sheet MAY also have eye-level sheets in two more **facings**, rendered the same way with the figure turned: **side-on** (in profile, facing right) and **away** (three-quarters away from the viewer, facing right). A facing sheet SHALL have the same frames, frame size and animations as the character's eye-level sheet, and SHALL record its feet's position the same way, so that the figure stands on the same spot in every facing.

An eye-level sheet, in every facing, SHALL also have a normal sheet from the same render, at half its frame size.

Eye-level sheets SHALL load only for first person at Medium and High quality, the first time a figure needs one, never with the menus or for top-down. A facing sheet SHALL load only the first time a figure is drawn in that facing. A recoloured sprite SHALL use a recoloured copy of its source's eye-level sheet in each facing, and share that sheet's normals.

#### Scenario: FF-1 A broken eye-level sheet

- **WHEN** a manifest entry names an eye-level sheet, in any facing, that is missing, whose frame count differs from the top-down sheet's, whose frames are not twice the size, or that has no normal sheet of half its frame size
- **THEN** `npm run assets:check` fails and names the sheet

#### Scenario: FF-2 A clipped frame

- **WHEN** an eye-level frame of a render, in any facing, touches the edge of its frame
- **THEN** packing the sheet fails and names the character and frame

#### Scenario: FF-3 Top-down players download nothing new

- **WHEN** a player plays a run in the top-down view at High quality
- **THEN** no eye-level sheet is downloaded

#### Scenario: FF-4 Too large for the device

- **WHEN** a device cannot hold a texture as large as a boss's eye-level sheet
- **THEN** that boss is drawn from its top-down sheet in first person

#### Scenario: FW-18 Only the facings seen

- **WHEN** a run in first person at High quality shows a `satyr` only walking toward the god
- **THEN** its side-on and away sheets are not downloaded

### Requirement: Hands sheets

A god's run figure SHALL have **hands sheets** for first person, in two layers drawn on the same frame: the god's empty-handed arms for each strike group (thrust, chop, slash, cast, draw), and each held weapon per body type, with the arms hiding the weapon behind them. They SHALL be rendered from the same models (D15) with the camera at the figure's eyes and first person's field of view, the arms posed for first person in a ready pose and the strike of the group. Each SHALL have a normal sheet from the same render, at half its frame size.

#### Scenario: FH-13 A missing hands sheet

- **WHEN** a god has no arms sheet for a strike group, a held weapon has no hands sheet for a body type, or a hands sheet's frame count differs from the layout or it has no normal sheet of half its frame size
- **THEN** `npm run assets:check` fails and names the sheet

#### Scenario: FH-14 Layers line up

- **WHEN** Athena's thrusting arms and the heroine's bident are drawn on the same frame
- **THEN** the bident is in her fist through the whole thrust, its shaft hidden where her hand closes round it

#### Scenario: FH-15 Not loaded for top-down

- **WHEN** a player who never chose First person plays a run
- **THEN** no hands sheet is downloaded
