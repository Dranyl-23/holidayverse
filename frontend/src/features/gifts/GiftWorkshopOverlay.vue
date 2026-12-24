<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Gift, RefreshCw, Sparkles, X } from '@lucide/vue';
import type { DrawnGift, GiftCategory } from '@/contracts';
import { drawMysteryGift, fetchGiftCategories } from '@/services/destinationsService';

const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  close: [];
}>();

const categories = ref<GiftCategory[]>([]);
const selectedCategory = ref<string | null>(null);
const drawnGift = ref<DrawnGift | null>(null);
const drawNote = ref<string | null>(null);
const drawnHistory = ref<string[]>([]);
const loading = ref(false);
const errorMessage = ref<string | null>(null);

async function loadCategories(): Promise<void> {
  try {
    categories.value = await fetchGiftCategories();
  } catch {
    // Non-blocking; Surprise Me draw still works
  }
}

async function onDrawGift(category: string | null = selectedCategory.value): Promise<void> {
  selectedCategory.value = category;
  loading.value = true;
  errorMessage.value = null;

  try {
    const res = await drawMysteryGift({
      category,
      exclude: drawnHistory.value,
    });
    drawnGift.value = res.gift;
    drawNote.value = res.note;
    if (res.gift) {
      drawnHistory.value = [
        res.gift.public_id,
        ...drawnHistory.value.filter((id) => id !== res.gift!.public_id),
      ].slice(0, 40);
    }
  } catch (err) {
    errorMessage.value =
      err instanceof Error ? err.message : 'Unable to unwrap a gift right now. Please retry.';
  } finally {
    loading.value = false;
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
    if (isOpen && categories.value.length === 0) {
      void loadCategories();
    }
  },
  { immediate: true },
);

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
  <div v-if="open" class="hv-dest-backdrop" role="dialog" aria-modal="true" aria-labelledby="gift-title">
    <article class="hv-dest-sheet">
      <header class="hv-dest-head">
        <div class="hv-dest-brand">
          <span class="hv-dest-icon"><Gift :size="18" aria-hidden="true" /></span>
          <div>
            <span class="hv-dest-kicker">MYSTERY GIFT WORKSHOP</span>
            <h2 id="gift-title" class="hv-dest-title">Unwrap a Curated Seasonal Surprise</h2>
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
          @click="selectedCategory = null"
        >
          All Curated Gifts
        </button>
        <button
          v-for="cat in categories"
          :key="cat.slug"
          type="button"
          class="hv-chip"
          :class="{ 'hv-chip--active': selectedCategory === cat.slug }"
          @click="selectedCategory = cat.slug"
        >
          {{ cat.name }} ({{ cat.count }})
        </button>
      </div>

      <p v-if="errorMessage" class="hv-err" role="alert">{{ errorMessage }}</p>

      <section v-if="drawnGift" class="hv-gift-reveal" aria-live="polite">
        <span class="hv-gift-tag">{{ drawnGift.payload_type }} · {{ drawnGift.category }}</span>
        <h3 class="hv-gift-name">{{ drawnGift.title }}</h3>
        <p class="hv-gift-desc">{{ drawnGift.description }}</p>
        <blockquote v-if="extractHighlightText(drawnGift.payload)" class="hv-gift-quote">
          “{{ extractHighlightText(drawnGift.payload) }}”
        </blockquote>
        <p v-if="drawNote === 'cycle_reset'" class="hv-gift-note">
          You have seen every surprise in this shelf — reshuffling the ribbon boxes for you.
        </p>
      </section>

      <section v-else class="hv-gift-empty">
        <Gift :size="36" aria-hidden="true" />
        <p>Choose a shelf above or unwrap a surprise directly from the workshop counter.</p>
      </section>

      <div class="hv-gift-actions">
        <button type="button" class="hv-primary-btn" :disabled="loading" @click="onDrawGift()">
          <RefreshCw v-if="drawnGift" :size="15" aria-hidden="true" />
          <Sparkles v-else :size="15" aria-hidden="true" />
          <span>{{ loading ? 'Unwrapping…' : drawnGift ? 'Unwrap Another Surprise' : 'Unwrap Mystery Gift' }}</span>
        </button>
        <button type="button" class="hv-outline-btn" @click="emit('close')">
          Return to Village (Esc)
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
  padding: clamp(0.75rem, 2.5vw, 1.5rem);
  overflow-y: auto;
}

.hv-dest-sheet {
  width: 100%;
  max-width: 680px;
  max-height: calc(100% - 0.5rem);
  overflow-y: auto;
  background: var(--hv-bg-cream);
  color: var(--hv-ink-primary);
  border-radius: var(--hv-radius-lg);
  padding: clamp(1.25rem, 3vw, 2rem);
  box-shadow: var(--hv-shadow-elevated);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-4);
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

.hv-cat-row {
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
}

.hv-chip--active {
  background: var(--hv-brand-green);
  border-color: var(--hv-brand-green);
  color: #ffffff;
}

.hv-gift-reveal {
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  border-radius: var(--hv-radius-md);
  padding: var(--hv-space-5);
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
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
  font-size: 1.85rem;
  font-weight: 400;
  color: var(--hv-brand-green);
}

.hv-gift-desc {
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-body);
}

.hv-gift-quote {
  margin: 0.35rem 0 0;
  padding: 0.9rem 1.1rem;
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

.hv-gift-empty {
  background: var(--hv-bg-white);
  border: 1px dashed var(--hv-border-light);
  border-radius: var(--hv-radius-md);
  padding: var(--hv-space-6);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 0.75rem;
  color: var(--hv-brand-green);
}

.hv-gift-actions {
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

.hv-err {
  color: var(--hv-status-error);
  font-size: var(--hv-text-xs);
}
</style>
