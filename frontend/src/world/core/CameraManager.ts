import * as THREE from 'three';
import gsap from 'gsap';
import type { CameraMode, PlayerInputState, Vector3Like } from '@/contracts';
import type { PhysicsManager } from '@/world/physics/PhysicsManager';

export interface CameraFocusPose {
  readonly position: Vector3Like;
  readonly lookAt: Vector3Like;
}

interface FollowSnapshot {
  readonly yaw: number;
  readonly pitch: number;
  readonly distance: number;
}

const MIN_PITCH = -0.22; // ~ -12.5 degrees (allows admiring aurora & moon while preventing ground clipping)
const MAX_PITCH = 0.92; // ~ +52 degrees (prevents zenith flip)
const DEFAULT_BOOM_DISTANCE = 6.8;
const MIN_BOOM_DISTANCE = 1.15;
const PIVOT_HEIGHT_OFFSET = 2.05;

/**
 * Collision-aware third-person follow camera with smooth damping,
 * clamped pitch, Rapier obstruction pullback, and cancellable GSAP focus transitions.
 */
export class CameraManager {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly physics: PhysicsManager;

  private mode: CameraMode = 'follow';
  private yaw = 0; // Looking North (-Z) from behind the player
  private pitch = 0.08;
  private targetYaw = 0;
  private targetPitch = 0.08;
  private desiredDistance = DEFAULT_BOOM_DISTANCE;
  private currentDistance = DEFAULT_BOOM_DISTANCE;
  private reducedMotion = false;

  private readonly smoothedPivot = new THREE.Vector3(0, PIVOT_HEIGHT_OFFSET, 10.5);
  private readonly focusPos = new THREE.Vector3();
  private readonly focusLookAt = new THREE.Vector3();
  private readonly snapshotStack: FollowSnapshot[] = [];

  private activePosTween: gsap.core.Tween | null = null;
  private activeTargetTween: gsap.core.Tween | null = null;

  constructor(camera: THREE.PerspectiveCamera, physics: PhysicsManager, reducedMotion = false) {
    this.camera = camera;
    this.physics = physics;
    this.reducedMotion = reducedMotion;
  }

  getMode(): CameraMode {
    return this.mode;
  }

  getYaw(): number {
    return this.yaw;
  }

  getPitch(): number {
    return this.pitch;
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  snapFollowTo(playerPosition: Vector3Like, yaw = 0, pitch = 0.08): void {
    this.killTweens();
    this.mode = 'follow';
    this.yaw = yaw;
    this.pitch = this.clampPitch(pitch);
    this.targetYaw = this.yaw;
    this.targetPitch = this.pitch;
    this.desiredDistance = DEFAULT_BOOM_DISTANCE;
    this.currentDistance = DEFAULT_BOOM_DISTANCE;
    this.smoothedPivot.set(
      playerPosition.x,
      playerPosition.y + PIVOT_HEIGHT_OFFSET,
      playerPosition.z,
    );
    this.applyFollowTransform(1);
  }

  updateFollow(dt: number, playerPosition: Vector3Like, input: PlayerInputState): void {
    if (this.mode !== 'follow') {
      if (this.mode === 'focus' || this.mode === 'transition' || this.mode === 'cinematic') {
        this.camera.position.copy(this.focusPos);
        this.camera.lookAt(this.focusLookAt);
      }
      return;
    }

    // Apply clamped look input into smoothed yaw/pitch targets for buttery touch & mouse orbiting
    this.targetYaw += input.lookX;
    this.targetPitch = this.clampPitch(this.targetPitch - input.lookY);

    if (this.reducedMotion || dt <= 0) {
      this.yaw = this.targetYaw;
      this.pitch = this.targetPitch;
    } else {
      const lookEase = 1 - Math.exp(-22 * dt);
      this.yaw += (this.targetYaw - this.yaw) * lookEase;
      this.pitch += (this.targetPitch - this.pitch) * lookEase;
    }

    // Frame-rate-independent pivot smoothing
    const targetPivotX = playerPosition.x;
    const targetPivotY = playerPosition.y + PIVOT_HEIGHT_OFFSET;
    const targetPivotZ = playerPosition.z;
    const alpha = this.reducedMotion ? 1 : 1 - Math.exp(-12 * dt);

    this.smoothedPivot.x += (targetPivotX - this.smoothedPivot.x) * alpha;
    this.smoothedPivot.y += (targetPivotY - this.smoothedPivot.y) * alpha;
    this.smoothedPivot.z += (targetPivotZ - this.smoothedPivot.z) * alpha;

    this.applyFollowTransform(dt);
  }

  /**
   * Transitions camera smoothly to a focused landmark/interaction pose while snapshotting
   * the prior follow state so exit or cancellation always restores cleanly.
   */
  transitionTo(pose: CameraFocusPose, durationSeconds = 0.9): Promise<void> {
    if (this.mode === 'follow') {
      this.snapshotStack.push({
        yaw: this.yaw,
        pitch: this.pitch,
        distance: this.desiredDistance,
      });
    }

    this.killTweens();
    this.focusPos.copy(this.camera.position);
    this.focusLookAt.copy(this.smoothedPivot);

    if (this.reducedMotion || durationSeconds <= 0) {
      this.mode = 'focus';
      this.focusPos.set(pose.position.x, pose.position.y, pose.position.z);
      this.focusLookAt.set(pose.lookAt.x, pose.lookAt.y, pose.lookAt.z);
      this.camera.position.copy(this.focusPos);
      this.camera.lookAt(this.focusLookAt);
      return Promise.resolve();
    }

    this.mode = 'transition';

    return new Promise<void>((resolve) => {
      this.activeTargetTween = gsap.to(this.focusLookAt, {
        x: pose.lookAt.x,
        y: pose.lookAt.y,
        z: pose.lookAt.z,
        duration: durationSeconds,
        ease: 'power2.out',
      });

      this.activePosTween = gsap.to(this.focusPos, {
        x: pose.position.x,
        y: pose.position.y,
        z: pose.position.z,
        duration: durationSeconds,
        ease: 'power2.out',
        onComplete: () => {
          this.mode = 'focus';
          resolve();
        },
        onInterrupt: () => {
          resolve();
        },
      });
    });
  }

  /**
   * Restores the most recent snapshotted third-person follow state safely.
   */
  restoreFollow(playerPosition: Vector3Like, durationSeconds = 0.65): Promise<void> {
    this.killTweens();

    const snapshot = this.snapshotStack.pop();
    if (snapshot) {
      this.yaw = snapshot.yaw;
      this.pitch = this.clampPitch(snapshot.pitch);
      this.targetYaw = this.yaw;
      this.targetPitch = this.pitch;
      this.desiredDistance = snapshot.distance;
    }

    const desiredPose = this.computeFollowTargetPose(playerPosition);

    if (this.reducedMotion || durationSeconds <= 0) {
      this.mode = 'follow';
      this.smoothedPivot.set(
        playerPosition.x,
        playerPosition.y + PIVOT_HEIGHT_OFFSET,
        playerPosition.z,
      );
      this.currentDistance = desiredPose.safeDistance;
      this.applyFollowTransform(1);
      return Promise.resolve();
    }

    this.mode = 'transition';
    this.focusPos.copy(this.camera.position);

    return new Promise<void>((resolve) => {
      this.activeTargetTween = gsap.to(this.focusLookAt, {
        x: playerPosition.x,
        y: playerPosition.y + PIVOT_HEIGHT_OFFSET,
        z: playerPosition.z,
        duration: durationSeconds,
        ease: 'power2.out',
      });

      this.activePosTween = gsap.to(this.focusPos, {
        x: desiredPose.position.x,
        y: desiredPose.position.y,
        z: desiredPose.position.z,
        duration: durationSeconds,
        ease: 'power2.out',
        onComplete: () => {
          this.mode = 'follow';
          this.smoothedPivot.set(
            playerPosition.x,
            playerPosition.y + PIVOT_HEIGHT_OFFSET,
            playerPosition.z,
          );
          this.currentDistance = desiredPose.safeDistance;
          resolve();
        },
        onInterrupt: () => {
          this.mode = 'follow';
          resolve();
        },
      });
    });
  }

  dispose(): void {
    this.killTweens();
    this.snapshotStack.length = 0;
  }

  private clampPitch(value: number): number {
    return Math.max(MIN_PITCH, Math.min(MAX_PITCH, value));
  }

  private computeFollowTargetPose(playerPosition: Vector3Like): {
    position: Vector3Like;
    safeDistance: number;
  } {
    const pivot = {
      x: playerPosition.x,
      y: playerPosition.y + PIVOT_HEIGHT_OFFSET,
      z: playerPosition.z,
    };

    const cosPitch = Math.cos(this.pitch);
    const dirX = Math.sin(this.yaw) * cosPitch;
    const dirY = Math.sin(this.pitch);
    const dirZ = Math.cos(this.yaw) * cosPitch;

    const hitDist = this.physics.castCameraObstructionRay(
      pivot,
      { x: dirX, y: dirY, z: dirZ },
      this.desiredDistance,
    );

    const safeDistance =
      hitDist !== null
        ? Math.max(MIN_BOOM_DISTANCE, Math.min(this.desiredDistance, hitDist - 0.35))
        : this.desiredDistance;

    return {
      safeDistance,
      position: {
        x: pivot.x + dirX * safeDistance,
        y: Math.max(0.65, pivot.y + dirY * safeDistance),
        z: pivot.z + dirZ * safeDistance,
      },
    };
  }

  private applyFollowTransform(dt: number): void {
    const cosPitch = Math.cos(this.pitch);
    const dirX = Math.sin(this.yaw) * cosPitch;
    const dirY = Math.sin(this.pitch);
    const dirZ = Math.cos(this.yaw) * cosPitch;

    const pivot = {
      x: this.smoothedPivot.x,
      y: this.smoothedPivot.y,
      z: this.smoothedPivot.z,
    };

    const hitDist = this.physics.castCameraObstructionRay(
      pivot,
      { x: dirX, y: dirY, z: dirZ },
      this.desiredDistance,
    );

    const targetDistance =
      hitDist !== null
        ? Math.max(MIN_BOOM_DISTANCE, Math.min(this.desiredDistance, hitDist - 0.35))
        : this.desiredDistance;

    // Pull in immediately on wall obstruction; ease back out gently when clear
    if (targetDistance < this.currentDistance) {
      this.currentDistance = targetDistance;
    } else {
      const relaxAlpha = this.reducedMotion ? 1 : 1 - Math.exp(-6.5 * dt);
      this.currentDistance += (targetDistance - this.currentDistance) * relaxAlpha;
    }

    this.camera.position.set(
      pivot.x + dirX * this.currentDistance,
      Math.max(0.65, pivot.y + dirY * this.currentDistance),
      pivot.z + dirZ * this.currentDistance,
    );
    this.camera.lookAt(this.smoothedPivot);
  }

  private killTweens(): void {
    this.activePosTween?.kill();
    this.activeTargetTween?.kill();
    this.activePosTween = null;
    this.activeTargetTween = null;
  }
}
