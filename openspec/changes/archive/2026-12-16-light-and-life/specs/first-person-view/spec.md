## ADDED Requirements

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
