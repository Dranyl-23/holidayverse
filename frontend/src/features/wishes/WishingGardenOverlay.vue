<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Check, Copy, Flag, Flame, Lock, Star, X } from '@lucide/vue';
import ReportContentModal, {
  type ReportTargetDescriptor,
} from '@/components/ui/ReportContentModal.vue';
import type { PrivateWish, PublicWish, ReportReceipt, SubmissionResult } from '@/contracts';
import {
  fetchPrivateWish,
  fetchPublicWishes,
  loadWarmedItemIds,
  markItemWarmedLocally,
  sendWishWarmth,
  submitWish,
} from '@/services/destinationsService';

const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  close: [];
  'wish-placed': [];
  'wish-warmed': [];
}>();

const tab = ref<'stars' | 'leave' | 'private'>('stars');
const wishes = ref<PublicWish[]>([]);
const loading = ref(false);
const page = ref(1);
const lastPage = ref(1);

// Submit form (defaults to public star so wishes appear in the garden right away)
const content = ref('');
const alias = ref('');
const visibility = ref<'private' | 'public'>('public');
const submitting = ref(false);
const submitError = ref<string | null>(null);
const receipt = ref<SubmissionResult | null>(null);
const copied = ref(false);

// Private vault lookup
const lookupId = ref('');
const lookupToken = ref('');
const lookupLoading = ref(false);
const lookupError = ref<string | null>(null);
const unlockedWish = ref<PrivateWish | null>(null);

// Report & Send Warmth state
const reportBanner = ref<string | null>(null);
const reportTarget = ref<ReportTargetDescriptor | null>(null);
const reportedIds = ref<Set<string>>(new Set());
const warmedIds = ref<Set<string>>(loadWarmedItemIds());
const warmingId = ref<string | null>(null);

async function loadWishes(targetPage = 1): Promise<void> {
  loading.value = true;
  try {
    const res = await fetchPublicWishes(targetPage);
    wishes.value = res.items;
    page.value = res.pagination?.current_page ?? 1;
    lastPage.value = res.pagination?.last_page ?? 1;
  } finally {
    loading.value = false;
  }
}

async function onSubmitWish(): Promise<void> {
  submitError.value = null;
  receipt.value = null;
  if (content.value.trim().length < 4) {
    submitError.value = 'Please write at least 4 characters for your wish.';
    return;
  }

  submitting.value = true;
  try {
    const result = await submitWish({
      content: content.value.trim(),
      display_alias: alias.value.trim() || undefined,
      visibility: visibility.value,
    });
    receipt.value = result;
    content.value = '';
    alias.value = '';
    emit('wish-placed');

    if (result.visibility === 'public' && result.moderation_status === 'approved') {
      await loadWishes(1);
      reportBanner.value = result.message;
      tab.value = 'stars';
    }
  } catch (err) {
    submitError.value = err instanceof Error ? err.message : 'Could not save your wish right now.';
  } finally {
    submitting.value = false;
  }
}

async function copyPrivateBundle(): Promise<void> {
  if (!receipt.value?.private_token) return;
  const bundle = `Wish ID: ${receipt.value.public_id}\nPrivate Token: ${receipt.value.private_token}`;
  try {
    await navigator.clipboard.writeText(bundle);
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
    }, 2200);
  } catch {
    // Ignore clipboard rejection
  }
}

async function onLookupPrivate(): Promise<void> {
  lookupError.value = null;
  unlockedWish.value = null;
  if (!lookupId.value.trim() || !lookupToken.value.trim()) {
    lookupError.value = 'Enter both your Wish ID and one-time Private Token.';
    return;
  }

  lookupLoading.value = true;
  try {
    unlockedWish.value = await fetchPrivateWish(lookupId.value, lookupToken.value);
  } catch (err) {
    lookupError.value =
      err instanceof Error ? err.message : 'Unable to unlock that private wish.';
  } finally {
    lookupLoading.value = false;
  }
}

async function onSendWarmth(wish: PublicWish): Promise<void> {
  if (warmingId.value === wish.public_id) return;
  warmingId.value = wish.public_id;
  try {
    const receipt = await sendWishWarmth(wish.public_id);
    wishes.value = wishes.value.map((item) =>
      item.public_id === wish.public_id
        ? { ...item, warmth_count: receipt.warmth_count }
        : item,
    );
    warmedIds.value = markItemWarmedLocally(wish.public_id);
    if (!receipt.already_warmed) {
      emit('wish-warmed');
    }
  } catch {
    // Non-blocking: leave card state unchanged
  } finally {
    warmingId.value = null;
  }
}

function openReportModal(wish: PublicWish): void {
  if (reportedIds.value.has(wish.public_id)) return;
  reportBanner.value = null;
  reportTarget.value = {
    targetType: 'wish',
    publicId: wish.public_id,
    itemLabel: 'Public Wish',
    previewText: wish.content,
  };
}

function onReportSubmitted(payload: { publicId: string; receipt: ReportReceipt }): void {
  const next = new Set(reportedIds.value);
  next.add(payload.publicId);
  reportedIds.value = next;
  reportTarget.value = null;
  reportBanner.value = payload.receipt.message;
}

function onKeydown(ev: KeyboardEvent): void {
  if (ev.key === 'Escape' && props.open && !reportTarget.value) {
    ev.stopPropagation();
    emit('close');
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      reportBanner.value = null;
      reportTarget.value = null;
      warmedIds.value = loadWarmedItemIds();
      void loadWishes(1);
    } else {
      reportTarget.value = null;
    }
  },
  { immediate: true },
);

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
  <div v-if="open" class="hv-dest-backdrop" role="dialog" aria-modal="true" aria-labelledby="wish-title">
    <article class="hv-dest-sheet">
      <header class="hv-dest-head">
        <div class="hv-dest-brand">
          <span class="hv-dest-icon"><Star :size="18" aria-hidden="true" /></span>
          <div>
            <span class="hv-dest-kicker">THE WISHING GARDEN · GLOWING STARS</span>
            <h2 id="wish-title" class="hv-dest-title">Private &amp; Public Holiday Wishes</h2>
          </div>
        </div>
        <button type="button" class="hv-dest-close" aria-label="Close Wishing Garden" @click="emit('close')">
          <X :size="18" aria-hidden="true" />
        </button>
      </header>

      <div class="hv-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          class="hv-tab"
          :class="{ 'hv-tab--active': tab === 'stars' }"
          :aria-selected="tab === 'stars'"
          @click="tab = 'stars'"
        >
          Glowing Wishes
        </button>
        <button
          type="button"
          role="tab"
          class="hv-tab"
          :class="{ 'hv-tab--active': tab === 'leave' }"
          :aria-selected="tab === 'leave'"
          @click="tab = 'leave'"
        >
          Make a Wish
        </button>
        <button
          type="button"
          role="tab"
          class="hv-tab"
          :class="{ 'hv-tab--active': tab === 'private' }"
          :aria-selected="tab === 'private'"
          @click="tab = 'private'"
        >
          <Lock :size="14" aria-hidden="true" /> Open Private Wish
        </button>
      </div>

      <p v-if="reportBanner" class="hv-notice" role="status">{{ reportBanner }}</p>

      <!-- Approved Public Stars -->
      <section v-if="tab === 'stars'" class="hv-stars-section">
        <p v-if="loading" class="hv-muted">Gathering glowing wishes…</p>
        <ul v-else class="hv-star-grid">
          <li v-for="w in wishes" :key="w.public_id" class="hv-star-card">
            <p class="hv-star-text">“{{ w.content }}”</p>
            <div class="hv-star-foot">
              <small>— {{ w.display_alias ?? 'Anonymous Star' }}</small>
              <div class="hv-star-actions">
                <button
                  type="button"
                  class="hv-warmth-btn"
                  :class="{ 'hv-warmth-btn--lit': warmedIds.has(w.public_id) }"
                  :disabled="warmingId === w.public_id"
                  :aria-pressed="warmedIds.has(w.public_id)"
                  :title="warmedIds.has(w.public_id) ? 'Warmth sent' : 'Send warmth to this wish'"
                  @click="onSendWarmth(w)"
                >
                  <Flame :size="13" aria-hidden="true" />
                  <span>{{ warmedIds.has(w.public_id) ? 'Warmed' : 'Glow' }}</span>
                  <strong v-if="w.warmth_count > 0">{{ w.warmth_count }}</strong>
                </button>
                <button
                  type="button"
                  class="hv-report-btn"
                  :disabled="reportedIds.has(w.public_id)"
                  :title="reportedIds.has(w.public_id) ? 'Already reported' : 'Report this wish'"
                  @click="openReportModal(w)"
                >
                  <Flag :size="13" aria-hidden="true" />
                  <span>{{ reportedIds.has(w.public_id) ? 'Reported' : 'Report' }}</span>
                </button>
              </div>
            </div>
          </li>
        </ul>

        <div v-if="lastPage > 1" class="hv-pager">
          <button type="button" class="hv-mini-btn" :disabled="page <= 1" @click="loadWishes(page - 1)">
            Previous
          </button>
          <span>Page {{ page }} of {{ lastPage }}</span>
          <button type="button" class="hv-mini-btn" :disabled="page >= lastPage" @click="loadWishes(page + 1)">
            Next
          </button>
        </div>
      </section>

      <!-- Submit Wish Form -->
      <form v-else-if="tab === 'leave'" class="hv-form-panel" @submit.prevent="onSubmitWish">
        <label class="hv-field">
          <span>Your Wish</span>
          <textarea
            v-model="content"
            rows="4"
            maxlength="500"
            placeholder="Write a sincere wish for yourself, someone you love, or the year ahead…"
          />
        </label>

        <label class="hv-field">
          <span>Your Name or Nickname (Optional)</span>
          <input v-model="alias" type="text" maxlength="40" placeholder="Leave blank to stay anonymous">
        </label>

        <div class="hv-vis-group" role="radiogroup" aria-label="Wish privacy">
          <label class="hv-vis-card" :class="{ 'hv-vis-card--active': visibility === 'public' }">
            <input v-model="visibility" type="radio" value="public">
            <div>
              <strong>Share as a Public Star</strong>
              <small>Lights up publicly in the Wishing Garden right away.</small>
            </div>
          </label>
          <label class="hv-vis-card" :class="{ 'hv-vis-card--active': visibility === 'private' }">
            <input v-model="visibility" type="radio" value="private">
            <div>
              <strong>Keep Private</strong>
              <small>Only you can read this using your secret key. Never shown publicly.</small>
            </div>
          </label>
        </div>

        <p v-if="submitError" class="hv-err" role="alert">{{ submitError }}</p>

        <div v-if="receipt" class="hv-receipt" role="status">
          <p>{{ receipt.message }}</p>
          <div v-if="receipt.private_token" class="hv-secret-box">
            <div><strong>Wish Code:</strong> <code>{{ receipt.public_id }}</code></div>
            <div><strong>Secret Key:</strong> <code>{{ receipt.private_token }}</code></div>
            <button type="button" class="hv-mini-btn" @click="copyPrivateBundle">
              <Check v-if="copied" :size="14" />
              <Copy v-else :size="14" />
              <span>{{ copied ? 'Copied' : 'Copy Code & Key' }}</span>
            </button>
          </div>
        </div>

        <button type="submit" class="hv-primary-btn" :disabled="submitting">
          {{ submitting ? 'Sending Wish…' : 'Place Wish in Garden' }}
        </button>
      </form>

      <!-- Open Private Wish -->
      <form v-else class="hv-form-panel" @submit.prevent="onLookupPrivate">
        <p class="hv-muted">
          Enter your Wish Code and Secret Key below to read your private wish anytime.
        </p>
        <input v-model="lookupId" type="text" placeholder="Your Wish Code" aria-label="Wish Code">
        <input v-model="lookupToken" type="password" placeholder="Your Secret Key" aria-label="Secret Key">

        <p v-if="lookupError" class="hv-err" role="alert">{{ lookupError }}</p>

        <article v-if="unlockedWish" class="hv-unlocked-card">
          <span class="hv-dest-kicker">YOUR PRIVATE WISH</span>
          <p>“{{ unlockedWish.content }}”</p>
          <small>— {{ unlockedWish.display_alias ?? 'Private Reflection' }}</small>
        </article>

        <button type="submit" class="hv-primary-btn" :disabled="lookupLoading">
          {{ lookupLoading ? 'Opening…' : 'Open Private Wish' }}
        </button>
      </form>
    </article>

    <ReportContentModal
      :target="reportTarget"
      @close="reportTarget = null"
      @submitted="onReportSubmitted"
    />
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
  max-width: 780px;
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
}

.hv-dest-icon {
  width: 42px;
  height: 42px;
  border-radius: 14px;
  background: var(--hv-brand-green);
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

.hv-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.hv-tab {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 40px;
  padding: 0.4rem 1rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-white);
  color: var(--hv-ink-body);
  font-size: var(--hv-text-sm);
  font-weight: 600;
}

.hv-tab--active {
  background: var(--hv-brand-green);
  border-color: var(--hv-brand-green);
  color: #ffffff;
}

.hv-star-grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(220px, 100%), 1fr));
  gap: var(--hv-space-3);
}

.hv-star-card {
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  border-radius: var(--hv-radius-md);
  padding: var(--hv-space-4);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 0.75rem;
}

.hv-star-text {
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-primary);
}

.hv-star-foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 0.45rem;
  color: var(--hv-ink-muted);
  font-size: var(--hv-text-xs);
}

.hv-star-actions {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.hv-warmth-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.28rem;
  min-height: 28px;
  padding: 0.1rem 0.6rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid rgba(255, 67, 16, 0.28);
  background: rgba(255, 67, 16, 0.06);
  color: var(--hv-accent-vermilion);
  font-size: 0.72rem;
  font-weight: 600;
  transition:
    background-color 160ms ease,
    border-color 160ms ease,
    transform 160ms ease;
}

.hv-warmth-btn:hover {
  background: rgba(255, 67, 16, 0.14);
}

.hv-warmth-btn--lit {
  background: var(--hv-accent-vermilion);
  border-color: var(--hv-accent-vermilion);
  color: #ffffff;
}

.hv-warmth-btn--lit:hover {
  background: #e6390b;
}

.hv-warmth-btn strong {
  font-family: var(--hv-font-mono);
  font-size: 0.7rem;
}

.hv-report-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  min-height: 28px;
  padding: 0.1rem 0.55rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid var(--hv-border-light);
  background: transparent;
  color: var(--hv-ink-muted);
  font-size: 0.72rem;
}

.hv-report-btn:disabled {
  opacity: 0.6;
  cursor: default;
}

.hv-form-panel {
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  border-radius: var(--hv-radius-md);
  padding: var(--hv-space-4);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-3);
}

.hv-field {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  font-size: var(--hv-text-sm);
  font-weight: 600;
  color: var(--hv-brand-green);
}

.hv-form-panel textarea,
.hv-form-panel input[type='text'],
.hv-form-panel input[type='password'] {
  width: 100%;
  padding: 0.65rem 0.85rem;
  border-radius: var(--hv-radius-sm);
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-cream);
  font-size: var(--hv-text-sm);
  font-weight: 400;
  color: var(--hv-ink-primary);
}

.hv-vis-group {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr));
  gap: var(--hv-space-2);
}

.hv-vis-card {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  padding: 0.85rem;
  border-radius: var(--hv-radius-sm);
  border: 1.5px solid var(--hv-border-light);
  background: var(--hv-bg-cream);
  cursor: pointer;
  transition:
    border-color var(--hv-duration-fast) ease,
    background-color var(--hv-duration-fast) ease;
}

.hv-vis-card input[type='radio'] {
  margin-top: 2px;
}

.hv-vis-card:hover {
  border-color: rgba(0, 96, 52, 0.45);
}

.hv-vis-card--active {
  border-color: var(--hv-brand-green);
  background: rgba(0, 96, 52, 0.08);
}

.hv-vis-card small {
  display: block;
  color: var(--hv-ink-muted);
  font-size: var(--hv-text-xs);
}

.hv-primary-btn {
  width: fit-content;
  min-height: 44px;
  padding: 0.6rem 1.4rem;
  border-radius: var(--hv-radius-pill);
  border: none;
  background: var(--hv-brand-green);
  color: #ffffff;
  font-size: var(--hv-text-sm);
  font-weight: 600;
}

.hv-receipt,
.hv-notice,
.hv-unlocked-card {
  padding: 0.85rem;
  border-radius: var(--hv-radius-sm);
  background: rgba(0, 96, 52, 0.08);
  color: var(--hv-brand-green);
  font-size: var(--hv-text-sm);
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.hv-secret-box {
  font-size: var(--hv-text-xs);
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.hv-secret-box code {
  font-family: var(--hv-font-mono);
  word-break: break-all;
}

.hv-mini-btn {
  width: fit-content;
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  min-height: 34px;
  padding: 0.25rem 0.8rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid currentColor;
  background: transparent;
  font-size: var(--hv-text-xs);
  font-weight: 600;
}

.hv-pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--hv-space-3);
  margin-top: var(--hv-space-3);
  font-size: var(--hv-text-xs);
}

.hv-err {
  color: var(--hv-status-error);
  font-size: var(--hv-text-xs);
}

.hv-muted {
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-muted);
}
</style>
