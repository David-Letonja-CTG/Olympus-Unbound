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
