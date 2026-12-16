# Art Direction

How OLYMPUS UNBOUND should look and feel. Applies to code-drawn art (`client/src/engine/art/`), external packs (`client/src/content/assets.ts`), effects and UI. Decisions D9, D12–D15 in [decisions.md](decisions.md).

## Mood

**Mythology at night, after the fall.** Sacred places overrun, lit by fire, moonlight and lightning. Grim and weighty rather than cute; heroic light against cold darkness. We take inspiration from the _mood_ of gothic action-RPGs and classical myth — never from any specific game's layouts, icons, fonts or assets (see "Originality").

## Light and colour

| Element    | Rule                                                                                                             |
| ---------- | ---------------------------------------------------------------------------------------------------------------- |
| Ambient    | Cold moonlight (realm `atmosphere.ambient`), never darker than 30% brightness                                    |
| Hero light | Warm white, the brightest thing on screen; Zeus carries it                                                       |
| Fire       | Braziers, burning, gate fires: orange `#ff9a4a`, flickering                                                      |
| Lightning  | Cold white-blue `#dcefff`, the only thing that may flash the whole view                                          |
| Corruption | Sickly green `#9cff6a` in the eyes and cracks of corrupted creatures; beasts have ember-red eyes                 |
| Palette    | Desaturated earth, moss and stone; gold reserved for the divine and for rewards; blood red for health and danger |

**Shaped by light** (Medium and High): gods with their gear, allies, companions, the merchant, elites and bosses are shaded by the lights near them through normal sheets rendered beside their colour sheets (code-drawn figures get a soft rounded "pillow" from their outline). Ordinary monsters stay flat in the top-down view, where a horde would cost too much; in first person every figure is shaded. The values, the same in both views:

| Light               | Value                                                                                                                                                |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Floor               | A face turned away from every light keeps 85% of its colour; a face turned to one gets up to about 115%                                              |
| Lights              | The frame's strongest lights (6 at Medium, 9 at High in top-down) at 30% of their light-map intensity, standing 0.3 of their radius above the ground |
| Moon                | The realm's ambient colour at full brightness, 30%, low from the upper left: the cold rim on the lit edge                                            |
| Stone relief (High) | Slabs, cobbles and cracks catch 50% of each light on the faces turned to it; flat ground and faces turned away are never darkened                    |

Pickups, missiles, telegraphs and props are never shaded (D13).

**Shadows** fall away from the strongest large light near a figure (a god's light, a brazier, an elite, a strike), or toward the lower right under the moon, as the figure's own outline squashed on the ground (Medium and High; Low keeps a round shadow). Passing missiles cast none, so shadows do not swing.

**Battle marks**: strikes and fire leave scorches, kills leave a stain in a dulled tone of the creature's colour, and elites and bosses crack the ground. They are grey shapes tinted dark, fade after 30 seconds of play and never cover a telegraph, a pickup or a figure. **Ground clutter** (leaves, shards, bones, cinders, shells, reeds) is muted ground detail, dimmer and duller than any pickup.

Darkness is a light map multiplied over the world; anything that must be read in combat (telegraphs, enemy arrows, pickups, the player marker, enemy figures) is drawn **above** it. Bloom only catches what is already bright.

## Forms and materials

- **Top-down with a 3/4 tilt**, light from the upper left, figures facing right (the view flips them).
- **Silhouettes first**: every creature must read at 32 px by outline alone. Dark outline (`rgba(8,6,10,.85)`), a thin cold rim light on the lit edge (the moon, through the normal sheets).
- **Materials**: weathered marble, oxidised bronze, dark iron, bone, worn cloth, matted fur. Avoid clean, saturated plastic colours.
- **Scale**: swarm < common < tank < elite (×1.5) < boss. Bosses own the screen.
- **Motion** (code-drawn): a small bob and lean while moving; packs supply idle/walk/attack/death animations. Rendered sheets carry an in-between pose after every source frame, played at twice the rate (`art/blender/README.md`). The god swings when the ability fires, leans into a dash and is pushed back a few pixels by a blow (drawing only). A boss in its last phase glows through in embers, its eyes burn and it sheds embers.

## First person

The optional first-person view (D24) keeps the same art: figures are the top-down sprites standing upright and turned to the viewer, at their top-down size, on the realm's painted ground.

- **Darkness closes in** with distance in the realm's ambient colour, and the world ends at the draw distance in the haze at the horizon's foot. What the player must react to keeps the D13 rule: telegraphs, enemy missiles and pickups are never darkened by distance, and monsters in the god's light keep a minimum brightness.
- **The horizon** is drawn in code, original silhouettes seeded by the realm's id (`engine/phaser/first-person/skyline.ts`), coloured only from the realm's own atmosphere: the glow at the horizon from its particle colour, the far ranges fading from that glow toward the dark (aerial perspective), moonlight on the slopes. Each realm names its great sight and life in `atmosphere.skyline`.
- **Calm, not busy:** the horizon moves slowly (drifting clouds and fog, twinkling, flickering fires, wisps); only lightning may flash it. It is always drawn behind the world, never over a monster.
- **Figures up close:**
  - At Medium and High, figures' outlines are smoothed (multisampling).
  - Monsters with an eye-level sheet are drawn from it. It is rendered from the same model, from 10° above the ground and turned toward the viewer, at twice the top-down detail and with no shadow baked in. So a monster stands upright and faces the god instead of looking hunched.
  - Low and the top-down view keep the isometric sheets.
- **Solid props:** columns, statues, steles, rocks, trees, altars, braziers, walls and pots stand as low-poly solid shapes built in code from recipes beside their top-down art (`engine/art/models.ts`), in the art's own colours, flat-shaded like the Blender figures. They are lit from above and from the moon's side, so their faces read at every quality, and by the fires near them; fire and lamplight in them glow. Landmarks and small decorations stay pictures.
- **The god's hands:** the god's own arms and held weapon, rendered from the same models (`art/blender/hands.py`), are posed for the eyes rather than taken from the top-down animations, which hang the hands below the view. At rest they sit low beside the centre, the weapon leaning forward so its head is small and the crosshair stays clear; a strike may cross the centre. They carry the god's skin and the evolved weapon's glow, are lit by the lights near the god (shaded by their normal sheets at Medium and High), and are graded like the world but never bloom or darken with distance.
- **Glow and colour:** at Medium and High, what is brighter than 0.8 (lightning, fire, sparks, glowing missiles, lit braziers) glows past its edges, as a soft halo. That is a little higher than top-down's 0.7, so a monster flashing white at the eye does not bloom into a blot. At every quality the picture is graded like the top-down view (saturation −0.22, contrast +0.12) and darkened at the edges by the same vignette. Warnings and enemy missiles are drawn after the glow is taken: they never bloom (D13).

## UI

Carved night stone panels in forged iron frames with worn gold-leaf inlays (`public/ui/frame.svg`, `divider.svg`, `stone.svg`); gold lettering in an inscriptional serif; blood-red only for health, danger and destructive actions. Health is a crystal **orb of blood** on a bronze tripod and stamina its twin **orb of golden ichor**, at the two ends of a bronze frieze with a Greek key border (a Diablo-like layout in Greek dress); the ability lives in an iron slot with a cooldown sweep; gods not played at this screen are round coin medallions in their seat colour; the boss is in a banner. Text keeps ≥ 4.5:1 contrast (tested via `src/app/shared/ui-palette.ts`). The HUD stays at the edges; the centre belongs to the fight.

## Typography

Display: an inscriptional serif — Cinzel (SIL Open Font License, bundled in `client/public/fonts/cinzel/`, see [content.md](content.md)); fallback stack `Trajan Pro, Palatino Linotype, Book Antiqua, Georgia, serif`. Narration and flavour: italic serif. Numbers and body: system sans.

## Packs: what fits

- **One source and render setup for all characters** (D15): new characters are rendered in `art/blender/` from the Flare models with Flare's camera and sun, so they match the cast. Monsters come from Greek myth; gods must read as gods (attributes, gold, light), not as generic warriors.
- Top-down or 3/4 (isometric pre-rendered sprites in 8 directions also work; the right-facing frames are used).
- Dark fantasy palette, readable silhouettes, idle/walk/attack/death animations, ideally ≥ 64 px per character.
- Licence on the allow-list (CC0, CC-BY, CC-BY-SA, OFL, or a commercial licence with a receipt). No "non-commercial" or unclear-licence art, no AI-generated art of unknown provenance.

## Originality

Allowed references: the genre's mood, lighting, palettes and material language; classical mythology and its iconography. Not allowed: copying or closely imitating any game's UI layouts, icons, fonts, character designs, sprites, textures, sounds or music. When in doubt, design it differently.
