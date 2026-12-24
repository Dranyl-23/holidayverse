import { describe, expect, it } from 'vitest';
import { createNeutralInputState } from '@/contracts';
import { PhysicsManager } from '@/world/physics/PhysicsManager';
import { PlayerController } from '@/world/player/PlayerController';
import {
  PLAZA_BENCHES,
  VILLAGE_BOUNDS_HALF_EXTENT,
  VILLAGE_COLLIDER_PROXIES,
} from '@/world/scenes/villageTopology';

async function simulateWalkForward(fps: number, durationSeconds: number): Promise<number> {
  const physics = new PhysicsManager();
  await physics.init({ x: 0, y: 0.9, z: 12 });
  physics.setStaticProxies(VILLAGE_COLLIDER_PROXIES);

  const player = new PlayerController(physics);
  player.teleport({ x: 0, y: 0, z: 12 }, Math.PI);

  const input = { ...createNeutralInputState(), moveY: 1 };
  const frameDt = 1 / fps;
  const totalFrames = Math.round(fps * durationSeconds);

  const startZ = player.getPosition().z;
  for (let i = 0; i < totalFrames; i++) {
    physics.advanceFixed(frameDt, (fixedDt) => {
      // Camera yaw = Math.PI/2 walks safely east (+X) across open ground without hitting tree
      player.fixedUpdate(fixedDt, input, -Math.PI / 2);
    });
  }
  const endX = player.getPosition().x;
  expect(Math.abs(player.getPosition().z - startZ)).toBeLessThan(0.2);

  player.dispose();
  physics.dispose();
  return endX;
}

describe('PlayerController + Rapier PhysicsManager', () => {
  it('maintains frame-rate-independent movement distance (< 2% variance across 30, 60, and 120 FPS)', async () => {
    const dist30 = await simulateWalkForward(30, 1.5);
    const dist60 = await simulateWalkForward(60, 1.5);
    const dist120 = await simulateWalkForward(120, 1.5);

    expect(dist60).toBeGreaterThan(5.0);
    const variance30 = Math.abs(dist30 - dist60) / dist60;
    const variance120 = Math.abs(dist120 - dist60) / dist60;

    expect(variance30).toBeLessThan(0.02);
    expect(variance120).toBeLessThan(0.02);
  });

  it('stops character crisply when input ends', async () => {
    const physics = new PhysicsManager();
    await physics.init({ x: 0, y: 0.9, z: 12 });
    const player = new PlayerController(physics);
    player.teleport({ x: 0, y: 0, z: 12 }, Math.PI);

    const walkInput = { ...createNeutralInputState(), moveY: 1 };
    for (let i = 0; i < 30; i++) {
      physics.advanceFixed(1 / 60, (dt) => player.fixedUpdate(dt, walkInput, -Math.PI / 2));
    }
    expect(player.getAnimationState()).toBe('walk');

    const idleInput = createNeutralInputState();
    for (let i = 0; i < 35; i++) {
      physics.advanceFixed(1 / 60, (dt) => player.fixedUpdate(dt, idleInput, -Math.PI / 2));
    }

    const posA = player.getPosition();
    for (let i = 0; i < 15; i++) {
      physics.advanceFixed(1 / 60, (dt) => player.fixedUpdate(dt, idleInput, -Math.PI / 2));
    }
    const posB = player.getPosition();

    expect(player.getAnimationState()).toBe('idle');
    expect(Math.hypot(posB.x - posA.x, posB.z - posA.z)).toBeLessThan(0.001);

    player.dispose();
    physics.dispose();
  });

  it('prevents walking through The Letter House building and village perimeter walls', async () => {
    const physics = new PhysicsManager();
    await physics.init({ x: 0, y: 0.9, z: -18 });
    physics.setStaticProxies(VILLAGE_COLLIDER_PROXIES);

    const player = new PlayerController(physics);
    // Stand directly south of The Letter House (building center z = -24, halfDepth = 3.6 -> front face z = -20.4)
    player.teleport({ x: 0, y: 0, z: -18 }, Math.PI);

    const northInput = { ...createNeutralInputState(), moveY: 1, sprintHeld: true };
    for (let i = 0; i < 120; i++) {
      physics.advanceFixed(1 / 60, (dt) => player.fixedUpdate(dt, northInput, 0));
    }

    // Must stop cleanly in front of Letter House wall (z > -20.5)
    expect(player.getPosition().z).toBeGreaterThan(-20.5);

    // Also test North village perimeter wall at x = 10 (open lane north of plaza)
    player.teleport({ x: 10, y: 0, z: -38 }, Math.PI);
    for (let i = 0; i < 180; i++) {
      physics.advanceFixed(1 / 60, (dt) => player.fixedUpdate(dt, northInput, 0));
    }
    expect(player.getPosition().z).toBeGreaterThan(-VILLAGE_BOUNDS_HALF_EXTENT);

    // Camera obstruction raycast from front of Letter House northward into its wall must detect hit
    const hitDist = physics.castCameraObstructionRay(
      { x: 0, y: 1.5, z: -18 },
      { x: 0, y: 0, z: -1 },
      6.0,
    );
    expect(hitDist).not.toBeNull();
    expect(hitDist!).toBeLessThan(3.0);

    player.dispose();
    physics.dispose();
  });

  it('keeps grounded vertical feet position steady at y = 0 while walking and supports sitting on plaza benches', async () => {
    const physics = new PhysicsManager();
    await physics.init({ x: 0, y: 0.96, z: 12 });
    physics.setStaticProxies(VILLAGE_COLLIDER_PROXIES);

    const player = new PlayerController(physics);
    player.teleport({ x: 0, y: 0, z: 12 }, Math.PI);

    // Walk across cobblestone ground and ensure zero vertical ground chatter
    const walkInput = { ...createNeutralInputState(), moveY: 1 };
    for (let i = 0; i < 60; i++) {
      physics.advanceFixed(1 / 60, (dt) => player.fixedUpdate(dt, walkInput, -Math.PI / 2));
      player.syncVisuals(1 / 60, false);
      expect(player.getPosition().y).toBe(0);
    }

    // Sit on a plaza bench and stand back up cleanly
    const bench = PLAZA_BENCHES[0]!;
    player.sitOnBench(bench.seatPosition, bench.rotationY, bench.standPosition);
    expect(player.isSeated()).toBe(true);
    expect(player.getAnimationState()).toBe('sit');

    player.syncVisuals(1 / 60, false);
    player.standUp();
    expect(player.isSeated()).toBe(false);
    expect(player.getAnimationState()).toBe('idle');
    expect(player.getPosition().x).toBeCloseTo(bench.standPosition.x, 3);
    expect(player.getPosition().z).toBeCloseTo(bench.standPosition.z, 3);

    player.dispose();
    physics.dispose();
  });
});
