import { LookState, MOUSE_TURN, turn } from './view-math';

/**
 * Mouse look for the first-person view (spec: first-person-view / first-person controls): a click on the view holds
 * the pointer (pointer lock); while held, moving the mouse turns the view by the Look speed. Losing the hold while
 * playing (Escape, another window) is reported, so the scene can pause a solo run.
 */
export class MouseLook {
  /** Look speed, from the settings. */
  speed = 1;
  /** Whether mouse moves turn the view (off while a menu is open). */
  enabled = true;
  private wasHeld = false;
  private readonly onClick = () => {
    if (!this.enabled || this.held) return;
    // Some browsers return a promise that rejects when the request is refused (too soon after a release).
    const request = this.element.requestPointerLock?.() as Promise<void> | undefined;
    void request?.catch?.(() => undefined);
  };
  private readonly onMove = (event: MouseEvent) => {
    if (!this.held || !this.enabled) return;
    turn(
      this.look,
      event.movementX * MOUSE_TURN * this.speed,
      -event.movementY * MOUSE_TURN * this.speed,
    );
  };
  private readonly onChange = () => {
    const held = this.held;
    if (this.wasHeld && !held) this.onRelease();
    this.wasHeld = held;
  };

  constructor(
    private readonly element: HTMLElement,
    private readonly look: LookState,
    private readonly onRelease: () => void,
  ) {
    element.addEventListener('click', this.onClick);
    document.addEventListener('mousemove', this.onMove);
    document.addEventListener('pointerlockchange', this.onChange);
  }

  /** The pointer is held by the view. */
  get held(): boolean {
    return document.pointerLockElement === this.element;
  }

  /** Lets the pointer go (a menu opened, the view switched to top-down). */
  release(): void {
    if (this.held) {
      // Not the player's doing: no pause for it.
      this.wasHeld = false;
      document.exitPointerLock?.();
    }
  }

  destroy(): void {
    this.release();
    this.element.removeEventListener('click', this.onClick);
    document.removeEventListener('mousemove', this.onMove);
    document.removeEventListener('pointerlockchange', this.onChange);
  }
}
