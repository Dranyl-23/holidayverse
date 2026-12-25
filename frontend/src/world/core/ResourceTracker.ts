import * as THREE from 'three';

export interface DisposableHandle {
  dispose(): void;
}

export interface TrackedResourceCounts {
  geometries: number;
  materials: number;
  textures: number;
  renderTargets: number;
  cleanups: number;
}

/**
 * Per-scene GPU & DOM resource ownership registry.
 * Every allocated geometry, material, texture, render target, or listener
 * must be registered so scene unload frees 100% of owned resources.
 */
export class ResourceTracker {
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private readonly textures = new Set<THREE.Texture>();
  private readonly renderTargets = new Set<THREE.WebGLRenderTarget>();
  private readonly cleanups = new Set<() => void>();

  trackGeometry<T extends THREE.BufferGeometry>(geometry: T): T {
    this.geometries.add(geometry);
    return geometry;
  }

  trackMaterial<T extends THREE.Material>(material: T): T {
    this.materials.add(material);
    this.extractMaterialTextures(material);
    return material;
  }

  trackTexture<T extends THREE.Texture>(texture: T): T {
    this.textures.add(texture);
    return texture;
  }

  trackRenderTarget<T extends THREE.WebGLRenderTarget>(target: T): T {
    this.renderTargets.add(target);
    return target;
  }

  trackDisposable(handle: DisposableHandle): void {
    this.cleanups.add(() => handle.dispose());
  }

  trackCleanup(fn: () => void): void {
    this.cleanups.add(fn);
  }

  trackEventListener<K extends keyof WindowEventMap>(
    target: Window,
    type: K,
    listener: (ev: WindowEventMap[K]) => void,
    options?: boolean | AddEventListenerOptions,
  ): void;
  trackEventListener<K extends keyof DocumentEventMap>(
    target: Document,
    type: K,
    listener: (ev: DocumentEventMap[K]) => void,
    options?: boolean | AddEventListenerOptions,
  ): void;
  trackEventListener(
    target: EventTarget,
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions,
  ): void;
  trackEventListener(
    target: EventTarget,
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions,
  ): void {
    target.addEventListener(type, listener, options);
    this.cleanups.add(() => target.removeEventListener(type, listener, options));
  }

  /**
   * Walks an Object3D subtree and tracks all owned geometries, materials, and textures.
   */
  trackObject<T extends THREE.Object3D>(root: T): T {
    root.traverse((node) => {
      if (
        node instanceof THREE.Mesh ||
        node instanceof THREE.Points ||
        node instanceof THREE.Line ||
        node instanceof THREE.Sprite
      ) {
        // THREE.Sprite reuses a global shared quad geometry internally; only dispose Mesh/Points/Line geometries
        if (!(node instanceof THREE.Sprite) && node.geometry instanceof THREE.BufferGeometry) {
          this.geometries.add(node.geometry);
        }

        const mat = node.material;
        if (Array.isArray(mat)) {
          for (const item of mat) {
            this.trackMaterial(item);
          }
        } else if (mat instanceof THREE.Material) {
          this.trackMaterial(mat);
        }
      }
    });
    return root;
  }

  getCounts(): TrackedResourceCounts {
    return {
      geometries: this.geometries.size,
      materials: this.materials.size,
      textures: this.textures.size,
      renderTargets: this.renderTargets.size,
      cleanups: this.cleanups.size,
    };
  }

  disposeAll(): void {
    for (const cleanup of this.cleanups) {
      try {
        cleanup();
      } catch {
        // Continue freeing remaining resources even if one cleanup throws
      }
    }
    this.cleanups.clear();

    for (const target of this.renderTargets) {
      target.dispose();
    }
    this.renderTargets.clear();

    for (const texture of this.textures) {
      texture.dispose();
    }
    this.textures.clear();

    for (const material of this.materials) {
      material.dispose();
    }
    this.materials.clear();

    for (const geometry of this.geometries) {
      geometry.dispose();
    }
    this.geometries.clear();
  }

  private extractMaterialTextures(material: THREE.Material): void {
    const record = material as unknown as Record<string, unknown>;
    for (const value of Object.values(record)) {
      if (value instanceof THREE.Texture) {
        this.textures.add(value);
      }
    }
  }
}
