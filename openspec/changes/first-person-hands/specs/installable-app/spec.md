## MODIFIED Requirements

### Requirement: Playing offline

In a production build, once the game has been loaded online, a service worker SHALL keep every file of the build in advance, except the eye-level and hands sheets of first person, which it SHALL keep once first person has loaded them. After that, the menus, the intro and solo runs (all realms, art, sounds and fonts) SHALL start and play without a network, including when the game is opened from a deep link. Offline, a figure whose eye-level sheet was never loaded SHALL be drawn from its top-down sheet, as at Low, and hands whose sheets were never loaded SHALL NOT be drawn. Saves stay in the browser's storage as before (D8).

#### Scenario: A run offline

- **WHEN** the game has been loaded once, the device goes offline, and the player opens the game and starts a solo run
- **THEN** the run loads and plays

#### Scenario: Development builds

- **WHEN** the game runs from the development server
- **THEN** no service worker is registered

#### Scenario: FF-5 Eye-level sheets are not downloaded in advance

- **WHEN** the game is installed or updated and the player has never played in first person at Medium or High
- **THEN** no eye-level sheet has been downloaded, and the download is as large as without them

#### Scenario: FF-6 First person offline

- **WHEN** the device is offline and the player plays in first person at High a realm whose eye-level sheets were never loaded
- **THEN** its figures are drawn from their top-down sheets and the run plays

#### Scenario: FH-16 Hands offline

- **WHEN** the device is offline and the player plays in first person with a weapon whose hands sheet was never loaded
- **THEN** the run plays, and the weapon is not drawn in the hands
