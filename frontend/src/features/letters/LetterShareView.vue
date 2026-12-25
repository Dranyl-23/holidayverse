<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  Download,
  MailOpen,
  RefreshCw,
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

const paragraphs = computed<string[]>(() => {
  if (!letter.value) return [];
  return letter.value.body
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
});

async function loadLetter(): Promise<void> {
  const publicId = String(route.params.publicId ?? '');
  loading.value = true;
  notFound.value = false;
  errorMessage.value = null;
  letter.value = null;

  try {
    const data = await fetchSharedLetter(publicId);
    letter.value = data;
    savedLocally.value = isLetterSavedLocally(data.public_id);
    document.title = `${data.title} — HolidayVerse 2026`;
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
  const text = `${letter.value.title}\n\n${letter.value.body}${
    letter.value.attribution ? `\n\n— ${letter.value.attribution}` : ''
  }`;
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
  () => route.params.publicId,
  () => {
    void loadLetter();
  },
);

onMounted(() => {
  void loadLetter();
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
        Opening your shared letter…
      </div>

      <article v-else-if="notFound" class="hv-share-card hv-share-state">
        <span class="hv-kicker">THE LETTER HOUSE</span>
        <h1>This Letter Is Not Available</h1>
        <p>
          The shared link may be invalid, or this letter is no longer published. You are warmly
          welcome to open another curated letter inside the village.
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

      <article v-else-if="letter" class="hv-share-card hv-share-card--animated">
        <header class="hv-card-head">
          <span class="hv-wax-seal" aria-hidden="true">
            <MailOpen :size="20" />
          </span>
          <div>
            <span class="hv-kicker">LETTERS YOU NEEDED · {{ letter.category.name }}</span>
            <h1 class="hv-letter-title">{{ letter.title }}</h1>
          </div>
        </header>

        <div class="hv-letter-content">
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
          Public letter card from HolidayVerse 2026. This link shares only the published letter
          above and contains no personal visitor data.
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

.hv-kicker {
  display: block;
  font-size: var(--hv-text-xs);
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--hv-accent-vermilion);
}

.hv-letter-title {
  margin-top: 0.25rem;
  font-family: var(--hv-font-editorial);
  font-size: clamp(1.9rem, 4vw, 2.75rem);
  font-weight: 400;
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
