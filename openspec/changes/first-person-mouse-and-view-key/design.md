## Context

`MouseLook` holds the pointer (pointer lock) after a click on the view. The arena scene lets go of it whenever play stops (pause, level-up, shop) and disables mouse turning until play resumes; nothing took it back, so the player had to click into the game again. Browsers grant pointer lock only during a user activation (a click or key press, for a few seconds), and refuse it for about a second after the player themself left it with Escape.

## Goals / Non-Goals

**Goals:** the mouse comes back by itself after a menu; a key switches the view.

**Non-Goals:** a gamepad button for the view (the gamepad has no mouse to lose, and its buttons are taken); rebinding keys.

## Decisions

- **Take the mouse back on resume.** `MouseLook` remembers that the hold was lost (let go by the game for a menu, or by the player with Escape or another window) and, when mouse turning is enabled again, requests the lock once. Resuming always follows a click or a key press on the menu (choosing an upgrade, Resume), so the request falls inside that activation. A refused request (no activation, too soon after Escape) is caught and the click hint stays, as before.
- **Showing the view takes it back too.** Showing first person arms the same take-back: shown during play (the V key, itself an activation), it requests the lock at once; shown from the pause menu's settings, it takes the mouse when Resume is chosen.
- **V lives in the play screen.** The view is a saved setting owned by Angular (`Progression.updateSettings`), and settings already flow to the running session. V is offered only where first person is (no touch, one player at the screen), ignores key repeat, and does nothing over the end screen.

## Risks / Trade-offs

- A browser may refuse the request (activation expired after a long menu, Escape just pressed): then the old behaviour holds, a click takes the mouse.
- Taking the mouse when a player expected it free: only after they chose to resume play in first person, where the mouse turns the view.
