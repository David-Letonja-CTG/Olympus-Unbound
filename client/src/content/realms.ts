import type { RealmDefinition } from '../engine';

/**
 * Mount Olympus: marble ruins on grassy slopes ringed by cliffs. Times are in seconds; the boss arrives at 07:00.
 */
export const MOUNT_OLYMPUS: RealmDefinition = {
  id: 'mount_olympus',
  name: 'Mount Olympus',
  description:
    'Sacred slopes of marble ruins and olive groves, overrun by corrupted servants of the old gods.',
  backgroundColor: 0x16141c,
  tips: [
    'The roads lead from the altar of the gods to every ruin — and to the place where the Cyclops waits.',
    'Elites always carry divine treasure. Hunt them before they hunt you.',
    'Weapons of one element empower each other: lightning chains, shadow drains, fire lingers.',
    'Columns and walls stop enemy arrows. Fight from the ruins when the centaurs come.',
    'The Cyclops slams the ground around him and hurls boulders where you stand. Watch the red circles.',
    'Gold earned in a run buys permanent blessings in the Hall of the Gods.',
    'Your divine ability recharges on its own. Save it for the moment the horde closes in.',
    'Some say the temple at the heart of the mountain still answers prayers. Most who went to ask did not return.',
  ],
  // Moonlit night: cold ambient light, pale fog, embers drifting from the burning temples.
  atmosphere: {
    ambient: 0x5a6282,
    fog: 0x8a93ad,
    particles: 0xff9a4a,
    // Ambient life, drawn by the view only (spec: visual-atmosphere / ambient life).
    // What stands on the far horizon in first person (spec: first-person-view / the horizon).
    skyline: { landmark: { kind: 'summit', glow: 0xffd890 }, fires: 4, snow: true },
    ambience: {
      weather: { kind: 'leaves', sprite: 'leaf_olive', rate: 4, color: 0x7a9a4a, wind: 24 },
      lightning: { every: [14, 26], color: 0xdde6ff },
      clouds: 0.35,
      smoke: 0x8a8478,
      wildlife: { kind: 'bird', sprite: 'dove', count: 6 },
    },
  },
  map: {
    widthTiles: 64,
    heightTiles: 64,
    tileSize: 64,
    borderTiles: 3,
    terrain: {
      types: [
        { id: 'grass', color: 0x46573a, texture: { kind: 'grass' } },
        { id: 'meadow', color: 0x58613f, texture: { kind: 'grass', strength: 0.6 } },
        { id: 'earth', color: 0x625142, texture: { kind: 'earth' } },
        { id: 'marble', color: 0xaea697, texture: { kind: 'slabs' } },
        { id: 'cliff', color: 0x26232d },
      ],
      noiseScale: 9,
      bands: [
        { below: 0.32, terrain: 'earth' },
        { below: 0.66, terrain: 'grass' },
        { below: 1.01, terrain: 'meadow' },
      ],
      plaza: 'marble',
      border: 'cliff',
    },
    spawnClearRadius: 260,
    bossArena: { radius: 300, minDistanceFromSpawn: 1300 },
    minObstacleGap: 46,
    maxObstacles: 260,
    obstacles: [
      // The realm's landmark (spec: arena-generation / landmarks).
      { id: 'landmark', radius: 82, visual: { sprite: 'fallen_colossus', color: 0x8a8070 } },
      { id: 'column', radius: 16, visual: { sprite: 'column', color: 0xe8e2d4 } },
      { id: 'broken_column', radius: 18, visual: { sprite: 'broken_column', color: 0xd8d0bf } },
      { id: 'statue', radius: 22, visual: { sprite: 'statue', color: 0xdcd6c8 } },
      {
        id: 'olive_tree',
        radius: 24,
        visual: { sprite: 'olive_tree', color: 0x6b8e3d },
        sway: 0.035,
      },
      { id: 'rock', radius: 18, visual: { sprite: 'rock', color: 0x8a8580 } },
      { id: 'altar', radius: 26, visual: { sprite: 'altar', color: 0xc9c2b2 } },
      { id: 'wall', radius: 20, visual: { sprite: 'ruined_wall', color: 0xb3ac9e } },
      {
        id: 'brazier',
        radius: 14,
        visual: { sprite: 'brazier', color: 0xff8a3d },
        light: { radius: 260, color: 0xff9a4a, intensity: 0.95, flicker: 0.3 },
      },
    ],
    roads: { width: 64, wander: 90 },
    pointsOfInterest: [
      { type: 'landmark', kind: 'landmark', ground: 'marble' },
      {
        type: 'ring',
        kind: 'column',
        count: [3, 5],
        radius: [130, 190],
        pieces: 10,
        missingChance: 0.3,
        plazaTerrain: 'marble',
      },
      {
        type: 'temple',
        column: 'column',
        fallen: 'broken_column',
        altar: 'altar',
        light: 'brazier',
        size: [560, 340],
        spacing: 80,
        fallenChance: 0.25,
        missingChance: 0.12,
      },
      {
        type: 'walls',
        kind: 'wall',
        count: [5, 8],
        length: [220, 420],
        spacing: 66,
        missingChance: 0.2,
      },
      { type: 'cluster', kind: 'olive_tree', count: [5, 8], size: [4, 7], spread: 170 },
      // After the rings: their plazas get braziers too.
      { type: 'plazaLights', kind: 'brazier', count: 4, offset: 18 },
    ],
    scatter: [
      { kind: 'statue', density: 0.9 },
      { kind: 'rock', density: 6 },
      { kind: 'olive_tree', density: 5, terrain: ['grass', 'meadow'] },
      { kind: 'broken_column', density: 3, terrain: ['earth', 'marble'] },
    ],
    // Jars and crates a god breaks by walking into them (spec: arena-generation / breakable props).
    props: {
      kinds: [
        { id: 'amphora', radius: 14, visual: { sprite: 'prop_amphora', color: 0xb0623a } },
        {
          id: 'pale_amphora',
          radius: 14,
          visual: { sprite: 'prop_amphora_pale', color: 0xc8a77a },
        },
      ],
      clusters: 12,
    },
    // Hazards and helpers (spec: arena-generation / map hazards, map helpers).
    features: [
      {
        type: 'teetering',
        kind: 'column',
        chance: 0.15,
        trigger: 120,
        length: 150,
        width: 44,
        damage: 22,
        monsters: 0.6,
        windup: 1.1,
        stump: 'broken_column',
        shaft: 'column_shaft',
      },
      {
        type: 'spring',
        count: 2,
        radius: 44,
        heal: 30,
        pool: 120,
        refill: 45,
        visual: { sprite: 'healing_spring', color: 0x8affe0 },
        light: { radius: 150, color: 0x8affe0, intensity: 0.6, flicker: 0.1 },
      },
    ],
    decorations: [
      {
        id: 'grass_tuft',
        terrain: ['grass', 'meadow'],
        density: 120,
        visual: { sprite: 'grass_tuft', color: 0x5f8a3e },
      },
      {
        id: 'flowers',
        terrain: ['meadow'],
        density: 70,
        visual: { sprite: 'flowers', color: 0xcfc7a0 },
      },
      {
        id: 'pebbles',
        terrain: ['earth'],
        density: 60,
        visual: { sprite: 'pebbles', color: 0x9c8a73 },
      },
      {
        id: 'rubble',
        terrain: ['earth', 'marble'],
        density: 40,
        visual: { sprite: 'rubble', color: 0x8c8578 },
      },
      {
        id: 'marble_shards',
        terrain: ['marble'],
        density: 90,
        visual: { sprite: 'marble_shards', color: 0xeae4d6 },
      },
    ],
  },
  timeline: [
    { from: 0, rate: 1.2, maxAlive: 40, enemies: [{ id: 'satyr', weight: 1 }] },
    {
      from: 40,
      rate: 1.8,
      maxAlive: 70,
      enemies: [
        { id: 'satyr', weight: 3 },
        { id: 'harpy', weight: 2 },
      ],
      groups: [{ id: 'stymphalian_bird', size: [5, 8], every: 20 }],
    },
    {
      from: 90,
      rate: 2.4,
      maxAlive: 100,
      enemies: [
        { id: 'satyr', weight: 2 },
        { id: 'harpy', weight: 2 },
        { id: 'corrupted_hoplite', weight: 1 },
      ],
      groups: [{ id: 'stymphalian_bird', size: [6, 10], every: 15 }],
    },
    {
      from: 150,
      rate: 3,
      maxAlive: 140,
      enemies: [
        { id: 'satyr', weight: 2 },
        { id: 'harpy', weight: 2 },
        { id: 'corrupted_hoplite', weight: 2 },
        { id: 'centaur_archer', weight: 1.5 },
      ],
      groups: [{ id: 'stymphalian_bird', size: [6, 10], every: 14 }],
    },
    {
      from: 210,
      rate: 3.6,
      maxAlive: 170,
      enemies: [
        { id: 'satyr', weight: 1 },
        { id: 'harpy', weight: 2 },
        { id: 'corrupted_hoplite', weight: 2 },
        { id: 'centaur_archer', weight: 2 },
        { id: 'minotaur', weight: 1 },
      ],
    },
    {
      from: 270,
      rate: 4.2,
      maxAlive: 210,
      enemies: [
        { id: 'harpy', weight: 2 },
        { id: 'corrupted_hoplite', weight: 2 },
        { id: 'centaur_archer', weight: 2 },
        { id: 'minotaur', weight: 1.5 },
        { id: 'fallen_oracle', weight: 0.8 },
      ],
      groups: [{ id: 'stymphalian_bird', size: [8, 12], every: 12 }],
    },
    {
      from: 330,
      rate: 5,
      maxAlive: 250,
      enemies: [
        { id: 'harpy', weight: 2 },
        { id: 'corrupted_hoplite', weight: 2 },
        { id: 'centaur_archer', weight: 2 },
        { id: 'minotaur', weight: 2 },
        { id: 'fallen_oracle', weight: 1 },
        { id: 'marble_sentinel', weight: 0.6 },
      ],
    },
    {
      from: 390,
      rate: 5.6,
      maxAlive: 290,
      enemies: [
        { id: 'harpy', weight: 2 },
        { id: 'corrupted_hoplite', weight: 2 },
        { id: 'centaur_archer', weight: 2 },
        { id: 'minotaur', weight: 2 },
        { id: 'fallen_oracle', weight: 1 },
        { id: 'marble_sentinel', weight: 1.2 },
      ],
    },
  ],
  events: [
    { at: 60, type: 'horde', enemy: 'satyr', count: 24 },
    { at: 120, type: 'elite', enemy: 'corrupted_hoplite' },
    { at: 180, type: 'horde', enemy: 'harpy', count: 30 },
    { at: 240, type: 'elite', enemy: 'minotaur' },
    { at: 300, type: 'horde', enemy: 'corrupted_hoplite', count: 18 },
    { at: 330, type: 'elite', enemy: 'centaur_archer' },
    { at: 375, type: 'elite', enemy: 'marble_sentinel' },
  ],
  scaling: { healthPerMinute: 0.12, damagePerMinute: 0.05, max: 2.2 },
  elite: { health: 12, damage: 1.6, size: 1.5, gold: 15, xp: 10 },
  boss: { id: 'cyclops', at: 420, spawnRateMultiplier: 0.45 },
  rewards: { bossGold: 250 },
};

/**
 * The Underworld: the fields of Asphodel under a sunless sky, black marble and obsidian ruins of the hall of Hades,
 * dead groves and graves. Shades, Furies, Lampads and Orthrus; Cerberus keeps the way onward (spec: realm-underworld).
 */
export const THE_UNDERWORLD: RealmDefinition = {
  id: 'the_underworld',
  name: 'The Underworld',
  description:
    'The fields of Asphodel beneath a sunless sky, where the dead wander and the hounds of Hades keep the gates.',
  backgroundColor: 0x0d0c12,
  tips: [
    'Shades are many but frail. Keep moving and let your weapons thin the crowd.',
    'The Furies never tire of the hunt. Fast weapons and a ring of lightning keep them off you.',
    'Lampads hurl violet soul-fire from afar. Break their line of sight behind obsidian columns.',
    'Orthrus lowers its two heads before it charges. Step aside and strike its flank.',
    'Cerberus bites all around it, breathes hellfire where you stand and pounces along a line. Watch the red ground.',
    'When Cerberus is wounded it howls, and the Orthrus pack answers.',
    'The soul-fires of Hecate light the plazas. The dark between them belongs to the dead.',
    'Some heroes came down here alive. Few walked back up.',
  ],
  // A sunless sky: cold violet light, grey-blue mist, soul-wisps drifting instead of embers.
  atmosphere: {
    ambient: 0x5e6090,
    fog: 0x5c6290,
    particles: 0x8fdcff,
    moon: false,
    // Ambient life, drawn by the view only (spec: visual-atmosphere / ambient life).
    // What stands on the far horizon in first person (spec: first-person-view / the horizon).
    skyline: { landmark: { kind: 'river' }, fires: 3, wisps: 8, cavern: true },
    ambience: {
      weather: { kind: 'ash', rate: 10, color: 0x9a9aa8, wind: 8 },
      smoke: 0x5a5a6a,
      wildlife: { kind: 'bat', sprite: 'bat', count: 6 },
    },
  },
  map: {
    widthTiles: 64,
    heightTiles: 64,
    tileSize: 64,
    borderTiles: 3,
    terrain: {
      types: [
        { id: 'ash', color: 0x46413e, texture: { kind: 'ash' } },
        { id: 'asphodel', color: 0x575d4b, texture: { kind: 'grass', strength: 0.7 } },
        { id: 'basalt', color: 0x2c2a31, texture: { kind: 'cracks' } },
        // The frozen Cocytus: gods slide on it, monsters keep their footing (spec: arena-generation / footing).
        {
          id: 'cocytus_ice',
          color: 0x5c6e80,
          texture: { kind: 'cracks', strength: 0.6 },
          footing: { grip: 0.06 },
        },
        { id: 'black_marble', color: 0x4f4c5a, texture: { kind: 'slabs', size: 52 } },
        { id: 'chasm', color: 0x0f0d14 },
      ],
      noiseScale: 9,
      bands: [
        { below: 0.28, terrain: 'cocytus_ice' },
        { below: 0.38, terrain: 'basalt' },
        { below: 0.68, terrain: 'ash' },
        { below: 1.01, terrain: 'asphodel' },
      ],
      plaza: 'black_marble',
      border: 'chasm',
    },
    spawnClearRadius: 260,
    bossArena: { radius: 300, minDistanceFromSpawn: 1300 },
    minObstacleGap: 46,
    maxObstacles: 260,
    obstacles: [
      // The realm's landmark (spec: arena-generation / landmarks).
      {
        id: 'landmark',
        radius: 72,
        visual: { sprite: 'gates_of_hades', color: 0x8a8070 },
        light: { radius: 240, color: 0x7fe0c8, intensity: 0.8, flicker: 0.15 },
      },
      { id: 'column', radius: 16, visual: { sprite: 'obsidian_column', color: 0x3e3a48 } },
      {
        id: 'broken_column',
        radius: 18,
        visual: { sprite: 'broken_obsidian_column', color: 0x36323f },
      },
      { id: 'stele', radius: 16, visual: { sprite: 'grave_stele', color: 0x5a5664 } },
      { id: 'dead_tree', radius: 22, visual: { sprite: 'dead_tree', color: 0x2c2830 } },
      { id: 'rock', radius: 18, visual: { sprite: 'rock', color: 0x6a6660 } },
      { id: 'altar', radius: 26, visual: { sprite: 'black_altar', color: 0x423e4b } },
      { id: 'wall', radius: 20, visual: { sprite: 'underworld_wall', color: 0x403c48 } },
      {
        id: 'brazier',
        radius: 14,
        visual: { sprite: 'soul_brazier', color: 0x5fc8ff },
        light: { radius: 270, color: 0x7fd2ff, intensity: 0.95, flicker: 0.35 },
      },
    ],
    roads: { width: 60, wander: 110 },
    pointsOfInterest: [
      { type: 'landmark', kind: 'landmark', ground: 'black_marble' },
      {
        type: 'ring',
        kind: 'column',
        count: [3, 5],
        radius: [130, 190],
        pieces: 10,
        missingChance: 0.35,
        plazaTerrain: 'black_marble',
      },
      {
        type: 'temple',
        column: 'column',
        fallen: 'broken_column',
        altar: 'altar',
        light: 'brazier',
        size: [560, 340],
        spacing: 80,
        fallenChance: 0.3,
        missingChance: 0.15,
      },
      {
        type: 'walls',
        kind: 'wall',
        count: [5, 8],
        length: [220, 420],
        spacing: 66,
        missingChance: 0.25,
      },
      { type: 'cluster', kind: 'dead_tree', count: [5, 8], size: [3, 6], spread: 170 },
      { type: 'cluster', kind: 'stele', count: [4, 6], size: [4, 8], spread: 120 },
      { type: 'plazaLights', kind: 'brazier', count: 4, offset: 18 },
    ],
    scatter: [
      { kind: 'stele', density: 1.5 },
      { kind: 'rock', density: 6 },
      { kind: 'dead_tree', density: 4, terrain: ['ash', 'basalt'] },
      { kind: 'broken_column', density: 3, terrain: ['basalt', 'black_marble'] },
    ],
    // Jars and crates a god breaks by walking into them (spec: arena-generation / breakable props).
    props: {
      kinds: [
        { id: 'funerary_urn', radius: 15, visual: { sprite: 'prop_urn_black', color: 0x5ad6c8 } },
      ],
      clusters: 12,
    },
    // Hazards and helpers (spec: arena-generation / map hazards, map helpers).
    features: [
      {
        type: 'vent',
        count: 6,
        radius: 64,
        damage: 20,
        monsters: 0.5,
        windup: 1.2,
        every: [5, 9],
        terrain: ['ash', 'basalt'],
        visual: { sprite: 'lava_vent', color: 0xff7a2a },
        light: { radius: 140, color: 0xff7a2a, intensity: 0.7, flicker: 0.4 },
      },
      {
        type: 'brazier',
        count: 4,
        radius: 130,
        burn: 0.08,
        every: 1,
        visual: { sprite: 'brazier_cold', color: 0x4a3e34 },
        lit: { sprite: 'soul_brazier', color: 0x5fc8ff },
        light: { radius: 270, color: 0x7fd2ff, intensity: 0.95, flicker: 0.35 },
      },
    ],
    decorations: [
      {
        id: 'asphodel',
        terrain: ['asphodel'],
        density: 110,
        visual: { sprite: 'asphodel', color: 0xe8e4d8 },
      },
      {
        id: 'bones',
        terrain: ['ash', 'basalt'],
        density: 35,
        visual: { sprite: 'bones', color: 0xd4cdbc },
      },
      {
        id: 'ash_pebbles',
        terrain: ['ash', 'basalt'],
        density: 70,
        visual: { sprite: 'ash_pebbles', color: 0x4c4850 },
      },
      {
        id: 'rubble',
        terrain: ['basalt', 'black_marble'],
        density: 40,
        visual: { sprite: 'rubble', color: 0x8c8578 },
      },
    ],
  },
  timeline: [
    { from: 0, rate: 1.4, maxAlive: 45, enemies: [{ id: 'shade', weight: 1 }] },
    {
      from: 40,
      rate: 2,
      maxAlive: 75,
      enemies: [
        { id: 'shade', weight: 3 },
        { id: 'fury', weight: 1.5 },
      ],
    },
    {
      from: 90,
      rate: 2.6,
      maxAlive: 105,
      enemies: [
        { id: 'shade', weight: 2 },
        { id: 'fury', weight: 2 },
        { id: 'corrupted_hoplite', weight: 1 },
      ],
    },
    {
      from: 150,
      rate: 3.1,
      maxAlive: 140,
      enemies: [
        { id: 'shade', weight: 2 },
        { id: 'fury', weight: 2 },
        { id: 'corrupted_hoplite', weight: 1.5 },
        { id: 'lampad', weight: 1.5 },
      ],
    },
    {
      from: 210,
      rate: 3.7,
      maxAlive: 175,
      enemies: [
        { id: 'shade', weight: 1.5 },
        { id: 'fury', weight: 2 },
        { id: 'corrupted_hoplite', weight: 2 },
        { id: 'lampad', weight: 2 },
        { id: 'orthrus', weight: 1 },
      ],
    },
    {
      from: 270,
      rate: 4.3,
      maxAlive: 215,
      enemies: [
        { id: 'shade', weight: 2 },
        { id: 'fury', weight: 2 },
        { id: 'corrupted_hoplite', weight: 2 },
        { id: 'lampad', weight: 2 },
        { id: 'orthrus', weight: 1.5 },
      ],
      groups: [{ id: 'shade', size: [8, 12], every: 14 }],
    },
    {
      from: 330,
      rate: 5,
      maxAlive: 255,
      enemies: [
        { id: 'fury', weight: 2 },
        { id: 'corrupted_hoplite', weight: 2 },
        { id: 'lampad', weight: 2 },
        { id: 'orthrus', weight: 2 },
        { id: 'shade', weight: 1 },
      ],
      groups: [{ id: 'shade', size: [10, 14], every: 12 }],
    },
    {
      from: 390,
      rate: 5.6,
      maxAlive: 290,
      enemies: [
        { id: 'fury', weight: 2 },
        { id: 'corrupted_hoplite', weight: 2 },
        { id: 'lampad', weight: 2 },
        { id: 'orthrus', weight: 2 },
        { id: 'shade', weight: 1 },
      ],
    },
  ],
  events: [
    { at: 60, type: 'horde', enemy: 'shade', count: 30 },
    { at: 120, type: 'elite', enemy: 'fury' },
    { at: 180, type: 'horde', enemy: 'fury', count: 26 },
    { at: 240, type: 'elite', enemy: 'orthrus' },
    { at: 300, type: 'horde', enemy: 'corrupted_hoplite', count: 20 },
    { at: 330, type: 'elite', enemy: 'lampad' },
    { at: 375, type: 'elite', enemy: 'orthrus' },
  ],
  scaling: { healthPerMinute: 0.12, damagePerMinute: 0.05, max: 2.2 },
  elite: { health: 12, damage: 1.6, size: 1.5, gold: 15, xp: 10 },
  boss: { id: 'cerberus', at: 420, spawnRateMultiplier: 0.45 },
  rewards: { bossGold: 300 },
};

/**
 * The Lernaean Marsh: the poisoned swamp of Lerna, sunken shrines of mossy marble among cypresses and reeds, lit by
 * will-o'-wisps. Swamp serpents, giant crabs, Lamiae and Naiads; the Hydra waits in its lair (spec: realm-lerna).
 */
export const LERNAEAN_MARSH: RealmDefinition = {
  id: 'lernaean_marsh',
  name: 'Lernaean Marsh',
  description:
    'The poisoned swamp of Lerna, its sunken shrines drowned in reeds, where the many-headed Hydra breeds.',
  backgroundColor: 0x0d140f,
  tips: [
    'Swamp serpents are the Hydra’s brood: weak alone, deadly as a tide. Weapons that pierce cut through them.',
    'Giant crabs, the brood of Karkinos, shrug off blows. Let them come slowly and strike them from afar.',
    'A Lamia coils before she lunges. When she stops, step aside.',
    'Naiads hurl venom from the reeds. Their green spit is slower than an arrow: keep moving.',
    'The Hydra spits venom where you stand and its many heads bite all around it. Watch the red ground.',
    'Wound the Hydra deep enough and its brood pours out twice as fast.',
    'The will-o’-wisps were lit for the old shrines. They still burn for no one.',
    'Heracles burned the Hydra’s necks to stop them growing back. You will have to make do with what you carry.',
  ],
  // Mist on still water: a cold green-grey light, low fog, drifting marsh-lights.
  atmosphere: {
    ambient: 0x5c6a5c,
    fog: 0x6e8070,
    particles: 0xb8ff8a,
    moon: false,
    // Ambient life, drawn by the view only (spec: visual-atmosphere / ambient life).
    // What stands on the far horizon in first person (spec: first-person-view / the horizon).
    skyline: { landmark: { kind: 'river' }, fires: 2, wisps: 10 },
    ambience: {
      weather: { kind: 'fireflies', rate: 6, color: 0xd8ff8a, wind: 4 },
      glints: { terrain: ['deep_water', 'bog'], color: 0xb8ffd0 },
      smoke: 0x6a7a6a,
      wildlife: { kind: 'hopper', sprite: 'frog', count: 6 },
    },
  },
  map: {
    widthTiles: 64,
    heightTiles: 64,
    tileSize: 64,
    borderTiles: 3,
    terrain: {
      types: [
        { id: 'bog', color: 0x2c3a2e, texture: { kind: 'mud' }, footing: { speed: 0.8 } },
        { id: 'mud', color: 0x4a4232, texture: { kind: 'mud', strength: 0.8 } },
        { id: 'reedbed', color: 0x4c5a36, texture: { kind: 'grass' } },
        {
          id: 'mossy_marble',
          color: 0x7d8470,
          texture: { kind: 'slabs', size: 40, strength: 0.8 },
        },
        { id: 'deep_water', color: 0x10201a },
      ],
      noiseScale: 8,
      bands: [
        { below: 0.36, terrain: 'bog' },
        { below: 0.66, terrain: 'mud' },
        { below: 1.01, terrain: 'reedbed' },
      ],
      plaza: 'mossy_marble',
      border: 'deep_water',
    },
    spawnClearRadius: 260,
    bossArena: { radius: 300, minDistanceFromSpawn: 1300 },
    minObstacleGap: 46,
    maxObstacles: 260,
    obstacles: [
      // The realm's landmark (spec: arena-generation / landmarks).
      {
        id: 'landmark',
        radius: 86,
        visual: { sprite: 'sunken_temple', color: 0x8a8070 },
        light: { radius: 200, color: 0x9be8c0, intensity: 0.7, flicker: 0.25 },
      },
      { id: 'column', radius: 16, visual: { sprite: 'mossy_column', color: 0x8c9478 } },
      {
        id: 'broken_column',
        radius: 18,
        visual: { sprite: 'broken_mossy_column', color: 0x7e8670 },
      },
      { id: 'cypress', radius: 20, visual: { sprite: 'cypress', color: 0x24402c }, sway: 0.03 },
      { id: 'rock', radius: 18, visual: { sprite: 'rock', color: 0x6a6660 } },
      { id: 'altar', radius: 26, visual: { sprite: 'marsh_altar', color: 0x8c9478 } },
      { id: 'wall', radius: 20, visual: { sprite: 'marsh_wall', color: 0x868e76 } },
      {
        id: 'brazier',
        radius: 14,
        visual: { sprite: 'marsh_light', color: 0x9aff6a },
        light: { radius: 250, color: 0xb8ff8a, intensity: 0.9, flicker: 0.45 },
      },
    ],
    roads: { width: 56, wander: 120 },
    pointsOfInterest: [
      { type: 'landmark', kind: 'landmark' },
      {
        type: 'ring',
        kind: 'column',
        count: [3, 5],
        radius: [130, 190],
        pieces: 10,
        missingChance: 0.4,
        plazaTerrain: 'mossy_marble',
      },
      {
        type: 'temple',
        column: 'column',
        fallen: 'broken_column',
        altar: 'altar',
        light: 'brazier',
        size: [520, 320],
        spacing: 80,
        fallenChance: 0.35,
        missingChance: 0.2,
      },
      {
        type: 'walls',
        kind: 'wall',
        count: [4, 7],
        length: [200, 380],
        spacing: 66,
        missingChance: 0.3,
      },
      { type: 'cluster', kind: 'cypress', count: [7, 10], size: [4, 8], spread: 180 },
      { type: 'plazaLights', kind: 'brazier', count: 4, offset: 18 },
    ],
    scatter: [
      { kind: 'rock', density: 5 },
      { kind: 'cypress', density: 6, terrain: ['mud', 'reedbed'] },
      { kind: 'broken_column', density: 3, terrain: ['bog', 'mossy_marble'] },
    ],
    // Jars and crates a god breaks by walking into them (spec: arena-generation / breakable props).
    props: {
      kinds: [
        { id: 'reed_basket', radius: 15, visual: { sprite: 'prop_basket', color: 0x8a7a48 } },
      ],
      clusters: 12,
    },
    // Hazards and helpers (spec: arena-generation / map hazards, map helpers).
    features: [
      {
        type: 'spring',
        count: 3,
        radius: 44,
        heal: 30,
        pool: 120,
        refill: 45,
        visual: { sprite: 'marsh_spring', color: 0xb0ff8a },
        light: { radius: 150, color: 0xb8ff8a, intensity: 0.6, flicker: 0.1 },
      },
    ],
    decorations: [
      {
        id: 'reeds',
        terrain: ['reedbed', 'bog'],
        density: 120,
        visual: { sprite: 'reeds', color: 0x78824a },
        sway: 0.12,
      },
      {
        id: 'lily_pads',
        terrain: ['bog'],
        density: 60,
        visual: { sprite: 'lily_pads', color: 0x3e6a34 },
      },
      {
        id: 'mud_pebbles',
        terrain: ['mud'],
        density: 60,
        visual: { sprite: 'mud_pebbles', color: 0x5a5038 },
      },
      {
        id: 'rubble',
        terrain: ['mud', 'mossy_marble'],
        density: 35,
        visual: { sprite: 'rubble', color: 0x8c8578 },
      },
    ],
  },
  timeline: [
    { from: 0, rate: 1.6, maxAlive: 50, enemies: [{ id: 'swamp_serpent', weight: 1 }] },
    {
      from: 40,
      rate: 2.1,
      maxAlive: 80,
      enemies: [
        { id: 'swamp_serpent', weight: 3 },
        { id: 'lamia', weight: 1 },
      ],
    },
    {
      from: 90,
      rate: 2.6,
      maxAlive: 110,
      enemies: [
        { id: 'swamp_serpent', weight: 3 },
        { id: 'lamia', weight: 1.5 },
        { id: 'giant_crab', weight: 0.7 },
      ],
      groups: [{ id: 'swamp_serpent', size: [6, 10], every: 18 }],
    },
    {
      from: 150,
      rate: 3.1,
      maxAlive: 145,
      enemies: [
        { id: 'swamp_serpent', weight: 2 },
        { id: 'lamia', weight: 2 },
        { id: 'giant_crab', weight: 1 },
        { id: 'naiad', weight: 1.5 },
      ],
      groups: [{ id: 'swamp_serpent', size: [8, 12], every: 16 }],
    },
    {
      from: 210,
      rate: 3.7,
      maxAlive: 180,
      enemies: [
        { id: 'swamp_serpent', weight: 2 },
        { id: 'lamia', weight: 2 },
        { id: 'giant_crab', weight: 1.5 },
        { id: 'naiad', weight: 2 },
      ],
    },
    {
      from: 270,
      rate: 4.3,
      maxAlive: 220,
      enemies: [
        { id: 'swamp_serpent', weight: 2 },
        { id: 'lamia', weight: 2 },
        { id: 'giant_crab', weight: 2 },
        { id: 'naiad', weight: 2 },
      ],
      groups: [{ id: 'swamp_serpent', size: [10, 14], every: 13 }],
    },
    {
      from: 330,
      rate: 5,
      maxAlive: 255,
      enemies: [
        { id: 'swamp_serpent', weight: 1.5 },
        { id: 'lamia', weight: 2 },
        { id: 'giant_crab', weight: 2 },
        { id: 'naiad', weight: 2 },
      ],
      groups: [{ id: 'swamp_serpent', size: [12, 16], every: 12 }],
    },
    {
      from: 390,
      rate: 5.6,
      maxAlive: 290,
      enemies: [
        { id: 'swamp_serpent', weight: 1.5 },
        { id: 'lamia', weight: 2 },
        { id: 'giant_crab', weight: 2.5 },
        { id: 'naiad', weight: 2 },
      ],
    },
  ],
  events: [
    { at: 60, type: 'horde', enemy: 'swamp_serpent', count: 36 },
    { at: 120, type: 'elite', enemy: 'lamia' },
    { at: 180, type: 'horde', enemy: 'lamia', count: 20 },
    { at: 240, type: 'elite', enemy: 'giant_crab' },
    { at: 300, type: 'horde', enemy: 'swamp_serpent', count: 48 },
    { at: 330, type: 'elite', enemy: 'naiad' },
    { at: 375, type: 'elite', enemy: 'giant_crab' },
  ],
  scaling: { healthPerMinute: 0.12, damagePerMinute: 0.05, max: 2.2 },
  elite: { health: 12, damage: 1.6, size: 1.5, gold: 15, xp: 10 },
  boss: { id: 'hydra', at: 420, spawnRateMultiplier: 0.45 },
  rewards: { bossGold: 320 },
};

/**
 * The Aegean Shore: moonlit sand and sea-worn marble between the cliffs, wrecks of Odysseus's fleet on the beach,
 * beacons burning for ships that never come. Drowned sailors, Sirens, Tritons and crabs; Scylla guards the strait
 * (spec: realm-aegean).
 */
export const AEGEAN_SHORE: RealmDefinition = {
  id: 'aegean_shore',
  name: 'Aegean Shore',
  description:
    'Moonlit sands and sea-worn temples above the strait, where wrecked ships rot and Scylla waits beneath the cliffs.',
  backgroundColor: 0x0d121a,
  tips: [
    'The drowned sailors of Odysseus walk again. Slow, but they never stop coming.',
    'A Siren’s song strikes from afar. The rose rings are slower than arrows: step out of their path.',
    'A Triton lowers his trident before he charges. When he stops, move.',
    'Scylla’s six hounds bite all around her, Charybdis opens whirlpools under you, and her tentacles lash along a line.',
    'Wound Scylla and the drowned rise to answer her.',
    'The beacons on the shore were lit for ships. Now they light the way for the dead.',
    'Odysseus lost six men to Scylla. Count yourself lucky if she only takes your gold.',
    'The crabs of the shore are as stubborn as their marsh cousins. Strike them from afar.',
  ],
  // Moonlight on the sea: a cool silver-blue light, sea mist, spray drifting on the wind.
  atmosphere: {
    ambient: 0x6a7290,
    fog: 0x8a98b4,
    particles: 0xd8ecff,
    // Ambient life, drawn by the view only (spec: visual-atmosphere / ambient life).
    // What stands on the far horizon in first person (spec: first-person-view / the horizon).
    skyline: { landmark: { kind: 'sea' }, fires: 3 },
    ambience: {
      weather: { kind: 'spray', rate: 8, color: 0xe8f4ff, wind: 40 },
      clouds: 0.3,
      glints: { terrain: ['shallows', 'sea'], color: 0xe8f8ff },
      smoke: 0x8a8478,
      wildlife: { kind: 'bird', sprite: 'gull', count: 6 },
    },
  },
  map: {
    widthTiles: 64,
    heightTiles: 64,
    tileSize: 64,
    borderTiles: 3,
    terrain: {
      types: [
        { id: 'wet_sand', color: 0x6a6048, texture: { kind: 'ripples', size: 26 } },
        { id: 'dune', color: 0x847858, texture: { kind: 'ripples', size: 38 } },
        { id: 'sea_rock', color: 0x4a4c56, texture: { kind: 'cracks' } },
        // Tidal water between the rocks and the sand: everyone wades (spec: arena-generation / footing).
        {
          id: 'shallows',
          color: 0x2e5a62,
          texture: { kind: 'ripples', size: 22 },
          footing: { speed: 0.8 },
        },
        { id: 'marble', color: 0xb0aea6, texture: { kind: 'slabs' } },
        { id: 'sea', color: 0x0e1e2e },
      ],
      noiseScale: 9,
      bands: [
        { below: 0.26, terrain: 'sea_rock' },
        { below: 0.36, terrain: 'shallows' },
        { below: 0.66, terrain: 'wet_sand' },
        { below: 1.01, terrain: 'dune' },
      ],
      plaza: 'marble',
      border: 'sea',
    },
    spawnClearRadius: 260,
    bossArena: { radius: 300, minDistanceFromSpawn: 1300 },
    minObstacleGap: 46,
    maxObstacles: 260,
    obstacles: [
      // The realm's landmark (spec: arena-generation / landmarks).
      { id: 'landmark', radius: 92, visual: { sprite: 'beached_trireme', color: 0x8a8070 } },
      { id: 'column', radius: 16, visual: { sprite: 'column', color: 0xe8e2d4 } },
      { id: 'broken_column', radius: 18, visual: { sprite: 'broken_column', color: 0xd8d0bf } },
      { id: 'statue', radius: 22, visual: { sprite: 'statue', color: 0xdcd6c8 } },
      { id: 'rock', radius: 18, visual: { sprite: 'rock', color: 0x8a8580 } },
      { id: 'wreck', radius: 30, visual: { sprite: 'shipwreck', color: 0x6e6252 } },
      { id: 'amphorae', radius: 14, visual: { sprite: 'amphorae', color: 0xa25a34 } },
      { id: 'altar', radius: 26, visual: { sprite: 'altar', color: 0xc9c2b2 } },
      { id: 'wall', radius: 20, visual: { sprite: 'ruined_wall', color: 0xb3ac9e } },
      {
        id: 'brazier',
        radius: 14,
        visual: { sprite: 'brazier', color: 0xff8a3d },
        light: { radius: 270, color: 0xffa860, intensity: 0.95, flicker: 0.3 },
      },
    ],
    roads: { width: 60, wander: 100 },
    pointsOfInterest: [
      { type: 'landmark', kind: 'landmark', ground: 'wet_sand' },
      // Walls with breaches to hold (spec: arena-generation / map helpers).
      {
        type: 'walls',
        kind: 'wall',
        count: [4, 6],
        length: [220, 380],
        spacing: 66,
        missingChance: 0.18,
      },
      {
        type: 'ring',
        kind: 'column',
        count: [3, 5],
        radius: [130, 190],
        pieces: 10,
        missingChance: 0.35,
        plazaTerrain: 'marble',
      },
      {
        type: 'temple',
        column: 'column',
        fallen: 'broken_column',
        altar: 'altar',
        light: 'brazier',
        size: [520, 320],
        spacing: 80,
        fallenChance: 0.3,
        missingChance: 0.15,
      },
      {
        type: 'walls',
        kind: 'wall',
        count: [4, 6],
        length: [200, 360],
        spacing: 66,
        missingChance: 0.25,
      },
      { type: 'cluster', kind: 'amphorae', count: [5, 8], size: [3, 6], spread: 90 },
      { type: 'plazaLights', kind: 'brazier', count: 4, offset: 18 },
    ],
    scatter: [
      { kind: 'wreck', density: 1.6, terrain: ['wet_sand', 'dune'] },
      { kind: 'rock', density: 7 },
      { kind: 'statue', density: 0.6 },
      { kind: 'broken_column', density: 2.5, terrain: ['sea_rock', 'marble'] },
    ],
    // Jars and crates a god breaks by walking into them (spec: arena-generation / breakable props).
    props: {
      kinds: [
        { id: 'amphora', radius: 14, visual: { sprite: 'prop_amphora_pale', color: 0xc8a77a } },
        { id: 'fish_crate', radius: 15, visual: { sprite: 'prop_crate', color: 0x8a6238 } },
      ],
      clusters: 12,
    },
    // Hazards and helpers (spec: arena-generation / map hazards, map helpers).
    features: [
      {
        type: 'spring',
        count: 2,
        radius: 44,
        heal: 30,
        pool: 120,
        refill: 45,
        visual: { sprite: 'healing_spring', color: 0x8affe0 },
        light: { radius: 150, color: 0x8affe0, intensity: 0.6, flicker: 0.1 },
      },
    ],
    decorations: [
      {
        id: 'shells',
        terrain: ['wet_sand', 'dune'],
        density: 70,
        visual: { sprite: 'shells', color: 0xe8dcc8 },
      },
      {
        id: 'seaweed',
        terrain: ['wet_sand', 'sea_rock'],
        density: 60,
        visual: { sprite: 'seaweed', color: 0x2c4a26 },
      },
      {
        id: 'sand_pebbles',
        terrain: ['dune', 'wet_sand'],
        density: 60,
        visual: { sprite: 'sand_pebbles', color: 0x8a7e64 },
      },
      {
        id: 'marble_shards',
        terrain: ['marble'],
        density: 80,
        visual: { sprite: 'marble_shards', color: 0xeae4d6 },
      },
    ],
  },
  timeline: [
    { from: 0, rate: 1.3, maxAlive: 45, enemies: [{ id: 'drowned_sailor', weight: 1 }] },
    {
      from: 40,
      rate: 1.9,
      maxAlive: 75,
      enemies: [
        { id: 'drowned_sailor', weight: 3 },
        { id: 'siren', weight: 1 },
      ],
    },
    {
      from: 90,
      rate: 2.5,
      maxAlive: 105,
      enemies: [
        { id: 'drowned_sailor', weight: 3 },
        { id: 'siren', weight: 1.5 },
        { id: 'giant_crab', weight: 0.6 },
      ],
    },
    {
      from: 150,
      rate: 3,
      maxAlive: 140,
      enemies: [
        { id: 'drowned_sailor', weight: 2.5 },
        { id: 'siren', weight: 2 },
        { id: 'giant_crab', weight: 1 },
        { id: 'triton', weight: 1.2 },
      ],
    },
    {
      from: 210,
      rate: 3.6,
      maxAlive: 175,
      enemies: [
        { id: 'drowned_sailor', weight: 2 },
        { id: 'siren', weight: 2 },
        { id: 'giant_crab', weight: 1.5 },
        { id: 'triton', weight: 1.8 },
      ],
      groups: [{ id: 'drowned_sailor', size: [8, 12], every: 16 }],
    },
    {
      from: 270,
      rate: 4.2,
      maxAlive: 215,
      enemies: [
        { id: 'drowned_sailor', weight: 2 },
        { id: 'siren', weight: 2 },
        { id: 'giant_crab', weight: 2 },
        { id: 'triton', weight: 2 },
      ],
      groups: [{ id: 'drowned_sailor', size: [10, 14], every: 14 }],
    },
    {
      from: 330,
      rate: 4.9,
      maxAlive: 255,
      enemies: [
        { id: 'drowned_sailor', weight: 1.5 },
        { id: 'siren', weight: 2 },
        { id: 'giant_crab', weight: 2 },
        { id: 'triton', weight: 2.5 },
      ],
    },
    {
      from: 390,
      rate: 5.5,
      maxAlive: 290,
      enemies: [
        { id: 'drowned_sailor', weight: 1.5 },
        { id: 'siren', weight: 2 },
        { id: 'giant_crab', weight: 2 },
        { id: 'triton', weight: 2.5 },
      ],
    },
  ],
  events: [
    { at: 60, type: 'horde', enemy: 'drowned_sailor', count: 30 },
    { at: 120, type: 'elite', enemy: 'siren' },
    { at: 180, type: 'horde', enemy: 'siren', count: 18 },
    { at: 240, type: 'elite', enemy: 'triton' },
    { at: 300, type: 'horde', enemy: 'drowned_sailor', count: 40 },
    { at: 330, type: 'elite', enemy: 'giant_crab' },
    { at: 375, type: 'elite', enemy: 'triton' },
  ],
  scaling: { healthPerMinute: 0.12, damagePerMinute: 0.05, max: 2.2 },
  elite: { health: 12, damage: 1.6, size: 1.5, gold: 15, xp: 10 },
  boss: { id: 'scylla', at: 420, spawnRateMultiplier: 0.45 },
  rewards: { bossGold: 340 },
};

export const LABYRINTH_OF_CRETE: RealmDefinition = {
  id: 'labyrinth_of_crete',
  name: 'Labyrinth of Crete',
  description:
    'The maze Daedalus built beneath Knossos: torch-lit corridors, red columns and the bones of the tribute, and at its heart the bull-king Asterion.',
  backgroundColor: 0x120d0a,
  tips: [
    'Follow Ariadne’s red thread: it runs from where you enter to the heart of the Labyrinth.',
    'The Labyrinth’s walls stop you and the horde alike. Breaches and broken walls are the ways through.',
    'The Kouretes once clashed spear on shield to hide the infant Zeus. Now they come in packs.',
    'A Bronze Guardian is slow but hard as its maker’s anvil. Keep moving and wear it down.',
    'A snake priestess hurls her curse from afar. The gold coils are slower than arrows: step aside.',
    'When a Minotaur lowers his horns, step out of his path.',
    'Asterion sweeps his labrys around him, brings the ceiling down on you and rushes along a line.',
    'Wound Asterion and the Labyrinth sends him its minotaurs. Near the end, he goes berserk.',
  ],
  // Underground: warm, low torchlight in dust, embers drifting; no moon.
  atmosphere: {
    ambient: 0x6a5a4c,
    fog: 0x8a7458,
    particles: 0xffb070,
    moon: false,
    // Ambient life, drawn by the view only (spec: visual-atmosphere / ambient life).
    // What stands on the far horizon in first person (spec: first-person-view / the horizon).
    skyline: { landmark: { kind: 'palace', glow: 0xffb070 }, fires: 4, cavern: true },
    ambience: {
      weather: { kind: 'dust', rate: 8, color: 0xffd8a0, wind: 6 },
      smoke: 0x6a5a4a,
      wildlife: { kind: 'crawler', sprite: 'rat', count: 5 },
    },
  },
  map: {
    widthTiles: 64,
    heightTiles: 64,
    tileSize: 64,
    borderTiles: 3,
    terrain: {
      types: [
        { id: 'flagstone', color: 0x5e5446, texture: { kind: 'slabs', size: 54 } },
        { id: 'packed_earth', color: 0x4e4234, texture: { kind: 'earth' } },
        { id: 'dust', color: 0x6a5c48, texture: { kind: 'ash', strength: 0.7 } },
        { id: 'mosaic', color: 0x8a7a62, texture: { kind: 'cobbles', size: 18 } },
        { id: 'bedrock', color: 0x1a1410 },
      ],
      noiseScale: 8,
      bands: [
        { below: 0.36, terrain: 'packed_earth' },
        { below: 0.7, terrain: 'flagstone' },
        { below: 1.01, terrain: 'dust' },
      ],
      plaza: 'mosaic',
      border: 'bedrock',
    },
    spawnClearRadius: 260,
    bossArena: { radius: 300, minDistanceFromSpawn: 1300 },
    // Close enough that the Labyrinth's walls are walls: no god or creature fits between two blocks.
    minObstacleGap: 18,
    maxObstacles: 700,
    obstacles: [
      // The realm's landmark (spec: arena-generation / landmarks).
      { id: 'landmark', radius: 70, visual: { sprite: 'daedalus_workshop', color: 0x8a8070 } },
      { id: 'wall', radius: 24, visual: { sprite: 'labyrinth_wall', color: 0x8a7e6a } },
      { id: 'column', radius: 16, visual: { sprite: 'minoan_column', color: 0x9a3022 } },
      {
        id: 'broken_column',
        radius: 18,
        visual: { sprite: 'broken_minoan_column', color: 0x8a2c20 },
      },
      { id: 'horns', radius: 20, visual: { sprite: 'sacred_horns', color: 0xd8ccb0 } },
      { id: 'altar', radius: 26, visual: { sprite: 'bull_altar', color: 0x8a7e6a } },
      {
        id: 'torch',
        radius: 14,
        visual: { sprite: 'labyrinth_torch', color: 0xff7a2a },
        light: { radius: 280, color: 0xffa050, intensity: 1, flicker: 0.4 },
      },
    ],
    roads: { width: 64, wander: 120, thread: 0xc8281e },
    pointsOfInterest: [
      { type: 'landmark', kind: 'landmark', ground: 'mosaic' },
      {
        type: 'ring',
        kind: 'column',
        count: [3, 4],
        radius: [130, 170],
        pieces: 8,
        missingChance: 0.25,
        plazaTerrain: 'mosaic',
      },
      {
        type: 'temple',
        column: 'column',
        fallen: 'broken_column',
        altar: 'altar',
        light: 'torch',
        size: [480, 300],
        spacing: 80,
        fallenChance: 0.25,
        missingChance: 0.1,
      },
      { type: 'plazaLights', kind: 'torch', count: 4, offset: 18 },
      {
        type: 'maze',
        kind: 'wall',
        spacing: 67,
        cellPieces: 5,
        loops: 0.35,
        missingChance: 0.08,
      },
    ],
    scatter: [
      { kind: 'torch', density: 2.2 },
      { kind: 'horns', density: 0.8, terrain: ['flagstone', 'dust'] },
      { kind: 'broken_column', density: 1, terrain: ['flagstone'] },
    ],
    // Jars and crates a god breaks by walking into them (spec: arena-generation / breakable props).
    props: {
      kinds: [{ id: 'crate', radius: 15, visual: { sprite: 'prop_crate', color: 0x8a6238 } }],
      clusters: 12,
    },
    // Hazards and helpers (spec: arena-generation / map hazards, map helpers).
    features: [
      {
        type: 'crusher',
        count: 5,
        width: 46,
        damage: 24,
        monsters: 0.7,
        windup: 1,
        every: [3.5, 6],
        visual: { sprite: 'crusher_slab', color: 0x8a7a62 },
      },
      {
        type: 'brazier',
        count: 4,
        radius: 130,
        burn: 0.08,
        every: 1,
        visual: { sprite: 'brazier_cold', color: 0x4a3e34 },
        lit: { sprite: 'labyrinth_torch', color: 0xff7a2a },
        light: { radius: 280, color: 0xffa050, intensity: 1, flicker: 0.4 },
      },
    ],
    decorations: [
      {
        id: 'bones',
        terrain: ['packed_earth', 'dust', 'flagstone'],
        density: 40,
        visual: { sprite: 'bones', color: 0xd8d2c2 },
      },
      {
        id: 'straw',
        terrain: ['packed_earth', 'dust'],
        density: 70,
        visual: { sprite: 'straw', color: 0xa8904e },
      },
      {
        id: 'labrys_mosaic',
        terrain: ['mosaic'],
        density: 50,
        visual: { sprite: 'labrys_mosaic', color: 0x9a3022 },
      },
      {
        id: 'dust_pebbles',
        terrain: ['flagstone', 'dust', 'packed_earth'],
        density: 60,
        visual: { sprite: 'dust_pebbles', color: 0x5e5446 },
      },
    ],
  },
  timeline: [
    { from: 0, rate: 1.4, maxAlive: 45, enemies: [{ id: 'curete', weight: 1 }] },
    {
      from: 40,
      rate: 2,
      maxAlive: 75,
      enemies: [
        { id: 'curete', weight: 3 },
        { id: 'snake_priestess', weight: 1 },
      ],
    },
    {
      from: 90,
      rate: 2.6,
      maxAlive: 105,
      enemies: [
        { id: 'curete', weight: 3 },
        { id: 'snake_priestess', weight: 1.5 },
        { id: 'minotaur', weight: 0.6 },
      ],
    },
    {
      from: 150,
      rate: 3.1,
      maxAlive: 140,
      enemies: [
        { id: 'curete', weight: 2.5 },
        { id: 'snake_priestess', weight: 2 },
        { id: 'minotaur', weight: 1 },
        { id: 'bronze_guardian', weight: 0.8 },
      ],
    },
    {
      from: 210,
      rate: 3.7,
      maxAlive: 175,
      enemies: [
        { id: 'curete', weight: 2 },
        { id: 'snake_priestess', weight: 2 },
        { id: 'minotaur', weight: 1.5 },
        { id: 'bronze_guardian', weight: 1.2 },
      ],
      groups: [{ id: 'curete', size: [8, 12], every: 16 }],
    },
    {
      from: 270,
      rate: 4.3,
      maxAlive: 215,
      enemies: [
        { id: 'curete', weight: 2 },
        { id: 'snake_priestess', weight: 2 },
        { id: 'minotaur', weight: 2 },
        { id: 'bronze_guardian', weight: 1.5 },
      ],
      groups: [{ id: 'curete', size: [10, 14], every: 14 }],
    },
    {
      from: 330,
      rate: 5,
      maxAlive: 255,
      enemies: [
        { id: 'curete', weight: 1.5 },
        { id: 'snake_priestess', weight: 2 },
        { id: 'minotaur', weight: 2 },
        { id: 'bronze_guardian', weight: 2 },
      ],
    },
    {
      from: 390,
      rate: 5.6,
      maxAlive: 290,
      enemies: [
        { id: 'curete', weight: 1.5 },
        { id: 'snake_priestess', weight: 2 },
        { id: 'minotaur', weight: 2.5 },
        { id: 'bronze_guardian', weight: 2 },
      ],
    },
  ],
  events: [
    { at: 60, type: 'horde', enemy: 'curete', count: 30 },
    { at: 120, type: 'elite', enemy: 'minotaur' },
    { at: 180, type: 'horde', enemy: 'snake_priestess', count: 18 },
    { at: 240, type: 'elite', enemy: 'bronze_guardian' },
    { at: 300, type: 'horde', enemy: 'curete', count: 40 },
    { at: 330, type: 'elite', enemy: 'snake_priestess' },
    { at: 375, type: 'elite', enemy: 'minotaur' },
  ],
  scaling: { healthPerMinute: 0.12, damagePerMinute: 0.05, max: 2.2 },
  elite: { health: 12, damage: 1.6, size: 1.5, gold: 15, xp: 10 },
  boss: { id: 'asterion', at: 420, spawnRateMultiplier: 0.45 },
  rewards: { bossGold: 380 },
};

/** The chain of realms in order (spec: endless-run / chain of realms). */
/**
 * Mount Othrys: the Titans' fortress mountain, black basalt and bronze ruins under a storm-red sky, embers on the
 * wind. Titan Soldiers, Keres, Gigantes and the Scorpions of Kampe; Kronos waits on his throne (spec: realm-othrys).
 */
export const MOUNT_OTHRYS: RealmDefinition = {
  id: 'mount_othrys',
  name: 'Mount Othrys',
  description:
    'The Titans’ fortress above the clouds: black basalt and bronze ruins under a storm-red sky, where Kronos waits.',
  backgroundColor: 0x140c0c,
  tips: [
    'Kronos devours. When the wide ring opens round him, run or dash: it drags you toward his jaws.',
    'The swaddled stone that Rhea gave Kronos in Zeus’s place still falls on Othrys. Watch the circles.',
    'A Ker keeps its distance and throws blood-fire. Close in, or step aside.',
    'The Gigantes are slow but hard as the mountain. Strike them from afar.',
    'A Scorpion of Kampe stops before it charges. When it stops, move.',
    'Below his last quarter, time itself bends to Kronos: he devours twice as often.',
    'The Titans ruled before Olympus. Their walls still rise when their king calls.',
    'Clear Othrys and the chain begins again on Mount Olympus, harder.',
  ],
  // Black stone under a storm sky: a cold ash-grey light and fog, so the crimson host stands out; embers on the wind.
  atmosphere: {
    ambient: 0x6e6266,
    fog: 0x4e4648,
    particles: 0xff9a5a,
    // Ambient life, drawn by the view only (spec: visual-atmosphere / ambient life).
    // What stands on the far horizon in first person (spec: first-person-view / the horizon).
    skyline: { landmark: { kind: 'volcano', glow: 0xff7a3a }, fires: 2 },
    ambience: {
      weather: { kind: 'ash', rate: 12, color: 0x8a8080, wind: 18 },
      lightning: { every: [18, 32], color: 0xffb0a0 },
      smoke: 0x4a4444,
      wildlife: { kind: 'bird', sprite: 'crow', count: 5 },
    },
  },
  map: {
    widthTiles: 64,
    heightTiles: 64,
    tileSize: 64,
    borderTiles: 3,
    terrain: {
      types: [
        { id: 'basalt', color: 0x2e2a2c, texture: { kind: 'cracks' } },
        { id: 'ember_ground', color: 0x3e3634, texture: { kind: 'cracks', size: 50 } },
        { id: 'ash', color: 0x4a4644, texture: { kind: 'ash' } },
        { id: 'bronze_floor', color: 0x8a6a3e, texture: { kind: 'slabs', size: 60 } },
        { id: 'chasm', color: 0x0c0808 },
      ],
      noiseScale: 9,
      bands: [
        { below: 0.34, terrain: 'ember_ground' },
        { below: 0.7, terrain: 'basalt' },
        { below: 1.01, terrain: 'ash' },
      ],
      plaza: 'bronze_floor',
      border: 'chasm',
    },
    spawnClearRadius: 260,
    bossArena: { radius: 320, minDistanceFromSpawn: 1300 },
    minObstacleGap: 46,
    maxObstacles: 260,
    obstacles: [
      // The realm's landmark (spec: arena-generation / landmarks).
      {
        id: 'landmark',
        radius: 78,
        visual: { sprite: 'throne_of_kronos', color: 0x8a8070 },
        light: { radius: 200, color: 0xff7a40, intensity: 0.6, flicker: 0.2 },
      },
      { id: 'column', radius: 16, visual: { sprite: 'obsidian_column', color: 0x2a2630 } },
      {
        id: 'broken_column',
        radius: 18,
        visual: { sprite: 'broken_obsidian_column', color: 0x2a2630 },
      },
      { id: 'statue', radius: 22, visual: { sprite: 'statue', color: 0x8a6a3e } },
      { id: 'rock', radius: 18, visual: { sprite: 'rock', color: 0x3a3436 } },
      { id: 'rubble', radius: 16, visual: { sprite: 'rubble', color: 0x4a4040 } },
      { id: 'altar', radius: 26, visual: { sprite: 'black_altar', color: 0x2a2224 } },
      { id: 'wall', radius: 20, visual: { sprite: 'underworld_wall', color: 0x2e2a2c } },
      { id: 'dead_tree', radius: 16, visual: { sprite: 'dead_tree', color: 0x2a2020 } },
      {
        id: 'brazier',
        radius: 14,
        visual: { sprite: 'brazier', color: 0xff6a3d },
        light: { radius: 280, color: 0xff7a40, intensity: 1, flicker: 0.35 },
      },
    ],
    roads: { width: 60, wander: 110 },
    pointsOfInterest: [
      { type: 'landmark', kind: 'landmark', ground: 'bronze_floor' },
      // Walls with breaches to hold (spec: arena-generation / map helpers).
      {
        type: 'walls',
        kind: 'wall',
        count: [4, 6],
        length: [240, 420],
        spacing: 66,
        missingChance: 0.18,
      },
      {
        type: 'ring',
        kind: 'column',
        count: [3, 5],
        radius: [130, 190],
        pieces: 10,
        missingChance: 0.35,
        plazaTerrain: 'bronze_floor',
      },
      {
        type: 'temple',
        column: 'column',
        fallen: 'broken_column',
        altar: 'altar',
        light: 'brazier',
        size: [560, 340],
        spacing: 80,
        fallenChance: 0.35,
        missingChance: 0.15,
      },
      {
        type: 'walls',
        kind: 'wall',
        count: [5, 7],
        length: [220, 380],
        spacing: 66,
        missingChance: 0.25,
      },
      { type: 'cluster', kind: 'rubble', count: [5, 8], size: [3, 6], spread: 90 },
      { type: 'plazaLights', kind: 'brazier', count: 4, offset: 18 },
    ],
    scatter: [
      { kind: 'rock', density: 7 },
      { kind: 'statue', density: 0.8 },
      { kind: 'dead_tree', density: 1.5, terrain: ['ash', 'basalt'] },
      { kind: 'broken_column', density: 2.5, terrain: ['basalt', 'bronze_floor'] },
    ],
    // Jars and crates a god breaks by walking into them (spec: arena-generation / breakable props).
    props: {
      kinds: [
        { id: 'bronze_urn', radius: 15, visual: { sprite: 'prop_urn_bronze', color: 0xd0a050 } },
      ],
      clusters: 12,
    },
    // Hazards and helpers (spec: arena-generation / map hazards, map helpers).
    features: [
      {
        type: 'vent',
        count: 8,
        radius: 64,
        damage: 20,
        monsters: 0.5,
        windup: 1.2,
        every: [5, 9],
        terrain: ['ember_ground'],
        visual: { sprite: 'lava_vent', color: 0xff7a2a },
        light: { radius: 140, color: 0xff7a2a, intensity: 0.7, flicker: 0.4 },
      },
    ],
    decorations: [
      {
        id: 'ash_pebbles',
        terrain: ['ash', 'basalt'],
        density: 70,
        visual: { sprite: 'ash_pebbles', color: 0x5a5452 },
      },
      {
        id: 'bones',
        terrain: ['ember_ground', 'ash'],
        density: 30,
        visual: { sprite: 'bones', color: 0xcfc6b4 },
      },
      {
        id: 'dust_pebbles',
        terrain: ['ember_ground'],
        density: 60,
        visual: { sprite: 'dust_pebbles', color: 0x6a3a2a },
      },
      {
        id: 'marble_shards',
        terrain: ['bronze_floor'],
        density: 60,
        visual: { sprite: 'marble_shards', color: 0xb08a50 },
      },
    ],
  },
  timeline: [
    { from: 0, rate: 1.4, maxAlive: 45, enemies: [{ id: 'titan_soldier', weight: 1 }] },
    {
      from: 40,
      rate: 2,
      maxAlive: 75,
      enemies: [
        { id: 'titan_soldier', weight: 3 },
        { id: 'ker', weight: 1 },
      ],
    },
    {
      from: 90,
      rate: 2.6,
      maxAlive: 105,
      enemies: [
        { id: 'titan_soldier', weight: 3 },
        { id: 'ker', weight: 1.5 },
        { id: 'kampe_scorpion', weight: 0.7 },
      ],
      groups: [{ id: 'titan_soldier', size: [6, 9], every: 18 }],
    },
    {
      from: 150,
      rate: 3.1,
      maxAlive: 140,
      enemies: [
        { id: 'titan_soldier', weight: 2.5 },
        { id: 'ker', weight: 2 },
        { id: 'kampe_scorpion', weight: 1.2 },
        { id: 'gigas', weight: 0.6 },
      ],
      groups: [{ id: 'titan_soldier', size: [8, 12], every: 16 }],
    },
    {
      from: 210,
      rate: 3.7,
      maxAlive: 175,
      enemies: [
        { id: 'titan_soldier', weight: 2 },
        { id: 'ker', weight: 2 },
        { id: 'kampe_scorpion', weight: 1.5 },
        { id: 'gigas', weight: 1 },
      ],
      groups: [{ id: 'titan_soldier', size: [10, 14], every: 15 }],
    },
    {
      from: 270,
      rate: 4.3,
      maxAlive: 215,
      enemies: [
        { id: 'titan_soldier', weight: 2 },
        { id: 'ker', weight: 2 },
        { id: 'kampe_scorpion', weight: 2 },
        { id: 'gigas', weight: 1.4 },
      ],
      groups: [{ id: 'titan_soldier', size: [10, 14], every: 14 }],
    },
    {
      from: 330,
      rate: 5,
      maxAlive: 255,
      enemies: [
        { id: 'titan_soldier', weight: 1.5 },
        { id: 'ker', weight: 2 },
        { id: 'kampe_scorpion', weight: 2 },
        { id: 'gigas', weight: 1.8 },
      ],
    },
    {
      from: 390,
      rate: 5.6,
      maxAlive: 290,
      enemies: [
        { id: 'titan_soldier', weight: 1.5 },
        { id: 'ker', weight: 2 },
        { id: 'kampe_scorpion', weight: 2 },
        { id: 'gigas', weight: 2 },
      ],
    },
  ],
  events: [
    { at: 60, type: 'horde', enemy: 'titan_soldier', count: 32 },
    { at: 120, type: 'elite', enemy: 'kampe_scorpion' },
    { at: 180, type: 'horde', enemy: 'ker', count: 18 },
    { at: 240, type: 'elite', enemy: 'gigas' },
    { at: 300, type: 'horde', enemy: 'titan_soldier', count: 42 },
    { at: 330, type: 'elite', enemy: 'ker' },
    { at: 375, type: 'elite', enemy: 'gigas' },
  ],
  scaling: { healthPerMinute: 0.12, damagePerMinute: 0.05, max: 2.2 },
  elite: { health: 12, damage: 1.6, size: 1.5, gold: 15, xp: 10 },
  boss: { id: 'kronos', at: 420, spawnRateMultiplier: 0.45 },
  rewards: { bossGold: 380 },
};

export const REALMS: readonly RealmDefinition[] = [
  MOUNT_OLYMPUS,
  THE_UNDERWORLD,
  LERNAEAN_MARSH,
  AEGEAN_SHORE,
  LABYRINTH_OF_CRETE,
  MOUNT_OTHRYS,
];
