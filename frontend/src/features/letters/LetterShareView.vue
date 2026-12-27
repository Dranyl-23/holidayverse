<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import gsap from 'gsap';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  Download,
  Lock,
  MailOpen,
  RefreshCw,
  Sparkles,
} from '@lucide/vue';
import HvBrandMark from '@/components/ui/HvBrandMark.vue';
import type { PublishedLetter } from '@/contracts';
import { downloadLetterKeepsakeImage } from '@/features/letters/letterCardExport';
import {
  isLetterSavedLocally,
  toggleSaveLetterLocally,
} from '@/features/letters/localSavedLetters';
import { ApiClientError } from '@/services/apiClient';
import { fetchSharedLetter } from '@/services/lettersService';

const route = useRoute();

const letter = ref<PublishedLetter | null>(null);
const loading = ref(true);
const notFound = ref(false);
const errorMessage = ref<string | null>(null);
const savedLocally = ref(false);
const copied = ref(false);
const downloaded = ref(false);

const envelopeStage = ref<'sealed' | 'unsealing' | 'open'>('sealed');
const envCardRef = ref<HTMLElement | null>(null);
const envFlapRef = ref<HTMLElement | null>(null);
const envSealRef = ref<HTMLElement | null>(null);
const envPaperRef = ref<HTMLElement | null>(null);
let unsealTl: gsap.core.Timeline | null = null;

const paragraphs = computed<string[]>(() => {
  if (!letter.value) return [];
  return letter.value.body
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
});

function readQueryToken(): string | null {
  const raw = route.query.t ?? route.query.token;
  if (typeof raw === 'string' && raw.trim().length > 0) {
    return raw.trim();
  }
  if (Array.isArray(raw)) {
    const first = raw.find((item) => typeof item === 'string' && item.trim().length > 0);
    return typeof first === 'string' ? first.trim() : null;
  }
  return null;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

function killUnsealTimeline(): void {
  unsealTl?.kill();
  unsealTl = null;
}

function breakWaxSealAndOpen(): void {
  if (envelopeStage.value !== 'sealed') return;

  if (prefersReducedMotion()) {
    envelopeStage.value = 'open';
    return;
  }

  envelopeStage.value = 'unsealing';
  killUnsealTimeline();

  const card = envCardRef.value;
  const flap = envFlapRef.value;
  const seal = envSealRef.value;
  const paper = envPaperRef.value;

  if (!card || !flap || !seal || !paper) {
    envelopeStage.value = 'open';
    return;
  }

  const tl = gsap.timeline({
    onComplete: () => {
      unsealTl = null;
      envelopeStage.value = 'open';
    },
    onInterrupt: () => {
      unsealTl = null;
      envelopeStage.value = 'open';
    },
  });

  tl.to(seal, {
    scale: 1.22,
    y: -10,
    duration: 0.24,
    ease: 'back.out(1.8)',
  })
    .to(
      seal,
      {
        scale: 0.1,
        opacity: 0,
        duration: 0.2,
        ease: 'power2.in',
      },
      '-=0.05',
    )
    .to(
      flap,
      {
        rotateX: -172,
        duration: 0.48,
        ease: 'power3.inOut',
      },
      '-=0.08',
    )
    .to(
      paper,
      {
        y: -58,
        opacity: 1,
        duration: 0.44,
        ease: 'power3.out',
      },
      '-=0.2',
    )
    .to(
      card,
      {
        y: -12,
        scale: 1.03,
        opacity: 0,
        duration: 0.28,
        ease: 'power2.in',
      },
      '+=0.1',
    );

  unsealTl = tl;
}

async function loadLetter(): Promise<void> {
  killUnsealTimeline();
  const publicId = String(route.params.publicId ?? '');
  const token = readQueryToken();
  loading.value = true;
  notFound.value = false;
  errorMessage.value = null;
  letter.value = null;

  try {
    const data = await fetchSharedLetter(publicId, { token });
    letter.value = data;
    savedLocally.value = isLetterSavedLocally(data.public_id);
    envelopeStage.value = prefersReducedMotion() ? 'open' : 'sealed';
    document.title = data.recipient_name
      ? `For ${data.recipient_name}: ${data.title} — HolidayVerse 2026`
      : `${data.title} — HolidayVerse 2026`;
  } catch (err) {
    if (err instanceof ApiClientError && err.status === 404) {
      notFound.value = true;
    } else {
      errorMessage.value =
        err instanceof Error ? err.message : 'Unable to load this letter right now.';
    }
  } finally {
    loading.value = false;
  }
}

function onToggleSave(): void {
  if (!letter.value) return;
  const res = toggleSaveLetterLocally(letter.value);
  savedLocally.value = res.saved;
}

async function onCopy(): Promise<void> {
  if (!letter.value) return;
  const text = [
    letter.value.title,
    '',
    ...(letter.value.recipient_name ? [`Dear ${letter.value.recipient_name},`, ''] : []),
    letter.value.body,
    letter.value.attribution ? `\n— ${letter.value.attribution}` : '',
  ].join('\n');
  try {
    await navigator.clipboard.writeText(text);
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
    }, 2400);
  } catch {
    // Ignore clipboard rejection gracefully
  }
}

async function onDownloadCard(): Promise<void> {
  if (!letter.value) return;
  const ok = await downloadLetterKeepsakeImage(letter.value);
  if (ok) {
    downloaded.value = true;
    setTimeout(() => {
      downloaded.value = false;
    }, 2400);
  }
}

watch(
  [() => route.params.publicId, () => route.query.t, () => route.query.token],
  () => {
    void loadLetter();
  },
);

onMounted(() => {
  void loadLetter();
});

onBeforeUnmount(() => {
  killUnsealTimeline();
});
</script>

<template>
  <main class="hv-share-page">
    <div class="hv-share-container">
      <RouterLink to="/" class="hv-back-link">
        <HvBrandMark :size="26" />
        <ArrowLeft :size="16" aria-hidden="true" />
        <span>Visit HolidayVerse 2026 Village</span>
      </RouterLink>

      <div v-if="loading" class="hv-share-card hv-share-state" role="status" aria-live="polite">
        Opening your holiday envelope…
      </div>

      <article v-else-if="notFound" class="hv-share-card hv-share-state">
        <span class="hv-kicker">THE LETTER HOUSE</span>
        <h1>This Letter Is Not Available</h1>
        <p>
          The shared link may be incomplete or expired, or this letter is no longer available.
          You are warmly welcome to open another letter inside the village.
        </p>
        <RouterLink to="/" class="hv-primary-link">Enter HolidayVerse Village</RouterLink>
      </article>

      <article v-else-if="errorMessage" class="hv-share-card hv-share-state" role="alert">
        <span class="hv-kicker">CONNECTION ISSUE</span>
        <h1>Unable to Open Letter</h1>
        <p>{{ errorMessage }}</p>
        <button type="button" class="hv-primary-btn" @click="loadLetter">
          <RefreshCw :size="15" aria-hidden="true" />
          <span>Try Again</span>
        </button>
      </article>

      <!-- Interactive Wax-Seal Unsealing Stage -->
      <article
        v-else-if="letter && envelopeStage !== 'open'"
        ref="envCardRef"
        class="hv-share-card hv-sealed-card"
      >
        <span class="hv-kicker">
          {{
            letter.is_private
              ? 'A PERSONAL HOLIDAY LETTER FOR YOU'
              : `LETTERS YOU NEEDED · ${letter.category.name}`
          }}
        </span>

        <h1 class="hv-sealed-heading">
          {{ letter.recipient_name ? `For ${letter.recipient_name}` : letter.title }}
        </h1>

        <p class="hv-sealed-sub">
          {{
            letter.attribution
              ? `Sealed with warmth by ${letter.attribution}`
              : 'Someone sealed a quiet holiday note for you inside HolidayVerse 2026.'
          }}
        </p>

        <button
          type="button"
          class="hv-env-trigger"
          :disabled="envelopeStage === 'unsealing'"
          aria-label="Break wax seal and open letter"
          @click="breakWaxSealAndOpen"
        >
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
              <MailOpen :size="18" />
            </div>
          </div>
        </button>

        <button
          type="button"
          class="hv-unseal-btn"
          :disabled="envelopeStage === 'unsealing'"
          @click="breakWaxSealAndOpen"
        >
          <Sparkles :size="16" aria-hidden="true" />
          <span>{{ envelopeStage === 'unsealing' ? 'Unsealing Envelope…' : 'Break Wax Seal & Open Letter' }}</span>
        </button>
      </article>

      <!-- Opened Editorial Keepsake Letter -->
      <article v-else-if="letter" class="hv-share-card hv-share-card--animated">
        <header class="hv-card-head">
          <span class="hv-wax-seal" aria-hidden="true">
            <MailOpen :size="20" />
          </span>
          <div>
            <div class="hv-kicker-row">
              <span class="hv-kicker">LETTERS YOU NEEDED · {{ letter.category.name }}</span>
              <span v-if="letter.is_private" class="hv-private-tag">
                <Lock :size="11" aria-hidden="true" /> Personal Link
              </span>
            </div>
            <h1 class="hv-letter-title">{{ letter.title }}</h1>
          </div>
        </header>

        <div class="hv-letter-content">
          <p v-if="letter.recipient_name" class="hv-salutation hv-share-para">
            Dear {{ letter.recipient_name }},
          </p>
          <p
            v-for="(para, idx) in paragraphs"
            :key="idx"
            class="hv-share-para"
            :style="{ animationDelay: `${140 + idx * 120}ms` }"
          >
            {{ para }}
          </p>
        </div>

        <p v-if="letter.attribution" class="hv-attribution">— {{ letter.attribution }}</p>

        <div class="hv-share-actions">
          <button
            type="button"
            class="hv-action-btn"
            :class="{ 'hv-action-btn--saved': savedLocally }"
            @click="onToggleSave"
          >
            <BookmarkCheck v-if="savedLocally" :size="16" aria-hidden="true" />
            <Bookmark v-else :size="16" aria-hidden="true" />
            <span>{{ savedLocally ? 'Saved on Device' : 'Save Locally' }}</span>
          </button>

          <button type="button" class="hv-action-btn" @click="onCopy">
            <Check v-if="copied" :size="16" aria-hidden="true" />
            <Copy v-else :size="16" aria-hidden="true" />
            <span>{{ copied ? 'Copied' : 'Copy Text' }}</span>
          </button>

          <button type="button" class="hv-action-btn" @click="onDownloadCard">
            <Check v-if="downloaded" :size="16" aria-hidden="true" />
            <Download v-else :size="16" aria-hidden="true" />
            <span>{{ downloaded ? 'Saved Card' : 'Save Image' }}</span>
          </button>

          <RouterLink to="/" class="hv-primary-link">Explore the 3D Christmas Village</RouterLink>
        </div>

        <p class="hv-share-note">
          {{
            letter.is_private
              ? 'Personal private letter from HolidayVerse 2026 — hidden from the public desk and only visible via this link.'
              : 'Public letter card from HolidayVerse 2026. This link shares only the published letter above and contains no personal visitor data.'
          }}
        </p>
      </article>
    </div>
  </main>
</template>

<style scoped>
.hv-share-page {
  min-height: 100vh;
  background: var(--hv-bg-cream);
  padding: clamp(1.5rem, 4vw, 3.5rem) var(--hv-space-4);
  display: grid;
  place-items: center;
}

.hv-share-container {
  max-width: 720px;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-4);
}

.hv-back-link {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-weight: 600;
  color: var(--hv-brand-green);
}

.hv-share-card {
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  border-radius: var(--hv-radius-xl);
  padding: clamp(1.5rem, 4vw, 3rem);
  box-shadow: var(--hv-shadow-elevated);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-5);
}

/* Sealed Envelope Arrival Card */
.hv-sealed-card {
  align-items: center;
  text-align: center;
  gap: 1.25rem;
}

.hv-sealed-heading {
  margin: 0;
  font-family: var(--hv-font-editorial);
  font-size: clamp(2.1rem, 4.8vw, 3.1rem);
  font-weight: 400;
  line-height: 1.08;
  color: var(--hv-brand-green);
}

.hv-sealed-sub {
  margin: 0;
  max-width: 44ch;
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-body);
}

.hv-env-trigger {
  background: transparent;
  border: none;
  padding: 1.2rem 1rem 0.5rem;
  cursor: pointer;
}

.hv-env-scene {
  position: relative;
  width: min(290px, 72vw);
  height: 190px;
  perspective: 920px;
  filter: drop-shadow(0 22px 34px rgba(3, 40, 23, 0.2));
  transition: transform 220ms ease;
}

.hv-env-trigger:hover .hv-env-scene {
  transform: translateY(-4px);
}

.hv-env-back {
  position: absolute;
  inset: 0;
  border-radius: 16px;
  background: #e9dec9;
  border: 1px solid rgba(92, 62, 42, 0.18);
}

.hv-env-paper {
  position: absolute;
  left: 18px;
  right: 18px;
  top: 16px;
  height: 152px;
  border-radius: 12px;
  background: #fffcf6;
  border: 1px solid rgba(0, 96, 52, 0.14);
  padding: 1.35rem 1.2rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  box-shadow: 0 8px 20px rgba(3, 40, 23, 0.12);
}

.hv-env-paper-line {
  height: 7px;
  width: 100%;
  border-radius: 9999px;
  background: rgba(0, 96, 52, 0.14);
}

.hv-env-paper-line--short {
  width: 46%;
  background: rgba(255, 67, 16, 0.36);
}

.hv-env-paper-line--mid {
  width: 72%;
}

.hv-env-pocket {
  position: absolute;
  inset: 0;
  border-radius: 16px;
  background: linear-gradient(180deg, #f3ead9 0%, #ede0c8 100%);
  clip-path: polygon(0 20%, 50% 62%, 100% 20%, 100% 100%, 0 100%);
  border-bottom: 1px solid rgba(92, 62, 42, 0.18);
}

.hv-env-flap {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 116px;
  transform-origin: top center;
  transform-style: preserve-3d;
  border-radius: 16px 16px 0 0;
  background: linear-gradient(180deg, #faf3e6 0%, #efe3cc 100%);
  clip-path: polygon(0 0, 100% 0, 50% 100%);
  box-shadow: 0 4px 10px rgba(3, 40, 23, 0.12);
}

.hv-env-seal {
  position: absolute;
  left: 50%;
  top: 100px;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  background: radial-gradient(circle at 35% 30%, #ff6c3c 0%, #ff4310 55%, #b82400 100%);
  color: #ffffff;
  display: grid;
  place-items: center;
  box-shadow: 0 8px 18px rgba(158, 34, 8, 0.36);
}

.hv-unseal-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  min-height: 48px;
  padding: 0.7rem 1.7rem;
  border-radius: var(--hv-radius-pill);
  border: none;
  background: var(--hv-accent-vermilion);
  color: #ffffff;
  font-size: var(--hv-text-sm);
  font-weight: 700;
  box-shadow: 0 12px 26px rgba(255, 67, 16, 0.28);
}

.hv-unseal-btn:hover {
  background: #e6390b;
}

.hv-share-card--animated {
  animation: hv-share-unfurl 480ms var(--hv-ease-out) both;
}

.hv-share-para {
  animation: hv-share-unfurl 460ms var(--hv-ease-out) both;
}

@keyframes hv-share-unfurl {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .hv-share-card--animated,
  .hv-share-para {
    animation: none;
  }
}

.hv-share-state {
  text-align: left;
  align-items: flex-start;
}

.hv-card-head {
  display: flex;
  align-items: flex-start;
  gap: var(--hv-space-4);
  padding-bottom: var(--hv-space-4);
  border-bottom: 1px solid var(--hv-border-light);
}

.hv-wax-seal {
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: var(--hv-accent-vermilion);
  color: var(--hv-ink-on-brand);
  display: grid;
  place-items: center;
  box-shadow: 0 10px 22px rgba(255, 67, 16, 0.25);
}

.hv-kicker-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.hv-kicker {
  display: block;
  font-size: var(--hv-text-xs);
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--hv-accent-vermilion);
}

.hv-private-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.15rem 0.55rem;
  border-radius: var(--hv-radius-pill);
  background: rgba(0, 96, 52, 0.08);
  color: var(--hv-brand-green);
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.hv-letter-title {
  margin-top: 0.25rem;
  font-family: var(--hv-font-editorial);
  font-size: clamp(1.9rem, 4vw, 2.75rem);
  font-weight: 400;
  color: var(--hv-brand-green);
}

.hv-salutation {
  font-family: var(--hv-font-editorial);
  font-style: italic;
  font-size: clamp(1.35rem, 2.4vw, 1.65rem);
  color: var(--hv-brand-green);
}

.hv-letter-content {
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
  font-size: 1.1rem;
  line-height: 1.8;
  color: var(--hv-ink-primary);
}

.hv-attribution {
  font-family: var(--hv-font-editorial);
  font-style: italic;
  font-size: 1.35rem;
  color: var(--hv-brand-green);
  text-align: right;
}

.hv-share-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  padding-top: var(--hv-space-2);
}

.hv-action-btn,
.hv-primary-btn,
.hv-primary-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  min-height: 44px;
  padding: 0.6rem 1.3rem;
  border-radius: var(--hv-radius-pill);
  font-size: var(--hv-text-sm);
  font-weight: 600;
  white-space: nowrap;
  text-decoration: none;
}

.hv-action-btn {
  background: var(--hv-bg-cream);
  border: 1px solid var(--hv-border-light);
  color: var(--hv-ink-primary);
}

.hv-action-btn--saved {
  border-color: var(--hv-accent-vermilion);
  color: var(--hv-accent-vermilion);
}

.hv-primary-btn,
.hv-primary-link {
  background: var(--hv-brand-green);
  border: 1px solid var(--hv-brand-green);
  color: var(--hv-ink-on-brand);
}

.hv-share-note {
  font-size: var(--hv-text-xs);
  color: var(--hv-ink-muted);
}

@media (max-width: 560px) {
  .hv-card-head {
    gap: 0.75rem;
  }

  .hv-wax-seal {
    width: 40px;
    height: 40px;
  }

  .hv-share-actions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.6rem;
  }

  .hv-share-actions .hv-primary-link,
  .hv-share-actions .hv-primary-btn {
    grid-column: 1 / -1;
    width: 100%;
  }
}
</style>
