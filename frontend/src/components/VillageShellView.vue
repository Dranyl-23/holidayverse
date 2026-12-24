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
import VillageWorldViewport from '@/components/VillageWorldViewport.vue';
import Fallback2DVillageView from '@/features/fallback2d/Fallback2DVillageView.vue';

const worldStore = useWorldStore();
const abortController = ref<AbortController | null>(null);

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
    <!-- Single-row uncluttered navigation on warm cream -->
    <header class="hv-nav-wrap">
      <nav class="hv-nav" aria-label="Primary navigation">
        <a href="#top" class="hv-wordmark">
          <span class="hv-wordmark-serif">HolidayVerse</span>
          <span class="hv-asterisk" aria-hidden="true">*</span>
        </a>

        <div class="hv-nav-links">
          <a href="#village-world">3D Village</a>
          <a href="#readiness">Readiness</a>
          <a href="#destinations">Destinations</a>
          <a href="#letters">Letter House</a>
        </div>

        <div class="hv-nav-actions">
          <span class="hv-nav-tag">2026 EDITION</span>
          <a href="#village-world" class="hv-pill-btn hv-pill-btn--primary">
            <span>Enter 3D Village</span>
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
            <span>Phase 5 Live · All 8 Village Destinations Open</span>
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

        <!-- Tactile Vermilion & Frosted Glass Sculptural Emblem (3D Canvas enters here in Phase 2) -->
        <div class="hv-hero-visual" aria-hidden="true">
          <div class="hv-emblem-stage">
            <div class="hv-glass-ribbon hv-glass-ribbon--back" />
            <svg class="hv-star-emblem" viewBox="0 0 240 240" fill="none">
              <defs>
                <linearGradient id="vermilionGloss" x1="20%" y1="10%" x2="85%" y2="90%">
                  <stop offset="0%" stop-color="#ff7448" />
                  <stop offset="48%" stop-color="#ff4310" />
                  <stop offset="100%" stop-color="#c92900" />
                </linearGradient>
                <linearGradient id="glassHighlight" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#ffffff" stop-opacity="0.65" />
                  <stop offset="55%" stop-color="#ffffff" stop-opacity="0.08" />
                  <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
                </linearGradient>
              </defs>
              <!-- Sculptural split holiday asterisk / north-star mark -->
              <g>
                <rect
                  x="98"
                  y="18"
                  width="44"
                  height="204"
                  rx="22"
                  fill="url(#vermilionGloss)"
                />
                <rect
                  x="98"
                  y="18"
                  width="44"
                  height="204"
                  rx="22"
                  fill="url(#vermilionGloss)"
                  transform="rotate(60 120 120)"
                />
                <rect
                  x="98"
                  y="18"
                  width="44"
                  height="204"
                  rx="22"
                  fill="url(#vermilionGloss)"
                  transform="rotate(120 120 120)"
                />
                <circle cx="120" cy="120" r="24" fill="#f8f5f1" />
                <rect
                  x="104"
                  y="24"
                  width="14"
                  height="86"
                  rx="7"
                  fill="url(#glassHighlight)"
                />
              </g>
            </svg>
            <div class="hv-glass-card-float">
              <span class="hv-float-dot" />
              <span>All 8 Christmas &amp; New Year Destinations Live</span>
            </div>
          </div>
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
          <span class="hv-band-eyebrow">LIVE SYSTEM FOUNDATION</span>
          <h2 id="readiness-heading" class="hv-band-title">
            Engineered for Smooth Exploration &amp; Calm Performance
          </h2>
          <p class="hv-band-subtitle">
            Verified live against the Laravel API, MySQL/MariaDB persistence layer, and your
            device's WebGL capability profile.
          </p>
        </div>

        <div class="hv-emerald-grid">
          <!-- Translucent Dark Emerald Glass Card (Server & World Status) -->
          <article class="hv-card-glass">
            <div class="hv-card-head">
              <span class="hv-card-kicker">BACKEND &amp; RUNTIME</span>
              <h3 class="hv-card-title hv-card-title--light">World &amp; Server Readiness</h3>
            </div>

            <div v-if="worldStore.loading" class="hv-state-dark" role="status" aria-live="polite">
              Connecting to HolidayVerse API and verifying world configuration…
            </div>

            <div
              v-else-if="worldStore.errorMessage"
              class="hv-state-dark hv-state-dark--error"
              role="alert"
            >
              <p>{{ worldStore.errorMessage }}</p>
              <button type="button" class="hv-pill-btn hv-pill-btn--light" @click="reloadConfig">
                <RefreshCw :size="15" aria-hidden="true" />
                <span>Retry Connection</span>
              </button>
            </div>

            <ul v-else-if="worldStore.config && worldStore.health" class="hv-check-list">
              <li>
                <span class="hv-check-icon"><Check :size="14" aria-hidden="true" /></span>
                <div>
                  <span class="hv-check-label">API &amp; Database</span>
                  <strong class="hv-check-value">
                    {{ worldStore.health.status.toUpperCase() }} · DB {{ worldStore.health.database }}
                  </strong>
                </div>
              </li>
              <li>
                <span class="hv-check-icon"><Check :size="14" aria-hidden="true" /></span>
                <div>
                  <span class="hv-check-label">
                    Authoritative Time ({{ worldStore.config.timezone }})
                  </span>
                  <strong class="hv-check-value hv-mono">
                    {{ worldStore.health.server_time_manila }}
                  </strong>
                </div>
              </li>
              <li>
                <span class="hv-check-icon"><Check :size="14" aria-hidden="true" /></span>
                <div>
                  <span class="hv-check-label">New Year Countdown Target</span>
                  <strong class="hv-check-value hv-mono">
                    {{ worldStore.config.new_year_target_iso }}
                  </strong>
                </div>
              </li>
              <li>
                <span class="hv-check-icon"><Check :size="14" aria-hidden="true" /></span>
                <div>
                  <span class="hv-check-label">Graphics Capability</span>
                  <strong class="hv-check-value">
                    {{
                      worldStore.webgl.supported
                        ? `${worldStore.webgl.version.toUpperCase()} (Recommended: ${worldStore.webgl.recommendedPreset})`
                        : '2D Accessible Fallback'
                    }}
                  </strong>
                </div>
              </li>
            </ul>

            <div v-else class="hv-state-dark">No world configuration loaded yet.</div>
          </article>

          <!-- High-Contrast Solid White Card (Visitor Comfort & Quality — mirrors Pro card contrast) -->
          <article id="comfort" class="hv-card-white">
            <div class="hv-card-head">
              <div class="hv-card-head-row">
                <span class="hv-card-kicker hv-card-kicker--green">PERSONAL PREFERENCES</span>
                <span class="hv-loved-badge">DEVICE-LOCAL</span>
              </div>
              <h3 class="hv-card-title">Visitor Comfort &amp; Quality</h3>
              <p class="hv-card-desc">
                Tune 3D fidelity, opt-in ambience, and motion comfort before entering the village.
              </p>
            </div>

            <div class="hv-control-group">
              <span id="quality-label" class="hv-control-label">Graphics Preset</span>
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
                  {{ preset.charAt(0).toUpperCase() + preset.slice(1) }}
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
                  {{ worldStore.audioEnabled ? 'Ambient Audio: Enabled' : 'Ambient Audio: Off (Opt-In)' }}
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
                  {{ worldStore.reducedMotion ? 'Reduced Motion: Enabled' : 'Reduced Motion: Off' }}
                </span>
              </button>
            </div>

            <p class="hv-card-footnote">
              Saved on this device only. No account or personal data is required to explore.
            </p>
          </article>
        </div>
      </section>

      <!-- Editorial Destination Directory on Warm Cream with Hairline Rules & Vermilion Icon Badges -->
      <section id="destinations" class="hv-section" aria-labelledby="destinations-heading">
        <div class="hv-section-intro">
          <h2 id="destinations-heading" class="hv-section-title">Eight Village Destinations</h2>
          <p class="hv-section-lead">
            Loaded live from Laravel. Every landmark has a deliberate emotional purpose and is now
            open across both the 3D village and accessible 2D map.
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
              <span class="hv-status-pill" :class="`hv-status-pill--${dest.status}`">
                {{ dest.status.replace('_', ' ') }}
              </span>
            </div>
          </li>
        </ul>

        <p v-else-if="!worldStore.loading" class="hv-empty-note">
          Destination directory will appear once the Laravel API connection succeeds.
        </p>
      </section>

      <!-- Uppercase Evergreen Marquee Ticker (paused automatically when reduced motion is enabled) -->
      <section class="hv-marquee-wrap" aria-label="HolidayVerse destinations ticker">
        <div
          class="hv-marquee-track"
          :class="{ 'hv-marquee-track--static': worldStore.reducedMotion }"
        >
          <span
            v-for="(label, idx) in [...marqueeDestinations, ...marqueeDestinations]"
            :key="`${label}-${idx}`"
            class="hv-marquee-item"
          >
            <span>{{ label }}</span>
            <span class="hv-marquee-star" aria-hidden="true">*</span>
          </span>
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
          eight curated categories — from <em>For the Tired</em> and <em>For the Overthinkers</em>
          to <em>New Beginnings</em>. Approach in 3D, unseal the envelope, and read in crisp,
          accessible editorial typography.
        </p>
        <div class="hv-spotlight-meta">
          <span>Centerpiece Now Live · Step inside The Letter House above to open a letter</span>
        </div>
      </section>
    </main>

    <footer class="hv-footer">
      <div class="hv-footer-brand">
        <span class="hv-wordmark-serif">HolidayVerse 2026</span>
        <span class="hv-asterisk" aria-hidden="true">*</span>
      </div>
      <p class="hv-footer-note">
        Vue 3 · TypeScript · Three.js · GSAP · Rapier 3D · Laravel · MySQL · Asia/Manila (UTC+8)
      </p>
    </footer>
  </div>
</template>

<style scoped>
.hv-page {
  min-height: 100vh;
  background-color: var(--hv-bg-cream);
  color: var(--hv-ink-body);
}

/* Navigation */
.hv-nav-wrap {
  position: sticky;
  top: 0;
  z-index: 20;
  background: rgba(248, 245, 241, 0.92);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid rgba(228, 228, 228, 0.7);
}

.hv-nav {
  max-width: var(--hv-container-max);
  margin: 0 auto;
  padding: 1rem var(--hv-space-5);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--hv-space-4);
}

.hv-wordmark {
  display: inline-flex;
  align-items: baseline;
  gap: 0.2rem;
  color: var(--hv-ink-primary);
  text-decoration: none;
}

.hv-wordmark:hover {
  text-decoration: none;
}

.hv-wordmark-serif {
  font-family: var(--hv-font-editorial);
  font-size: 1.9rem;
  line-height: 1;
  color: var(--hv-ink-primary);
  letter-spacing: -0.01em;
}

.hv-asterisk {
  color: var(--hv-accent-vermilion);
  font-family: var(--hv-font-display);
  font-weight: 700;
  font-size: 1.55rem;
  line-height: 1;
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
  padding: var(--hv-space-7) var(--hv-space-5) var(--hv-space-8);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-8);
}

/* Split Hero */
.hv-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(260px, 0.85fr);
  align-items: center;
  gap: var(--hv-space-7);
  padding-top: var(--hv-space-4);
}

.hv-hero-copy {
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-4);
}

.hv-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  width: fit-content;
  padding: 0.4rem 0.9rem;
  border-radius: var(--hv-radius-pill);
  background: var(--hv-surface-cream-pill);
  color: var(--hv-brand-green);
  font-size: var(--hv-text-sm);
  font-weight: 600;
}

.hv-hero-title {
  font-size: var(--hv-text-hero);
  font-weight: 500;
  color: var(--hv-brand-green);
  letter-spacing: -0.035em;
  line-height: 1.08;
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

/* Sculptural 3D-inspired Emblem Stage */
.hv-hero-visual {
  display: flex;
  justify-content: center;
}

.hv-emblem-stage {
  position: relative;
  width: min(360px, 100%);
  aspect-ratio: 1 / 1;
  display: grid;
  place-items: center;
}

.hv-glass-ribbon {
  position: absolute;
  inset: 12% 8%;
  border-radius: 42% 58% 60% 40% / 44% 42% 58% 56%;
  background: radial-gradient(
    circle at 30% 25%,
    rgba(255, 255, 255, 0.9),
    rgba(0, 96, 52, 0.08) 65%,
    rgba(255, 67, 16, 0.07) 100%
  );
  border: 1px solid rgba(255, 255, 255, 0.8);
  box-shadow: var(--hv-shadow-elevated);
}

.hv-star-emblem {
  position: relative;
  width: 72%;
  height: 72%;
  filter: drop-shadow(0 22px 34px rgba(255, 67, 16, 0.28));
}

.hv-glass-card-float {
  position: absolute;
  bottom: 4%;
  left: 50%;
  transform: translateX(-50%);
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  border-radius: var(--hv-radius-pill);
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid var(--hv-border-light);
  box-shadow: var(--hv-shadow-card);
  font-size: var(--hv-text-xs);
  font-weight: 600;
  color: var(--hv-ink-primary);
}

.hv-float-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--hv-brand-emerald-bright);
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
  border-radius: var(--hv-radius-xl);
  padding: clamp(2rem, 4.5vw, 3.75rem);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-6);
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
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: var(--hv-space-5);
  align-items: stretch;
}

/* Dark Glass Card vs High-Contrast White Card */
.hv-card-glass {
  background: var(--hv-surface-dark-glass);
  border: 1px solid var(--hv-border-on-dark);
  border-radius: var(--hv-radius-lg);
  padding: var(--hv-space-6);
  backdrop-filter: blur(10px);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-5);
}

.hv-card-white {
  background: var(--hv-bg-white);
  color: var(--hv-ink-body);
  border-radius: var(--hv-radius-lg);
  padding: var(--hv-space-6);
  box-shadow: var(--hv-shadow-card);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-4);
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
  font-size: var(--hv-text-sm);
  font-weight: 600;
  padding: 0.45rem 0.75rem;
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
  min-height: 36px;
  padding: 0.3rem 0.9rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid var(--hv-brand-green);
  background: transparent;
  color: var(--hv-brand-green);
  font-size: var(--hv-text-xs);
  font-weight: 600;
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
  overflow: hidden;
  padding: var(--hv-space-4) 0;
  border-top: 1px solid var(--hv-border-light);
  border-bottom: 1px solid var(--hv-border-light);
}

.hv-marquee-track {
  display: flex;
  align-items: center;
  gap: var(--hv-space-5);
  width: max-content;
  animation: hv-marquee 34s linear infinite;
}

.hv-marquee-track--static {
  animation: none;
  flex-wrap: wrap;
  width: auto;
  justify-content: center;
}

@media (prefers-reduced-motion: reduce) {
  .hv-marquee-track {
    animation: none;
    flex-wrap: wrap;
    width: auto;
    justify-content: center;
  }
}

@keyframes hv-marquee {
  from {
    transform: translateX(0);
  }
  to {
    transform: translateX(-50%);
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
  border-radius: var(--hv-radius-xl);
  padding: clamp(2.25rem, 5vw, 4rem);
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
  padding: var(--hv-space-6) var(--hv-space-5) var(--hv-space-7);
  border-top: 1px solid var(--hv-border-light);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--hv-space-3);
}

.hv-footer-brand {
  display: inline-flex;
  align-items: baseline;
  gap: 0.2rem;
}

.hv-footer-note {
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-muted);
}

/* Responsive */
@media (max-width: 900px) {
  .hv-nav-links,
  .hv-nav-tag {
    display: none;
  }

  .hv-hero {
    grid-template-columns: 1fr;
    gap: var(--hv-space-5);
  }

  .hv-emblem-stage {
    width: min(260px, 82%);
  }

  .hv-editorial-row {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
