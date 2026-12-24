import type { PlayerAnimationState, PlayerInputState, Vector3Like } from '@/contracts';
import type { PhysicsManager } from '@/world/physics/PhysicsManager';
import { CharacterAvatar } from './CharacterAvatar';

export interface PlayerTuning {
  readonly walkSpeed: number;
  readonly runSpeed: number;
  readonly acceleration: number;
  readonly deceleration: number;
  readonly jumpSpeed: number;
  readonly gravity: number;
  readonly turnSpeed: number;
}

export const DEFAULT_PLAYER_TUNING: PlayerTuning = {
  walkSpeed: 4.4,
  runSpeed: 7.0,
  acceleration: 22.0,
  deceleration: 28.0,
  jumpSpeed: 6.4,
  gravity: 18.0,
  turnSpeed: 11.0,
};

function shortestAngleDelta(from: number, to: number): number {
  let diff = (to - from + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

/**
 * Translates normalized PlayerInputState into camera-relative velocity,
 * resolves movement through Rapier 3D PhysicsManager, and drives avatar animation.
 */
export class PlayerController {
  readonly avatar: CharacterAvatar;

  private readonly physics: PhysicsManager;
  private readonly tuning: PlayerTuning;

  private velocityX = 0;
  private velocityY = 0;
  private velocityZ = 0;
  private facingYaw = Math.PI; // Facing North (-Z) toward the central tree & Letter House
  private grounded = true;
  private locked = false;
  private animationState: PlayerAnimationState = 'idle';

  private readonly position: Vector3Like = { x: 0, y: 0, z: 10.5 };

  constructor(physics: PhysicsManager, tuning: PlayerTuning = DEFAULT_PLAYER_TUNING) {
    this.physics = physics;
    this.tuning = tuning;
    this.avatar = new CharacterAvatar();
    this.syncAvatarTransform();
  }

  setLocked(locked: boolean): void {
    this.locked = locked;
    if (locked) {
      this.velocityX = 0;
      this.velocityZ = 0;
      this.animationState = 'interact';
    } else if (this.animationState === 'interact') {
      this.animationState = 'idle';
    }
  }

  isLocked(): boolean {
    return this.locked;
  }

  teleport(groundPos: Vector3Like, yaw = Math.PI): void {
    this.velocityX = 0;
    this.velocityY = 0;
    this.velocityZ = 0;
    this.facingYaw = yaw;
    this.grounded = true;
    this.position.x = groundPos.x;
    this.position.y = Math.max(0, groundPos.y);
    this.position.z = groundPos.z;
    this.physics.teleportCharacter({
      x: this.position.x,
      y: this.position.y + 0.9,
      z: this.position.z,
    });
    this.syncAvatarTransform();
  }

  getPosition(): Vector3Like {
    return { x: this.position.x, y: this.position.y, z: this.position.z };
  }

  getForwardDirection(): Vector3Like {
    return {
      x: Math.sin(this.facingYaw),
      y: 0,
      z: Math.cos(this.facingYaw),
    };
  }

  getAnimationState(): PlayerAnimationState {
    return this.animationState;
  }

  /**
   * Frame-rate-independent fixed-timestep movement update.
   */
  fixedUpdate(fixedDt: number, input: PlayerInputState, cameraYaw: number): void {
    if (this.locked) {
      this.velocityX = 0;
      this.velocityZ = 0;
      this.animationState = 'interact';
      return;
    }

    const inputMag = Math.hypot(input.moveX, input.moveY);
    const hasMove = inputMag > 0.04;

    // Project camera-relative input onto world XZ plane (camera looks along -sin(yaw), -cos(yaw))
    const forwardX = -Math.sin(cameraYaw);
    const forwardZ = -Math.cos(cameraYaw);
    const rightX = Math.cos(cameraYaw);
    const rightZ = -Math.sin(cameraYaw);

    const maxSpeed = input.sprintHeld ? this.tuning.runSpeed : this.tuning.walkSpeed;
    const targetVx = hasMove ? (rightX * input.moveX + forwardX * input.moveY) * maxSpeed : 0;
    const targetVz = hasMove ? (rightZ * input.moveX + forwardZ * input.moveY) * maxSpeed : 0;

    const rate = hasMove ? this.tuning.acceleration : this.tuning.deceleration;
    const blend = Math.min(1, rate * fixedDt);

    this.velocityX += (targetVx - this.velocityX) * blend;
    this.velocityZ += (targetVz - this.velocityZ) * blend;

    // Snap near-zero residual velocity so character stops crisply when input ends
    if (!hasMove && Math.hypot(this.velocityX, this.velocityZ) < 0.05) {
      this.velocityX = 0;
      this.velocityZ = 0;
    }

    // Jump & vertical gravity
    if (input.jumpPressed && this.grounded) {
      this.velocityY = this.tuning.jumpSpeed;
      this.grounded = false;
    }
    this.velocityY -= this.tuning.gravity * fixedDt;
    if (this.grounded && this.velocityY < -1.2) {
      this.velocityY = -1.2;
    }

    const moveResult = this.physics.moveCharacter({
      x: this.velocityX * fixedDt,
      y: this.velocityY * fixedDt,
      z: this.velocityZ * fixedDt,
    });

    this.grounded = moveResult.grounded;
    if (this.grounded && this.velocityY < 0) {
      this.velocityY = 0;
    }

    // Convert capsule center (y = ground + 0.9) to feet ground coordinate
    this.position.x = moveResult.position.x;
    this.position.y = Math.max(0, moveResult.position.y - 0.9);
    this.position.z = moveResult.position.z;

    const horizSpeed = Math.hypot(this.velocityX, this.velocityZ);
    if (horizSpeed > 0.2) {
      const desiredYaw = Math.atan2(this.velocityX, this.velocityZ);
      const deltaYaw = shortestAngleDelta(this.facingYaw, desiredYaw);
      this.facingYaw += deltaYaw * Math.min(1, this.tuning.turnSpeed * fixedDt);
      this.animationState = horizSpeed > this.tuning.walkSpeed + 0.8 ? 'run' : 'walk';
    } else {
      this.animationState = 'idle';
    }
  }

  syncVisuals(dt: number, reducedMotion: boolean): void {
    this.syncAvatarTransform();
    this.avatar.updateAnimation(dt, this.animationState, reducedMotion);
  }

  dispose(): void {
    this.avatar.dispose();
  }

  private syncAvatarTransform(): void {
    this.avatar.root.position.set(this.position.x, this.position.y, this.position.z);
    this.avatar.root.rotation.y = this.facingYaw;
  }
}
