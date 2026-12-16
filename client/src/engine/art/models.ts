/**
 * The solid shapes first person builds props from (spec: first-person-view / solid props in first person), beside
 * the top-down art they stand for. A recipe is plain data: parts in units of the prop's radius (the ground it
 * blocks), with the colours of its art. First person turns each into a flat-shaded mesh; props without a recipe
 * (landmarks, small decorations) stay pictures.
 */

/** Where a part sits and how it is turned: offsets in radii, angles in radians (tilt about the x axis, then yaw). */
interface Placed {
  readonly x?: number;
  readonly y?: number;
  readonly z?: number;
  readonly tilt?: number;
  readonly yaw?: number;
  /** How much the prop's sway (a tree in the wind) or lean (a teetering column) moves it: 0 still, 1 fully. */
  readonly sway?: number;
  /** Fire and lamplight: drawn at full brightness, flickering, and glowing at Medium and High. */
  readonly glow?: boolean;
}

export type ModelPart = Placed &
  (
    | {
        /** A shaft: `flutes` grooves round it, `jag` a broken top of that height. */
        readonly kind: 'cylinder';
        readonly radius: number;
        readonly top?: number;
        readonly height: number;
        readonly flutes?: number;
        readonly jag?: number;
        readonly color: number;
      }
    | {
        /** A block; `chip` knocks its corners in by that much. */
        readonly kind: 'box';
        readonly width: number;
        readonly depth: number;
        readonly height: number;
        readonly chip?: number;
        readonly color: number;
      }
    | {
        /** A profile turned round its axis: [radius, height] from the bottom up. */
        readonly kind: 'lathe';
        readonly profile: readonly (readonly [number, number])[];
        readonly color: number;
      }
    | {
        /** A rough lump (rocks, canopies): `squash` its height, `jitter` how uneven. */
        readonly kind: 'blob';
        readonly radius: number;
        readonly squash?: number;
        readonly jitter?: number;
        readonly color: number;
      }
    | {
        readonly kind: 'cone';
        readonly radius: number;
        readonly height: number;
        readonly color: number;
      }
  );

export interface ModelRecipe {
  readonly parts: readonly ModelPart[];
  /** How instances are turned: freely (default), in quarter turns, or never (maze walls keep the grid). */
  readonly turn?: 'free' | 'square' | 'none';
  /** Sides of round parts at Medium and High (default 12); Low halves it. */
  readonly sides?: number;
}

// ------------------------------------------------------------------------------------------------- builders

function column(stone: number, cap: number): ModelRecipe {
  return {
    sides: 16,
    parts: [
      { kind: 'box', width: 1.6, depth: 1.6, height: 0.35, color: cap, sway: 1 },
      {
        kind: 'cylinder',
        radius: 0.62,
        top: 0.56,
        height: 6,
        y: 0.35,
        flutes: 16,
        color: stone,
        sway: 1,
      },
      { kind: 'cylinder', radius: 0.72, top: 0.92, height: 0.3, y: 6.35, color: cap, sway: 1 },
      { kind: 'box', width: 1.7, depth: 1.7, height: 0.38, y: 6.65, color: cap, sway: 1 },
    ],
  };
}

function brokenColumn(stone: number, chip: number): ModelRecipe {
  return {
    sides: 16,
    parts: [
      { kind: 'box', width: 1.5, depth: 1.5, height: 0.32, color: chip, chip: 0.12 },
      { kind: 'cylinder', radius: 0.6, height: 2.1, y: 0.32, flutes: 16, jag: 0.5, color: stone },
      // A fallen drum beside it.
      {
        kind: 'cylinder',
        radius: 0.5,
        height: 1.1,
        flutes: 16,
        x: 1.15,
        y: 0.5,
        z: 0.35,
        tilt: Math.PI / 2,
        yaw: 0.6,
        color: stone,
      },
    ],
  };
}

function altar(step: number, block: number, fire: number): ModelRecipe {
  return {
    turn: 'square',
    parts: [
      { kind: 'box', width: 2.1, depth: 1.6, height: 0.35, color: step, chip: 0.08 },
      { kind: 'box', width: 1.6, depth: 1.15, height: 1.15, y: 0.35, color: block, chip: 0.05 },
      { kind: 'box', width: 1.8, depth: 1.3, height: 0.18, y: 1.5, color: step },
      { kind: 'blob', radius: 0.42, squash: 1.5, jitter: 0.25, y: 1.85, color: fire, glow: true },
    ],
  };
}

function wall(lower: number, upper: number): ModelRecipe {
  return {
    parts: [
      { kind: 'box', width: 2.6, depth: 1.1, height: 2.4, color: lower, chip: 0.15 },
      {
        kind: 'box',
        width: 1.6,
        depth: 1.0,
        height: 0.9,
        y: 2.4,
        x: -0.4,
        color: upper,
        chip: 0.2,
      },
      {
        kind: 'box',
        width: 0.7,
        depth: 0.6,
        height: 0.5,
        x: 1.6,
        z: 0.5,
        yaw: 0.5,
        color: upper,
        chip: 0.15,
      },
    ],
  };
}

/** A bowl of fire on a stand; `pole` lifts it (torches). */
function brazier(stand: number, bowl: number, fire: number, pole = 0): ModelRecipe {
  const y = 1.6 + pole;
  return {
    parts: [
      {
        kind: 'lathe',
        profile: [
          [0.7, 0],
          [0.55, 0.12],
          [0.16, 0.3],
          [0.12, y - 0.3],
          [0.3, y - 0.1],
        ],
        color: stand,
      },
      {
        kind: 'lathe',
        profile: [
          [0.2, y - 0.15],
          [0.75, y + 0.15],
          [0.85, y + 0.45],
          [0.7, y + 0.45],
        ],
        color: bowl,
      },
      { kind: 'blob', radius: 0.5, squash: 1.6, jitter: 0.3, y: y + 0.55, color: fire, glow: true },
    ],
  };
}

interface TreeLook {
  readonly trunk: number;
  readonly leaves: readonly number[];
  /** round: blobs; tall: a narrow spire (cypress); pine: stacked cones; bare: branches only. */
  readonly shape: 'round' | 'tall' | 'pine' | 'bare';
  /** Blossom or fruit dotted through the canopy. */
  readonly fruit?: number;
  readonly snow?: number;
  readonly height?: number;
}

function tree(look: TreeLook): ModelRecipe {
  const h = look.height ?? 3.2;
  const parts: ModelPart[] = [
    { kind: 'cylinder', radius: 0.32, top: 0.2, height: h + 0.6, color: look.trunk, sway: 0.25 },
  ];
  const leaf = (i: number) => look.leaves[i % look.leaves.length];
  if (look.shape === 'round') {
    const blobs: readonly (readonly [number, number, number, number])[] = [
      [0, h + 0.9, 0, 1.45],
      [0.9, h + 0.4, 0.3, 1.05],
      [-0.8, h + 0.5, -0.4, 1.1],
      [0.2, h + 0.5, -0.95, 1.0],
      [-0.2, h + 1.7, 0.3, 0.9],
    ];
    blobs.forEach(([x, y, z, r], i) =>
      parts.push({
        kind: 'blob',
        radius: r,
        squash: 0.8,
        jitter: 0.22,
        x,
        y,
        z,
        color: leaf(i),
        sway: 1,
      }),
    );
    if (look.fruit !== undefined)
      for (const [x, y, z] of [
        [0.9, h + 1.2, 0.8],
        [-1.1, h + 0.9, 0.2],
        [0.4, h + 0.2, -1.2],
        [-0.3, h + 2.2, -0.6],
        [1.2, h + 0.5, -0.5],
      ] as const)
        parts.push({ kind: 'blob', radius: 0.2, jitter: 0.1, x, y, z, color: look.fruit, sway: 1 });
  } else if (look.shape === 'tall') {
    parts.push({
      kind: 'lathe',
      profile: [
        [0.05, 1.0],
        [0.85, 1.8],
        [0.95, 3.4],
        [0.7, 5.2],
        [0.3, 6.4],
        [0.02, 7.0],
      ],
      color: leaf(0),
      sway: 1,
    });
  } else if (look.shape === 'pine') {
    [0, 1, 2].forEach((i) => {
      parts.push({
        kind: 'cone',
        radius: 1.6 - i * 0.4,
        height: 2.2,
        y: 1.2 + i * 1.5,
        color: leaf(i),
        sway: 1,
      });
      if (look.snow !== undefined)
        parts.push({
          kind: 'cone',
          radius: 0.9 - i * 0.22,
          height: 1.1,
          y: 2.35 + i * 1.5,
          color: look.snow,
          sway: 1,
        });
    });
  } else {
    // Bare: three crooked limbs.
    for (const [yaw, tilt] of [
      [0, 0.7],
      [2.1, 0.8],
      [4.2, 0.6],
    ] as const)
      parts.push({
        kind: 'cylinder',
        radius: 0.14,
        top: 0.05,
        height: 2.2,
        y: h * 0.7,
        tilt,
        yaw,
        color: look.trunk,
        sway: 1,
      });
  }
  return { parts };
}

/** Pots: an amphora (tall, two-handled), an urn (wide) or a gourd. */
function pot(body: number, trim: number, shape: 'amphora' | 'urn' = 'amphora'): ModelRecipe {
  const profile: readonly (readonly [number, number])[] =
    shape === 'amphora'
      ? [
          [0.15, 0],
          [0.45, 0.3],
          [0.85, 1.1],
          [0.7, 1.7],
          [0.3, 2.05],
          [0.3, 2.4],
          [0.42, 2.5],
        ]
      : [
          [0.35, 0],
          [0.9, 0.4],
          [1.0, 0.9],
          [0.7, 1.4],
          [0.55, 1.6],
          [0.7, 1.7],
        ];
  return {
    parts: [
      { kind: 'lathe', profile, color: body },
      {
        kind: 'cylinder',
        radius: shape === 'amphora' ? 0.71 : 0.86,
        height: 0.18,
        y: shape === 'amphora' ? 1.5 : 1.15,
        color: trim,
      },
    ],
  };
}

function crate(wood: number, band: number): ModelRecipe {
  return {
    parts: [
      { kind: 'box', width: 1.5, depth: 1.5, height: 1.4, color: wood, chip: 0.04 },
      { kind: 'box', width: 1.56, depth: 0.25, height: 1.42, color: band },
      { kind: 'box', width: 0.25, depth: 1.56, height: 1.42, color: band },
    ],
  };
}

function lamp(post: number, light: number): ModelRecipe {
  return {
    parts: [
      { kind: 'box', width: 0.8, depth: 0.8, height: 0.25, color: post },
      { kind: 'cylinder', radius: 0.14, height: 3.6, y: 0.25, color: post },
      { kind: 'blob', radius: 0.5, jitter: 0.08, y: 4.1, color: light, glow: true },
    ],
  };
}

// ------------------------------------------------------------------------------------------------- recipes

/** Solid shapes by sprite id. */
export const MODELS: Readonly<Record<string, ModelRecipe>> = {
  // Columns.
  column: column(0xb8b2a4, 0xcfc9bb),
  broken_column: brokenColumn(0xa8a294, 0x8a8476),
  obsidian_column: column(0x6c677c, 0x847e96),
  broken_obsidian_column: brokenColumn(0x645f74, 0x76708a),
  mossy_column: column(0x8c9478, 0xa4ab90),
  broken_mossy_column: brokenColumn(0x7e8670, 0x5e6a48),
  minoan_column: {
    sides: 14,
    parts: [
      { kind: 'box', width: 1.5, depth: 1.5, height: 0.3, color: 0x2a2220, sway: 1 },
      // The Minoan column narrows toward its foot.
      { kind: 'cylinder', radius: 0.48, top: 0.66, height: 5.8, y: 0.3, color: 0x9a3022, sway: 1 },
      { kind: 'cylinder', radius: 0.9, top: 0.7, height: 0.6, y: 6.1, color: 0x2a2220, sway: 1 },
      { kind: 'box', width: 1.8, depth: 1.8, height: 0.4, y: 6.7, color: 0x2a2220, sway: 1 },
    ],
  },
  broken_minoan_column: {
    sides: 14,
    parts: [
      { kind: 'box', width: 1.4, depth: 1.4, height: 0.3, color: 0x5a1a12, chip: 0.12 },
      { kind: 'cylinder', radius: 0.5, top: 0.56, height: 2.0, y: 0.3, jag: 0.45, color: 0x8a2c20 },
      {
        kind: 'cylinder',
        radius: 0.55,
        height: 1.0,
        x: 1.1,
        y: 0.55,
        tilt: Math.PI / 2,
        yaw: 0.4,
        color: 0x8a2c20,
      },
    ],
  },
  // Statues and steles.
  statue: {
    turn: 'square',
    parts: [
      { kind: 'box', width: 1.6, depth: 1.6, height: 1.1, color: 0x6e6a62, chip: 0.08 },
      {
        kind: 'lathe',
        profile: [
          [0.62, 1.1],
          [0.55, 1.9],
          [0.4, 2.7],
          [0.5, 3.15],
          [0.2, 3.45],
        ],
        color: 0xb4ae9e,
      },
      { kind: 'blob', radius: 0.32, jitter: 0.05, y: 3.75, color: 0xc4beae },
      // A raised arm with a spear.
      {
        kind: 'cylinder',
        radius: 0.05,
        height: 3.0,
        x: 0.55,
        y: 2.0,
        tilt: -0.15,
        color: 0xa49e8e,
      },
    ],
  },
  grave_stele: {
    turn: 'free',
    parts: [
      { kind: 'box', width: 1.6, depth: 0.9, height: 0.3, color: 0x4a4654, chip: 0.1 },
      { kind: 'box', width: 1.25, depth: 0.35, height: 2.6, y: 0.3, color: 0x7c788c, chip: 0.06 },
      {
        kind: 'cylinder',
        radius: 0.62,
        height: 0.35,
        y: 2.9,
        z: 0.17,
        tilt: Math.PI / 2,
        color: 0x7c788c,
      },
    ],
  },
  // Rocks.
  rock: { parts: [{ kind: 'blob', radius: 1.05, squash: 0.72, jitter: 0.28, color: 0x6a6660 }] },
  rubble: {
    parts: [
      { kind: 'blob', radius: 0.6, squash: 0.6, jitter: 0.3, x: -0.4, color: 0x8c8578 },
      { kind: 'blob', radius: 0.45, squash: 0.7, jitter: 0.3, x: 0.5, z: 0.3, color: 0x7e776a },
      { kind: 'blob', radius: 0.35, squash: 0.6, jitter: 0.3, x: 0.1, z: -0.6, color: 0x8c8578 },
    ],
  },
  ice_spire: {
    parts: [
      { kind: 'cone', radius: 0.85, height: 5, color: 0xc8e0ff },
      { kind: 'cone', radius: 0.45, height: 2.6, x: 0.7, z: 0.3, tilt: 0.2, color: 0xa8c8ec },
      { kind: 'cone', radius: 0.4, height: 2.0, x: -0.6, z: -0.4, tilt: -0.25, color: 0xe0f0ff },
    ],
  },
  // Trees and growth.
  olive_tree: tree({ trunk: 0x4a3e30, leaves: [0x4e623a, 0x6a7a52, 0x4e623a], shape: 'round' }),
  dead_tree: tree({ trunk: 0x38343c, leaves: [0x38343c], shape: 'bare', height: 3.6 }),
  cypress: tree({ trunk: 0x3a2c22, leaves: [0x24402c], shape: 'tall' }),
  apple_tree: tree({
    trunk: 0x4a3626,
    leaves: [0x3e6a2e, 0x5a8a3a],
    shape: 'round',
    fruit: 0xf2c030,
  }),
  autumn_oak: tree({ trunk: 0x4a3626, leaves: [0xa85a2a, 0xd08a30, 0xa85a2a], shape: 'round' }),
  blossom_tree: tree({ trunk: 0x4a3626, leaves: [0xd8a8b8, 0xffe0ea], shape: 'round' }),
  laurel_tree: tree({
    trunk: 0x4a3626,
    leaves: [0x3a5a2a, 0x5a7a3a],
    shape: 'round',
    fruit: 0xe8d870,
  }),
  myrtle_tree: tree({
    trunk: 0x4a3626,
    leaves: [0x4a6e3e, 0x6a8e52],
    shape: 'round',
    fruit: 0xf4f0e8,
  }),
  oak_tree: tree({
    trunk: 0x4a3626,
    leaves: [0x3e5a2e, 0x587a3a, 0x6a8a52],
    shape: 'round',
    height: 3.6,
  }),
  snowy_pine: tree({
    trunk: 0x3a2c22,
    leaves: [0x2e4a32, 0x3a5a3a],
    shape: 'pine',
    snow: 0xf0f4fa,
  }),
  tree_stump: {
    parts: [
      { kind: 'cylinder', radius: 0.75, top: 0.65, height: 0.9, jag: 0.2, color: 0x5a4430 },
      {
        kind: 'cylinder',
        radius: 0.18,
        height: 1.1,
        x: 0.7,
        y: 0.1,
        tilt: 1.3,
        yaw: 1,
        color: 0x4a3626,
      },
    ],
  },
  rose_bush: {
    parts: [
      { kind: 'blob', radius: 1.0, squash: 0.7, jitter: 0.25, y: 0.6, color: 0x3a5a2a, sway: 0.6 },
      { kind: 'blob', radius: 0.25, x: 0.6, y: 1.2, z: 0.4, color: 0xd84a6a, sway: 0.6 },
      { kind: 'blob', radius: 0.22, x: -0.5, y: 1.1, z: 0.6, color: 0xe86a8a, sway: 0.6 },
      { kind: 'blob', radius: 0.22, x: 0.1, y: 1.4, z: -0.6, color: 0xd84a6a, sway: 0.6 },
    ],
  },
  haystack: {
    parts: [
      {
        kind: 'lathe',
        profile: [
          [1.0, 0],
          [1.05, 0.6],
          [0.85, 1.4],
          [0.4, 2.0],
          [0.02, 2.2],
        ],
        color: 0xc8a850,
      },
    ],
  },
  vine_trellis: {
    turn: 'square',
    parts: [
      { kind: 'box', width: 0.2, depth: 0.2, height: 3.2, x: -1.1, color: 0x5a4430 },
      { kind: 'box', width: 0.2, depth: 0.2, height: 3.2, x: 1.1, color: 0x5a4430 },
      { kind: 'box', width: 2.6, depth: 0.2, height: 0.2, y: 3.1, color: 0x5a4430 },
      {
        kind: 'blob',
        radius: 0.7,
        squash: 0.6,
        jitter: 0.3,
        x: -0.6,
        y: 3.1,
        color: 0x4a6a2e,
        sway: 0.5,
      },
      {
        kind: 'blob',
        radius: 0.6,
        squash: 0.6,
        jitter: 0.3,
        x: 0.5,
        y: 3.0,
        color: 0x5a7a3a,
        sway: 0.5,
      },
      { kind: 'blob', radius: 0.18, x: 0.9, y: 2.5, color: 0x7a2a4a, sway: 0.5 },
      { kind: 'blob', radius: 0.18, x: -1.0, y: 2.6, color: 0x7a2a4a, sway: 0.5 },
    ],
  },
  // Altars.
  altar: altar(0x8a857a, 0xc9c2b2, 0xff8a3d),
  black_altar: altar(0x3c3946, 0x55505f, 0x7fd8ff),
  marsh_altar: altar(0x5e6650, 0x8c9478, 0x9aff6a),
  bull_altar: altar(0x5e5446, 0x8a7e6a, 0xff7a2a),
  sacred_horns: {
    turn: 'square',
    parts: [
      { kind: 'box', width: 2.0, depth: 1.2, height: 0.9, color: 0x8a7e6a, chip: 0.06 },
      { kind: 'cylinder', radius: 0.22, top: 0.05, height: 1.4, x: -0.6, y: 0.9, color: 0xd8ccb0 },
      { kind: 'cylinder', radius: 0.22, top: 0.05, height: 1.4, x: 0.6, y: 0.9, color: 0xd8ccb0 },
    ],
  },
  // Fire and light.
  brazier: brazier(0x3a3430, 0x6a5a4a, 0xff8a3d),
  soul_brazier: brazier(0x2a2a34, 0x3e4250, 0x5fc8ff),
  marsh_light: brazier(0x2a2e24, 0x3e4434, 0x9aff6a),
  labyrinth_torch: brazier(0x3a2e24, 0x4e4034, 0xff7a2a, 1.6),
  gourd_lantern: {
    parts: [
      {
        kind: 'blob',
        radius: 0.9,
        squash: 0.75,
        jitter: 0.06,
        y: 0.7,
        color: 0xe07a2a,
        glow: true,
      },
    ],
  },
  star_lantern: lamp(0x2a2a3a, 0xc8e0ff),
  rose_lamp: lamp(0x4a2a30, 0xffb0c0),
  // Walls.
  ruined_wall: wall(0x9c958a, 0xb3ac9e),
  underworld_wall: wall(0x625e70, 0x726e82),
  marsh_wall: wall(0x6e7660, 0x868e76),
  // The Labyrinth's blocks stand on its grid, 67 apart, taller than the god: no looking over (spec: realm-labyrinth).
  labyrinth_wall: {
    turn: 'none',
    parts: [
      { kind: 'box', width: 2.85, depth: 2.85, height: 0.5, color: 0x4e463c },
      { kind: 'box', width: 2.8, depth: 2.8, height: 3.3, y: 0.5, color: 0x8a7e6a, chip: 0.04 },
      { kind: 'box', width: 2.9, depth: 2.9, height: 0.25, y: 3.8, color: 0x6e6252 },
    ],
  },
  // Pots, baskets, crates and gifts (breakable props).
  amphorae: {
    parts: [
      ...pot(0xa25a34, 0x3a1e12).parts.map((p) => ({ ...p, x: -0.4 })),
      ...pot(0xa25a34, 0x3a1e12).parts.map((p) => ({ ...p, x: 0.55, z: 0.4, tilt: 0.15 })),
    ],
  },
  prop_amphora: pot(0xb0623a, 0x2a1a14),
  prop_amphora_pale: pot(0xc8a77a, 0x6a3a22),
  prop_amphora_gold: pot(0xc8a04a, 0x5a3a14),
  prop_amphora_rose: pot(0xd8968a, 0x8a2a3a),
  prop_amphora_wine: pot(0x7a2a4a, 0xe0c070),
  prop_urn_black: pot(0x2e2a36, 0x5ad6c8, 'urn'),
  prop_urn_bronze: pot(0x8a6a3a, 0xd0a050, 'urn'),
  prop_urn_frost: pot(0x8aa4c4, 0xe0f0ff, 'urn'),
  prop_basket: {
    parts: [
      {
        kind: 'lathe',
        profile: [
          [0.7, 0],
          [0.95, 0.9],
          [1.0, 1.0],
          [0.9, 1.0],
        ],
        color: 0x8a7a48,
      },
      { kind: 'blob', radius: 0.6, squash: 0.5, y: 0.95, color: 0x7a2a4a },
    ],
  },
  prop_crate: crate(0x8a6238, 0x5a4026),
  prop_gift: {
    turn: 'square',
    parts: [
      { kind: 'box', width: 1.4, depth: 1.4, height: 1.2, color: 0xa8303a },
      { kind: 'box', width: 1.44, depth: 0.25, height: 1.24, color: 0xe8c050 },
      { kind: 'box', width: 0.25, depth: 1.44, height: 1.24, color: 0xe8c050 },
      { kind: 'blob', radius: 0.3, squash: 0.6, y: 1.3, color: 0xe8c050 },
    ],
  },
  prop_gourd: {
    parts: [
      { kind: 'blob', radius: 0.85, squash: 0.75, jitter: 0.05, y: 0.62, color: 0xd0782a },
      { kind: 'cylinder', radius: 0.1, height: 0.4, y: 1.2, color: 0x4a6a2e },
    ],
  },
};
