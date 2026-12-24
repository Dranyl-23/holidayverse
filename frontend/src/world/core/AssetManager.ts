import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export class AssetLoadError extends Error {
  readonly url: string;
  readonly causeError: unknown;

  constructor(url: string, message: string, causeError?: unknown) {
    super(message);
    this.name = 'AssetLoadError';
    this.url = url;
    this.causeError = causeError;
  }
}

export interface AssetManifestEntry {
  id: string;
  path: string;
  license: string;
  attribution: string;
  triangles?: number;
  bytes?: number;
}

export interface AssetManifest {
  schema_version: string;
  assets: AssetManifestEntry[];
}

/**
 * Centralized Three.js asset pipeline configured strictly with self-hosted
 * Draco, Meshopt, and KTX2/Basis Universal decoders under /decoders/.
 */
export class AssetManager {
  private readonly gltfLoader: GLTFLoader;
  private readonly dracoLoader: DRACOLoader;
  private readonly ktx2Loader: KTX2Loader;
  private readonly textureLoader: THREE.TextureLoader;

  private readonly gltfCache = new Map<string, Promise<GLTF>>();
  private readonly textureCache = new Map<string, Promise<THREE.Texture>>();
  private manifestPromise: Promise<AssetManifest> | null = null;
  private ktx2Configured = false;

  constructor() {
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath('/decoders/draco/');

    this.ktx2Loader = new KTX2Loader();
    this.ktx2Loader.setTranscoderPath('/decoders/basis/');

    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);
    this.gltfLoader.setKTX2Loader(this.ktx2Loader);
    this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);

    this.textureLoader = new THREE.TextureLoader();
  }

  attachRenderer(renderer: THREE.WebGLRenderer): void {
    if (!this.ktx2Configured) {
      this.ktx2Loader.detectSupport(renderer);
      this.ktx2Configured = true;
    }
  }

  loadManifest(): Promise<AssetManifest> {
    if (!this.manifestPromise) {
      this.manifestPromise = fetch('/assets/manifest.json')
        .then(async (res) => {
          if (!res.ok) {
            throw new AssetLoadError(
              '/assets/manifest.json',
              `Failed to load asset manifest (${res.status}).`,
            );
          }
          return (await res.json()) as AssetManifest;
        })
        .catch((err) => {
          this.manifestPromise = null;
          if (err instanceof AssetLoadError) throw err;
          throw new AssetLoadError(
            '/assets/manifest.json',
            'Unable to fetch HolidayVerse asset manifest.',
            err,
          );
        });
    }
    return this.manifestPromise;
  }

  loadGLTF(url: string, onProgress?: (pct: number) => void): Promise<GLTF> {
    const cached = this.gltfCache.get(url);
    if (cached) {
      onProgress?.(100);
      return cached;
    }

    const request = new Promise<GLTF>((resolve, reject) => {
      this.gltfLoader.load(
        url,
        (gltf) => {
          onProgress?.(100);
          resolve(gltf);
        },
        (evt) => {
          if (evt.lengthComputable && evt.total > 0) {
            onProgress?.(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
          }
        },
        (err) => {
          this.gltfCache.delete(url);
          reject(new AssetLoadError(url, `Failed to load 3D model "${url}".`, err));
        },
      );
    });

    this.gltfCache.set(url, request);
    return request;
  }

  loadTexture(url: string): Promise<THREE.Texture> {
    const cached = this.textureCache.get(url);
    if (cached) {
      return cached;
    }

    const request = new Promise<THREE.Texture>((resolve, reject) => {
      this.textureLoader.load(
        url,
        (texture) => {
          texture.colorSpace = THREE.SRGBColorSpace;
          resolve(texture);
        },
        undefined,
        (err) => {
          this.textureCache.delete(url);
          reject(new AssetLoadError(url, `Failed to load texture "${url}".`, err));
        },
      );
    });

    this.textureCache.set(url, request);
    return request;
  }

  dispose(): void {
    for (const texPromise of this.textureCache.values()) {
      void texPromise.then((tex) => tex.dispose()).catch(() => undefined);
    }
    this.textureCache.clear();
    this.gltfCache.clear();
    this.dracoLoader.dispose();
    this.ktx2Loader.dispose();
    this.manifestPromise = null;
    this.ktx2Configured = false;
  }
}
