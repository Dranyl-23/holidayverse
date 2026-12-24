import { describe, expect, it, vi } from 'vitest';
import type { InteractableContract } from '@/contracts';
import { InteractionManager } from '@/world/interaction/InteractionManager';

function makeInteractable(overrides: Partial<InteractableContract> = {}): InteractableContract {
  return {
    id: overrides.id ?? 'item-a',
    type: overrides.type ?? 'destination-portal',
    position: overrides.position ?? { x: 0, y: 0, z: 0 },
    enterRadius: overrides.enterRadius ?? 3.0,
    exitRadius: overrides.exitRadius ?? 3.8,
    priority: overrides.priority ?? 1,
    promptLabel: overrides.promptLabel ?? 'The Letter House',
    actionHint: overrides.actionHint ?? 'Enter',
    isAvailable: overrides.isAvailable ?? (() => true),
    onActivate: overrides.onActivate ?? (async () => undefined),
    onCancel: overrides.onCancel,
    onCleanup: overrides.onCleanup,
  };
}

describe('InteractionManager', () => {
  it('applies enter/exit hysteresis to prevent boundary prompt flicker', () => {
    const prompts: Array<string | null> = [];
    const manager = new InteractionManager({
      onPromptChanged: (p) => prompts.push(p?.id ?? null),
    });

    manager.register(makeInteractable({ id: 'letter-house', enterRadius: 3.0, exitRadius: 3.8 }));

    // Outside enter radius -> no prompt
    expect(manager.update({ x: 3.3, y: 0, z: 0 })).toBeNull();
    // Step inside enter radius -> prompt activates
    expect(manager.update({ x: 2.9, y: 0, z: 0 })?.id).toBe('letter-house');
    // Step back to 3.4m (between enter 3.0 and exit 3.8) -> prompt stays locked without flickering
    expect(manager.update({ x: 3.4, y: 0, z: 0 })?.id).toBe('letter-house');
    // Step past exit radius (3.9m) -> prompt clears cleanly
    expect(manager.update({ x: 3.9, y: 0, z: 0 })).toBeNull();

    expect(prompts).toEqual(['letter-house', null]);
  });

  it('debounces rapid repeated activations and prevents duplicate concurrent execution', async () => {
    let resolveActivation!: () => void;
    const onActivate = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveActivation = resolve;
        }),
    );

    const manager = new InteractionManager();
    manager.register(makeInteractable({ id: 'sign', onActivate }));
    manager.update({ x: 1, y: 0, z: 0 });

    const first = manager.activateCandidate(1000);
    // Second call while active must be ignored
    const duplicate = await manager.activateCandidate(1050);
    expect(duplicate).toBe(false);
    expect(onActivate).toHaveBeenCalledTimes(1);

    resolveActivation();
    expect(await first).toBe(true);

    // Immediate re-trigger inside 250ms debounce window must be ignored
    expect(await manager.activateCandidate(1100)).toBe(false);
    // After debounce window, activation works again
    const second = manager.activateCandidate(1400);
    resolveActivation();
    expect(await second).toBe(true);
    expect(onActivate).toHaveBeenCalledTimes(2);
  });

  it('recovers player control cleanly on activation error and on Escape cancellation', async () => {
    const locks: boolean[] = [];
    const errors: string[] = [];
    const onCleanup = vi.fn();
    const onCancel = vi.fn();

    const manager = new InteractionManager({
      onLockChanged: (locked) => locks.push(locked),
      onError: (msg) => errors.push(msg),
    });

    manager.register(
      makeInteractable({
        id: 'failing-portal',
        onActivate: async () => {
          throw new Error('Network error fetching letter');
        },
        onCleanup,
      }),
    );

    manager.update({ x: 0.5, y: 0, z: 0 });
    const ok = await manager.activateCandidate(2000);
    expect(ok).toBe(false);
    expect(errors).toEqual(['Network error fetching letter']);
    expect(onCleanup).toHaveBeenCalledTimes(1);
    expect(locks).toEqual([true, false]);
    expect(manager.isInteractionActive()).toBe(false);

    // Verify Escape cancellation aborts long-lived modal and unlocks controls
    let aborted = false;
    manager.register(
      makeInteractable({
        id: 'modal-portal',
        position: { x: 10, y: 0, z: 0 },
        onActivate: (ctx) =>
          new Promise<void>((resolve) => {
            ctx.signal.addEventListener('abort', () => {
              aborted = true;
              resolve();
            });
          }),
        onCancel,
        onCleanup,
      }),
    );

    manager.update({ x: 10, y: 0, z: 0 });
    const pending = manager.activateCandidate(3000);
    expect(manager.isInteractionActive()).toBe(true);
    manager.cancelActive();
    await pending;

    expect(aborted).toBe(true);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(manager.isInteractionActive()).toBe(false);
    expect(locks[locks.length - 1]).toBe(false);
  });
});
