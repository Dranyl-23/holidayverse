import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';

describe('Core 3D & Physics dependency smoke check', () => {
  it('constructs and disposes Three.js scene geometry without errors', () => {
    const scene = new THREE.Scene();
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const material = new THREE.MeshBasicMaterial();
    const mesh = new THREE.Mesh(geometry, material);

    scene.add(mesh);
    expect(scene.children).toHaveLength(1);

    scene.remove(mesh);
    geometry.dispose();
    material.dispose();
    expect(scene.children).toHaveLength(0);
  });

  it('initializes Rapier 3D WASM physics world and steps simulation deterministically', async () => {
    await RAPIER.init();
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    const bodyDesc = RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 5, 0);
    const body = world.createRigidBody(bodyDesc);
    world.createCollider(RAPIER.ColliderDesc.ball(0.5), body);

    const startY = body.translation().y;
    world.timestep = 1 / 60;
    for (let i = 0; i < 10; i++) {
      world.step();
    }
    const endY = body.translation().y;

    expect(endY).toBeLessThan(startY);
    world.free();
  });
});
