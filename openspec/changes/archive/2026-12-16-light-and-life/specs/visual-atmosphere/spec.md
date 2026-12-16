## ADDED Requirements

### Requirement: Figures shaped by light

At Medium and High quality, the figures the player follows most (gods with their gear, allies, companions, the merchant, elite monsters and bosses) SHALL be shaded by the lights near them: the side facing a light SHALL be brighter in its colour, and the side away SHALL stay in shade. The realm's moonlight SHALL fall from the upper left and line their lit edge with a thin cold rim. A figure facing left SHALL be lit as truly as one facing right. Ordinary monsters SHALL be drawn as before in the top-down view, so a full horde costs no more to draw; in first person every figure is shaded (see first-person-view). A face turned away from every light SHALL keep at least 85% of its unlit colour, and a lit face SHALL not wash out to white; what the player must react to stays readable above the darkness (D13). At Low, figures SHALL be drawn unlit, as before.

#### Scenario: LL-1 A brazier lights one side

- **WHEN** `zeus` walks past a lit brazier on `mount_olympus` at Medium quality, first with the brazier on his right, then on his left
- **THEN** each time the side of the god facing the brazier is lit in the fire's colour and his other side is darker

#### Scenario: LL-2 The moon's rim

- **WHEN** an elite monster stands outside every light at High quality
- **THEN** its upper-left edge carries a thin cold rim of moonlight against the ground

#### Scenario: LL-2b A full horde costs the same

- **WHEN** a full horde fills the screen at High quality in the top-down view
- **THEN** ordinary monsters are drawn unlit, and frame times stay within those measured without figure lighting

#### Scenario: LL-3 Low stays unlit

- **WHEN** the graphics quality is Low
- **THEN** figures are drawn as before, without shading by direction, and no normal sheets are downloaded

#### Scenario: LL-4 Switching up mid-run

- **WHEN** the player raises the quality from Low to Medium during a run
- **THEN** the run continues at once, and figures are shaded as soon as their normal sheets have loaded

### Requirement: Stone relief

At High quality, the paved, cobbled and cracked ground patterns SHALL have relief that nearby lights rake across: the edges of stones facing a light catch it. The relief SHALL come from the same painting as the ground, be deterministic for an arena, and never make a telegraph, pickup or monster harder to read.

#### Scenario: LL-5 Light across the flagstones

- **WHEN** Zeus's `wrath_of_olympus` strikes on the `flagstone` ground of `labyrinth_of_crete` at High quality
- **THEN** the stone edges around the strike catch the light while it lasts

#### Scenario: LL-6 Medium has no relief

- **WHEN** the graphics quality is Medium
- **THEN** the ground is drawn flat, as before

### Requirement: Cast shadows

In the top-down view at Medium and High quality, a figure's shadow SHALL be its own silhouette laid flat on the ground, cast away from the strongest light near it, or away from the moon (toward the lower right) when no light is near. The shadow SHALL follow the figure's animation. At Low, figures SHALL keep round soft shadows.

#### Scenario: LL-7 Away from the fire

- **WHEN** a monster stands just to the right of a lit brazier at Medium quality
- **THEN** its shadow falls to its right, away from the brazier, in the shape of its figure

#### Scenario: LL-8 Under the moon

- **WHEN** a monster stands outside every light at Medium quality
- **THEN** its shadow falls toward the lower right

#### Scenario: LL-9 Round shadows at Low

- **WHEN** the graphics quality is Low
- **THEN** figures have round soft shadows beneath them

### Requirement: Battle marks

Fights SHALL mark the ground: lightning and fire leave scorch marks where they land; a slain monster leaves a stain in its own colour; the fall of an elite or a boss cracks the ground. Marks SHALL be drawn under everything that stands on the ground and under every telegraph and pickup, and SHALL fade away within 30 seconds. The graphics quality SHALL cap how many marks lie at once; when the cap is reached, the oldest mark goes first. Marks SHALL be known only to the view, never to the simulation.

#### Scenario: LL-10 A scorched strike

- **WHEN** Zeus's `wrath_of_olympus` strikes a monster
- **THEN** a scorch mark is left on the ground where the bolt fell

#### Scenario: LL-11 A stain that fades

- **WHEN** a monster is slain
- **THEN** a stain in its colour lies where it fell, and it is gone 30 seconds later

#### Scenario: LL-12 The cap

- **WHEN** more monsters die at once than the quality's cap of marks
- **THEN** the oldest marks are removed first and the number of marks never exceeds the cap

#### Scenario: LL-13 Under the warnings

- **WHEN** a boss's area warning or a pickup lies on a scorch mark
- **THEN** the warning or pickup is drawn above the mark at full strength

#### Scenario: LL-14 The same in a room

- **WHEN** two players in a room watch the same fight
- **THEN** marks change nothing in the run, and the rooms' messages are the same as without them

### Requirement: Ground clutter

A terrain type MAY name its clutter: fallen leaves, marble shards, bones, ash and cinders, shells or reeds. Clutter SHALL be painted into the ground with the patterns, scattered sparsely over that terrain and thinning where it blends into the next. It SHALL be painted once while the realm loads, be deterministic for an arena, cost nothing while playing, and never compete with what the player must read.

#### Scenario: LL-15 Bones in the Underworld

- **WHEN** an arena of `the_underworld` is painted
- **THEN** its ash ground carries scattered bones and cinders

#### Scenario: LL-16 Same arena, same clutter

- **WHEN** the same arena is painted twice
- **THEN** the clutter lies in the same places both times

#### Scenario: LL-17 No clutter named

- **WHEN** a terrain type names no clutter
- **THEN** its ground is painted as before
