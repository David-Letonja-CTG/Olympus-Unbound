## ADDED Requirements

### Requirement: Normal sheets

Every rendered character sheet and layer sheet SHALL have a normal sheet from the same render, with the same frames, recording which way each surface of the figure faces. A recoloured sheet SHALL use its source's normal sheet. A figure without a rendered normal sheet (a drawn pack or code-drawn art) SHALL get normals worked out from its silhouette. Normal sheets SHALL load with the run only at Medium and High quality, and a normal sheet that fails to load SHALL leave its figure unlit rather than stop the run.

#### Scenario: LL-18 A missing normal sheet

- **WHEN** a rendered sheet has no normal sheet, or its normal sheet has a different size
- **THEN** `npm run assets:check` fails and names the sheet

#### Scenario: LL-19 A recoloured cast

- **WHEN** a run on `mount_othrys` loads its recoloured monsters at Medium quality
- **THEN** they are shaded with their source sheets' normals

#### Scenario: LL-20 A failed download

- **WHEN** a normal sheet fails to load
- **THEN** the run starts, and that figure is drawn unlit
