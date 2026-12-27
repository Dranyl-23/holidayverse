import { describe, expect, it } from 'vitest';
import { InputManager } from '@/world/controls/InputManager';

describe('InputManager', () => {
  it('normalizes diagonal WASD movement and clamps magnitude to <= 1', () => {
    const canvas = document.createElement('canvas');
    const input = new InputManager();
    input.attach(canvas);

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD' }));

    const sample = input.sampleFrame();
    expect(sample.moveX).toBeGreaterThan(0);
    expect(sample.moveY).toBeGreaterThan(0);
    expect(Math.hypot(sample.moveX, sample.moveY)).toBeCloseTo(1, 5);

    input.dispose();
  });

  it('clears all held movement immediately on window blur to prevent stuck walking', () => {
    const canvas = document.createElement('canvas');
    const input = new InputManager();
    input.attach(canvas);

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    input.setVirtualJoystick(0.5, 0.8);
    expect(input.sampleFrame().moveY).toBeGreaterThan(0);

    window.dispatchEvent(new Event('blur'));
    const afterBlur = input.sampleFrame();
    expect(afterBlur.moveX).toBe(0);
    expect(afterBlur.moveY).toBe(0);

    input.dispose();
  });

  it('locks movement and consumes one-shot edge triggers cleanly', () => {
    const canvas = document.createElement('canvas');
    const input = new InputManager();
    input.attach(canvas);

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));

    const first = input.sampleFrame();
    expect(first.interactPressed).toBe(true);
    expect(first.jumpPressed).toBe(true);

    const second = input.sampleFrame();
    expect(second.interactPressed).toBe(false);
    expect(second.jumpPressed).toBe(false);

    // Locking clears movement while still permitting Escape
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    input.setLocked(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));

    const lockedSample = input.sampleFrame();
    expect(lockedSample.moveY).toBe(0);
    expect(lockedSample.pausePressed).toBe(true);

    input.dispose();
  });

  it('remaps pointer look deltas cleanly when canvas is CSS-rotated 90deg for mobile landscape fullscreen', () => {
    const canvas = document.createElement('canvas');
    const input = new InputManager();
    input.attach(canvas);
    input.setRotated90(true);

    // Drag downward in portrait screen coords (+clientY) = rightward look in 90deg CW rotated landscape
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', { pointerType: 'mouse', button: 0, clientX: 100, clientY: 100 }),
    );
    window.dispatchEvent(
      new PointerEvent('pointermove', { pointerType: 'mouse', clientX: 100, clientY: 200 }),
    );
    window.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'mouse' }));

    const sample = input.sampleFrame();
    expect(sample.lookX).toBeLessThan(0);
    expect(sample.lookY).toBeCloseTo(0, 5);

    input.dispose();
  });

  it('activates virtual sprint from outer mobile thumbstick ring and clears cleanly on blur', () => {
    const canvas = document.createElement('canvas');
    const input = new InputManager();
    input.attach(canvas);

    input.setVirtualJoystick(0, 0.95, true);
    const sprinting = input.sampleFrame();
    expect(sprinting.moveY).toBeGreaterThan(0.9);
    expect(sprinting.sprintHeld).toBe(true);

    window.dispatchEvent(new Event('blur'));
    const cleared = input.sampleFrame();
    expect(cleared.moveY).toBe(0);
    expect(cleared.sprintHeld).toBe(false);

    input.dispose();
  });

  it('rotates camera on both left-click and right-click PC mouse drag and stops cleanly on release', () => {
    const canvas = document.createElement('canvas');
    const input = new InputManager();
    input.attach(canvas);

    // Left-click drag
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', { pointerType: 'mouse', button: 0, clientX: 200, clientY: 150 }),
    );
    window.dispatchEvent(
      new PointerEvent('pointermove', { pointerType: 'mouse', clientX: 280, clientY: 120 }),
    );
    window.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'mouse', button: 0 }));

    const leftSample = input.sampleFrame();
    expect(leftSample.lookX).toBeLessThan(0);
    expect(leftSample.lookY).toBeGreaterThan(0);

    // Right-click drag
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', { pointerType: 'mouse', button: 2, clientX: 280, clientY: 120 }),
    );
    window.dispatchEvent(
      new PointerEvent('pointermove', { pointerType: 'mouse', clientX: 210, clientY: 165 }),
    );
    window.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'mouse', button: 2 }));

    const rightSample = input.sampleFrame();
    expect(rightSample.lookX).toBeGreaterThan(0);
    expect(rightSample.lookY).toBeLessThan(0);

    // Subsequent mouse move without held button produces zero look delta
    window.dispatchEvent(
      new PointerEvent('pointermove', { pointerType: 'mouse', clientX: 400, clientY: 300 }),
    );
    const idleSample = input.sampleFrame();
    expect(idleSample.lookX).toBe(0);
    expect(idleSample.lookY).toBe(0);

    input.dispose();
  });

  it('ignores mouse drags while locked during scene loading and clamps sudden pointer jump spikes', () => {
    const canvas = document.createElement('canvas');
    const input = new InputManager();
    input.attach(canvas);

    // Locked during async boot: dragging across canvas must NOT queue look rotation
    input.setLocked(true);
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', { pointerType: 'mouse', button: 0, clientX: 100, clientY: 100 }),
    );
    window.dispatchEvent(
      new PointerEvent('pointermove', { pointerType: 'mouse', clientX: 450, clientY: 100 }),
    );
    window.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'mouse', button: 0 }));

    input.setLocked(false);
    const afterBoot = input.sampleFrame();
    expect(afterBoot.lookX).toBe(0);
    expect(afterBoot.lookY).toBe(0);

    // Single massive OS/trackpad jump spike (600px) is clamped cleanly (< 0.5 rad, never snaps 90 deg)
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', { pointerType: 'mouse', button: 0, clientX: 100, clientY: 100 }),
    );
    window.dispatchEvent(
      new PointerEvent('pointermove', { pointerType: 'mouse', clientX: 700, clientY: 100 }),
    );
    window.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'mouse', button: 0 }));

    const clampedSample = input.sampleFrame();
    expect(Math.abs(clampedSample.lookX)).toBeLessThanOrEqual(90 * 0.0054 + 0.0001);

    input.dispose();
  });
});
