<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  Activity,
  ArrowLeft,
  Gamepad2,
  HelpCircle,
  MailOpen,
  Map,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  Volume2,
  VolumeX,
} from '@lucide/vue';
import {
  QUALITY_PRESETS,
  type ActiveInteractionPrompt,
  type CabinAudioMix,
  type DestinationId,
  type QualityPreset,
} from '@/contracts';
import { useWorldStore } from '@/app/stores/worldStore';
import { WorldManager, type WorldTelemetry } from '@/world/core/WorldManager';
import type { ActiveInspectionCard } from '@/world/scenes/villageInteractables';
import { VILLAGE_LANDMARKS, getLandmarkById } from '@/world/scenes/villageTopology';
import DestinationInspectModal from './DestinationInspectModal.vue';
import InteractionPromptHud from './InteractionPromptHud.vue';
import MobileControlsOverlay from './MobileControlsOverlay.vue';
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

const worldStore = useWorldStore();
const canvasHost = ref<HTMLElement | null>(null);

// CRITICAL BOUNDARY RULE: Never wrap WorldManager / Three.js / Rapier objects in Vue reactive()
let worldManager: WorldManager | null = null;

const isLoading = ref(true);
const loadPercent = ref(0);
const runtimeError = ref<string | null>(null);
const interactionError = ref<string | null>(null);
const contextLost = ref(false);
const isPaused = ref(false);
const isPauseMenuOpen = ref(false);
const isExpanded = ref(false);
const showTelemetry = ref(false);
const showTouchControls = ref(false);
const telemetry = ref<WorldTelemetry | null>(null);
const activePrompt = ref<ActiveInteractionPrompt | null>(null);
const activeInspectionCard = ref<ActiveInspectionCard | null>(null);
const activeSceneId = ref<DestinationId>('christmas-village');
const isLetterReaderOpen = ref(false);
let closeLetterDeskCallback: (() => void) | null = null;
const activeDestinationExperience = ref<DestinationId | null>(null);
let closeDestinationCallback: (() => void) | null = null;
const cabinMix = ref<CabinAudioMix>({ fire: 0.45, wind: 0.65, chimes: 0.5 });

const activeLandmark = computed(() =>
  getLandmarkById(activeSceneId.value === 'letter-house' ? 'letter-house' : props.focusedLandmark),
);

function detectDefaultTouchMode(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth <= 860);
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
      callbacks: {
        onLoadingProgress: (pct) => {
          loadPercent.value = pct;
        },
        onReady: () => {
          isLoading.value = false;
          if (props.focusedLandmark !== 'christmas-village') {
            worldManager?.travelToLandmark(props.focusedLandmark);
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
          if (sceneId !== 'letter-house' && isLetterReaderOpen.value) {
            isLetterReaderOpen.value = false;
            closeLetterDeskCallback = null;
          }
          if (activeDestinationExperience.value !== null) {
            activeDestinationExperience.value = null;
            closeDestinationCallback = null;
          }
        },
        onLetterDeskOpened: (onCloseComplete) => {
          closeLetterDeskCallback = onCloseComplete;
          isLetterReaderOpen.value = true;
        },
        onDestinationExperienceOpened: (id, onCloseComplete) => {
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
        onPauseRequested: () => {
          if (activeDestinationExperience.value !== null) {
            onCloseDestinationExperience();
            return;
          }
          if (isLetterReaderOpen.value) {
            onCloseLetterReader();
            return;
          }
          if (isExpanded.value && !isPauseMenuOpen.value) {
            isPauseMenuOpen.value = true;
            isPaused.value = true;
            worldManager?.setPaused(true);
          } else {
            togglePauseMenu();
          }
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

function togglePauseMenu(): void {
  isPauseMenuOpen.value = !isPauseMenuOpen.value;
  isPaused.value = isPauseMenuOpen.value;
  worldManager?.setPaused(isPaused.value);
}

function resumeFromPause(): void {
  isPauseMenuOpen.value = false;
  isPaused.value = false;
  worldManager?.setPaused(false);
}

function toggleExpand(): void {
  isExpanded.value = !isExpanded.value;
}

function selectQuality(preset: QualityPreset): void {
  worldStore.setQualityPreset(preset);
}

function toggleAudio(): void {
  worldStore.setAudioEnabled(!worldStore.audioEnabled);
}

function onSelectLandmark(id: DestinationId): void {
  emit('select-landmark', id);
  resumeFromPause();
  worldManager?.travelToLandmark(id);
}

function onJoystickMove(x: number, y: number): void {
  worldManager?.setVirtualJoystick(x, y);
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
  worldManager?.triggerObservatoryFireworks();
}

function onUpdateCabinMix(mix: CabinAudioMix): void {
  cabinMix.value = mix;
  worldManager?.setCabinAudioMix(mix);
}

async function onPlayEnvelopeAnimation(): Promise<void> {
  await worldManager?.playLetterEnvelopeOpen();
}

function onResetEnvelope(): void {
  worldManager?.resetLetterEnvelope();
}

async function onEnterLetterHouseDirect(): Promise<void> {
  resumeFromPause();
  await worldManager?.enterLetterHouse();
}

async function onReturnToPlaza(): Promise<void> {
  isLetterReaderOpen.value = false;
  closeLetterDeskCallback = null;
  resumeFromPause();
  await worldManager?.returnToVillagePlaza('letter-house');
}

function onOpenLetterDeskQuick(): void {
  isLetterReaderOpen.value = true;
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
  () => props.focusedLandmark,
  (id) => {
    worldManager?.travelToLandmark(id);
  },
);

onMounted(() => {
  showTouchControls.value = detectDefaultTouchMode();
  void mountWorld();
});

onBeforeUnmount(() => {
  if (worldManager) {
    const manager = worldManager;
    worldManager = null;
    void manager.dispose();
  }
});
</script>

<template>
  <div
    class="hv-world-frame"
    :class="{ 'hv-world-frame--expanded': isExpanded }"
    role="region"
    aria-label="HolidayVerse 2026 Explorable 3D Christmas Village"
  >
    <div ref="canvasHost" class="hv-canvas-host" />

    <!-- Top HUD Stack -->
    <div class="hv-hud-top-stack">
      <div class="hv-hud-top">
        <div class="hv-hud-title-pill">
          <span class="hv-hud-dot" aria-hidden="true" />
          <div class="hv-hud-title-copy">
            <strong>{{ activeLandmark.name }}</strong>
            <span>
              {{
                activeSceneId === 'letter-house'
                  ? 'Inside The Letter House · Approach desk & press E to open a letter'
                  : 'WASD / Arrows Walk · Drag Look · E Interact · Esc Pause'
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
            @click="onReturnToPlaza"
          >
            <ArrowLeft :size="16" aria-hidden="true" />
            <span>Exit to Plaza</span>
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

          <div class="hv-hud-quality" role="group" aria-label="3D Graphics Quality">
            <button
              v-for="preset in QUALITY_PRESETS"
              :key="preset"
              type="button"
              class="hv-hud-qbtn"
              :class="{ 'hv-hud-qbtn--active': worldStore.qualityPreset === preset }"
              :aria-pressed="worldStore.qualityPreset === preset"
              @click="selectQuality(preset)"
            >
              {{ preset.slice(0, 3).toUpperCase() }}
            </button>
          </div>

          <button
            type="button"
            class="hv-hud-btn"
            :aria-pressed="showTouchControls"
            title="Toggle virtual touch joystick"
            @click="showTouchControls = !showTouchControls"
          >
            <Gamepad2 :size="16" aria-hidden="true" />
            <span class="hv-hud-btn-text">Touch</span>
          </button>

          <button
            type="button"
            class="hv-hud-btn"
            :aria-pressed="worldStore.audioEnabled"
            :title="worldStore.audioEnabled ? 'Mute winter ambience' : 'Enable winter ambience'"
            @click="toggleAudio"
          >
            <Volume2 v-if="worldStore.audioEnabled" :size="16" aria-hidden="true" />
            <VolumeX v-else :size="16" aria-hidden="true" />
            <span class="hv-hud-btn-text">
              {{ worldStore.audioEnabled ? 'Audio On' : 'Audio Off' }}
            </span>
          </button>

          <button
            type="button"
            class="hv-hud-btn"
            :aria-pressed="isPauseMenuOpen"
            title="Controls and Pause Menu (Esc)"
            @click="togglePauseMenu"
          >
            <Play v-if="isPaused" :size="16" aria-hidden="true" />
            <Pause v-else :size="16" aria-hidden="true" />
            <span class="hv-hud-btn-text">{{ isPaused ? 'Resume' : 'Pause' }}</span>
          </button>

          <button
            type="button"
            class="hv-hud-btn"
            :aria-pressed="showTelemetry"
            title="Toggle live 3D telemetry"
            @click="showTelemetry = !showTelemetry"
          >
            <Activity :size="16" aria-hidden="true" />
            <span class="hv-hud-btn-text">Stats</span>
          </button>

          <button
            type="button"
            class="hv-hud-btn"
            title="Switch to accessible 2D village map"
            @click="emit('open-2d-map')"
          >
            <Map :size="16" aria-hidden="true" />
            <span class="hv-hud-btn-text">2D Map</span>
          </button>

          <button
            type="button"
            class="hv-hud-btn"
            :aria-label="isExpanded ? 'Exit full viewport' : 'Expand 3D village'"
            @click="toggleExpand"
          >
            <Minimize2 v-if="isExpanded" :size="16" aria-hidden="true" />
            <Maximize2 v-else :size="16" aria-hidden="true" />
          </button>
        </div>
      </div>

      <!-- Optional 1 Hz Performance & Position Telemetry Panel -->
      <div v-if="showTelemetry && telemetry" class="hv-telemetry" aria-live="polite">
        <span>FPS: <strong>{{ telemetry.fps }}</strong></span>
        <span>Calls: <strong>{{ telemetry.drawCalls }}</strong></span>
        <span>Tris: <strong>{{ telemetry.triangles.toLocaleString() }}</strong></span>
        <span>Geo: <strong>{{ telemetry.geometries }}</strong></span>
        <span>Tex: <strong>{{ telemetry.textures }}</strong></span>
        <span>Pos: <strong>({{ telemetry.playerX }}, {{ telemetry.playerZ }})</strong></span>
        <button type="button" class="hv-telemetry-reload" @click="onReloadSceneCheck">
          Reload Scene
        </button>
      </div>

      <!-- Recoverable Interaction Error Toast -->
      <div v-if="interactionError" class="hv-error-toast" role="alert">
        <span>{{ interactionError }}</span>
        <button type="button" class="hv-toast-close" @click="interactionError = null">
          Dismiss
        </button>
      </div>
    </div>

    <!-- Contextual Proximity Interaction Prompt -->
    <InteractionPromptHud
      v-if="
        !isLoading &&
          !isPauseMenuOpen &&
          !activeInspectionCard &&
          !isLetterReaderOpen &&
          !activeDestinationExperience
      "
      :prompt="activePrompt"
      :elevated-for-touch="showTouchControls"
      @activate="onTriggerInteract"
    />

    <!-- Mobile Dual-Thumb Virtual Joystick & Touch Camera Controls -->
    <MobileControlsOverlay
      v-if="
        showTouchControls &&
          !isLoading &&
          !isPauseMenuOpen &&
          !activeInspectionCard &&
          !isLetterReaderOpen &&
          !activeDestinationExperience
      "
      :has-active-prompt="Boolean(activePrompt)"
      :prompt-action-hint="activePrompt?.actionHint"
      @joystick-move="onJoystickMove"
      @look-delta="onTouchLookDelta"
      @interact="onTriggerInteract"
      @jump="onTriggerJump"
    />

    <!-- Bottom Quick-Travel Landmark Bar -->
    <nav
      v-if="activeSceneId === 'christmas-village'"
      class="hv-hud-bottom"
      aria-label="Village landmark quick travel"
    >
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
    </nav>

    <!-- Letters You Needed Accessible 2D Reading Overlay -->
    <LetterReaderOverlay
      :open="isLetterReaderOpen"
      :play-envelope-animation="onPlayEnvelopeAnimation"
      :reset-envelope="onResetEnvelope"
      @close="onCloseLetterReader"
    />

    <!-- Phase 5 Interactive Destination Overlays -->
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
    />
    <GiftWorkshopOverlay
      :open="activeDestinationExperience === 'gift-workshop'"
      @close="onCloseDestinationExperience"
    />
    <WishingGardenOverlay
      :open="activeDestinationExperience === 'wishing-garden'"
      @close="onCloseDestinationExperience"
    />
    <KindnessSquareOverlay
      :open="activeDestinationExperience === 'kindness-square'"
      @close="onCloseDestinationExperience"
    />
    <MemoryLaneOverlay
      :open="activeDestinationExperience === 'memory-lane'"
      @close="onCloseDestinationExperience"
    />

    <!-- Destination / Signpost Inspection Dialog -->
    <DestinationInspectModal :card="activeInspectionCard" @close="onCloseInspectionCard" />

    <!-- Pause & Controls Help Overlay (Escape) -->
    <div
      v-if="isPauseMenuOpen && !isLoading"
      class="hv-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div class="hv-overlay-card hv-pause-card">
        <span class="hv-overlay-kicker">
          <HelpCircle :size="14" aria-hidden="true" />
          <span>VILLAGE PAUSED · CONTROLS</span>
        </span>
        <h3 id="pause-title">Exploring HolidayVerse 2026</h3>

        <dl class="hv-controls-legend">
          <div>
            <dt>Walk / Sprint</dt>
            <dd><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or Arrows · Hold <kbd>Shift</kbd></dd>
          </div>
          <div>
            <dt>Rotate Camera</dt>
            <dd>Drag on canvas (Desktop) · Right Look Pad (Mobile)</dd>
          </div>
          <div>
            <dt>Interact / Jump</dt>
            <dd><kbd>E</kbd> or Tap Prompt · <kbd>Space</kbd> Jump</dd>
          </div>
          <div>
            <dt>Pause / Cancel</dt>
            <dd><kbd>Esc</kbd> closes any active dialog or toggles Pause</dd>
          </div>
        </dl>

        <div class="hv-overlay-actions">
          <button
            type="button"
            class="hv-overlay-btn hv-overlay-btn--primary"
            @click="resumeFromPause"
          >
            Resume Exploring
          </button>
          <button
            type="button"
            class="hv-overlay-btn hv-overlay-btn--outline"
            @click="emit('open-2d-map')"
          >
            Switch to 2D Map
          </button>
        </div>
      </div>
    </div>

    <!-- Loading Progress Overlay -->
    <div v-if="isLoading" class="hv-overlay" role="status" aria-live="polite">
      <div class="hv-overlay-card">
        <span class="hv-overlay-kicker">PREPARING VILLAGE &amp; PHYSICS</span>
        <h3>Lighting the Christmas Plaza…</h3>
        <div class="hv-progress-bar">
          <div class="hv-progress-fill" :style="{ width: `${loadPercent}%` }" />
        </div>
        <span class="hv-progress-label">{{ loadPercent }}%</span>
      </div>
    </div>

    <!-- Recoverable Error or WebGL Context Loss Overlay -->
    <div v-else-if="runtimeError || contextLost" class="hv-overlay" role="alert">
      <div class="hv-overlay-card">
        <span class="hv-overlay-kicker">3D VIEWPORT RECOVERY</span>
        <h3>
          {{ contextLost ? 'Graphics Context Interrupted' : 'Unable to Render 3D Village' }}
        </h3>
        <p>
          {{
            contextLost
              ? 'Your device temporarily paused WebGL graphics. You can reload the scene or switch cleanly to the 2D village map.'
              : runtimeError
          }}
        </p>
        <div class="hv-overlay-actions">
          <button type="button" class="hv-overlay-btn hv-overlay-btn--primary" @click="mountWorld">
            <RefreshCw :size="15" aria-hidden="true" />
            <span>Retry 3D World</span>
          </button>
          <button
            type="button"
            class="hv-overlay-btn hv-overlay-btn--outline"
            @click="emit('open-2d-map')"
          >
            <Map :size="15" aria-hidden="true" />
            <span>Use 2D Village Map</span>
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
  height: clamp(500px, 70vh, 700px);
  border-radius: var(--hv-radius-xl);
  overflow: hidden;
  background: var(--hv-bg-emerald-deep);
  box-shadow: var(--hv-shadow-elevated);
  border: 1px solid var(--hv-border-on-dark);
}

.hv-world-frame--expanded {
  position: fixed;
  inset: 0;
  z-index: 60;
  height: 100dvh;
  border-radius: 0;
  border: none;
}

.hv-canvas-host {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

/* Top HUD Stack */
.hv-hud-top-stack {
  position: absolute;
  top: 1rem;
  left: 1rem;
  right: 1rem;
  z-index: 5;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  pointer-events: none;
}

.hv-hud-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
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
  gap: 0.65rem;
  padding: 0.5rem 1rem;
  border-radius: var(--hv-radius-pill);
  background: rgba(3, 40, 23, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(10px);
  color: var(--hv-ink-on-dark);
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
  line-height: 1.2;
}

.hv-hud-title-copy strong {
  font-family: var(--hv-font-display);
  font-size: 0.92rem;
  font-weight: 600;
}

.hv-hud-title-copy span {
  font-size: 0.72rem;
  color: var(--hv-ink-on-dark-muted);
}

.hv-hud-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
}

.hv-hud-quality {
  display: inline-flex;
  padding: 3px;
  border-radius: var(--hv-radius-pill);
  background: rgba(3, 40, 23, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(10px);
}

.hv-hud-qbtn {
  min-height: 34px;
  padding: 0.2rem 0.6rem;
  border: none;
  border-radius: var(--hv-radius-pill);
  background: transparent;
  color: var(--hv-ink-on-dark-muted);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.hv-hud-qbtn--active {
  background: var(--hv-brand-emerald-bright);
  color: #032817;
}

.hv-hud-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 40px;
  padding: 0.38rem 0.8rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(3, 40, 23, 0.78);
  backdrop-filter: blur(10px);
  color: var(--hv-ink-on-dark);
  font-size: 0.78rem;
  font-weight: 600;
}

.hv-hud-btn:hover {
  border-color: rgba(255, 255, 255, 0.36);
}

.hv-hud-btn--accent {
  background: var(--hv-accent-vermilion);
  border-color: var(--hv-accent-vermilion);
  color: var(--hv-ink-on-brand);
}

/* Telemetry & Error Toast */
.hv-telemetry {
  align-self: flex-end;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem;
  padding: 0.45rem 0.9rem;
  border-radius: var(--hv-radius-md);
  background: rgba(3, 40, 23, 0.88);
  border: 1px solid rgba(0, 184, 101, 0.42);
  color: var(--hv-ink-on-dark);
  font-family: var(--hv-font-mono);
  font-size: 0.72rem;
  max-width: 100%;
}

.hv-telemetry-reload {
  min-height: 28px;
  padding: 0.15rem 0.6rem;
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
  font-size: 0.8rem;
}

.hv-toast-close {
  min-height: 28px;
  padding: 0.15rem 0.65rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid rgba(255, 255, 255, 0.3);
  background: transparent;
  color: #ffffff;
  font-size: 0.72rem;
}

/* Bottom Landmark Bar */
.hv-hud-bottom {
  position: absolute;
  left: 1rem;
  right: 1rem;
  bottom: 1rem;
  z-index: 5;
  display: flex;
  align-items: center;
  gap: 0.45rem;
  overflow-x: auto;
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.hv-hud-bottom::-webkit-scrollbar {
  display: none;
}

.hv-landmark-chip {
  flex-shrink: 0;
  min-height: 38px;
  padding: 0.4rem 0.95rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(3, 40, 23, 0.78);
  backdrop-filter: blur(10px);
  color: var(--hv-ink-on-dark);
  font-size: 0.8rem;
  font-weight: 600;
}

.hv-landmark-chip--active {
  background: var(--hv-bg-cream);
  border-color: var(--hv-bg-cream);
  color: var(--hv-brand-green);
}

/* Overlays & Pause Menu */
.hv-overlay {
  position: absolute;
  inset: 0;
  z-index: 14;
  background: rgba(3, 40, 23, 0.84);
  backdrop-filter: blur(12px);
  display: grid;
  place-items: center;
  padding: var(--hv-space-5);
}

.hv-overlay-card {
  max-width: 480px;
  width: 100%;
  background: var(--hv-bg-cream);
  color: var(--hv-ink-body);
  border-radius: var(--hv-radius-lg);
  padding: var(--hv-space-6);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-3);
  text-align: center;
  align-items: center;
}

.hv-pause-card {
  text-align: left;
  align-items: stretch;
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
  font-size: 1.5rem;
  color: var(--hv-brand-green);
}

.hv-controls-legend {
  margin: 0.25rem 0;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.hv-controls-legend > div {
  padding-bottom: 0.55rem;
  border-bottom: 1px solid var(--hv-border-light);
}

.hv-controls-legend > div:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.hv-controls-legend dt {
  font-size: var(--hv-text-xs);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--hv-ink-muted);
}

.hv-controls-legend dd {
  margin: 0.15rem 0 0;
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-primary);
}

.hv-controls-legend kbd {
  display: inline-block;
  padding: 0.1rem 0.4rem;
  border-radius: 6px;
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  font-family: var(--hv-font-mono);
  font-size: 0.78rem;
  font-weight: 600;
}

.hv-progress-bar {
  width: 100%;
  height: 8px;
  border-radius: var(--hv-radius-pill);
  background: rgba(0, 96, 52, 0.12);
  overflow: hidden;
}

.hv-progress-fill {
  height: 100%;
  background: var(--hv-brand-green);
  transition: width 180ms ease-out;
}

.hv-progress-label {
  font-family: var(--hv-font-mono);
  font-size: var(--hv-text-xs);
  color: var(--hv-ink-muted);
}

.hv-overlay-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--hv-space-2);
  margin-top: var(--hv-space-2);
}

.hv-overlay-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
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

@media (max-width: 720px) {
  .hv-hud-btn-text {
    display: none;
  }

  .hv-hud-title-copy span {
    display: none;
  }
}
</style>
