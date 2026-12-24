import RAPIER from '@dimforge/rapier3d-compat';
import type { Vector3Like } from '@/contracts';
import type { VillageColliderProxy } from '@/world/scenes/villageTopology';

export const PHYSICS_FIXED_DT = 1 / 60;
export const PHYSICS_MAX_SUBSTEPS = 3;
/** Capsule half-height (0.55 + 0.35 = 0.90) + character controller offset (0.06) on Y = 0 ground */
export const CHARACTER_GROUND_CENTER_Y = 0.96;

export interface CharacterMoveResult {
  readonly position: Vector3Like;
  readonly grounded: boolean;
}

let rapierInitPromise: Promise<void> | null = null;

function ensureRapierInitialized(): Promise<void> {
  if (!rapierInitPromise) {
    rapierInitPromise = RAPIER.init();
  }
  return rapierInitPromise;
}

/**
 * Wraps Rapier 3D WASM world, static world collision proxies,
 * kinematic character controller, and camera obstruction raycasting.
 */
export class PhysicsManager {
  private world: RAPIER.World | null = null;
  private characterController: RAPIER.KinematicCharacterController | null = null;
  private playerBody: RAPIER.RigidBody | null = null;
  private playerCollider: RAPIER.Collider | null = null;
  private readonly staticColliders: RAPIER.Collider[] = [];
  private accumulator = 0;
  private disposed = false;

  async init(initialSpawn: Vector3Like = { x: 0, y: 1.0, z: 10 }): Promise<void> {
    await ensureRapierInitialized();
    if (this.disposed) return;

    this.world = new RAPIER.World({ x: 0, y: -18.0, z: 0 });
    this.world.timestep = PHYSICS_FIXED_DT;

    // Ground plane slab (top surface sits precisely at Y = 0)
    const groundDesc = RAPIER.ColliderDesc.cuboid(65, 0.5, 65).setTranslation(0, -0.5, 0);
    this.world.createCollider(groundDesc);

    // Kinematic capsule character body (total height 1.8m: radius 0.35 + 2 * 0.55)
    const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
      initialSpawn.x,
      initialSpawn.y,
      initialSpawn.z,
    );
    this.playerBody = this.world.createRigidBody(bodyDesc);
    const colliderDesc = RAPIER.ColliderDesc.capsule(0.55, 0.35);
    this.playerCollider = this.world.createCollider(colliderDesc, this.playerBody);

    const controller = this.world.createCharacterController(0.06);
    controller.enableAutostep(0.35, 0.25, false);
    controller.setMaxSlopeClimbAngle((42 * Math.PI) / 180);
    controller.setMinSlopeSlideAngle((48 * Math.PI) / 180);
    controller.enableSnapToGround(0.32);
    controller.setApplyImpulsesToDynamicBodies(false);
    this.characterController = controller;
  }

  isReady(): boolean {
    return this.world !== null && this.playerBody !== null && this.characterController !== null;
  }

  setStaticProxies(proxies: readonly VillageColliderProxy[]): void {
    if (!this.world) return;
    this.clearStaticProxies();

    for (const proxy of proxies) {
      let desc: RAPIER.ColliderDesc;
      if (proxy.shape === 'cylinder') {
        desc = RAPIER.ColliderDesc.cylinder(proxy.halfExtents.y, proxy.halfExtents.x);
      } else {
        desc = RAPIER.ColliderDesc.cuboid(
          proxy.halfExtents.x,
          proxy.halfExtents.y,
          proxy.halfExtents.z,
        );
      }

      desc.setTranslation(proxy.position.x, proxy.position.y, proxy.position.z);

      if (proxy.rotationY) {
        const half = proxy.rotationY * 0.5;
        desc.setRotation({ x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) });
      }

      const collider = this.world.createCollider(desc);
      this.staticColliders.push(collider);
    }
  }

  clearStaticProxies(): void {
    if (!this.world) return;
    for (const collider of this.staticColliders) {
      this.world.removeCollider(collider, false);
    }
    this.staticColliders.length = 0;
  }

  /**
   * Executes fixed-timestep substeps so movement speed and collisions are frame-rate independent.
   */
  advanceFixed(dt: number, onFixedStep: (fixedDt: number) => void): number {
    if (!this.world) return 0;

    this.accumulator += Math.max(0, dt);
    let steps = 0;

    while (this.accumulator >= PHYSICS_FIXED_DT && steps < PHYSICS_MAX_SUBSTEPS) {
      onFixedStep(PHYSICS_FIXED_DT);
      this.world.step();
      this.accumulator -= PHYSICS_FIXED_DT;
      steps += 1;
    }

    // Drop excess backlog if tab stalled to prevent spiral of death
    if (this.accumulator > PHYSICS_FIXED_DT * PHYSICS_MAX_SUBSTEPS) {
      this.accumulator = 0;
    }

    return steps;
  }

  moveCharacter(desiredTranslation: Vector3Like): CharacterMoveResult {
    if (!this.world || !this.characterController || !this.playerBody || !this.playerCollider) {
      return { position: { x: 0, y: CHARACTER_GROUND_CENTER_Y, z: 10 }, grounded: true };
    }

    this.characterController.computeColliderMovement(this.playerCollider, desiredTranslation);
    const corrected = this.characterController.computedMovement();
    const current = this.playerBody.translation();

    const rawY = current.y + corrected.y;
    const grounded =
      this.characterController.computedGrounded() || rawY <= CHARACTER_GROUND_CENTER_Y + 0.025;

    const nextPos = {
      x: current.x + corrected.x,
      // Snap tiny sub-centimeter vertical solver chatter cleanly to the ground surface when grounded
      y: grounded && desiredTranslation.y <= 0
        ? CHARACTER_GROUND_CENTER_Y
        : Math.max(CHARACTER_GROUND_CENTER_Y, rawY),
      z: current.z + corrected.z,
    };

    this.playerBody.setNextKinematicTranslation(nextPos);

    return {
      position: nextPos,
      grounded,
    };
  }

  teleportCharacter(position: Vector3Like): void {
    if (!this.playerBody) return;
    const safeY = Math.max(CHARACTER_GROUND_CENTER_Y, position.y);
    this.playerBody.setTranslation({ x: position.x, y: safeY, z: position.z }, true);
    this.playerBody.setNextKinematicTranslation({ x: position.x, y: safeY, z: position.z });
  }

  getCharacterPosition(): Vector3Like {
    if (!this.playerBody) return { x: 0, y: CHARACTER_GROUND_CENTER_Y, z: 10 };
    const t = this.playerBody.translation();
    return { x: t.x, y: t.y, z: t.z };
  }

  /**
   * Raycasts from camera pivot toward desired camera boom position, ignoring the player collider,
   * to prevent the camera from ever clipping inside buildings or perimeter walls.
   */
  castCameraObstructionRay(
    origin: Vector3Like,
    unitDirection: Vector3Like,
    maxDistance: number,
  ): number | null {
    if (!this.world || maxDistance <= 0) return null;

    const ray = new RAPIER.Ray(origin, unitDirection);
    const hit = this.world.castRay(
      ray,
      maxDistance,
      true,
      undefined,
      undefined,
      this.playerCollider ?? undefined,
    );

    if (!hit) return null;
    return hit.timeOfImpact;
  }

  dispose(): void {
    this.disposed = true;
    this.clearStaticProxies();
    if (this.world && this.characterController) {
      this.world.removeCharacterController(this.characterController);
    }
    this.characterController = null;
    this.playerBody = null;
    this.playerCollider = null;
    if (this.world) {
      this.world.free();
      this.world = null;
    }
  }
}
