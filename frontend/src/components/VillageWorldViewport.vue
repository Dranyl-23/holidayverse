<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  Activity,
  ArrowLeft,
  Camera,
  Check,
  Compass,
  Gamepad2,
  MailOpen,
  Map,
  Maximize2,
  Minimize2,
  RefreshCw,
  Settings,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from '@lucide/vue';
import {
  AVATAR_OUTFIT_THEMES,
  QUALITY_PRESETS,
  type ActiveInteractionPrompt,
  type AvatarOutfitTheme,
  type CabinAudioMix,
  type DestinationId,
  type QualityPreset,
} from '@/contracts';
import { useWorldStore } from '@/app/stores/worldStore';
import { WorldManager, type WorldTelemetry } from '@/world/core/WorldManager';
import { AVATAR_OUTFIT_PALETTES } from '@/world/player/CharacterAvatar';
import type { ActiveInspectionCard } from '@/world/scenes/villageInteractables';
import { VILLAGE_LANDMARKS, getLandmarkById } from '@/world/scenes/villageTopology';
import {
  computeMonotonicRemainingMs,
} from '@/features/celebrations/countdownClock';
import {
  getPassportProgress,
  loadExplorerPassport,
  recordPassportVisit,
  type PassportState,
} from '@/features/passport/explorerPassport';
import { downloadPostcardFromDataUrl } from '@/features/photo/postcardExport';
import { fetchAuthoritativeTime } from '@/services/destinationsService';
import HvBrandMark from '@/components/ui/HvBrandMark.vue';
import DestinationInspectModal from './DestinationInspectModal.vue';
import InteractionPromptHud from './InteractionPromptHud.vue';
import MobileControlsOverlay from './MobileControlsOverlay.vue';
import ExplorerPassportModal from '@/features/passport/ExplorerPassportModal.vue';
import LetterReaderOverlay from '@/features/letters/LetterReaderOverlay.vue';
import ObservatoryOverlay from '@/features/celebrations/ObservatoryOverlay.vue';
import CozyCabinOverlay from '@/features/cabin/CozyCabinOverlay.vue';
import GiftWorkshopOverlay from '@/features/gifts/GiftWorkshopOverlay.vue';
import WishingGardenOverlay from '@/features/wishes/WishingGardenOverlay.vue';
import KindnessSquareOverlay from '@/features/kindness/KindnessSquareOverlay.vue';
import MemoryLaneOverlay from '@/features/memories/MemoryLaneOverlay.vue';

const props = defineProps<{
  focusedLandmark: DestinationId;
}>();

const emit = defineEmits<{
  'select-landmark': [id: DestinationId];
  'open-2d-map': [];
}>();

const QUALITY_LABELS: Record<QualityPreset, string> = {
  low: 'Simple',
  medium: 'Balanced',
  high: 'Best',
};

const worldStore = useWorldStore();
const worldFrameRef = ref<HTMLElement | null>(null);
const canvasHost = ref<HTMLElement | null>(null);

// CRITICAL BOUNDARY RULE: Never wrap WorldManager / Three.js / Rapier objects in Vue reactive()
let worldManager: WorldManager | null = null;

const isLoading = ref(true);
const loadPercent = ref(0);
const isSceneTransitioning = ref(false);
const transitionTargetScene = ref<DestinationId>('christmas-village');
let sceneTransitionReleaseTimer: ReturnType<typeof setTimeout> | null = null;

const loadStatusMessage = computed(() => {
  if (loadPercent.value < 35) return 'Shaping the snowy alpine plaza…';
  if (loadPercent.value < 75) return 'Hanging warm village lanterns…';
  return 'Opening the village gates…';
});
const runtimeError = ref<string | null>(null);
const interactionError = ref<string | null>(null);
const contextLost = ref(false);
const isPaused = ref(false);
const isSettingsOpen = ref(false);
const isPassportOpen = ref(false);
const isPhotoMode = ref(false);
const isCapturingPostcard = ref(false);
const photoShutterFlash = ref(false);
const photoStatusText = ref<string | null>(null);
let photoStatusTimer: ReturnType<typeof setTimeout> | null = null;

const passportState = ref<PassportState>(loadExplorerPassport());
const passportProgress = computed(() => getPassportProgress(passportState.value));
const passportToast = ref<{ title: string; detail: string; complete: boolean } | null>(null);
let passportToastTimer: ReturnType<typeof setTimeout> | null = null;

const isExpanded = ref(false);
const isWorldHovered = ref(false);
const showTelemetry = ref(false);
const showTouchControls = ref(false);
const viewportWidth = ref(typeof window !== 'undefined' ? window.innerWidth : 1280);
const viewportHeight = ref(typeof window !== 'undefined' ? window.innerHeight : 720);
const isMobileViewport = ref(false);
const isPortraitPhone = ref(false);
let enteredNativeFullscreen = false;
const telemetry = ref<WorldTelemetry | null>(null);
const activePrompt = ref<ActiveInteractionPrompt | null>(null);
const seatedBenchLabel = ref<string | null>(null);
const activeInspectionCard = ref<ActiveInspectionCard | null>(null);
const activeSceneId = ref<DestinationId>('christmas-village');
const isLetterReaderOpen = ref(false);
let closeLetterDeskCallback: (() => void) | null = null;
const activeDestinationExperience = ref<DestinationId | null>(null);
let closeDestinationCallback: (() => void) | null = null;
const cabinMix = ref<CabinAudioMix>({ fire: 0.45, wind: 0.65, chimes: 0.5 });

// Authoritative Philippine-time (Asia/Manila) automatic Midnight 2027 Fireworks Finale watcher
const midnightBannerVisible = ref(false);
let midnightSyncedRemainingMs: number | null = null;
let midnightSyncedMonotonicMs = 0;
let midnightAlreadyCelebrated = false;
let midnightTickTimer: ReturnType<typeof setInterval> | null = null;

const activeLandmark = computed(() =>
  getLandmarkById(activeSceneId.value === 'letter-house' ? 'letter-house' : props.focusedLandmark),
);

/**
 * Automatically switches portrait handheld phones into a horizontal landscape stage
 * whenever native screen.orientation.lock('landscape') is unavailable (e.g. iOS Safari).
 * Strictly NEVER rotates laptops, desktops, 2-in-1 touchscreens, or tablets sideways.
 */
const isCssLandscapeRotated = computed(
  () =>
    isExpanded.value &&
    isPortraitPhone.value &&
    viewportHeight.value > viewportWidth.value,
);

const isCompactLandscape = computed(
  () =>
    isExpanded.value &&
    (isCssLandscapeRotated.value || (isMobileViewport.value && viewportHeight.value <= 540)),
);

const expandedFrameStyle = computed<Record<string, string> | undefined>(() => {
  if (!isExpanded.value) return undefined;
  // On laptops, desktops, and landscape screens, let pure CSS (position: fixed; inset: 0; width: 100%; height: 100%)
  // fill the viewport seamlessly across any Windows DPI scaling, browser zoom, or window resize.
  if (isCssLandscapeRotated.value) {
    return {
      width: `${viewportHeight.value}px`,
      height: `${viewportWidth.value}px`,
    };
  }
  return undefined;
});

function detectMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const hasAnyFinePointer = Boolean(window.matchMedia?.('(any-pointer: fine)').matches);
  const hasCoarsePointer = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  const touchUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  // Laptops (including 2-in-1 touchscreens) always report any-pointer: fine (trackpad/mouse) and non-mobile UA
  return touchUa || (hasCoarsePointer && !hasAnyFinePointer);
}

function detectHandheldPhone(): boolean {
  if (typeof window === 'undefined') return false;
  const phoneUa = /iPhone|iPod|Android.*Mobile|Windows Phone/i.test(navigator.userAgent);
  const minScreen = Math.min(window.screen?.width || 9999, window.screen?.height || 9999);
  return phoneUa && minScreen <= 560;
}

function syncViewportMetrics(): void {
  if (typeof window === 'undefined') return;
  const vv = window.visualViewport;
  viewportWidth.value = Math.round(vv ? vv.width : window.innerWidth);
  viewportHeight.value = Math.round(vv ? vv.height : window.innerHeight);
  isMobileViewport.value = detectMobileDevice();
  isPortraitPhone.value = detectHandheldPhone();
}

function setPageScrollLocked(locked: boolean): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('hv-scroll-locked', locked);
  document.body.classList.toggle('hv-scroll-locked', locked);
}

function scheduleCanvasResize(): void {
  void nextTick(() => {
    window.requestAnimationFrame(() => {
      worldManager?.forceResize();
    });
  });
}

async function mountWorld(): Promise<void> {
  if (!canvasHost.value) return;

  isLoading.value = true;
  loadPercent.value = 5;
  runtimeError.value = null;
  interactionError.value = null;
  contextLost.value = false;
  activePrompt.value = null;
  activeInspectionCard.value = null;

  if (import.meta.env.DEV) {
    delete (window as unknown as Record<string, unknown>).__HV_PROFILE__;
  }
  if (worldManager) {
    await worldManager.dispose();
    worldManager = null;
  }

  try {
    worldManager = new WorldManager({
      container: canvasHost.value,
      qualityPreset: worldStore.qualityPreset,
      reducedMotion: worldStore.reducedMotion,
      audioEnabled: worldStore.audioEnabled,
      avatarOutfit: worldStore.avatarOutfit,
      callbacks: {
        onLoadingProgress: (pct) => {
          loadPercent.value = pct;
        },
        onReady: () => {
          isLoading.value = false;
          stampLandmark('christmas-village', true);
          void initMidnightWatcher();
          if (isExpanded.value) {
            worldManager?.setExpandedFullscreen(true);
            worldManager?.setCanvasRotated90(isCssLandscapeRotated.value);
            scheduleCanvasResize();
          }
          if (props.focusedLandmark !== 'christmas-village') {
            worldManager?.travelToLandmark(props.focusedLandmark);
          }
          if (import.meta.env.DEV && worldManager) {
            const wm = worldManager;
            (window as unknown as Record<string, unknown>).__HV_PROFILE__ = {
              getTelemetry: () => wm.getLatestTelemetry(),
              getMemory: () => wm.getMemorySnapshot(),
              getAvatar: () => wm.getAvatarDiagnostics(),
              getReducedMotion: () => worldStore.reducedMotion,
              setReducedMotion: (reduced: boolean) => {
                worldStore.setReducedMotion(reduced);
              },
              setPreset: (preset: QualityPreset) => {
                worldStore.setQualityPreset(preset);
              },
              enterLetterHouse: () => wm.enterLetterHouse(),
              returnToPlaza: () => wm.returnToVillagePlaza('letter-house'),
              runTransitionCycles: async (cycles = 10) => {
                const samples: Array<{ cycle: number; scene: string; geometries: number; textures: number; jsHeapMb: number | null }> = [];
                const readHeap = () => {
                  const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
                  return mem ? Math.round((mem.usedJSHeapSize / 1048576) * 10) / 10 : null;
                };
                samples.push({ cycle: 0, scene: 'baseline-plaza', ...wm.getMemorySnapshot(), jsHeapMb: readHeap() });
                for (let c = 1; c <= cycles; c++) {
                  await wm.enterLetterHouse();
                  samples.push({ cycle: c, scene: 'letter-house', ...wm.getMemorySnapshot(), jsHeapMb: readHeap() });
                  await wm.returnToVillagePlaza('letter-house');
                  samples.push({ cycle: c, scene: 'christmas-village', ...wm.getMemorySnapshot(), jsHeapMb: readHeap() });
                }
                return samples;
              },
            };
          }
        },
        onTelemetry: (sample) => {
          telemetry.value = sample;
        },
        onPromptChanged: (prompt) => {
          activePrompt.value = prompt;
        },
        onInspectionCardChanged: (card) => {
          activeInspectionCard.value = card;
        },
        onSceneChanged: (sceneId) => {
          activeSceneId.value = sceneId;
          stampLandmark(sceneId, sceneId === 'christmas-village');
          if (sceneId !== 'letter-house' && isLetterReaderOpen.value) {
            isLetterReaderOpen.value = false;
            closeLetterDeskCallback = null;
          }
          if (activeDestinationExperience.value !== null) {
            activeDestinationExperience.value = null;
            closeDestinationCallback = null;
          }
        },
        onSceneTransitionChanged: (transitioning, targetScene) => {
          if (sceneTransitionReleaseTimer !== null) {
            clearTimeout(sceneTransitionReleaseTimer);
            sceneTransitionReleaseTimer = null;
          }
          transitionTargetScene.value = targetScene;
          if (transitioning) {
            isSceneTransitioning.value = true;
          } else {
            // Brief smooth hold so scene geometry & first lit frame settle cleanly before veil lifts
            const holdMs = worldStore.reducedMotion ? 40 : 220;
            sceneTransitionReleaseTimer = setTimeout(() => {
              sceneTransitionReleaseTimer = null;
              isSceneTransitioning.value = false;
            }, holdMs);
          }
        },
        onLetterDeskOpened: (onCloseComplete) => {
          stampLandmark('letter-house');
          closeLetterDeskCallback = onCloseComplete;
          isLetterReaderOpen.value = true;
        },
        onDestinationExperienceOpened: (id, onCloseComplete) => {
          stampLandmark(id);
          closeDestinationCallback = onCloseComplete;
          if (worldManager) {
            cabinMix.value = worldManager.getCabinAudioMix();
          }
          activeDestinationExperience.value = id;
        },
        onDestinationExperienceClosed: () => {
          activeDestinationExperience.value = null;
          closeDestinationCallback = null;
        },
        onSeatedChanged: (seated, label) => {
          seatedBenchLabel.value = seated ? (label ?? 'Plaza Bench') : null;
        },
        onPauseRequested: () => {
          if (isPhotoMode.value) {
            exitPhotoMode();
            return;
          }
          if (isPassportOpen.value) {
            closePassportModal();
            return;
          }
          if (activeDestinationExperience.value !== null) {
            onCloseDestinationExperience();
            return;
          }
          if (isLetterReaderOpen.value) {
            onCloseLetterReader();
            return;
          }
          toggleSettingsModal();
        },
        onInteractionError: (msg) => {
          interactionError.value = msg;
        },
        onContextLost: (lost) => {
          contextLost.value = lost;
        },
        onError: (msg) => {
          isLoading.value = false;
          runtimeError.value = msg;
        },
      },
    });

    await worldManager.start();
  } catch (err) {
    isLoading.value = false;
    runtimeError.value =
      err instanceof Error ? err.message : 'Unable to start the 3D Christmas Village.';
  }
}

function toggleSettingsModal(): void {
  if (isPassportOpen.value) {
    isPassportOpen.value = false;
  }
  isSettingsOpen.value = !isSettingsOpen.value;
  isPaused.value = isSettingsOpen.value;
  worldManager?.setPaused(isPaused.value);
}

function closeSettingsModal(): void {
  isSettingsOpen.value = false;
  isPaused.value = false;
  worldManager?.setPaused(false);
}

function openPassportModal(): void {
  if (isSettingsOpen.value) {
    isSettingsOpen.value = false;
  }
  passportToast.value = null;
  passportState.value = loadExplorerPassport();
  isPassportOpen.value = true;
  isPaused.value = true;
  worldManager?.setPaused(true);
}

function closePassportModal(): void {
  isPassportOpen.value = false;
  isPaused.value = false;
  worldManager?.setPaused(false);
}

function stampLandmark(id: DestinationId, silent = false): void {
  const res = recordPassportVisit(id);
  passportState.value = res.state;
  if (!res.newlyStamped) return;

  if (passportToastTimer !== null) {
    clearTimeout(passportToastTimer);
    passportToastTimer = null;
  }

  if (res.justCompletedAll) {
    worldManager?.triggerObservatoryFireworks(4);
    worldManager?.playFestiveChime('gift');
    passportToast.value = {
      title: 'All 8 Village Stamps Collected!',
      detail: 'Master Explorer badge unlocked — open Passport to save it.',
      complete: true,
    };
    return;
  }

  if (!silent) {
    const progress = getPassportProgress(res.state);
    passportToast.value = {
      title: `Passport Stamped · ${res.landmark.shortLabel}`,
      detail: `${progress.count} of ${progress.total} landmarks visited`,
      complete: false,
    };
    passportToastTimer = setTimeout(() => {
      passportToastTimer = null;
      passportToast.value = null;
    }, 4200);
  }
}

function onReplayPassportFireworks(): void {
  closePassportModal();
  worldManager?.triggerObservatoryFireworks(4);
  worldManager?.playFestiveChime('gift');
}

function enterPhotoMode(): void {
  if (isSettingsOpen.value) closeSettingsModal();
  if (isPassportOpen.value) closePassportModal();
  photoStatusText.value = null;
  isPhotoMode.value = true;
}

function exitPhotoMode(): void {
  isPhotoMode.value = false;
  photoStatusText.value = null;
}

async function onCapturePostcard(): Promise<void> {
  if (!worldManager || isCapturingPostcard.value) return;
  isCapturingPostcard.value = true;

  try {
    const snapshotUrl = worldManager.captureSnapshotDataUrl();
    if (!snapshotUrl) {
      photoStatusText.value = 'Could not capture frame — try again in a moment.';
      return;
    }

    if (!worldStore.reducedMotion) {
      photoShutterFlash.value = true;
      setTimeout(() => {
        photoShutterFlash.value = false;
      }, 240);
    }

    worldManager.playFestiveChime('gift');

    const ok = await downloadPostcardFromDataUrl(snapshotUrl, {
      landmarkName: activeLandmark.value.name,
    });

    if (photoStatusTimer !== null) {
      clearTimeout(photoStatusTimer);
    }
    photoStatusText.value = ok
      ? 'Winter Postcard PNG saved!'
      : 'Unable to save image on this browser.';
    photoStatusTimer = setTimeout(() => {
      photoStatusTimer = null;
      photoStatusText.value = null;
    }, 3000);
  } finally {
    isCapturingPostcard.value = false;
  }
}

function selectAvatarOutfit(theme: AvatarOutfitTheme): void {
  worldStore.setAvatarOutfit(theme);
}

async function enterExpandedMode(): Promise<void> {
  if (isExpanded.value) return;

  if (isSettingsOpen.value) {
    closeSettingsModal();
  }

  syncViewportMetrics();
  isExpanded.value = true;
  setPageScrollLocked(true);
  triggerDeferredWorldMount();
  worldManager?.setExpandedFullscreen(true);
  worldManager?.recenterCamera();

  // On PC web, full-tab (100vw x 100dvh) keeps Esc available inside the game (closing letters,
  // standing up from benches, opening settings) without Chrome's fullscreen toast hijacking Esc.
  // On mobile devices, attempt native fullscreen + landscape orientation lock (Android Chrome/Edge/Firefox);
  // on iOS Safari or devices where lock() is unsupported, isCssLandscapeRotated renders a true horizontal stage.
  if (isMobileViewport.value && worldFrameRef.value) {
    showTouchControls.value = true;
    try {
      if (typeof worldFrameRef.value.requestFullscreen === 'function') {
        await worldFrameRef.value.requestFullscreen();
        enteredNativeFullscreen = true;
      }
    } catch {
      enteredNativeFullscreen = false;
    }

    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (mode: string) => Promise<void>;
      };
      if (typeof orientation?.lock === 'function') {
        await orientation.lock('landscape');
      }
    } catch {
      // Expected on iOS Safari & portrait simulators — CSS landscape stage takes over seamlessly
    }
  }

  syncViewportMetrics();
  scheduleCanvasResize();
}

async function toggleExpand(): Promise<void> {
  if (isExpanded.value) {
    await exitExpandedMode();
    return;
  }
  await enterExpandedMode();
}

async function exitExpandedMode(): Promise<void> {
  isExpanded.value = false;
  setPageScrollLocked(false);

  try {
    const orientation = screen.orientation as ScreenOrientation & { unlock?: () => void };
    orientation?.unlock?.();
  } catch {
    // Ignore unsupported unlock
  }

  if (
    enteredNativeFullscreen &&
    typeof document !== 'undefined' &&
    document.fullscreenElement === worldFrameRef.value
  ) {
    try {
      await document.exitFullscreen();
    } catch {
      // Ignore fullscreen exit rejection
    }
  }
  enteredNativeFullscreen = false;
  syncViewportMetrics();
  scheduleCanvasResize();
}

function onFullscreenChange(): void {
  if (enteredNativeFullscreen && !document.fullscreenElement && isExpanded.value) {
    enteredNativeFullscreen = false;
    void exitExpandedMode();
  }
  syncViewportMetrics();
  scheduleCanvasResize();
}

function onWorldPointerEnter(ev: PointerEvent): void {
  if (ev.pointerType !== 'touch') {
    isWorldHovered.value = true;
  }
}

function onWorldPointerLeave(): void {
  isWorldHovered.value = false;
}

function selectQuality(preset: QualityPreset): void {
  worldStore.setQualityPreset(preset);
}

function toggleAudio(): void {
  worldStore.setAudioEnabled(!worldStore.audioEnabled);
}

function toggleReducedMotion(): void {
  worldStore.setReducedMotion(!worldStore.reducedMotion);
}

function onSelectLandmark(id: DestinationId): void {
  const alreadyFocused = id === props.focusedLandmark;
  stampLandmark(id);
  emit('select-landmark', id);
  closeSettingsModal();
  // When clicking the already-selected landmark, recenter directly to it; otherwise the focusedLandmark watcher travels once cleanly
  if (alreadyFocused) {
    void worldManager?.travelToLandmark(id);
  }
}

function onSwitchTo2D(): void {
  closeSettingsModal();
  if (isExpanded.value) {
    void exitExpandedMode();
  }
  emit('open-2d-map');
}

function onExitFromSettings(): void {
  closeSettingsModal();
  void exitExpandedMode();
}

function onJoystickMove(x: number, y: number, sprint = false): void {
  worldManager?.setVirtualJoystick(x, y, sprint);
}

function onTouchLookDelta(dx: number, dy: number): void {
  worldManager?.addTouchLookDelta(dx, dy);
}

function onTriggerInteract(): void {
  worldManager?.triggerInteract();
}

function onTriggerJump(): void {
  worldManager?.triggerJump();
}

function onStandUp(): void {
  worldManager?.standUpFromBench();
}

function onCloseInspectionCard(): void {
  worldManager?.dismissActiveInteraction();
}

function onCloseLetterReader(): void {
  isLetterReaderOpen.value = false;
  if (closeLetterDeskCallback) {
    const finish = closeLetterDeskCallback;
    closeLetterDeskCallback = null;
    finish();
  } else {
    worldManager?.dismissActiveInteraction();
  }
}

function onCloseDestinationExperience(): void {
  activeDestinationExperience.value = null;
  if (closeDestinationCallback) {
    const finish = closeDestinationCallback;
    closeDestinationCallback = null;
    worldManager?.dismissActiveInteraction();
    finish();
  } else {
    worldManager?.dismissActiveInteraction();
  }
}

function onTriggerFireworks(): void {
  worldManager?.triggerObservatoryFireworks(3);
}

function onGiftUnwrapped(): void {
  worldManager?.playFestiveChime('gift');
}

function onWishPlaced(): void {
  worldManager?.releaseWishLantern();
}

function onKindnessShared(): void {
  worldManager?.playFestiveChime('kindness');
}

function launchMidnightCelebration(): void {
  if (midnightAlreadyCelebrated) return;
  midnightAlreadyCelebrated = true;
  midnightBannerVisible.value = true;
  worldManager?.playFestiveChime('gift');
  worldManager?.triggerObservatoryFireworks(5);
}

async function initMidnightWatcher(): Promise<void> {
  try {
    const t0 = performance.now();
    const snapshot = await fetchAuthoritativeTime();
    const rttHalf = (performance.now() - t0) / 2;
    midnightSyncedRemainingMs = Math.max(0, snapshot.remaining_ms - rttHalf);
    midnightSyncedMonotonicMs = performance.now();

    if (snapshot.has_arrived || midnightSyncedRemainingMs === 0) {
      // Only celebrate automatically if arriving during the first 10 minutes after midnight
      // so visitors arriving days later don't get startled on every reload.
      const elapsedSinceMidnight = snapshot.server_epoch_ms - snapshot.target_epoch_ms;
      if (elapsedSinceMidnight >= 0 && elapsedSinceMidnight < 600_000) {
        launchMidnightCelebration();
      } else {
        midnightAlreadyCelebrated = true;
      }
      return;
    }

    if (midnightTickTimer !== null) {
      clearInterval(midnightTickTimer);
    }
    midnightTickTimer = setInterval(() => {
      if (midnightSyncedRemainingMs === null || midnightAlreadyCelebrated) return;
      const remaining = computeMonotonicRemainingMs(
        midnightSyncedRemainingMs,
        midnightSyncedMonotonicMs,
        performance.now(),
      );
      if (remaining === 0) {
        launchMidnightCelebration();
        if (midnightTickTimer !== null) {
          clearInterval(midnightTickTimer);
          midnightTickTimer = null;
        }
      }
    }, 1000);
  } catch {
    // Non-blocking: Observatory overlay has its own retryable time sync
  }
}

function onUpdateCabinMix(mix: CabinAudioMix): void {
  cabinMix.value = mix;
  worldManager?.setCabinAudioMix(mix);
}

function onCabinReaction(): void {
  worldManager?.playFestiveChime('kindness');
}

async function onPlayEnvelopeAnimation(): Promise<void> {
  await worldManager?.playLetterEnvelopeOpen();
}

function onResetEnvelope(): void {
  worldManager?.resetLetterEnvelope();
}

async function onEnterLetterHouseDirect(): Promise<void> {
  closeSettingsModal();
  await worldManager?.enterLetterHouse();
}

async function onReturnToPlaza(): Promise<void> {
  isLetterReaderOpen.value = false;
  closeLetterDeskCallback = null;
  closeSettingsModal();
  await worldManager?.returnToVillagePlaza('letter-house');
}

function onOpenLetterDeskQuick(): void {
  if (worldManager) {
    void worldManager.openLetterDeskQuick();
  } else {
    isLetterReaderOpen.value = true;
  }
}

async function onReloadSceneCheck(): Promise<void> {
  await worldManager?.reloadActiveScene();
}

watch(
  () => worldStore.qualityPreset,
  (preset) => {
    worldManager?.setQualityPreset(preset);
  },
);

watch(
  () => worldStore.reducedMotion,
  (reduced) => {
    worldManager?.setReducedMotion(reduced);
  },
);

watch(
  () => worldStore.audioEnabled,
  (enabled) => {
    void worldManager?.setAudioEnabled(enabled);
  },
);

watch(
  () => worldStore.avatarOutfit,
  (outfit) => {
    worldManager?.setAvatarOutfit(outfit);
  },
);

watch(
  () => props.focusedLandmark,
  (id) => {
    worldManager?.travelToLandmark(id);
  },
);

watch(
  isCssLandscapeRotated,
  (rotated) => {
    worldManager?.setCanvasRotated90(rotated);
    scheduleCanvasResize();
  },
  { immediate: true },
);

let mountDeferredObserver: IntersectionObserver | null = null;
let hasTriggeredMount = false;

function triggerDeferredWorldMount(): void {
  if (hasTriggeredMount) return;
  hasTriggeredMount = true;
  if (mountDeferredObserver) {
    mountDeferredObserver.disconnect();
    mountDeferredObserver = null;
  }
  void mountWorld();
}

watch(isExpanded, (expanded) => {
  worldManager?.setExpandedFullscreen(expanded);
  if (expanded) {
    triggerDeferredWorldMount();
  }
  scheduleCanvasResize();
});

onMounted(() => {
  syncViewportMetrics();
  showTouchControls.value = isMobileViewport.value;
  window.addEventListener('resize', syncViewportMetrics, { passive: true });
  window.addEventListener('orientationchange', syncViewportMetrics, { passive: true });
  window.visualViewport?.addEventListener('resize', syncViewportMetrics, { passive: true });
  document.addEventListener('fullscreenchange', onFullscreenChange);

  // On mobile touch devices, defer heavy Rapier WASM + 3D Village init until the user scrolls near
  // #village-world so initial hero paint & scrolling stay completely lag-free.
  if (
    isMobileViewport.value &&
    typeof IntersectionObserver !== 'undefined' &&
    worldFrameRef.value
  ) {
    mountDeferredObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          triggerDeferredWorldMount();
        }
      },
      { rootMargin: '260px 0px' },
    );
    mountDeferredObserver.observe(worldFrameRef.value);
  } else {
    triggerDeferredWorldMount();
  }
});

onBeforeUnmount(() => {
  if (sceneTransitionReleaseTimer !== null) {
    clearTimeout(sceneTransitionReleaseTimer);
    sceneTransitionReleaseTimer = null;
  }
  if (midnightTickTimer !== null) {
    clearInterval(midnightTickTimer);
    midnightTickTimer = null;
  }
  if (passportToastTimer !== null) {
    clearTimeout(passportToastTimer);
    passportToastTimer = null;
  }
  if (photoStatusTimer !== null) {
    clearTimeout(photoStatusTimer);
    photoStatusTimer = null;
  }
  if (mountDeferredObserver) {
    mountDeferredObserver.disconnect();
    mountDeferredObserver = null;
  }
  setPageScrollLocked(false);
  window.removeEventListener('resize', syncViewportMetrics);
  window.removeEventListener('orientationchange', syncViewportMetrics);
  window.visualViewport?.removeEventListener('resize', syncViewportMetrics);
  document.removeEventListener('fullscreenchange', onFullscreenChange);
  try {
    (screen.orientation as ScreenOrientation & { unlock?: () => void })?.unlock?.();
  } catch {
    // Ignore
  }
  if (import.meta.env.DEV) {
    delete (window as unknown as Record<string, unknown>).__HV_PROFILE__;
  }
  if (worldManager) {
    const manager = worldManager;
    worldManager = null;
    void manager.dispose();
  }
});

defineExpose({
  enterGameMode: enterExpandedMode,
  exitGameMode: exitExpandedMode,
});
</script>

<template>
  <Teleport to="body">
    <div v-if="isExpanded" class="hv-fullscreen-shield" aria-hidden="true" />
  </Teleport>

  <div
    ref="worldFrameRef"
    class="hv-world-frame"
    :class="{
      'hv-world-frame--expanded': isExpanded,
      'hv-world-frame--mobile-landscape': isCssLandscapeRotated,
      'hv-world-frame--compact-landscape': isCompactLandscape,
    }"
    :style="expandedFrameStyle"
    role="region"
    aria-label="HolidayVerse 2026 Explorable 3D Christmas Village"
    @pointerenter="onWorldPointerEnter"
    @pointerleave="onWorldPointerLeave"
  >
    <div ref="canvasHost" class="hv-canvas-host" />

    <!-- Minimal Single-Row Top HUD (hidden cleanly in 3D Photo Mode) -->
    <div v-if="!isPhotoMode" class="hv-hud-top-stack">
      <div class="hv-hud-top">
        <div
          class="hv-hud-title-pill"
          :class="{ 'hv-hud-title-pill--hidden': isWorldHovered }"
        >
          <span class="hv-hud-dot" aria-hidden="true" />
          <div class="hv-hud-title-copy">
            <strong>{{ activeLandmark.name }}</strong>
            <span>
              {{
                activeSceneId === 'letter-house'
                  ? 'Walk up to the desk & press E to read a letter'
                  : 'Walk with arrows or WASD · Drag to look · Press E to visit'
              }}
            </span>
          </div>
        </div>

        <div class="hv-hud-actions">
          <button
            v-if="activeSceneId === 'letter-house'"
            type="button"
            class="hv-hud-btn hv-hud-btn--accent"
            @click="onOpenLetterDeskQuick"
          >
            <MailOpen :size="16" aria-hidden="true" />
            <span>Open a Letter</span>
          </button>

          <button
            v-if="activeSceneId === 'letter-house'"
            type="button"
            class="hv-hud-btn"
            aria-label="Back to Christmas Village Plaza"
            @click="onReturnToPlaza"
          >
            <ArrowLeft :size="16" aria-hidden="true" />
            <span class="hv-label-full">Back to Plaza</span>
            <span class="hv-label-compact">Plaza</span>
          </button>

          <button
            v-else
            type="button"
            class="hv-hud-btn hv-hud-btn--accent"
            @click="onEnterLetterHouseDirect"
          >
            <MailOpen :size="16" aria-hidden="true" />
            <span>Letter House</span>
          </button>

          <button
            type="button"
            class="hv-hud-btn hv-hud-btn--passport"
            :class="{ 'hv-hud-btn--passport-done': passportProgress.complete }"
            :aria-label="`Village Explorer Passport: ${passportProgress.count} of ${passportProgress.total} stamps`"
            title="Village Explorer Passport"
            @click="openPassportModal"
          >
            <Compass :size="16" aria-hidden="true" />
            <span>{{ passportProgress.count }}/{{ passportProgress.total }}</span>
          </button>

          <button
            type="button"
            class="hv-hud-btn hv-hud-btn--icon"
            aria-label="Open 3D Photo Mode"
            title="3D Photo Mode — Save a Winter Postcard"
            @click="enterPhotoMode"
          >
            <Camera :size="16" aria-hidden="true" />
          </button>

          <button
            type="button"
            class="hv-hud-btn hv-hud-btn--settings"
            :class="{ 'hv-hud-btn--active': isSettingsOpen }"
            :aria-expanded="isSettingsOpen"
            aria-label="Village Settings"
            title="Village Settings & Controls (Esc)"
            @click="toggleSettingsModal"
          >
            <Settings :size="16" aria-hidden="true" />
            <span class="hv-label-full">Settings</span>
          </button>

          <button
            type="button"
            class="hv-hud-btn"
            :class="isExpanded ? 'hv-hud-btn--exit' : 'hv-hud-btn--icon'"
            :aria-label="isExpanded ? 'Exit full-screen village' : 'Enter full-screen 3D village'"
            :title="isExpanded ? 'Return to HolidayVerse page' : 'Enter full-screen 3D game'"
            @click="toggleExpand"
          >
            <Minimize2 v-if="isExpanded" :size="15" aria-hidden="true" />
            <Maximize2 v-else :size="16" aria-hidden="true" />
            <span v-if="isExpanded">Exit</span>
          </button>
        </div>
      </div>

      <!-- Optional Performance Info Bar (toggled inside Settings) -->
      <div v-if="showTelemetry && telemetry" class="hv-telemetry" aria-live="polite">
        <span>FPS: <strong>{{ telemetry.fps }}</strong></span>
        <span>Calls: <strong>{{ telemetry.drawCalls }}</strong></span>
        <span>Tris: <strong>{{ telemetry.triangles.toLocaleString() }}</strong></span>
        <span>Geo: <strong>{{ telemetry.geometries }}</strong></span>
        <span>Tex: <strong>{{ telemetry.textures }}</strong></span>
        <button type="button" class="hv-telemetry-reload" @click="onReloadSceneCheck">
          Refresh View
        </button>
      </div>

      <!-- Automatic Philippine-Time New Year 2027 Midnight Celebration Banner -->
      <div v-if="midnightBannerVisible" class="hv-midnight-toast" role="status" aria-live="polite">
        <Sparkles :size="15" aria-hidden="true" />
        <span>Happy New Year 2027! Celebrating midnight in Philippine Time.</span>
        <button type="button" class="hv-midnight-replay" @click="worldManager?.triggerObservatoryFireworks(5)">
          Replay Fireworks
        </button>
        <button type="button" class="hv-toast-close" @click="midnightBannerVisible = false">
          Dismiss
        </button>
      </div>

      <!-- Village Explorer Passport Stamp Toast -->
      <div
        v-if="passportToast"
        class="hv-passport-toast"
        :class="{ 'hv-passport-toast--complete': passportToast.complete }"
        role="status"
        aria-live="polite"
      >
        <Compass :size="15" aria-hidden="true" />
        <span><strong>{{ passportToast.title }}</strong> — {{ passportToast.detail }}</span>
        <button type="button" class="hv-midnight-replay" @click="openPassportModal">
          {{ passportToast.complete ? 'Claim Badge' : 'Passport' }}
        </button>
        <button type="button" class="hv-toast-close" @click="passportToast = null">
          Dismiss
        </button>
      </div>

      <!-- Friendly Recoverable Notice Toast -->
      <div v-if="interactionError" class="hv-error-toast" role="alert">
        <span>{{ interactionError }}</span>
        <button type="button" class="hv-toast-close" @click="interactionError = null">
          Okay
        </button>
      </div>
    </div>

    <!-- Seated Bench Stand-Up Prompt -->
    <div
      v-if="
        seatedBenchLabel &&
          !isPhotoMode &&
          !isLoading &&
          !isSettingsOpen &&
          !isPassportOpen &&
          !activeInspectionCard &&
          !isLetterReaderOpen &&
          !activeDestinationExperience
      "
      class="hv-seated-pill"
      role="status"
      aria-live="polite"
    >
      <span>Resting on {{ seatedBenchLabel }} · Drag to look around</span>
      <button type="button" class="hv-stand-btn" @click="onStandUp">
        Stand Up (E / WASD)
      </button>
    </div>

    <!-- Contextual Proximity Interaction Prompt -->
    <InteractionPromptHud
      v-if="
        !seatedBenchLabel &&
          !isPhotoMode &&
          !isLoading &&
          !isSettingsOpen &&
          !isPassportOpen &&
          !activeInspectionCard &&
          !isLetterReaderOpen &&
          !activeDestinationExperience
      "
      :prompt="activePrompt"
      :elevated-for-touch="showTouchControls"
      :compact-landscape="isCompactLandscape"
      @activate="onTriggerInteract"
    />

    <!-- Mobile Dual-Thumb Virtual Joystick & Seamless Touch Camera Controls -->
    <MobileControlsOverlay
      v-if="
        showTouchControls &&
          !isPhotoMode &&
          !isLoading &&
          !isSettingsOpen &&
          !isPassportOpen &&
          !activeInspectionCard &&
          !isLetterReaderOpen &&
          !activeDestinationExperience
      "
      :has-active-prompt="Boolean(activePrompt)"
      :prompt-action-hint="activePrompt?.actionHint"
      :has-bottom-dock="activeSceneId === 'christmas-village'"
      :is-expanded="isExpanded"
      :rotated90="isCssLandscapeRotated"
      :compact-landscape="isCompactLandscape"
      :reduced-motion="worldStore.reducedMotion"
      @joystick-move="onJoystickMove"
      @look-delta="onTouchLookDelta"
      @interact="onTriggerInteract"
      @jump="onTriggerJump"
    />

    <!-- Bottom Quick-Travel Landmark Bar -->
    <nav
      v-if="activeSceneId === 'christmas-village' && !isPhotoMode"
      class="hv-hud-bottom-wrap"
      aria-label="Visit a village destination"
    >
      <div class="hv-hud-bottom">
        <button
          v-for="item in VILLAGE_LANDMARKS"
          :key="item.id"
          type="button"
          class="hv-landmark-chip"
          :class="{ 'hv-landmark-chip--active': item.id === focusedLandmark }"
          :aria-pressed="item.id === focusedLandmark"
          @click="onSelectLandmark(item.id)"
        >
          {{ item.shortLabel }}
        </button>
      </div>
    </nav>

    <!-- 3D Photo Mode Floating Shutter Controls & Flash -->
    <div v-if="photoShutterFlash" class="hv-shutter-flash" aria-hidden="true" />
    <div
      v-if="isPhotoMode && !isLoading"
      class="hv-photo-bar-wrap"
      role="region"
      aria-label="3D Photo Mode controls"
    >
      <div class="hv-photo-bar">
        <span class="hv-photo-hint" role="status" aria-live="polite">
          {{ photoStatusText ?? `Photo Mode · Drag to frame ${activeLandmark.shortLabel}` }}
        </span>
        <div class="hv-photo-actions">
          <button
            type="button"
            class="hv-photo-shutter"
            :disabled="isCapturingPostcard"
            @click="onCapturePostcard"
          >
            <Check v-if="photoStatusText && photoStatusText.includes('saved')" :size="16" aria-hidden="true" />
            <Camera v-else :size="16" aria-hidden="true" />
            <span>{{ isCapturingPostcard ? 'Saving…' : 'Save Postcard PNG' }}</span>
          </button>
          <button type="button" class="hv-photo-exit" @click="exitPhotoMode">
            <X :size="15" aria-hidden="true" />
            <span>Done</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Village Explorer Passport Modal -->
    <ExplorerPassportModal
      :open="isPassportOpen"
      :passport="passportState"
      @close="closePassportModal"
      @visit-landmark="onSelectLandmark"
      @replay-fireworks="onReplayPassportFireworks"
    />

    <!-- Letters You Needed Reading Overlay -->
    <LetterReaderOverlay
      :open="isLetterReaderOpen"
      :play-envelope-animation="onPlayEnvelopeAnimation"
      :reset-envelope="onResetEnvelope"
      @close="onCloseLetterReader"
    />

    <!-- Interactive Destination Overlays -->
    <ObservatoryOverlay
      :open="activeDestinationExperience === 'new-years-observatory'"
      @close="onCloseDestinationExperience"
      @trigger-fireworks="onTriggerFireworks"
    />
    <CozyCabinOverlay
      :open="activeDestinationExperience === 'cozy-cabin'"
      :initial-mix="cabinMix"
      @close="onCloseDestinationExperience"
      @update-mix="onUpdateCabinMix"
      @cabin-reaction="onCabinReaction"
    />
    <GiftWorkshopOverlay
      :open="activeDestinationExperience === 'gift-workshop'"
      @close="onCloseDestinationExperience"
      @gift-unwrapped="onGiftUnwrapped"
    />
    <WishingGardenOverlay
      :open="activeDestinationExperience === 'wishing-garden'"
      @close="onCloseDestinationExperience"
      @wish-placed="onWishPlaced"
      @wish-warmed="onKindnessShared"
    />
    <KindnessSquareOverlay
      :open="activeDestinationExperience === 'kindness-square'"
      @close="onCloseDestinationExperience"
      @kindness-shared="onKindnessShared"
      @kindness-warmed="onKindnessShared"
    />
    <MemoryLaneOverlay
      :open="activeDestinationExperience === 'memory-lane'"
      @close="onCloseDestinationExperience"
    />

    <!-- Destination / Signpost Inspection Dialog -->
    <DestinationInspectModal :card="activeInspectionCard" @close="onCloseInspectionCard" />

    <!-- Consolidated In-Game Village Settings & Controls Dialog -->
    <div
      v-if="isSettingsOpen && !isLoading"
      class="hv-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div class="hv-overlay-card hv-settings-card">
        <header class="hv-settings-head">
          <div>
            <span class="hv-overlay-kicker">
              <Settings :size="14" aria-hidden="true" />
              <span>VILLAGE SETTINGS</span>
            </span>
            <h3 id="settings-title">Customize Your Visit</h3>
          </div>
          <button
            type="button"
            class="hv-settings-close"
            aria-label="Close Settings"
            @click="closeSettingsModal"
          >
            <X :size="18" aria-hidden="true" />
          </button>
        </header>

        <!-- Visual Quality -->
        <div class="hv-settings-group">
          <span id="ingame-quality-label" class="hv-settings-label">Visual Quality</span>
          <div class="hv-settings-segmented" role="group" aria-labelledby="ingame-quality-label">
            <button
              v-for="preset in QUALITY_PRESETS"
              :key="preset"
              type="button"
              class="hv-seg-pill"
              :class="{ 'hv-seg-pill--active': worldStore.qualityPreset === preset }"
              :aria-pressed="worldStore.qualityPreset === preset"
              @click="selectQuality(preset)"
            >
              {{ QUALITY_LABELS[preset] }}
            </button>
          </div>
        </div>

        <!-- Cozy Avatar Wardrobe -->
        <div class="hv-settings-group">
          <span id="ingame-wardrobe-label" class="hv-settings-label">Traveler Outfit</span>
          <div class="hv-wardrobe-grid" role="group" aria-labelledby="ingame-wardrobe-label">
            <button
              v-for="theme in AVATAR_OUTFIT_THEMES"
              :key="theme"
              type="button"
              class="hv-outfit-btn"
              :class="{ 'hv-outfit-btn--active': worldStore.avatarOutfit === theme }"
              :aria-pressed="worldStore.avatarOutfit === theme"
              @click="selectAvatarOutfit(theme)"
            >
              <span class="hv-outfit-swatches" aria-hidden="true">
                <i :style="{ backgroundColor: AVATAR_OUTFIT_PALETTES[theme].swatchPrimary }" />
                <i :style="{ backgroundColor: AVATAR_OUTFIT_PALETTES[theme].swatchSecondary }" />
                <i :style="{ backgroundColor: AVATAR_OUTFIT_PALETTES[theme].swatchAccent }" />
              </span>
              <span class="hv-outfit-copy">
                <strong>{{ AVATAR_OUTFIT_PALETTES[theme].label }}</strong>
                <small>{{ AVATAR_OUTFIT_PALETTES[theme].subtitle }}</small>
              </span>
            </button>
          </div>
        </div>

        <!-- Comfort & Display Toggles -->
        <div class="hv-settings-toggles">
          <button
            type="button"
            class="hv-setting-row"
            :class="{ 'hv-setting-row--on': worldStore.audioEnabled }"
            :aria-pressed="worldStore.audioEnabled"
            @click="toggleAudio"
          >
            <span class="hv-setting-left">
              <Volume2 v-if="worldStore.audioEnabled" :size="17" aria-hidden="true" />
              <VolumeX v-else :size="17" aria-hidden="true" />
              <span>Winter Sounds</span>
            </span>
            <strong class="hv-setting-state">{{ worldStore.audioEnabled ? 'On' : 'Off' }}</strong>
          </button>

          <button
            type="button"
            class="hv-setting-row"
            :class="{ 'hv-setting-row--on': worldStore.reducedMotion }"
            :aria-pressed="worldStore.reducedMotion"
            @click="toggleReducedMotion"
          >
            <span class="hv-setting-left">
              <Sparkles :size="17" aria-hidden="true" />
              <span>Gentle Motion</span>
            </span>
            <strong class="hv-setting-state">{{ worldStore.reducedMotion ? 'On' : 'Off' }}</strong>
          </button>

          <button
            type="button"
            class="hv-setting-row"
            :class="{ 'hv-setting-row--on': showTouchControls }"
            :aria-pressed="showTouchControls"
            @click="showTouchControls = !showTouchControls"
          >
            <span class="hv-setting-left">
              <Gamepad2 :size="17" aria-hidden="true" />
              <span>On-Screen Touch Controls</span>
            </span>
            <strong class="hv-setting-state">{{ showTouchControls ? 'Shown' : 'Hidden' }}</strong>
          </button>

          <button
            type="button"
            class="hv-setting-row"
            :class="{ 'hv-setting-row--on': showTelemetry }"
            :aria-pressed="showTelemetry"
            @click="showTelemetry = !showTelemetry"
          >
            <span class="hv-setting-left">
              <Activity :size="17" aria-hidden="true" />
              <span>Performance Info</span>
            </span>
            <strong class="hv-setting-state">{{ showTelemetry ? 'Shown' : 'Hidden' }}</strong>
          </button>
        </div>

        <!-- Simple How-To-Explore Guide -->
        <div class="hv-settings-guide">
          <span class="hv-settings-label">How to Explore</span>
          <dl class="hv-controls-legend">
            <div>
              <dt>Walk / Run</dt>
              <dd><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or Arrow keys · Hold <kbd>Shift</kbd></dd>
            </div>
            <div>
              <dt>Look Around</dt>
              <dd>Drag or swipe anywhere on the 3D screen</dd>
            </div>
            <div>
              <dt>Visit / Jump</dt>
              <dd>Press <kbd>E</kbd> near a place · <kbd>Space</kbd> to hop</dd>
            </div>
            <div>
              <dt>Settings</dt>
              <dd>Press <kbd>Esc</kbd> anytime to pause or close a panel</dd>
            </div>
          </dl>
        </div>

        <div class="hv-overlay-actions">
          <button
            type="button"
            class="hv-overlay-btn hv-overlay-btn--primary"
            @click="closeSettingsModal"
          >
            Resume Exploring
          </button>
          <button
            v-if="isExpanded"
            type="button"
            class="hv-overlay-btn hv-overlay-btn--outline"
            @click="onExitFromSettings"
          >
            <Minimize2 :size="15" aria-hidden="true" />
            <span>Exit Full Screen</span>
          </button>
          <button
            type="button"
            class="hv-overlay-btn hv-overlay-btn--outline"
            @click="onSwitchTo2D"
          >
            <Map :size="15" aria-hidden="true" />
            <span>Switch to 2D Map</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Smooth 3D Village Loading Curtain -->
    <Transition name="hv-veil">
      <div
        v-if="isLoading"
        class="hv-overlay hv-overlay--loader"
        :class="{ 'hv-overlay--calm': worldStore.reducedMotion }"
        role="status"
        aria-live="polite"
      >
        <div class="hv-loader-card">
          <div class="hv-loader-emblem">
            <span class="hv-loader-ring" aria-hidden="true" />
            <HvBrandMark :size="56" />
          </div>
          <span class="hv-loader-kicker">HOLIDAYVERSE 2026</span>
          <h3 class="hv-loader-title">Lighting the Christmas Plaza…</h3>
          <p class="hv-loader-step">{{ loadStatusMessage }}</p>
          <div class="hv-progress-bar">
            <div class="hv-progress-fill" :style="{ width: `${Math.max(8, loadPercent)}%` }" />
          </div>
          <span class="hv-progress-label">{{ loadPercent }}%</span>
        </div>
      </div>
    </Transition>

    <!-- Silky Scene Transition Curtain (Plaza <-> Letter House) -->
    <Transition name="hv-scene-veil">
      <div
        v-if="!isLoading && isSceneTransitioning"
        class="hv-scene-curtain"
        role="status"
        aria-live="polite"
      >
        <div class="hv-scene-pill">
          <HvBrandMark :size="30" />
          <span>
            {{
              transitionTargetScene === 'letter-house'
                ? 'Stepping into The Letter House…'
                : 'Returning to Christmas Plaza…'
            }}
          </span>
        </div>
      </div>
    </Transition>

    <!-- Friendly Recovery Overlay -->
    <div v-if="!isLoading && (runtimeError || contextLost)" class="hv-overlay" role="alert">
      <div class="hv-overlay-card">
        <span class="hv-overlay-kicker">3D VIEW PAUSED</span>
        <h3>
          {{ contextLost ? '3D Graphics Took a Quick Pause' : 'Unable to Open the 3D Village' }}
        </h3>
        <p>
          {{
            contextLost
              ? 'Your device paused the 3D view for a moment. Reload the village or switch to the cozy 2D map instead.'
              : 'We could not load the 3D view on this device right now. Try again or enjoy the cozy 2D village map.'
          }}
        </p>
        <div class="hv-overlay-actions">
          <button type="button" class="hv-overlay-btn hv-overlay-btn--primary" @click="mountWorld">
            <RefreshCw :size="15" aria-hidden="true" />
            <span>Try 3D Again</span>
          </button>
          <button
            type="button"
            class="hv-overlay-btn hv-overlay-btn--outline"
            @click="emit('open-2d-map')"
          >
            <Map :size="15" aria-hidden="true" />
            <span>Open 2D Map</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.hv-world-frame {
  position: relative;
  width: 100%;
  height: clamp(520px, 72vh, 720px);
  border-radius: 30px;
  overflow: hidden;
  background: var(--hv-bg-emerald-deep);
  box-shadow: 0 28px 64px rgba(0, 0, 0, 0.34);
  border: 1px solid rgba(255, 255, 255, 0.14);
}

.hv-canvas-host {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

/* Top HUD Stack — generous breathing room, single sleek row */
.hv-hud-top-stack {
  position: absolute;
  top: 1.25rem;
  left: 1.25rem;
  right: 1.25rem;
  z-index: 6;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  pointer-events: none;
}

.hv-hud-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.hv-hud-title-pill,
.hv-hud-actions,
.hv-telemetry,
.hv-error-toast {
  pointer-events: auto;
}

.hv-hud-title-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.55rem 1.1rem;
  border-radius: var(--hv-radius-pill);
  background: rgba(3, 40, 23, 0.76);
  border: 1px solid rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(12px);
  color: var(--hv-ink-on-dark);
  transition:
    opacity var(--hv-duration-normal) var(--hv-ease-out),
    transform var(--hv-duration-normal) var(--hv-ease-out);
}

.hv-hud-title-pill--hidden {
  opacity: 0;
  transform: translateY(-8px);
  pointer-events: none;
}

.hv-seated-pill {
  position: absolute;
  left: 50%;
  bottom: 5.2rem;
  transform: translateX(-50%);
  z-index: 6;
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.7rem;
  padding: 0.5rem 0.65rem 0.5rem 1.15rem;
  border-radius: var(--hv-radius-pill);
  background: rgba(3, 40, 23, 0.86);
  border: 1px solid rgba(255, 255, 255, 0.2);
  backdrop-filter: blur(12px);
  color: var(--hv-ink-on-dark);
  font-size: 0.8rem;
  font-weight: 500;
  max-width: calc(100% - 2rem);
}

.hv-stand-btn {
  min-height: 34px;
  padding: 0.25rem 0.9rem;
  border-radius: var(--hv-radius-pill);
  border: none;
  background: var(--hv-accent-vermilion);
  color: #ffffff;
  font-size: 0.78rem;
  font-weight: 700;
}

.hv-hud-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--hv-accent-vermilion);
  flex-shrink: 0;
}

.hv-hud-title-copy {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  line-height: 1.2;
}

.hv-hud-title-copy strong {
  font-family: var(--hv-font-display);
  font-size: 0.94rem;
  font-weight: 600;
}

.hv-hud-title-copy span {
  font-size: 0.74rem;
  color: var(--hv-ink-on-dark-muted);
}

.hv-hud-actions {
  display: flex;
  align-items: center;
  gap: 0.55rem;
}

.hv-hud-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  min-height: 42px;
  padding: 0.45rem 1rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(3, 40, 23, 0.78);
  backdrop-filter: blur(12px);
  color: var(--hv-ink-on-dark);
  font-size: 0.82rem;
  font-weight: 600;
  white-space: nowrap;
  flex-shrink: 0;
  transition:
    background-color 160ms ease,
    border-color 160ms ease;
}

.hv-hud-btn svg {
  flex-shrink: 0;
}

.hv-label-compact {
  display: none;
}

.hv-hud-btn:hover {
  border-color: rgba(255, 255, 255, 0.42);
  background: rgba(5, 58, 34, 0.88);
}

.hv-hud-btn--active {
  background: var(--hv-bg-cream);
  border-color: var(--hv-bg-cream);
  color: var(--hv-brand-green);
}

.hv-hud-btn--icon {
  width: 42px;
  padding: 0;
}

.hv-hud-btn--accent {
  background: var(--hv-accent-vermilion);
  border-color: var(--hv-accent-vermilion);
  color: var(--hv-ink-on-brand);
}

.hv-hud-btn--accent:hover {
  background: #e6390b;
  border-color: #e6390b;
}

.hv-hud-btn--passport {
  padding: 0.45rem 0.85rem;
}

.hv-hud-btn--passport-done {
  border-color: rgba(244, 202, 118, 0.72);
  color: #fff3d1;
}

.hv-passport-toast {
  align-self: center;
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  padding: 0.5rem 0.95rem;
  border-radius: var(--hv-radius-pill);
  background: rgba(3, 46, 26, 0.94);
  border: 1px solid rgba(126, 234, 181, 0.45);
  box-shadow: 0 12px 28px rgba(2, 24, 14, 0.42);
  color: #fff9ef;
  font-size: 0.8rem;
  pointer-events: auto;
}

.hv-passport-toast--complete {
  background: linear-gradient(135deg, rgba(3, 52, 30, 0.96), rgba(16, 84, 48, 0.96));
  border-color: rgba(244, 202, 118, 0.75);
}

/* 3D Photo Mode Floating Shutter Controls */
.hv-shutter-flash {
  position: absolute;
  inset: 0;
  z-index: 18;
  background: #ffffff;
  pointer-events: none;
  animation: hv-flash-fade 240ms ease-out forwards;
}

@keyframes hv-flash-fade {
  from {
    opacity: 0.75;
  }
  to {
    opacity: 0;
  }
}

.hv-photo-bar-wrap {
  position: absolute;
  left: 1.25rem;
  right: 1.25rem;
  bottom: 1.35rem;
  z-index: 12;
  display: flex;
  justify-content: center;
  pointer-events: none;
}

.hv-photo-bar {
  pointer-events: auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  padding: 0.5rem 0.65rem 0.5rem 1.15rem;
  border-radius: var(--hv-radius-pill);
  background: rgba(3, 40, 23, 0.86);
  border: 1px solid rgba(255, 255, 255, 0.22);
  backdrop-filter: blur(12px);
  color: var(--hv-ink-on-dark);
  box-shadow: 0 14px 36px rgba(2, 24, 14, 0.4);
}

.hv-photo-hint {
  font-size: 0.8rem;
  font-weight: 500;
  color: rgba(255, 249, 239, 0.92);
}

.hv-photo-actions {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
}

.hv-photo-shutter {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 38px;
  padding: 0.35rem 1.05rem;
  border-radius: var(--hv-radius-pill);
  border: none;
  background: var(--hv-accent-vermilion);
  color: #ffffff;
  font-size: 0.8rem;
  font-weight: 700;
}

.hv-photo-shutter:hover {
  background: #e6390b;
}

.hv-photo-exit {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  min-height: 38px;
  padding: 0.35rem 0.9rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid rgba(255, 255, 255, 0.28);
  background: transparent;
  color: #ffffff;
  font-size: 0.8rem;
  font-weight: 600;
}

/* Cozy Avatar Wardrobe Swatch Cards inside Settings */
.hv-wardrobe-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.5rem;
}

.hv-outfit-btn {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.6rem 0.75rem;
  border-radius: var(--hv-radius-md);
  border: 1.5px solid var(--hv-border-light);
  background: var(--hv-bg-white);
  text-align: left;
  transition:
    border-color var(--hv-duration-fast) ease,
    background-color var(--hv-duration-fast) ease;
}

.hv-outfit-btn:hover {
  border-color: rgba(0, 96, 52, 0.45);
}

.hv-outfit-btn--active {
  border-color: var(--hv-brand-green);
  background: rgba(0, 96, 52, 0.08);
}

.hv-outfit-swatches {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
}

.hv-outfit-swatches i {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
}

.hv-outfit-swatches i + i {
  margin-left: -4px;
}

.hv-outfit-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.hv-outfit-copy strong {
  font-size: 0.8rem;
  color: var(--hv-brand-green);
  line-height: 1.2;
}

.hv-outfit-copy small {
  font-size: 0.7rem;
  color: var(--hv-ink-muted);
  line-height: 1.25;
}

/* Telemetry & Notice Toast */
.hv-midnight-toast {
  align-self: center;
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.65rem;
  padding: 0.55rem 1rem;
  border-radius: var(--hv-radius-pill);
  background: linear-gradient(135deg, rgba(3, 52, 30, 0.94), rgba(14, 78, 44, 0.94));
  border: 1px solid rgba(235, 198, 122, 0.65);
  box-shadow: 0 12px 30px rgba(2, 24, 14, 0.42);
  color: #fff8eb;
  font-size: 0.82rem;
  font-weight: 600;
  pointer-events: auto;
}

.hv-midnight-replay {
  min-height: 28px;
  padding: 0.2rem 0.7rem;
  border-radius: var(--hv-radius-pill);
  border: none;
  background: var(--hv-accent-vermilion);
  color: #ffffff;
  font-size: 0.74rem;
  font-weight: 700;
}

.hv-telemetry {
  align-self: flex-end;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
  padding: 0.45rem 0.95rem;
  border-radius: var(--hv-radius-pill);
  background: rgba(3, 40, 23, 0.86);
  border: 1px solid rgba(0, 184, 101, 0.42);
  color: var(--hv-ink-on-dark);
  font-family: var(--hv-font-mono);
  font-size: 0.72rem;
  max-width: 100%;
}

.hv-telemetry-reload {
  min-height: 28px;
  padding: 0.15rem 0.65rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid rgba(255, 255, 255, 0.25);
  background: transparent;
  color: var(--hv-brand-emerald-bright);
  font-size: 0.72rem;
}

.hv-error-toast {
  align-self: center;
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.55rem 1rem;
  border-radius: var(--hv-radius-pill);
  background: #42130c;
  border: 1px solid var(--hv-accent-vermilion);
  color: #ffe8e3;
  font-size: 0.82rem;
}

.hv-toast-close {
  min-height: 28px;
  padding: 0.15rem 0.65rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid rgba(255, 255, 255, 0.3);
  background: transparent;
  color: #ffffff;
  font-size: 0.74rem;
}

/* Bottom Landmark Quick-Travel Dock */
.hv-hud-bottom-wrap {
  position: absolute;
  left: 1.25rem;
  right: 1.25rem;
  bottom: 1.25rem;
  z-index: 6;
  display: flex;
  justify-content: center;
  pointer-events: none;
}

.hv-hud-bottom {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 0.45rem;
  max-width: 100%;
  padding: 0.35rem;
  border-radius: var(--hv-radius-pill);
  background: rgba(3, 40, 23, 0.74);
  border: 1px solid rgba(255, 255, 255, 0.14);
  backdrop-filter: blur(12px);
  overflow-x: auto;
  scrollbar-width: none;
}

.hv-hud-bottom::-webkit-scrollbar {
  display: none;
}

.hv-landmark-chip {
  flex-shrink: 0;
  min-height: 36px;
  padding: 0.38rem 0.95rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid transparent;
  background: transparent;
  color: var(--hv-ink-on-dark);
  font-size: 0.8rem;
  font-weight: 600;
  transition:
    background-color 160ms ease,
    color 160ms ease;
}

.hv-landmark-chip:hover {
  background: rgba(255, 255, 255, 0.1);
}

.hv-landmark-chip--active {
  background: var(--hv-bg-cream);
  color: var(--hv-brand-green);
}

.hv-landmark-chip--active:hover {
  background: var(--hv-bg-cream);
}

/* Settings, Loading & Recovery Overlays */
.hv-overlay {
  position: absolute;
  inset: 0;
  z-index: 16;
  background: rgba(3, 40, 23, 0.8);
  backdrop-filter: blur(10px);
  display: grid;
  place-items: center;
  padding: clamp(1rem, 3vw, 2rem);
  overflow-y: auto;
}

.hv-overlay-card {
  max-width: 500px;
  width: 100%;
  max-height: min(92%, 680px);
  overflow-y: auto;
  background: var(--hv-bg-cream);
  color: var(--hv-ink-body);
  border-radius: var(--hv-radius-lg);
  border: 1px solid var(--hv-border-light);
  box-shadow: var(--hv-shadow-elevated);
  padding: clamp(1.35rem, 3vw, 2rem);
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
  text-align: center;
  align-items: center;
}

.hv-overlay-card > * {
  flex-shrink: 0;
}

.hv-settings-card {
  text-align: left;
  align-items: stretch;
}

.hv-settings-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  padding-bottom: 0.85rem;
  border-bottom: 1px solid var(--hv-border-light);
}

.hv-settings-close {
  width: 38px;
  height: 38px;
  min-height: 38px;
  border-radius: 50%;
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-white);
  color: var(--hv-ink-primary);
  display: grid;
  place-items: center;
}

.hv-overlay-kicker {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: var(--hv-text-xs);
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--hv-accent-vermilion);
}

.hv-overlay-card h3 {
  margin-top: 0.15rem;
  font-size: 1.45rem;
  color: var(--hv-brand-green);
}

.hv-settings-group,
.hv-settings-guide {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.hv-settings-label {
  font-size: var(--hv-text-xs);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--hv-ink-muted);
}

.hv-settings-segmented {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.4rem;
  padding: 0.3rem;
  border-radius: var(--hv-radius-pill);
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
}

.hv-seg-pill {
  min-height: 38px;
  border: none;
  border-radius: var(--hv-radius-pill);
  background: transparent;
  color: var(--hv-ink-body);
  font-size: var(--hv-text-sm);
  font-weight: 600;
}

.hv-seg-pill--active {
  background: var(--hv-brand-green);
  color: var(--hv-ink-on-brand);
}

.hv-settings-toggles {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.hv-setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  width: 100%;
  min-height: 46px;
  padding: 0.55rem 0.95rem;
  border-radius: var(--hv-radius-md);
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-white);
  color: var(--hv-ink-primary);
  font-size: var(--hv-text-sm);
  font-weight: 500;
}

.hv-setting-row--on {
  border-color: rgba(0, 96, 52, 0.38);
  background: rgba(0, 96, 52, 0.06);
}

.hv-setting-left {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
}

.hv-setting-state {
  font-size: var(--hv-text-xs);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--hv-brand-green);
}

.hv-controls-legend {
  margin: 0;
  padding: 0.85rem 1rem;
  border-radius: var(--hv-radius-md);
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.hv-controls-legend div {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 0.75rem;
  font-size: var(--hv-text-xs);
}

.hv-controls-legend dt {
  font-weight: 700;
  color: var(--hv-ink-primary);
  flex-shrink: 0;
}

.hv-controls-legend dd {
  margin: 0;
  color: var(--hv-ink-body);
  text-align: right;
}

.hv-controls-legend kbd {
  display: inline-block;
  padding: 0.1rem 0.42rem;
  border-radius: 6px;
  background: var(--hv-bg-cream);
  border: 1px solid var(--hv-border-light);
  font-family: var(--hv-font-mono);
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--hv-brand-green);
}

.hv-overlay-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  padding-top: 0.25rem;
}

.hv-overlay-btn {
  flex: 1 1 160px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  min-height: 44px;
  padding: 0.6rem 1.25rem;
  border-radius: var(--hv-radius-pill);
  font-size: var(--hv-text-sm);
  font-weight: 600;
  border: 1px solid transparent;
}

.hv-overlay-btn--primary {
  background: var(--hv-brand-green);
  color: var(--hv-ink-on-brand);
}

.hv-overlay-btn--outline {
  background: transparent;
  border-color: var(--hv-border-ink);
  color: var(--hv-ink-primary);
}

.hv-overlay--loader {
  background:
    radial-gradient(circle at 50% 42%, rgba(12, 92, 54, 0.64), transparent 62%),
    linear-gradient(155deg, rgba(2, 29, 17, 0.96) 0%, rgba(3, 46, 26, 0.96) 100%);
  backdrop-filter: blur(12px);
}

.hv-loader-card {
  width: min(390px, 100%);
  padding: clamp(1.5rem, 3.6vw, 2.25rem);
  border-radius: var(--hv-radius-lg);
  background: rgba(3, 40, 23, 0.74);
  border: 1px solid rgba(235, 198, 122, 0.34);
  box-shadow: 0 24px 60px rgba(1, 18, 10, 0.45);
  color: #fff9ef;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 0.72rem;
}

.hv-loader-emblem {
  position: relative;
  width: 84px;
  height: 84px;
  display: grid;
  place-items: center;
  margin-bottom: 0.25rem;
}

.hv-loader-ring {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 2px solid rgba(235, 198, 122, 0.22);
  border-top-color: #f4ca76;
  border-right-color: #ff5a26;
  animation: hv-loader-spin 1.6s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
}

@keyframes hv-loader-spin {
  to {
    transform: rotate(360deg);
  }
}

.hv-loader-kicker {
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.16em;
  color: #7eeab5;
}

.hv-loader-title {
  margin: 0;
  font-family: var(--hv-font-editorial);
  font-size: clamp(1.55rem, 3.6vw, 1.95rem);
  font-weight: 400;
  color: #fff9ef;
}

.hv-loader-step {
  margin: 0 0 0.25rem;
  font-size: 0.84rem;
  color: rgba(235, 242, 237, 0.78);
}

.hv-progress-bar {
  position: relative;
  width: 100%;
  height: 6px;
  border-radius: var(--hv-radius-pill);
  background: rgba(255, 255, 255, 0.14);
  overflow: hidden;
}

.hv-progress-fill {
  position: relative;
  height: 100%;
  border-radius: var(--hv-radius-pill);
  background: linear-gradient(90deg, #00b865 0%, #f4ca76 62%, #ff5a26 100%);
  transition: width 320ms cubic-bezier(0.22, 1, 0.36, 1);
  overflow: hidden;
}

.hv-progress-fill::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.55), transparent);
  animation: hv-bar-gleam 1.4s ease-in-out infinite;
}

@keyframes hv-bar-gleam {
  from {
    transform: translate3d(-100%, 0, 0);
  }
  to {
    transform: translate3d(120%, 0, 0);
  }
}

.hv-progress-label {
  font-family: var(--hv-font-mono);
  font-size: 0.74rem;
  color: rgba(244, 202, 118, 0.9);
}

.hv-scene-curtain {
  position: absolute;
  inset: 0;
  z-index: 15;
  display: grid;
  place-items: center;
  background: rgba(2, 29, 17, 0.78);
  backdrop-filter: blur(8px);
}

.hv-scene-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.65rem 1.25rem 0.65rem 0.75rem;
  border-radius: var(--hv-radius-pill);
  background: rgba(3, 40, 23, 0.94);
  border: 1px solid rgba(235, 198, 122, 0.42);
  box-shadow: 0 18px 40px rgba(1, 18, 10, 0.45);
  color: #fff9ef;
  font-size: 0.88rem;
  font-weight: 600;
}

.hv-veil-enter-active,
.hv-veil-leave-active {
  transition:
    opacity 420ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 420ms cubic-bezier(0.22, 1, 0.36, 1);
}

.hv-veil-enter-from,
.hv-veil-leave-to {
  opacity: 0;
  transform: scale(1.02);
}

.hv-scene-veil-enter-active,
.hv-scene-veil-leave-active {
  transition: opacity 240ms cubic-bezier(0.22, 1, 0.36, 1);
}

.hv-scene-veil-enter-from,
.hv-scene-veil-leave-to {
  opacity: 0;
}

.hv-overlay--calm .hv-loader-ring,
.hv-overlay--calm .hv-progress-fill::after {
  animation: none;
}

@media (prefers-reduced-motion: reduce) {
  .hv-loader-ring,
  .hv-progress-fill::after {
    animation: none;
  }

  .hv-veil-enter-active,
  .hv-veil-leave-active {
    transition: opacity 160ms ease;
  }

  .hv-veil-enter-from,
  .hv-veil-leave-to {
    transform: none;
  }
}

.hv-progress-label {
  font-family: var(--hv-font-mono);
  font-size: var(--hv-text-xs);
  color: var(--hv-ink-muted);
}

@media (max-width: 960px) {
  .hv-hud-bottom {
    gap: 0.28rem;
    padding: 0.28rem;
  }

  .hv-landmark-chip {
    min-height: 34px;
    padding: 0.3rem 0.68rem;
    font-size: 0.74rem;
  }
}

@media (max-width: 720px) {
  .hv-world-frame {
    height: clamp(500px, 72dvh, 660px);
  }

  .hv-hud-top-stack {
    top: 0.75rem;
    left: 0.75rem;
    right: 0.75rem;
  }

  .hv-hud-title-copy span {
    display: none;
  }

  .hv-world-frame:not(.hv-world-frame--compact-landscape) .hv-hud-actions {
    width: 100%;
    flex-wrap: nowrap;
    gap: 0.32rem;
  }

  .hv-world-frame:not(.hv-world-frame--compact-landscape) .hv-hud-btn {
    min-height: 36px;
    padding: 0.3rem 0.65rem;
    font-size: 0.74rem;
    gap: 0.3rem;
  }

  .hv-world-frame:not(.hv-world-frame--compact-landscape) .hv-hud-btn--passport {
    margin-left: auto;
    padding: 0.3rem 0.55rem;
  }

  .hv-world-frame:not(.hv-world-frame--compact-landscape) .hv-hud-btn--settings {
    width: 36px;
    height: 36px;
    padding: 0;
  }

  .hv-world-frame:not(.hv-world-frame--compact-landscape) .hv-hud-btn--icon {
    width: 36px;
    height: 36px;
    padding: 0;
  }

  .hv-wardrobe-grid {
    grid-template-columns: 1fr;
  }

  .hv-world-frame:not(.hv-world-frame--compact-landscape) .hv-label-full {
    display: none;
  }

  .hv-world-frame:not(.hv-world-frame--compact-landscape) .hv-label-compact {
    display: inline;
  }

  .hv-hud-bottom-wrap {
    left: 0.85rem;
    right: 0.85rem;
    bottom: 0.85rem;
  }

  .hv-controls-legend div {
    flex-direction: column;
    gap: 0.15rem;
  }

  .hv-controls-legend dd {
    text-align: left;
  }
}

/* Fullscreen & Mobile Auto-Landscape overrides (placed last with higher specificity so mobile portrait rules never clip height) */
.hv-hud-btn--exit {
  border-color: rgba(255, 255, 255, 0.34);
  background: rgba(3, 40, 23, 0.86);
  color: #ffffff;
  font-weight: 600;
}

.hv-hud-btn--exit:hover {
  background: rgba(255, 255, 255, 0.16);
  border-color: rgba(255, 255, 255, 0.56);
}

.hv-world-frame.hv-world-frame--expanded {
  position: fixed;
  inset: 0;
  z-index: 1200;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  border-radius: 0;
  border: none;
  box-shadow: none;
  touch-action: none;
}

.hv-world-frame.hv-world-frame--mobile-landscape {
  top: 50%;
  left: 50%;
  right: auto;
  bottom: auto;
  width: 100dvh;
  height: 100dvw;
  transform: translate(-50%, -50%) rotate(90deg);
  transform-origin: center center;
}

.hv-world-frame--compact-landscape .hv-hud-top-stack {
  top: 0.7rem;
  left: max(0.85rem, env(safe-area-inset-top));
  right: max(0.85rem, env(safe-area-inset-bottom));
}

.hv-world-frame--compact-landscape .hv-hud-title-pill {
  display: none;
}

.hv-world-frame--compact-landscape .hv-hud-top {
  justify-content: flex-end;
}

.hv-world-frame--compact-landscape .hv-hud-btn {
  min-height: 36px;
  padding: 0.35rem 0.85rem;
  font-size: 0.76rem;
}

.hv-world-frame--compact-landscape .hv-hud-btn--icon {
  width: 36px;
  padding: 0;
}

.hv-world-frame--compact-landscape .hv-hud-bottom-wrap {
  left: max(0.85rem, env(safe-area-inset-top));
  right: max(0.85rem, env(safe-area-inset-bottom));
  bottom: 0.6rem;
}

.hv-world-frame--compact-landscape .hv-landmark-chip {
  min-height: 32px;
  padding: 0.25rem 0.75rem;
  font-size: 0.74rem;
}

.hv-world-frame--compact-landscape .hv-seated-pill {
  bottom: 3.4rem;
  padding: 0.35rem 0.55rem 0.35rem 0.9rem;
  font-size: 0.74rem;
}
</style>

<style>
.hv-fullscreen-shield {
  position: fixed;
  inset: 0;
  z-index: 1190;
  background: var(--hv-bg-emerald-deep);
  touch-action: none;
}
</style>
