<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { BookHeart, Check, Copy, Flag, Lock, X } from '@lucide/vue';
import HvDateTimePicker from '@/components/ui/HvDateTimePicker.vue';
import ReportContentModal, {
  type ReportTargetDescriptor,
} from '@/components/ui/ReportContentModal.vue';
import type { PrivateMemory, PublicMemory, ReportReceipt, SubmissionResult } from '@/contracts';
import { useWorldStore } from '@/app/stores/worldStore';
import {
  fetchPrivateMemory,
  fetchPublicMemories,
  submitMemory,
} from '@/services/destinationsService';

const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  close: [];
}>();

const worldStore = useWorldStore();
const tab = ref<'gallery' | 'preserve' | 'vault'>('gallery');
const memories = ref<PublicMemory[]>([]);
const loading = ref(false);

// Preserve form
const entryType = ref<'recap' | 'scrapbook' | 'time_capsule'>('time_capsule');
const title = ref('');
const body = ref('');
const visibility = ref<'private' | 'public'>('private');
const unlockDate = ref('2027-01-01T00:00');
const submitting = ref(false);
const submitError = ref<string | null>(null);
const receipt = ref<SubmissionResult | null>(null);
const copied = ref(false);

// Private vault lookup
const lookupId = ref('');
const lookupToken = ref('');
const lookupLoading = ref(false);
const lookupError = ref<string | null>(null);
const capsuleResult = ref<PrivateMemory | null>(null);

// Community report modal
const reportBanner = ref<string | null>(null);
const reportTarget = ref<ReportTargetDescriptor | null>(null);
const reportedIds = ref<Set<string>>(new Set());

async function loadMemories(): Promise<void> {
  loading.value = true;
  try {
    const res = await fetchPublicMemories(1);
    memories.value = res.items;
  } finally {
    loading.value = false;
  }
}

async function onSubmitMemory(): Promise<void> {
  submitError.value = null;
  receipt.value = null;

  if (title.value.trim().length < 3 || body.value.trim().length < 8) {
    submitError.value = 'Please include a title (min 3 chars) and memory text (min 8 chars).';
    return;
  }

  submitting.value = true;
  try {
    receipt.value = await submitMemory({
      entry_type: entryType.value,
      title: title.value.trim(),
      body: body.value.trim(),
      visibility: entryType.value === 'time_capsule' ? 'private' : visibility.value,
      unlock_at: entryType.value === 'time_capsule' && unlockDate.value ? `${unlockDate.value}:00+08:00` : null,
    });
    title.value = '';
    body.value = '';
  } catch (err) {
    submitError.value = err instanceof Error ? err.message : 'Unable to save memory right now.';
  } finally {
    submitting.value = false;
  }
}

async function copyVaultBundle(): Promise<void> {
  if (!receipt.value?.private_token) return;
  const text = `Memory ID: ${receipt.value.public_id}\nPrivate Token: ${receipt.value.private_token}`;
  try {
    await navigator.clipboard.writeText(text);
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
    }, 2200);
  } catch {
    // Ignore clipboard rejection
  }
}

async function onUnlockCapsule(): Promise<void> {
  lookupError.value = null;
  capsuleResult.value = null;
  if (!lookupId.value.trim() || !lookupToken.value.trim()) {
    lookupError.value = 'Enter both your Memory ID and one-time Private Token.';
    return;
  }

  lookupLoading.value = true;
  try {
    capsuleResult.value = await fetchPrivateMemory(lookupId.value, lookupToken.value);
  } catch (err) {
    lookupError.value = err instanceof Error ? err.message : 'Unable to open that time capsule.';
  } finally {
    lookupLoading.value = false;
  }
}

function openReportModal(item: PublicMemory): void {
  if (reportedIds.value.has(item.public_id)) return;
  reportBanner.value = null;
  reportTarget.value = {
    targetType: 'memory',
    publicId: item.public_id,
    itemLabel: 'Public Memory',
    previewText: `${item.title} — ${item.body}`,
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
      void loadMemories();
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
  <div v-if="open" class="hv-dest-backdrop" role="dialog" aria-modal="true" aria-labelledby="mem-title">
    <article class="hv-dest-sheet">
      <header class="hv-dest-head">
        <div class="hv-dest-brand">
          <span class="hv-dest-icon"><BookHeart :size="18" aria-hidden="true" /></span>
          <div>
            <span class="hv-dest-kicker">MEMORY LANE · 2026 RECAP &amp; TIME CAPSULES</span>
            <h2 id="mem-title" class="hv-dest-title">Moments Worth Carrying Forward</h2>
          </div>
        </div>
        <button type="button" class="hv-dest-close" aria-label="Close Memory Lane" @click="emit('close')">
          <X :size="18" aria-hidden="true" />
        </button>
      </header>

      <div class="hv-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          class="hv-tab"
          :class="{ 'hv-tab--active': tab === 'gallery' }"
          :aria-selected="tab === 'gallery'"
          @click="tab = 'gallery'"
        >
          2026 Recap Gallery
        </button>
        <button
          type="button"
          role="tab"
          class="hv-tab"
          :class="{ 'hv-tab--active': tab === 'preserve' }"
          :aria-selected="tab === 'preserve'"
          @click="tab = 'preserve'"
        >
          Seal a Memory / Time Capsule
        </button>
        <button
          type="button"
          role="tab"
          class="hv-tab"
          :class="{ 'hv-tab--active': tab === 'vault' }"
          :aria-selected="tab === 'vault'"
          @click="tab = 'vault'"
        >
          <Lock :size="14" aria-hidden="true" /> Open Private Capsule
        </button>
      </div>

      <p v-if="reportBanner" class="hv-notice" role="status">{{ reportBanner }}</p>

      <!-- Public Approved Recap Gallery -->
      <section v-if="tab === 'gallery'">
        <p v-if="loading" class="hv-muted">Opening the 2026 gallery…</p>
        <ul v-else class="hv-mem-grid">
          <li v-for="item in memories" :key="item.public_id" class="hv-mem-card">
            <div class="hv-mem-top">
              <span class="hv-type-tag">{{ item.entry_type }}</span>
              <button
                type="button"
                class="hv-report-btn"
                :disabled="reportedIds.has(item.public_id)"
                :title="reportedIds.has(item.public_id) ? 'Already reported' : 'Report this memory'"
                @click="openReportModal(item)"
              >
                <Flag :size="12" aria-hidden="true" />
                <span>{{ reportedIds.has(item.public_id) ? 'Reported' : 'Report' }}</span>
              </button>
            </div>
            <h3>{{ item.title }}</h3>
            <p>{{ item.body }}</p>
          </li>
        </ul>
      </section>

      <!-- Create Memory / Time Capsule -->
      <form v-else-if="tab === 'preserve'" class="hv-form-panel" @submit.prevent="onSubmitMemory">
        <div class="hv-type-row">
          <label class="hv-chip-radio">
            <input v-model="entryType" type="radio" value="time_capsule">
            <span>Private Time Capsule</span>
          </label>
          <label class="hv-chip-radio">
            <input v-model="entryType" type="radio" value="recap">
            <span>2026 Recap</span>
          </label>
          <label class="hv-chip-radio">
            <input v-model="entryType" type="radio" value="scrapbook">
            <span>Scrapbook Note</span>
          </label>
        </div>

        <input v-model="title" type="text" maxlength="140" placeholder="Memory title" aria-label="Memory title">
        <textarea
          v-model="body"
          rows="4"
          maxlength="2000"
          placeholder="Write a moment from 2026 or a note for your future self…"
          aria-label="Memory body"
        />

        <div v-if="entryType === 'time_capsule'" class="hv-field">
          <span>When should this time capsule open? (Philippine Time)</span>
          <HvDateTimePicker
            v-model="unlockDate"
            aria-label="When should this time capsule open"
          />
        </div>

        <div v-else class="hv-type-row">
          <label class="hv-chip-radio">
            <input v-model="visibility" type="radio" value="private">
            <span>Keep Private (Secret Key)</span>
          </label>
          <label class="hv-chip-radio">
            <input v-model="visibility" type="radio" value="public">
            <span>Share Publicly (Reviewed First)</span>
          </label>
        </div>

        <p v-if="!worldStore.config?.features.memory_uploads_enabled" class="hv-upload-note">
          Photo uploads are coming soon. Written memories and time capsules are open today!
        </p>

        <p v-if="submitError" class="hv-err" role="alert">{{ submitError }}</p>

        <div v-if="receipt" class="hv-receipt" role="status">
          <p>{{ receipt.message }}</p>
          <div v-if="receipt.private_token" class="hv-secret-box">
            <div><strong>Capsule Code:</strong> <code>{{ receipt.public_id }}</code></div>
            <div><strong>Secret Key:</strong> <code>{{ receipt.private_token }}</code></div>
            <button type="button" class="hv-mini-btn" @click="copyVaultBundle">
              <Check v-if="copied" :size="14" />
              <Copy v-else :size="14" />
              <span>{{ copied ? 'Copied' : 'Copy Code & Key' }}</span>
            </button>
          </div>
        </div>

        <button type="submit" class="hv-primary-btn" :disabled="submitting">
          {{ submitting ? 'Sealing…' : entryType === 'time_capsule' ? 'Seal Time Capsule' : 'Save 2026 Memory' }}
        </button>
      </form>

      <!-- Private Time Capsule Vault -->
      <form v-else class="hv-form-panel" @submit.prevent="onUnlockCapsule">
        <p class="hv-muted">
          Enter your Capsule Code and Secret Key below. Time capsules stay safely sealed until the
          opening date you chose arrives.
        </p>
        <input v-model="lookupId" type="text" placeholder="Your Capsule Code" aria-label="Capsule Code">
        <input v-model="lookupToken" type="password" placeholder="Your Secret Key" aria-label="Secret Key">

        <p v-if="lookupError" class="hv-err" role="alert">{{ lookupError }}</p>

        <article v-if="capsuleResult" class="hv-capsule-box">
          <span class="hv-type-tag">
            {{ capsuleResult.locked ? 'SEALED UNTIL OPENING DATE' : 'CAPSULE OPENED' }}
          </span>
          <h3>{{ capsuleResult.title }}</h3>
          <p v-if="capsuleResult.locked">
            This time capsule stays safely sealed until
            <strong>{{ capsuleResult.unlock_at }}</strong>.
          </p>
          <p v-else>{{ capsuleResult.body }}</p>
        </article>

        <button type="submit" class="hv-primary-btn" :disabled="lookupLoading">
          {{ lookupLoading ? 'Checking…' : 'Open Capsule' }}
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

.hv-mem-grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(240px, 100%), 1fr));
  gap: var(--hv-space-3);
}

.hv-mem-card {
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  border-radius: var(--hv-radius-md);
  padding: var(--hv-space-4);
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.hv-mem-card h3 {
  font-size: 1.15rem;
  color: var(--hv-brand-green);
}

.hv-mem-card p {
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-body);
}

.hv-mem-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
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

.hv-notice {
  padding: 0.75rem 0.9rem;
  border-radius: var(--hv-radius-sm);
  background: rgba(0, 96, 52, 0.08);
  color: var(--hv-brand-green);
  font-size: var(--hv-text-sm);
}

.hv-type-tag {
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--hv-accent-vermilion);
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

.hv-type-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.hv-chip-radio {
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

.hv-chip-radio:hover {
  border-color: rgba(0, 96, 52, 0.45);
}

.hv-chip-radio:has(input:checked) {
  border-color: var(--hv-brand-green);
  background: rgba(0, 96, 52, 0.09);
  color: var(--hv-brand-green);
}

.hv-field {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  font-size: var(--hv-text-xs);
  font-weight: 700;
  color: var(--hv-brand-green);
}

.hv-form-panel input[type='text'],
.hv-form-panel input[type='password'],
.hv-form-panel textarea {
  width: 100%;
  padding: 0.65rem 0.85rem;
  border-radius: var(--hv-radius-sm);
  border: 1.5px solid var(--hv-border-light);
  background: var(--hv-bg-cream);
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-primary);
}

.hv-upload-note {
  padding: 0.65rem 0.85rem;
  border-radius: var(--hv-radius-sm);
  background: var(--hv-bg-cream);
  border: 1px solid var(--hv-border-light);
  font-size: var(--hv-text-xs);
  color: var(--hv-ink-muted);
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
.hv-capsule-box {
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

.hv-err {
  color: var(--hv-status-error);
  font-size: var(--hv-text-xs);
}

.hv-muted {
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-muted);
}
</style>
