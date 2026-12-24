import type * as THREE from 'three';
import type { DestinationId, QualityPreset } from '@/contracts';
import type { AssetManager } from './AssetManager';

export interface SceneMountContext {
  readonly threeScene: THREE.Scene;
  readonly assets: AssetManager;
  readonly qualityPreset: QualityPreset;
  readonly reducedMotion: boolean;
}

export interface WorldScene {
  readonly id: DestinationId;
  preload(assets: AssetManager, onProgress?: (pct: number) => void): Promise<void>;
  mount(ctx: SceneMountContext): Promise<void>;
  enter(spawnPoint?: string): Promise<void>;
  update(dt: number, elapsed: number): void;
  onQualityChange?(preset: QualityPreset): void;
  onReducedMotionChange?(reduced: boolean): void;
  exit(): Promise<void>;
  dispose(): void;
}

export type SceneFactory = () => WorldScene;

export interface SceneTransitionCallbacks {
  onProgress?: (pct: number, sceneId: DestinationId) => void;
  onSceneChanged?: (sceneId: DestinationId | null) => void;
}

/**
 * Deterministic scene lifecycle manager.
 * Guarantees outgoing scene exit() + dispose() complete before mounting a new scene.
 */
export class SceneManager {
  private readonly factories = new Map<DestinationId, SceneFactory>();
  private readonly threeScene: THREE.Scene;
  private readonly assets: AssetManager;
  private readonly callbacks: SceneTransitionCallbacks;

  private activeScene: WorldScene | null = null;
  private qualityPreset: QualityPreset;
  private reducedMotion: boolean;
  private isTransitioning = false;

  constructor(
    threeScene: THREE.Scene,
    assets: AssetManager,
    initialQuality: QualityPreset,
    initialReducedMotion: boolean,
    callbacks: SceneTransitionCallbacks = {},
  ) {
    this.threeScene = threeScene;
    this.assets = assets;
    this.qualityPreset = initialQuality;
    this.reducedMotion = initialReducedMotion;
    this.callbacks = callbacks;
  }

  register(id: DestinationId, factory: SceneFactory): void {
    this.factories.set(id, factory);
  }

  getActiveScene(): WorldScene | null {
    return this.activeScene;
  }

  getActiveSceneId(): DestinationId | null {
    return this.activeScene?.id ?? null;
  }

  async loadScene(id: DestinationId, spawnPoint?: string): Promise<void> {
    if (this.isTransitioning) {
      throw new Error(`Scene transition already in progress while requesting "${id}".`);
    }

    const factory = this.factories.get(id);
    if (!factory) {
      throw new Error(`Destination scene "${id}" is not registered.`);
    }

    this.isTransitioning = true;
    const nextScene = factory();

    try {
      this.callbacks.onProgress?.(5, id);
      await nextScene.preload(this.assets, (pct) => {
        this.callbacks.onProgress?.(Math.min(85, Math.max(5, Math.round(pct * 0.85))), id);
      });

      if (this.activeScene) {
        await this.unloadActiveScene();
      }

      await nextScene.mount({
        threeScene: this.threeScene,
        assets: this.assets,
        qualityPreset: this.qualityPreset,
        reducedMotion: this.reducedMotion,
      });

      this.callbacks.onProgress?.(95, id);
      await nextScene.enter(spawnPoint);

      this.activeScene = nextScene;
      this.callbacks.onProgress?.(100, id);
      this.callbacks.onSceneChanged?.(id);
    } catch (err) {
      // Ensure partially mounted resources are cleaned up on failure
      try {
        nextScene.dispose();
      } catch {
        // Ignore secondary cleanup error
      }
      throw err;
    } finally {
      this.isTransitioning = false;
    }
  }

  async unloadActiveScene(): Promise<void> {
    if (!this.activeScene) return;

    const outgoing = this.activeScene;
    this.activeScene = null;

    try {
      await outgoing.exit();
    } finally {
      outgoing.dispose();
      this.callbacks.onSceneChanged?.(null);
    }
  }

  update(dt: number, elapsed: number): void {
    this.activeScene?.update(dt, elapsed);
  }

  setQualityPreset(preset: QualityPreset): void {
    this.qualityPreset = preset;
    this.activeScene?.onQualityChange?.(preset);
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    this.activeScene?.onReducedMotionChange?.(reduced);
  }

  async dispose(): Promise<void> {
    await this.unloadActiveScene();
    this.factories.clear();
  }
}
