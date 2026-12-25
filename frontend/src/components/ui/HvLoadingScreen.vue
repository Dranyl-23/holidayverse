<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import HvBrandMark from '@/components/ui/HvBrandMark.vue';

const route = useRoute();
const isAdminPath =
  route.path.startsWith('/admin') ||
  (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin'));
const isVisible = ref(!isAdminPath);
const isReducedMotion = ref(false);

const SNOW_SPECKS = [
  { left: '12%', delay: '0s', duration: '6.8s', size: 4 },
  { left: '24%', delay: '-2.1s', duration: '7.6s', size: 5 },
  { left: '38%', delay: '-4.2s', duration: '6.2s', size: 3 },
  { left: '53%', delay: '-1.3s', duration: '8.1s', size: 4 },
  { left: '67%', delay: '-3.4s', duration: '6.9s', size: 5 },
  { left: '79%', delay: '-0.8s', duration: '7.4s', size: 3 },
  { left: '89%', delay: '-2.9s', duration: '6.5s', size: 4 },
] as const;

let minTimer: ReturnType<typeof setTimeout> | null = null;
let maxTimer: ReturnType<typeof setTimeout> | null = null;
let dismissed = false;

function dismissLoader(): void {
  if (dismissed) return;
  dismissed = true;
  if (minTimer !== null) {
    clearTimeout(minTimer);
    minTimer = null;
  }
  if (maxTimer !== null) {
    clearTimeout(maxTimer);
    maxTimer = null;
  }
  isVisible.value = false;
}

onMounted(() => {
  if (!isVisible.value) return;

  isReducedMotion.value = Boolean(
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  );

  const minHoldMs = isReducedMotion.value ? 140 : 540;
  const maxHoldMs = isReducedMotion.value ? 320 : 1350;

  let minElapsed = false;
  let fontsDone = false;

  const tryFinish = () => {
    if (minElapsed && fontsDone) {
      window.requestAnimationFrame(() => dismissLoader());
    }
  };

  minTimer = setTimeout(() => {
    minElapsed = true;
    tryFinish();
  }, minHoldMs);

  maxTimer = setTimeout(() => {
    dismissLoader();
  }, maxHoldMs);

  const fontsReady = document.fonts?.ready;
  if (fontsReady && typeof fontsReady.then === 'function') {
    void fontsReady
      .catch(() => undefined)
      .finally(() => {
        fontsDone = true;
        tryFinish();
      });
  } else {
    fontsDone = true;
    tryFinish();
  }
});

onBeforeUnmount(() => {
  if (minTimer !== null) clearTimeout(minTimer);
  if (maxTimer !== null) clearTimeout(maxTimer);
});
</script>

<template>
  <Transition name="hv-boot-curtain">
    <div
      v-if="isVisible"
      class="hv-boot-screen"
      :class="{ 'hv-boot-screen--calm': isReducedMotion }"
      role="status"
      aria-live="polite"
      aria-label="Opening HolidayVerse 2026"
    >
      <!-- Gentle ambient drifting stardust -->
      <div v-if="!isReducedMotion" class="hv-boot-snow" aria-hidden="true">
        <span
          v-for="(dot, idx) in SNOW_SPECKS"
          :key="idx"
          class="hv-boot-speck"
          :style="{
            left: dot.left,
            width: `${dot.size}px`,
            height: `${dot.size}px`,
            animationDelay: dot.delay,
            animationDuration: dot.duration,
          }"
        />
      </div>

      <div class="hv-boot-core">
        <!-- Wax-Sealed Letter Crest inside rotating champagne-gold orbit ring -->
        <div class="hv-boot-emblem-wrap">
          <span class="hv-boot-aura" aria-hidden="true" />
          <svg
            class="hv-boot-orbit"
            viewBox="0 0 132 132"
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="66"
              cy="66"
              r="61"
              stroke="rgba(235, 198, 122, 0.24)"
              stroke-width="1.5"
            />
            <circle
              cx="66"
              cy="66"
              r="61"
              stroke="url(#hv-orbit-grad)"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-dasharray="105 280"
            />
            <defs>
              <linearGradient id="hv-orbit-grad" x1="0" y1="0" x2="132" y2="132">
                <stop offset="0%" stop-color="#FFE6A8" />
                <stop offset="55%" stop-color="#FF5A26" />
                <stop offset="100%" stop-color="#6CF0AD" stop-opacity="0.2" />
              </linearGradient>
            </defs>
          </svg>
          <div class="hv-boot-mark">
            <HvBrandMark :size="76" />
          </div>
        </div>

        <div class="hv-boot-copy">
          <span class="hv-boot-kicker">2026 WINTER EDITION</span>
          <span class="hv-boot-wordmark">HolidayVerse</span>
          <span class="hv-boot-caption">Lighting the village lanterns…</span>
        </div>

        <div class="hv-boot-track" aria-hidden="true">
          <span class="hv-boot-shimmer" />
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.hv-boot-screen {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: grid;
  place-items: center;
  padding: 2rem;
  background:
    radial-gradient(circle at 50% 38%, rgba(12, 92, 54, 0.56), transparent 58%),
    radial-gradient(circle at 80% 18%, rgba(235, 198, 122, 0.12), transparent 44%),
    linear-gradient(160deg, #021d11 0%, #032d1a 55%, #01160c 100%);
  color: #f8f5f1;
  overflow: hidden;
}

.hv-boot-snow {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.hv-boot-speck {
  position: absolute;
  top: -12px;
  border-radius: 50%;
  background: radial-gradient(circle, #fff4d4 0%, rgba(245, 206, 126, 0.15) 75%, transparent 100%);
  opacity: 0;
  animation: hv-boot-drift linear infinite;
}

@keyframes hv-boot-drift {
  0% {
    transform: translate3d(0, 0, 0);
    opacity: 0;
  }
  15% {
    opacity: 0.72;
  }
  85% {
    opacity: 0.45;
  }
  100% {
    transform: translate3d(26px, 102vh, 0);
    opacity: 0;
  }
}

.hv-boot-core {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 1.35rem;
  animation: hv-boot-enter 480ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes hv-boot-enter {
  from {
    opacity: 0;
    transform: translate3d(0, 14px, 0) scale(0.96);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0) scale(1);
  }
}

.hv-boot-emblem-wrap {
  position: relative;
  width: 132px;
  height: 132px;
  display: grid;
  place-items: center;
}

.hv-boot-aura {
  position: absolute;
  inset: -14px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(245, 198, 110, 0.28), rgba(255, 67, 16, 0.08) 50%, transparent 72%);
  animation: hv-boot-breathe 2.6s ease-in-out infinite;
}

@keyframes hv-boot-breathe {
  0%,
  100% {
    transform: scale(0.94);
    opacity: 0.68;
  }
  50% {
    transform: scale(1.08);
    opacity: 1;
  }
}

.hv-boot-orbit {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  animation: hv-boot-spin 2.2s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
}

@keyframes hv-boot-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.hv-boot-mark {
  position: relative;
  z-index: 2;
  animation: hv-boot-float 2.8s ease-in-out infinite;
}

@keyframes hv-boot-float {
  0%,
  100% {
    transform: translate3d(0, 0, 0);
  }
  50% {
    transform: translate3d(0, -4px, 0);
  }
}

.hv-boot-copy {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.3rem;
}

.hv-boot-kicker {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  color: #7eeab5;
}

.hv-boot-wordmark {
  font-family: var(--hv-font-editorial);
  font-size: clamp(2.1rem, 6vw, 2.75rem);
  line-height: 1.05;
  color: #fff9ef;
  letter-spacing: -0.01em;
}

.hv-boot-caption {
  margin-top: 0.1rem;
  font-size: 0.86rem;
  color: rgba(235, 242, 237, 0.76);
}

.hv-boot-track {
  position: relative;
  width: min(210px, 56vw);
  height: 3px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  overflow: hidden;
}

.hv-boot-shimmer {
  position: absolute;
  inset: 0 auto 0 0;
  width: 48%;
  border-radius: 999px;
  background: linear-gradient(90deg, transparent 0%, #f4ca76 45%, #ff5a26 80%, transparent 100%);
  animation: hv-boot-sweep 1.25s cubic-bezier(0.45, 0, 0.55, 1) infinite;
}

@keyframes hv-boot-sweep {
  0% {
    transform: translate3d(-110%, 0, 0);
  }
  100% {
    transform: translate3d(230%, 0, 0);
  }
}

/* Exit transition: smooth cinematic veil lift */
.hv-boot-curtain-leave-active {
  transition:
    opacity 500ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 500ms cubic-bezier(0.22, 1, 0.36, 1);
}

.hv-boot-curtain-leave-to {
  opacity: 0;
  transform: scale(1.035);
}

.hv-boot-screen--calm .hv-boot-core,
.hv-boot-screen--calm .hv-boot-aura,
.hv-boot-screen--calm .hv-boot-orbit,
.hv-boot-screen--calm .hv-boot-mark,
.hv-boot-screen--calm .hv-boot-shimmer {
  animation: none;
}

.hv-boot-screen--calm .hv-boot-shimmer {
  width: 65%;
  transform: translate3d(25%, 0, 0);
}

@media (prefers-reduced-motion: reduce) {
  .hv-boot-core,
  .hv-boot-aura,
  .hv-boot-orbit,
  .hv-boot-mark,
  .hv-boot-shimmer,
  .hv-boot-speck {
    animation: none !important;
  }

  .hv-boot-curtain-leave-active {
    transition: opacity 200ms ease;
  }

  .hv-boot-curtain-leave-to {
    transform: none;
  }
}
</style>
