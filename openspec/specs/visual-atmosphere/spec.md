# visual-atmosphere Specification

## Purpose
Gives the arenas a dark, lit, atmospheric look — night, fog, firelight and lightning — without ever hiding the information the player needs to survive.

## Requirements

### Requirement: Dynamic lighting
The arena SHALL be dark outside light sources. The player SHALL carry a light; lightning attacks, fire, projectiles that glow, braziers placed by arena generation, elites and the boss SHALL emit light. Lit sprites SHALL be shaded by nearby lights.

#### Scenario: Lightning lights the night
- **WHEN** Zeus's `wrath_of_olympus` strikes an enemy in the dark
- **THEN** the area around the strike is briefly lit

#### Scenario: Braziers
- **WHEN** an arena is generated for `mount_olympus`
- **THEN** temple plazas have braziers that light their surroundings, placed deterministically from the seed

### Requirement: Atmosphere effects
The arena SHALL show ground fog, drifting embers or dust, soft shadows under characters and obstacles, colour grading and a vignette; bright effects (lightning, fire, crits) SHALL bloom.

#### Scenario: Shadows
- **WHEN** an enemy stands on the ground
- **THEN** a soft shadow is drawn beneath it

### Requirement: Readability guarantees
Atmosphere SHALL NOT reduce readability: the player, every enemy within view, enemy projectiles, pickups and boss telegraphs SHALL remain clearly visible regardless of darkness, fog or quality level. Enemies outside the player's light SHALL still be visible by a rim highlight or outline.

#### Scenario: Enemy in the dark
- **WHEN** an enemy is inside the view but outside every light
- **THEN** its silhouette remains visible against the ground

#### Scenario: Telegraph under fog
- **WHEN** a boss telegraph appears in a fogged area
- **THEN** the telegraph is drawn above the fog at full strength

### Requirement: Graphics quality levels

The settings SHALL offer graphics quality Low, Medium and High. Higher levels SHALL add more lights, fog, bloom and particles; Low SHALL stay playable with software rendering and on phones. The default SHALL be chosen from a capability check on first launch: Low on a touch device or without hardware graphics acceleration. Changes SHALL apply without restarting a run.

#### Scenario: Switching to Low during a run

- **WHEN** the player selects Low in the pause menu
- **THEN** bloom and fog are reduced at once and the run continues

#### Scenario: Software rendering

- **WHEN** the game starts in a browser without hardware graphics acceleration
- **THEN** the default quality is Low

#### Scenario: A phone's first launch

- **WHEN** the game starts for the first time on a device whose main pointer is touch
- **THEN** the default quality is Low

### Requirement: Painted ground
The ground of each run SHALL be painted from its arena data: smooth, blended transitions between terrain types, ground texture, the roads, soft shading around plazas, ruins and the cliff edge, and a rock face along the border. The painting SHALL be deterministic for an arena (same seed, same ground) and its resolution SHALL follow the graphics quality.

A terrain type MAY name a pattern, painted into its ground with the rest: stone slabs, cobbles, cracked rock, sand ripples, drifts of ash, wet mud, grass, earth or moss. A pattern SHALL fade out where its ground blends into the next. Patterns SHALL be painted once, while the realm loads, and SHALL cost nothing while playing. They SHALL never compete with what the player must read: enemies, telegraphs and pickups stay as readable as on plain ground.

#### Scenario: Same arena, same ground
- **WHEN** the same arena is painted twice
- **THEN** both paintings are identical

#### Scenario: Low quality
- **WHEN** the graphics quality is Low
- **THEN** the ground is painted at a lower resolution than at High

#### Scenario: Flagstones
- **WHEN** a Labyrinth of Crete arena is painted
- **THEN** its `flagstone` ground shows slabs with grout lines, and its `mosaic` ground shows cobbles

#### Scenario: No frame cost
- **WHEN** a run with patterned ground is measured with a full horde
- **THEN** its frame times match a run without patterns, and loading takes about as long

### Requirement: Ambient life
Realms SHALL feel alive through decoration that never changes play:
- weather particles on the realm's wind;
- lightning flashes with distant thunder where the realm has storms;
- cloud shadows over the ground;
- glints on water;
- smoke from fires;
- creatures near the gods that flee when one comes close;
- swaying trees and reeds.

None of it SHALL be known to the simulation, and none of it SHALL hide what the player must react to. On Low it SHALL be off entirely; Medium SHALL show a reduced amount; High SHALL show all of it.

#### Scenario: Doves take flight
- **WHEN** a god walks up to doves on `mount_olympus` at High quality
- **THEN** they fly off and are gone

#### Scenario: Zeus's storm
- **WHEN** a run on `mount_olympus` goes on for a minute at Medium or High quality
- **THEN** the realm flashes with lightning at least once, and thunder follows

#### Scenario: Phones keep their frame time
- **WHEN** the graphics quality is Low
- **THEN** no weather, lightning, cloud shadows, glints, smoke, wildlife or swaying is drawn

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

### Requirement: Terrain up close

A terrain type MAY name, in realm data:

- its **near growth** for first person (see `first-person-view` / the ground up close): grass, reeds, pebbles or shards, with a colour and a density;
- its **footing sound** (see `world-sound`): soft, hard, wet, sand, crunch or ice.

A terrain that names neither SHALL have no growth and SHALL sound as soft ground. Every realm's walkable terrain types SHALL name a footing sound.

#### Scenario: FW-19 Realm data names it

- **WHEN** the content of every realm is checked
- **THEN** every walkable terrain type names a footing sound, and `grass` on `mount_olympus` names grass as its near growth

#### Scenario: FW-20 Unknown terrain

- **WHEN** a terrain type names no growth and no footing sound
- **THEN** nothing grows on it in first person and steps on it sound soft
