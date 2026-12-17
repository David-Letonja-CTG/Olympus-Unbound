## MODIFIED Requirements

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
