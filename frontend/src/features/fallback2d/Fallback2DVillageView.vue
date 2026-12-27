<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import {
  BookHeart,
  Compass,
  Flame,
  Gift,
  HeartHandshake,
  MailOpen,
  MapPin,
  Sparkles,
  Star,
  Telescope,
} from '@lucide/vue';
import type { CabinAudioMix, DestinationId } from '@/contracts';
import { useWorldStore } from '@/app/stores/worldStore';
import { AudioManager } from '@/world/environment/AudioManager';
import LetterReaderOverlay from '@/features/letters/LetterReaderOverlay.vue';
import ObservatoryOverlay from '@/features/celebrations/ObservatoryOverlay.vue';
import CozyCabinOverlay from '@/features/cabin/CozyCabinOverlay.vue';
import GiftWorkshopOverlay from '@/features/gifts/GiftWorkshopOverlay.vue';
import WishingGardenOverlay from '@/features/wishes/WishingGardenOverlay.vue';
import KindnessSquareOverlay from '@/features/kindness/KindnessSquareOverlay.vue';
import MemoryLaneOverlay from '@/features/memories/MemoryLaneOverlay.vue';
import { VILLAGE_LANDMARKS, getLandmarkById } from '@/world/scenes/villageTopology';

const props = defineProps<{
  selectedLandmark: DestinationId;
  webglSupported: boolean;
  reason?: string;
}>();

const emit = defineEmits<{
  'select-landmark': [id: DestinationId];
  'open-3d-world': [];
}>();

const worldStore = useWorldStore();
const fallbackAudio = new AudioManager();

const activeLandmark = computed(() => getLandmarkById(props.selectedLandmark));
const activeExperience = ref<DestinationId | null>(null);
const cabinMix = ref<CabinAudioMix>(fallbackAudio.getMix());
const fireworksToast = ref<string | null>(null);

const DESTINATION_ACTION_LABELS: Record<DestinationId, string> = {
  'christmas-village': 'Central Plaza Active',
  'letter-house': 'Open Letters You Needed',
  'new-years-observatory': 'Open New Year’s Observatory',
  'cozy-cabin': 'Hang Out in Cozy Cabin',
  'gift-workshop': 'Open Mystery Gift Workshop',
  'wishing-garden': 'Enter The Wishing Garden',
  'kindness-square': 'Visit Kindness Square',
  'memory-lane': 'Walk Memory Lane',
};

const DESTINATION_ACTION_ICONS: Record<DestinationId, typeof MailOpen> = {
  'christmas-village': Compass,
  'letter-house': MailOpen,
  'new-years-observatory': Telescope,
  'cozy-cabin': Flame,
  'gift-workshop': Gift,
  'wishing-garden': Star,
  'kindness-square': HeartHandshake,
  'memory-lane': BookHeart,
};

function openSelectedExperience(): void {
  if (activeLandmark.value.id === 'christmas-village') return;
  activeExperience.value = activeLandmark.value.id;
}

function closeExperience(): void {
  activeExperience.value = null;
}

function onUpdateCabinMix(mix: CabinAudioMix): void {
  cabinMix.value = mix;
  fallbackAudio.setMix(mix);
}

function onTriggerFireworks(): void {
  fireworksToast.value = 'Celebration fireworks launched for New Year 2027 (Asia/Manila)!';
  setTimeout(() => {
    fireworksToast.value = null;
  }, 3600);
}

watch(
  () => worldStore.audioEnabled,
  (enabled) => {
    void fallbackAudio.setEnabled(enabled);
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  fallbackAudio.dispose();
});

// Maps 3D village coordinates [-36, 36] cleanly into 600x420 SVG viewport
function toMapX(worldX: number): number {
  return 300 + worldX * 7.2;
}

function toMapY(worldZ: number): number {
  return 210 + worldZ * 5.6;
}
</script>

<template>
  <div class="hv-fallback-stage" role="region" aria-label="Accessible 2D Christmas Village Map">
    <div class="hv-fallback-header">
      <div>
        <span class="hv-fallback-eyebrow">
          <Compass :size="14" aria-hidden="true" />
          <span>2D VILLAGE MAP · ALL 8 PLACES OPEN</span>
        </span>
        <h3 class="hv-fallback-title">Explore the Christmas Village Map</h3>
        <p v-if="!webglSupported" class="hv-fallback-reason">
          Your device is using our cozy 2D map so you can visit every part of the village smoothly.
        </p>
      </div>

      <button
        v-if="webglSupported"
        type="button"
        class="hv-fallback-pill"
        @click="emit('open-3d-world')"
      >
        <Sparkles :size="15" aria-hidden="true" />
        <span>Return to 3D Village</span>
      </button>
    </div>

    <div v-if="fireworksToast" class="hv-fireworks-toast" role="status" aria-live="polite">
      <Sparkles :size="15" aria-hidden="true" />
      <span>{{ fireworksToast }}</span>
    </div>

    <div class="hv-fallback-body">
      <div class="hv-map-canvas">
        <svg viewBox="0 0 600 420" class="hv-map-svg" aria-hidden="true">
          <!-- Warm snow field -->
          <rect x="0" y="0" width="600" height="420" rx="24" fill="#f8f5f1" />
          <circle cx="300" cy="210" r="185" fill="#f0ebe2" />
          <circle cx="300" cy="210" r="64" fill="#e5dfd3" />

          <!-- Radial paths from plaza center to outer destinations -->
          <g stroke="#cfc6b8" stroke-width="6" stroke-linecap="round">
            <line
              v-for="item in VILLAGE_LANDMARKS.filter((l) => l.id !== 'christmas-village')"
              :key="`path-${item.id}`"
              x1="300"
              y1="210"
              :x2="toMapX(item.position.x)"
              :y2="toMapY(item.position.z)"
            />
          </g>
        </svg>

        <!-- Accessible interactive landmark pins positioned over the map -->
        <button
          v-for="item in VILLAGE_LANDMARKS"
          :key="item.id"
          type="button"
          class="hv-map-pin"
          :class="{ 'hv-map-pin--active': item.id === selectedLandmark }"
          :style="{
            left: `${(toMapX(item.position.x) / 600) * 100}%`,
            top: `${(toMapY(item.position.z) / 420) * 100}%`,
          }"
          :aria-pressed="item.id === selectedLandmark"
          @click="emit('select-landmark', item.id)"
        >
          <span class="hv-pin-dot" :style="{ backgroundColor: item.accentColor }" />
          <span class="hv-pin-label">{{ item.shortLabel }}</span>
        </button>
      </div>

      <aside class="hv-map-detail" aria-live="polite">
        <span class="hv-detail-badge">
          <MapPin :size="14" aria-hidden="true" />
          <span>{{ activeLandmark.phaseStatus === 'available' ? 'Open Now' : 'Coming Soon' }}</span>
        </span>
        <h4 class="hv-detail-title">{{ activeLandmark.name }}</h4>
        <p class="hv-detail-desc">{{ activeLandmark.tagline }}</p>

        <button
          v-if="activeLandmark.id !== 'christmas-village'"
          type="button"
          class="hv-open-letters-btn"
          @click="openSelectedExperience"
        >
          <component :is="DESTINATION_ACTION_ICONS[activeLandmark.id]" :size="16" aria-hidden="true" />
          <span>{{ DESTINATION_ACTION_LABELS[activeLandmark.id] }}</span>
        </button>

        <dl class="hv-detail-coords">
          <div>
            <dt>How to Visit</dt>
            <dd>
              {{
                activeLandmark.id === 'christmas-village'
                  ? 'Tap any pin on the map to explore its seasonal experience.'
                  : 'Tap the button above to step inside right away, or switch back to 3D.'
              }}
            </dd>
          </div>
          <div>
            <dt>Availability</dt>
            <dd>Open to everyone — no account required.</dd>
          </div>
        </dl>
      </aside>
    </div>

    <LetterReaderOverlay :open="activeExperience === 'letter-house'" @close="closeExperience" />
    <ObservatoryOverlay
      :open="activeExperience === 'new-years-observatory'"
      @close="closeExperience"
      @trigger-fireworks="onTriggerFireworks"
    />
    <CozyCabinOverlay
      :open="activeExperience === 'cozy-cabin'"
      :initial-mix="cabinMix"
      @close="closeExperience"
      @update-mix="onUpdateCabinMix"
    />
    <GiftWorkshopOverlay :open="activeExperience === 'gift-workshop'" @close="closeExperience" />
    <WishingGardenOverlay :open="activeExperience === 'wishing-garden'" @close="closeExperience" />
    <KindnessSquareOverlay
      :open="activeExperience === 'kindness-square'"
      @close="closeExperience"
    />
    <MemoryLaneOverlay :open="activeExperience === 'memory-lane'" @close="closeExperience" />
  </div>
</template>

<style scoped>
.hv-fallback-stage {
  position: relative;
  min-height: 520px;
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  border-radius: var(--hv-radius-xl);
  padding: clamp(1.25rem, 3vw, 2.25rem);
  box-shadow: var(--hv-shadow-elevated);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-5);
}

.hv-fallback-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--hv-space-4);
}

.hv-fallback-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: var(--hv-text-xs);
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--hv-accent-vermilion);
}

.hv-fallback-title {
  margin-top: 0.35rem;
  font-size: clamp(1.4rem, 2.5vw, 1.95rem);
  color: var(--hv-brand-green);
}

.hv-fallback-reason {
  margin-top: 0.35rem;
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-body);
}

.hv-fallback-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  min-height: 42px;
  padding: 0.55rem 1.2rem;
  border-radius: var(--hv-radius-pill);
  border: none;
  background: var(--hv-brand-green);
  color: var(--hv-ink-on-brand);
  font-size: var(--hv-text-sm);
  font-weight: 600;
  white-space: nowrap;
}

.hv-fireworks-toast {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  width: fit-content;
  padding: 0.5rem 1rem;
  border-radius: var(--hv-radius-pill);
  background: var(--hv-bg-emerald-deep);
  color: var(--hv-ink-on-dark);
  font-size: var(--hv-text-sm);
  font-weight: 600;
}

.hv-fallback-body {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(240px, 0.85fr);
  gap: var(--hv-space-5);
  align-items: stretch;
}

.hv-map-canvas {
  position: relative;
  width: 100%;
  aspect-ratio: 600 / 420;
  border-radius: var(--hv-radius-lg);
  overflow: hidden;
  border: 1px solid var(--hv-border-light);
}

.hv-map-svg {
  width: 100%;
  height: 100%;
  display: block;
}

.hv-map-pin {
  position: absolute;
  transform: translate(-50%, -50%);
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 34px;
  padding: 0.25rem 0.65rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid var(--hv-border-light);
  background: rgba(255, 255, 255, 0.94);
  color: var(--hv-ink-primary);
  font-size: 0.78rem;
  font-weight: 600;
  box-shadow: var(--hv-shadow-card);
  white-space: nowrap;
}

.hv-map-pin--active {
  background: var(--hv-brand-green);
  border-color: var(--hv-brand-green);
  color: var(--hv-ink-on-brand);
  z-index: 2;
}

.hv-pin-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.hv-map-detail {
  background: var(--hv-bg-cream);
  border: 1px solid var(--hv-border-light);
  border-radius: var(--hv-radius-lg);
  padding: var(--hv-space-5);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-3);
}

.hv-detail-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  width: fit-content;
  padding: 0.25rem 0.7rem;
  border-radius: var(--hv-radius-pill);
  background: var(--hv-surface-cream-pill);
  color: var(--hv-brand-green);
  font-size: var(--hv-text-xs);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.hv-detail-title {
  font-size: 1.5rem;
  color: var(--hv-brand-green);
}

.hv-detail-desc {
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-body);
}

.hv-open-letters-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  min-height: 44px;
  padding: 0.6rem 1.2rem;
  border-radius: var(--hv-radius-pill);
  border: none;
  background: var(--hv-accent-vermilion);
  color: var(--hv-ink-on-brand);
  font-size: var(--hv-text-sm);
  font-weight: 600;
}

.hv-detail-coords {
  margin: var(--hv-space-2) 0 0;
  padding-top: var(--hv-space-3);
  border-top: 1px solid var(--hv-border-light);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-3);
}

.hv-detail-coords dt {
  font-size: var(--hv-text-xs);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--hv-ink-muted);
}

.hv-detail-coords dd {
  margin: 0.15rem 0 0;
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-primary);
  font-weight: 500;
}

@media (max-width: 860px) {
  .hv-fallback-body {
    grid-template-columns: 1fr;
  }

  .hv-pin-label {
    font-size: 0.68rem;
  }
}

@media (max-width: 600px) {
  .hv-fallback-stage {
    border-radius: 22px;
    padding: 1.1rem;
  }

  .hv-fallback-pill,
  .hv-open-letters-btn {
    width: 100%;
  }

  .hv-map-canvas {
    aspect-ratio: 4 / 3;
  }

  .hv-map-pin {
    min-height: 30px;
    padding: 0.2rem 0.48rem;
    gap: 0.28rem;
  }

  .hv-pin-dot {
    width: 7px;
    height: 7px;
  }
}
</style>
