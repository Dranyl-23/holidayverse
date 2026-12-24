<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  Activity,
  Map,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  Volume2,
  VolumeX,
} from '@lucide/vue';
import { QUALITY_PRESETS, type DestinationId, type QualityPreset } from '@/contracts';
import { useWorldStore } from '@/app/stores/worldStore';
import { WorldManager, type WorldTelemetry } from '@/world/core/WorldManager';
import { VILLAGE_LANDMARKS, getLandmarkById } from '@/world/scenes/villageTopology';

const props = defineProps<{
  focusedLandmark: DestinationId;
}>();

const emit = defineEmits<{
  'select-landmark': [id: DestinationId];
  'open-2d-map': [];
}>();

const worldStore = useWorldStore();
const canvasHost = ref<HTMLElement | null>(null);

// CRITICAL BOUNDARY RULE: Never wrap WorldManager / Three.js objects in Vue reactive() or ref()
let worldManager: WorldManager | null = null;

const isLoading = ref(true);
const loadPercent = ref(0);
const runtimeError = ref<string | null>(null);
const contextLost = ref(false);
const isPaused = ref(false);
const isExpanded = ref(false);
const showTelemetry = ref(false);
const telemetry = ref<WorldTelemetry | null>(null);

const activeLandmark = computed(() => getLandmarkById(props.focusedLandmark));

async function mountWorld(): Promise<void> {
  if (!canvasHost.value) return;

  isLoading.value = true;
  loadPercent.value = 5;
  runtimeError.value = null;
  contextLost.value = false;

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
          worldManager?.focusLandmark(props.focusedLandmark, true);
        },
        onTelemetry: (sample) => {
          telemetry.value = sample;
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

function togglePause(): void {
  isPaused.value = !isPaused.value;
  worldManager?.setPaused(isPaused.value);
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
  worldManager?.focusLandmark(id);
}

async function onReloadSceneCheck(): Promise<void> {
  await worldManager?.reloadActiveScene();
}

function handleKeydown(ev: KeyboardEvent): void {
  if (ev.key === 'Escape' && isExpanded.value) {
    isExpanded.value = false;
  }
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
    worldManager?.focusLandmark(id);
  },
);

onMounted(() => {
  window.addEventListener('keydown', handleKeydown);
  void mountWorld();
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown);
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
    aria-label="HolidayVerse 2026 Live 3D Christmas Village"
  >
    <div ref="canvasHost" class="hv-canvas-host" />

    <!-- Top HUD Stack (prevents telemetry from ever overlapping wrapped mobile controls) -->
    <div class="hv-hud-top-stack">
      <div class="hv-hud-top">
        <div class="hv-hud-title-pill">
          <span class="hv-hud-dot" aria-hidden="true" />
          <div class="hv-hud-title-copy">
            <strong>{{ activeLandmark.name }}</strong>
            <span>Drag to orbit · Phase 2 Scenic Plaza (Walking arrives in Phase 3)</span>
          </div>
        </div>

        <div class="hv-hud-actions">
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
            :aria-pressed="isPaused"
            @click="togglePause"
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

      <!-- Optional 1 Hz Performance Telemetry Panel -->
      <div v-if="showTelemetry && telemetry" class="hv-telemetry" aria-live="polite">
        <span>FPS: <strong>{{ telemetry.fps }}</strong></span>
        <span>Calls: <strong>{{ telemetry.drawCalls }}</strong></span>
        <span>Tris: <strong>{{ telemetry.triangles.toLocaleString() }}</strong></span>
        <span>Geo: <strong>{{ telemetry.geometries }}</strong></span>
        <span>Tex: <strong>{{ telemetry.textures }}</strong></span>
        <button type="button" class="hv-telemetry-reload" @click="onReloadSceneCheck">
          Reload Scene
        </button>
      </div>
    </div>

    <!-- Bottom Landmark Camera Focus Strip -->
    <nav class="hv-hud-bottom" aria-label="Village landmark viewpoints">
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

    <!-- Loading Progress Overlay -->
    <div v-if="isLoading" class="hv-overlay" role="status" aria-live="polite">
      <div class="hv-overlay-card">
        <span class="hv-overlay-kicker">PREPARING VILLAGE</span>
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
  height: clamp(460px, 66vh, 660px);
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
.hv-telemetry {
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
  gap: 0.45rem;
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
  padding: 0.2rem 0.65rem;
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
  gap: 0.4rem;
  min-height: 40px;
  padding: 0.4rem 0.85rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(3, 40, 23, 0.78);
  backdrop-filter: blur(10px);
  color: var(--hv-ink-on-dark);
  font-size: 0.8rem;
  font-weight: 600;
}

.hv-hud-btn:hover {
  border-color: rgba(255, 255, 255, 0.36);
}

/* Telemetry Strip */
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
  transition:
    background-color var(--hv-duration-fast) var(--hv-ease-out),
    border-color var(--hv-duration-fast) var(--hv-ease-out);
}

.hv-landmark-chip--active {
  background: var(--hv-bg-cream);
  border-color: var(--hv-bg-cream);
  color: var(--hv-brand-green);
}

/* Loading & Recovery Overlay */
.hv-overlay {
  position: absolute;
  inset: 0;
  z-index: 10;
  background: rgba(3, 40, 23, 0.88);
  backdrop-filter: blur(12px);
  display: grid;
  place-items: center;
  padding: var(--hv-space-5);
}

.hv-overlay-card {
  max-width: 440px;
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

.hv-overlay-kicker {
  font-size: var(--hv-text-xs);
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--hv-accent-vermilion);
}

.hv-overlay-card h3 {
  font-size: 1.45rem;
  color: var(--hv-brand-green);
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
  justify-content: center;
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
