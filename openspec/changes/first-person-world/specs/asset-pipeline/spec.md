## MODIFIED Requirements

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
