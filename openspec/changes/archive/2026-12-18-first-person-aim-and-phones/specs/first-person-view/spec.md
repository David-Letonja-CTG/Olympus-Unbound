## ADDED Requirements

### Requirement: Aiming where the player looks

Where first person is offered, the settings screen and the pause menu SHALL offer an Aim setting with two choices, Automatic and Where I look. Automatic SHALL be the default. The choice SHALL be saved with the other settings.

While a run is drawn in first person with Aim set to Where I look, the god's weapons and ability SHALL aim along the view's direction across the ground. The view's tilt SHALL NOT matter.
- Missiles SHALL fly along the view's direction. Several missiles SHALL fan out around it as they do around a target.
- A sweep SHALL swing toward the view's direction. It SHALL strike only when a monster within its reach lies inside its arc there, and otherwise SHALL wait as it does when no monster is near.
- A chain SHALL start at the nearest monster within its range inside the aim cone, 30 degrees to either side of the view's direction, and SHALL then jump as before.
- A strike SHALL fall only on monsters within its range inside the aim cone.
- A weapon that finds no monster in the aim cone SHALL wait as it does when no monster is near.
- Novas and orbits SHALL work all around the god as before.
- A missile that homes SHALL still home.

The aim SHALL be part of the player's input, so a room's host and every guest play the same run. Each player's own setting SHALL decide that player's aim only. Bots, companions, the top-down view and local co-op SHALL keep automatic aim. The crosshair SHALL show which aim is in use, and with Where I look it SHALL light up while a monster within reach stands in the aim cone.

#### Scenario: FP-54 Automatic by default

- **WHEN** a player chooses First person for the first time
- **THEN** the Aim setting is Automatic and `thunder_spear` fires at the nearest monster as in top-down

#### Scenario: FP-55 Shooting where the view looks

- **WHEN** Aim is Where I look, the view looks east, and the only monster near the god stands to its north
- **THEN** `thunder_spear` fires east, not at the monster

#### Scenario: FP-56 A sweep waits for a monster in front

- **WHEN** Aim is Where I look and a monster stands within a sweep's reach behind the god
- **THEN** the sweep does not swing until a monster is inside its arc in the view's direction

#### Scenario: FP-57 A chain starts where the god looks

- **WHEN** Aim is Where I look, one monster stands close to the god's right and another farther away straight ahead within range
- **THEN** the chain strikes the monster ahead first

#### Scenario: FP-58 Back to automatic in top-down

- **WHEN** Aim is Where I look and the player switches the run to top-down
- **THEN** the weapons aim at the nearest monsters again

#### Scenario: FP-59 Each player aims their own way in a room

- **WHEN** a room's host plays in first person with Where I look and a guest plays in first person with Automatic
- **THEN** the host's weapons fire along the host's view, the guest's at the nearest monsters, and both see the same run

#### Scenario: FP-60 The crosshair shows a target

- **WHEN** Aim is Where I look and a monster within the held weapon's reach stands in the aim cone
- **THEN** the crosshair lights up, and it dims again once no monster is there

#### Scenario: FP-61 A broken aim from a guest

- **WHEN** a guest's input carries an aim that is not a finite number
- **THEN** the host plays that input with automatic aim

### Requirement: Choosing the view on any device

The settings screen and the pause menu SHALL offer a View setting with two choices, Top-down and First person, and a Look speed setting. Top-down SHALL be the default. The choices SHALL be saved with the other settings. Changing the view during a run SHALL switch the run's view at once, without restarting or pausing it longer than the menu does. First person SHALL be offered on computers and on touch devices alike. A run with more than one player at the screen SHALL be drawn top-down, whatever the setting. In an online room, each player's own setting SHALL decide that player's view only. Where first person is offered, the V key SHALL switch the View setting between the two during a run, as the setting itself does, and the switch SHALL be saved.

#### Scenario: FP-1 Top-down by default

- **WHEN** a player starts the game for the first time
- **THEN** the View setting is Top-down and runs are drawn top-down

#### Scenario: FP-2 Switching during a run

- **WHEN** the player pauses a run, chooses First person and resumes
- **THEN** the run continues from where it was, drawn in first person

#### Scenario: FP-3 The choice is remembered

- **WHEN** the player chooses First person and reloads the game
- **THEN** the View setting is still First person

#### Scenario: FP-4 On touch devices too

- **WHEN** the settings are opened on a device whose main pointer is touch
- **THEN** the View setting is shown, and choosing First person draws runs in first person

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

## MODIFIED Requirements

### Requirement: First-person controls

In first person, W and S (or the up and down arrows) SHALL move the god forward and back along the view's direction, and A and D SHALL move it sideways. The left and right arrows SHALL turn the view. Once the player clicks into the game, moving the mouse SHALL turn the view by the Look speed setting, and the pointer SHALL be hidden and held. A gamepad's left stick SHALL move the god relative to the view, and its right stick SHALL turn the view. Sprint, dash and the ability SHALL work as in the top-down view.

On a touch device, the touch stick SHALL move the god relative to the view, pushed up meaning forward. A finger that touches down outside the stick's half and outside the buttons SHALL turn the view as it drags: across to turn, up and down to tilt, by the Look speed setting. The stick, a looking finger and a button SHALL work at the same time.

While the mouse is not held during play on a computer, a hint SHALL tell the player to click to look around. On a touch device no such hint SHALL show. Releasing the mouse (Escape) SHALL pause a solo run as Escape does in the top-down view. When play resumes after a menu (an upgrade chosen, the shop left, the pause menu resumed), or the view is switched to first person during play, the mouse SHALL be held again without another click, where the browser allows it; where it does not, the hint SHALL show as before.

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

#### Scenario: FP-62 Looking by touch

- **WHEN** on a phone in first person the player drags a finger to the right on the right half of the screen, away from the buttons
- **THEN** the view turns right, faster with a higher Look speed, and no hint to click shows

#### Scenario: FP-63 Moving and looking with two thumbs

- **WHEN** on a phone in first person the player pushes the stick up with the left thumb while dragging the right thumb to the left
- **THEN** the god walks forward along the view while the view turns left

#### Scenario: FP-64 A button is not a look

- **WHEN** on a phone in first person the player touches the dash button and slides off it
- **THEN** the god dashes and the view does not turn

### Requirement: Readability in first person

Everything the player must react to SHALL stay readable in first person at every graphics quality (D13). The warnings of attacks (the boss's, the Director's, charging monsters' paths) SHALL be drawn on the ground in their usual colours and SHALL NOT be darkened by distance or darkness. Enemy missiles SHALL NOT be darkened by distance or darkness. Monsters within the god's light SHALL be drawn at no less than a minimum brightness. Pickups SHALL be drawn bright enough to be seen. A monster or boss standing so close to the eye that it would cover the screen SHALL be drawn see-through there, solid again a little further out, so the fight around it stays in sight.

#### Scenario: FP-21 A warning in the dark

- **WHEN** the boss winds up an area attack at the edge of the view in a dark realm
- **THEN** its warning on the ground is drawn in full colour, filling up as in the top-down view

#### Scenario: FP-22 Missiles in the dark

- **WHEN** a monster fires at the god from far away in first person
- **THEN** the missile is drawn bright all the way to the god

#### Scenario: FP-72 A monster in the face

- **WHEN** a monster presses against the god and stands at the eye in first person
- **THEN** it is drawn see-through, and the monsters and warnings behind it stay in sight

### Requirement: Combat feedback in first person

In first person, the weapons' and abilities' effects (novas, chains, strikes, sweeps, orbits, hits and deaths) SHALL be drawn in the 3D view. Lights (braziers, fire, glowing missiles, strikes) SHALL light the ground and figures near them, and an eclipse SHALL darken the view. Damage numbers and enemy health bars SHALL be shown over the figures when their settings are on. Sounds SHALL be placed left or right by the view's direction.

**Hit markers.** When a hit from the god's weapons, ability or companions lands on a monster, short ticks SHALL flash around the crosshair, gold for a critical hit. When such a hit kills the monster, a stronger pulse SHALL show. Damage over time (burning, poison) SHALL show no marker. Another player's hits SHALL show no marker on this player's screen. Hit markers SHALL be drawn whatever the Damage numbers setting is.

**Wounds.** When the player's god is hurt, the screen's edge SHALL flash red, strongest on the side the blow came from. A red mark on the edge SHALL point toward where it came from, and SHALL fade within about a second. Blows from several sides SHALL each show their own mark. A blow with no place of its own (one at the god's own spot) SHALL flash the edge all around. Screen shake SHALL follow its setting.

#### Scenario: FP-23 A nova in first person

- **WHEN** the god's nova fires in first person
- **THEN** a ring of the nova's colour spreads over the ground around the god

#### Scenario: FP-24 Damage numbers over figures

- **WHEN** the god hits a monster in view and Damage numbers is on
- **THEN** the damage rises above that monster

#### Scenario: FP-25 Hurt

- **WHEN** a monster to the left of the view strikes the god in first person
- **THEN** the screen's edge flashes red, strongest on the left, and a red mark on the left edge points toward the monster

#### Scenario: FP-26 Sound from the left

- **WHEN** a monster dies to the left of the view
- **THEN** its sound plays from the left

#### Scenario: FP-65 A hit lands

- **WHEN** the god's `thunder_spear` hits a monster in first person
- **THEN** ticks flash around the crosshair, gold if the hit was critical

#### Scenario: FP-66 A kill

- **WHEN** the god's hit kills a monster in first person
- **THEN** a stronger pulse shows around the crosshair

#### Scenario: FP-67 Another player's hit

- **WHEN** in a room another player's weapon hits a monster in this player's view
- **THEN** no hit marker shows on this player's screen

#### Scenario: FP-68 Hurt from behind

- **WHEN** a monster behind the god strikes it
- **THEN** a red mark at the bottom edge points back toward the monster

#### Scenario: FP-69 Burning shows no marker

- **WHEN** a monster the god set on fire loses health to its burning
- **THEN** no hit marker shows

### Requirement: First-person quality and performance

The graphics quality SHALL scale the first-person view: the draw distance, the 3D view's resolution and the number of lights. A full horde SHALL keep the first-person view as smooth as the top-down view at the same quality on the same desktop machine. With the CPU slowed four times on the reference desktop (1280 × 720, Mount Olympus, about 300 monsters), first person at High SHALL average at least 50 frames a second, where it averaged about 40 before this change. Speed-ups SHALL change only how the run is drawn and computed, never its rules, caps or randomness. The 3D drawing code SHALL be loaded only when first person is first used, so the top-down game loads no more than before.

#### Scenario: FP-27 Low quality

- **WHEN** the player chooses Low quality in first person
- **THEN** the draw distance is shorter and the 3D view draws at a lower resolution

#### Scenario: FP-28 Not loaded for top-down players

- **WHEN** a player who never chose First person plays a run
- **THEN** the 3D drawing code is not downloaded

#### Scenario: FP-70 A full horde on a slower computer

- **WHEN** a run with about 300 monsters is measured in first person at High on the reference desktop with the CPU slowed four times
- **THEN** it averages at least 50 frames a second and the simulation keeps real time

#### Scenario: FP-71 The same run after the speed-ups

- **WHEN** the same seed is played with the same inputs before and after the speed-ups
- **THEN** the simulation produces the same run

## REMOVED Requirements

### Requirement: Choosing the view

**Reason**: First person is now offered on touch devices too, which drops scenario FP-4 "Not on touch devices"; the requirement is replaced by "Choosing the view on any device".

**Migration**: Every other scenario (FP-1 to FP-3, FP-5, FP-6, FP-49, FP-50) moves unchanged to "Choosing the view on any device".
