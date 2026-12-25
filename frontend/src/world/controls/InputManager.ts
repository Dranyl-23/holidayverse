import { createNeutralInputState, type PlayerInputState } from '@/contracts';

const MOVE_KEYS = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ShiftLeft',
  'ShiftRight',
  'Space',
  'KeyE',
  'Escape',
]);

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

/**
 * Normalizes desktop keyboard/mouse and mobile virtual joystick/touch inputs
 * into a single PlayerInputState contract. Automatically clears held movement
 * on window blur, visibility change, or control lock to eliminate stuck motion.
 */
export class InputManager {
  private readonly heldKeys = new Set<string>();
  private readonly listeners: Array<() => void> = [];

  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private virtualSprint = false;
  private pendingLookX = 0;
  private pendingLookY = 0;
  private jumpQueued = false;
  private interactQueued = false;
  private pauseQueued = false;
  private controlsLocked = false;
  private rotated90 = false;

  private isMouseDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;

  attach(canvas: HTMLElement): void {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (isEditableTarget(ev.target)) return;

      if (ev.code === 'Escape') {
        this.pauseQueued = true;
        return;
      }

      if (this.controlsLocked) return;

      if (MOVE_KEYS.has(ev.code) && (ev.code === 'Space' || ev.code.startsWith('Arrow'))) {
        ev.preventDefault();
      }

      if (!ev.repeat) {
        if (ev.code === 'Space') this.jumpQueued = true;
        if (ev.code === 'KeyE') this.interactQueued = true;
      }

      this.heldKeys.add(ev.code);
    };

    const onKeyUp = (ev: KeyboardEvent) => {
      this.heldKeys.delete(ev.code);
    };

    const onPointerDown = (ev: PointerEvent) => {
      if (this.controlsLocked) return;
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      if (ev.pointerType !== 'mouse') return; // Mobile look is handled by dedicated touch zone
      this.isMouseDragging = true;
      this.lastMouseX = ev.clientX;
      this.lastMouseY = ev.clientY;
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (this.controlsLocked) return;

      if (document.pointerLockElement === canvas) {
        this.pendingLookX -= ev.movementX * 0.0032;
        this.pendingLookY -= ev.movementY * 0.0026;
        return;
      }

      if (!this.isMouseDragging || ev.pointerType !== 'mouse') return;
      const rawDx = ev.clientX - this.lastMouseX;
      const rawDy = ev.clientY - this.lastMouseY;
      this.lastMouseX = ev.clientX;
      this.lastMouseY = ev.clientY;
      // When the viewport is CSS-rotated 90deg clockwise on mobile portrait, remap screen deltas into landscape axes
      const dx = this.rotated90 ? rawDy : rawDx;
      const dy = this.rotated90 ? -rawDx : rawDy;
      this.pendingLookX -= dx * 0.0046;
      this.pendingLookY -= dy * 0.0036;
    };

    const onPointerUp = () => {
      this.isMouseDragging = false;
    };

    const onFocusLoss = () => {
      this.clearHeldInputs();
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        this.clearHeldInputs();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onFocusLoss);
    document.addEventListener('visibilitychange', onVisibilityChange);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    this.listeners.push(
      () => window.removeEventListener('keydown', onKeyDown),
      () => window.removeEventListener('keyup', onKeyUp),
      () => window.removeEventListener('blur', onFocusLoss),
      () => document.removeEventListener('visibilitychange', onVisibilityChange),
      () => canvas.removeEventListener('pointerdown', onPointerDown),
      () => window.removeEventListener('pointermove', onPointerMove),
      () => window.removeEventListener('pointerup', onPointerUp),
    );
  }

  setLocked(locked: boolean): void {
    this.controlsLocked = locked;
    if (locked) {
      this.clearHeldInputs();
    }
  }

  setRotated90(rotated: boolean): void {
    this.rotated90 = rotated;
  }

  clearPauseQueue(): void {
    this.pauseQueued = false;
  }

  isLocked(): boolean {
    return this.controlsLocked;
  }

  setVirtualJoystick(x: number, y: number, sprint = false): void {
    if (this.controlsLocked) {
      this.virtualMoveX = 0;
      this.virtualMoveY = 0;
      this.virtualSprint = false;
      return;
    }
    const clampedX = Math.max(-1, Math.min(1, x));
    const clampedY = Math.max(-1, Math.min(1, y));
    const mag = Math.hypot(clampedX, clampedY);
    if (mag > 1) {
      this.virtualMoveX = clampedX / mag;
      this.virtualMoveY = clampedY / mag;
    } else {
      this.virtualMoveX = clampedX;
      this.virtualMoveY = clampedY;
    }
    this.virtualSprint = sprint && mag > 0.1;
  }

  addTouchLookDelta(dxPixels: number, dyPixels: number): void {
    if (this.controlsLocked) return;
    this.pendingLookX -= dxPixels * 0.0062;
    this.pendingLookY -= dyPixels * 0.0046;
  }

  triggerInteract(): void {
    if (this.controlsLocked) return;
    this.interactQueued = true;
  }

  triggerJump(): void {
    if (this.controlsLocked) return;
    this.jumpQueued = true;
  }

  triggerPause(): void {
    this.pauseQueued = true;
  }

  clearHeldInputs(): void {
    this.heldKeys.clear();
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualSprint = false;
    this.pendingLookX = 0;
    this.pendingLookY = 0;
    this.jumpQueued = false;
    this.interactQueued = false;
    this.isMouseDragging = false;
  }

  /**
   * Samples current input state and consumes one-shot edge triggers & frame look deltas.
   */
  sampleFrame(): PlayerInputState {
    const pausePressed = this.pauseQueued;
    this.pauseQueued = false;

    if (this.controlsLocked) {
      const neutral = createNeutralInputState();
      neutral.pausePressed = pausePressed;
      this.pendingLookX = 0;
      this.pendingLookY = 0;
      this.jumpQueued = false;
      this.interactQueued = false;
      return neutral;
    }

    let keyX = 0;
    let keyY = 0;

    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) keyX += 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) keyX -= 1;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) keyY += 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) keyY -= 1;

    let moveX = keyX + this.virtualMoveX;
    let moveY = keyY + this.virtualMoveY;
    const len = Math.hypot(moveX, moveY);
    if (len > 1) {
      moveX /= len;
      moveY /= len;
    }

    const state: PlayerInputState = {
      moveX,
      moveY,
      lookX: this.pendingLookX,
      lookY: this.pendingLookY,
      sprintHeld:
        this.heldKeys.has('ShiftLeft') ||
        this.heldKeys.has('ShiftRight') ||
        this.virtualSprint,
      jumpPressed: this.jumpQueued,
      interactPressed: this.interactQueued,
      pausePressed,
    };

    this.pendingLookX = 0;
    this.pendingLookY = 0;
    this.jumpQueued = false;
    this.interactQueued = false;

    return state;
  }

  dispose(): void {
    this.clearHeldInputs();
    for (const unbind of this.listeners) {
      unbind();
    }
    this.listeners.length = 0;
  }
}
