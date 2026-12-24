import type {
  ActiveInteractionPrompt,
  InteractableContract,
  InteractionContext,
  Vector3Like,
} from '@/contracts';

export interface InteractionManagerCallbacks {
  onPromptChanged?: (prompt: ActiveInteractionPrompt | null) => void;
  onLockChanged?: (locked: boolean) => void;
  onError?: (message: string, interactableId: string) => void;
}

const ACTIVATION_DEBOUNCE_MS = 250;
const SWITCH_MARGIN_METERS = 0.35;

/**
 * Evaluates nearby interactables with enter/exit hysteresis, debounced single-active
 * execution locks, AbortController cancellation, and unconditional error recovery.
 */
export class InteractionManager {
  private readonly interactables = new Map<string, InteractableContract>();
  private readonly callbacks: InteractionManagerCallbacks;

  private candidateId: string | null = null;
  private activeId: string | null = null;
  private activeAbort: AbortController | null = null;
  private lastActivationMs = -10_000;
  private lastEmittedPromptId: string | null = null;

  constructor(callbacks: InteractionManagerCallbacks = {}) {
    this.callbacks = callbacks;
  }

  register(interactable: InteractableContract): void {
    this.interactables.set(interactable.id, interactable);
  }

  registerMany(items: readonly InteractableContract[]): void {
    for (const item of items) {
      this.register(item);
    }
  }

  unregister(id: string): void {
    if (this.activeId === id) {
      this.cancelActive();
    }
    this.interactables.delete(id);
    if (this.candidateId === id) {
      this.candidateId = null;
      this.emitPromptIfChanged(null);
    }
  }

  clearAll(): void {
    this.cancelActive();
    this.interactables.clear();
    this.candidateId = null;
    this.emitPromptIfChanged(null);
  }

  getCandidatePrompt(): ActiveInteractionPrompt | null {
    if (!this.candidateId || this.activeId !== null) return null;
    const item = this.interactables.get(this.candidateId);
    if (!item || !item.isAvailable()) return null;
    return {
      id: item.id,
      type: item.type,
      promptLabel: item.promptLabel,
      actionHint: item.actionHint,
    };
  }

  isInteractionActive(): boolean {
    return this.activeId !== null;
  }

  getActiveInteractionId(): string | null {
    return this.activeId;
  }

  /**
   * Selects the nearest eligible interactable using enter/exit hysteresis
   * so standing near an interaction boundary never causes prompt flicker.
   */
  update(playerPosition: Vector3Like, playerForward?: Vector3Like): ActiveInteractionPrompt | null {
    if (this.activeId !== null) {
      this.emitPromptIfChanged(null);
      return null;
    }

    let currentCandidate: InteractableContract | null = null;
    let currentCandidateScore = Number.POSITIVE_INFINITY;

    if (this.candidateId) {
      const existing = this.interactables.get(this.candidateId);
      if (existing && existing.isAvailable()) {
        const dist = this.horizontalDistance(playerPosition, existing.position);
        const safeExit = Math.max(existing.exitRadius, existing.enterRadius + 0.35);
        if (dist <= safeExit) {
          currentCandidate = existing;
          currentCandidateScore = this.computeScore(existing, playerPosition, playerForward, dist);
        }
      }
    }

    let bestCandidate: InteractableContract | null = currentCandidate;
    let bestScore = currentCandidateScore;

    for (const item of this.interactables.values()) {
      if (!item.isAvailable()) continue;
      if (currentCandidate && item.id === currentCandidate.id) continue;

      const dist = this.horizontalDistance(playerPosition, item.position);
      if (dist > item.enterRadius) continue;

      const score = this.computeScore(item, playerPosition, playerForward, dist);

      // Require a clear margin before switching away from the active candidate (anti-flicker)
      const requiredScore = currentCandidate ? bestScore - SWITCH_MARGIN_METERS : bestScore;
      if (score < requiredScore) {
        bestCandidate = item;
        bestScore = score;
      }
    }

    this.candidateId = bestCandidate?.id ?? null;
    const prompt = bestCandidate
      ? {
          id: bestCandidate.id,
          type: bestCandidate.type,
          promptLabel: bestCandidate.promptLabel,
          actionHint: bestCandidate.actionHint,
        }
      : null;

    this.emitPromptIfChanged(prompt);
    return prompt;
  }

  async activateCandidate(nowMs = performance.now()): Promise<boolean> {
    if (this.activeId !== null) return false;
    if (nowMs - this.lastActivationMs < ACTIVATION_DEBOUNCE_MS) return false;
    if (!this.candidateId) return false;

    const target = this.interactables.get(this.candidateId);
    if (!target || !target.isAvailable()) {
      this.candidateId = null;
      this.emitPromptIfChanged(null);
      return false;
    }

    this.lastActivationMs = nowMs;
    this.activeId = target.id;
    const abortController = new AbortController();
    this.activeAbort = abortController;

    this.emitPromptIfChanged(null);
    this.callbacks.onLockChanged?.(true);

    const ctx: InteractionContext = {
      signal: abortController.signal,
      lockPlayer: () => this.callbacks.onLockChanged?.(true),
      unlockPlayer: () => this.callbacks.onLockChanged?.(false),
    };

    try {
      await target.onActivate(ctx);
      target.onCleanup?.();
      return true;
    } catch (err) {
      if (!abortController.signal.aborted) {
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to complete this interaction right now. Please try again.';
        this.callbacks.onError?.(message, target.id);
      }
      target.onCleanup?.();
      return false;
    } finally {
      if (this.activeId === target.id) {
        this.activeId = null;
        this.activeAbort = null;
      }
      this.callbacks.onLockChanged?.(false);
    }
  }

  /**
   * Explicitly finishes a long-lived modal/focus interaction started by onActivate()
   * and restores player control cleanly.
   */
  completeActive(): void {
    if (!this.activeId) {
      this.callbacks.onLockChanged?.(false);
      return;
    }
    const target = this.interactables.get(this.activeId);
    this.activeId = null;
    this.activeAbort = null;
    target?.onCleanup?.();
    this.callbacks.onLockChanged?.(false);
  }

  cancelActive(): void {
    if (!this.activeId) {
      this.callbacks.onLockChanged?.(false);
      return;
    }
    const id = this.activeId;
    const target = this.interactables.get(id);
    const abort = this.activeAbort;

    this.activeId = null;
    this.activeAbort = null;

    abort?.abort();
    target?.onCancel?.();
    target?.onCleanup?.();
    this.callbacks.onLockChanged?.(false);
  }

  private horizontalDistance(a: Vector3Like, b: Vector3Like): number {
    return Math.hypot(a.x - b.x, a.z - b.z);
  }

  private computeScore(
    item: InteractableContract,
    playerPos: Vector3Like,
    playerForward: Vector3Like | undefined,
    distance: number,
  ): number {
    let facingBonus = 0;
    if (playerForward && distance > 0.01) {
      const toX = (item.position.x - playerPos.x) / distance;
      const toZ = (item.position.z - playerPos.z) / distance;
      const dot = toX * playerForward.x + toZ * playerForward.z;
      facingBonus = Math.max(0, dot) * 0.45;
    }
    return distance - facingBonus - item.priority * 0.15;
  }

  private emitPromptIfChanged(prompt: ActiveInteractionPrompt | null): void {
    const nextId = prompt?.id ?? null;
    if (nextId !== this.lastEmittedPromptId) {
      this.lastEmittedPromptId = nextId;
      this.callbacks.onPromptChanged?.(prompt);
    }
  }
}
