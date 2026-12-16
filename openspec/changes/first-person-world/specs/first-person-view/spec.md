## ADDED Requirements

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

At Medium and High quality, a monster or companion with eye-level sheets in more than one facing SHALL be drawn in the facing nearest to how it walks relative to the eye:

- **toward** when it comes at the god or stands still, which is today's look;
- **side-on** when it crosses the view;
- **away** when it walks away from the god;
- mirrored so that it faces left or right as it walks.

A monster attacking, casting or dying SHALL be drawn toward the god, as today. The facing SHALL NOT flicker between two facings when the monster walks along the border between them. Until a facing's sheet has loaded, or when it cannot load, the monster SHALL be drawn from its toward sheet, and the run SHALL go on.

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
