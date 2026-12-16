// Licence check for external assets (D12, spec: asset-pipeline / licence registry).
// Every file under public/assets and public/fonts must be listed in src/content/assets.ts with an allowed
// licence, every listed file must exist, and sprite-sheet frames must lie inside their sheet. Run with
// `npm run assets:check` (part of `npm run check`).
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const publicDir = join(root, 'public');
const ALLOWED = [
  'CC0-1.0',
  'CC-BY-3.0',
  'CC-BY-4.0',
  'CC-BY-SA-3.0',
  'CC-BY-SA-4.0',
  'OFL-1.1',
  'commercial',
];
// Files that document a pack rather than being used by the game.
const IGNORED = /(^|\/)(LICEN[CS]E[^/]*|OFL[^/]*|README[^/]*|CREDITS[^/]*|\.gitkeep)$/i;

/**
 * Node strips the TypeScript types of the manifest module (it imports only types, and its generated data in
 * content/, e.g. eye-level.ts): extensionless relative imports resolve to their `.ts` file, as in the app's build.
 */
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (specifier.startsWith('.') && !/\.[cm]?[jt]s$/.test(specifier))
        return next(`${specifier}.ts`, context);
      throw error;
    }
  },
});
const { ASSETS } = await import(pathToFileURL(join(root, 'src', 'content', 'assets.ts')).href);

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory()
      ? walk(path)
      : [relative(publicDir, path).split(sep).join('/')];
  });
}

const errors = [];
const listed = new Map();
for (const file of ASSETS.files) {
  const paths = [
    file.url,
    file.data,
    file.normals,
    file.firstPerson?.url,
    file.firstPerson?.normals,
    ...Object.values(file.firstPerson?.facings ?? {}).flatMap((f) => [f.url, f.normals]),
    ...Object.values(file.hands ?? {}).flatMap((h) => [h.url, h.normals]),
  ];
  for (const path of paths.filter(Boolean)) listed.set(path, file);
  if (!ALLOWED.includes(file.licence?.name))
    errors.push(`${file.id}: licence "${file.licence?.name}" is not allowed.`);
  if (file.licence?.name === 'commercial' && !file.licence.notes)
    errors.push(`${file.id}: commercial licence needs a receipt reference in notes.`);
}
const onDisk = [...walk(join(publicDir, 'assets')), ...walk(join(publicDir, 'fonts'))].filter(
  (p) => !IGNORED.test(p),
);
for (const path of onDisk)
  if (!listed.has(path)) errors.push(`${path}: no licence entry in src/content/assets.ts.`);
for (const [path, file] of listed)
  if (!existsSync(join(publicDir, path)))
    errors.push(`${file.id}: listed file "${path}" does not exist.`);

// Sprite sheets: the frame size must tile the PNG, and every frame a sprite uses must exist in it.
const frameCounts = new Map();
/** A PNG's width and height, or undefined when the file is not a PNG. */
const pngSize = (path) => {
  const png = readFileSync(path);
  return png.toString('latin1', 12, 16) === 'IHDR'
    ? [png.readUInt32BE(16), png.readUInt32BE(20)]
    : undefined;
};
// Normal sheets: exactly half the colour sheet, so every frame lines up (spec: asset-pipeline / normal sheets).
for (const file of ASSETS.files) {
  if (!file.normals) continue;
  const [colour, normals] = [join(publicDir, file.url), join(publicDir, file.normals)];
  if (!existsSync(colour) || !existsSync(normals)) continue;
  const [a, b] = [pngSize(colour), pngSize(normals)];
  if (!a || !b || b[0] * 2 !== a[0] || b[1] * 2 !== a[1])
    errors.push(`${file.id}: normal sheet ${b?.join('x')} is not half of ${a?.join('x')}.`);
}
// Eye-level sheets: the top-down sheet's grid at twice the frame size, so frame counts match, with normals at half
// their size and a view to place them (spec: asset-pipeline / eye-level sheets, FF-1).
for (const file of ASSETS.files) {
  const fp = file.firstPerson;
  if (!fp) continue;
  const [colour, sheet, normals] = [file.url, fp.url, fp.normals].map((p) => join(publicDir, p));
  if (!existsSync(colour) || !existsSync(sheet) || !existsSync(normals)) continue;
  const [a, b, n] = [pngSize(colour), pngSize(sheet), pngSize(normals)];
  if (!a || !b || b[0] !== a[0] * 2 || b[1] !== a[1] * 2)
    errors.push(`${file.id}: eye-level sheet ${b?.join('x')} is not twice ${a?.join('x')}.`);
  if (fp.frameWidth !== file.frameWidth * 2 || fp.frameHeight !== file.frameHeight * 2)
    errors.push(
      `${file.id}: eye-level frames ${fp.frameWidth}x${fp.frameHeight} are not twice the sheet's.`,
    );
  if (!b || !n || n[0] * 2 !== b[0] || n[1] * 2 !== b[1])
    errors.push(
      `${file.id}: eye-level normal sheet ${n?.join('x')} is not half of ${b?.join('x')}.`,
    );
  if (!fp.view || fp.view.frame !== file.frameWidth)
    errors.push(
      `${file.id}: eye-level sheet has no view of a ${file.frameWidth} px frame (art/blender/eye-level.mjs).`,
    );
  // Its other facings: the same frames at the same size, normals at half (FF-1; render-all.mjs FP_FACING).
  for (const [facing, f] of Object.entries(fp.facings ?? {})) {
    const [turned, turnedNormals] = [f.url, f.normals].map((p) => join(publicDir, p));
    if (!existsSync(turned) || !existsSync(turnedNormals)) continue;
    const [t, tn] = [pngSize(turned), pngSize(turnedNormals)];
    if (!t || !b || t[0] !== b[0] || t[1] !== b[1])
      errors.push(`${file.id}: ${facing} eye-level sheet ${t?.join('x')} is not ${b?.join('x')}.`);
    if (!t || !tn || tn[0] * 2 !== t[0] || tn[1] * 2 !== t[1])
      errors.push(
        `${file.id}: ${facing} eye-level normal sheet ${tn?.join('x')} is not half of ${t?.join('x')}.`,
      );
    if (!f.view || f.view.frame !== file.frameWidth)
      errors.push(
        `${file.id}: ${facing} eye-level sheet has no view of a ${file.frameWidth} px frame.`,
      );
  }
}
// First person's hands: 16 frames each (the ready pose and the strike, art/blender/hands.py), normals at half the size
// (spec: asset-pipeline / hands sheets, FH-13).
const HANDS_FRAMES = 16;
for (const file of ASSETS.files)
  for (const [group, hands] of Object.entries(file.hands ?? {})) {
    const [sheet, normals] = [hands.url, hands.normals].map((p) => join(publicDir, p));
    if (!existsSync(sheet) || !existsSync(normals)) continue;
    const [a, n] = [pngSize(sheet), pngSize(normals)];
    const count = a ? (a[0] / hands.frameWidth) * (a[1] / hands.frameHeight) : 0;
    if (!a || a[0] % hands.frameWidth || a[1] % hands.frameHeight || count !== HANDS_FRAMES)
      errors.push(
        `${file.id}: hands sheet for ${group} is ${a?.join('x')}, not ${HANDS_FRAMES} frames of ${hands.frameWidth}x${hands.frameHeight}.`,
      );
    if (!a || !n || n[0] * 2 !== a[0] || n[1] * 2 !== a[1])
      errors.push(
        `${file.id}: hands normal sheet for ${group} ${n?.join('x')} is not half of ${a?.join('x')}.`,
      );
  }
for (const file of ASSETS.files) {
  const path = join(publicDir, file.url);
  if (file.type !== 'spritesheet' || !existsSync(path)) continue;
  const png = readFileSync(path);
  if (png.toString('latin1', 12, 16) !== 'IHDR') {
    errors.push(`${file.id}: "${file.url}" is not a PNG.`);
    continue;
  }
  const [width, height] = [png.readUInt32BE(16), png.readUInt32BE(20)];
  if (width % file.frameWidth || height % file.frameHeight)
    errors.push(
      `${file.id}: ${width}x${height} is not a grid of ${file.frameWidth}x${file.frameHeight} frames.`,
    );
  frameCounts.set(file.id, (width / file.frameWidth) * (height / file.frameHeight));
}
for (const [key, sprite] of Object.entries(ASSETS.sprites)) {
  const count = frameCounts.get(sprite.file);
  if (count === undefined) continue;
  const frames = [
    sprite.frame,
    sprite.portrait,
    ...Object.values(sprite.animations ?? {}).flatMap((a) => a.frames),
  ];
  const outside = frames.filter((f) => typeof f === 'number' && (f < 0 || f >= Math.floor(count)));
  if (outside.length)
    errors.push(
      `${key}: frames ${outside.join(', ')} are outside "${sprite.file}" (${count} frames).`,
    );
}

// The gods' gear (spec: asset-pipeline / character art): every body type has armour looks 1-3 and every weapon,
// and the layers have the frames of the run figures they are drawn over.
const gear = Object.keys(ASSETS.sprites)
  .map((key) => /^(armour|weapon)_(hero|heroine)_(.+)$/.exec(key))
  .filter(Boolean);
const bodies = new Set(gear.map((m) => m[2]));
const weapons = new Set(gear.filter((m) => m[1] === 'weapon').map((m) => m[3]));
for (const body of bodies)
  for (const layer of [
    ...['1', '2', '3'].map((look) => `armour_${body}_${look}`),
    ...[...weapons].map((weapon) => `weapon_${body}_${weapon}`),
  ])
    if (!ASSETS.sprites[layer]) errors.push(`${layer}: missing gear layer.`);
// First person's hands are complete (spec: asset-pipeline / hands sheets): every god's arms in every strike group,
// every weapon layer in its hand, so no god or weapon ever shows a missing arm.
const HANDS_GROUPS = ['thrust', 'chop', 'slash', 'cast', 'draw'];
const filesById = new Map(ASSETS.files.map((f) => [f.id, f]));
for (const key of Object.keys(ASSETS.sprites).filter((k) => k.endsWith('_body'))) {
  const hands = filesById.get(ASSETS.sprites[key].file)?.hands ?? {};
  for (const group of HANDS_GROUPS)
    if (!hands[group]) errors.push(`${key}: no hands sheet for ${group}.`);
}
for (const body of bodies)
  for (const weapon of weapons) {
    const file = filesById.get(ASSETS.sprites[`weapon_${body}_${weapon}`]?.file);
    if (file && Object.keys(file.hands ?? {}).length !== 1)
      errors.push(`weapon_${body}_${weapon}: needs one hands sheet, in its strike group.`);
  }
const figures = Object.keys(ASSETS.sprites).filter((key) => key.endsWith('_body'));
const figureFrames = frameCounts.get(ASSETS.sprites[figures[0]]?.file);
for (const key of [...figures, ...gear.map((m) => m[0])]) {
  const count = frameCounts.get(ASSETS.sprites[key].file);
  if (count !== undefined && figureFrames !== undefined && count !== figureFrames)
    errors.push(`${key}: ${count} frames, out of step with the run figures (${figureFrames}).`);
}

if (errors.length) {
  console.error(`Asset check failed:\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log(`Asset check passed: ${onDisk.length} external file(s), all licensed.`);
