import { LookState, MOUSE_TURN, turn } from './view-math';

/**
 * Mouse look for the first-person view (spec: first-person-view / first-person controls): a click on the view holds
 * the pointer (pointer lock); while held, moving the mouse turns the view by the Look speed. Losing the hold while
 * playing (Escape, another window) is reported, so the scene can pause a solo run. A hold lost to a menu or to the
 * player is taken back once when turning is enabled again (play resumes after a choice or Resume, or the view is shown
 * again during play): the choice that resumed play is the click or key press the browser asks for (spec: FP-51, FP-52).
 */
export class MouseLook {
  /** Look speed, from the settings. */
  speed = 1;
  private on = true;
  private wasHeld = false;
  /** The hold was lost (or the view hidden): take it back when turning is enabled again. */
  private regain = false;
  private readonly onClick = () => {
    if (this.on && this.pointer) this.take();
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
    if (this.wasHeld && !held) {
      this.regain = true;
      this.onRelease();
    }
    this.wasHeld = held;
  };

  constructor(
    private readonly element: HTMLElement,
    private readonly look: LookState,
    private readonly onRelease: () => void,
    /** False on a touch device: a tap is not a request to hold the pointer (spec: FP-62). */
    private readonly pointer = true,
  ) {
    element.addEventListener('click', this.onClick);
    document.addEventListener('mousemove', this.onMove);
    document.addEventListener('pointerlockchange', this.onChange);
  }

  /** Whether mouse moves turn the view (off while a menu is open). Turned back on, it takes back a hold it lost. */
  get enabled(): boolean {
    return this.on;
  }

  set enabled(on: boolean) {
    if (on && !this.on && this.regain && this.pointer) this.take();
    this.on = on;
  }

  /**
   * The view was hidden: let go and stop turning, so showing it again during play (a key) takes the pointer back as
   * turning is enabled, and showing it from a menu takes it only when play resumes.
   */
  hidden(): void {
    this.release();
    this.on = false;
    this.regain = true;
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
      this.regain = true;
      document.exitPointerLock?.();
    }
  }

  /** Asks the browser to hold the pointer, once; without a click or key press just before, it refuses. */
  private take(): void {
    this.regain = false;
    if (this.held) return;
    // Some browsers return a promise that rejects when the request is refused (too soon after a release).
    const request = this.element.requestPointerLock?.() as Promise<void> | undefined;
    void request?.catch?.(() => undefined);
  }

  destroy(): void {
    this.release();
    this.element.removeEventListener('click', this.onClick);
    document.removeEventListener('mousemove', this.onMove);
    document.removeEventListener('pointerlockchange', this.onChange);
  }
}
