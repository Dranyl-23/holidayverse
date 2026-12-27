import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type {
  ActiveInteractionPrompt,
  AvatarOutfitTheme,
  CabinAudioMix,
  DestinationId,
  QualityPreset,
  Vector3Like,
} from '@/contracts';
import { InputManager } from '@/world/controls/InputManager';
import { AudioManager, type FestiveChimeVariant } from '@/world/environment/AudioManager';
import { EnvironmentManager } from '@/world/environment/EnvironmentManager';
import { InteractionManager } from '@/world/interaction/InteractionManager';
import { PhysicsManager } from '@/world/physics/PhysicsManager';
import { PlayerController } from '@/world/player/PlayerController';
import {
  LETTER_HOUSE_COLLIDER_PROXIES,
  LETTER_HOUSE_DESK_POS,
  LETTER_HOUSE_EXIT_POS,
  LETTER_HOUSE_SPAWN,
  LetterHouseScene,
} from '@/world/scenes/LetterHouseScene';
import {
  createVillageInteractables,
  type ActiveInspectionCard,
} from '@/world/scenes/villageInteractables';
import { VillagePlazaScene } from '@/world/scenes/VillagePlazaScene';
import {
  VILLAGE_COLLIDER_PROXIES,
  getLandmarkById,
  type PlazaBenchSpec,
} from '@/world/scenes/villageTopology';
import { AssetManager } from './AssetManager';
import { CameraManager } from './CameraManager';
import { clampFrameDelta, getQualityConfig } from './qualityPresets';
import { ResourceTracker } from './ResourceTracker';
import { SceneManager } from './SceneManager';

export interface WorldTelemetry {
  readonly fps: number;
  readonly frameTimeMs: number;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly geometries: number;
  readonly textures: number;
  readonly paused: boolean;
  readonly activeScene: DestinationId | null;
  readonly playerX: number;
  readonly playerZ: number;
}

export interface WorldManagerCallbacks {
  onLoadingProgress?: (pct: number, sceneId: DestinationId) => void;
  onReady?: () => void;
  onTelemetry?: (telemetry: WorldTelemetry) => void;
  onPromptChanged?: (prompt: ActiveInteractionPrompt | null) => void;
  onInspectionCardChanged?: (card: ActiveInspectionCard | null) => void;
  onSceneChanged?: (sceneId: DestinationId) => void;
  onSceneTransitionChanged?: (transitioning: boolean, targetScene: DestinationId) => void;
  onLetterDeskOpened?: (onCloseComplete: () => void) => void;
  onDestinationExperienceOpened?: (id: DestinationId, onCloseComplete: () => void) => void;
  onDestinationExperienceClosed?: () => void;
  onSeatedChanged?: (seated: boolean, benchLabel?: string) => void;
  onPauseRequested?: () => void;
  onInteractionError?: (message: string) => void;
  onContextLost?: (lost: boolean) => void;
  onError?: (message: string) => void;
}

export interface WorldManagerOptions {
  readonly container: HTMLElement;
  readonly qualityPreset: QualityPreset;
  readonly reducedMotion: boolean;
  readonly audioEnabled: boolean;
  readonly avatarOutfit?: AvatarOutfitTheme;
  readonly callbacks?: WorldManagerCallbacks;
}

const DEFAULT_SPAWN: Vector3Like = { x: 0, y: 0, z: 12.5 };

/**
 * Single authoritative owner of Three.js WebGLRenderer, PerspectiveCamera,
 * controlled RAF render loop, Rapier PhysicsManager, PlayerController,
 * CameraManager, InteractionManager, and EnvironmentManager.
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
  private readonly inputManager: InputManager;
  private readonly physicsManager: PhysicsManager;
  private readonly playerController: PlayerController;
  private readonly cameraManager: CameraManager;
  private readonly interactionManager: InteractionManager;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;

  private qualityPreset: QualityPreset;
  private reducedMotion: boolean;

  private rafId: number | null = null;
  private lastFrameMs = 0;
  private elapsedSeconds = 0;
  private isPaused = false;
  private isDocumentHidden = false;
  private isViewportVisible = true;
  private isPageScrolling = false;
  private isExpandedFullscreen = false;
  private scrollResumeTimer: number | null = null;
  private isContextLost = false;
  private isDisposed = false;

  private frameCounter = 0;
  private telemetryElapsed = 0;
  private latestTelemetry: WorldTelemetry | null = null;
  private activeDismissHandler: (() => void) | null = null;
  private focusedLandmark: DestinationId = 'christmas-village';
  private sitDebounceUntilMs = 0;
  private footstepElapsed = 0;
  private readonly fireworkSoundTimers = new Set<number>();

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
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.info.autoReset = false;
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

    this.assetManager = new AssetManager();
    this.assetManager.attachRenderer(this.renderer);

    this.environmentManager = new EnvironmentManager(
      this.threeScene,
      this.qualityPreset,
      this.reducedMotion,
    );
    this.environmentManager.attachRenderer(this.renderer);
    if (this.qualityPreset === 'high') {
      this.initPostProcessing(width, height);
    }

    this.audioManager = new AudioManager();

    this.inputManager = new InputManager();
    this.inputManager.attach(this.renderer.domElement);
    // Keep controls locked while Rapier + 3D assets load so stray clicks/drags never spin the spawn camera
    this.inputManager.setLocked(true);

    this.physicsManager = new PhysicsManager();
    this.playerController = new PlayerController(this.physicsManager);
    if (options.avatarOutfit) {
      this.playerController.setOutfitTheme(options.avatarOutfit);
    }
    this.playerController.setLocked(true);
    this.threeScene.add(this.playerController.avatar.root);

    this.cameraManager = new CameraManager(this.camera, this.physicsManager, this.reducedMotion);

    this.interactionManager = new InteractionManager({
      onPromptChanged: (prompt) => this.callbacks.onPromptChanged?.(prompt),
      onLockChanged: (locked) => {
        this.inputManager.setLocked(locked || this.isPaused);
        this.playerController.setLocked(locked || this.isPaused);
      },
      onError: (message) => {
        this.callbacks.onInteractionError?.(message);
        void this.cameraManager.restoreFollow(this.playerController.getPosition());
      },
    });

    this.sceneManager = new SceneManager(
      this.threeScene,
      this.assetManager,
      this.qualityPreset,
      this.reducedMotion,
      {
        onProgress: (pct, id) => this.callbacks.onLoadingProgress?.(pct, id),
        onSceneChanged: (id) => {
          if (id) this.callbacks.onSceneChanged?.(id);
        },
      },
    );

    this.sceneManager.register('christmas-village', () => new VillagePlazaScene());
    this.sceneManager.register('letter-house', () => new LetterHouseScene());

    this.bindLifecycleEvents();

    if (options.audioEnabled) {
      void this.audioManager.setEnabled(true);
    }
  }

  async start(): Promise<void> {
    if (this.isDisposed) return;

    try {
      this.callbacks.onLoadingProgress?.(10, 'christmas-village');
      await this.physicsManager.init({
        x: DEFAULT_SPAWN.x,
        y: DEFAULT_SPAWN.y + 0.9,
        z: DEFAULT_SPAWN.z,
      });

      if (this.isDisposed) return;

      this.physicsManager.setStaticProxies(VILLAGE_COLLIDER_PROXIES);
      await this.sceneManager.loadScene('christmas-village');

      if (this.isDisposed) return;

      this.registerVillageInteractables();
      this.inputManager.clearHeldInputs();
      this.playerController.teleport(DEFAULT_SPAWN, Math.PI);
      this.cameraManager.snapFollowTo(this.playerController.getPosition(), 0, 0.03);
      this.inputManager.setLocked(this.isPaused);
      this.playerController.setLocked(this.isPaused);
      this.handleResize();
      this.renderFrame();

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

    if (preset === 'high') {
      if (!this.composer) {
        this.initPostProcessing(
          Math.max(1, this.container.clientWidth),
          Math.max(1, this.container.clientHeight),
        );
      } else {
        this.composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cfg.maxPixelRatio));
      }
    } else if (this.composer) {
      // Free multi-pass bloom render targets immediately when leaving High preset
      this.disposePostProcessing();
    }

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
    this.cameraManager.setReducedMotion(reduced);
  }

  setAvatarOutfit(theme: AvatarOutfitTheme): void {
    if (this.isDisposed) return;
    this.playerController.setOutfitTheme(theme);
    if (!this.isContextLost) {
      this.renderFrame();
    }
  }

  /**
   * Synchronously renders one clean frame and captures the live WebGL canvas as a PNG data URL
   * without requiring preserveDrawingBuffer: true on the renderer.
   */
  captureSnapshotDataUrl(): string | null {
    if (this.isDisposed || this.isContextLost) return null;
    try {
      this.renderFrame();
      return this.renderer.domElement.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  async setAudioEnabled(enabled: boolean): Promise<void> {
    if (this.isDisposed) return;
    await this.audioManager.setEnabled(enabled);
  }

  getCabinAudioMix(): CabinAudioMix {
    return this.audioManager.getMix();
  }

  setCabinAudioMix(mix: Partial<CabinAudioMix>): void {
    if (this.isDisposed) return;
    this.audioManager.setMix(mix);
  }

  triggerObservatoryFireworks(waves = 1): void {
    const clamped = Math.max(1, Math.min(5, Math.round(waves)));
    const active = this.sceneManager.getActiveScene();
    if (active instanceof VillagePlazaScene) {
      active.triggerObservatoryFireworks(clamped);
    }
    // Sync subtle firework audio pops across each wave (strictly silent when audio is off)
    this.audioManager.playFireworkPop();
    for (let w = 1; w < clamped; w++) {
      const timerId = window.setTimeout(() => {
        this.fireworkSoundTimers.delete(timerId);
        if (!this.isDisposed) {
          this.audioManager.playFireworkPop();
        }
      }, w * 2600);
      this.fireworkSoundTimers.add(timerId);
    }
  }

  releaseWishLantern(): void {
    this.audioManager.playFestiveChime('wish');
    const active = this.sceneManager.getActiveScene();
    if (active instanceof VillagePlazaScene) {
      active.releaseWishLantern();
    }
  }

  playFestiveChime(variant: FestiveChimeVariant = 'gift'): void {
    this.audioManager.playFestiveChime(variant);
  }

  setPaused(paused: boolean): void {
    this.isPaused = paused;
    const shouldLock = paused || this.interactionManager.isInteractionActive();
    this.inputManager.setLocked(shouldLock);
    this.playerController.setLocked(shouldLock);

    if (!paused && !this.isDocumentHidden && !this.isContextLost && !this.isDisposed) {
      this.lastFrameMs = performance.now();
    }
    this.emitTelemetrySnapshot(0);
  }

  // Mobile & accessible UI input hooks
  setVirtualJoystick(x: number, y: number, sprint = false): void {
    this.inputManager.setVirtualJoystick(x, y, sprint);
  }

  addTouchLookDelta(dx: number, dy: number): void {
    this.inputManager.addTouchLookDelta(dx, dy);
  }

  triggerInteract(): void {
    this.inputManager.triggerInteract();
  }

  triggerJump(): void {
    this.inputManager.triggerJump();
  }

  setCanvasRotated90(rotated: boolean): void {
    this.inputManager.setRotated90(rotated);
  }

  setExpandedFullscreen(expanded: boolean): void {
    this.isExpandedFullscreen = expanded;
    this.inputManager.clearHeldInputs();
    this.renderer.domElement.style.touchAction = expanded ? 'none' : 'pan-y';
    if (expanded) {
      this.isPageScrolling = false;
      this.isViewportVisible = true;
      this.lastFrameMs = performance.now();
    }
  }

  recenterCamera(): void {
    if (this.isDisposed) return;
    this.inputManager.clearHeldInputs();
    const pos = this.playerController.getPosition();
    const activeScene = this.sceneManager.getActiveSceneId();
    if (activeScene === 'letter-house') {
      this.cameraManager.snapFollowTo(pos, 0, 0.24);
    } else if (
      this.focusedLandmark === 'christmas-village' &&
      Math.hypot(pos.x - DEFAULT_SPAWN.x, pos.z - DEFAULT_SPAWN.z) < 2.2
    ) {
      // Squarely face the Central Christmas Tree from the plaza entrance
      this.playerController.teleport(DEFAULT_SPAWN, Math.PI);
      this.cameraManager.snapFollowTo(this.playerController.getPosition(), 0, 0.03);
    } else {
      const fwd = this.playerController.getForwardDirection();
      const camYaw = Math.atan2(-fwd.x, -fwd.z);
      this.cameraManager.snapFollowTo(pos, camYaw, 0.06);
    }
    if (!this.isContextLost) {
      this.renderFrame();
    }
  }

  forceResize(): void {
    this.isViewportVisible = true;
    this.handleResize();
    if (!this.isContextLost && !this.isDisposed) {
      this.renderFrame();
    }
  }

  dismissActiveInteraction(): void {
    this.inputManager.clearPauseQueue();
    if (this.activeDismissHandler) {
      const fn = this.activeDismissHandler;
      this.activeDismissHandler = null;
      fn();
    } else if (this.interactionManager.isInteractionActive()) {
      this.interactionManager.cancelActive();
    }
  }

  /**
   * Transitions seamlessly from Christmas Village plaza into the 3D Letter House interior,
   * disposing outgoing plaza GPU resources and swapping Rapier colliders cleanly.
   */
  async enterLetterHouse(): Promise<void> {
    if (this.isDisposed) return;
    this.standUpFromBench();
    this.focusedLandmark = 'letter-house';
    this.interactionManager.clearAll();
    this.inputManager.setLocked(true);
    this.playerController.setLocked(true);
    this.callbacks.onSceneTransitionChanged?.(true, 'letter-house');

    try {
      await this.sceneManager.loadScene('letter-house');
      this.environmentManager.setInteriorMode(true);
      this.physicsManager.setStaticProxies(LETTER_HOUSE_COLLIDER_PROXIES);
      this.registerLetterHouseInteractables();
      this.playerController.teleport(LETTER_HOUSE_SPAWN, Math.PI);
      this.cameraManager.snapFollowTo(this.playerController.getPosition(), 0, 0.24);
      this.audioManager.playFestiveChime('portal');
    } finally {
      this.inputManager.setLocked(this.isPaused);
      this.playerController.setLocked(this.isPaused);
      this.callbacks.onSceneTransitionChanged?.(false, 'letter-house');
      this.emitTelemetrySnapshot(0);
    }
  }

  /**
   * Unloads The Letter House interior (disposing 100% of interior GPU resources)
   * and returns the traveler smoothly to the porch outside The Letter House in the plaza.
   */
  async returnToVillagePlaza(spawnNearLandmark: DestinationId = 'letter-house'): Promise<void> {
    if (this.isDisposed) return;
    this.focusedLandmark = spawnNearLandmark;
    this.interactionManager.clearAll();
    this.inputManager.setLocked(true);
    this.playerController.setLocked(true);
    this.callbacks.onSceneTransitionChanged?.(true, 'christmas-village');

    try {
      await this.sceneManager.loadScene('christmas-village');
      this.environmentManager.setInteriorMode(false);
      this.physicsManager.setStaticProxies(VILLAGE_COLLIDER_PROXIES);
      this.registerVillageInteractables();

      const spec = getLandmarkById(spawnNearLandmark);
      const isCentralPlaza = spawnNearLandmark === 'christmas-village';
      const spawn = isCentralPlaza
        ? DEFAULT_SPAWN
        : { x: spec.entrancePosition.x, y: 0, z: spec.entrancePosition.z + 1.5 };

      this.inputManager.clearHeldInputs();
      this.playerController.teleport(spawn, isCentralPlaza ? Math.PI : 0);
      this.cameraManager.snapFollowTo(
        this.playerController.getPosition(),
        isCentralPlaza ? 0 : Math.PI,
        isCentralPlaza ? 0.03 : 0.08,
      );
      this.audioManager.playFestiveChime('portal');
    } finally {
      this.inputManager.setLocked(this.isPaused);
      this.playerController.setLocked(this.isPaused);
      this.callbacks.onSceneTransitionChanged?.(false, 'christmas-village');
      this.emitTelemetrySnapshot(0);
    }
  }

  async playLetterEnvelopeOpen(): Promise<void> {
    this.audioManager.playEnvelopeUnseal();
    const active = this.sceneManager.getActiveScene();
    if (active instanceof LetterHouseScene) {
      await active.playEnvelopeOpenAnimation(this.reducedMotion);
    }
  }

  /**
   * Smoothly focuses the camera over the candlelit desk envelope and opens the letter reader,
   * matching the manual 'E' desk interaction even when triggered from the HUD shortcut button.
   */
  async openLetterDeskQuick(): Promise<void> {
    if (this.isDisposed) return;
    const active = this.sceneManager.getActiveScene();
    if (!(active instanceof LetterHouseScene)) return;

    this.inputManager.setLocked(true);
    this.playerController.setLocked(true);

    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      this.activeDismissHandler = null;
      this.resetLetterEnvelope();
      void this.cameraManager
        .restoreFollow(this.playerController.getPosition(), 0.6)
        .finally(() => {
          if (!this.isDisposed) {
            this.inputManager.setLocked(false);
            this.playerController.setLocked(false);
          }
        });
    };

    try {
      await this.cameraManager.transitionTo(
        {
          position: { x: 0.25, y: 2.35, z: -0.65 },
          lookAt: { x: 0, y: 1.18, z: -2.28 },
        },
        0.75,
      );
      if (this.isDisposed || settled) {
        finish();
        return;
      }
      this.activeDismissHandler = finish;
      this.callbacks.onLetterDeskOpened?.(finish);
    } catch {
      finish();
    }
  }

  resetLetterEnvelope(): void {
    const active = this.sceneManager.getActiveScene();
    if (active instanceof LetterHouseScene) {
      active.resetEnvelope();
    }
  }

  sitOnBench(bench: PlazaBenchSpec): void {
    if (this.isDisposed) return;
    this.playerController.sitOnBench(bench.seatPosition, bench.rotationY, bench.standPosition);
    this.sitDebounceUntilMs = performance.now() + 350;
    this.callbacks.onPromptChanged?.(null);
    this.callbacks.onSeatedChanged?.(true, bench.label);
  }

  standUpFromBench(): void {
    if (!this.playerController.isSeated()) return;
    this.playerController.standUp();
    this.sitDebounceUntilMs = performance.now() + 350;
    this.callbacks.onSeatedChanged?.(false);
  }

  /**
   * Moves the winter traveler cleanly to a landmark entrance facing the landmark
   * so visitors can walk manually OR quick-travel across the village.
   */
  async travelToLandmark(id: DestinationId): Promise<void> {
    if (this.isDisposed) return;
    this.standUpFromBench();
    this.focusedLandmark = id;

    if (this.interactionManager.isInteractionActive()) {
      this.dismissActiveInteraction();
    }

    // If currently inside Letter House and visitor selects another village destination,
    // cleanly unload the interior first before placing them in the plaza.
    if (this.sceneManager.getActiveSceneId() !== 'christmas-village') {
      await this.returnToVillagePlaza(id);
    }

    const spec = getLandmarkById(id);
    const spawn =
      id === 'christmas-village'
        ? DEFAULT_SPAWN
        : {
            x: spec.entrancePosition.x,
            y: 0,
            z: spec.entrancePosition.z,
          };

    const dx = spec.position.x - spawn.x;
    const dz = spec.position.z - spawn.z;
    const faceYaw = Math.atan2(dx, dz);
    // Camera sits behind the player looking toward the landmark
    const camYaw = Math.atan2(-dx, -dz);

    this.inputManager.clearHeldInputs();
    this.playerController.teleport(spawn, faceYaw);
    this.cameraManager.snapFollowTo(this.playerController.getPosition(), camYaw, 0.08);
    this.interactionManager.update(
      this.playerController.getPosition(),
      this.playerController.getForwardDirection(),
    );
  }

  async reloadActiveScene(): Promise<{ geometries: number; textures: number }> {
    const activeId = this.sceneManager.getActiveSceneId() ?? 'christmas-village';
    this.interactionManager.clearAll();
    await this.sceneManager.loadScene(activeId);
    if (activeId === 'letter-house') {
      this.physicsManager.setStaticProxies(LETTER_HOUSE_COLLIDER_PROXIES);
      this.registerLetterHouseInteractables();
    } else {
      this.physicsManager.setStaticProxies(VILLAGE_COLLIDER_PROXIES);
      this.registerVillageInteractables();
    }
    this.renderFrame();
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

  getAvatarDiagnostics(): ReturnType<PlayerController['getAvatarDiagnostics']> {
    return this.playerController.getAvatarDiagnostics();
  }

  getLatestTelemetry(): WorldTelemetry | null {
    return this.latestTelemetry;
  }

  getFocusedLandmark(): DestinationId {
    return this.focusedLandmark;
  }

  async dispose(): Promise<void> {
    if (this.isDisposed) return;
    this.isDisposed = true;

    this.stopLoop();
    for (const timerId of this.fireworkSoundTimers) {
      window.clearTimeout(timerId);
    }
    this.fireworkSoundTimers.clear();
    this.interactionManager.clearAll();
    this.cameraManager.dispose();
    this.inputManager.dispose();
    this.tracker.disposeAll();

    await this.sceneManager.dispose();
    this.threeScene.remove(this.playerController.avatar.root);
    this.playerController.dispose();
    this.physicsManager.dispose();
    this.environmentManager.dispose();
    this.assetManager.dispose();
    this.audioManager.dispose();

    this.disposePostProcessing();

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  private registerVillageInteractables(): void {
    const items = createVillageInteractables({
      focusCamera: (pose) => this.cameraManager.transitionTo(pose, 0.85),
      restoreCamera: () =>
        this.cameraManager.restoreFollow(this.playerController.getPosition(), 0.6),
      openInspectionCard: (card, onDismiss) => {
        this.activeDismissHandler = onDismiss;
        this.callbacks.onInspectionCardChanged?.(card);
      },
      closeInspectionCard: () => {
        this.activeDismissHandler = null;
        this.callbacks.onInspectionCardChanged?.(null);
      },
      enterLetterHouse: () => this.enterLetterHouse(),
      openDestinationExperience: (id, onDismiss) => {
        this.activeDismissHandler = onDismiss;
        this.callbacks.onDestinationExperienceOpened?.(id, onDismiss);
      },
      closeDestinationExperience: () => {
        this.activeDismissHandler = null;
        this.callbacks.onDestinationExperienceClosed?.();
      },
      sitOnBench: (bench) => this.sitOnBench(bench),
    });
    this.interactionManager.registerMany(items);
  }

  private registerLetterHouseInteractables(): void {
    this.interactionManager.registerMany([
      {
        id: 'letter-desk',
        type: 'letter-table',
        position: { x: LETTER_HOUSE_DESK_POS.x, y: 0, z: LETTER_HOUSE_DESK_POS.z + 1.1 },
        enterRadius: 3.1,
        exitRadius: 3.9,
        priority: 3,
        promptLabel: 'Candlelit Letter Desk',
        actionHint: 'Open a Letter You Needed',
        isAvailable: () => true,
        onActivate: (ctx) =>
          new Promise<void>((resolve) => {
            let settled = false;
            const finish = () => {
              if (settled) return;
              settled = true;
              this.activeDismissHandler = null;
              this.resetLetterEnvelope();
              void this.cameraManager
                .restoreFollow(this.playerController.getPosition(), 0.6)
                .finally(resolve);
            };

            ctx.signal.addEventListener('abort', finish, { once: true });

            void this.cameraManager
              .transitionTo(
                {
                  position: { x: 0.25, y: 2.35, z: -0.65 },
                  lookAt: { x: 0, y: 1.18, z: -2.28 },
                },
                0.85,
              )
              .then(() => {
                if (ctx.signal.aborted || settled) {
                  finish();
                  return;
                }
                this.activeDismissHandler = finish;
                this.callbacks.onLetterDeskOpened?.(finish);
              })
              .catch(() => finish());
          }),
        onCleanup: () => {
          this.resetLetterEnvelope();
        },
      },
      {
        id: 'letter-house-exit',
        type: 'destination-portal',
        position: LETTER_HOUSE_EXIT_POS,
        enterRadius: 2.6,
        exitRadius: 3.3,
        priority: 2,
        promptLabel: 'Front Door',
        actionHint: 'Return to Christmas Village',
        isAvailable: () => true,
        onActivate: async () => {
          await this.returnToVillagePlaza('letter-house');
        },
      },
    ]);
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

    const resizeObserver = new ResizeObserver(() => {
      this.handleResize();
    });
    resizeObserver.observe(this.container);
    this.tracker.trackCleanup(() => resizeObserver.disconnect());

    if (typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver(
        (entries) => {
          const visible = this.isExpandedFullscreen || entries.some((entry) => entry.isIntersecting);
          this.isViewportVisible = visible;
          if (visible && !this.isDisposed) {
            this.lastFrameMs = performance.now();
          }
        },
        { threshold: 0.01 },
      );
      io.observe(this.container);
      this.tracker.trackCleanup(() => io.disconnect());
    }

    // Yield 100% GPU compositor budget to native browser scrolling while user scrolls the page
    const handlePageScroll = () => {
      if (this.isExpandedFullscreen) return;
      this.isPageScrolling = true;
      if (this.scrollResumeTimer !== null) {
        window.clearTimeout(this.scrollResumeTimer);
      }
      this.scrollResumeTimer = window.setTimeout(() => {
        this.scrollResumeTimer = null;
        this.isPageScrolling = false;
        if (!this.isDisposed) {
          this.lastFrameMs = performance.now();
        }
      }, 130);
    };
    this.tracker.trackEventListener(window, 'scroll', handlePageScroll, { passive: true });
    this.tracker.trackCleanup(() => {
      if (this.scrollResumeTimer !== null) {
        window.clearTimeout(this.scrollResumeTimer);
        this.scrollResumeTimer = null;
      }
    });
  }

  private disposePostProcessing(): void {
    if (this.bloomPass) {
      this.bloomPass.dispose();
      this.bloomPass = null;
    }
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
  }

  private initPostProcessing(width: number, height: number): void {
    try {
      const composer = new EffectComposer(this.renderer);
      composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, getQualityConfig(this.qualityPreset).maxPixelRatio));
      composer.setSize(width, height);

      const renderPass = new RenderPass(this.threeScene, this.camera);
      // Selective subtle golden bloom strictly on bright lights, fairy bulbs, and glowing windows
      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.21,
        0.45,
        0.96,
      );
      const outputPass = new OutputPass();

      composer.addPass(renderPass);
      composer.addPass(bloomPass);
      composer.addPass(outputPass);

      this.composer = composer;
      this.bloomPass = bloomPass;
    } catch {
      this.composer = null;
      this.bloomPass = null;
    }
  }

  private renderFrame(): void {
    this.renderer.info.reset();
    if (this.qualityPreset === 'high' && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.threeScene, this.camera);
    }
  }

  private handleResize(): void {
    if (this.isDisposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(width, height);
    }
  }

  private startLoop(): void {
    if (this.rafId !== null || this.isDisposed) return;
    this.lastFrameMs = performance.now();

    const tick = (nowMs: number) => {
      if (this.isDisposed) return;
      this.rafId = window.requestAnimationFrame(tick);

      if (
        this.isDocumentHidden ||
        !this.isViewportVisible ||
        this.isPageScrolling ||
        this.isContextLost
      ) {
        this.lastFrameMs = nowMs;
        return;
      }

      const rawDt = (nowMs - this.lastFrameMs) / 1000;
      this.lastFrameMs = nowMs;
      const dt = clampFrameDelta(rawDt);

      // 1. Sample normalized desktop + mobile input
      const input = this.inputManager.sampleFrame();

      // Handle Escape cleanly: stand up from bench first, cancel active interaction next, otherwise toggle pause/settings
      if (input.pausePressed) {
        if (this.playerController.isSeated()) {
          this.standUpFromBench();
        } else if (this.interactionManager.isInteractionActive()) {
          this.dismissActiveInteraction();
        } else {
          this.callbacks.onPauseRequested?.();
        }
      }

      if (this.isPaused) {
        return;
      }

      // While seated on a bench, any movement key, jump, or E stands the character back up smoothly
      if (this.playerController.isSeated() && nowMs >= this.sitDebounceUntilMs) {
        const wantsToMove = Math.hypot(input.moveX, input.moveY) > 0.12;
        if (wantsToMove || input.jumpPressed || input.interactPressed) {
          this.standUpFromBench();
        }
      }

      this.elapsedSeconds += dt;

      // 2. Fixed-timestep Rapier 3D physics & frame-rate-independent character movement
      let jumpConsumed = false;
      this.physicsManager.advanceFixed(dt, (fixedDt) => {
        const stepInput = jumpConsumed ? { ...input, jumpPressed: false } : input;
        jumpConsumed = true;
        this.playerController.fixedUpdate(fixedDt, stepInput, this.cameraManager.getYaw());
      });

      // 3. Synchronize avatar transform, procedural animation & subtle surface-aware footsteps
      this.playerController.syncVisuals(dt, this.reducedMotion);
      const animState = this.playerController.getAnimationState();
      if (animState === 'walk' || animState === 'run') {
        this.footstepElapsed += dt;
        const stepInterval = animState === 'run' ? 0.29 : 0.43;
        if (this.footstepElapsed >= stepInterval) {
          this.footstepElapsed = 0;
          const p = this.playerController.getPosition();
          const surface =
            this.sceneManager.getActiveSceneId() === 'letter-house'
              ? 'wood'
              : Math.hypot(p.x, p.z) <= 11.9
                ? 'cobble'
                : 'snow';
          this.audioManager.playFootstep(surface);
        }
      } else {
        this.footstepElapsed = 0.25;
      }

      // 4. Update collision-aware third-person camera
      const playerPos = this.playerController.getPosition();
      this.cameraManager.updateFollow(dt, playerPos, input);

      // 5. Evaluate proximity interactions with hysteresis & trigger activation (paused while seated)
      if (!this.playerController.isSeated()) {
        this.interactionManager.update(playerPos, this.playerController.getForwardDirection());
        if (
          input.interactPressed &&
          nowMs >= this.sitDebounceUntilMs &&
          !this.interactionManager.isInteractionActive()
        ) {
          void this.interactionManager.activateCandidate(nowMs);
        }
      }

      // 6. Update environment & active destination scene
      this.environmentManager.update(dt, this.elapsedSeconds);
      this.sceneManager.update(dt, this.elapsedSeconds);

      // 7. Render single frame (selective bloom on High; direct fast render on Low/Medium)
      this.renderFrame();

      // 8. Sample telemetry at 1 Hz
      this.frameCounter += 1;
      this.telemetryElapsed += rawDt;
      if (this.telemetryElapsed >= 1.0) {
        const fps = Math.round(this.frameCounter / this.telemetryElapsed);
        const frameTimeMs = Math.round((this.telemetryElapsed / this.frameCounter) * 10000) / 10;
        this.emitTelemetrySnapshot(fps, frameTimeMs);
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

  private emitTelemetrySnapshot(fps: number, frameTimeMs = 0): void {
    const pos = this.playerController.getPosition();
    const snapshot: WorldTelemetry = {
      fps,
      frameTimeMs,
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      paused: this.isPaused || this.isDocumentHidden || !this.isViewportVisible,
      activeScene: this.sceneManager.getActiveSceneId(),
      playerX: Math.round(pos.x * 10) / 10,
      playerZ: Math.round(pos.z * 10) / 10,
    };
    this.latestTelemetry = snapshot;
    this.callbacks.onTelemetry?.(snapshot);
  }
}
