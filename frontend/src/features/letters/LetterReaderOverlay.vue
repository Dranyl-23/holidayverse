<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  ExternalLink,
  MailOpen,
  RefreshCw,
  Share2,
  Sparkles,
  X,
} from '@lucide/vue';
import type { LetterCategory, LetterCategorySlug, PublishedLetter } from '@/contracts';
import { useWorldStore } from '@/app/stores/worldStore';
import {
  createInitialLetterContext,
  transitionLetterMachine,
  type LetterMachineContext,
  type LetterMachineEvent,
} from '@/features/letters/letterStateMachine';
import {
  isLetterSavedLocally,
  loadRecentLetterIds,
  loadSavedLetters,
  recordRecentLetterId,
  toggleSaveLetterLocally,
  type SavedLetterEntry,
} from '@/features/letters/localSavedLetters';
import { fetchLetterCategories, fetchRandomLetter } from '@/services/lettersService';

const props = defineProps<{
  open: boolean;
  playEnvelopeAnimation?: () => Promise<void>;
  resetEnvelope?: () => void;
}>();

const emit = defineEmits<{
  close: [];
}>();

const worldStore = useWorldStore();

const machine = ref<LetterMachineContext>(createInitialLetterContext());
const categories = ref<LetterCategory[]>([]);
const categoriesLoading = ref(false);
const categoriesError = ref<string | null>(null);
const letterFetching = ref(false);

const activeTab = ref<'browse' | 'saved'>('browse');
const savedLetters = ref<SavedLetterEntry[]>([]);
const recentIds = ref<string[]>([]);

// Progressive text reveal state
const revealedParagraphCount = ref(0);
let revealTimer: ReturnType<typeof setTimeout> | null = null;
let fetchAbort: AbortController | null = null;

// Action feedback
const copyFeedback = ref(false);
const shareFeedback = ref<string | null>(null);
const isCurrentSaved = ref(false);

const paragraphs = computed<string[]>(() => {
  const body = machine.value.currentLetter?.body ?? '';
  return body
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
});

const visibleParagraphs = computed<string[]>(() => {
  if (machine.value.state === 'READING' || machine.value.state === 'ACTIONS') {
    return paragraphs.value;
  }
  return paragraphs.value.slice(0, revealedParagraphCount.value);
});

const shareUrl = computed<string>(() => {
  const id = machine.value.currentLetter?.public_id;
  if (!id || typeof window === 'undefined') return '';
  return `${window.location.origin}/letters/${id}`;
});

function dispatch(event: LetterMachineEvent): void {
  machine.value = transitionLetterMachine(machine.value, event);
}

function clearRevealTimer(): void {
  if (revealTimer !== null) {
    clearTimeout(revealTimer);
    revealTimer = null;
  }
}

function abortInFlightFetch(): void {
  fetchAbort?.abort();
  fetchAbort = null;
}

async function loadCategories(): Promise<void> {
  categoriesLoading.value = true;
  categoriesError.value = null;
  try {
    categories.value = await fetchLetterCategories();
  } catch (err) {
    categoriesError.value =
      err instanceof Error ? err.message : 'Unable to load letter categories right now.';
  } finally {
    categoriesLoading.value = false;
  }
}

async function openRandomLetter(category: LetterCategorySlug | null): Promise<void> {
  abortInFlightFetch();
  clearRevealTimer();
  copyFeedback.value = false;
  shareFeedback.value = null;

  dispatch({ type: 'CHOOSE_CATEGORY', category });
  letterFetching.value = true;

  const controller = new AbortController();
  fetchAbort = controller;

  try {
    const result = await fetchRandomLetter({
      category,
      exclude: recentIds.value,
      signal: controller.signal,
    });

    if (controller.signal.aborted || !props.open) return;

    if (!result.letter) {
      dispatch({ type: 'CATALOG_EMPTY' });
      return;
    }

    recentIds.value = recordRecentLetterId(result.letter.public_id);
    isCurrentSaved.value = isLetterSavedLocally(result.letter.public_id);

    dispatch({
      type: 'LETTER_LOADED',
      letter: result.letter,
      notice: result.notice,
    });

    // Play 3D wax-seal & envelope unseal animation (respects reducedMotion)
    if (props.playEnvelopeAnimation) {
      await props.playEnvelopeAnimation();
    }

    if (controller.signal.aborted || machine.value.state !== 'OPENING') return;

    dispatch({ type: 'ENVELOPE_OPENED' });
    beginRevealSequence();
  } catch (err) {
    if (controller.signal.aborted) return;
    const message =
      err instanceof Error ? err.message : 'Could not fetch a letter right now. Please try again.';
    dispatch({ type: 'FAIL', message });
  } finally {
    letterFetching.value = false;
  }
}

function beginRevealSequence(): void {
  clearRevealTimer();
  const total = paragraphs.value.length;

  if (worldStore.reducedMotion || total <= 1) {
    revealedParagraphCount.value = total;
    dispatch({ type: 'REVEAL_COMPLETE' });
    dispatch({ type: 'ENABLE_ACTIONS' });
    return;
  }

  revealedParagraphCount.value = 1;

  const stepReveal = () => {
    if (machine.value.state !== 'REVEALING') return;
    if (revealedParagraphCount.value < total) {
      revealedParagraphCount.value += 1;
      revealTimer = setTimeout(stepReveal, 680);
    } else {
      dispatch({ type: 'REVEAL_COMPLETE' });
      dispatch({ type: 'ENABLE_ACTIONS' });
    }
  };

  revealTimer = setTimeout(stepReveal, 680);
}

function showFullLetterImmediately(): void {
  clearRevealTimer();
  revealedParagraphCount.value = paragraphs.value.length;
  if (machine.value.state === 'REVEALING') {
    dispatch({ type: 'SHOW_FULL_NOW' });
  }
  if (machine.value.state === 'READING') {
    dispatch({ type: 'ENABLE_ACTIONS' });
  }
}

function openSavedLetter(entry: SavedLetterEntry): void {
  clearRevealTimer();
  copyFeedback.value = false;
  shareFeedback.value = null;

  const asPublished: PublishedLetter = {
    public_id: entry.public_id,
    category: {
      slug: entry.category_slug as LetterCategorySlug,
      name: entry.category_name,
    },
    title: entry.title,
    body: entry.body,
    attribution: entry.attribution,
    tags: [],
    published_at: entry.saved_at,
  };

  isCurrentSaved.value = true;
  dispatch({ type: 'LETTER_LOADED', letter: asPublished, notice: null });
  dispatch({ type: 'ENVELOPE_OPENED' });
  revealedParagraphCount.value = paragraphs.value.length;
  dispatch({ type: 'SHOW_FULL_NOW' });
  dispatch({ type: 'ENABLE_ACTIONS' });
}

function onToggleSave(): void {
  const letter = machine.value.currentLetter;
  if (!letter) return;
  const result = toggleSaveLetterLocally(letter);
  isCurrentSaved.value = result.saved;
  savedLetters.value = result.items;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.focus();
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

async function onCopyLetter(): Promise<void> {
  const letter = machine.value.currentLetter;
  if (!letter) return;
  const formatted = [
    letter.title,
    `(${letter.category.name})`,
    '',
    letter.body,
    letter.attribution ? `\n— ${letter.attribution}` : '',
    '',
    `Read on HolidayVerse 2026: ${shareUrl.value}`,
  ].join('\n');

  const ok = await copyText(formatted);
  if (ok) {
    copyFeedback.value = true;
    setTimeout(() => {
      copyFeedback.value = false;
    }, 2400);
  }
}

async function onShareLetter(): Promise<void> {
  const url = shareUrl.value;
  if (!url) return;
  const copied = await copyText(url);
  shareFeedback.value = copied
    ? 'Public letter link copied — shares only this letter, never your history.'
    : url;
}

function onReadAnother(): void {
  clearRevealTimer();
  copyFeedback.value = false;
  shareFeedback.value = null;
  props.resetEnvelope?.();
  dispatch({ type: 'READ_ANOTHER' });
}

function requestSafeClose(): void {
  abortInFlightFetch();
  clearRevealTimer();
  dispatch({ type: 'REQUEST_CLOSE' });
  props.resetEnvelope?.();
  dispatch({ type: 'CLOSE_COMPLETE' });
  emit('close');
}

function onKeydown(ev: KeyboardEvent): void {
  if (ev.key === 'Escape' && props.open) {
    ev.stopPropagation();
    requestSafeClose();
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      savedLetters.value = loadSavedLetters();
      recentIds.value = loadRecentLetterIds();
      activeTab.value = 'browse';
      copyFeedback.value = false;
      shareFeedback.value = null;
      dispatch({ type: 'FORCE_RESET' });
      dispatch({ type: 'OPEN_EXPERIENCE' });
      if (categories.value.length === 0) {
        void loadCategories();
      }
    } else {
      abortInFlightFetch();
      clearRevealTimer();
      dispatch({ type: 'FORCE_RESET' });
    }
  },
  { immediate: true },
);

onMounted(() => {
  window.addEventListener('keydown', onKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
  abortInFlightFetch();
  clearRevealTimer();
});
</script>

<template>
  <Transition name="hv-letter-fade">
    <div
      v-if="open && machine.state !== 'IDLE'"
      class="hv-letter-backdrop"
      :class="{ 'hv-letter-backdrop--opening': machine.state === 'OPENING' }"
      role="dialog"
      aria-modal="true"
      aria-labelledby="letters-dialog-title"
    >
      <!-- Compact Opening Banner so visitor sees the 3D wax-seal envelope unsealing -->
      <div v-if="machine.state === 'OPENING'" class="hv-opening-pill" role="status" aria-live="polite">
        <span class="hv-wax-dot" aria-hidden="true" />
        <span>Unsealing your envelope…</span>
        <button type="button" class="hv-opening-cancel" @click="requestSafeClose">Cancel</button>
      </div>

      <!-- Main Warm Cream Editorial Sheet -->
      <article v-else class="hv-letter-sheet">
        <header class="hv-sheet-header">
          <div class="hv-sheet-brand">
            <span class="hv-wax-badge" aria-hidden="true">
              <MailOpen :size="18" />
            </span>
            <div>
              <span class="hv-sheet-kicker">THE LETTER HOUSE · LETTERS YOU NEEDED</span>
              <h2 id="letters-dialog-title" class="hv-sheet-title">
                {{
                  machine.currentLetter
                    ? machine.currentLetter.title
                    : 'Choose a Letter for Tonight'
                }}
              </h2>
            </div>
          </div>

          <button
            type="button"
            class="hv-close-btn"
            aria-label="Close Letters You Needed"
            @click="requestSafeClose"
          >
            <X :size="18" aria-hidden="true" />
          </button>
        </header>

        <!-- STATE: SELECTED (Category Picker & Device-Local Saved Letters) -->
        <div v-if="machine.state === 'SELECTED'" class="hv-picker-body">
          <div class="hv-tabs" role="tablist" aria-label="Letters views">
            <button
              type="button"
              role="tab"
              class="hv-tab-btn"
              :class="{ 'hv-tab-btn--active': activeTab === 'browse' }"
              :aria-selected="activeTab === 'browse'"
              @click="activeTab = 'browse'"
            >
              Curated Categories
            </button>
            <button
              type="button"
              role="tab"
              class="hv-tab-btn"
              :class="{ 'hv-tab-btn--active': activeTab === 'saved' }"
              :aria-selected="activeTab === 'saved'"
              @click="activeTab = 'saved'"
            >
              Saved on This Device ({{ savedLetters.length }})
            </button>
          </div>

          <div v-if="machine.errorMessage" class="hv-alert hv-alert--error" role="alert">
            <span>{{ machine.errorMessage }}</span>
            <button
              type="button"
              class="hv-retry-btn"
              @click="openRandomLetter(machine.selectedCategory)"
            >
              <RefreshCw :size="14" aria-hidden="true" />
              <span>Try Again</span>
            </button>
          </div>

          <div
            v-if="machine.selectionNotice === 'empty_catalog'"
            class="hv-alert"
            role="status"
          >
            No published letters are available right now. Please check back soon.
          </div>

          <!-- Browse Tab -->
          <div v-if="activeTab === 'browse'" class="hv-browse-panel">
            <div class="hv-surprise-row">
              <p class="hv-picker-lead">
                Every message here is carefully written and reviewed for a quiet holiday pause.
                Pick what meets you where you are, or let the desk choose for you.
              </p>
              <button
                type="button"
                class="hv-primary-pill"
                :disabled="letterFetching"
                @click="openRandomLetter(null)"
              >
                <Sparkles :size="16" aria-hidden="true" />
                <span>{{ letterFetching ? 'Selecting Letter…' : 'Open a Surprise Letter' }}</span>
              </button>
            </div>

            <div v-if="categoriesLoading" class="hv-loading-note" role="status">
              Loading curated letter categories…
            </div>

            <div v-else-if="categoriesError" class="hv-alert hv-alert--error" role="alert">
              <span>{{ categoriesError }}</span>
              <button type="button" class="hv-retry-btn" @click="loadCategories">Retry</button>
            </div>

            <ul v-else class="hv-cat-grid" aria-label="Curated letter categories">
              <li v-for="cat in categories" :key="cat.slug">
                <button
                  type="button"
                  class="hv-cat-card"
                  :disabled="letterFetching"
                  @click="openRandomLetter(cat.slug)"
                >
                  <div class="hv-cat-top">
                    <strong>{{ cat.name }}</strong>
                    <span class="hv-cat-count">{{ cat.published_count }}</span>
                  </div>
                  <p>{{ cat.description }}</p>
                </button>
              </li>
            </ul>
          </div>

          <!-- Saved Locally Tab -->
          <div v-else class="hv-saved-panel">
            <p class="hv-device-note">
              Saved letters are stored locally in this browser only and are never synchronized
              across devices or shared with anyone.
            </p>

            <div v-if="savedLetters.length === 0" class="hv-empty-saved">
              You have not saved any letters on this device yet. Open a letter and tap
              <strong>Save locally</strong> to keep it here.
            </div>

            <ul v-else class="hv-saved-list">
              <li v-for="entry in savedLetters" :key="entry.public_id">
                <button type="button" class="hv-saved-row" @click="openSavedLetter(entry)">
                  <div>
                    <span class="hv-saved-cat">{{ entry.category_name }}</span>
                    <strong>{{ entry.title }}</strong>
                  </div>
                  <span class="hv-saved-open">Read</span>
                </button>
              </li>
            </ul>
          </div>
        </div>

        <!-- STATE: REVEALING | READING | ACTIONS -->
        <div v-else-if="machine.currentLetter" class="hv-reading-body">
          <div class="hv-letter-meta-row">
            <span class="hv-category-pill">{{ machine.currentLetter.category.name }}</span>
            <span v-if="machine.selectionNotice === 'cycle_reset'" class="hv-meta-note">
              You have read every letter in this category — revisiting with fresh eyes.
            </span>
            <span v-else-if="machine.selectionNotice === 'any_category'" class="hv-meta-note">
              Selected from the wider curated collection while that category is being refreshed.
            </span>
          </div>

          <div class="hv-letter-prose" aria-live="polite">
            <p
              v-for="(para, idx) in visibleParagraphs"
              :key="idx"
              class="hv-prose-paragraph"
            >
              {{ para }}
            </p>
          </div>

          <div v-if="machine.state === 'REVEALING'" class="hv-reveal-controls">
            <button type="button" class="hv-outline-pill" @click="showFullLetterImmediately">
              Read full letter now
            </button>
          </div>

          <footer v-else class="hv-reading-footer">
            <p v-if="machine.currentLetter.attribution" class="hv-attribution">
              — {{ machine.currentLetter.attribution }}
            </p>

            <div v-if="shareFeedback" class="hv-share-banner" role="status" aria-live="polite">
              <span>{{ shareFeedback }}</span>
              <RouterLink
                :to="`/letters/${machine.currentLetter.public_id}`"
                class="hv-share-link"
                target="_blank"
              >
                <span>Open Public Card</span>
                <ExternalLink :size="14" aria-hidden="true" />
              </RouterLink>
            </div>

            <div class="hv-action-bar">
              <button
                type="button"
                class="hv-action-pill"
                :class="{ 'hv-action-pill--saved': isCurrentSaved }"
                :aria-pressed="isCurrentSaved"
                @click="onToggleSave"
              >
                <BookmarkCheck v-if="isCurrentSaved" :size="16" aria-hidden="true" />
                <Bookmark v-else :size="16" aria-hidden="true" />
                <span>{{ isCurrentSaved ? 'Saved on Device' : 'Save Locally' }}</span>
              </button>

              <button type="button" class="hv-action-pill" @click="onCopyLetter">
                <Check v-if="copyFeedback" :size="16" aria-hidden="true" />
                <Copy v-else :size="16" aria-hidden="true" />
                <span>{{ copyFeedback ? 'Copied' : 'Copy' }}</span>
              </button>

              <button type="button" class="hv-action-pill" @click="onShareLetter">
                <Share2 :size="16" aria-hidden="true" />
                <span>Share Link</span>
              </button>

              <button type="button" class="hv-primary-pill" @click="onReadAnother">
                <RefreshCw :size="15" aria-hidden="true" />
                <span>Read Another</span>
              </button>

              <button type="button" class="hv-outline-pill" @click="requestSafeClose">
                Close
              </button>
            </div>

            <p class="hv-privacy-footnote">
              Favorites are saved on this device only. Shared links reveal only this public
              letter and never expose visitor history.
            </p>
          </footer>
        </div>
      </article>
    </div>
  </Transition>
</template>

<style scoped>
.hv-letter-backdrop {
  position: absolute;
  inset: 0;
  z-index: 15;
  background: rgba(3, 40, 23, 0.72);
  backdrop-filter: blur(8px);
  display: grid;
  place-items: center;
  padding: clamp(0.75rem, 2.5vw, 1.75rem);
  overflow-y: auto;
}

.hv-letter-backdrop--opening {
  background: rgba(3, 40, 23, 0.22);
  backdrop-filter: none;
  align-items: end;
  padding-bottom: 2.5rem;
}

.hv-opening-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.65rem 1.25rem;
  border-radius: var(--hv-radius-pill);
  background: rgba(3, 40, 23, 0.92);
  border: 1px solid rgba(255, 255, 255, 0.24);
  color: var(--hv-ink-on-dark);
  font-size: var(--hv-text-sm);
  font-weight: 600;
}

.hv-wax-dot {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: var(--hv-accent-vermilion);
}

.hv-opening-cancel {
  min-height: 30px;
  padding: 0.15rem 0.75rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid rgba(255, 255, 255, 0.28);
  background: transparent;
  color: var(--hv-ink-on-dark);
  font-size: var(--hv-text-xs);
}

/* Warm Cream Editorial Sheet */
.hv-letter-sheet {
  width: 100%;
  max-width: 720px;
  max-height: calc(100% - 0.5rem);
  overflow-y: auto;
  background: var(--hv-bg-cream);
  color: var(--hv-ink-primary);
  border-radius: var(--hv-radius-lg);
  border: 1px solid var(--hv-border-light);
  box-shadow: var(--hv-shadow-elevated);
  padding: clamp(1.25rem, 3vw, 2.25rem);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-4);
}

.hv-sheet-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--hv-space-3);
  padding-bottom: var(--hv-space-3);
  border-bottom: 1px solid var(--hv-border-light);
}

.hv-sheet-brand {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
}

.hv-wax-badge {
  flex-shrink: 0;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: var(--hv-accent-vermilion);
  color: var(--hv-ink-on-brand);
  display: grid;
  place-items: center;
  box-shadow: 0 8px 18px rgba(255, 67, 16, 0.26);
}

.hv-sheet-kicker {
  display: block;
  font-size: var(--hv-text-xs);
  font-weight: 700;
  letter-spacing: 0.09em;
  color: var(--hv-accent-vermilion);
}

.hv-sheet-title {
  margin-top: 0.2rem;
  font-family: var(--hv-font-editorial);
  font-size: clamp(1.6rem, 3vw, 2.2rem);
  font-weight: 400;
  line-height: 1.15;
  color: var(--hv-brand-green);
  letter-spacing: -0.01em;
}

.hv-close-btn {
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  min-height: 40px;
  border-radius: 50%;
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-white);
  color: var(--hv-ink-primary);
  display: grid;
  place-items: center;
}

/* Picker */
.hv-picker-body {
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-4);
}

.hv-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--hv-space-2);
}

.hv-tab-btn {
  min-height: 40px;
  padding: 0.4rem 1rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-white);
  color: var(--hv-ink-body);
  font-size: var(--hv-text-sm);
  font-weight: 600;
}

.hv-tab-btn--active {
  background: var(--hv-brand-green);
  border-color: var(--hv-brand-green);
  color: var(--hv-ink-on-brand);
}

.hv-surprise-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--hv-space-3);
  padding: var(--hv-space-4);
  border-radius: var(--hv-radius-md);
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
}

.hv-picker-lead {
  flex: 1 1 260px;
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-body);
}

.hv-cat-grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: var(--hv-space-3);
}

.hv-cat-card {
  width: 100%;
  height: 100%;
  text-align: left;
  padding: var(--hv-space-4);
  border-radius: var(--hv-radius-md);
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-white);
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  transition:
    border-color var(--hv-duration-fast) var(--hv-ease-out),
    transform var(--hv-duration-fast) var(--hv-ease-out);
}

.hv-cat-card:hover {
  border-color: var(--hv-brand-green);
  transform: translateY(-1px);
}

.hv-cat-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.hv-cat-top strong {
  font-family: var(--hv-font-display);
  font-size: 1rem;
  color: var(--hv-brand-green);
}

.hv-cat-count {
  font-size: var(--hv-text-xs);
  font-weight: 700;
  padding: 0.1rem 0.5rem;
  border-radius: var(--hv-radius-pill);
  background: var(--hv-surface-cream-pill);
  color: var(--hv-brand-green);
}

.hv-cat-card p {
  font-size: 0.82rem;
  line-height: 1.45;
  color: var(--hv-ink-body);
}

/* Saved List */
.hv-device-note,
.hv-empty-saved,
.hv-loading-note {
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-muted);
}

.hv-saved-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-2);
}

.hv-saved-row {
  width: 100%;
  padding: 0.85rem 1rem;
  border-radius: var(--hv-radius-md);
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-white);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--hv-space-3);
  text-align: left;
}

.hv-saved-cat {
  display: block;
  font-size: var(--hv-text-xs);
  color: var(--hv-accent-vermilion);
  font-weight: 700;
}

.hv-saved-row strong {
  color: var(--hv-brand-green);
}

.hv-saved-open {
  font-size: var(--hv-text-xs);
  font-weight: 700;
  color: var(--hv-brand-green);
}

/* Reading Experience */
.hv-reading-body {
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-4);
}

.hv-letter-meta-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--hv-space-2);
}

.hv-category-pill {
  font-size: var(--hv-text-xs);
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  padding: 0.25rem 0.75rem;
  border-radius: var(--hv-radius-pill);
  background: var(--hv-surface-cream-pill);
  color: var(--hv-brand-green);
}

.hv-meta-note {
  font-size: var(--hv-text-xs);
  color: var(--hv-ink-muted);
}

.hv-letter-prose {
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  border-radius: var(--hv-radius-md);
  padding: clamp(1.25rem, 3vw, 1.85rem);
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.hv-prose-paragraph {
  font-family: var(--hv-font-sans);
  font-size: clamp(1rem, 1.4vw, 1.12rem);
  line-height: 1.75;
  color: var(--hv-ink-primary);
  animation: hv-para-in var(--hv-duration-normal) var(--hv-ease-out);
}

@keyframes hv-para-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.hv-reveal-controls {
  display: flex;
  justify-content: flex-end;
}

.hv-reading-footer {
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-3);
}

.hv-attribution {
  font-family: var(--hv-font-editorial);
  font-style: italic;
  font-size: 1.25rem;
  color: var(--hv-brand-green);
  text-align: right;
}

.hv-share-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--hv-space-2);
  padding: 0.65rem 0.95rem;
  border-radius: var(--hv-radius-sm);
  background: rgba(0, 96, 52, 0.08);
  color: var(--hv-brand-green);
  font-size: var(--hv-text-xs);
  font-weight: 600;
}

.hv-share-link {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  color: var(--hv-accent-vermilion);
  font-weight: 700;
}

.hv-action-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
}

.hv-primary-pill,
.hv-outline-pill,
.hv-action-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  min-height: 44px;
  padding: 0.55rem 1.15rem;
  border-radius: var(--hv-radius-pill);
  font-size: var(--hv-text-sm);
  font-weight: 600;
  border: 1px solid transparent;
}

.hv-primary-pill {
  background: var(--hv-brand-green);
  color: var(--hv-ink-on-brand);
}

.hv-outline-pill {
  background: transparent;
  border-color: var(--hv-border-ink);
  color: var(--hv-ink-primary);
}

.hv-action-pill {
  background: var(--hv-bg-white);
  border-color: var(--hv-border-light);
  color: var(--hv-ink-primary);
}

.hv-action-pill--saved {
  border-color: var(--hv-accent-vermilion);
  color: var(--hv-accent-vermilion);
}

.hv-privacy-footnote {
  font-size: var(--hv-text-xs);
  color: var(--hv-ink-muted);
}

.hv-alert {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  padding: 0.75rem 1rem;
  border-radius: var(--hv-radius-sm);
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  font-size: var(--hv-text-sm);
}

.hv-alert--error {
  border-color: var(--hv-status-error);
  color: var(--hv-status-error);
}

.hv-retry-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 36px;
  padding: 0.25rem 0.85rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid currentColor;
  background: transparent;
  font-size: var(--hv-text-xs);
  font-weight: 600;
}

.hv-letter-fade-enter-active,
.hv-letter-fade-leave-active {
  transition: opacity var(--hv-duration-fast) var(--hv-ease-out);
}

.hv-letter-fade-enter-from,
.hv-letter-fade-leave-to {
  opacity: 0;
}
</style>
