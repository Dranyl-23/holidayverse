<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Check, Copy, RefreshCw, Sparkles, Telescope, X } from '@lucide/vue';
import type { AuthoritativeTime, PublicResolution, SubmissionResult } from '@/contracts';
import {
  computeMonotonicRemainingMs,
  splitCountdownMs,
} from '@/features/celebrations/countdownClock';
import {
  fetchAuthoritativeTime,
  fetchResolutions,
  submitResolution,
} from '@/services/destinationsService';

const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  close: [];
  'trigger-fireworks': [];
}>();

const timeSnapshot = ref<AuthoritativeTime | null>(null);
const syncedRemainingMs = ref(0);
const syncedMonotonicMs = ref(0);
const liveRemainingMs = ref(0);
const timeError = ref<string | null>(null);

const resolutions = ref<PublicResolution[]>([]);
const resolutionsLoading = ref(false);
const content = ref('');
const alias = ref('');
const visibility = ref<'public' | 'private'>('public');
const submitting = ref(false);
const submitError = ref<string | null>(null);
const receipt = ref<SubmissionResult | null>(null);
const tokenCopied = ref(false);

let tickTimer: ReturnType<typeof setInterval> | null = null;
let resyncTimer: ReturnType<typeof setTimeout> | null = null;

const breakdown = computed(() => splitCountdownMs(liveRemainingMs.value));

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

async function syncServerTime(): Promise<void> {
  timeError.value = null;
  try {
    const t0 = performance.now();
    const data = await fetchAuthoritativeTime();
    const rttHalf = (performance.now() - t0) / 2;
    timeSnapshot.value = data;
    syncedRemainingMs.value = Math.max(0, data.remaining_ms - rttHalf);
    syncedMonotonicMs.value = performance.now();
    liveRemainingMs.value = syncedRemainingMs.value;

    if (data.has_arrived) {
      emit('trigger-fireworks');
    }
  } catch (err) {
    timeError.value =
      err instanceof Error ? err.message : 'Unable to sync authoritative Philippine Time.';
  }
}

async function loadResolutions(): Promise<void> {
  resolutionsLoading.value = true;
  try {
    const res = await fetchResolutions(1);
    resolutions.value = res.items;
  } finally {
    resolutionsLoading.value = false;
  }
}

async function onSubmitResolution(): Promise<void> {
  submitError.value = null;
  receipt.value = null;
  if (content.value.trim().length < 4) {
    submitError.value = 'Please write at least 4 characters for your 2027 resolution.';
    return;
  }

  submitting.value = true;
  try {
    receipt.value = await submitResolution({
      content: content.value.trim(),
      display_alias: alias.value.trim() || undefined,
      visibility: visibility.value,
    });
    content.value = '';
    alias.value = '';
  } catch (err) {
    submitError.value = err instanceof Error ? err.message : 'Unable to save resolution right now.';
  } finally {
    submitting.value = false;
  }
}

async function copyPrivateToken(): Promise<void> {
  if (!receipt.value?.private_token) return;
  try {
    await navigator.clipboard.writeText(receipt.value.private_token);
    tokenCopied.value = true;
    setTimeout(() => {
      tokenCopied.value = false;
    }, 2200);
  } catch {
    // Ignore clipboard rejection
  }
}

function startTimers(): void {
  stopTimers();
  tickTimer = setInterval(() => {
    if (!timeSnapshot.value) return;
    const prevArrived = liveRemainingMs.value === 0;
    liveRemainingMs.value = computeMonotonicRemainingMs(
      syncedRemainingMs.value,
      syncedMonotonicMs.value,
      performance.now(),
    );
    if (!prevArrived && liveRemainingMs.value === 0) {
      emit('trigger-fireworks');
    }
  }, 250);

  // Jittered 75-115s re-sync prevents synchronized midnight thundering herd
  const nextResyncMs = 75_000 + Math.round(Math.random() * 40_000);
  resyncTimer = setTimeout(() => {
    if (props.open) {
      void syncServerTime().then(() => {
        if (props.open) startTimers();
      });
    }
  }, nextResyncMs);
}

function stopTimers(): void {
  if (tickTimer) {
    clearInterval(tickTimer);
    tickTimer = null;
  }
  if (resyncTimer) {
    clearTimeout(resyncTimer);
    resyncTimer = null;
  }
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
      receipt.value = null;
      submitError.value = null;
      void syncServerTime();
      void loadResolutions();
      startTimers();
    } else {
      stopTimers();
    }
  },
  { immediate: true },
);

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
  stopTimers();
});
</script>

<template>
  <div v-if="open" class="hv-dest-backdrop" role="dialog" aria-modal="true" aria-labelledby="obs-title">
    <article class="hv-dest-sheet">
      <header class="hv-dest-head">
        <div class="hv-dest-brand">
          <span class="hv-dest-icon"><Telescope :size="18" aria-hidden="true" /></span>
          <div>
            <span class="hv-dest-kicker">NEW YEAR'S OBSERVATORY · PHILIPPINE TIME</span>
            <h2 id="obs-title" class="hv-dest-title">Countdown to January 1, 2027</h2>
          </div>
        </div>
        <button type="button" class="hv-dest-close" aria-label="Close Observatory" @click="emit('close')">
          <X :size="18" aria-hidden="true" />
        </button>
      </header>

      <!-- Authoritative Server-Synced Countdown Banner -->
      <section class="hv-countdown-band">
        <div v-if="timeError" class="hv-err-row" role="alert">
          <span>{{ timeError }}</span>
          <button type="button" class="hv-mini-btn" @click="syncServerTime">
            <RefreshCw :size="14" aria-hidden="true" /> Retry
          </button>
        </div>

        <template v-else-if="timeSnapshot">
          <div v-if="breakdown.hasArrived" class="hv-arrived-banner">
            <h3>Happy New Year 2027!</h3>
            <p>Welcome to a bright new year across the Philippines and everywhere you call home.</p>
          </div>

          <div v-else class="hv-clock-grid" aria-live="off">
            <div class="hv-clock-cell">
              <strong>{{ pad2(breakdown.days) }}</strong>
              <span>Days</span>
            </div>
            <div class="hv-clock-cell">
              <strong>{{ pad2(breakdown.hours) }}</strong>
              <span>Hours</span>
            </div>
            <div class="hv-clock-cell">
              <strong>{{ pad2(breakdown.minutes) }}</strong>
              <span>Minutes</span>
            </div>
            <div class="hv-clock-cell">
              <strong>{{ pad2(breakdown.seconds) }}</strong>
              <span>Seconds</span>
            </div>
          </div>

          <div class="hv-clock-meta">
            <span>Live official Philippine Time countdown</span>
            <button type="button" class="hv-fireworks-btn" @click="emit('trigger-fireworks')">
              <Sparkles :size="15" aria-hidden="true" />
              <span>Launch Celebration Fireworks</span>
            </button>
          </div>
        </template>

        <p v-else class="hv-muted-dark">Checking Philippine Time…</p>
      </section>

      <!-- 2027 Resolutions Form & Approved Wall -->
      <div class="hv-two-col">
        <form class="hv-form-card" @submit.prevent="onSubmitResolution">
          <h3>Leave a 2027 Resolution</h3>
          <textarea
            v-model="content"
            rows="3"
            maxlength="360"
            placeholder="One gentle hope or promise you want to carry into 2027…"
            aria-label="Resolution text"
          />
          <input
            v-model="alias"
            type="text"
            maxlength="40"
            placeholder="Your name or nickname (optional)"
            aria-label="Optional display name"
          >

          <div class="hv-vis-row" role="radiogroup" aria-label="Resolution visibility">
            <label class="hv-radio-chip">
              <input v-model="visibility" type="radio" value="public">
              <span>Share Publicly (Reviewed First)</span>
            </label>
            <label class="hv-radio-chip">
              <input v-model="visibility" type="radio" value="private">
              <span>Keep Private</span>
            </label>
          </div>

          <p v-if="submitError" class="hv-form-err" role="alert">{{ submitError }}</p>

          <div v-if="receipt" class="hv-receipt" role="status">
            <p>{{ receipt.message }}</p>
            <div v-if="receipt.private_token" class="hv-token-box">
              <code>{{ receipt.private_token }}</code>
              <button type="button" class="hv-mini-btn" @click="copyPrivateToken">
                <Check v-if="tokenCopied" :size="14" />
                <Copy v-else :size="14" />
                <span>{{ tokenCopied ? 'Copied' : 'Copy Secret Key' }}</span>
              </button>
            </div>
          </div>

          <button type="submit" class="hv-primary-btn" :disabled="submitting">
            {{ submitting ? 'Sealing…' : 'Submit 2027 Resolution' }}
          </button>
        </form>

        <section class="hv-feed-card">
          <h3>Shared 2027 Hopes</h3>
          <p v-if="resolutionsLoading" class="hv-muted">Loading resolutions…</p>
          <ul v-else class="hv-feed-list">
            <li v-for="item in resolutions" :key="item.public_id">
              <p>{{ item.content }}</p>
              <small>— {{ item.display_alias ?? 'Anonymous Traveler' }}</small>
            </li>
          </ul>
        </section>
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
  max-width: 820px;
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

.hv-dest-sheet > * {
  flex-shrink: 0;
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
  align-items: flex-start;
}

.hv-dest-icon {
  width: 42px;
  height: 42px;
  border-radius: 14px;
  background: var(--hv-brand-green);
  color: var(--hv-ink-on-brand);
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

.hv-countdown-band {
  background: linear-gradient(145deg, var(--hv-bg-emerald-deep), var(--hv-bg-emerald-mid));
  color: var(--hv-ink-on-dark);
  border-radius: var(--hv-radius-md);
  padding: var(--hv-space-5);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-4);
}

.hv-clock-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--hv-space-3);
}

.hv-clock-cell {
  min-width: 0;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: var(--hv-radius-sm);
  padding: 0.85rem 0.45rem;
  text-align: center;
}

.hv-clock-cell strong {
  display: block;
  font-family: var(--hv-font-mono);
  font-size: clamp(1.5rem, 3.5vw, 2.35rem);
  color: #ffffff;
}

.hv-clock-cell span {
  font-size: var(--hv-text-xs);
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--hv-brand-emerald-bright);
}

.hv-clock-meta {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: var(--hv-space-2);
  font-size: var(--hv-text-xs);
  color: var(--hv-ink-on-dark-muted);
}

.hv-fireworks-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 40px;
  padding: 0.45rem 1.05rem;
  border-radius: var(--hv-radius-pill);
  border: none;
  background: var(--hv-accent-vermilion);
  color: #ffffff;
  font-size: var(--hv-text-xs);
  font-weight: 700;
}

.hv-arrived-banner h3 {
  color: #ffffff;
  font-size: 1.75rem;
}

.hv-two-col {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(260px, 100%), 1fr));
  gap: var(--hv-space-4);
}

.hv-form-card,
.hv-feed-card {
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  border-radius: var(--hv-radius-md);
  padding: var(--hv-space-4);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-3);
}

.hv-form-card h3,
.hv-feed-card h3 {
  font-size: 1.15rem;
  color: var(--hv-brand-green);
}

.hv-form-card textarea,
.hv-form-card input[type='text'] {
  width: 100%;
  padding: 0.65rem 0.85rem;
  border-radius: var(--hv-radius-sm);
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-cream);
  font-size: var(--hv-text-sm);
}

.hv-vis-row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--hv-space-2);
}

.hv-radio-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 38px;
  padding: 0.35rem 0.85rem;
  border-radius: var(--hv-radius-pill);
  border: 1.5px solid var(--hv-border-light);
  background: var(--hv-bg-cream);
  color: var(--hv-ink-body);
  font-size: var(--hv-text-xs);
  font-weight: 600;
  cursor: pointer;
  transition:
    border-color var(--hv-duration-fast) ease,
    background-color var(--hv-duration-fast) ease,
    color var(--hv-duration-fast) ease;
}

.hv-radio-chip:hover {
  border-color: rgba(0, 96, 52, 0.45);
}

.hv-radio-chip:has(input:checked) {
  border-color: var(--hv-brand-green);
  background: rgba(0, 96, 52, 0.09);
  color: var(--hv-brand-green);
}

.hv-primary-btn {
  padding: 0.65rem 1.2rem;
  border-radius: var(--hv-radius-pill);
  border: none;
  background: var(--hv-brand-green);
  color: #ffffff;
  font-size: var(--hv-text-sm);
  font-weight: 600;
}

.hv-feed-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  max-height: 260px;
  overflow-y: auto;
}

.hv-feed-list li {
  padding-bottom: 0.65rem;
  border-bottom: 1px solid var(--hv-border-light);
  font-size: var(--hv-text-sm);
}

.hv-feed-list li:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.hv-feed-list small {
  display: block;
  margin-top: 0.25rem;
  color: var(--hv-ink-muted);
}

.hv-receipt {
  padding: 0.7rem;
  border-radius: var(--hv-radius-sm);
  background: rgba(0, 96, 52, 0.08);
  color: var(--hv-brand-green);
  font-size: var(--hv-text-xs);
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.hv-token-box {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.hv-token-box code {
  font-family: var(--hv-font-mono);
  word-break: break-all;
  font-size: 0.72rem;
}

.hv-mini-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  min-height: 32px;
  padding: 0.2rem 0.7rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid currentColor;
  background: transparent;
  font-size: var(--hv-text-xs);
  font-weight: 600;
}

.hv-form-err,
.hv-err-row {
  color: var(--hv-status-error);
  font-size: var(--hv-text-xs);
}

.hv-muted,
.hv-muted-dark {
  font-size: var(--hv-text-sm);
}

.hv-muted {
  color: var(--hv-ink-muted);
}

@media (max-width: 560px) {
  .hv-countdown-band {
    padding: var(--hv-space-4);
  }

  .hv-clock-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--hv-space-2);
  }
}
</style>
