<script setup lang="ts">
import { onMounted, ref } from 'vue';
import {
  ArrowRight,
  Check,
  Flame,
  Gift,
  HeartHandshake,
  MailOpen,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  Telescope,
  Trees,
  Volume2,
  VolumeX,
  BookHeart,
} from '@lucide/vue';
import { QUALITY_PRESETS, type DestinationId, type QualityPreset } from '@/contracts';
import { useWorldStore } from '@/app/stores/worldStore';
import HeroSculpture3D from '@/components/HeroSculpture3D.vue';
import HvBrandMark from '@/components/ui/HvBrandMark.vue';
import VillageWorldViewport from '@/components/VillageWorldViewport.vue';
import Fallback2DVillageView from '@/features/fallback2d/Fallback2DVillageView.vue';

const worldStore = useWorldStore();
const abortController = ref<AbortController | null>(null);

const QUALITY_LABELS: Record<QualityPreset, string> = {
  low: 'Simple',
  medium: 'Balanced',
  high: 'Best',
};

function formatFriendlyManilaTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function formatStatusLabel(status: string): string {
  if (status === 'preview') return 'Preview';
  return 'Coming Soon';
}

const destinationIcons: Record<DestinationId, typeof MailOpen> = {
  'christmas-village': Trees,
  'letter-house': MailOpen,
  'gift-workshop': Gift,
  'wishing-garden': Star,
  'kindness-square': HeartHandshake,
  'cozy-cabin': Flame,
  'memory-lane': BookHeart,
  'new-years-observatory': Telescope,
};

const marqueeDestinations = [
  'CHRISTMAS VILLAGE',
  'THE LETTER HOUSE',
  'WISHING GARDEN',
  'KINDNESS SQUARE',
  'COZY CABIN',
  'MYSTERY GIFTS',
  'MEMORY LANE',
  'NEW YEAR OBSERVATORY',
];

async function reloadConfig(): Promise<void> {
  abortController.value?.abort();
  const controller = new AbortController();
  abortController.value = controller;
  await worldStore.loadWorldBootstrap(controller.signal);
}

function onSelectQuality(preset: QualityPreset): void {
  worldStore.setQualityPreset(preset);
}

function focusDestinationInWorld(id: DestinationId): void {
  worldStore.setFocusedLandmark(id);
  const el = document.getElementById('village-world');
  el?.scrollIntoView({ behavior: worldStore.reducedMotion ? 'auto' : 'smooth', block: 'center' });
}

onMounted(() => {
  worldStore.initializePreferences();
  void reloadConfig();
});
</script>

<template>
  <div class="hv-page">
    <a href="#village-world" class="hv-skip-link">Skip to interactive village</a>
    <!-- Single-row uncluttered navigation on warm cream -->
    <header class="hv-nav-wrap">
      <nav class="hv-nav" aria-label="Primary navigation">
        <a href="#top" class="hv-wordmark">
          <HvBrandMark :size="34" />
          <span class="hv-wordmark-text">
            <span class="hv-wordmark-serif">HolidayVerse</span>
          </span>
        </a>

        <div class="hv-nav-links">
          <a href="#village-world">3D Village</a>
          <a href="#readiness">Comfort &amp; Status</a>
          <a href="#destinations">Destinations</a>
          <a href="#letters">Letter House</a>
        </div>

        <div class="hv-nav-actions">
          <span class="hv-nav-tag">2026 EDITION</span>
          <a href="#village-world" class="hv-pill-btn hv-pill-btn--primary hv-nav-cta">
            <span>Enter 3D<span class="hv-nav-cta-extra"> Village</span></span>
          </a>
        </div>
      </nav>
    </header>

    <main id="top" class="hv-main">
      <!-- Split 2-column Editorial Hero -->
      <section class="hv-hero" aria-labelledby="hero-heading">
        <div class="hv-hero-copy">
          <span class="hv-eyebrow">
            <Sparkles :size="14" aria-hidden="true" />
            <span>HolidayVerse · 2026 Winter Edition</span>
          </span>

          <h1 id="hero-heading" class="hv-hero-title">
            Warmth Crafted.<br>
            Moments Kept.
          </h1>

          <p class="hv-hero-lead">
            Step into an explorable 3D Christmas and New Year village built around
            <em>Letters You Needed</em>, shared kindness, glowing wishes, and the Philippine-time
            countdown to 2027 — no registration required.
          </p>

          <div class="hv-hero-ctas">
            <a href="#village-world" class="hv-pill-btn hv-pill-btn--primary">
              <span>Explore 3D Christmas Village</span>
              <ArrowRight :size="16" aria-hidden="true" />
            </a>
            <a href="#destinations" class="hv-pill-btn hv-pill-btn--outline">
              <span>See All 8 Destinations</span>
            </a>
          </div>
        </div>

        <!-- Animated Studio-Lit 3D Sculptural Hero Emblem -->
        <div class="hv-hero-visual">
          <HeroSculpture3D
            :reduced-motion="worldStore.reducedMotion"
            :webgl-supported="worldStore.webgl.supported"
          />
        </div>
      </section>

      <!-- Live 3D Christmas Village World Viewport (or Accessible 2D Village Fallback) -->
      <section id="village-world" class="hv-world-section" aria-label="Interactive Christmas Village">
        <Fallback2DVillageView
          v-if="worldStore.isFallback2DMode"
          :selected-landmark="worldStore.focusedLandmark"
          :webgl-supported="worldStore.webgl.supported"
          :reason="worldStore.webgl.reason"
          @select-landmark="worldStore.setFocusedLandmark"
          @open-3d-world="worldStore.setPrefer2DFallback(false)"
        />
        <VillageWorldViewport
          v-else
          :focused-landmark="worldStore.focusedLandmark"
          @select-landmark="worldStore.setFocusedLandmark"
          @open-2d-map="worldStore.setPrefer2DFallback(true)"
        />
      </section>

      <!-- Full-bleed Rounded Deep Emerald Feature Block (Alternating Rhythm) -->
      <section id="readiness" class="hv-emerald-band" aria-labelledby="readiness-heading">
        <div class="hv-band-header">
          <span class="hv-band-eyebrow">VILLAGE STATUS &amp; COMFORT</span>
          <h2 id="readiness-heading" class="hv-band-title">
            Ready for a Smooth, Cozy Visit
          </h2>
          <p class="hv-band-subtitle">
            Everything in the village is open and synced to Philippine Time. Adjust visuals,
            sound, and motion anytime to feel right at home.
          </p>
        </div>

        <div class="hv-emerald-grid">
          <!-- Translucent Dark Emerald Glass Card (Live Village Status) -->
          <article class="hv-card-glass">
            <div class="hv-card-head">
              <span class="hv-card-kicker">LIVE VILLAGE STATUS</span>
              <h3 class="hv-card-title hv-card-title--light">Village Clock &amp; Connection</h3>
            </div>

            <div v-if="worldStore.loading" class="hv-state-dark" role="status" aria-live="polite">
              Connecting to the Christmas Village…
            </div>

            <div
              v-else-if="worldStore.errorMessage"
              class="hv-state-dark hv-state-dark--error"
              role="alert"
            >
              <p>We could not connect to the village right now. Please try again in a moment.</p>
              <button type="button" class="hv-pill-btn hv-pill-btn--light" @click="reloadConfig">
                <RefreshCw :size="15" aria-hidden="true" />
                <span>Try Again</span>
              </button>
            </div>

            <ul v-else-if="worldStore.config && worldStore.health" class="hv-check-list">
              <li>
                <span class="hv-check-icon"><Check :size="14" aria-hidden="true" /></span>
                <div>
                  <span class="hv-check-label">Village Status</span>
                  <strong class="hv-check-value">
                    {{ worldStore.health.status === 'ok' ? 'Online & Ready' : 'Refreshing…' }}
                  </strong>
                </div>
              </li>
              <li>
                <span class="hv-check-icon"><Check :size="14" aria-hidden="true" /></span>
                <div>
                  <span class="hv-check-label">Current Philippine Time</span>
                  <strong class="hv-check-value">
                    {{ formatFriendlyManilaTime(worldStore.health.server_time_manila) }}
                  </strong>
                </div>
              </li>
              <li>
                <span class="hv-check-icon"><Check :size="14" aria-hidden="true" /></span>
                <div>
                  <span class="hv-check-label">New Year Celebration</span>
                  <strong class="hv-check-value">
                    {{ formatFriendlyManilaTime(worldStore.config.new_year_target_iso) }} (Philippine Time)
                  </strong>
                </div>
              </li>
              <li>
                <span class="hv-check-icon"><Check :size="14" aria-hidden="true" /></span>
                <div>
                  <span class="hv-check-label">Your Device View</span>
                  <strong class="hv-check-value">
                    {{
                      worldStore.webgl.supported
                        ? `3D Village Ready (Suggested: ${QUALITY_LABELS[worldStore.webgl.recommendedPreset]})`
                        : 'Cozy 2D Village Map Mode'
                    }}
                  </strong>
                </div>
              </li>
            </ul>

            <div v-else class="hv-state-dark">Getting village details ready…</div>
          </article>

          <!-- High-Contrast Solid White Card (Visitor Comfort) -->
          <article id="comfort" class="hv-card-white">
            <div class="hv-card-head">
              <div class="hv-card-head-row">
                <span class="hv-card-kicker hv-card-kicker--green">YOUR COMFORT</span>
                <span class="hv-loved-badge">SAVED HERE</span>
              </div>
              <h3 class="hv-card-title">Customize Your Visit</h3>
              <p class="hv-card-desc">
                Choose the visual quality, winter sounds, and motion feel that work best for you.
              </p>
            </div>

            <div class="hv-control-group">
              <span id="quality-label" class="hv-control-label">Visual Quality</span>
              <div class="hv-segmented" role="group" aria-labelledby="quality-label">
                <button
                  v-for="preset in QUALITY_PRESETS"
                  :key="preset"
                  type="button"
                  class="hv-seg-btn"
                  :class="{ 'hv-seg-btn--active': worldStore.qualityPreset === preset }"
                  :aria-pressed="worldStore.qualityPreset === preset"
                  @click="onSelectQuality(preset)"
                >
                  {{ QUALITY_LABELS[preset] }}
                </button>
              </div>
            </div>

            <div class="hv-toggle-stack">
              <button
                type="button"
                class="hv-toggle-btn"
                :class="{ 'hv-toggle-btn--on': worldStore.audioEnabled }"
                :aria-pressed="worldStore.audioEnabled"
                @click="worldStore.setAudioEnabled(!worldStore.audioEnabled)"
              >
                <Volume2 v-if="worldStore.audioEnabled" :size="17" aria-hidden="true" />
                <VolumeX v-else :size="17" aria-hidden="true" />
                <span>
                  {{ worldStore.audioEnabled ? 'Winter Sounds: On' : 'Winter Sounds: Off' }}
                </span>
              </button>

              <button
                type="button"
                class="hv-toggle-btn"
                :class="{ 'hv-toggle-btn--on': worldStore.reducedMotion }"
                :aria-pressed="worldStore.reducedMotion"
                @click="worldStore.setReducedMotion(!worldStore.reducedMotion)"
              >
                <ShieldCheck :size="17" aria-hidden="true" />
                <span>
                  {{ worldStore.reducedMotion ? 'Gentle Motion: On' : 'Gentle Motion: Off' }}
                </span>
              </button>
            </div>

            <p class="hv-card-footnote">
              Saved only on this device. No account or sign-up needed.
            </p>
          </article>
        </div>
      </section>

      <!-- Editorial Destination Directory on Warm Cream with Hairline Rules & Vermilion Icon Badges -->
      <section id="destinations" class="hv-section" aria-labelledby="destinations-heading">
        <div class="hv-section-intro">
          <h2 id="destinations-heading" class="hv-section-title">Eight Village Destinations</h2>
          <p class="hv-section-lead">
            Every landmark across the village holds a distinct seasonal experience — walk there in
            3D or visit directly from the accessible 2D map.
          </p>
        </div>

        <ul v-if="worldStore.config?.destinations.length" class="hv-editorial-list">
          <li
            v-for="dest in worldStore.config.destinations"
            :key="dest.id"
            class="hv-editorial-row"
          >
            <div class="hv-row-left">
              <span class="hv-icon-chip" aria-hidden="true">
                <component :is="destinationIcons[dest.id]" :size="20" />
              </span>
              <div class="hv-row-copy">
                <h3 class="hv-row-title">{{ dest.name }}</h3>
                <p class="hv-row-tagline">{{ dest.tagline }}</p>
              </div>
            </div>
            <div class="hv-row-actions">
              <button
                type="button"
                class="hv-focus-link"
                @click="focusDestinationInWorld(dest.id)"
              >
                View in Village
              </button>
              <span
                v-if="dest.status !== 'available'"
                class="hv-status-pill"
                :class="`hv-status-pill--${dest.status}`"
              >
                {{ formatStatusLabel(dest.status) }}
              </span>
            </div>
          </li>
        </ul>

        <p v-else-if="!worldStore.loading" class="hv-empty-note">
          Village destinations will appear as soon as the connection is ready.
        </p>
      </section>

      <!-- Uppercase Evergreen Marquee Ticker (controlled cleanly by Gentle Motion preference) -->
      <section class="hv-marquee-wrap" aria-label="HolidayVerse destinations ticker">
        <div
          class="hv-marquee-track"
          :class="{ 'hv-marquee-track--static': worldStore.reducedMotion }"
        >
          <div class="hv-marquee-group">
            <span
              v-for="label in marqueeDestinations"
              :key="`a-${label}`"
              class="hv-marquee-item"
            >
              <span>{{ label }}</span>
              <span class="hv-marquee-star" aria-hidden="true">*</span>
            </span>
          </div>
          <div v-if="!worldStore.reducedMotion" class="hv-marquee-group" aria-hidden="true">
            <span
              v-for="label in marqueeDestinations"
              :key="`b-${label}`"
              class="hv-marquee-item"
            >
              <span>{{ label }}</span>
              <span class="hv-marquee-star" aria-hidden="true">*</span>
            </span>
          </div>
        </div>
      </section>

      <!-- Rounded Dark-Emerald Spotlight Banner for the Centerpiece: Letters You Needed -->
      <section id="letters" class="hv-spotlight" aria-labelledby="letters-heading">
        <div class="hv-spotlight-mark" aria-hidden="true">“</div>
        <h2 id="letters-heading" class="hv-spotlight-title">
          The Letter House — <em>Letters You Needed</em>
        </h2>
        <p class="hv-spotlight-body">
          At the heart of the village sits a quiet wooden desk with wax-sealed envelopes across
          eight heartfelt themes — from <em>For the Tired</em> and <em>For the Overthinkers</em>
          to <em>New Beginnings</em>. Step inside, break the seal, and read at your own pace.
        </p>
        <div class="hv-spotlight-meta">
          <span>Open Now · Visit The Letter House above to open a letter</span>
        </div>
      </section>
    </main>

    <footer class="hv-footer">
      <div class="hv-footer-brand">
        <HvBrandMark :size="28" />
        <span class="hv-wordmark-text">
          <span class="hv-wordmark-serif">HolidayVerse 2026</span>
        </span>
      </div>
      <p class="hv-footer-note">
        Made with warmth for the 2026 Christmas &amp; New Year Season · Philippine Time
      </p>
    </footer>
  </div>
</template>

<style scoped>
.hv-page {
  min-height: 100vh;
  overflow-x: clip;
  background-color: var(--hv-bg-cream);
  color: var(--hv-ink-body);
}

/* Navigation */
.hv-nav-wrap {
  position: sticky;
  top: 0;
  z-index: 20;
  background: rgba(248, 245, 241, 0.94);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid rgba(228, 228, 228, 0.7);
  transform: translateZ(0);
}

.hv-nav {
  max-width: var(--hv-container-max);
  margin: 0 auto;
  padding: 0.95rem max(var(--hv-space-4), env(safe-area-inset-left)) 0.95rem
    max(var(--hv-space-4), env(safe-area-inset-right));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--hv-space-3);
}

.hv-wordmark {
  display: inline-flex;
  align-items: center;
  gap: clamp(0.4rem, 1.4vw, 0.55rem);
  min-width: 0;
  color: var(--hv-ink-primary);
  text-decoration: none;
}

.hv-wordmark:hover {
  text-decoration: none;
}

.hv-wordmark-text {
  display: inline-flex;
  align-items: baseline;
  gap: 0.16rem;
  min-width: 0;
}

.hv-wordmark-serif {
  font-family: var(--hv-font-editorial);
  font-size: clamp(1.38rem, 4.3vw, 1.9rem);
  line-height: 1;
  color: var(--hv-ink-primary);
  letter-spacing: -0.01em;
  white-space: nowrap;
}

.hv-nav-links {
  display: flex;
  align-items: center;
  gap: var(--hv-space-5);
}

.hv-nav-links a {
  color: var(--hv-ink-body);
  font-size: 0.95rem;
  font-weight: 500;
}

.hv-nav-links a:hover {
  color: var(--hv-brand-green);
}

.hv-nav-actions {
  display: flex;
  align-items: center;
  gap: var(--hv-space-4);
}

.hv-nav-tag {
  font-size: var(--hv-text-xs);
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--hv-ink-primary);
}

/* Pill Buttons */
.hv-pill-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  min-height: var(--hv-touch-min);
  padding: 0.7rem 1.45rem;
  border-radius: var(--hv-radius-pill);
  font-weight: 600;
  font-size: 0.95rem;
  line-height: 1.2;
  white-space: nowrap;
  text-align: center;
  flex-shrink: 0;
  border: 1px solid transparent;
  text-decoration: none;
  transition:
    background-color var(--hv-duration-fast) var(--hv-ease-out),
    transform var(--hv-duration-fast) var(--hv-ease-out),
    border-color var(--hv-duration-fast) var(--hv-ease-out);
}

.hv-pill-btn:hover {
  text-decoration: none;
}

.hv-pill-btn--primary {
  background-color: var(--hv-brand-green);
  color: var(--hv-ink-on-brand);
}

.hv-pill-btn--primary:hover {
  background-color: var(--hv-brand-green-hover);
}

.hv-pill-btn--outline {
  background-color: transparent;
  color: var(--hv-ink-primary);
  border-color: var(--hv-border-ink);
}

.hv-pill-btn--outline:hover {
  background-color: rgba(26, 26, 26, 0.05);
}

.hv-pill-btn--light {
  background-color: var(--hv-bg-white);
  color: var(--hv-brand-green);
}

/* Main Container */
.hv-main {
  max-width: var(--hv-container-max);
  margin: 0 auto;
  padding: clamp(1.5rem, 4.5vw, 3rem) clamp(1rem, 4vw, 1.5rem) clamp(2.75rem, 6vw, 4.5rem);
  display: flex;
  flex-direction: column;
  gap: clamp(2.5rem, 6vw, 4.5rem);
}

/* Split Hero */
.hv-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(260px, 0.85fr);
  align-items: center;
  gap: clamp(1.75rem, 4.5vw, 3rem);
  padding-top: clamp(0.25rem, 1.5vw, 1rem);
}

.hv-hero-copy {
  display: flex;
  flex-direction: column;
  gap: clamp(0.85rem, 2.2vw, 1.15rem);
  min-width: 0;
}

.hv-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  width: fit-content;
  max-width: 100%;
  padding: 0.38rem 0.85rem;
  border-radius: var(--hv-radius-pill);
  background: var(--hv-surface-cream-pill);
  color: var(--hv-brand-green);
  font-size: clamp(0.76rem, 3.2vw, 0.875rem);
  font-weight: 600;
}

.hv-hero-title {
  font-size: clamp(2.15rem, 8.6vw, 4rem);
  font-weight: 500;
  color: var(--hv-brand-green);
  letter-spacing: -0.035em;
  line-height: 1.06;
}

.hv-hero-lead {
  font-size: var(--hv-text-lead);
  line-height: 1.5;
  color: var(--hv-ink-body);
  max-width: 560px;
}

.hv-hero-lead em {
  font-family: var(--hv-font-editorial);
  font-style: italic;
  font-size: 1.18em;
  color: var(--hv-ink-primary);
}

.hv-hero-ctas {
  display: flex;
  flex-wrap: wrap;
  gap: var(--hv-space-3);
  padding-top: var(--hv-space-2);
}

/* Animated 3D Hero Sculpture Stage */
.hv-hero-visual {
  display: flex;
  justify-content: center;
  align-items: center;
}

/* Fallback Banner */
.hv-fallback-banner {
  display: flex;
  align-items: center;
  gap: var(--hv-space-3);
  padding: var(--hv-space-4) var(--hv-space-5);
  border-radius: var(--hv-radius-md);
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  box-shadow: var(--hv-shadow-card);
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-primary);
}

/* Deep Emerald Rounded Band */
.hv-emerald-band {
  background:
    radial-gradient(circle at 18% 12%, rgba(0, 184, 101, 0.22), transparent 46%),
    radial-gradient(circle at 86% 88%, rgba(0, 96, 52, 0.4), transparent 52%),
    linear-gradient(145deg, var(--hv-bg-emerald-deep) 0%, var(--hv-bg-emerald-mid) 100%);
  color: var(--hv-ink-on-dark);
  border-radius: clamp(22px, 4vw, var(--hv-radius-xl));
  padding: clamp(1.35rem, 4.5vw, 3.75rem);
  display: flex;
  flex-direction: column;
  gap: clamp(1.25rem, 3.5vw, 2rem);
  box-shadow: var(--hv-shadow-elevated);
}

.hv-band-header {
  max-width: 680px;
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-3);
}

.hv-band-eyebrow {
  font-size: var(--hv-text-xs);
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--hv-brand-emerald-bright);
}

.hv-band-title {
  color: var(--hv-ink-on-dark);
  font-size: var(--hv-text-section);
  letter-spacing: -0.025em;
}

.hv-band-subtitle {
  color: var(--hv-ink-on-dark-muted);
  font-size: var(--hv-text-base);
}

.hv-emerald-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr));
  gap: clamp(1rem, 3vw, 1.5rem);
  align-items: stretch;
}

/* Dark Glass Card vs High-Contrast White Card */
.hv-card-glass {
  background: var(--hv-surface-dark-glass);
  border: 1px solid var(--hv-border-on-dark);
  border-radius: clamp(20px, 3.5vw, var(--hv-radius-lg));
  padding: clamp(1.2rem, 3.5vw, 2rem);
  backdrop-filter: blur(10px);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-5);
  min-width: 0;
}

.hv-card-white {
  background: var(--hv-bg-white);
  color: var(--hv-ink-body);
  border-radius: clamp(20px, 3.5vw, var(--hv-radius-lg));
  padding: clamp(1.2rem, 3.5vw, 2rem);
  box-shadow: var(--hv-shadow-card);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-4);
  min-width: 0;
}

.hv-card-head {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.hv-card-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--hv-space-2);
}

.hv-card-kicker {
  font-size: var(--hv-text-xs);
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--hv-brand-emerald-bright);
}

.hv-card-kicker--green {
  color: var(--hv-brand-green);
}

.hv-loved-badge {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  padding: 0.25rem 0.65rem;
  border-radius: var(--hv-radius-pill);
  background: var(--hv-accent-vermilion-soft);
  color: var(--hv-accent-vermilion);
}

.hv-card-title {
  font-size: var(--hv-text-card);
  color: var(--hv-brand-green);
  letter-spacing: -0.03em;
}

.hv-card-title--light {
  color: var(--hv-ink-on-dark);
}

.hv-card-desc {
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-secondary);
}

.hv-check-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-4);
}

.hv-check-list li {
  display: flex;
  align-items: flex-start;
  gap: var(--hv-space-3);
  padding-bottom: var(--hv-space-3);
  border-bottom: 1px solid var(--hv-border-on-dark);
}

.hv-check-list li:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.hv-check-icon {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  margin-top: 2px;
  border-radius: 50%;
  background: rgba(0, 184, 101, 0.2);
  color: var(--hv-brand-emerald-bright);
  display: grid;
  place-items: center;
}

.hv-check-label {
  display: block;
  font-size: var(--hv-text-xs);
  color: var(--hv-ink-on-dark-muted);
}

.hv-check-value {
  display: block;
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-on-dark);
  font-weight: 600;
  word-break: break-word;
}

.hv-mono {
  font-family: var(--hv-font-mono);
}

.hv-state-dark {
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-on-dark-muted);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-3);
}

.hv-state-dark--error {
  color: var(--hv-status-error-on-dark);
}

/* Controls Inside White Card */
.hv-control-group {
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-2);
}

.hv-control-label {
  font-size: var(--hv-text-sm);
  font-weight: 600;
  color: var(--hv-ink-primary);
}

.hv-segmented {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--hv-space-2);
  padding: 4px;
  border-radius: var(--hv-radius-pill);
  background: var(--hv-bg-cream);
  border: 1px solid var(--hv-border-light);
}

.hv-seg-btn {
  border: none;
  border-radius: var(--hv-radius-pill);
  background: transparent;
  color: var(--hv-ink-body);
  font-size: clamp(0.78rem, 3vw, 0.875rem);
  font-weight: 600;
  min-height: 40px;
  padding: 0.4rem 0.45rem;
  white-space: nowrap;
  transition: background-color var(--hv-duration-fast) var(--hv-ease-out);
}

.hv-seg-btn--active {
  background: var(--hv-brand-green);
  color: var(--hv-ink-on-brand);
}

.hv-toggle-stack {
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-2);
}

.hv-toggle-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  width: 100%;
  padding: 0.7rem 1.1rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-cream);
  color: var(--hv-ink-primary);
  font-size: var(--hv-text-sm);
  font-weight: 600;
  text-align: left;
  transition:
    background-color var(--hv-duration-fast) var(--hv-ease-out),
    border-color var(--hv-duration-fast) var(--hv-ease-out);
}

.hv-toggle-btn--on {
  background: var(--hv-brand-green);
  border-color: var(--hv-brand-green);
  color: var(--hv-ink-on-brand);
}

.hv-card-footnote {
  margin-top: auto;
  font-size: var(--hv-text-xs);
  color: var(--hv-ink-muted);
}

/* Editorial Destination List on Cream */
.hv-section {
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-5);
}

.hv-section-intro {
  max-width: 680px;
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-2);
}

.hv-section-title {
  font-size: var(--hv-text-section);
  color: var(--hv-brand-green);
}

.hv-section-lead {
  font-size: var(--hv-text-base);
  color: var(--hv-ink-body);
}

.hv-editorial-list {
  list-style: none;
  margin: 0;
  padding: 0;
  border-top: 1px solid var(--hv-border-light);
}

.hv-editorial-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--hv-space-4);
  padding: var(--hv-space-5) 0;
  border-bottom: 1px solid var(--hv-border-light);
}

.hv-row-left {
  display: flex;
  align-items: center;
  gap: var(--hv-space-4);
  min-width: 0;
}

.hv-icon-chip {
  flex-shrink: 0;
  width: 46px;
  height: 46px;
  border-radius: 14px;
  background: var(--hv-accent-vermilion);
  color: var(--hv-ink-on-brand);
  display: grid;
  place-items: center;
  box-shadow: 0 8px 18px rgba(255, 67, 16, 0.22);
}

.hv-icon-chip--sm {
  width: 36px;
  height: 36px;
  border-radius: 10px;
}

.hv-row-copy {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.hv-row-title {
  font-size: clamp(1.3rem, 2.2vw, 1.85rem);
  color: var(--hv-brand-green);
  letter-spacing: -0.025em;
}

.hv-row-tagline {
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-secondary);
}

.hv-row-actions {
  display: flex;
  align-items: center;
  gap: var(--hv-space-3);
  flex-shrink: 0;
}

.hv-focus-link {
  min-height: 40px;
  padding: 0.4rem 1rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid var(--hv-brand-green);
  background: transparent;
  color: var(--hv-brand-green);
  font-size: var(--hv-text-xs);
  font-weight: 600;
  white-space: nowrap;
}

.hv-focus-link:hover {
  background: var(--hv-brand-green);
  color: var(--hv-ink-on-brand);
}

.hv-status-pill {
  flex-shrink: 0;
  font-size: var(--hv-text-xs);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  padding: 0.35rem 0.85rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-white);
  color: var(--hv-ink-muted);
}

.hv-status-pill--available {
  border-color: var(--hv-brand-green);
  color: var(--hv-brand-green);
}

.hv-status-pill--preview {
  border-color: var(--hv-accent-vermilion);
  color: var(--hv-accent-vermilion);
}

.hv-empty-note {
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-muted);
}

/* Marquee Strip */
.hv-marquee-wrap {
  position: relative;
  overflow: hidden;
  padding: var(--hv-space-4) 0;
  border-top: 1px solid var(--hv-border-light);
  border-bottom: 1px solid var(--hv-border-light);
}

.hv-marquee-wrap::before,
.hv-marquee-wrap::after {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  width: clamp(24px, 5vw, 64px);
  z-index: 2;
  pointer-events: none;
}

.hv-marquee-wrap::before {
  left: 0;
  background: linear-gradient(90deg, var(--hv-bg-cream) 0%, rgba(248, 245, 241, 0) 100%);
}

.hv-marquee-wrap::after {
  right: 0;
  background: linear-gradient(270deg, var(--hv-bg-cream) 0%, rgba(248, 245, 241, 0) 100%);
}

.hv-marquee-track {
  display: flex;
  align-items: center;
  width: max-content;
  will-change: transform;
  animation: hv-marquee 32s linear infinite;
}

.hv-marquee-wrap:hover .hv-marquee-track:not(.hv-marquee-track--static) {
  animation-play-state: paused;
}

.hv-marquee-group {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: var(--hv-space-5);
  padding-right: var(--hv-space-5);
}

.hv-marquee-track--static {
  animation: none;
  width: 100%;
  justify-content: center;
}

.hv-marquee-track--static .hv-marquee-group {
  flex-shrink: 1;
  width: 100%;
  flex-wrap: wrap;
  justify-content: center;
  padding-right: 0;
  row-gap: var(--hv-space-3);
}

@keyframes hv-marquee {
  from {
    transform: translate3d(0, 0, 0);
  }
  to {
    transform: translate3d(-50%, 0, 0);
  }
}

.hv-marquee-item {
  display: inline-flex;
  align-items: center;
  gap: var(--hv-space-5);
  font-family: var(--hv-font-display);
  font-size: clamp(1.35rem, 2.8vw, 2.25rem);
  font-weight: 500;
  letter-spacing: -0.02em;
  color: var(--hv-brand-green);
  white-space: nowrap;
}

.hv-marquee-star {
  color: var(--hv-accent-vermilion);
}

/* Spotlight Card (Mirrors Rounded Dark-Emerald Testimonial Banner) */
.hv-spotlight {
  background:
    radial-gradient(circle at 80% 20%, rgba(0, 184, 101, 0.2), transparent 48%),
    linear-gradient(155deg, var(--hv-bg-emerald-deep) 0%, var(--hv-bg-emerald-mid) 100%);
  color: var(--hv-ink-on-dark);
  border-radius: clamp(22px, 4vw, var(--hv-radius-xl));
  padding: clamp(1.5rem, 5vw, 4rem);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-4);
  box-shadow: var(--hv-shadow-elevated);
}

.hv-spotlight-mark {
  font-family: var(--hv-font-editorial);
  font-size: 4.5rem;
  line-height: 0.65;
  color: var(--hv-accent-vermilion);
}

.hv-spotlight-title {
  color: var(--hv-ink-on-dark);
  font-size: clamp(1.85rem, 3.4vw, 2.75rem);
}

.hv-spotlight-title em {
  font-family: var(--hv-font-editorial);
  font-style: italic;
  font-weight: 400;
}

.hv-spotlight-body {
  max-width: 720px;
  font-size: var(--hv-text-lead);
  line-height: 1.55;
  color: var(--hv-ink-on-dark-muted);
}

.hv-spotlight-meta {
  font-size: var(--hv-text-xs);
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--hv-brand-emerald-bright);
}

/* Footer */
.hv-footer {
  max-width: var(--hv-container-max);
  margin: 0 auto;
  padding: var(--hv-space-5) clamp(1rem, 4vw, 1.5rem)
    max(var(--hv-space-7), env(safe-area-inset-bottom));
  border-top: 1px solid var(--hv-border-light);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--hv-space-3);
}

.hv-footer-brand {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
}

.hv-footer-note {
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-muted);
}

/* Mobile GPU Scroll Optimization: remove per-frame backdrop blur & skip offscreen layout/paint */
.hv-emerald-band,
.hv-section,
.hv-spotlight {
  content-visibility: auto;
  contain-intrinsic-size: auto 520px;
}

.hv-world-section,
.hv-emerald-band,
.hv-section,
.hv-spotlight {
  scroll-margin-top: 5.25rem;
}

@media (max-width: 900px), (hover: none) and (pointer: coarse) {
  .hv-nav-wrap {
    background: rgba(248, 245, 241, 0.98);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }

  .hv-card-glass {
    background: rgba(9, 54, 34, 0.88);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }

  .hv-emerald-band,
  .hv-spotlight {
    box-shadow: 0 12px 28px rgba(3, 40, 23, 0.14);
  }
}

/* Responsive Breakpoints (Tablets, Phones & Compact Screens) */
@media (max-width: 960px) {
  .hv-nav-links,
  .hv-nav-tag {
    display: none;
  }

  .hv-hero {
    grid-template-columns: 1fr;
    gap: var(--hv-space-5);
  }

  .hv-hero-visual {
    width: 100%;
    max-width: min(330px, 78vw);
    margin: 0 auto;
  }

  .hv-editorial-row {
    flex-direction: column;
    align-items: flex-start;
  }
}

@media (max-width: 640px) {
  .hv-nav {
    padding: 0.78rem max(1rem, env(safe-area-inset-left)) 0.78rem
      max(1rem, env(safe-area-inset-right));
    gap: 0.65rem;
  }

  .hv-nav :deep(.hv-brand-mark) {
    width: 30px;
    height: 30px;
  }

  .hv-nav-cta {
    min-height: 40px;
    padding: 0.5rem 0.95rem;
    font-size: 0.84rem;
  }

  .hv-hero-ctas {
    flex-direction: column;
    align-items: stretch;
    width: 100%;
    gap: 0.7rem;
  }

  .hv-hero-ctas .hv-pill-btn {
    width: 100%;
    min-height: 48px;
    padding: 0.75rem 1.25rem;
    font-size: 0.94rem;
  }

  .hv-toggle-btn {
    border-radius: 18px;
    padding: 0.7rem 0.95rem;
    line-height: 1.35;
  }

  .hv-row-actions {
    width: 100%;
    flex-wrap: wrap;
    padding-left: 3.85rem;
  }

  .hv-footer {
    flex-direction: column;
    align-items: flex-start;
  }
}

@media (max-width: 420px) {
  .hv-nav :deep(.hv-brand-mark) {
    width: 28px;
    height: 28px;
  }

  .hv-nav-cta {
    padding: 0.46rem 0.85rem;
    font-size: 0.8rem;
  }

  .hv-row-actions {
    padding-left: 0;
  }
}

@media (max-width: 350px) {
  .hv-nav-cta-extra {
    display: none;
  }
}
</style>
