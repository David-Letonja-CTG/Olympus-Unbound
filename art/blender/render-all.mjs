// Renders every character with Blender and packs each into the sheet the game loads
// (client/public/assets/olympus/<name>.png). See README.md for the sources and versions.
//
//   BLENDER=<blender.exe> FLARE_SOURCES=<folder> node art/blender/render-all.mjs [name ...]
//   NORMALS_ONLY=1 ... node art/blender/render-all.mjs   # only the normal sheets (<name>_n.png), colour untouched
//   FP=1 ... node art/blender/render-all.mjs [name ...]    # the eye-level sheets of FP_CAST (<name>_fp.png, _fp_n.png)
//   FP=1 FP_FACING=side|away ...                     # the same turned side-on or away (<name>_fp_side.png, ...)
//   HANDS=1 ... node art/blender/render-all.mjs [name ...] # first person's hands sheets (HANDS_SHEETS, hands.py)
//
// Each character's normals are packed into <name>_n.png at half the frame size: lighting is smooth, and half the
// size is a quarter of the memory (spec: asset-pipeline / normal sheets).
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const client = resolve(here, "../../client");
const out = join(client, "public/assets/olympus");
const sources = process.env.FLARE_SOURCES;
const blender = process.env.BLENDER;
if (!sources || !blender) {
  console.error(
    "Set BLENDER (blender executable) and FLARE_SOURCES (downloaded sources, see README.md).",
  );
  process.exit(1);
}
const HERO = "isometric_hero_heroine_blend/isometric_hero_blender";
const HEROINE = "isometric_hero_heroine_blend/isometric_heroine_blender";
/** Each weapon's Flare layer file: the weapon is already in the hand of a hidden figure there (gear.py). */
const WEAPON_KINDS = {
  thunder_spear: "staff",
  divine_bow: "longbow",
  trident: "staff",
  lightning_orb: "wand",
  war_hammer: "staff",
  flaming_sword: "longsword",
  thunderbolt: "rod",
  soul_scythe: "staff",
  bident: "staff",
  spear_of_athena: "staff",
};

/** The gods' files and bodies, for their empty-handed figures and hands. */
const GODS = [
  ["zeus", `${HERO}/clothes.blend`, "hero"],
  ["hades", `${HERO}/steel_armor.blend`, "hero"],
  ["poseidon", `${HERO}/clothes.blend`, "hero"],
  ["athena", `${HEROINE}/steel_armor.blend`, "heroine"],
];
/** name -> [source .blend, character script, frame size in the packed sheet, extra environment] */
const CHARACTERS = {
  zeus: [`${HERO}/clothes.blend`, "zeus.py", 128],
  hades: [`${HERO}/steel_armor.blend`, "hades.py", 128],
  poseidon: [`${HERO}/clothes.blend`, "poseidon.py", 128],
  athena: [`${HEROINE}/steel_armor.blend`, "athena.py", 128],
  satyr: [`${HERO}/clothes.blend`, "satyr.py", 128],
  harpy: [`${HEROINE}/clothes.blend`, "harpy.py", 128],
  stymphalian_bird: [`${HERO}/clothes.blend`, "stymphalian_bird.py", 128],
  centaur_archer: ["Horse.blend", "centaur.py", 128],
  fallen_oracle: [`${HEROINE}/clothes.blend`, "oracle.py", 128],
  marble_sentinel: [`${HERO}/steel_armor.blend`, "sentinel.py", 128],
  cyclops: ["Troll.blend", "cyclops.py", 256],
  ally_warrior: [`${HERO}/leather_armor.blend`, "ally_warrior.py", 128],
  ally_maiden: [`${HEROINE}/clothes.blend`, "ally_maiden.py", 128],
  ally_smith: [`${HERO}/clothes.blend`, "ally_smith.py", 128],
  // The Underworld.
  shade: [`${HERO}/clothes.blend`, "shade.py", 128],
  fury: [`${HEROINE}/clothes.blend`, "fury.py", 128],
  lampad: [`${HEROINE}/clothes.blend`, "lampad.py", 128],
  orthrus: [`${HERO}/clothes.blend`, "orthrus.py", 128],
  cerberus: ["Troll.blend", "cerberus.py", 256],
  // The Lernaean Marsh.
  swamp_serpent: [`${HERO}/clothes.blend`, "swamp_serpent.py", 128],
  giant_crab: [`${HERO}/clothes.blend`, "giant_crab.py", 128],
  lamia: [`${HEROINE}/clothes.blend`, "lamia.py", 128],
  naiad: [`${HEROINE}/clothes.blend`, "naiad.py", 128],
  hydra: ["Troll.blend", "hydra.py", 256],
  // The Aegean Shore.
  siren: [`${HEROINE}/clothes.blend`, "siren.py", 128],
  triton: [`${HERO}/clothes.blend`, "triton.py", 128],
  drowned_sailor: [`${HERO}/clothes.blend`, "drowned_sailor.py", 128],
  scylla: [`${HEROINE}/clothes.blend`, "scylla.py", 256],
  // The Labyrinth of Crete.
  curete: [`${HERO}/leather_armor.blend`, "curete.py", 128],
  bronze_guardian: [`${HERO}/steel_armor.blend`, "bronze_guardian.py", 128],
  snake_priestess: [`${HEROINE}/clothes.blend`, "snake_priestess.py", 128],
  asterion: ["Troll.blend", "asterion.py", 256],
  // The gods' gear (spec: god-appearance): empty-handed bodies, then armour looks and held weapons as layers
  // drawn over every god of that body on the same frame (gear.py).
  ...Object.fromEntries(
    GODS.map(([god, blend]) => [`${god}_body`, [blend, `${god}.py`, 128, { EMPTY_HANDED: "1" }]]),
  ),
  ...Object.fromEntries(
    [
      ["hero", HERO],
      ["heroine", HEROINE],
    ].flatMap(([body, dir]) => [
      ...[1, 2, 3].map((look) => [
        `armour_${body}_${look}`,
        [`${dir}/clothes.blend`, "armour_layer.py", 128, { LOOK: String(look) }],
      ]),
      ...Object.entries(WEAPON_KINDS).map(([weapon, kind]) => [
        `weapon_${body}_${weapon}`,
        [`${dir}/${kind}.blend`, "weapon_layer.py", 128, { WEAPON: weapon }],
      ]),
    ]),
  ),
};

/**
 * The sheets first person draws monsters, bosses and companions from, rendered again at eye level with FP=1 (spec:
 * asset-pipeline / eye-level sheets): frames twice the top-down size, normals at half that, placement in
 * anchors/<name>_fp.json for eye-level.mjs.
 */
const FP_CAST = [
  // Monsters and companions (256 px eye-level frames).
  ...["satyr", "harpy", "stymphalian_bird", "centaur_archer", "fallen_oracle", "marble_sentinel", "shade", "fury"],
  ...["lampad", "orthrus", "swamp_serpent", "giant_crab", "lamia", "naiad", "siren", "triton", "drowned_sailor"],
  ...["curete", "bronze_guardian", "snake_priestess", "zeus"],
  // Bosses (512 px eye-level frames).
  ...["cyclops", "cerberus", "hydra", "scylla", "asterion"],
  // Other gods in rooms: the bodies and every gear layer, so a god and what it wears turn together.
  ...GODS.map(([god]) => `${god}_body`),
  ...["hero", "heroine"].flatMap((body) => [
    ...[1, 2, 3].map((look) => `armour_${body}_${look}`),
    ...Object.keys(WEAPON_KINDS).map((weapon) => `weapon_${body}_${weapon}`),
  ]),
];
/** First person's strike group of each held weapon (hands.py has the poses; spec: first-person-view / the strike). */
const STRIKE = {
  thunder_spear: "thrust",
  trident: "thrust",
  bident: "thrust",
  spear_of_athena: "thrust",
  war_hammer: "chop",
  soul_scythe: "chop",
  flaming_sword: "slash",
  lightning_orb: "cast",
  thunderbolt: "cast",
  divine_bow: "draw",
};
const GROUPS = ["thrust", "chop", "slash", "cast", "draw"];
/**
 * First person's hands (spec: asset-pipeline / hands sheets): each god's arms per strike group, on its own file with
 * the weapon dropped, and each held weapon per body on Flare's layer file for its kind, whose body is a holdout.
 * name -> [source .blend, environment]
 */
const HANDS_SHEETS = Object.fromEntries([
  ...GODS.flatMap(([god, blend, body]) =>
    GROUPS.map((group) => [
      `${god}_hands_${group}`,
      [blend, { HANDS_BASE: `${god}.py`, EMPTY_HANDED: "1", HANDS_GROUP: group, HANDS_BODY: body }],
    ]),
  ),
  ...[
    ["hero", HERO],
    ["heroine", HEROINE],
  ].flatMap(([body, dir]) =>
    Object.entries(WEAPON_KINDS).map(([weapon, kind]) => [
      `weapon_${body}_${weapon}_hands`,
      [`${dir}/${kind}.blend`, { HANDS_BASE: "weapon_layer.py", WEAPON: weapon, HANDS_GROUP: STRIKE[weapon], HANDS_BODY: body }],
    ]),
  ),
]);
/** A hands frame: the whole 16:9 view, rendered at twice this and halved; normals at half again. */
const HANDS_FRAME = [768, 432];
/** Characters whose eye-level frames came out clipped: reported at the end, the rest still render. */
const clipped = [];

mkdirSync(out, { recursive: true });
const wanted = process.argv.slice(2);
const normalsOnly = process.env.NORMALS_ONLY === "1";
const eyeLevel = process.env.FP === "1";
/** The facing of an eye-level sheet (spec: asset-pipeline / eye-level sheets): Flare's row and the file's suffix. */
const FACINGS = { toward: [5, "_fp"], side: [4, "_fp_side"], away: [3, "_fp_away"] };
const facing = FACINGS[process.env.FP_FACING ?? "toward"];
if (!facing) throw new Error(`FP_FACING must be one of ${Object.keys(FACINGS).join(", ")}`);
const fp = facing[1];
const pngs = (dir) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(".png"))
    .sort()
    .map((f) => join(dir, f));
const pack = (args) =>
  execFileSync("node", [join(client, "scripts/pack-sheet.mjs"), ...args], {
    stdio: "inherit",
    cwd: client,
  });
if (process.env.HANDS === "1") {
  for (const [name, [blend, extra]] of Object.entries(HANDS_SHEETS)) {
    if (wanted.length && !wanted.includes(name)) continue;
    const frames = join(tmpdir(), "olympus-render", name);
    rmSync(frames, { recursive: true, force: true });
    console.log(`rendering ${name}`);
    const [w, h] = HANDS_FRAME;
    execFileSync(
      blender,
      ["-b", join(sources, blend), "--python", join(here, "flare_render.py"), "--", join(here, "hands_layer.py"), frames],
      {
        stdio: ["ignore", "ignore", "inherit"],
        env: { ...process.env, FLARE_SOURCES: sources, ...extra, VIEW: "hands", HANDS_WIDTH: String(w * 2), HANDS_HEIGHT: String(h * 2) },
      },
    );
    pack(["--frame", String(w / 2), "--height", String(h / 2), "--columns", "4", "--frames", "--background",
      "rgb(128,128,255)", "--out", join(out, `${name}_n.png`), ...pngs(join(frames, "normals"))]);
    pack(["--frame", String(w), "--height", String(h), "--columns", "4", "--frames", "--out", join(out, `${name}.png`),
      ...pngs(frames)]);
  }
  process.exit();
}
for (const [name, [blend, script, frame, extra]] of Object.entries(CHARACTERS)) {
  if (wanted.length && !wanted.includes(name)) continue;
  if (eyeLevel && !FP_CAST.includes(name)) continue;
  const frames = join(tmpdir(), "olympus-render", eyeLevel ? `${name}${fp}` : name);
  rmSync(frames, { recursive: true, force: true });
  console.log(`rendering ${name}`);
  execFileSync(
    blender,
    [
      "-b",
      join(sources, blend),
      "--python",
      join(here, "flare_render.py"),
      "--",
      join(here, script),
      frames,
    ],
    {
      stdio: ["ignore", "ignore", "inherit"],
      env: { ...process.env, FLARE_SOURCES: sources, ...extra, ...(eyeLevel ? { VIEW: "eye", ...(process.env.FP_FACING ? { FP_ROW: String(facing[0]) } : {}) } : {}) },
    },
  );
  if (eyeLevel) {
    // Twice the top-down frame (the render is halved once), normals at half that; the colour frames must not be
    // clipped (FF-2).
    pack(["--frame", String(frame), "--frames", "--background", "rgb(128,128,255)", "--out",
      join(out, `${name}${fp}_n.png`), ...pngs(join(frames, "normals"))]);
    try {
      pack(["--frame", String(frame * 2), "--frames", "--measure", "--edges", "--out", join(out, `${name}${fp}.png`),
        ...pngs(frames)]);
    } catch {
      clipped.push(name);
      continue;
    }
    const view = JSON.parse(readFileSync(join(frames, "view.json"), "utf8"));
    const heads = JSON.parse(readFileSync(join(frames, "anchors.json"), "utf8"));
    mkdirSync(join(here, "anchors"), { recursive: true });
    writeFileSync(join(here, "anchors", `${name}${fp}.json`), JSON.stringify({ ...view, frame, heads }));
    continue;
  }
  if (existsSync(join(frames, "normals")))
    pack([
      "--frame",
      String(frame / 2),
      "--frames",
      "--background",
      "rgb(128,128,255)",
      "--out",
      join(out, `${name}_n.png`),
      ...pngs(join(frames, "normals")),
    ]);
  if (normalsOnly) continue;
  pack(["--frame", String(frame), "--frames", "--measure", "--out", join(out, `${name}.png`), ...pngs(frames)]);
  // The top of the head per frame, for crowns and a boss's glowing eyes (spec: asset-pipeline / character art).
  mkdirSync(join(here, "anchors"), { recursive: true });
  copyFileSync(join(frames, "anchors.json"), join(here, "anchors", `${name}.json`));
}

if (clipped.length) {
  console.error(`clipped eye-level frames: ${clipped.join(", ")} (widen FP_ZOOM in their scripts and render them again)`);
  process.exitCode = 1;
}
// The eye-level placements (eye-level.mjs) and the gods' heads, for their crowns (heads.mjs).
if (eyeLevel) execFileSync("node", [join(here, "eye-level.mjs")], { stdio: "inherit" });
else if (!normalsOnly) execFileSync("node", [join(here, "heads.mjs")], { stdio: "inherit" });
