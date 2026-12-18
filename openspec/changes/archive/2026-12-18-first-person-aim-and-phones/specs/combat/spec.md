## MODIFIED Requirements

### Requirement: Automatic weapons
Every weapon the player holds SHALL attack automatically on its own cooldown, without input, using the targeting of its behavior (nearest enemy, around the player, orbiting, or random enemies in range). A weapon with no valid target SHALL NOT waste its effect where targeting requires a target. When the player's input carries an aim direction (first person with Aim set to Where I look), missiles, sweeps, chains and strikes SHALL follow that direction instead of the nearest enemy, as the first-person view's aiming requires; attacks all around the player SHALL NOT change. Without an aim direction, targeting SHALL be exactly as before.

#### Scenario: Starting weapon
- **WHEN** a run starts as `zeus` and an enemy comes within range
- **THEN** `thunder_spear` fires at the nearest enemy every cooldown

#### Scenario: No enemies
- **WHEN** no enemy is within range of `thunder_spear`
- **THEN** it fires in the player's facing direction

#### Scenario: Aimed by the player
- **WHEN** the player's input carries an aim toward the west and the nearest enemy stands to the east
- **THEN** `thunder_spear` fires west

#### Scenario: An aim that finds nothing
- **WHEN** the player's input carries an aim and no enemy stands in the aim cone within the chain's range
- **THEN** the chain does not fire and tries again soon, as when no enemy is near
