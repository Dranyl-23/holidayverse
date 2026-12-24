export interface PlayerInputState {
  moveX: number;
  moveY: number;
  lookX: number;
  lookY: number;
  sprintHeld: boolean;
  jumpPressed: boolean;
  interactPressed: boolean;
  pausePressed: boolean;
}

export type PlayerAnimationState = 'idle' | 'walk' | 'run' | 'interact' | 'sit';

export type CameraMode = 'follow' | 'transition' | 'focus' | 'cinematic';

export function createNeutralInputState(): PlayerInputState {
  return {
    moveX: 0,
    moveY: 0,
    lookX: 0,
    lookY: 0,
    sprintHeld: false,
    jumpPressed: false,
    interactPressed: false,
    pausePressed: false,
  };
}
