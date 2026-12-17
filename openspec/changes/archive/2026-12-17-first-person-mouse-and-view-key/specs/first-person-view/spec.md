## MODIFIED Requirements

### Requirement: Choosing the view

The settings screen and the pause menu SHALL offer a View setting with two choices, Top-down and First person, and a Look speed setting. Top-down SHALL be the default. The choices SHALL be saved with the other settings. Changing the view during a run SHALL switch the run's view at once, without restarting or pausing it longer than the menu does. First person SHALL be offered only on a device whose main pointer is not touch. A run with more than one player at the screen SHALL be drawn top-down, whatever the setting. In an online room, each player's own setting SHALL decide that player's view only. Where first person is offered, the V key SHALL switch the View setting between the two during a run, as the setting itself does, and the switch SHALL be saved.

#### Scenario: FP-1 Top-down by default

- **WHEN** a player starts the game for the first time
- **THEN** the View setting is Top-down and runs are drawn top-down

#### Scenario: FP-2 Switching during a run

- **WHEN** the player pauses a run, chooses First person and resumes
- **THEN** the run continues from where it was, drawn in first person

#### Scenario: FP-3 The choice is remembered

- **WHEN** the player chooses First person and reloads the game
- **THEN** the View setting is still First person

#### Scenario: FP-4 Not on touch devices

- **WHEN** the settings are opened on a device whose main pointer is touch
- **THEN** the View setting is not shown and runs are drawn top-down

#### Scenario: FP-5 Local co-op stays top-down

- **WHEN** two players at one screen start a run while the View setting is First person
- **THEN** the run is drawn top-down

#### Scenario: FP-6 Each player in a room chooses

- **WHEN** a room's host plays in first person and a guest plays top-down
- **THEN** each sees the same run in their own view

#### Scenario: FP-49 Switching with a key

- **WHEN** the player presses V during a top-down run on a computer with a keyboard
- **THEN** the run is drawn in first person at once, and the View setting reads First person
- **AND WHEN** the player presses V again
- **THEN** the run is drawn top-down again

#### Scenario: FP-50 No key where first person is not offered

- **WHEN** two players at one screen play a run and one presses V
- **THEN** the run stays top-down and the View setting is unchanged

### Requirement: First-person controls

In first person, W and S (or the up and down arrows) SHALL move the god forward and back along the view's direction, and A and D SHALL move it sideways. The left and right arrows SHALL turn the view. Once the player clicks into the game, moving the mouse SHALL turn the view by the Look speed setting, and the pointer SHALL be hidden and held. A gamepad's left stick SHALL move the god relative to the view, and its right stick SHALL turn the view. Sprint, dash and the ability SHALL work as in the top-down view. While the mouse is not held during play, a hint SHALL tell the player to click to look around. Releasing the mouse (Escape) SHALL pause a solo run as Escape does in the top-down view. When play resumes after a menu (an upgrade chosen, the shop left, the pause menu resumed), or the view is switched to first person during play, the mouse SHALL be held again without another click, where the browser allows it; where it does not, the hint SHALL show as before.

#### Scenario: FP-10 Forward is where the view looks

- **WHEN** the player turns the view toward the east and holds W
- **THEN** the god moves east

#### Scenario: FP-11 Stepping sideways

- **WHEN** the view looks north and the player holds D
- **THEN** the god moves east, and the view still looks north

#### Scenario: FP-12 Mouse look

- **WHEN** the player clicks into the game and moves the mouse to the right
- **THEN** the view turns right, faster with a higher Look speed

#### Scenario: FP-13 Turning without a mouse

- **WHEN** the player holds the right arrow or pushes a gamepad's right stick to the right
- **THEN** the view turns right

#### Scenario: FP-14 Releasing the mouse pauses

- **WHEN** the player presses Escape while the mouse is held in a solo run
- **THEN** the mouse is released and the run pauses

#### Scenario: FP-15 Dashing forward

- **WHEN** the player holds W and presses the dash key
- **THEN** the god dashes along the view's direction

#### Scenario: FP-51 Back to the fight after an upgrade

- **WHEN** the player, in first person with the mouse held, levels up and chooses an upgrade
- **THEN** play resumes with the mouse held, and moving it turns the view without a click

#### Scenario: FP-52 Resuming from the pause menu

- **WHEN** the player presses Escape in a solo run in first person, then chooses Resume
- **THEN** the run resumes with the mouse held

#### Scenario: FP-53 The browser refuses

- **WHEN** the browser refuses to hold the mouse as play resumes
- **THEN** the hint to click into the game shows, and a click holds the mouse
