# Character renders

Every character sheet in `client/public/assets/olympus/` is rendered here, in Blender, from models of the Flare
collection on OpenGameArt (decision D15 in `docs/decisions.md`): the same isometric camera, sun and frame layout
that Flare used, so the whole cast shares one look. The scripts turn those models into OLYMPUS UNBOUND's gods,
monsters and intro figures and render the right-facing direction; `client/scripts/pack-sheet.mjs` packs the
frames into the 8-column sheets the game loads (the game mirrors them for the other facing).

## Sources (download into one folder, `FLARE_SOURCES`)

| File                                                                          | Work, author, licence                                                                                                                                                                         | Used for                                                                                                                                                |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `isometric_hero_heroine_blend.zip` (unzip as `isometric_hero_heroine_blend/`) | [Isometric Hero and Heroine](https://opengameart.org/content/isometric-hero-and-heroine), Clint Bellanger, CC-BY 3.0                                                                          | Zeus, Hades, Poseidon, Athena, satyr, harpy, fallen oracle, marble sentinel, the centaur's rider, the intro's defenders; scene for the Stymphalian bird |
| `Troll.blend`                                                                 | [FLARE Model - Troll](https://opengameart.org/content/flare-model-troll), VWolfdog (on Clint Bellanger's base human mesh), CC-BY 3.0                                                          | the Cyclops, Asterion                                                                                                                                   |
| `Horse.blend`                                                                 | [FLARE Model - Horse](https://opengameart.org/content/flare-model-horse), VWolfdog, on [3D Horse](https://opengameart.org/content/3d-horse-rigged-laking-textures) by _canyon, both CC-BY 3.0 | the centaur's body                                                                                                                                      |
| `Animal Pack Vol.2 by @Quaternius.zip` (unzip as `quaternius-animals/`)       | [Animated Animals Low Poly](https://opengameart.org/content/animated-animales-low-poly), Quaternius, CC0                                                                                      | the wolf: Orthrus, Cerberus, Scylla's hound heads (`beasts.py`)                                                                                         |
| `snake.tar.gz` (unzip as `snake/`)                                            | [Snake low poly animated 3D model](https://opengameart.org/content/snake-low-poly-animated-3d-model), methodical pixel, CC0                                                                   | the swamp serpent, the Hydra's necks, Scylla's tentacles (`beasts.py`)                                                                                  |
| `crab.zip` (unzip as `crab/`)                                                 | [Crab low poly animated 3D model](https://opengameart.org/content/crab-low-poly-animated-3d-model), methodical pixel, CC0                                                                     | the giant crab (`beasts.py`)                                                                                                                            |

Blender 4.5 LTS (rendered with 4.5.14, Cycles). The 2009-era files open in it; `flare_render.py` converts their
Blender Internal materials, sets a crisp sun (the converted one is a 90° disc) and a shadow catcher.

## Render

```bash
BLENDER=/path/to/blender FLARE_SOURCES=/path/to/sources node art/blender/render-all.mjs            # everything
BLENDER=/path/to/blender FLARE_SOURCES=/path/to/sources node art/blender/render-all.mjs zeus harpy # some
```

Each character takes 2–6 minutes on a GPU. Then run `npm run assets:check` in `client/` and look at the result in
a run (`?debug`, see `docs/content.md`).

**In-between frames.** After every source frame the renderer adds a pose halfway to the next one: it blends the
evaluated bone and object transforms, so it works the same for Flare's keyed actions and the creatures' baked
constant-step poses. Source frame f lands at sheet frame 2f, and `run()` in `client/src/content/assets.ts` takes
source frames and doubles them. A loop's last in-between leads back to its first frame: the loops are
`LOOPS = [(1, 4), (5, 12)]` (idle, walk) unless a character script names its own (the Stymphalian bird has one
flapping cycle, `[(1, 8)]`). `INBETWEEN=0` renders the source frames only.

**Normal sheets.** Each render also writes the frames' normals (camera space: x right, y up, z toward the
viewer, as colour) to `normals/`, with every material replaced by one that emits the geometry's normal (Raw view
transform, no shadow catcher or lamp). `render-all.mjs` packs them at half the frame size over the flat normal into
`<name>_n.png`; the game shades gods, allies, elites and bosses with them (Medium and High). `NORMALS=0` skips
them; `NORMALS_ONLY=1` renders and packs only the normals, leaving the colour sheets as they are.
`NORMAL_AXES` (default `1,1,-1`) flips axes if a camera setup ever needs it. `npm run assets:check` fails on a
missing normal sheet or one that is not exactly half its colour sheet.

**Eye-level sheets (first person).** `FP=1 node art/blender/render-all.mjs [name ...]` renders the characters in
`FP_CAST` again for first person (spec: asset-pipeline / eye-level sheets). `flare_render.py` runs with `VIEW=eye`:

- the camera orbits the isometric frame's centre down to `EYE_ELEVATION` (10°) at the same azimuth;
- the figure turns to `FP_ROW` (5: toward the viewer, facing right; row 3 turns it away);
- the frame tightens by `FP_ZOOM` (0.85) and is aimed `FP_DROP` (0.06 of the isometric frame) lower, so a fall
  toward the viewer stays inside it;
- the shadow catcher is off: first person draws its own ground shadow.

A character script may set its own `FP_ROW`, `FP_ZOOM`, `FP_DROP` or `EYE_ELEVATION`: Zeus, the Stymphalian bird, the
swamp serpent and the giant crab aim lower (their falls and legs reach toward the viewer), and the centaur, the Cyclops
and Asterion aim higher and wider (a raised bow, overhead swings). The frames pack at twice the
top-down frame size into `<name>_fp.png`, the normals at half that into `<name>_fp_n.png`. The packer's `--edges`
check fails when any frame has visible pixels on its border: the figure was clipped, so widen `FP_ZOOM`.
`anchors/<name>_fp.json` records where the feet fall in both cameras' frames, both orthographic scales and
elevations; `eye-level.mjs` writes them into `client/src/content/eye-level.ts`, from which the game works out the
figure's scale and origin (`eyeLevelPlacement`), so nothing is tuned by hand.

`FP_FACING=side` or `FP_FACING=away` (with `FP=1`) renders the same figure turned: Flare's row 4 (in profile) or row 3
(three-quarters away) instead of row 5, into `<name>_fp_side.png` or `<name>_fp_away.png` and their anchors. Each
facing keeps its own anchors, so a facing that clips may be rendered at a wider `FP_ZOOM` (the curete's away facing at
0.97, the hydra's side and Cerberus's away facings at 1.0, the hero's thunder spear, trident and spear of Athena away
facings at 0.95); `eye-level.mjs` writes them into `EYE_LEVEL_FACINGS`. `FP_CAST` holds the gods' bodies and every
armour and weapon layer too: other gods in a room are drawn at eye level with their gear, and each layer's own anchors
line it up with any body of its kind.

**Hands sheets (first person).** `HANDS=1 node art/blender/render-all.mjs [name ...]` renders the sheets of
`HANDS_SHEETS`: the god's arms seen from its own eyes and each held weapon (spec: asset-pipeline / hands sheets).
`flare_render.py` runs with `VIEW=hands`, and `hands_layer.py` stages the figure with `hands.py` first:

- only the arms are kept. Every other vertex group is stripped, and parts on other bones are hidden. Flare's finger
  grip from its first frame is kept, and every other bone starts at rest;
- each hand is placed by IK on a target keyed in eye space (forward, right, up from `POSES`), with the elbow out
  and down (`POLES`). The hand is turned so the weapon's working end (`AXES`, measured per body and strike group)
  points along the keyed tip direction, with the knuckles out;
- the camera is a perspective camera at the eyes (the head bone, 12 cm up), looking along the figure's facing, with
  first person's own 62° vertical field of view. A frame is the whole 16:9 view, so the game lays it over the
  screen at its height and the arms keep first person's perspective.

Flare's own animations do not work from the eyes: the hands hang about 50° below the line of sight, and the cast
and shot put the camera inside the shoulders. So the five strike groups are posed here:

- thrust: the spears;
- chop: the hammer and the scythe;
- slash: the sword;
- cast: wands and rods;
- draw: the bow, in the left hand.

Each strike group has frames 1–4 as the ready pose (a breath) and 5–8 as the strike. With in-betweens that makes
16 frames, packed at 768 × 432 in a 4 × 4 sheet, with the normals at half that size. The sheets are named
`<god>_hands_<group>` (the god's own script with `EMPTY_HANDED=1`) and `weapon_<body>_<weapon>_hands` (the kind's
layer file, where the body is already a holdout). No armour is drawn: on the arms its looks have only the shoulder
plates, which never come into view.

**Head anchors.** `anchors.json` (copied to `art/blender/anchors/<name>.json`) holds the top of the head per
sheet frame, 0–1 from the frame's top left. It comes from the `HEAD` bone (default `Head`), and is `null` for
models without one.

## Files

| File                                            | What it does                                                                                                                                                                                       |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `flare_render.py`                               | Opens a source, runs a character script, renders the frames (row 4 of Flare's 8 directions)                                                                                                        |
| `flare_lib.py`                                  | Helpers: append parts from other files, recolour, attach meshes to bones, hold weapons (and make a club a labrys), strip faces                                                                     |
| `beasts.py`                                     | The CC0 beasts staged on a Flare file: hounds (extra heads, mane), serpents (thickened), crabs, the Hydra (snakes as necks), Scylla's hound heads and tentacles; poses baked from their own cycles |
| `measure_grip.py`                               | Measures how a weapon sits in the hand in its own file (the numbers in `flare_lib.py`)                                                                                                             |
| `zeus.py` and the other character scripts       | One character each; the header says what it is and which source it starts from                                                                                                                     |
| `render-all.mjs`                                | Renders and packs every character                                                                                                                                                                  |
| `eye-level.mjs`                                 | Writes the eye-level sheets' placement into `client/src/content/eye-level.ts`                                                                                                                      |
| `gear.py`, `armour_layer.py`, `weapon_layer.py` | The gods' gear as layers (see below)                                                                                                                                                               |
| `hands.py`, `hands_layer.py`                    | First person's hands: the arms posed from the eyes per strike group (see above)                                                                                                                    |

## The gods' gear (layers)

In runs a god is drawn from three sheets on the same frame (spec: god-appearance):

- **Body:** `<god>_body`, the god's own script with `EMPTY_HANDED=1`.
- **Armour look:** `armour_<hero|heroine>_<1-3>`, rendered once per body type and in neutral grey. The game multiplies it by the worn armour's colour, so a new armour needs no rendering.
- **Held weapon:** `weapon_<hero|heroine>_<weapon>`, rendered on Flare's own layer file for that kind of weapon (staff, longsword, longbow, wand, rod), where the weapon is already in the hand.

In each layer the figure is a holdout without a shadow, so the layer covers only what the god does not.

- **A new weapon:** a branch in `gear.weapon()`, an entry in `WEAPON_KINDS` (`render-all.mjs`), and its id in `GEAR_WEAPONS` (`client/src/content/assets.ts`). That means two renders, and two more for first person's hands (`weapon_<body>_<weapon>_hands`, in the weapon's `STRIKE` group, which must match its `strike` in `content/weapons.ts`).
- **A new god on the hero or heroine:** its script ends with `if EMPTY_HANDED: drop_held(<weapon>)`, and its content names `figure: { sprite: '<god>_body', body }`. Its arms for first person are five renders (`<god>_hands_<group>`, from `GODS` in `render-all.mjs`).

## Frame layouts (packed sheets)

| Sheets                                                               | Frames                                                                                            |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Hero-based characters, the Cyclops and Asterion (32)                 | stance 0–3, run 4–11, swing 12–15, block 16–17, hit and die 18–23, cast 24–27, shoot 28–31        |
| Centaur (24, the horse's frames)                                     | see `client/src/content/assets.ts`                                                                |
| Stymphalian bird (14)                                                | wingbeat 0–7, death 8–13                                                                          |
| Beasts (18): Orthrus, Cerberus, swamp serpent, giant crab, the Hydra | idle 0–3, walk 4–11, death 12–17                                                                  |
| Scylla (32, 256 px)                                                  | the heroine's layout (stance, run, swing, block, die, cast, shoot), tentacles writhing throughout |

Credit: all of the above are derivatives of the listed CC-BY 3.0 works, made by this project; the credits are in
`client/src/content/assets.ts`, shown in Settings → Credits and listed in `docs/content.md`.
