## ADDED Requirements

### Requirement: Save format version 13

The save SHALL also hold the View setting (Top-down or First person) and the Look speed setting. Saves of version 12 SHALL be migrated to version 13 keeping everything, with the view Top-down and the Look speed at its default. An unknown view or a look speed out of its range SHALL be replaced by its default on loading.

#### Scenario: Migrating a version 12 save

- **WHEN** a version 12 save is loaded
- **THEN** it becomes version 13 with everything kept, the view Top-down and the look speed at its default

#### Scenario: A broken view setting

- **WHEN** a save holds an unknown view or a look speed out of range
- **THEN** it loads with that setting at its default
