import type { Vector3Like } from './world';

export type InteractableType =
  | 'destination-portal'
  | 'letter-table'
  | 'gift-box'
  | 'wishing-well'
  | 'kindness-board'
  | 'fireplace'
  | 'memory-pedestal'
  | 'observatory-deck'
  | 'signpost'
  | 'bench';

export interface InteractionContext {
  readonly signal: AbortSignal;
  lockPlayer(): void;
  unlockPlayer(): void;
}

export interface InteractableContract {
  readonly id: string;
  readonly type: InteractableType;
  readonly position: Vector3Like;
  readonly enterRadius: number;
  readonly exitRadius: number;
  readonly priority: number;
  readonly promptLabel: string;
  readonly actionHint: string;
  isAvailable(): boolean;
  onActivate(ctx: InteractionContext): Promise<void>;
  onCancel?(): void;
  onCleanup?(): void;
}

export interface ActiveInteractionPrompt {
  readonly id: string;
  readonly type: InteractableType;
  readonly promptLabel: string;
  readonly actionHint: string;
}
