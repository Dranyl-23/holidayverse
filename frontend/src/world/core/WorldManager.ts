import * as THREE from 'three';
import gsap from 'gsap';
import type { DestinationId, QualityPreset } from '@/contracts';
import { AudioManager } from '@/world/environment/AudioManager';
import { EnvironmentManager } from '@/world/environment/EnvironmentManager';
import { VillagePlazaScene } from '@/world/scenes/VillagePlazaScene';
import { getLandmarkById } from '@/world/scenes/villageTopology';
import { AssetManager } from './AssetManager';
import { clampFrameDelta, getQualityConfig } from './qualityPresets';
import { ResourceTracker } from './ResourceTracker';
import { SceneManager } from './SceneManager';

export interface WorldTelemetry {
  readonly fps: number;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly geometries: number;
  readonly textures: number;
  readonly paused: boolean;
  readonly activeScene: DestinationId | null;
}

export interface WorldManagerCallbacks {
  onLoadingProgress?: (pct: number, sceneId: DestinationId) => void;
  onReady?: () => void;
  onTelemetry?: (telemetry: WorldTelemetry) => void;
  onContextLost?: (lost: boolean) => void;
  onError?: (message: string) => void;
}

export interface WorldManagerOptions {
  readonly container: HTMLElement;
  readonly qualityPreset: QualityPreset;
  readonly reducedMotion: boolean;
  readonly audioEnabled: boolean;
  readonly callbacks?: WorldManagerCallbacks;
}

/**
 * Single authoritative owner of Three.js WebGLRenderer, PerspectiveCamera,
 * controlled RAF render loop, visibility pause, and centralized world managers.
 * Never wrap instances of this class inside Vue reactive() or deep ref().
 */
export class WorldManager {
  private readonly container: HTMLElement;
  private readonly callbacks: WorldManagerCallbacks;
  private readonly tracker = new ResourceTracker();

  private readonly renderer: THREE.WebGLRenderer;
  private readonly threeScene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly assetManager: AssetManager;
  private readonly environmentManager: EnvironmentManager;
  private readonly sceneManager: SceneManager;
  private readonly audioManager: AudioManager;

  private qualityPreset: QualityPreset;
  private reducedMotion: boolean;

  // Controlled single RAF loop state
  private rafId: number | null = null;
  private lastFrameMs = 0;
  private elapsedSeconds = 0;
  private isPaused = false;
  private isDocumentHidden = false;
  private isContextLost = false;
  private isDisposed = false;

  // 1 Hz telemetry accumulator (keeps Vue HUD completely decoupled from 60 Hz renders)
  private frameCounter = 0;
  private telemetryElapsed = 0;

  // Phase 2 overview camera rig (replaced/extended by Phase 3 PlayerController + CameraManager)
  private readonly cameraTarget = new THREE.Vector3(0, 3.2, 0);
  private readonly desiredCameraPos = new THREE.Vector3(14, 10.5, 18);
  private orbitYawOffset = 0;
  private isDragging = false;
  private lastPointerX = 0;
  private activeCameraTween: gsap.core.Tween | null = null;
  private activeTargetTween: gsap.core.Tween | null = null;
  private focusedLandmark: DestinationId = 'christmas-village';

  constructor(options: WorldManagerOptions) {
    this.container = options.container;
    this.callbacks = options.callbacks ?? {};
    this.qualityPreset = options.qualityPreset;
    this.reducedMotion = options.reducedMotion;

    const cfg = getQualityConfig(this.qualityPreset);
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: cfg.antialias,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = cfg.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cfg.maxPixelRatio));
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'pan-y';
    this.renderer.domElement.setAttribute('aria-label', 'HolidayVerse 2026 3D Christmas Village');
    this.container.appendChild(this.renderer.domElement);

    this.threeScene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.25, cfg.farClip);
    this.camera.position.copy(this.desiredCameraPos);
    this.camera.lookAt(this.cameraTarget);

    this.assetManager = new AssetManager();
    this.assetManager.attachRenderer(this.renderer);

    this.environmentManager = new EnvironmentManager(
      this.threeScene,
      this.qualityPreset,
      this.reducedMotion,
    );

    this.audioManager = new AudioManager();

    this.sceneManager = new SceneManager(
      this.threeScene,
      this.assetManager,
      this.qualityPreset,
      this.reducedMotion,
      {
        onProgress: (pct, id) => this.callbacks.onLoadingProgress?.(pct, id),
      },
    );

    this.sceneManager.register('christmas-village', () => new VillagePlazaScene());

    this.bindLifecycleEvents();

    // Respect opt-in audio strictly: only activate if user explicitly opted in earlier
    if (options.audioEnabled) {
      void this.audioManager.setEnabled(true);
    }
  }

  async start(): Promise<void> {
    if (this.isDisposed) return;

    try {
      await this.sceneManager.loadScene('christmas-village');
      this.focusLandmark('christmas-village', true);
      this.startLoop();
      this.callbacks.onReady?.();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to initialize the 3D Christmas Village.';
      this.callbacks.onError?.(msg);
    }
  }

  setQualityPreset(preset: QualityPreset): void {
    if (this.isDisposed) return;
    this.qualityPreset = preset;
    const cfg = getQualityConfig(preset);

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cfg.maxPixelRatio));
    this.renderer.shadowMap.enabled = cfg.shadowsEnabled;
    this.renderer.shadowMap.needsUpdate = true;

    this.camera.far = cfg.farClip;
    this.camera.updateProjectionMatrix();

    this.environmentManager.applyQualityPreset(preset);
    this.sceneManager.setQualityPreset(preset);
  }

  setReducedMotion(reduced: boolean): void {
    if (this.isDisposed) return;
    this.reducedMotion = reduced;
    this.environmentManager.setReducedMotion(reduced);
    this.sceneManager.setReducedMotion(reduced);
  }

  async setAudioEnabled(enabled: boolean): Promise<void> {
    if (this.isDisposed) return;
    await this.audioManager.setEnabled(enabled);
  }

  setPaused(paused: boolean): void {
    this.isPaused = paused;
    if (!paused && !this.isDocumentHidden && !this.isContextLost && !this.isDisposed) {
      this.lastFrameMs = performance.now();
    }
    this.emitTelemetrySnapshot(0);
  }

  focusLandmark(id: DestinationId, immediate = false): void {
    if (this.isDisposed) return;
    this.focusedLandmark = id;
    const spec = getLandmarkById(id);

    const nextTarget = {
      x: spec.position.x,
      y: spec.position.y + (id === 'christmas-village' ? 3.5 : 2.6),
      z: spec.position.z,
    };

    const nextPos = {
      x: spec.position.x + spec.cameraFocusOffset.x,
      y: spec.position.y + spec.cameraFocusOffset.y,
      z: spec.position.z + spec.cameraFocusOffset.z,
    };

    this.killCameraTweens();
    this.orbitYawOffset = 0;

    if (immediate || this.reducedMotion) {
      this.desiredCameraPos.set(nextPos.x, nextPos.y, nextPos.z);
      this.cameraTarget.set(nextTarget.x, nextTarget.y, nextTarget.z);
      this.camera.position.copy(this.desiredCameraPos);
      this.camera.lookAt(this.cameraTarget);
      return;
    }

    this.activeCameraTween = gsap.to(this.desiredCameraPos, {
      x: nextPos.x,
      y: nextPos.y,
      z: nextPos.z,
      duration: 1.15,
      ease: 'power2.out',
    });

    this.activeTargetTween = gsap.to(this.cameraTarget, {
      x: nextTarget.x,
      y: nextTarget.y,
      z: nextTarget.z,
      duration: 1.15,
      ease: 'power2.out',
    });
  }

  /**
   * Unloads and remounts the active scene cleanly — useful for verifying
   * zero geometry/texture memory growth across transitions.
   */
  async reloadActiveScene(): Promise<{ geometries: number; textures: number }> {
    const activeId = this.sceneManager.getActiveSceneId() ?? 'christmas-village';
    await this.sceneManager.loadScene(activeId);
    this.renderer.render(this.threeScene, this.camera);
    const snapshot = this.getMemorySnapshot();
    this.emitTelemetrySnapshot(0);
    return snapshot;
  }

  getMemorySnapshot(): { geometries: number; textures: number } {
    return {
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
    };
  }

  getFocusedLandmark(): DestinationId {
    return this.focusedLandmark;
  }

  async dispose(): Promise<void> {
    if (this.isDisposed) return;
    this.isDisposed = true;

    this.stopLoop();
    this.killCameraTweens();
    this.tracker.disposeAll();

    await this.sceneManager.dispose();
    this.environmentManager.dispose();
    this.assetManager.dispose();
    this.audioManager.dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  private bindLifecycleEvents(): void {
    const handleVisibilityChange = () => {
      this.isDocumentHidden = document.hidden;
      this.audioManager.setDocumentHidden(this.isDocumentHidden);
      if (!this.isDocumentHidden && !this.isDisposed) {
        this.lastFrameMs = performance.now();
      }
    };
    this.tracker.trackEventListener(document, 'visibilitychange', handleVisibilityChange);

    const canvas = this.renderer.domElement;

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      this.isContextLost = true;
      this.callbacks.onContextLost?.(true);
    };

    const handleContextRestored = () => {
      this.isContextLost = false;
      this.lastFrameMs = performance.now();
      this.callbacks.onContextLost?.(false);
    };

    this.tracker.trackEventListener(canvas, 'webglcontextlost', handleContextLost);
    this.tracker.trackEventListener(canvas, 'webglcontextrestored', handleContextRestored);

    // Gentle horizontal drag preview orbit around active landmark (non-blocking for vertical scroll)
    const onPointerDown = (ev: PointerEvent) => {
      if (ev.button !== 0 && ev.pointerType === 'mouse') return;
      this.isDragging = true;
      this.lastPointerX = ev.clientX;
    };
    const onPointerMove = (ev: PointerEvent) => {
      if (!this.isDragging) return;
      const dx = ev.clientX - this.lastPointerX;
      this.lastPointerX = ev.clientX;
      this.orbitYawOffset -= dx * 0.0045;
    };
    const onPointerUp = () => {
      this.isDragging = false;
    };

    this.tracker.trackEventListener(canvas, 'pointerdown', onPointerDown as EventListener);
    this.tracker.trackEventListener(window, 'pointermove', onPointerMove as EventListener);
    this.tracker.trackEventListener(window, 'pointerup', onPointerUp);
    this.tracker.trackEventListener(window, 'blur', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      this.handleResize();
    });
    resizeObserver.observe(this.container);
    this.tracker.trackCleanup(() => resizeObserver.disconnect());
  }

  private handleResize(): void {
    if (this.isDisposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private startLoop(): void {
    if (this.rafId !== null || this.isDisposed) return;
    this.lastFrameMs = performance.now();

    const tick = (nowMs: number) => {
      if (this.isDisposed) return;
      this.rafId = window.requestAnimationFrame(tick);

      if (this.isPaused || this.isDocumentHidden || this.isContextLost) {
        this.lastFrameMs = nowMs;
        return;
      }

      const rawDt = (nowMs - this.lastFrameMs) / 1000;
      this.lastFrameMs = nowMs;
      const dt = clampFrameDelta(rawDt);
      this.elapsedSeconds += dt;

      // 1. Update overview camera orbit smoothly
      this.updateCameraPose(dt);

      // 2. Update atmosphere, snow, lighting & active destination scene
      this.environmentManager.update(dt, this.elapsedSeconds);
      this.sceneManager.update(dt, this.elapsedSeconds);

      // 3. Render frame
      this.renderer.render(this.threeScene, this.camera);

      // 4. Sample telemetry at 1 Hz
      this.frameCounter += 1;
      this.telemetryElapsed += rawDt;
      if (this.telemetryElapsed >= 1.0) {
        const fps = Math.round(this.frameCounter / this.telemetryElapsed);
        this.emitTelemetrySnapshot(fps);
        this.frameCounter = 0;
        this.telemetryElapsed = 0;
      }
    };

    this.rafId = window.requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private updateCameraPose(dt: number): void {
    // Slow scenic drift when not dragging and reduced motion is off
    if (!this.isDragging && !this.reducedMotion) {
      this.orbitYawOffset += dt * 0.055;
    }

    const offsetX = this.desiredCameraPos.x - this.cameraTarget.x;
    const offsetZ = this.desiredCameraPos.z - this.cameraTarget.z;
    const cos = Math.cos(this.orbitYawOffset);
    const sin = Math.sin(this.orbitYawOffset);

    this.camera.position.set(
      this.cameraTarget.x + offsetX * cos - offsetZ * sin,
      this.desiredCameraPos.y,
      this.cameraTarget.z + offsetX * sin + offsetZ * cos,
    );
    this.camera.lookAt(this.cameraTarget);
  }

  private emitTelemetrySnapshot(fps: number): void {
    this.callbacks.onTelemetry?.({
      fps,
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      paused: this.isPaused || this.isDocumentHidden,
      activeScene: this.sceneManager.getActiveSceneId(),
    });
  }

  private killCameraTweens(): void {
    this.activeCameraTween?.kill();
    this.activeTargetTween?.kill();
    this.activeCameraTween = null;
    this.activeTargetTween = null;
  }
}
