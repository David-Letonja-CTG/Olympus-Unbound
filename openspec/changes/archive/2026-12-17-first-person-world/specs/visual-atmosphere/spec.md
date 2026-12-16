## ADDED Requirements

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
