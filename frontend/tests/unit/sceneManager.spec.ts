import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import type { AssetManager } from '@/world/core/AssetManager';
import { SceneManager, type WorldScene } from '@/world/core/SceneManager';
import { VillagePlazaScene } from '@/world/scenes/VillagePlazaScene';

function createStubAssets(): AssetManager {
  return {
    loadManifest: vi.fn(async () => ({ schema_version: '1.0.0', assets: [] })),
    dispose: vi.fn(),
  } as unknown as AssetManager;
}

describe('SceneManager & VillagePlazaScene lifecycle', () => {
  it('executes preload -> mount -> enter -> exit -> dispose in deterministic order', async () => {
    const order: string[] = [];
    const threeScene = new THREE.Scene();

    const makeScene = (label: string): WorldScene => ({
      id: 'christmas-village',
      async preload() {
        order.push(`${label}:preload`);
      },
      async mount() {
        order.push(`${label}:mount`);
      },
      async enter() {
        order.push(`${label}:enter`);
      },
      update() {
        // noop
      },
      async exit() {
        order.push(`${label}:exit`);
      },
      dispose() {
        order.push(`${label}:dispose`);
      },
    });

    const manager = new SceneManager(threeScene, createStubAssets(), 'medium', false);
    let count = 0;
    manager.register('christmas-village', () => makeScene(`run${++count}`));

    await manager.loadScene('christmas-village');
    await manager.loadScene('christmas-village');
    await manager.dispose();

    expect(order).toEqual([
      'run1:preload',
      'run1:mount',
      'run1:enter',
      'run2:preload',
      'run1:exit',
      'run1:dispose',
      'run2:mount',
      'run2:enter',
      'run2:exit',
      'run2:dispose',
    ]);
  });

  it('reloads VillagePlazaScene 5 times cleanly without leaving stale scene children', async () => {
    const threeScene = new THREE.Scene();
    const manager = new SceneManager(threeScene, createStubAssets(), 'medium', false);
    manager.register('christmas-village', () => new VillagePlazaScene());

    for (let i = 0; i < 5; i++) {
      await manager.loadScene('christmas-village');
      expect(threeScene.children).toHaveLength(1);
      manager.update(0.016, i * 0.5);
    }

    await manager.dispose();
    expect(threeScene.children).toHaveLength(0);
    expect(manager.getActiveScene()).toBeNull();
  });
});
