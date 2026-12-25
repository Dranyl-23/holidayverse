import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import type { AssetManager } from '@/world/core/AssetManager';
import { SceneManager } from '@/world/core/SceneManager';
import { LetterHouseScene } from '@/world/scenes/LetterHouseScene';
import { VillagePlazaScene } from '@/world/scenes/VillagePlazaScene';

function createStubAssets(): AssetManager {
  return {
    loadManifest: vi.fn(async () => ({ schema_version: '1.0.0', assets: [] })),
    dispose: vi.fn(),
  } as unknown as AssetManager;
}

describe('LetterHouseScene lifecycle & plaza transition disposal', () => {
  it('transitions Plaza <-> Letter House 10 consecutive cycles with zero retained scene children', async () => {
    const threeScene = new THREE.Scene();
    const manager = new SceneManager(threeScene, createStubAssets(), 'medium', true);

    manager.register('christmas-village', () => new VillagePlazaScene());
    manager.register('letter-house', () => new LetterHouseScene());

    for (let i = 0; i < 10; i++) {
      await manager.loadScene('christmas-village');
      expect(threeScene.children).toHaveLength(1);
      expect(manager.getActiveSceneId()).toBe('christmas-village');

      await manager.loadScene('letter-house');
      expect(threeScene.children).toHaveLength(1);
      expect(manager.getActiveSceneId()).toBe('letter-house');

      const active = manager.getActiveScene();
      expect(active).toBeInstanceOf(LetterHouseScene);
      if (active instanceof LetterHouseScene) {
        await active.playEnvelopeOpenAnimation(true);
        active.resetEnvelope();
      }
      manager.update(0.016, i * 0.5);
    }

    await manager.dispose();
    expect(threeScene.children).toHaveLength(0);
  });
});
