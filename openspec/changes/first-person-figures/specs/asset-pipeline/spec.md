## ADDED Requirements

### Requirement: Eye-level sheets

A rendered character sheet MAY have an **eye-level sheet**, used by first person:

- rendered from the same model and source frames as the top-down sheet (D15);
- the camera near eye level, with the figure three-quarters toward the viewer and facing right;
- no ground shadow baked in;
- frames twice the size of the top-down sheet's;
- the same animations frame for frame;
- the feet's position in each frame recorded with the sheet.

An eye-level sheet SHALL also have a normal sheet from the same render, at half its frame size.

Eye-level sheets SHALL load only for first person at Medium and High quality, the first time a figure needs one, never with the menus or for top-down. A recoloured sprite SHALL use a recoloured copy of its source's eye-level sheet, and share that sheet's normals.

#### Scenario: FF-1 A broken eye-level sheet

- **WHEN** a manifest entry names an eye-level sheet that is missing, whose frame count differs from the top-down sheet's, whose frames are not twice the size, or that has no normal sheet of half its frame size
- **THEN** `npm run assets:check` fails and names the sheet

#### Scenario: FF-2 A clipped frame

- **WHEN** an eye-level frame of a render touches the edge of its frame
- **THEN** packing the sheet fails and names the character and frame

#### Scenario: FF-3 Top-down players download nothing new

- **WHEN** a player plays a run in the top-down view at High quality
- **THEN** no eye-level sheet is downloaded

#### Scenario: FF-4 Too large for the device

- **WHEN** a device cannot hold a texture as large as a boss's eye-level sheet
- **THEN** that boss is drawn from its top-down sheet in first person
