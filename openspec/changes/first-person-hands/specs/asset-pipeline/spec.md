## ADDED Requirements

### Requirement: Hands sheets

A god's run figure SHALL have **hands sheets** for first person, made of the same layers as the figure (spec: god-appearance): the god's empty-handed arms, each armour look per body in neutral grey, and each held weapon per body. They SHALL be rendered from the same models (D15) with the camera at the figure's eyes, looking along its facing with first person's field of view, and hold the idle stance and the strike of the weapon's kind. Each SHALL have a normal sheet from the same render, at half its frame size.

#### Scenario: FH-13 A missing hands sheet

- **WHEN** a god, an armour look or a held weapon in the manifest has no hands sheet, or one whose frame count differs from the layout or that has no normal sheet of half its frame size
- **THEN** `npm run assets:check` fails and names the sheet

#### Scenario: FH-14 Layers line up

- **WHEN** Athena's arms, the heroine's third armour look and the heroine's bident are drawn on the same frame
- **THEN** the armour sits on the arms and the bident is in the hand, as on her run figure

#### Scenario: FH-15 Not loaded for top-down

- **WHEN** a player who never chose First person plays a run
- **THEN** no hands sheet is downloaded
