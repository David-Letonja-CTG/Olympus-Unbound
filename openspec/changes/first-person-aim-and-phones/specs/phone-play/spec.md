## MODIFIED Requirements

### Requirement: Touch controls

On a device whose main pointer is touch, a run SHALL show touch controls over the arena. A thumb touching down on the left half of the screen SHALL place a stick under it. Dragging the thumb SHALL move the god in the drag's direction, at a speed that grows with the drag's distance up to full speed at the stick's rim. A drag shorter than the dead zone SHALL be ignored. Dragging past the rim SHALL pull the stick along behind the thumb. Lifting the thumb SHALL stop the god and hide the stick. Buttons on the right SHALL fire the ability and dash, with a short tap counting like a quick key press. A third button SHALL switch sprint on and off, and SHALL show whether sprint is on. Each finger SHALL drive only the control it first touched, so the stick and a button work at the same time. On a device whose main pointer is not touch, touch controls SHALL NOT be shown. A keyboard or gamepad connected to a touch device SHALL keep working alongside them. In first person, the stick SHALL move the god relative to the view, and a finger dragged from anywhere outside the stick's half and the buttons SHALL turn the view (see first-person-view / first-person controls); in the top-down view such a finger SHALL do nothing.

#### Scenario: Stick appears under the thumb

- **WHEN** the player touches the left half of the screen during a run
- **THEN** the stick's base appears centred where the thumb landed

#### Scenario: Moving by touch

- **WHEN** the player drags the stick fully to the right and holds it
- **THEN** the god moves right at walking speed

#### Scenario: Half a drag

- **WHEN** the stick is dragged half of the way to its rim
- **THEN** the god moves at half of its walking speed

#### Scenario: Dead zone by touch

- **WHEN** the thumb moves less than the dead zone from where it landed
- **THEN** the god does not move

#### Scenario: Lifting the thumb

- **WHEN** the player lifts the thumb from the stick
- **THEN** the god stops and the stick disappears

#### Scenario: Dashing by touch

- **WHEN** the player moves with the stick and taps the dash button
- **THEN** the god dashes in the direction of movement

#### Scenario: Ability by touch

- **WHEN** the player taps the ability button while the ability is ready
- **THEN** the ability fires

#### Scenario: Sprint toggle

- **WHEN** the player taps the sprint button and moves with the stick
- **THEN** the god sprints, the button shows sprint is on, and a second tap turns sprint off

#### Scenario: Two thumbs

- **WHEN** the player holds the stick with one thumb and taps the dash button with the other
- **THEN** the god keeps moving and dashes

#### Scenario: Desktop

- **WHEN** the game runs on a computer with a mouse
- **THEN** no touch controls are shown and the keyboard and gamepads work as before

#### Scenario: Looking around by touch in first person

- **WHEN** a run is drawn in first person on a phone and the player drags a finger across the right half of the screen, away from the buttons
- **THEN** the view turns with the drag

#### Scenario: The right half in top-down

- **WHEN** a run is drawn top-down on a phone and the player drags a finger across the right half of the screen, away from the buttons
- **THEN** nothing happens

### Requirement: Phone performance

On a phone at Low quality, a run with a full horde SHALL stay playable: under phone emulation with a slowed CPU it SHALL keep a median frame time of at most two display frames at 60 Hz (about 33 ms, 30 frames a second) while the simulation keeps real time, in the top-down view and in first person alike. Tuning for phones SHALL change only presentation (lights, fog, particles, rendering resolution), never gameplay rules, caps or randomness.

#### Scenario: A full horde on a phone

- **WHEN** a run with about 300 enemies is measured at Low under phone emulation with the CPU slowed four times
- **THEN** the median frame time is at most two 60 Hz frames (about 33 ms) and the simulation keeps real time

#### Scenario: A full horde in first person on a phone

- **WHEN** a run with about 300 enemies is measured in first person at Low under phone emulation with the CPU slowed four times
- **THEN** the median frame time is at most two 60 Hz frames (about 33 ms) and the simulation keeps real time

#### Scenario: Same rules on every device

- **WHEN** the same seed is played with the same inputs on a phone and on a computer
- **THEN** the simulation produces the same run
