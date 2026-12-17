## 1. Mouse

- [x] 1.1 `MouseLook` takes the pointer back when turning is enabled again after it was lost
- [x] 1.2 Showing the first-person view takes the pointer back
- [x] 1.3 Unit tests

## 2. View key

- [x] 2.1 V toggles the View setting in a run where first person is offered
- [x] 2.2 Unit test; e2e step; docs (controls tables); the click hint names V

## 3. Check

- [x] 3.1 Play: choose an upgrade in first person and turn with the mouse without a click; V switches both ways (in a visible Chromium: after the last of 4 upgrades by click and 2 by key the mouse was held; Resume after Escape held it; V went top-down and back, holding it again; headless Chromium never grants the lock)
- [x] 3.2 Full check, e2e, validate; PR; archive; merge; release (PR #105 green; released with the turning bosses and gods as v0.24.1)
