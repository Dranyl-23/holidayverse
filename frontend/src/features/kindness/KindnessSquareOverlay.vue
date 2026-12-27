<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Flag, Flame, HeartHandshake, Link2, X } from '@lucide/vue';
import ReportContentModal, {
  type ReportTargetDescriptor,
} from '@/components/ui/ReportContentModal.vue';
import type { KindnessItem, ReportReceipt } from '@/contracts';
import {
  fetchKindnessWall,
  loadWarmedItemIds,
  markItemWarmedLocally,
  sendKindnessWarmth,
  submitKindnessMessage,
} from '@/services/destinationsService';

const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  close: [];
  'kindness-shared': [];
  'kindness-warmed': [];
}>();

const items = ref<KindnessItem[]>([]);
const loading = ref(false);
const page = ref(1);
const lastPage = ref(1);

const messageType = ref<'gratitude' | 'appreciation' | 'chain'>('gratitude');
const content = ref('');
const alias = ref('');
const replyParentId = ref<string | null>(null);
const submitting = ref(false);
const errorMessage = ref<string | null>(null);
const statusBanner = ref<string | null>(null);
const reportTarget = ref<ReportTargetDescriptor | null>(null);
const reportedIds = ref<Set<string>>(new Set());
const warmedIds = ref<Set<string>>(loadWarmedItemIds());
const warmingId = ref<string | null>(null);

async function loadWall(targetPage = 1): Promise<void> {
  loading.value = true;
  try {
    const res = await fetchKindnessWall(targetPage);
    items.value = res.items;
    page.value = res.pagination?.current_page ?? 1;
    lastPage.value = res.pagination?.last_page ?? 1;
  } finally {
    loading.value = false;
  }
}

function startChainReply(parentPublicId: string): void {
  replyParentId.value = parentPublicId;
  messageType.value = 'chain';
}

function cancelChainReply(): void {
  replyParentId.value = null;
  messageType.value = 'gratitude';
}

async function onSubmitKindness(): Promise<void> {
  errorMessage.value = null;
  statusBanner.value = null;

  if (content.value.trim().length < 4) {
    errorMessage.value = 'Please share at least 4 characters of gratitude or appreciation.';
    return;
  }

  submitting.value = true;
  try {
    const receipt = await submitKindnessMessage({
      message_type: replyParentId.value ? 'chain' : messageType.value,
      content: content.value.trim(),
      display_alias: alias.value.trim() || undefined,
      parent_public_id: replyParentId.value,
    });
    statusBanner.value = receipt.message;
    content.value = '';
    alias.value = '';
    replyParentId.value = null;
    emit('kindness-shared');
    if (receipt.moderation_status === 'approved') {
      await loadWall(1);
    }
  } catch (err) {
    errorMessage.value =
      err instanceof Error ? err.message : 'Unable to send kindness note right now.';
  } finally {
    submitting.value = false;
  }
}

async function onSendWarmth(item: KindnessItem): Promise<void> {
  if (warmingId.value === item.public_id) return;
  warmingId.value = item.public_id;
  try {
    const receipt = await sendKindnessWarmth(item.public_id);
    items.value = items.value.map((row) =>
      row.public_id === item.public_id
        ? { ...row, warmth_count: receipt.warmth_count }
        : row,
    );
    warmedIds.value = markItemWarmedLocally(item.public_id);
    if (!receipt.already_warmed) {
      emit('kindness-warmed');
    }
  } catch {
    // Non-blocking
  } finally {
    warmingId.value = null;
  }
}

function openReportModal(item: KindnessItem): void {
  if (reportedIds.value.has(item.public_id)) return;
  statusBanner.value = null;
  errorMessage.value = null;
  reportTarget.value = {
    targetType: 'kindness',
    publicId: item.public_id,
    itemLabel: 'Kindness Note',
    previewText: item.content,
  };
}

function onReportSubmitted(payload: { publicId: string; receipt: ReportReceipt }): void {
  const next = new Set(reportedIds.value);
  next.add(payload.publicId);
  reportedIds.value = next;
  reportTarget.value = null;
  statusBanner.value = payload.receipt.message;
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
      statusBanner.value = null;
      errorMessage.value = null;
      reportTarget.value = null;
      warmedIds.value = loadWarmedItemIds();
      void loadWall(1);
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
  <div v-if="open" class="hv-dest-backdrop" role="dialog" aria-modal="true" aria-labelledby="kind-title">
    <article class="hv-dest-sheet">
      <header class="hv-dest-head">
        <div class="hv-dest-brand">
          <span class="hv-dest-icon"><HeartHandshake :size="18" aria-hidden="true" /></span>
          <div>
            <span class="hv-dest-kicker">KINDNESS SQUARE · GRATITUDE WALL &amp; CHAIN</span>
            <h2 id="kind-title" class="hv-dest-title">Pass Warmth Forward</h2>
          </div>
        </div>
        <button type="button" class="hv-dest-close" aria-label="Close Kindness Square" @click="emit('close')">
          <X :size="18" aria-hidden="true" />
        </button>
      </header>

      <p v-if="statusBanner" class="hv-notice" role="status">{{ statusBanner }}</p>
      <p v-if="errorMessage" class="hv-err" role="alert">{{ errorMessage }}</p>

      <div class="hv-two-col">
        <form class="hv-form-card" @submit.prevent="onSubmitKindness">
          <h3>{{ replyParentId ? 'Add a Link to Kindness Chain' : 'Pin a Gratitude Note' }}</h3>

          <div v-if="replyParentId" class="hv-reply-banner">
            <span>Replying to note {{ replyParentId.slice(-6) }}</span>
            <button type="button" class="hv-mini-btn" @click="cancelChainReply">Cancel Reply</button>
          </div>

          <div v-else class="hv-type-row">
            <label class="hv-chip-radio">
              <input v-model="messageType" type="radio" value="gratitude">
              <span>Gratitude</span>
            </label>
            <label class="hv-chip-radio">
              <input v-model="messageType" type="radio" value="appreciation">
              <span>Appreciation</span>
            </label>
          </div>

          <textarea
            v-model="content"
            rows="3"
            maxlength="500"
            placeholder="Share something you are grateful for or appreciate about someone in 2026…"
            aria-label="Kindness message"
          />

          <input
            v-model="alias"
            type="text"
            maxlength="40"
            placeholder="Your name or nickname (optional)"
            aria-label="Optional display name"
          >

          <p class="hv-mod-hint">
            Warm notes appear live on Kindness Square right away. Community reporting helps keep the wall welcoming.
          </p>

          <button type="submit" class="hv-primary-btn" :disabled="submitting">
            {{ submitting ? 'Sending…' : 'Share on Kindness Square' }}
          </button>
        </form>

        <section class="hv-wall-col">
          <p v-if="loading" class="hv-muted">Loading gratitude wall…</p>
          <ul v-else class="hv-wall-list">
            <li v-for="item in items" :key="item.public_id" class="hv-wall-card">
              <span class="hv-type-tag">{{ item.message_type }}</span>
              <p class="hv-wall-text">{{ item.content }}</p>
              <div class="hv-wall-foot">
                <small>— {{ item.display_alias ?? 'Kind Traveler' }}</small>
                <div class="hv-wall-actions">
                  <button
                    type="button"
                    class="hv-warmth-btn"
                    :class="{ 'hv-warmth-btn--lit': warmedIds.has(item.public_id) }"
                    :disabled="warmingId === item.public_id"
                    :aria-pressed="warmedIds.has(item.public_id)"
                    :title="warmedIds.has(item.public_id) ? 'Warmth sent' : 'Send warmth to this note'"
                    @click="onSendWarmth(item)"
                  >
                    <Flame :size="13" aria-hidden="true" />
                    <span>{{ warmedIds.has(item.public_id) ? 'Warmed' : 'Glow' }}</span>
                    <strong v-if="item.warmth_count > 0">{{ item.warmth_count }}</strong>
                  </button>
                  <button
                    type="button"
                    class="hv-small-action"
                    @click="startChainReply(item.public_id)"
                  >
                    <Link2 :size="13" aria-hidden="true" /> Add Reply
                  </button>
                  <button
                    type="button"
                    class="hv-small-action"
                    :disabled="reportedIds.has(item.public_id)"
                    :title="reportedIds.has(item.public_id) ? 'Already reported' : 'Report this note'"
                    @click="openReportModal(item)"
                  >
                    <Flag :size="13" aria-hidden="true" />
                    <span>{{ reportedIds.has(item.public_id) ? 'Reported' : 'Report' }}</span>
                  </button>
                </div>
              </div>

              <ul v-if="item.chain_replies.length" class="hv-chain-list">
                <li v-for="rep in item.chain_replies" :key="rep.public_id">
                  <p>{{ rep.content }}</p>
                  <small>↳ {{ rep.display_alias ?? 'Kindness Chain' }}</small>
                </li>
              </ul>
            </li>
          </ul>

          <div v-if="lastPage > 1" class="hv-pager">
            <button type="button" class="hv-mini-btn" :disabled="page <= 1" @click="loadWall(page - 1)">
              Previous
            </button>
            <span>Page {{ page }} / {{ lastPage }}</span>
            <button type="button" class="hv-mini-btn" :disabled="page >= lastPage" @click="loadWall(page + 1)">
              Next
            </button>
          </div>
        </section>
      </div>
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
  max-width: 840px;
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

.hv-two-col {
  display: grid;
  grid-template-columns: minmax(250px, 0.9fr) minmax(0, 1.3fr);
  gap: var(--hv-space-4);
}

.hv-form-card {
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  border-radius: var(--hv-radius-md);
  padding: var(--hv-space-4);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-3);
  height: fit-content;
}

.hv-form-card h3 {
  font-size: 1.15rem;
  color: var(--hv-brand-green);
}

.hv-type-row {
  display: flex;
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

.hv-form-card textarea,
.hv-form-card input[type='text'] {
  width: 100%;
  padding: 0.65rem 0.85rem;
  border-radius: var(--hv-radius-sm);
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-cream);
  font-size: var(--hv-text-sm);
}

.hv-mod-hint {
  font-size: var(--hv-text-xs);
  color: var(--hv-ink-muted);
}

.hv-primary-btn {
  min-height: 44px;
  padding: 0.6rem 1.25rem;
  border-radius: var(--hv-radius-pill);
  border: none;
  background: var(--hv-brand-green);
  color: #ffffff;
  font-size: var(--hv-text-sm);
  font-weight: 600;
}

.hv-wall-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.hv-wall-card {
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  border-radius: var(--hv-radius-md);
  padding: var(--hv-space-4);
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.hv-type-tag {
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--hv-accent-vermilion);
}

.hv-wall-text {
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-primary);
}

.hv-wall-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  color: var(--hv-ink-muted);
  font-size: var(--hv-text-xs);
}

.hv-wall-actions {
  display: flex;
  flex-wrap: wrap;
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
    border-color 160ms ease;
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

.hv-small-action {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  min-height: 28px;
  padding: 0.1rem 0.55rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-cream);
  color: var(--hv-ink-body);
  font-size: 0.72rem;
}

.hv-small-action:disabled {
  opacity: 0.6;
  cursor: default;
}

.hv-chain-list {
  list-style: none;
  margin: 0.35rem 0 0;
  padding: 0.55rem 0 0 0.85rem;
  border-left: 2px solid var(--hv-brand-green);
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  font-size: 0.82rem;
}

.hv-reply-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  font-size: var(--hv-text-xs);
  color: var(--hv-brand-green);
}

.hv-mini-btn {
  min-height: 30px;
  padding: 0.15rem 0.7rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid currentColor;
  background: transparent;
  font-size: var(--hv-text-xs);
}

.hv-notice {
  padding: 0.7rem 0.9rem;
  border-radius: var(--hv-radius-sm);
  background: rgba(0, 96, 52, 0.08);
  color: var(--hv-brand-green);
  font-size: var(--hv-text-xs);
  font-weight: 600;
}

.hv-err {
  color: var(--hv-status-error);
  font-size: var(--hv-text-xs);
}

.hv-pager {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: var(--hv-space-3);
  margin-top: var(--hv-space-3);
  font-size: var(--hv-text-xs);
}

.hv-muted {
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-muted);
}

@media (max-width: 720px) {
  .hv-two-col {
    grid-template-columns: 1fr;
  }
}
</style>
