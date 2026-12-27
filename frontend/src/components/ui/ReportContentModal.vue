<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { AlertCircle, Flag, ShieldAlert, X } from '@lucide/vue';
import type { ReportReasonCode, ReportReceipt, ReportTargetType } from '@/contracts';
import { ApiClientError } from '@/services/apiClient';
import { submitContentReport } from '@/services/destinationsService';

export interface ReportTargetDescriptor {
  readonly targetType: ReportTargetType;
  readonly publicId: string;
  readonly itemLabel: string;
  readonly previewText: string;
}

const props = defineProps<{
  target: ReportTargetDescriptor | null;
}>();

const emit = defineEmits<{
  close: [];
  submitted: [payload: { publicId: string; receipt: ReportReceipt }];
}>();

const REPORT_REASONS: ReadonlyArray<{
  code: ReportReasonCode;
  title: string;
  hint: string;
}> = [
  {
    code: 'spam',
    title: 'Spam or promotion',
    hint: 'Unwanted links, advertisements, or repeated clutter',
  },
  {
    code: 'harassment',
    title: 'Harassment or unkindness',
    hint: 'Bullying, hate speech, threats, or personal attacks',
  },
  {
    code: 'inappropriate',
    title: 'Inappropriate content',
    hint: 'Explicit, offensive, or unsafe material for a community space',
  },
  {
    code: 'personal_info',
    title: 'Private or personal info',
    hint: 'Phone numbers, addresses, emails, or someone else’s private details',
  },
  {
    code: 'other',
    title: 'Something else',
    hint: 'Describe the concern below so moderators understand the issue',
  },
];

const selectedReason = ref<ReportReasonCode | null>(null);
const details = ref('');
const submitting = ref(false);
const validationError = ref<string | null>(null);

const isOpen = computed(() => props.target !== null);
const detailsRequired = computed(() => selectedReason.value === 'other');
const trimmedDetails = computed(() => details.value.trim());

const previewExcerpt = computed(() => {
  const raw = props.target?.previewText.trim() ?? '';
  if (raw.length <= 130) return raw;
  return `${raw.slice(0, 127).trimEnd()}…`;
});

function resetForm(): void {
  selectedReason.value = null;
  details.value = '';
  validationError.value = null;
  submitting.value = false;
}

function requestClose(): void {
  if (submitting.value) return;
  emit('close');
}

async function onSubmit(): Promise<void> {
  if (!props.target || submitting.value) return;
  validationError.value = null;

  if (!selectedReason.value) {
    validationError.value = 'Please choose a reason for reporting this content.';
    return;
  }

  if (detailsRequired.value && trimmedDetails.value.length < 6) {
    validationError.value =
      'Please include a brief explanation (at least 6 characters) so moderators know what to check.';
    return;
  }

  submitting.value = true;
  try {
    const receipt = await submitContentReport({
      target_type: props.target.targetType,
      target_public_id: props.target.publicId,
      reason_code: selectedReason.value,
      details: trimmedDetails.value || undefined,
    });
    emit('submitted', { publicId: props.target.publicId, receipt });
  } catch (err) {
    validationError.value =
      err instanceof ApiClientError
        ? err.message
        : err instanceof Error
          ? err.message
          : 'Unable to send your report right now. Please try again.';
  } finally {
    submitting.value = false;
  }
}

function onKeydown(ev: KeyboardEvent): void {
  if (ev.key === 'Escape' && isOpen.value) {
    ev.stopPropagation();
    ev.stopImmediatePropagation();
    requestClose();
  }
}

watch(
  () => props.target?.publicId,
  () => {
    resetForm();
  },
);

onMounted(() => {
  window.addEventListener('keydown', onKeydown, true);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown, true);
});
</script>

<template>
  <Transition name="hv-report-fade">
    <div
      v-if="target"
      class="hv-report-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hv-report-title"
      @click.self="requestClose"
    >
      <form class="hv-report-dialog" @submit.prevent="onSubmit">
        <header class="hv-report-head">
          <div class="hv-report-brand">
            <span class="hv-report-badge" aria-hidden="true">
              <ShieldAlert :size="18" />
            </span>
            <div>
              <span class="hv-report-kicker">COMMUNITY SAFETY</span>
              <h3 id="hv-report-title" class="hv-report-title">Report {{ target.itemLabel }}</h3>
            </div>
          </div>

          <button
            type="button"
            class="hv-report-close"
            aria-label="Cancel report"
            :disabled="submitting"
            @click="requestClose"
          >
            <X :size="17" aria-hidden="true" />
          </button>
        </header>

        <blockquote v-if="previewExcerpt" class="hv-report-preview">
          “{{ previewExcerpt }}”
        </blockquote>

        <fieldset class="hv-reason-fieldset">
          <legend class="hv-field-label">Why are you reporting this?</legend>
          <div class="hv-reason-list" role="radiogroup" aria-label="Report reason">
            <label
              v-for="reason in REPORT_REASONS"
              :key="reason.code"
              class="hv-reason-option"
              :class="{ 'hv-reason-option--selected': selectedReason === reason.code }"
            >
              <input
                v-model="selectedReason"
                type="radio"
                name="hv-report-reason"
                :value="reason.code"
                :disabled="submitting"
              >
              <span class="hv-reason-copy">
                <strong>{{ reason.title }}</strong>
                <small>{{ reason.hint }}</small>
              </span>
            </label>
          </div>
        </fieldset>

        <label class="hv-details-field">
          <span class="hv-details-head">
            <span class="hv-field-label">
              Additional details {{ detailsRequired ? '(required)' : '(optional)' }}
            </span>
            <span class="hv-char-counter">{{ details.length }} / 300</span>
          </span>
          <textarea
            v-model="details"
            rows="3"
            maxlength="300"
            :disabled="submitting"
            :placeholder="
              detailsRequired
                ? 'Please briefly explain what moderators should look at…'
                : 'Add any helpful context for moderators (optional)…'
            "
          />
        </label>

        <p v-if="validationError" class="hv-report-error" role="alert">
          <AlertCircle :size="15" aria-hidden="true" />
          <span>{{ validationError }}</span>
        </p>

        <footer class="hv-report-actions">
          <button
            type="button"
            class="hv-btn-cancel"
            :disabled="submitting"
            @click="requestClose"
          >
            Cancel
          </button>
          <button type="submit" class="hv-btn-submit" :disabled="submitting">
            <Flag :size="14" aria-hidden="true" />
            <span>{{ submitting ? 'Sending Report…' : 'Submit Report' }}</span>
          </button>
        </footer>
      </form>
    </div>
  </Transition>
</template>

<style scoped>
.hv-report-backdrop {
  position: absolute;
  inset: 0;
  z-index: 40;
  background: rgba(3, 40, 23, 0.72);
  backdrop-filter: blur(6px);
  display: grid;
  place-items: center;
  padding: clamp(0.85rem, 2.5vw, 1.5rem);
  overflow-y: auto;
}

.hv-report-dialog {
  width: 100%;
  max-width: 500px;
  max-height: min(94%, 640px);
  overflow-y: auto;
  background: var(--hv-bg-cream);
  color: var(--hv-ink-primary);
  border-radius: var(--hv-radius-lg);
  border: 1px solid var(--hv-border-light);
  box-shadow: var(--hv-shadow-elevated);
  padding: clamp(1.15rem, 2.6vw, 1.65rem);
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
}

.hv-report-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid var(--hv-border-light);
}

.hv-report-brand {
  display: flex;
  align-items: flex-start;
  gap: 0.7rem;
}

.hv-report-badge {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  background: var(--hv-accent-vermilion);
  color: #ffffff;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.hv-report-kicker {
  display: block;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.09em;
  color: var(--hv-accent-vermilion);
}

.hv-report-title {
  margin-top: 0.1rem;
  font-family: var(--hv-font-editorial);
  font-size: clamp(1.35rem, 2.5vw, 1.65rem);
  font-weight: 400;
  color: var(--hv-brand-green);
}

.hv-report-close {
  width: 36px;
  height: 36px;
  min-height: 36px;
  border-radius: 50%;
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-white);
  color: var(--hv-ink-primary);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.hv-report-preview {
  margin: 0;
  padding: 0.65rem 0.85rem;
  border-radius: var(--hv-radius-sm);
  border-left: 3px solid var(--hv-brand-green);
  background: var(--hv-bg-white);
  font-size: 0.82rem;
  line-height: 1.45;
  color: var(--hv-ink-body);
  word-break: break-word;
}

.hv-reason-fieldset {
  border: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.hv-field-label {
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: var(--hv-brand-green);
}

.hv-reason-list {
  display: flex;
  flex-direction: column;
  gap: 0.42rem;
}

.hv-reason-option {
  display: flex;
  align-items: flex-start;
  gap: 0.62rem;
  padding: 0.6rem 0.78rem;
  border-radius: var(--hv-radius-sm);
  border: 1.5px solid var(--hv-border-light);
  background: var(--hv-bg-white);
  cursor: pointer;
  transition:
    border-color var(--hv-duration-fast) ease,
    background-color var(--hv-duration-fast) ease;
}

.hv-reason-option input[type='radio'] {
  margin-top: 2px;
}

.hv-reason-option:hover {
  border-color: rgba(0, 96, 52, 0.44);
}

.hv-reason-option--selected {
  border-color: var(--hv-brand-green);
  background: rgba(0, 96, 52, 0.07);
}

.hv-reason-copy {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  min-width: 0;
}

.hv-reason-copy strong {
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--hv-ink-primary);
}

.hv-reason-copy small {
  font-size: 0.74rem;
  line-height: 1.35;
  color: var(--hv-ink-muted);
}

.hv-details-field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.hv-details-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.hv-char-counter {
  font-family: var(--hv-font-mono);
  font-size: 0.72rem;
  color: var(--hv-ink-muted);
}

.hv-details-field textarea {
  width: 100%;
  padding: 0.6rem 0.8rem;
  border-radius: var(--hv-radius-sm);
  border: 1.5px solid var(--hv-border-light);
  background: var(--hv-bg-white);
  color: var(--hv-ink-primary);
  font-size: 0.84rem;
  line-height: 1.45;
  resize: vertical;
  min-height: 76px;
}

.hv-report-error {
  margin: 0;
  padding: 0.55rem 0.75rem;
  border-radius: var(--hv-radius-sm);
  background: #fdeceb;
  color: var(--hv-status-error);
  font-size: 0.78rem;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.hv-report-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.55rem;
  padding-top: 0.25rem;
}

.hv-btn-cancel,
.hv-btn-submit {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.42rem;
  min-height: 40px;
  padding: 0.48rem 1.15rem;
  border-radius: var(--hv-radius-pill);
  font-size: 0.84rem;
  font-weight: 600;
}

.hv-btn-cancel {
  border: 1px solid var(--hv-border-ink);
  background: transparent;
  color: var(--hv-ink-primary);
}

.hv-btn-submit {
  border: none;
  background: var(--hv-accent-vermilion);
  color: #ffffff;
}

.hv-btn-submit:hover:not(:disabled) {
  background: var(--hv-accent-vermilion-hover);
}

.hv-btn-submit:disabled,
.hv-btn-cancel:disabled {
  opacity: 0.58;
  cursor: not-allowed;
}

.hv-report-fade-enter-active,
.hv-report-fade-leave-active {
  transition: opacity 180ms ease;
}

.hv-report-fade-enter-from,
.hv-report-fade-leave-to {
  opacity: 0;
}
</style>
