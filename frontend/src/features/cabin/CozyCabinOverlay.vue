<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { Flame, Volume2, VolumeX, Wind, Sparkles, X } from '@lucide/vue';
import HvRangeSlider from '@/components/ui/HvRangeSlider.vue';
import type { CabinAudioMix } from '@/contracts';
import { useWorldStore } from '@/app/stores/worldStore';

const props = defineProps<{
  open: boolean;
  initialMix: CabinAudioMix;
}>();

const emit = defineEmits<{
  close: [];
  'update-mix': [mix: CabinAudioMix];
}>();

const worldStore = useWorldStore();
const fireLevel = ref(Math.round(props.initialMix.fire * 100));
const windLevel = ref(Math.round(props.initialMix.wind * 100));
const chimesLevel = ref(Math.round(props.initialMix.chimes * 100));

function pushMix(): void {
  emit('update-mix', {
    fire: fireLevel.value / 100,
    wind: windLevel.value / 100,
    chimes: chimesLevel.value / 100,
  });
}

function toggleAudio(): void {
  worldStore.setAudioEnabled(!worldStore.audioEnabled);
}

function onKeydown(ev: KeyboardEvent): void {
  if (ev.key === 'Escape' && props.open) {
    ev.stopPropagation();
    emit('close');
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
  <div v-if="open" class="hv-dest-backdrop" role="dialog" aria-modal="true" aria-labelledby="cabin-title">
    <article class="hv-dest-sheet">
      <header class="hv-dest-head">
        <div class="hv-dest-brand">
          <span class="hv-dest-icon"><Flame :size="18" aria-hidden="true" /></span>
          <div>
            <span class="hv-dest-kicker">THE COZY CABIN · HEARTH &amp; AMBIENCE</span>
            <h2 id="cabin-title" class="hv-dest-title">Rest by the Winter Fireplace</h2>
          </div>
        </div>
        <button type="button" class="hv-dest-close" aria-label="Close Cozy Cabin" @click="emit('close')">
          <X :size="18" aria-hidden="true" />
        </button>
      </header>

      <!-- Warm Hearth Visual Stage (automatically still when Reduced Motion is active) -->
      <section class="hv-hearth-stage" :class="{ 'hv-hearth-stage--calm': worldStore.reducedMotion }">
        <div class="hv-flame-glow" aria-hidden="true" />
        <div class="hv-hearth-copy">
          <h3>Take a Quiet Five-Minute Pause</h3>
          <p>
            Sounds stay quiet until you turn them on. Mix fireplace crackle, soft pine wind, and
            gentle winter chimes however you like.
          </p>
          <button type="button" class="hv-audio-toggle" :aria-pressed="worldStore.audioEnabled" @click="toggleAudio">
            <Volume2 v-if="worldStore.audioEnabled" :size="17" aria-hidden="true" />
            <VolumeX v-else :size="17" aria-hidden="true" />
            <span>
              {{ worldStore.audioEnabled ? 'Cabin Sounds: Playing' : 'Turn On Cabin Sounds' }}
            </span>
          </button>
        </div>
      </section>

      <!-- Three-Channel Soundscape Mixer -->
      <section class="hv-mixer-card" aria-label="Ambient soundscape mixer">
        <div class="hv-slider-row">
          <span class="hv-slider-label">
            <Flame :size="16" aria-hidden="true" />
            <span>Fireplace Crackle</span>
          </span>
          <HvRangeSlider
            v-model="fireLevel"
            accent="ember"
            aria-label="Fireplace Crackle volume"
            @input="pushMix"
          />
          <strong>{{ fireLevel }}%</strong>
        </div>

        <div class="hv-slider-row">
          <span class="hv-slider-label">
            <Wind :size="16" aria-hidden="true" />
            <span>Winter Pine Wind</span>
          </span>
          <HvRangeSlider
            v-model="windLevel"
            accent="evergreen"
            aria-label="Winter Pine Wind volume"
            @input="pushMix"
          />
          <strong>{{ windLevel }}%</strong>
        </div>

        <div class="hv-slider-row">
          <span class="hv-slider-label">
            <Sparkles :size="16" aria-hidden="true" />
            <span>Soft Evening Chimes</span>
          </span>
          <HvRangeSlider
            v-model="chimesLevel"
            accent="gold"
            aria-label="Soft Evening Chimes volume"
            @input="pushMix"
          />
          <strong>{{ chimesLevel }}%</strong>
        </div>
      </section>

      <div class="hv-cabin-foot">
        <button
          type="button"
          class="hv-outline-btn"
          :aria-pressed="worldStore.reducedMotion"
          @click="worldStore.setReducedMotion(!worldStore.reducedMotion)"
        >
          {{ worldStore.reducedMotion ? 'Gentle Motion: On' : 'Turn On Gentle Motion' }}
        </button>
        <button type="button" class="hv-primary-btn" @click="emit('close')">
          Back to Village
        </button>
      </div>
    </article>
  </div>
</template>

<style scoped>
.hv-dest-backdrop {
  position: absolute;
  inset: 0;
  z-index: 15;
  background: rgba(3, 40, 23, 0.76);
  backdrop-filter: blur(8px);
  display: grid;
  place-items: center;
  padding: clamp(1.1rem, 3vw, 2rem);
  overflow-y: auto;
}

.hv-dest-sheet {
  width: 100%;
  max-width: 680px;
  max-height: min(92%, 680px);
  overflow-y: auto;
  background: var(--hv-bg-cream);
  color: var(--hv-ink-primary);
  border-radius: var(--hv-radius-lg);
  padding: clamp(1.4rem, 3.2vw, 2.2rem);
  box-shadow: var(--hv-shadow-elevated);
  display: flex;
  flex-direction: column;
  gap: 1.35rem;
}

.hv-dest-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--hv-space-3);
  padding-bottom: var(--hv-space-3);
  border-bottom: 1px solid var(--hv-border-light);
}

.hv-dest-brand {
  display: flex;
  gap: 0.85rem;
}

.hv-dest-icon {
  width: 42px;
  height: 42px;
  border-radius: 14px;
  background: var(--hv-accent-vermilion);
  color: #ffffff;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.hv-dest-kicker {
  display: block;
  font-size: var(--hv-text-xs);
  font-weight: 700;
  letter-spacing: 0.09em;
  color: var(--hv-accent-vermilion);
}

.hv-dest-title {
  margin-top: 0.15rem;
  font-family: var(--hv-font-editorial);
  font-size: clamp(1.6rem, 3vw, 2.15rem);
  font-weight: 400;
  color: var(--hv-brand-green);
}

.hv-dest-close {
  width: 40px;
  height: 40px;
  min-height: 40px;
  border-radius: 50%;
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-white);
  display: grid;
  place-items: center;
}

.hv-hearth-stage {
  position: relative;
  overflow: hidden;
  border-radius: var(--hv-radius-md);
  background: radial-gradient(circle at 22% 70%, rgba(255, 96, 36, 0.35), transparent 55%),
    linear-gradient(145deg, #062517, #0c3322);
  color: var(--hv-ink-on-dark);
  padding: var(--hv-space-5);
}

.hv-flame-glow {
  position: absolute;
  left: -30px;
  bottom: -40px;
  width: 190px;
  height: 190px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 134, 58, 0.55), transparent 70%);
  animation: hv-hearth-pulse 3.2s ease-in-out infinite;
}

.hv-hearth-stage--calm .hv-flame-glow {
  animation: none;
}

@keyframes hv-hearth-pulse {
  0%,
  100% {
    transform: scale(1);
    opacity: 0.8;
  }
  50% {
    transform: scale(1.12);
    opacity: 1;
  }
}

.hv-hearth-copy {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.hv-hearth-copy h3 {
  color: #ffffff;
  font-size: 1.35rem;
}

.hv-hearth-copy p {
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-on-dark-muted);
}

.hv-audio-toggle {
  width: fit-content;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 44px;
  padding: 0.55rem 1.25rem;
  border-radius: var(--hv-radius-pill);
  border: none;
  background: var(--hv-accent-vermilion);
  color: #ffffff;
  font-size: var(--hv-text-sm);
  font-weight: 600;
}

.hv-mixer-card {
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  border-radius: var(--hv-radius-md);
  padding: var(--hv-space-4);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-3);
}

.hv-slider-row {
  display: grid;
  grid-template-columns: 165px 1fr 44px;
  align-items: center;
  gap: var(--hv-space-3);
  font-size: var(--hv-text-sm);
}

.hv-slider-label {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-weight: 600;
  color: var(--hv-brand-green);
}

.hv-slider-row strong {
  font-family: var(--hv-font-mono);
  font-size: var(--hv-text-xs);
  text-align: right;
}

.hv-cabin-foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--hv-space-2);
}

.hv-primary-btn,
.hv-outline-btn {
  min-height: 44px;
  padding: 0.55rem 1.2rem;
  border-radius: var(--hv-radius-pill);
  font-size: var(--hv-text-sm);
  font-weight: 600;
}

.hv-primary-btn {
  border: none;
  background: var(--hv-brand-green);
  color: #ffffff;
}

.hv-outline-btn {
  border: 1px solid var(--hv-border-ink);
  background: transparent;
  color: var(--hv-ink-primary);
}

@media (max-width: 560px) {
  .hv-slider-row {
    grid-template-columns: 1fr 44px;
  }

  .hv-slider-label {
    grid-column: 1 / -1;
  }
}
</style>
