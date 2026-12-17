import { afterEach, describe, expect, it, vi } from 'vitest';
import { MouseLook } from './mouse-look';
import { MOUSE_TURN, newLook, START_YAW } from './view-math';

/** jsdom has no pointer lock: the test plays the browser's part. */
function hold(element: Element | null): void {
  Object.defineProperty(document, 'pointerLockElement', { value: element, configurable: true });
  document.dispatchEvent(new Event('pointerlockchange'));
}

const move = (movementX: number, movementY = 0) => {
  const event = new MouseEvent('mousemove');
  Object.defineProperties(event, {
    movementX: { value: movementX },
    movementY: { value: movementY },
  });
  document.dispatchEvent(event);
};

describe('mouse look (spec: first-person-view / first-person controls)', () => {
  afterEach(() => hold(null));

  it('FP-12: asks to hold the pointer on a click, then turns with the mouse by the look speed', () => {
    const element = document.createElement('canvas');
    const request = vi.fn();
    element.requestPointerLock = request;
    const look = newLook();
    const mouse = new MouseLook(element, look, () => undefined);
    move(100);
    expect(look.yaw).toBe(START_YAW); // not held: the mouse is free

    element.click();
    expect(request).toHaveBeenCalledTimes(1);
    hold(element);
    move(100);
    expect(look.yaw).toBeCloseTo(START_YAW + 100 * MOUSE_TURN, 6);
    mouse.speed = 2;
    move(-50, -40);
    expect(look.yaw).toBeCloseTo(START_YAW, 6);
    expect(look.pitch).toBeCloseTo(40 * MOUSE_TURN * 2, 6);
    mouse.destroy();
  });

  it('FP-14: reports when the player lets go, but not when the game lets go', () => {
    const element = document.createElement('canvas');
    element.requestPointerLock = vi.fn();
    const released = vi.fn();
    const mouse = new MouseLook(element, newLook(), released);
    hold(element);
    hold(null);
    expect(released).toHaveBeenCalledTimes(1);

    document.exitPointerLock = vi.fn(() => hold(null));
    hold(element);
    mouse.release();
    expect(released).toHaveBeenCalledTimes(1);
    mouse.destroy();
  });

  it('does not turn or take the pointer while disabled (a menu is open)', () => {
    const element = document.createElement('canvas');
    const request = vi.fn();
    element.requestPointerLock = request;
    const look = newLook();
    const mouse = new MouseLook(element, look, () => undefined);
    mouse.enabled = false;
    element.click();
    expect(request).not.toHaveBeenCalled();
    hold(element);
    move(80);
    expect(look.yaw).toBe(START_YAW);
    mouse.destroy();
  });
});

describe('the mouse comes back (spec: first-person-view / first-person controls)', () => {
  afterEach(() => hold(null));

  const setup = () => {
    const element = document.createElement('canvas');
    const request = vi.fn(() => hold(element));
    element.requestPointerLock = request as unknown as HTMLCanvasElement['requestPointerLock'];
    document.exitPointerLock = vi.fn(() => hold(null));
    const released = vi.fn();
    const mouse = new MouseLook(element, newLook(), released);
    return { element, request, released, mouse };
  };

  it('FP-51: a menu lets go, and resuming play takes the pointer back without a click', () => {
    const { element, request, mouse } = setup();
    element.click();
    expect(mouse.held).toBe(true);
    // A level-up: the scene lets go and turns the mouse off, frame after frame.
    mouse.release();
    mouse.enabled = false;
    mouse.release();
    mouse.enabled = false;
    expect(mouse.held).toBe(false);
    expect(request).toHaveBeenCalledTimes(1);
    // The upgrade is chosen: play resumes.
    mouse.enabled = true;
    expect(request).toHaveBeenCalledTimes(2);
    expect(mouse.held).toBe(true);
    // Only once: later frames ask nothing more.
    mouse.enabled = true;
    expect(request).toHaveBeenCalledTimes(2);
    mouse.destroy();
  });

  it('FP-52: let go by the player (Escape), Resume takes it back', () => {
    const { element, request, released, mouse } = setup();
    element.click();
    hold(null); // Escape: the browser lets go
    expect(released).toHaveBeenCalledTimes(1);
    mouse.enabled = false; // paused
    mouse.enabled = true; // Resume
    expect(request).toHaveBeenCalledTimes(2);
    expect(mouse.held).toBe(true);
    mouse.destroy();
  });

  it('FP-53: a refused request leaves the pointer free, and a click still takes it', () => {
    const { element, mouse } = setup();
    const refused = vi.fn(() => Promise.reject(new Error('NotAllowedError')));
    element.click();
    mouse.release();
    mouse.enabled = false;
    element.requestPointerLock = refused as unknown as HTMLCanvasElement['requestPointerLock'];
    mouse.enabled = true;
    expect(refused).toHaveBeenCalledTimes(1);
    expect(mouse.held).toBe(false);
    element.requestPointerLock = vi.fn(() =>
      hold(element),
    ) as unknown as HTMLCanvasElement['requestPointerLock'];
    element.click();
    expect(mouse.held).toBe(true);
    mouse.destroy();
  });

  it('FP-49: hidden (top-down) and shown again during play, the view takes the pointer back', () => {
    const { request, mouse } = setup();
    mouse.hidden();
    expect(request).not.toHaveBeenCalled();
    mouse.enabled = true; // shown during play: the scene turns the mouse on
    expect(request).toHaveBeenCalledTimes(1);
    expect(mouse.held).toBe(true);
    mouse.destroy();
  });

  it('nothing is taken back before the pointer was ever lost', () => {
    const { request, mouse } = setup();
    mouse.enabled = false;
    mouse.enabled = true;
    expect(request).not.toHaveBeenCalled();
    mouse.destroy();
  });
});
