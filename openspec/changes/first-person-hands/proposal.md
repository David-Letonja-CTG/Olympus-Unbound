# Proposal

## Why

On 2026-12-16, while playing first person, the owner asked to see their god's hands and weapon, animated as they walk. Today first person shows no part of the god (spec: first-person view / the first-person camera, "The god's own figure SHALL NOT be drawn"):

- Nothing on screen shows which weapon the god holds, or that it is fighting. The weapons fire on their own (auto-aim), so the only sign of an attack is the missile or sweep.
- Walking has no sense of a body: the view glides.

The owner chose the first of two ways to make them (2026-12-16): **hands rendered in Blender**, from the same models as the god's run figure (D15). A real 3D model would need a model loader, exports and animation work, and a larger download.

**Playable outcome:** in first person the player sees their god's arms and its strongest weapon in the lower right of the screen:

- the arms and weapon sway and bob as the god walks;
- they strike with the weapon's own motion when it attacks or the ability fires;
- they jolt on a dash or a hit;
- they wear the god's armour look and skin, and the weapon's evolution glow, as the run figure does in top-down.

## What Changes

Two steps (two pull requests):

1. **Hands for one god, end to end.**
   - **Blender:** a **hands render** from the god's eyes in `flare_render.py`:
     - the camera at the head, looking along the figure's facing, with first person's field of view;
     - the idle stance and one strike per kind of weapon: the swing for staffs, spears, the hammer, the scythe and the sword; the cast for the wand and the rod; the shot for the bow;
     - normals from the same render.
   - **Layers:** the hands are made of the same three layers as the god's run figure (spec: god-appearance): the god's empty-handed arms, the armour look tinted by the armour's colour, and the held weapon.
   - **Drawing:** first person draws them in front of the world, in the lower right of the screen.
     - Code adds sway and bob with walking, a lag as the view turns, a jolt on a dash or a hit, and lowers them while the god is fallen.
     - The strike plays when the held weapon attacks or the ability fires.
   - **Strikes:** the simulation counts the held weapon's attacks for drawing only, as it counts ability casts, so a room's guests see their own strikes. The room snapshot carries the count.
   - Zeus with the thunder spear proves the path end to end.
2. **Every god and weapon.**
   - The other three gods' arms, the heroine's armour looks, and all 10 weapons on both bodies.
   - The evolution glow on the weapon, and skins recolouring the arms.
   - Download, memory and frame time measured; docs and pictures updated.

**Not in this change (non-goals):**

- **Other players' hands.** Other gods in rooms are drawn as they are today.
- **A setting to hide the hands.** The existing Screen shake setting holds them still instead (no bob, sway or jolt).
- **Hands in top-down,** which already shows the whole figure.
- **New rules.** Nothing about aim, attack timing or damage changes; the strike is drawing only.
- **A 3D model** of the hands or weapon (the option the owner did not choose).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `first-person-view`: new requirements for the god's hands and weapon in first person: what is shown and where, how they move, the strike, and what happens while they load. The camera requirement no longer says the god is never drawn: its figure still isn't, but its hands are.
- `asset-pipeline`: a new requirement for hands sheets (rendering, layers, manifest, check, loading).
- `installable-app`: the hands sheets are kept once used, like the eye-level sheets, not downloaded in advance.

## Impact

- **Decisions:**
  - D24 (first person draws the same figures) gains the hands: rendered from the same models (D15), drawn only in first person.
  - D16 (host-authoritative rooms): the snapshot carries one more byte per god, a drawing-only counter. The snapshot format goes from 11 to 12.
- **Simulation:** a per-god strike counter, wrapping at 256 (`casts` today). Rules never read it; it does not change determinism (D5).
- **Blender pipeline** (`art/blender/`):
  - a `VIEW=hands` camera in `flare_render.py`;
  - a hands pass in `render-all.mjs`;
  - per-kind strike frames;
  - about 30 sheets: 4 gods' arms, 6 armour looks, and 20 weapons. Rendering them takes about 1–2 hours.
- **Asset manifest and check:** hands entries on the gods' and gear files; `assets:check` checks the sheets and their normals.
- **First-person view** (`engine/phaser/first-person/`): a hands layer drawn after the world and before the screen effects, lit by the lights at the god and the realm's ambient (normals at Medium and High).
- **Download:** first person loads the god's arms, its armour look and its held weapon only, a few MB. The service worker keeps them once used.
- **Performance:** one to three textured quads a frame; measured in a full horde in first person at Low, Medium and High.
- **Unchanged:** top-down, saves, rules, and every other figure in first person.
