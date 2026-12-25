<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import gsap from 'gsap';
import { Gift, RefreshCw, Sparkles, X } from '@lucide/vue';
import type { DrawnGift, GiftCategory } from '@/contracts';
import { useWorldStore } from '@/app/stores/worldStore';
import { drawMysteryGift, fetchGiftCategories } from '@/services/destinationsService';

const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  close: [];
  'gift-unwrapped': [];
}>();

const worldStore = useWorldStore();

const categories = ref<GiftCategory[]>([]);
const selectedCategory = ref<string | null>(null);
const drawnGift = ref<DrawnGift | null>(null);
const drawNote = ref<string | null>(null);
const drawnHistory = ref<string[]>([]);
const stage = ref<'idle' | 'unwrapping' | 'revealed'>('idle');
const loading = ref(false);
const errorMessage = ref<string | null>(null);

// Animation refs for GSAP gift unboxing & reveal choreography
const boxWrapRef = ref<HTMLElement | null>(null);
const boxLidRef = ref<HTMLElement | null>(null);
const boxGlowRef = ref<HTMLElement | null>(null);
const sparklesHostRef = ref<HTMLElement | null>(null);
const revealCardRef = ref<HTMLElement | null>(null);

let activeTimeline: gsap.core.Timeline | null = null;
let drawSeq = 0;

const SPARKLE_SPECS = [
  { angle: -130, dist: 72, size: 9, color: '#ff4310' },
  { angle: -95, dist: 86, size: 7, color: '#e6b85c' },
  { angle: -65, dist: 78, size: 10, color: '#00b865' },
  { angle: -35, dist: 70, size: 8, color: '#ff7028' },
  { angle: -155, dist: 64, size: 7, color: '#e6b85c' },
  { angle: -15, dist: 62, size: 7, color: '#006034' },
  { angle: -115, dist: 96, size: 6, color: '#ff4310' },
  { angle: -50, dist: 94, size: 6, color: '#e6b85c' },
] as const;

function killActiveTimeline(): void {
  activeTimeline?.kill();
  activeTimeline = null;
}

async function loadCategories(): Promise<void> {
  try {
    categories.value = await fetchGiftCategories();
  } catch {
    // Non-blocking; All Gifts draw still works
  }
}

function playBoxUnwrapAnimation(): Promise<void> {
  killActiveTimeline();
  if (worldStore.reducedMotion) {
    return Promise.resolve();
  }

  return new Promise<void>((resolve) => {
    const box = boxWrapRef.value;
    const lid = boxLidRef.value;
    const glow = boxGlowRef.value;
    const sparkles = sparklesHostRef.value
      ? Array.from(sparklesHostRef.value.querySelectorAll<HTMLElement>('.hv-sparkle-dot'))
      : [];

    if (!box || !lid) {
      resolve();
      return;
    }

    gsap.set(box, { scale: 1, rotation: 0, y: 0, opacity: 1 });
    gsap.set(lid, { y: 0, rotation: 0, opacity: 1 });
    if (glow) gsap.set(glow, { scale: 0.65, opacity: 0.2 });
    if (sparkles.length) {
      gsap.set(sparkles, { x: 0, y: 0, scale: 0, opacity: 0 });
    }

    const tl = gsap.timeline({
      onComplete: () => {
        activeTimeline = null;
        resolve();
      },
      onInterrupt: () => {
        activeTimeline = null;
        resolve();
      },
    });

    // 1. Playful anticipation squash & wiggle
    tl.to(box, {
      scaleX: 1.07,
      scaleY: 0.92,
      duration: 0.16,
      ease: 'power2.out',
    })
      .to(box, {
        rotation: -5,
        scaleX: 0.98,
        scaleY: 1.04,
        duration: 0.11,
        ease: 'sine.inOut',
      })
      .to(box, {
        rotation: 5,
        duration: 0.11,
        ease: 'sine.inOut',
      })
      .to(box, {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        duration: 0.1,
        ease: 'power2.out',
      });

    // 2. Warm halo bloom + lid lifting cleanly off
    if (glow) {
      tl.to(
        glow,
        {
          scale: 1.45,
          opacity: 0.9,
          duration: 0.36,
          ease: 'power2.out',
        },
        '-=0.06',
      );
    }

    tl.to(
      lid,
      {
        y: -44,
        rotation: -18,
        opacity: 0,
        duration: 0.38,
        ease: 'back.out(1.4)',
      },
      '-=0.34',
    );

    // 3. Soft festive sparkles blooming upward from the box
    sparkles.forEach((dot, idx) => {
      const spec = SPARKLE_SPECS[idx];
      if (!spec) return;
      const rad = (spec.angle * Math.PI) / 180;
      const tx = Math.cos(rad) * spec.dist;
      const ty = Math.sin(rad) * spec.dist;

      tl.to(
        dot,
        {
          x: tx,
          y: ty,
          scale: 1,
          opacity: 1,
          duration: 0.32,
          ease: 'power3.out',
        },
        '<0.02',
      ).to(
        dot,
        {
          y: ty - 14,
          scale: 0.25,
          opacity: 0,
          duration: 0.26,
          ease: 'power2.in',
        },
        '>-0.06',
      );
    });

    tl.to(
      box,
      {
        y: 12,
        scale: 0.92,
        opacity: 0,
        duration: 0.22,
        ease: 'power2.in',
      },
      '-=0.14',
    );

    activeTimeline = tl;
  });
}

function playRevealCardEntrance(): void {
  const card = revealCardRef.value;
  if (!card || worldStore.reducedMotion) return;

  const pieces = card.querySelectorAll<HTMLElement>('[data-reveal]');
  gsap.fromTo(
    card,
    { opacity: 0, y: 20, scale: 0.95 },
    { opacity: 1, y: 0, scale: 1, duration: 0.44, ease: 'power3.out', clearProps: 'transform' },
  );

  if (pieces.length > 0) {
    gsap.fromTo(
      pieces,
      { opacity: 0, y: 12 },
      {
        opacity: 1,
        y: 0,
        duration: 0.38,
        stagger: 0.08,
        delay: 0.08,
        ease: 'power2.out',
        clearProps: 'transform',
      },
    );
  }
}

async function onDrawGift(category: string | null = selectedCategory.value): Promise<void> {
  if (loading.value) return;
  const seq = ++drawSeq;
  selectedCategory.value = category;
  loading.value = true;
  errorMessage.value = null;
  stage.value = 'unwrapping';

  await nextTick();

  try {
    // Run the smooth ribbon-unwrapping animation in parallel with the API draw
    const [res] = await Promise.all([
      drawMysteryGift({
        category,
        exclude: drawnHistory.value,
      }),
      playBoxUnwrapAnimation(),
    ]);

    if (seq !== drawSeq || !props.open) return;

    drawnGift.value = res.gift;
    drawNote.value = res.note;
    if (res.gift) {
      drawnHistory.value = [
        res.gift.public_id,
        ...drawnHistory.value.filter((id) => id !== res.gift!.public_id),
      ].slice(0, 40);
      stage.value = 'revealed';
      emit('gift-unwrapped');
      await nextTick();
      playRevealCardEntrance();
    } else {
      stage.value = 'idle';
    }
  } catch (err) {
    if (seq !== drawSeq) return;
    stage.value = drawnGift.value ? 'revealed' : 'idle';
    errorMessage.value =
      err instanceof Error ? err.message : 'Unable to unwrap a gift right now. Please retry.';
  } finally {
    if (seq === drawSeq) {
      loading.value = false;
    }
  }
}

function extractHighlightText(payload: Record<string, unknown>): string {
  for (const key of ['message', 'action', 'quote']) {
    if (typeof payload[key] === 'string' && payload[key].trim().length > 0) {
      return payload[key];
    }
  }
  return '';
}

function onKeydown(ev: KeyboardEvent): void {
  if (ev.key === 'Escape' && props.open) {
    ev.stopPropagation();
    emit('close');
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      if (categories.value.length === 0) {
        void loadCategories();
      }
    } else {
      drawSeq += 1;
      killActiveTimeline();
      loading.value = false;
      stage.value = drawnGift.value ? 'revealed' : 'idle';
    }
  },
  { immediate: true },
);

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
  killActiveTimeline();
});
</script>

<template>
  <Transition name="hv-sheet-pop">
    <div v-if="open" class="hv-dest-backdrop" role="dialog" aria-modal="true" aria-labelledby="gift-title">
      <article class="hv-dest-sheet">
        <header class="hv-dest-head">
          <div class="hv-dest-brand">
            <span class="hv-dest-icon"><Gift :size="18" aria-hidden="true" /></span>
            <div>
              <span class="hv-dest-kicker">MYSTERY GIFT WORKSHOP</span>
              <h2 id="gift-title" class="hv-dest-title">Unwrap a Holiday Surprise</h2>
            </div>
          </div>
          <button type="button" class="hv-dest-close" aria-label="Close Gift Workshop" @click="emit('close')">
            <X :size="18" aria-hidden="true" />
          </button>
        </header>

        <div class="hv-cat-row" role="group" aria-label="Gift categories">
          <button
            type="button"
            class="hv-chip"
            :class="{ 'hv-chip--active': selectedCategory === null }"
            :disabled="loading"
            @click="selectedCategory = null"
          >
            All Gifts
          </button>
          <button
            v-for="cat in categories"
            :key="cat.slug"
            type="button"
            class="hv-chip"
            :class="{ 'hv-chip--active': selectedCategory === cat.slug }"
            :disabled="loading"
            @click="selectedCategory = cat.slug"
          >
            {{ cat.name }} ({{ cat.count }})
          </button>
        </div>

        <p v-if="errorMessage" class="hv-err" role="alert">{{ errorMessage }}</p>

        <!-- Tactile Ribbon Gift Box Stage (Idle & Smooth Unwrapping) -->
        <section
          v-if="stage === 'idle' || stage === 'unwrapping'"
          class="hv-gift-stage"
          :class="{ 'hv-gift-stage--calm': worldStore.reducedMotion }"
          aria-live="polite"
        >
          <div ref="boxGlowRef" class="hv-box-glow" aria-hidden="true" />

          <div ref="sparklesHostRef" class="hv-sparkles-host" aria-hidden="true">
            <span
              v-for="(sp, idx) in SPARKLE_SPECS"
              :key="idx"
              class="hv-sparkle-dot"
              :style="{
                width: `${sp.size}px`,
                height: `${sp.size}px`,
                backgroundColor: sp.color,
              }"
            />
          </div>

          <button
            type="button"
            class="hv-box-button"
            :disabled="loading"
            aria-label="Unwrap Mystery Gift"
            @click="onDrawGift()"
          >
            <div
              ref="boxWrapRef"
              class="hv-gift-box"
              :class="{ 'hv-gift-box--idle': stage === 'idle' && !worldStore.reducedMotion }"
            >
              <!-- Hinged Lid + Vermilion Ribbon Bow -->
              <div ref="boxLidRef" class="hv-box-lid">
                <div class="hv-bow" aria-hidden="true">
                  <span class="hv-bow-loop hv-bow-loop--left" />
                  <span class="hv-bow-loop hv-bow-loop--right" />
                  <span class="hv-bow-knot" />
                </div>
                <span class="hv-lid-ribbon" aria-hidden="true" />
              </div>
              <!-- Evergreen Box Base + Cross Ribbon -->
              <div class="hv-box-base">
                <span class="hv-base-ribbon-v" aria-hidden="true" />
                <span class="hv-base-ribbon-h" aria-hidden="true" />
              </div>
            </div>
          </button>

          <p class="hv-stage-caption">
            {{
              stage === 'unwrapping'
                ? 'Untying the vermilion ribbon…'
                : 'Tap the wrapped gift box or press Unwrap below for a seasonal surprise.'
            }}
          </p>
        </section>

        <!-- Revealed Keepsake Surprise Card -->
        <section
          v-else-if="drawnGift"
          ref="revealCardRef"
          :key="drawnGift.public_id"
          class="hv-gift-reveal"
          aria-live="polite"
        >
          <span class="hv-gift-tag" data-reveal>{{ drawnGift.category.replace(/-/g, ' ') }}</span>
          <h3 class="hv-gift-name" data-reveal>{{ drawnGift.title }}</h3>
          <p class="hv-gift-desc" data-reveal>{{ drawnGift.description }}</p>
          <blockquote
            v-if="extractHighlightText(drawnGift.payload)"
            class="hv-gift-quote"
            data-reveal
          >
            “{{ extractHighlightText(drawnGift.payload) }}”
          </blockquote>
          <p v-if="drawNote === 'cycle_reset'" class="hv-gift-note" data-reveal>
            You have seen every surprise in this shelf — reshuffling the ribbon boxes for you.
          </p>
        </section>

        <div class="hv-gift-actions">
          <button type="button" class="hv-primary-btn" :disabled="loading" @click="onDrawGift()">
            <RefreshCw v-if="drawnGift && stage === 'revealed'" :size="15" aria-hidden="true" />
            <Sparkles v-else :size="15" aria-hidden="true" />
            <span>
              {{
                loading
                  ? 'Unwrapping…'
                  : drawnGift && stage === 'revealed'
                    ? 'Unwrap Another Surprise'
                    : 'Unwrap Mystery Gift'
              }}
            </span>
          </button>
          <button type="button" class="hv-outline-btn" @click="emit('close')">
            Back to Village
          </button>
        </div>
      </article>
    </div>
  </Transition>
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
  flex-shrink: 0;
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

.hv-cat-row {
  flex-shrink: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.hv-chip {
  min-height: 38px;
  padding: 0.35rem 0.9rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-white);
  color: var(--hv-ink-body);
  font-size: var(--hv-text-xs);
  font-weight: 600;
  transition:
    background-color var(--hv-duration-fast) ease,
    border-color var(--hv-duration-fast) ease,
    color var(--hv-duration-fast) ease;
}

.hv-chip--active {
  background: var(--hv-brand-green);
  border-color: var(--hv-brand-green);
  color: #ffffff;
}

/* Tactile Ribbon Gift Box Stage */
.hv-gift-stage {
  position: relative;
  flex-shrink: 0;
  overflow: hidden;
  background: radial-gradient(circle at 50% 42%, rgba(255, 198, 128, 0.22), transparent 68%),
    var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  border-radius: var(--hv-radius-md);
  padding: 1.85rem 1.5rem 1.45rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 1.05rem;
}

.hv-box-glow {
  position: absolute;
  top: 42%;
  left: 50%;
  width: 164px;
  height: 164px;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  background: radial-gradient(circle, rgba(255, 134, 48, 0.36), rgba(0, 184, 101, 0.08) 55%, transparent 72%);
  opacity: 0.35;
  pointer-events: none;
}

.hv-sparkles-host {
  position: absolute;
  top: 40%;
  left: 50%;
  width: 0;
  height: 0;
  pointer-events: none;
}

.hv-sparkle-dot {
  position: absolute;
  top: 0;
  left: 0;
  border-radius: 50%;
  opacity: 0;
  transform: translate(-50%, -50%) scale(0);
}

.hv-box-button {
  position: relative;
  flex-shrink: 0;
  display: inline-flex;
  align-items: flex-end;
  justify-content: center;
  background: transparent;
  border: none;
  padding: 1.15rem 1.25rem 0.4rem;
  border-radius: var(--hv-radius-md);
}

.hv-gift-box {
  position: relative;
  width: 108px;
  height: 92px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  filter: drop-shadow(0 14px 20px rgba(3, 40, 23, 0.18));
}

.hv-gift-box--idle {
  animation: hv-gift-float 2.8s ease-in-out infinite;
}

@keyframes hv-gift-float {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-6px);
  }
}

.hv-box-lid {
  position: relative;
  z-index: 2;
  width: 116px;
  height: 26px;
  border-radius: 8px;
  background: linear-gradient(180deg, #00733f 0%, #00582f 100%);
  border: 1px solid rgba(255, 255, 255, 0.22);
  box-shadow: 0 5px 10px rgba(3, 40, 23, 0.2);
}

.hv-lid-ribbon {
  position: absolute;
  inset: 0 auto 0 50%;
  width: 18px;
  transform: translateX(-50%);
  background: linear-gradient(180deg, #ff5d2e 0%, #e6390a 100%);
}

.hv-bow {
  position: absolute;
  left: 50%;
  top: -16px;
  transform: translateX(-50%);
  width: 54px;
  height: 22px;
}

.hv-bow-loop {
  position: absolute;
  bottom: 0;
  width: 24px;
  height: 18px;
  border-radius: 50% 50% 25% 50%;
  border: 4px solid #ff4310;
  background: rgba(255, 67, 16, 0.16);
}

.hv-bow-loop--left {
  left: 3px;
  transform: rotate(-16deg);
}

.hv-bow-loop--right {
  right: 3px;
  border-radius: 50% 50% 50% 25%;
  transform: rotate(16deg);
}

.hv-bow-knot {
  position: absolute;
  left: 50%;
  bottom: -2px;
  width: 14px;
  height: 12px;
  border-radius: 6px;
  transform: translateX(-50%);
  background: #ff4310;
  box-shadow: 0 2px 5px rgba(158, 34, 8, 0.35);
}

.hv-box-base {
  position: relative;
  width: 102px;
  height: 70px;
  margin-top: -3px;
  border-radius: 0 0 12px 12px;
  background: linear-gradient(180deg, #00582f 0%, #03351d 100%);
  overflow: hidden;
}

.hv-base-ribbon-v {
  position: absolute;
  inset: 0 auto 0 50%;
  width: 18px;
  transform: translateX(-50%);
  background: linear-gradient(180deg, #ff4310 0%, #d43207 100%);
}

.hv-base-ribbon-h {
  position: absolute;
  inset: 50% 0 auto 0;
  height: 14px;
  transform: translateY(-50%);
  background: rgba(255, 67, 16, 0.85);
}

.hv-stage-caption {
  position: relative;
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-body);
  max-width: 38ch;
}

.hv-gift-reveal {
  flex-shrink: 0;
  background: var(--hv-bg-white);
  border: 1px solid rgba(0, 96, 52, 0.18);
  border-radius: var(--hv-radius-md);
  padding: var(--hv-space-5);
  box-shadow: 0 12px 30px rgba(3, 40, 23, 0.08);
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.hv-gift-tag {
  font-size: var(--hv-text-xs);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--hv-accent-vermilion);
}

.hv-gift-name {
  font-family: var(--hv-font-editorial);
  font-size: 1.9rem;
  font-weight: 400;
  color: var(--hv-brand-green);
}

.hv-gift-desc {
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-body);
}

.hv-gift-quote {
  margin: 0.35rem 0 0;
  padding: 0.95rem 1.15rem;
  border-left: 3px solid var(--hv-accent-vermilion);
  background: var(--hv-bg-cream);
  border-radius: 0 var(--hv-radius-sm) var(--hv-radius-sm) 0;
  font-size: 1rem;
  color: var(--hv-ink-primary);
}

.hv-gift-note {
  font-size: var(--hv-text-xs);
  color: var(--hv-ink-muted);
}

.hv-gift-actions {
  flex-shrink: 0;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--hv-space-2);
}

.hv-primary-btn,
.hv-outline-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 44px;
  padding: 0.6rem 1.25rem;
  border-radius: var(--hv-radius-pill);
  font-size: var(--hv-text-sm);
  font-weight: 600;
  transition:
    transform var(--hv-duration-fast) ease,
    background-color var(--hv-duration-fast) ease,
    opacity var(--hv-duration-fast) ease;
}

.hv-primary-btn {
  border: none;
  background: var(--hv-brand-green);
  color: #ffffff;
}

.hv-primary-btn:hover:not(:disabled) {
  background: var(--hv-brand-green-hover);
}

.hv-primary-btn:disabled {
  opacity: 0.65;
  cursor: wait;
}

.hv-outline-btn {
  border: 1px solid var(--hv-border-ink);
  background: transparent;
  color: var(--hv-ink-primary);
}

.hv-err {
  color: var(--hv-status-error);
  font-size: var(--hv-text-xs);
}

/* Smooth Dialog Backdrop + Sheet Entrance */
.hv-sheet-pop-enter-active,
.hv-sheet-pop-leave-active {
  transition: opacity 260ms cubic-bezier(0.22, 1, 0.36, 1);
}

.hv-sheet-pop-enter-active .hv-dest-sheet,
.hv-sheet-pop-leave-active .hv-dest-sheet {
  transition:
    transform 320ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity 260ms cubic-bezier(0.22, 1, 0.36, 1);
}

.hv-sheet-pop-enter-from,
.hv-sheet-pop-leave-to {
  opacity: 0;
}

.hv-sheet-pop-enter-from .hv-dest-sheet,
.hv-sheet-pop-leave-to .hv-dest-sheet {
  opacity: 0;
  transform: translateY(18px) scale(0.96);
}
</style>
