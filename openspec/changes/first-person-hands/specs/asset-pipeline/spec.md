## ADDED Requirements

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
