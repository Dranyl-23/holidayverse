<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import gsap from 'gsap';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Lock,
  MailOpen,
  PenLine,
  RefreshCw,
  Send,
  Share2,
  Sparkles,
  X,
} from '@lucide/vue';
import type { LetterCategory, LetterCategorySlug, PublishedLetter } from '@/contracts';
import { useWorldStore } from '@/app/stores/worldStore';
import { downloadLetterKeepsakeImage } from '@/features/letters/letterCardExport';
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
import {
  fetchLetterCategories,
  fetchRandomLetter,
  submitCustomLetter,
} from '@/services/lettersService';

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

const activeTab = ref<'browse' | 'write' | 'saved'>('browse');
const savedLetters = ref<SavedLetterEntry[]>([]);
const recentIds = ref<string[]>([]);

// Custom visitor letter composer state
const composeCategory = ref<LetterCategorySlug>('christmas-greetings');
const composeTitle = ref('');
const composeRecipient = ref('');
const composeBody = ref('');
const composeAttribution = ref('');
const composePrivate = ref(false);
const composeSubmitting = ref(false);
const composeError = ref<string | null>(null);
const composeNotice = ref<string | null>(null);
const activeShareToken = ref<string | null>(null);

// Progressive text reveal & GSAP animation state
const revealedParagraphCount = ref(0);
let revealTimer: ReturnType<typeof setTimeout> | null = null;
let fetchAbort: AbortController | null = null;
let overlayEnvelopeTl: gsap.core.Timeline | null = null;

const envCardRef = ref<HTMLElement | null>(null);
const envFlapRef = ref<HTMLElement | null>(null);
const envSealRef = ref<HTMLElement | null>(null);
const envPaperRef = ref<HTMLElement | null>(null);
const readingBodyRef = ref<HTMLElement | null>(null);

// Action feedback
const copyFeedback = ref(false);
const downloadFeedback = ref(false);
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
  const base = `${window.location.origin}/letters/${id}`;
  if (activeShareToken.value) {
    return `${base}?t=${encodeURIComponent(activeShareToken.value)}`;
  }
  return base;
});

const shareRouteLocation = computed(() => {
  const id = machine.value.currentLetter?.public_id;
  if (!id) return '/';
  if (activeShareToken.value) {
    return { path: `/letters/${id}`, query: { t: activeShareToken.value } };
  }
  return `/letters/${id}`;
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

function killOverlayEnvelopeTl(): void {
  overlayEnvelopeTl?.kill();
  overlayEnvelopeTl = null;
}

function playOverlayEnvelopeUnseal(): Promise<void> {
  killOverlayEnvelopeTl();
  if (worldStore.reducedMotion) {
    return Promise.resolve();
  }

  return new Promise<void>((resolve) => {
    const card = envCardRef.value;
    const flap = envFlapRef.value;
    const seal = envSealRef.value;
    const paper = envPaperRef.value;

    if (!card || !flap || !seal || !paper) {
      resolve();
      return;
    }

    gsap.set(card, { scale: 0.92, y: 16, opacity: 0 });
    gsap.set(flap, { rotateX: 0 });
    gsap.set(seal, { scale: 1, y: 0, opacity: 1 });
    gsap.set(paper, { y: 14, opacity: 0.92 });

    const tl = gsap.timeline({
      onComplete: () => {
        overlayEnvelopeTl = null;
        resolve();
      },
      onInterrupt: () => {
        overlayEnvelopeTl = null;
        resolve();
      },
    });

    tl.to(card, {
      scale: 1,
      y: 0,
      opacity: 1,
      duration: 0.28,
      ease: 'power3.out',
    })
      .to(seal, {
        scale: 1.18,
        y: -10,
        duration: 0.22,
        ease: 'back.out(1.8)',
      })
      .to(
        seal,
        {
          scale: 0.1,
          opacity: 0,
          duration: 0.18,
          ease: 'power2.in',
        },
        '-=0.06',
      )
      .to(
        flap,
        {
          rotateX: -172,
          duration: 0.44,
          ease: 'power3.inOut',
        },
        '-=0.08',
      )
      .to(
        paper,
        {
          y: -52,
          opacity: 1,
          duration: 0.42,
          ease: 'power3.out',
        },
        '-=0.18',
      )
      .to(
        card,
        {
          y: -10,
          scale: 1.03,
          opacity: 0,
          duration: 0.24,
          ease: 'power2.in',
        },
        '+=0.08',
      );

    overlayEnvelopeTl = tl;
  });
}

function animateLetterSheetEntrance(): void {
  const el = readingBodyRef.value;
  if (!el || worldStore.reducedMotion) return;

  gsap.fromTo(
    el,
    { opacity: 0, y: 18, scale: 0.985 },
    { opacity: 1, y: 0, scale: 1, duration: 0.46, ease: 'power3.out', clearProps: 'transform' },
  );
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
  activeShareToken.value = null;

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

    await nextTick();

    // Play smooth 3D desk envelope unsealing (in 3D Letter House) or tactile linen envelope unseal (in 2D mode)
    if (props.playEnvelopeAnimation) {
      await props.playEnvelopeAnimation();
    } else {
      await playOverlayEnvelopeUnseal();
    }

    if (controller.signal.aborted || machine.value.state !== 'OPENING') return;

    dispatch({ type: 'ENVELOPE_OPENED' });
    await nextTick();
    animateLetterSheetEntrance();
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
  activeShareToken.value = null;

  const asPublished: PublishedLetter = {
    public_id: entry.public_id,
    category: {
      slug: entry.category_slug as LetterCategorySlug,
      name: entry.category_name,
    },
    title: entry.title,
    recipient_name: entry.recipient_name ?? null,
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
  void nextTick(() => animateLetterSheetEntrance());
}

async function onSubmitCustomLetter(): Promise<void> {
  composeError.value = null;
  composeNotice.value = null;

  const title = composeTitle.value.trim();
  const body = composeBody.value.trim();
  if (title.length < 4) {
    composeError.value = 'Please give your letter a title of at least 4 characters.';
    return;
  }
  if (body.length < 20) {
    composeError.value = 'Please write at least 20 characters for your letter message.';
    return;
  }

  composeSubmitting.value = true;
  try {
    const res = await submitCustomLetter({
      category_slug: composeCategory.value,
      title,
      recipient_name: composeRecipient.value.trim() || undefined,
      body,
      attribution: composeAttribution.value.trim() || undefined,
      is_private: composePrivate.value,
    });

    composeTitle.value = '';
    composeRecipient.value = '';
    composeBody.value = '';
    composeAttribution.value = '';
    const wasPrivate = composePrivate.value;
    composePrivate.value = false;

    // Refresh category counts so public letters are reflected immediately
    void loadCategories();

    if (res.letter) {
      activeShareToken.value = res.share_token ?? null;
      isCurrentSaved.value = isLetterSavedLocally(res.letter.public_id);
      shareFeedback.value = wasPrivate
        ? 'Private letter sealed! Copy the private link below to send it to your friend.'
        : res.message;
      dispatch({ type: 'LETTER_LOADED', letter: res.letter, notice: null });
      dispatch({ type: 'ENVELOPE_OPENED' });
      revealedParagraphCount.value = paragraphs.value.length;
      dispatch({ type: 'SHOW_FULL_NOW' });
      dispatch({ type: 'ENABLE_ACTIONS' });
      await nextTick();
      animateLetterSheetEntrance();
    } else {
      activeShareToken.value = null;
      composeNotice.value = res.message;
    }
  } catch (err) {
    composeError.value =
      err instanceof Error ? err.message : 'Unable to seal your letter right now. Please try again.';
  } finally {
    composeSubmitting.value = false;
  }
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
    ...(letter.recipient_name ? [`Dear ${letter.recipient_name},`, ''] : []),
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

async function onDownloadCard(): Promise<void> {
  const letter = machine.value.currentLetter;
  if (!letter) return;
  const ok = await downloadLetterKeepsakeImage(letter);
  if (ok) {
    downloadFeedback.value = true;
    setTimeout(() => {
      downloadFeedback.value = false;
    }, 2400);
  }
}

async function onShareLetter(): Promise<void> {
  const url = shareUrl.value;
  if (!url) return;
  const copied = await copyText(url);
  shareFeedback.value = copied
    ? activeShareToken.value
      ? 'Private link copied! Anyone with this link can break the wax seal and read it.'
      : 'Link copied — shares only this letter.'
    : url;
}

function onReadAnother(): void {
  clearRevealTimer();
  copyFeedback.value = false;
  shareFeedback.value = null;
  activeShareToken.value = null;
  props.resetEnvelope?.();
  dispatch({ type: 'READ_ANOTHER' });
}

function requestSafeClose(): void {
  abortInFlightFetch();
  killOverlayEnvelopeTl();
  clearRevealTimer();
  activeShareToken.value = null;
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
      killOverlayEnvelopeTl();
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
  killOverlayEnvelopeTl();
  clearRevealTimer();
});
</script>

<template>
  <Transition name="hv-letter-fade">
    <div
      v-if="open && machine.state !== 'IDLE'"
      class="hv-letter-backdrop"
      :class="{
        'hv-letter-backdrop--opening': machine.state === 'OPENING' && Boolean(playEnvelopeAnimation),
      }"
      role="dialog"
      aria-modal="true"
      aria-labelledby="letters-dialog-title"
    >
      <!-- 3D Mode: Compact floating banner so visitor watches the live 3D desk envelope unsealing -->
      <div
        v-if="machine.state === 'OPENING' && playEnvelopeAnimation"
        class="hv-opening-pill"
        role="status"
        aria-live="polite"
      >
        <span class="hv-wax-dot" aria-hidden="true" />
        <span>Unsealing your envelope…</span>
        <button type="button" class="hv-opening-cancel" @click="requestSafeClose">Cancel</button>
      </div>

      <!-- 2D Mode: Tactile 3D-perspective wax-sealed linen envelope unseal animation -->
      <div
        v-else-if="machine.state === 'OPENING'"
        class="hv-env-stage"
        role="status"
        aria-live="polite"
      >
        <div ref="envCardRef" class="hv-env-card">
          <div class="hv-env-scene">
            <div class="hv-env-back" />
            <div ref="envPaperRef" class="hv-env-paper">
              <span class="hv-env-paper-line hv-env-paper-line--short" />
              <span class="hv-env-paper-line" />
              <span class="hv-env-paper-line hv-env-paper-line--mid" />
            </div>
            <div class="hv-env-pocket" />
            <div ref="envFlapRef" class="hv-env-flap" />
            <div ref="envSealRef" class="hv-env-seal" aria-hidden="true">
              <MailOpen :size="15" />
            </div>
          </div>
          <p class="hv-env-label">Unsealing your letter…</p>
        </div>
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
              Choose a Theme
            </button>
            <button
              type="button"
              role="tab"
              class="hv-tab-btn"
              :class="{ 'hv-tab-btn--active': activeTab === 'write' }"
              :aria-selected="activeTab === 'write'"
              @click="activeTab = 'write'"
            >
              <PenLine :size="14" aria-hidden="true" />
              <span>Write a Letter</span>
            </button>
            <button
              type="button"
              role="tab"
              class="hv-tab-btn"
              :class="{ 'hv-tab-btn--active': activeTab === 'saved' }"
              :aria-selected="activeTab === 'saved'"
              @click="activeTab = 'saved'"
            >
              Saved Letters ({{ savedLetters.length }})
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
              Opening the letter themes…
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

          <!-- Write a Custom Letter Tab -->
          <form
            v-else-if="activeTab === 'write'"
            class="hv-compose-panel"
            @submit.prevent="onSubmitCustomLetter"
          >
            <p class="hv-picker-lead">
              Write a warm holiday letter for the public village desk, or seal a personal
              private link to send directly to someone special.
            </p>

            <div class="hv-compose-field">
              <span class="hv-compose-label">Who Is This Letter For?</span>
              <div class="hv-delivery-grid" role="radiogroup" aria-label="Letter visibility">
                <label class="hv-delivery-card" :class="{ 'hv-delivery-card--active': !composePrivate }">
                  <input
                    :checked="!composePrivate"
                    type="radio"
                    name="letter-visibility"
                    @change="composePrivate = false"
                  >
                  <div class="hv-delivery-copy">
                    <strong><Globe :size="14" aria-hidden="true" /> Public Village Desk</strong>
                    <small>Random visitors at The Letter House can discover and read your words.</small>
                  </div>
                </label>
                <label class="hv-delivery-card" :class="{ 'hv-delivery-card--active': composePrivate }">
                  <input
                    :checked="composePrivate"
                    type="radio"
                    name="letter-visibility"
                    @change="composePrivate = true"
                  >
                  <div class="hv-delivery-copy">
                    <strong><Lock :size="14" aria-hidden="true" /> Private Link Only (Send to a Friend)</strong>
                    <small>Hidden from the public desk. Your friend gets a wax-seal unsealing card.</small>
                  </div>
                </label>
              </div>
            </div>

            <div class="hv-compose-field">
              <span class="hv-compose-label">Choose a Letter Theme</span>
              <div class="hv-compose-themes" role="group" aria-label="Choose a theme for your letter">
                <button
                  v-for="cat in categories"
                  :key="cat.slug"
                  type="button"
                  class="hv-theme-chip"
                  :class="{ 'hv-theme-chip--active': composeCategory === cat.slug }"
                  @click="composeCategory = cat.slug"
                >
                  {{ cat.name }}
                </button>
              </div>
            </div>

            <div class="hv-compose-row">
              <label class="hv-compose-field">
                <span class="hv-compose-label">Letter Title</span>
                <input
                  v-model="composeTitle"
                  type="text"
                  maxlength="120"
                  placeholder="e.g., For Anyone Still Finding Their Way"
                >
              </label>

              <label class="hv-compose-field">
                <span class="hv-compose-label">For (Recipient's Name — Optional)</span>
                <input
                  v-model="composeRecipient"
                  type="text"
                  maxlength="60"
                  placeholder="e.g., Maya, Mom, or Best Friend"
                >
              </label>
            </div>

            <label class="hv-compose-field">
              <div class="hv-compose-label-row">
                <span class="hv-compose-label">Your Letter</span>
                <span class="hv-char-count">{{ composeBody.trim().length }} / 1600</span>
              </div>
              <textarea
                v-model="composeBody"
                rows="5"
                maxlength="1600"
                placeholder="Write something warm, encouraging, or kind for the next visitor who opens this envelope…"
              />
            </label>

            <label class="hv-compose-field">
              <span class="hv-compose-label">Sign-Off / Pen Name (Optional)</span>
              <input
                v-model="composeAttribution"
                type="text"
                maxlength="60"
                placeholder="e.g., A Friend from Manila (leave blank for A Fellow Village Traveler)"
              >
            </label>

            <p v-if="composeError" class="hv-alert hv-alert--error" role="alert">
              {{ composeError }}
            </p>
            <p v-if="composeNotice" class="hv-share-banner" role="status">
              {{ composeNotice }}
            </p>

            <div class="hv-compose-actions">
              <button type="submit" class="hv-primary-pill" :disabled="composeSubmitting">
                <Send :size="15" aria-hidden="true" />
                <span>
                  {{
                    composeSubmitting
                      ? 'Sealing Letter…'
                      : composePrivate
                        ? 'Seal & Create Private Link'
                        : 'Seal & Place on Desk'
                  }}
                </span>
              </button>
            </div>
          </form>

          <!-- Saved Locally Tab -->
          <div v-else class="hv-saved-panel">
            <p class="hv-device-note">
              Saved letters stay privately on this device and are never shared with anyone.
            </p>

            <div v-if="savedLetters.length === 0" class="hv-empty-saved">
              You have not saved any letters yet. Open a letter and tap
              <strong>Save Letter</strong> to keep it here.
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
        <div v-else-if="machine.currentLetter" ref="readingBodyRef" class="hv-reading-body">
          <div class="hv-letter-meta-row">
            <span class="hv-category-pill">{{ machine.currentLetter.category.name }}</span>
            <span v-if="machine.currentLetter.is_private" class="hv-private-pill">
              <Lock :size="12" aria-hidden="true" />
              <span>Private Link Only</span>
            </span>
            <span v-if="machine.selectionNotice === 'cycle_reset'" class="hv-meta-note">
              You have read every letter in this category — revisiting with fresh eyes.
            </span>
            <span v-else-if="machine.selectionNotice === 'any_category'" class="hv-meta-note">
              Picked from our full collection so you always have a warm note waiting.
            </span>
          </div>

          <div class="hv-letter-prose" aria-live="polite">
            <p v-if="machine.currentLetter.recipient_name" class="hv-salutation">
              Dear {{ machine.currentLetter.recipient_name }},
            </p>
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
                :to="shareRouteLocation"
                class="hv-share-link"
                target="_blank"
              >
                <span>{{ activeShareToken ? 'Preview Friend Card' : 'Open Public Card' }}</span>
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
                <span>{{ isCurrentSaved ? 'Saved' : 'Save Letter' }}</span>
              </button>

              <button type="button" class="hv-action-pill" @click="onCopyLetter">
                <Check v-if="copyFeedback" :size="16" aria-hidden="true" />
                <Copy v-else :size="16" aria-hidden="true" />
                <span>{{ copyFeedback ? 'Copied' : 'Copy' }}</span>
              </button>

              <button type="button" class="hv-action-pill" @click="onDownloadCard">
                <Check v-if="downloadFeedback" :size="16" aria-hidden="true" />
                <Download v-else :size="16" aria-hidden="true" />
                <span>{{ downloadFeedback ? 'Saved Card' : 'Save Image' }}</span>
              </button>

              <button type="button" class="hv-action-pill" @click="onShareLetter">
                <Share2 :size="16" aria-hidden="true" />
                <span>{{ activeShareToken ? 'Copy Private Link' : 'Share Link' }}</span>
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
              Saved letters stay privately on this device. Shared links only show this letter.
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
  background: rgba(3, 40, 23, 0.74);
  backdrop-filter: blur(8px);
  display: grid;
  place-items: center;
  padding: clamp(1.1rem, 3vw, 2rem);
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
  box-shadow: 0 0 0 0 rgba(255, 67, 16, 0.55);
  animation: hv-wax-pulse 1.3s ease-out infinite;
}

@keyframes hv-wax-pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(255, 67, 16, 0.55);
  }
  100% {
    box-shadow: 0 0 0 11px rgba(255, 67, 16, 0);
  }
}

/* Tactile Linen Envelope Unsealing Stage (2D fallback / direct letter view) */
.hv-env-stage {
  display: grid;
  place-items: center;
  padding: 2rem;
}

.hv-env-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.25rem;
}

.hv-env-scene {
  position: relative;
  width: 240px;
  height: 158px;
  perspective: 900px;
  filter: drop-shadow(0 24px 40px rgba(3, 40, 23, 0.38));
}

.hv-env-back {
  position: absolute;
  inset: 0;
  border-radius: 14px;
  background: #e9dec9;
  border: 1px solid rgba(92, 62, 42, 0.16);
}

.hv-env-paper {
  position: absolute;
  left: 16px;
  right: 16px;
  top: 14px;
  height: 128px;
  border-radius: 10px;
  background: #fffcf6;
  border: 1px solid rgba(0, 96, 52, 0.12);
  padding: 1.2rem 1.1rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  box-shadow: 0 8px 20px rgba(3, 40, 23, 0.12);
}

.hv-env-paper-line {
  height: 6px;
  width: 100%;
  border-radius: 9999px;
  background: rgba(0, 96, 52, 0.14);
}

.hv-env-paper-line--short {
  width: 46%;
  background: rgba(255, 67, 16, 0.35);
}

.hv-env-paper-line--mid {
  width: 74%;
}

.hv-env-pocket {
  position: absolute;
  inset: 0;
  border-radius: 14px;
  background: linear-gradient(180deg, #f3ead9 0%, #ede0c8 100%);
  clip-path: polygon(0 20%, 50% 62%, 100% 20%, 100% 100%, 0 100%);
  border-bottom: 1px solid rgba(92, 62, 42, 0.16);
}

.hv-env-flap {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 98px;
  transform-origin: top center;
  transform-style: preserve-3d;
  border-radius: 14px 14px 0 0;
  background: linear-gradient(180deg, #faf3e6 0%, #efe3cc 100%);
  clip-path: polygon(0 0, 100% 0, 50% 100%);
  box-shadow: 0 4px 10px rgba(3, 40, 23, 0.12);
}

.hv-env-seal {
  position: absolute;
  left: 50%;
  top: 84px;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  background: radial-gradient(circle at 35% 30%, #ff6c3c 0%, #ff4310 55%, #b82400 100%);
  color: #ffffff;
  display: grid;
  place-items: center;
  box-shadow: 0 6px 14px rgba(158, 34, 8, 0.35);
}

.hv-env-label {
  color: var(--hv-bg-cream);
  font-size: var(--hv-text-sm);
  font-weight: 600;
  letter-spacing: 0.02em;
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
  max-width: 740px;
  max-height: min(92%, 680px);
  overflow-y: auto;
  background: var(--hv-bg-cream);
  color: var(--hv-ink-primary);
  border-radius: var(--hv-radius-lg);
  border: 1px solid var(--hv-border-light);
  box-shadow: var(--hv-shadow-elevated);
  padding: clamp(1.4rem, 3.2vw, 2.25rem);
  display: flex;
  flex-direction: column;
  gap: 1.35rem;
}

.hv-letter-sheet > * {
  flex-shrink: 0;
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
  gap: 1.15rem;
}

.hv-browse-panel,
.hv-saved-panel {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.hv-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--hv-space-2);
}

.hv-tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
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
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-body);
}

.hv-surprise-row .hv-picker-lead {
  flex: 1 1 260px;
}

.hv-cat-grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(220px, 100%), 1fr));
  gap: 0.9rem;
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

/* Custom Letter Composer */
.hv-compose-panel {
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  border-radius: var(--hv-radius-md);
  padding: clamp(1rem, 2.5vw, 1.4rem);
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
}

.hv-compose-field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.hv-compose-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.hv-compose-label {
  font-size: var(--hv-text-xs);
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--hv-brand-green);
}

.hv-char-count {
  font-family: var(--hv-font-mono);
  font-size: 0.72rem;
  color: var(--hv-ink-muted);
}

.hv-compose-themes {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.hv-theme-chip {
  min-height: 36px;
  padding: 0.3rem 0.8rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-cream);
  color: var(--hv-ink-body);
  font-size: var(--hv-text-xs);
  font-weight: 600;
}

.hv-theme-chip--active {
  background: var(--hv-brand-green);
  border-color: var(--hv-brand-green);
  color: #ffffff;
}

.hv-compose-panel input[type='text'],
.hv-compose-panel textarea {
  width: 100%;
  padding: 0.65rem 0.85rem;
  border-radius: var(--hv-radius-sm);
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-cream);
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-primary);
}

.hv-compose-actions {
  display: flex;
  justify-content: flex-end;
  padding-top: 0.2rem;
}

.hv-compose-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr));
  gap: 0.75rem;
}

.hv-delivery-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(230px, 100%), 1fr));
  gap: 0.55rem;
}

.hv-delivery-card {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  padding: 0.75rem 0.85rem;
  border-radius: var(--hv-radius-sm);
  border: 1.5px solid var(--hv-border-light);
  background: var(--hv-bg-cream);
  cursor: pointer;
  transition:
    border-color var(--hv-duration-fast) ease,
    background-color var(--hv-duration-fast) ease;
}

.hv-delivery-card input[type='radio'] {
  margin-top: 2px;
}

.hv-delivery-card:hover {
  border-color: rgba(0, 96, 52, 0.45);
}

.hv-delivery-card--active {
  border-color: var(--hv-brand-green);
  background: rgba(0, 96, 52, 0.08);
}

.hv-delivery-copy {
  display: flex;
  flex-direction: column;
  gap: 0.18rem;
}

.hv-delivery-copy strong {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: var(--hv-text-xs);
  color: var(--hv-brand-green);
}

.hv-delivery-copy small {
  font-size: 0.72rem;
  line-height: 1.4;
  color: var(--hv-ink-muted);
}

.hv-private-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: var(--hv-text-xs);
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  padding: 0.25rem 0.7rem;
  border-radius: var(--hv-radius-pill);
  background: rgba(255, 67, 16, 0.1);
  color: var(--hv-accent-vermilion);
}

.hv-salutation {
  font-family: var(--hv-font-editorial);
  font-style: italic;
  font-size: clamp(1.3rem, 2.1vw, 1.55rem);
  color: var(--hv-brand-green);
  margin: 0;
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
  animation: hv-para-in 520ms var(--hv-ease-out) both;
}

@keyframes hv-para-in {
  from {
    opacity: 0;
    transform: translateY(10px);
    filter: blur(2px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
    filter: blur(0);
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
  animation: hv-para-in 420ms var(--hv-ease-out) both;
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
  white-space: nowrap;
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
  transition: opacity 260ms var(--hv-ease-out);
}

.hv-letter-fade-enter-active .hv-letter-sheet,
.hv-letter-fade-leave-active .hv-letter-sheet {
  transition:
    transform 340ms var(--hv-ease-out),
    opacity 260ms var(--hv-ease-out);
}

.hv-letter-fade-enter-from,
.hv-letter-fade-leave-to {
  opacity: 0;
}

.hv-letter-fade-enter-from .hv-letter-sheet,
.hv-letter-fade-leave-to .hv-letter-sheet {
  opacity: 0;
  transform: translateY(18px) scale(0.965);
}

@media (max-width: 560px) {
  .hv-surprise-row {
    flex-direction: column;
    align-items: stretch;
  }

  .hv-surprise-row .hv-primary-pill {
    width: 100%;
  }

  .hv-action-bar {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.55rem;
  }

  .hv-action-bar .hv-primary-pill,
  .hv-action-bar .hv-outline-pill {
    grid-column: 1 / -1;
    width: 100%;
  }
}
</style>
