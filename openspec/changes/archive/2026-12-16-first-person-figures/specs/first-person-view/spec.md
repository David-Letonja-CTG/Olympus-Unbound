## ADDED Requirements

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
