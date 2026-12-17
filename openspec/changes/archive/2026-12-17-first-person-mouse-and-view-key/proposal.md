## Why

The owner found two snags playing in first person. Choosing an upgrade (or closing any menu) leaves the mouse free, so every level-up costs an extra click into the game before the view turns again. And switching between first person and top-down takes a trip through the pause menu's settings; a key would make it a moment's choice.

## What Changes

- When a menu that let go of the mouse closes and play resumes (an upgrade chosen, the shop left, the pause menu resumed), first person takes the mouse back by itself, without a click. The choice itself (a click or a key) is what lets the browser hold the pointer again.
- **V** switches the view between first person and top-down during a run, where first person is offered (keyboard, one player at the screen). It changes the saved View setting, as the settings do. Switching into first person by key takes the mouse at once.
- The help text and the controls table name the key.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `first-person-view`: "Choosing the view" gains the V key; "First-person controls" keeps the mouse across menus.

## Impact

- `engine/phaser/first-person/mouse-look.ts`: remembers that it let go of the mouse and takes it back when play resumes or the view comes back.
- `engine/phaser/first-person/first-person-view.ts`: showing the view takes the mouse back.
- `app/features/game/play-screen.ts`: V toggles the View setting.
- Docs: `docs/gameplay.md` controls.
- No rules, saves or server changes.
