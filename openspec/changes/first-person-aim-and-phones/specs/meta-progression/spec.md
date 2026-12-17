## ADDED Requirements

### Requirement: Save format version 14

The save SHALL also hold the Aim setting (Automatic or Where I look). Saves of version 13 SHALL be migrated to version 14 keeping everything, with Aim set to Automatic. An unknown aim SHALL be replaced by Automatic on loading.

#### Scenario: Migrating a version 13 save

- **WHEN** a version 13 save is loaded
- **THEN** it becomes version 14 with everything kept and Aim set to Automatic

#### Scenario: A broken aim setting

- **WHEN** a save holds an unknown aim
- **THEN** it loads with Aim set to Automatic
