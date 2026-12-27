<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { Award, Check, Compass, Download, MapPin, Sparkles, X } from '@lucide/vue';
import type { DestinationId } from '@/contracts';
import {
  PASSPORT_LANDMARKS,
  downloadExplorerBadgeImage,
  getPassportProgress,
  type PassportState,
} from './explorerPassport';

const props = defineProps<{
  open: boolean;
  passport: PassportState;
}>();

const emit = defineEmits<{
  close: [];
  'visit-landmark': [id: DestinationId];
  'replay-fireworks': [];
}>();

const downloaded = ref(false);

const progress = computed(() => getPassportProgress(props.passport));
const progressPct = computed(() =>
  Math.round((progress.value.count / Math.max(1, progress.value.total)) * 100),
);

async function onDownloadBadge(): Promise<void> {
  const ok = await downloadExplorerBadgeImage(props.passport);
  if (ok) {
    downloaded.value = true;
    setTimeout(() => {
      downloaded.value = false;
    }, 2400);
  }
}

function onVisit(id: DestinationId): void {
  emit('visit-landmark', id);
  emit('close');
}

function onKeydown(ev: KeyboardEvent): void {
  if (ev.key === 'Escape' && props.open) {
    ev.stopPropagation();
    emit('close');
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
  <div
    v-if="open"
    class="hv-passport-backdrop"
    role="dialog"
    aria-modal="true"
    aria-labelledby="passport-dialog-title"
  >
    <article class="hv-passport-sheet">
      <header class="hv-passport-head">
        <div class="hv-passport-brand">
          <span
            class="hv-passport-crest"
            :class="{ 'hv-passport-crest--done': progress.complete }"
            aria-hidden="true"
          >
            <Award v-if="progress.complete" :size="20" />
            <Compass v-else :size="20" />
          </span>
          <div>
            <span class="hv-passport-kicker">HOLIDAYVERSE 2026 · VILLAGE EXPLORER</span>
            <h2 id="passport-dialog-title" class="hv-passport-title">
              {{ progress.complete ? 'Master Village Explorer!' : 'Village Explorer Passport' }}
            </h2>
          </div>
        </div>

        <button
          type="button"
          class="hv-passport-close"
          aria-label="Close Explorer Passport"
          @click="emit('close')"
        >
          <X :size="18" aria-hidden="true" />
        </button>
      </header>

      <div class="hv-passport-summary">
        <div class="hv-passport-meta">
          <strong>{{ progress.count }} / {{ progress.total }} Landmarks Stamped</strong>
          <span>
            {{
              progress.complete
                ? 'Every corner of the winter village explored! Your keepsake badge is ready.'
                : 'Walk or travel to all 8 village destinations to unlock fireworks and your Explorer badge.'
            }}
          </span>
        </div>
        <div class="hv-passport-bar" aria-hidden="true">
          <div class="hv-passport-bar-fill" :style="{ width: `${progressPct}%` }" />
        </div>
      </div>

      <div v-if="progress.complete" class="hv-passport-reward" role="status">
        <div class="hv-reward-copy">
          <Sparkles :size="18" aria-hidden="true" />
          <div>
            <strong>All 8 Stamps Collected!</strong>
            <p>Download your official HolidayVerse 2026 Master Explorer keepsake PNG.</p>
          </div>
        </div>
        <div class="hv-reward-actions">
          <button type="button" class="hv-btn hv-btn--primary" @click="onDownloadBadge">
            <Check v-if="downloaded" :size="15" aria-hidden="true" />
            <Download v-else :size="15" aria-hidden="true" />
            <span>{{ downloaded ? 'Badge Saved!' : 'Save Explorer Badge' }}</span>
          </button>
          <button
            type="button"
            class="hv-btn hv-btn--outline"
            @click="emit('replay-fireworks')"
          >
            <Sparkles :size="15" aria-hidden="true" />
            <span>Replay Fireworks</span>
          </button>
        </div>
      </div>

      <ul class="hv-stamp-grid" aria-label="Village landmark stamps">
        <li
          v-for="entry in PASSPORT_LANDMARKS"
          :key="entry.id"
          class="hv-stamp-card"
          :class="{ 'hv-stamp-card--stamped': Boolean(passport.stamps[entry.id]) }"
        >
          <div
            class="hv-stamp-seal"
            :style="
              passport.stamps[entry.id]
                ? { backgroundColor: entry.inkHex, borderColor: entry.inkHex }
                : undefined
            "
            aria-hidden="true"
          >
            <Check v-if="passport.stamps[entry.id]" :size="16" />
            <MapPin v-else :size="15" />
          </div>

          <div class="hv-stamp-info">
            <strong>{{ entry.shortLabel }}</strong>
            <small>{{ entry.stampMotto }}</small>
          </div>

          <span v-if="passport.stamps[entry.id]" class="hv-stamp-badge">Stamped</span>
          <button
            v-else
            type="button"
            class="hv-stamp-go"
            @click="onVisit(entry.id)"
          >
            Visit
          </button>
        </li>
      </ul>

      <footer class="hv-passport-foot">
        <p>Stamps stay privately on this device. No sign-in needed.</p>
        <button
          v-if="!progress.complete"
          type="button"
          class="hv-btn hv-btn--outline"
          @click="onDownloadBadge"
        >
          <Check v-if="downloaded" :size="15" aria-hidden="true" />
          <Download v-else :size="15" aria-hidden="true" />
          <span>{{ downloaded ? 'Saved Snapshot' : 'Save Progress Card' }}</span>
        </button>
      </footer>
    </article>
  </div>
</template>

<style scoped>
.hv-passport-backdrop {
  position: absolute;
  inset: 0;
  z-index: 16;
  background: rgba(3, 40, 23, 0.78);
  backdrop-filter: blur(8px);
  display: grid;
  place-items: center;
  padding: clamp(1rem, 3vw, 2rem);
  overflow-y: auto;
}

.hv-passport-sheet {
  width: 100%;
  max-width: 720px;
  max-height: min(92%, 680px);
  overflow-y: auto;
  background: var(--hv-bg-cream);
  color: var(--hv-ink-primary);
  border-radius: var(--hv-radius-lg);
  border: 1px solid var(--hv-border-light);
  box-shadow: var(--hv-shadow-elevated);
  padding: clamp(1.3rem, 3vw, 2.1rem);
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.hv-passport-sheet > * {
  flex-shrink: 0;
}

.hv-passport-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  padding-bottom: 0.85rem;
  border-bottom: 1px solid var(--hv-border-light);
}

.hv-passport-brand {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
}

.hv-passport-crest {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: var(--hv-brand-green);
  color: #ffffff;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.hv-passport-crest--done {
  background: var(--hv-accent-vermilion);
  box-shadow: 0 8px 20px rgba(255, 67, 16, 0.3);
}

.hv-passport-kicker {
  display: block;
  font-size: var(--hv-text-xs);
  font-weight: 700;
  letter-spacing: 0.09em;
  color: var(--hv-accent-vermilion);
}

.hv-passport-title {
  margin-top: 0.15rem;
  font-family: var(--hv-font-editorial);
  font-size: clamp(1.55rem, 3vw, 2.1rem);
  font-weight: 400;
  color: var(--hv-brand-green);
}

.hv-passport-close {
  width: 40px;
  height: 40px;
  min-height: 40px;
  border-radius: 50%;
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-white);
  display: grid;
  place-items: center;
}

.hv-passport-summary {
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  border-radius: var(--hv-radius-md);
  padding: 0.95rem 1.1rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.hv-passport-meta {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.hv-passport-meta strong {
  color: var(--hv-brand-green);
  font-size: 0.98rem;
}

.hv-passport-meta span {
  font-size: var(--hv-text-xs);
  color: var(--hv-ink-body);
}

.hv-passport-bar {
  width: 100%;
  height: 8px;
  border-radius: var(--hv-radius-pill);
  background: rgba(0, 96, 52, 0.12);
  overflow: hidden;
}

.hv-passport-bar-fill {
  height: 100%;
  border-radius: var(--hv-radius-pill);
  background: linear-gradient(90deg, #006034 0%, #00b865 55%, #ff4310 100%);
  transition: width 320ms cubic-bezier(0.22, 1, 0.36, 1);
}

.hv-passport-reward {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
  padding: 0.95rem 1.1rem;
  border-radius: var(--hv-radius-md);
  background: linear-gradient(135deg, rgba(0, 96, 52, 0.1), rgba(255, 67, 16, 0.08));
  border: 1px solid rgba(0, 96, 52, 0.28);
}

.hv-reward-copy {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  color: var(--hv-brand-green);
}

.hv-reward-copy strong {
  display: block;
  font-size: var(--hv-text-sm);
}

.hv-reward-copy p {
  margin: 0.1rem 0 0;
  font-size: var(--hv-text-xs);
  color: var(--hv-ink-body);
}

.hv-reward-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.hv-stamp-grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(270px, 100%), 1fr));
  gap: 0.65rem;
}

.hv-stamp-card {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 0.9rem;
  border-radius: var(--hv-radius-md);
  border: 1.5px dashed rgba(92, 107, 98, 0.32);
  background: rgba(255, 255, 255, 0.62);
}

.hv-stamp-card--stamped {
  border-style: solid;
  border-color: rgba(0, 96, 52, 0.28);
  background: var(--hv-bg-white);
}

.hv-stamp-seal {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 1px solid rgba(92, 107, 98, 0.24);
  background: rgba(92, 107, 98, 0.1);
  color: var(--hv-ink-muted);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.hv-stamp-card--stamped .hv-stamp-seal {
  color: #ffffff;
}

.hv-stamp-info {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.hv-stamp-info strong {
  font-size: 0.88rem;
  color: var(--hv-brand-green);
}

.hv-stamp-info small {
  font-size: 0.74rem;
  color: var(--hv-ink-muted);
}

.hv-stamp-badge {
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--hv-brand-green);
  padding: 0.2rem 0.6rem;
  border-radius: var(--hv-radius-pill);
  background: rgba(0, 96, 52, 0.1);
}

.hv-stamp-go {
  min-height: 32px;
  padding: 0.2rem 0.75rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid var(--hv-brand-green);
  background: transparent;
  color: var(--hv-brand-green);
  font-size: 0.75rem;
  font-weight: 700;
}

.hv-stamp-go:hover {
  background: var(--hv-brand-green);
  color: #ffffff;
}

.hv-passport-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  padding-top: 0.45rem;
  border-top: 1px solid var(--hv-border-light);
}

.hv-passport-foot p {
  margin: 0;
  font-size: var(--hv-text-xs);
  color: var(--hv-ink-muted);
}

.hv-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  min-height: 40px;
  padding: 0.45rem 1.05rem;
  border-radius: var(--hv-radius-pill);
  font-size: var(--hv-text-xs);
  font-weight: 700;
  border: 1px solid transparent;
}

.hv-btn--primary {
  background: var(--hv-brand-green);
  color: #ffffff;
}

.hv-btn--outline {
  background: transparent;
  border-color: var(--hv-border-ink);
  color: var(--hv-ink-primary);
}
</style>
