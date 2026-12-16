## MODIFIED Requirements

### Requirement: The first-person camera

In first person, the run SHALL be drawn from the eyes of the player's god: the camera SHALL stand at the god's position at about the height of its eyes and SHALL follow it every frame. The player SHALL turn the view freely around the god and tilt it up or down a little. The ground SHALL be the realm's painted ground with its floors. Obstacles, decorations, props, features, monsters, the boss, other gods, companions, the merchant, pickups and projectiles SHALL stand upright at their places, turned to face the viewer. Figures SHALL be animated as in the top-down view, and a figure SHALL face left or right by the direction it moves across the view. The god's own figure SHALL NOT be drawn; only its hands and held weapon are (see "The god's hands in first person"). The realm's darkness SHALL close in with distance in the realm's ambient colour. The world SHALL NOT be drawn beyond a draw distance. When the god has fallen and waits for revival, the camera SHALL stay where the god fell.

#### Scenario: FP-7 The view follows the god

- **WHEN** the god walks across the arena in first person
- **THEN** the camera moves with it and stays at its position

#### Scenario: FP-8 Monsters stand and face the viewer

- **WHEN** a monster is in view in first person
- **THEN** it is drawn upright at its place, animated, and turned toward the camera

#### Scenario: FP-9 Darkness with distance

- **WHEN** a monster walks away from the god in first person
- **THEN** it fades into the realm's darkness and is not drawn past the draw distance

## ADDED Requirements

### Requirement: The god's hands in first person

In first person the player's god SHALL show its arms holding its held weapon (the strongest, as on its run figure in top-down), in front of the world, low in the view and beside its centre: a weapon of the right hand to the right, the bow in the left hand to the left. The arms SHALL be the god's own, in its skin, and an evolved weapon SHALL glow in its evolution's colour. At rest they SHALL NOT cover the screen's centre; a strike MAY cross it for a moment. The HUD SHALL stay above them.

#### Scenario: FH-1 Zeus's hands

- **WHEN** Zeus, holding the thunder spear, plays in first person
- **THEN** his arm and the thunder spear are drawn in the lower right of the view, and the centre of the view stays clear

#### Scenario: FH-2 A stronger weapon

- **WHEN** the god's lightning orb rises above the thunder spear as its strongest weapon
- **THEN** the hands hold the lightning orb from then on, as the run figure does in top-down

#### Scenario: FH-3 Skin and evolution

- **WHEN** the god plays in a skin and its held weapon has evolved
- **THEN** the arms show the skin's colours, and the weapon glows in its evolution's colour

#### Scenario: FH-17 The bow

- **WHEN** the god holds the divine bow in first person
- **THEN** the bow is drawn in the left hand to the left of the view's centre, and the right hand draws its string when it shoots

### Requirement: Hands move with the god

The hands SHALL rest still while the god stands, bob and sway in step with its walking while it walks, settle back when it stops, lag a little behind the view as it turns, dip back on a dash and jolt when the god is struck. While the god is fallen they SHALL be lowered out of view, and they SHALL rise when it is revived. With Screen shake off they SHALL stay at rest, apart from the strike. The movement SHALL be drawing only, and SHALL NOT change aim, attacks or any rule.

#### Scenario: FH-4 Walking

- **WHEN** the god walks in first person and then stops
- **THEN** the hands bob and sway in step with the walk, then settle back to rest

#### Scenario: FH-5 Dash and hit

- **WHEN** the god dashes, and later an enemy strikes it
- **THEN** the hands dip back during the dash, and jolt at the hit

#### Scenario: FH-6 Fallen

- **WHEN** the god falls in a room and waits for revival
- **THEN** the hands are lowered out of view, and they rise again when the god is revived

#### Scenario: FH-7 Screen shake off

- **WHEN** the player turns Screen shake off and walks and dashes in first person
- **THEN** the hands stay at rest, and still strike when the weapon attacks

### Requirement: The strike in first person

When the held weapon attacks, or the god's ability fires, the hands SHALL play the weapon's strike: a thrust for the spears, a chop for the hammer and the scythe, a slash for the sword, a cast for the orb and the bolt, and a draw for the bow. A strike SHALL NOT restart before half of it has played, so a fast weapon strikes in a steady rhythm. A weapon that is always at work (orbiting orbs) SHALL strike only when the ability fires. In a room a guest SHALL see their own god's strikes. The strike SHALL be drawing only.

#### Scenario: FH-8 The spear strikes

- **WHEN** Zeus's thunder spear throws in first person
- **THEN** the hands thrust the spear forward once and return to rest

#### Scenario: FH-9 A fast weapon

- **WHEN** the held weapon attacks again before its strike is half played
- **THEN** the strike plays on and the next one starts after its halfway point, without stuttering

#### Scenario: FH-10 A guest's strikes

- **WHEN** a guest in a room plays in first person and their held weapon attacks
- **THEN** the guest sees their hands strike

### Requirement: Hands load with first person

The hands' sheets SHALL load the first time first person needs them, at every quality, and only those of the god's arms for the held weapon's strike and of the held weapon. Until a sheet has arrived, or if it fails to load, its part SHALL NOT be drawn (no placeholder) and the run SHALL play on. The hands SHALL be shaded by the lights at the god and the realm's ambient light, from their normal sheets at Medium and High.

#### Scenario: FH-11 A sheet that fails

- **WHEN** the held weapon's hands sheet fails to load
- **THEN** the arms are drawn without the weapon, and the run plays on

#### Scenario: FH-12 Lit by the realm

- **WHEN** the god walks past a brazier in a dark realm at High
- **THEN** the side of the hands toward the brazier lights up, and they darken again as the god walks away
