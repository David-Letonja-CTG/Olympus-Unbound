# world-sound Specification

## Purpose
Makes each realm sound like a place: its own ambience under the battle, footsteps by the ground underfoot, and the horde heard by where it is, without hiding the cues a player reacts to.

## Requirements

### Requirement: Realm ambience

Each realm SHALL have an ambience: a soundscape that plays for as long as a run is in that realm, in both views, at the effects volume.

- A realm's ambience SHALL be named in its data as layers from a fixed set: wind, water, waves, fire, night insects, frogs, cavern drips, lava. Each layer has its own loudness.
- The sounds SHALL be made by the game itself (synthesized), so they cost no download and are original (D9).
- Layers that rise and fall (wind, waves) SHALL do so slowly and never repeat in a way the ear can follow within a minute.
- Point sources the realm already has SHALL sound where they are: a lit brazier or torch crackles and a lava vent bubbles when the god is near, louder the nearer, panned to where they stand.
- The ambience SHALL dip while the fight is loud (many sounds at once, a boss) and come back when it calms.
- It SHALL stop while the game is paused or the run has ended, and change when the run enters another realm.
- Every realm SHALL name its ambience, event realms included (an event realm is a realm of its own).

#### Scenario: WS-1 Wind on Olympus

- **WHEN** a run of `mount_olympus` starts
- **THEN** a wind ambience plays, rising and falling slowly, at the effects volume

#### Scenario: WS-2 Waves on the Aegean

- **WHEN** a run is in `aegean_shore`
- **THEN** waves and wind play; on entering `the_underworld` they give way to the Underworld's cavern drips and fire

#### Scenario: WS-3 A brazier nearby

- **WHEN** the god stands beside a lit `brazier`
- **THEN** its crackle is heard, panned to its side, and fades as the god walks away

#### Scenario: WS-4 Paused

- **WHEN** the game is paused
- **THEN** the ambience stops, and resumes when play resumes

#### Scenario: WS-5 Effects volume at zero

- **WHEN** the effects volume is set to zero
- **THEN** no ambience, footsteps or horde sounds are heard

### Requirement: Footsteps

While the local god walks, its steps SHALL sound in time with its walk, by the footing sound of the terrain underfoot (see `visual-atmosphere` / terrain up close):

- soft on grass and earth, hard on stone and paving, wet in mud, bog and shallows, sliding on sand, crunching on ash and cinders, cracking on ice;
- quieter in top-down than in first person;
- a dash SHALL sound as one quick, heavier step;
- steps SHALL stop when the god stops, is fallen or the game pauses.

Other gods' steps SHALL NOT be played.

#### Scenario: WS-6 Steps on stone

- **WHEN** the god walks from `grass` onto `marble` on `mount_olympus`
- **THEN** its steps turn from soft to hard as it crosses

#### Scenario: WS-7 Standing still

- **WHEN** the god stops walking
- **THEN** no more steps sound

### Requirement: The horde's sound

The horde SHALL be heard before it is seen:

- a low murmur that grows with the number of monsters near the god and is silent when none are near, placed toward where most of them are;
- now and then, a nearby monster SHALL give a short growl or call, panned to where it is, louder when nearer, with a limit on how often, so a large horde never becomes noise;
- bosses keep their own roar as today.

#### Scenario: WS-8 A crowd closing in

- **WHEN** thirty monsters close in on the god from its left
- **THEN** the murmur is louder than with five, and is heard from the left

#### Scenario: WS-9 No monsters near

- **WHEN** no monster is near the god
- **THEN** no murmur or growl is heard

#### Scenario: WS-10 A huge horde

- **WHEN** two hundred monsters surround the god
- **THEN** growls stay within their limit and the mix does not clip
