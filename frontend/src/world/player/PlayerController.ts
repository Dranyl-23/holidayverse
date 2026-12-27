import type { AvatarOutfitTheme, PlayerAnimationState, PlayerInputState, Vector3Like } from '@/contracts';
import { CHARACTER_GROUND_CENTER_Y, type PhysicsManager } from '@/world/physics/PhysicsManager';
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
  private visualYaw = Math.PI;
  private grounded = true;
  private locked = false;
  private seated = false;
  private standPosition: Vector3Like | null = null;
  private animationState: PlayerAnimationState = 'idle';
  private lastHorizontalSpeed = 0;

  private readonly position: Vector3Like = { x: 0, y: 0, z: 10.5 };
  private readonly visualPosition: Vector3Like = { x: 0, y: 0, z: 10.5 };

  constructor(physics: PhysicsManager, tuning: PlayerTuning = DEFAULT_PLAYER_TUNING) {
    this.physics = physics;
    this.tuning = tuning;
    this.avatar = new CharacterAvatar();
    this.snapVisualTransform();
  }

  setOutfitTheme(theme: AvatarOutfitTheme): void {
    this.avatar.applyOutfitTheme(theme);
  }

  setLocked(locked: boolean): void {
    this.locked = locked;
    if (locked) {
      this.velocityX = 0;
      this.velocityZ = 0;
      if (!this.seated) {
        this.animationState = 'interact';
      }
    } else if (this.animationState === 'interact') {
      this.animationState = this.seated ? 'sit' : 'idle';
    }
  }

  isLocked(): boolean {
    return this.locked;
  }

  isSeated(): boolean {
    return this.seated;
  }

  sitOnBench(seatPos: Vector3Like, yaw: number, standPos: Vector3Like): void {
    this.seated = true;
    this.standPosition = { x: standPos.x, y: Math.max(0, standPos.y), z: standPos.z };
    this.velocityX = 0;
    this.velocityY = 0;
    this.velocityZ = 0;
    this.grounded = true;
    this.facingYaw = yaw;
    this.position.x = seatPos.x;
    this.position.y = Math.max(0, seatPos.y);
    this.position.z = seatPos.z;
    this.animationState = 'sit';
    // Keep physics body safely parked at the front stand position while seated
    this.physics.teleportCharacter({
      x: standPos.x,
      y: Math.max(0, standPos.y) + CHARACTER_GROUND_CENTER_Y,
      z: standPos.z,
    });
  }

  standUp(): void {
    if (!this.seated) return;
    const target = this.standPosition ?? this.position;
    this.seated = false;
    this.standPosition = null;
    this.velocityX = 0;
    this.velocityY = 0;
    this.velocityZ = 0;
    this.grounded = true;
    this.position.x = target.x;
    this.position.y = Math.max(0, target.y);
    this.position.z = target.z;
    this.animationState = 'idle';
    this.physics.teleportCharacter({
      x: this.position.x,
      y: this.position.y + CHARACTER_GROUND_CENTER_Y,
      z: this.position.z,
    });
  }

  teleport(groundPos: Vector3Like, yaw = Math.PI): void {
    this.seated = false;
    this.standPosition = null;
    this.velocityX = 0;
    this.velocityY = 0;
    this.velocityZ = 0;
    this.facingYaw = yaw;
    this.grounded = true;
    this.position.x = groundPos.x;
    this.position.y = Math.max(0, groundPos.y);
    this.position.z = groundPos.z;
    this.animationState = 'idle';
    this.physics.teleportCharacter({
      x: this.position.x,
      y: this.position.y + CHARACTER_GROUND_CENTER_Y,
      z: this.position.z,
    });
    this.snapVisualTransform();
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

  getAvatarDiagnostics(): {
    state: PlayerAnimationState;
    horizontalSpeed: number;
    leftLegX: number;
    rightLegX: number;
    leftArmX: number;
    rightArmX: number;
    strideBlend: number;
    bodyY: number;
  } {
    return {
      state: this.animationState,
      horizontalSpeed: Math.round(this.lastHorizontalSpeed * 100) / 100,
      ...this.avatar.getAnimationDiagnostics(),
    };
  }

  /**
   * Frame-rate-independent fixed-timestep movement update.
   */
  fixedUpdate(fixedDt: number, input: PlayerInputState, cameraYaw: number): void {
    if (this.seated) {
      this.velocityX = 0;
      this.velocityY = 0;
      this.velocityZ = 0;
      this.animationState = 'sit';
      return;
    }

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

    // Convert capsule center (y = ground + CHARACTER_GROUND_CENTER_Y) cleanly to feet ground coordinate
    this.position.x = moveResult.position.x;
    this.position.y = moveResult.grounded
      ? 0
      : Math.max(0, moveResult.position.y - CHARACTER_GROUND_CENTER_Y);
    this.position.z = moveResult.position.z;

    const horizSpeed = Math.hypot(this.velocityX, this.velocityZ);
    this.lastHorizontalSpeed = horizSpeed;
    if (horizSpeed > 0.12) {
      const desiredYaw = Math.atan2(this.velocityX, this.velocityZ);
      const deltaYaw = shortestAngleDelta(this.facingYaw, desiredYaw);
      this.facingYaw += deltaYaw * Math.min(1, this.tuning.turnSpeed * fixedDt);
      this.animationState = horizSpeed > this.tuning.walkSpeed + 0.8 ? 'run' : 'walk';
    } else {
      this.animationState = 'idle';
    }
  }

  syncVisuals(dt: number, reducedMotion: boolean): void {
    // Exponential visual interpolation smooths 60Hz physics steps across any display refresh rate (60–144Hz)
    const blend = reducedMotion ? 1 : 1 - Math.exp(-24 * Math.min(dt, 0.05));
    this.visualPosition.x += (this.position.x - this.visualPosition.x) * blend;
    this.visualPosition.y += (this.position.y - this.visualPosition.y) * blend;
    this.visualPosition.z += (this.position.z - this.visualPosition.z) * blend;
    this.visualYaw += shortestAngleDelta(this.visualYaw, this.facingYaw) * blend;

    this.avatar.root.position.set(
      this.visualPosition.x,
      this.visualPosition.y,
      this.visualPosition.z,
    );
    this.avatar.root.rotation.y = this.visualYaw;
    const speedRatio =
      this.tuning.walkSpeed > 0 ? this.lastHorizontalSpeed / this.tuning.walkSpeed : 1;
    this.avatar.updateAnimation(dt, this.animationState, reducedMotion, speedRatio);
  }

  dispose(): void {
    this.avatar.dispose();
  }

  private snapVisualTransform(): void {
    this.visualPosition.x = this.position.x;
    this.visualPosition.y = this.position.y;
    this.visualPosition.z = this.position.z;
    this.visualYaw = this.facingYaw;
    this.avatar.root.position.set(this.position.x, this.position.y, this.position.z);
    this.avatar.root.rotation.y = this.facingYaw;
  }
}
