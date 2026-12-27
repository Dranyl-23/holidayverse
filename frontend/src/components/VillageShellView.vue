<script setup lang="ts">
import { onMounted, ref } from 'vue';
import {
  ArrowRight,
  BookHeart,
  Check,
  Compass,
  Flame,
  Gift,
  HeartHandshake,
  MailOpen,
  Minus,
  Plus,
  RefreshCw,
  ShieldCheck,
  Star,
  Telescope,
  Trees,
  Volume2,
  VolumeX,
} from '@lucide/vue';
import { QUALITY_PRESETS, type DestinationId, type QualityPreset } from '@/contracts';
import { useWorldStore } from '@/app/stores/worldStore';
import HeroSculpture3D from '@/components/HeroSculpture3D.vue';
import HvBrandMark from '@/components/ui/HvBrandMark.vue';
import VillageWorldViewport from '@/components/VillageWorldViewport.vue';
import Fallback2DVillageView from '@/features/fallback2d/Fallback2DVillageView.vue';

const worldStore = useWorldStore();
const worldViewportRef = ref<InstanceType<typeof VillageWorldViewport> | null>(null);
const abortController = ref<AbortController | null>(null);
const openFaqIndex = ref<number | null>(0);

const QUALITY_LABELS: Record<QualityPreset, string> = {
  low: 'Simple',
  medium: 'Balanced',
  high: 'Best',
};

const FAQ_ITEMS: ReadonlyArray<{ q: string; a: string }> = [
  {
    q: 'Do I need an account or sign-up to explore HolidayVerse?',
    a: 'No registration is needed. Anyone can walk through the 3D Christmas Village, open or write a letter, hang out by the Cozy Cabin fireplace, make a wish, or watch the New Year countdown right away.',
  },
  {
    q: 'How do I walk around and rotate the camera on PC and mobile?',
    a: 'On PC, move with WASD or Arrow keys, hold Shift to run, drag anywhere with left- or right-click to rotate the camera, and press E near a doorway or bench. On mobile, use the bottom-left thumbstick to walk and swipe anywhere on the screen to look around.',
  },
  {
    q: 'Can I write my own letter or hang out with others in the village?',
    a: 'Yes! Inside The Letter House, switch to the Write a Letter tab to seal and publish your own note for fellow travelers. Inside The Cozy Cabin, you can pull up a seat, chat live by the fireplace, and share cozy reactions.',
  },
  {
    q: 'Are private wishes and time capsules actually kept private?',
    a: 'Yes. Private wishes and time capsules are never shown in public feeds or moderation queues. Each private entry generates a one-time access token stored only for you, and time capsules stay locked on the server until their unlock date arrives.',
  },
  {
    q: 'What if my device is older or prefers a simpler view?',
    a: 'You can lower Visual Quality to Simple, turn on Gentle Motion, or switch to the full Cozy 2D Village Map anytime — every destination and seasonal experience works smoothly in both 3D and 2D.',
  },
];

function toggleFaq(index: number): void {
  openFaqIndex.value = openFaqIndex.value === index ? null : index;
}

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

const stripLandmarks: ReadonlyArray<{ id: DestinationId; label: string }> = [
  { id: 'christmas-village', label: 'CHRISTMAS PLAZA' },
  { id: 'letter-house', label: 'THE LETTER HOUSE' },
  { id: 'cozy-cabin', label: 'COZY CABIN HANGOUT' },
  { id: 'wishing-garden', label: 'WISHING GARDEN' },
  { id: 'kindness-square', label: 'KINDNESS SQUARE' },
  { id: 'gift-workshop', label: 'MYSTERY GIFTS' },
  { id: 'memory-lane', label: 'MEMORY LANE' },
  { id: 'new-years-observatory', label: '2027 OBSERVATORY' },
];

const marqueeDestinations = [
  'CHRISTMAS VILLAGE',
  'THE LETTER HOUSE',
  'COZY CABIN',
  'WISHING GARDEN',
  'KINDNESS SQUARE',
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

function launchGameMode(): void {
  if (worldStore.isFallback2DMode || !worldViewportRef.value) {
    const el = document.getElementById('village-world');
    el?.scrollIntoView({ behavior: worldStore.reducedMotion ? 'auto' : 'smooth', block: 'center' });
    return;
  }
  void worldViewportRef.value.enterGameMode();
}

onMounted(() => {
  worldStore.initializePreferences();
  void reloadConfig();
});
</script>

<template>
  <div class="hv-page">
    <a href="#village-world" class="hv-skip-link">Skip to interactive village</a>

    <!-- 1. Top Navigation (DesignMind Exact Architecture: Left Serif Logo, Asymmetric Open Gap, Right Links + Edition + Solid Pill CTA) -->
    <header class="hv-nav-wrap">
      <nav class="hv-nav" aria-label="Primary navigation">
        <a href="#top" class="hv-wordmark">
          <HvBrandMark :size="34" />
          <span class="hv-wordmark-serif">HolidayVerse</span>
        </a>

        <div class="hv-nav-right">
          <div class="hv-nav-links">
            <a href="#village-world">3D Village</a>
            <a href="#destinations">Destinations</a>
            <a href="#letters">Letter House</a>
            <a href="#comfort">Comfort</a>
            <a href="#faqs">FAQs</a>
          </div>

          <span class="hv-nav-tag">2026 EDITION</span>

          <button
            type="button"
            class="hv-pill-btn hv-pill-btn--primary hv-nav-cta"
            @click="launchGameMode"
          >
            <span>Enter<span class="hv-nav-cta-extra"> Village</span></span>
          </button>
        </div>
      </nav>
    </header>

    <main id="top" class="hv-main">
      <!-- 2. Split 50/50 Editorial Hero on Warm Cream (Clean 2-line Display H1 + 2-line Lead + Single Primary Pill + Oversized 3D Glass Sculpture) -->
      <section class="hv-hero-band" aria-labelledby="hero-heading">
        <div class="hv-hero-ambient hv-hero-ambient--left" aria-hidden="true" />
        <div class="hv-hero-ambient hv-hero-ambient--right" aria-hidden="true" />

        <div class="hv-rail hv-hero">
          <div class="hv-hero-copy">
            <h1 id="hero-heading" class="hv-hero-title">
              Warmth Crafted.<br>
              Moments Kept.
            </h1>

            <p class="hv-hero-lead">
              Step into an explorable 3D Christmas &amp; New Year village built around
              <em>Letters You Needed</em>, Cozy Cabin hangouts, and glowing wishes — free to explore.
            </p>

            <div class="hv-hero-actions">
              <button
                type="button"
                class="hv-pill-btn hv-pill-btn--primary hv-pill-btn--lg"
                @click="launchGameMode"
              >
                <span>Explore Village</span>
              </button>
            </div>
          </div>

          <div class="hv-hero-visual">
            <HeroSculpture3D
              :reduced-motion="worldStore.reducedMotion"
              :webgl-supported="worldStore.webgl.supported"
            />
          </div>
        </div>
      </section>

      <!-- 3. Full-Bleed Pure White Landmark Strip (Mirrors DesignMind's Monochrome Client Bar Peeking Above the Fold) -->
      <section class="hv-logo-strip" aria-label="Quick jump to village landmarks">
        <div
          class="hv-logo-track"
          :class="{ 'hv-logo-track--gentle': worldStore.reducedMotion }"
        >
          <div class="hv-logo-group">
            <button
              v-for="item in stripLandmarks"
              :key="`strip-a-${item.id}`"
              type="button"
              class="hv-logo-chip"
              @click="focusDestinationInWorld(item.id)"
            >
              <component :is="destinationIcons[item.id]" :size="17" aria-hidden="true" />
              <span>{{ item.label }}</span>
            </button>
          </div>
          <div class="hv-logo-group" aria-hidden="true">
            <button
              v-for="item in stripLandmarks"
              :key="`strip-b-${item.id}`"
              type="button"
              tabindex="-1"
              class="hv-logo-chip"
              @click="focusDestinationInWorld(item.id)"
            >
              <component :is="destinationIcons[item.id]" :size="17" aria-hidden="true" />
              <span>{{ item.label }}</span>
            </button>
          </div>
        </div>
      </section>

      <!-- 4. Full-Bleed Dark Emerald Interactive 3D Village Showcase (Mirrors DesignMind's #00341c Process Band) -->
      <section id="village-world" class="hv-dark-world-band" aria-labelledby="village-heading">
        <div class="hv-rail hv-dark-world-inner">
          <h2 id="village-heading" class="hv-band-title hv-band-title--light">
            Step Into the Interactive<br>
            3D Christmas Village
          </h2>

          <div class="hv-world-stage">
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
              ref="worldViewportRef"
              :focused-landmark="worldStore.focusedLandmark"
              @select-landmark="worldStore.setFocusedLandmark"
              @open-2d-map="worldStore.setPrefer2DFallback(true)"
            />
          </div>
        </div>
      </section>

      <!-- 5. Warm Cream Unboxed 4x2 Destinations Grid (Mirrors DesignMind's #benefits Grid with Orange Icon Badges & Faint Swirl) -->
      <section id="destinations" class="hv-cream-section hv-benefits-band" aria-labelledby="destinations-heading">
        <svg class="hv-swirl-watermark" viewBox="0 0 260 260" fill="none" aria-hidden="true">
          <path
            d="M42 28C118 22 212 68 206 146C201 206 144 236 94 218C52 203 34 156 54 122C71 93 114 86 138 106C156 121 154 150 134 162"
            stroke="#ECE7D7"
            stroke-width="26"
            stroke-linecap="round"
          />
        </svg>

        <div class="hv-rail hv-benefits-inner">
          <h2 id="destinations-heading" class="hv-band-title">
            Eight Cozy Destinations,<br>
            Crafted for the Season
          </h2>

          <div v-if="worldStore.config?.destinations.length" class="hv-benefits-grid">
            <button
              v-for="dest in worldStore.config.destinations"
              :key="dest.id"
              type="button"
              class="hv-benefit-item"
              :class="{ 'hv-benefit-item--active': worldStore.focusedLandmark === dest.id }"
              @click="focusDestinationInWorld(dest.id)"
            >
              <span class="hv-orange-badge" aria-hidden="true">
                <component :is="destinationIcons[dest.id]" :size="22" />
              </span>
              <h3 class="hv-benefit-title">{{ dest.name }}</h3>
              <p class="hv-benefit-desc">{{ dest.tagline }}</p>
              <span class="hv-benefit-link">
                <span>Visit in Village</span>
                <ArrowRight :size="14" aria-hidden="true" />
              </span>
            </button>
          </div>

          <p v-else-if="!worldStore.loading" class="hv-empty-note">
            Village destinations will appear as soon as the connection is ready.
          </p>
        </div>
      </section>

      <!-- 6. Centered Inset Rounded Dark Emerald Spotlight Card (Mirrors DesignMind's #testimonial Banner) -->
      <section id="letters" class="hv-cream-section hv-inset-band" aria-labelledby="letters-heading">
        <div class="hv-rail">
          <article class="hv-inset-emerald-card">
            <span class="hv-quote-mark" aria-hidden="true">“</span>
            <h2 id="letters-heading" class="hv-inset-quote">
              At the heart of the village waits a quiet wooden desk with wax-sealed
              <em>Letters You Needed</em> — ready to open at your own pace, or to write a heartfelt
              note for someone who needs it tonight.
            </h2>
            <div class="hv-inset-footer">
              <button
                type="button"
                class="hv-pill-btn hv-pill-btn--primary"
                @click="focusDestinationInWorld('letter-house')"
              >
                <MailOpen :size="15" aria-hidden="true" />
                <span>Visit The Letter House</span>
              </button>
              <span class="hv-inset-signature">HolidayVerse · Letters You Needed</span>
            </div>
          </article>
        </div>
      </section>

      <!-- 7. Full-Bleed Dark Emerald 2-Card Contrast Band (Mirrors DesignMind's Signature #pricing Dark Glass vs Solid Light Card) -->
      <section id="comfort" class="hv-dark-compare-band" aria-labelledby="comfort-section-heading">
        <div class="hv-rail hv-dark-compare-inner">
          <h2 id="comfort-section-heading" class="hv-band-title hv-band-title--light">
            Live Village Status &amp; Your Comfort
          </h2>

          <div class="hv-compare-grid">
            <!-- Left Card: Dark Frosted Glass (DesignMind Standard Card Twin) -->
            <article class="hv-compare-card hv-compare-card--glass" aria-labelledby="status-card-heading">
              <div class="hv-compare-head">
                <span class="hv-compare-kicker hv-compare-kicker--light">Live Village</span>
                <h3 id="status-card-heading" class="hv-compare-big hv-compare-big--light">
                  {{ worldStore.health?.status === 'ok' ? 'Online & Synced' : 'Connecting…' }}
                </h3>
                <p class="hv-compare-sub hv-compare-sub--light">
                  Synced live to Philippine Time (UTC+8)
                </p>
              </div>

              <div v-if="worldStore.loading" class="hv-state-dark" role="status" aria-live="polite">
                Connecting to the Christmas Village…
              </div>

              <div
                v-else-if="worldStore.errorMessage"
                class="hv-state-dark hv-state-dark--error"
                role="alert"
              >
                <p>Unable to connect right now. Please try again in a moment.</p>
              </div>

              <ul v-else-if="worldStore.config && worldStore.health" class="hv-compare-list">
                <li>
                  <span class="hv-dot-check hv-dot-check--bright"><Check :size="13" aria-hidden="true" /></span>
                  <span>
                    Current PHT:
                    <strong>{{ formatFriendlyManilaTime(worldStore.health.server_time_manila) }}</strong>
                  </span>
                </li>
                <li>
                  <span class="hv-dot-check hv-dot-check--bright"><Check :size="13" aria-hidden="true" /></span>
                  <span>
                    New Year 2027:
                    <strong>{{ formatFriendlyManilaTime(worldStore.config.new_year_target_iso) }}</strong>
                  </span>
                </li>
                <li>
                  <span class="hv-dot-check hv-dot-check--bright"><Check :size="13" aria-hidden="true" /></span>
                  <span>
                    Active View:
                    <strong>
                      {{
                        worldStore.webgl.supported
                          ? `3D Ready (${QUALITY_LABELS[worldStore.webgl.recommendedPreset]})`
                          : 'Cozy 2D Village Map'
                      }}
                    </strong>
                  </span>
                </li>
                <li>
                  <span class="hv-dot-check hv-dot-check--bright"><Check :size="13" aria-hidden="true" /></span>
                  <span>All 8 seasonal destinations open · No account required</span>
                </li>
              </ul>

              <div class="hv-compare-cta-wrap">
                <button
                  type="button"
                  class="hv-pill-btn hv-pill-btn--primary hv-pill-btn--full"
                  @click="reloadConfig"
                >
                  <RefreshCw :size="15" aria-hidden="true" />
                  <span>Refresh Live Clock</span>
                </button>
              </div>
            </article>

            <!-- Right Card: Solid Light Contrast Card (DesignMind Pro Card Twin with Top-Right Pill Badge) -->
            <article class="hv-compare-card hv-compare-card--light" aria-labelledby="comfort-card-heading">
              <span class="hv-loved-pill">SAVED ON THIS DEVICE</span>

              <div class="hv-compare-head">
                <span class="hv-compare-kicker">Your Comfort</span>
                <h3 id="comfort-card-heading" class="hv-compare-big">Customize Your Visit</h3>
                <p class="hv-compare-sub">Adjust visuals, sound, and motion anytime</p>
              </div>

              <div class="hv-comfort-controls">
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

                <button
                  type="button"
                  class="hv-toggle-row"
                  :class="{ 'hv-toggle-row--on': worldStore.audioEnabled }"
                  :aria-pressed="worldStore.audioEnabled"
                  @click="worldStore.setAudioEnabled(!worldStore.audioEnabled)"
                >
                  <span class="hv-dot-check hv-dot-check--dark">
                    <Volume2 v-if="worldStore.audioEnabled" :size="13" aria-hidden="true" />
                    <VolumeX v-else :size="13" aria-hidden="true" />
                  </span>
                  <span>{{ worldStore.audioEnabled ? 'Winter Sounds: On' : 'Winter Sounds: Off' }}</span>
                </button>

                <button
                  type="button"
                  class="hv-toggle-row"
                  :class="{ 'hv-toggle-row--on': worldStore.reducedMotion }"
                  :aria-pressed="worldStore.reducedMotion"
                  @click="worldStore.setReducedMotion(!worldStore.reducedMotion)"
                >
                  <span class="hv-dot-check hv-dot-check--dark">
                    <ShieldCheck :size="13" aria-hidden="true" />
                  </span>
                  <span>{{ worldStore.reducedMotion ? 'Gentle Motion: On' : 'Gentle Motion: Off' }}</span>
                </button>

                <button
                  v-if="worldStore.webgl.supported"
                  type="button"
                  class="hv-toggle-row"
                  :class="{ 'hv-toggle-row--on': worldStore.isFallback2DMode }"
                  :aria-pressed="worldStore.isFallback2DMode"
                  @click="worldStore.setPrefer2DFallback(!worldStore.isFallback2DMode)"
                >
                  <span class="hv-dot-check hv-dot-check--dark">
                    <Compass :size="13" aria-hidden="true" />
                  </span>
                  <span>{{ worldStore.isFallback2DMode ? 'Using Cozy 2D Map' : 'Switch to Cozy 2D Map' }}</span>
                </button>
              </div>

              <div class="hv-compare-cta-wrap">
                <a href="#village-world" class="hv-pill-btn hv-pill-btn--primary hv-pill-btn--full">
                  <span>Jump to 3D Village</span>
                </a>
              </div>
            </article>
          </div>
        </div>
      </section>

      <!-- 8. Full-Bleed Pure White Oversized Uppercase Green Marquee (Mirrors DesignMind's Giant White Ticker) -->
      <section class="hv-big-marquee-band" aria-label="HolidayVerse destinations ticker">
        <div
          class="hv-big-marquee-track"
          :class="{ 'hv-big-marquee-track--gentle': worldStore.reducedMotion }"
        >
          <div class="hv-big-marquee-group">
            <span
              v-for="label in marqueeDestinations"
              :key="`big-a-${label}`"
              class="hv-big-marquee-item"
            >
              <span>{{ label }}</span>
              <span class="hv-big-marquee-star" aria-hidden="true">*</span>
            </span>
          </div>
          <div class="hv-big-marquee-group" aria-hidden="true">
            <span
              v-for="label in marqueeDestinations"
              :key="`big-b-${label}`"
              class="hv-big-marquee-item"
            >
              <span>{{ label }}</span>
              <span class="hv-big-marquee-star" aria-hidden="true">*</span>
            </span>
          </div>
        </div>
      </section>

      <!-- 9. Warm Cream Common Questions Accordion (Mirrors DesignMind's #faqs Stack) -->
      <section id="faqs" class="hv-cream-section hv-faq-band" aria-labelledby="faq-heading">
        <div class="hv-rail hv-faq-inner">
          <h2 id="faq-heading" class="hv-band-title">Common Questions</h2>

          <div class="hv-faq-list">
            <div
              v-for="(item, idx) in FAQ_ITEMS"
              :key="item.q"
              class="hv-faq-item"
              :class="{ 'hv-faq-item--open': openFaqIndex === idx }"
            >
              <button
                type="button"
                class="hv-faq-trigger"
                :aria-expanded="openFaqIndex === idx"
                @click="toggleFaq(idx)"
              >
                <span>{{ item.q }}</span>
                <span class="hv-faq-icon" aria-hidden="true">
                  <Minus v-if="openFaqIndex === idx" :size="18" />
                  <Plus v-else :size="18" />
                </span>
              </button>
              <div v-if="openFaqIndex === idx" class="hv-faq-answer">
                <p>{{ item.a }}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 10. Centered Inset Dark Emerald Bottom CTA Card (Mirrors DesignMind's Bottom CTA Card) -->
      <section class="hv-cream-section hv-cta-band" aria-labelledby="bottom-cta-heading">
        <div class="hv-rail">
          <div class="hv-cta-emerald-card">
            <h2 id="bottom-cta-heading" class="hv-cta-title">
              Ready to step into the winter village?
            </h2>
            <button
              type="button"
              class="hv-pill-btn hv-pill-btn--primary hv-pill-btn--lg"
              @click="launchGameMode"
            >
              <span>Enter 3D Village</span>
            </button>
          </div>
        </div>
      </section>
    </main>

    <!-- 11. Minimal 2-Column Editorial Footer (Mirrors DesignMind's Footer) -->
    <footer class="hv-footer-band">
      <div class="hv-rail hv-footer">
        <div class="hv-footer-left">
          <a href="#top" class="hv-wordmark">
            <HvBrandMark :size="30" />
            <span class="hv-wordmark-serif hv-footer-wordmark">HolidayVerse</span>
          </a>
          <p class="hv-footer-tagline">
            Warmth crafted for the 2026 Christmas &amp; New Year season · Philippine Time (UTC+8)
          </p>
          <p class="hv-footer-copy">HolidayVerse 2026 · Open to everyone, no sign-up required.</p>
        </div>

        <div class="hv-footer-cols" aria-label="Footer navigation">
          <div class="hv-footer-col">
            <a href="#village-world">3D Village</a>
            <a href="#destinations">Destinations</a>
            <a href="#letters">Letter House</a>
          </div>
          <div class="hv-footer-col">
            <a href="#comfort">Comfort &amp; Status</a>
            <a href="#faqs">Common Questions</a>
            <a href="#village-world" @click.prevent="focusDestinationInWorld('cozy-cabin')">
              Cozy Cabin Hangout
            </a>
          </div>
        </div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.hv-page {
  --hv-rail-max: 1340px;
  --hv-rail-pad: clamp(1.25rem, 3.4vw, 3.125rem);
  min-height: 100vh;
  overflow-x: clip;
  background-color: var(--hv-bg-cream);
  color: var(--hv-ink-body);
}

/* Shared 1340px Centered Editorial Rail (Matches DesignMind's 1340px Rail with Full-Bleed Outer Color Bands) */
.hv-rail {
  width: 100%;
  max-width: calc(var(--hv-rail-max) + var(--hv-rail-pad) * 2);
  margin: 0 auto;
  padding-left: var(--hv-rail-pad);
  padding-right: var(--hv-rail-pad);
}

/* 1. Top Navigation */
.hv-nav-wrap {
  position: sticky;
  top: 0;
  z-index: 20;
  width: 100%;
  background: rgba(248, 245, 241, 0.94);
  backdrop-filter: blur(10px);
  transform: translateZ(0);
}

.hv-nav {
  width: 100%;
  max-width: calc(var(--hv-rail-max) + var(--hv-rail-pad) * 2);
  margin: 0 auto;
  padding: 1.25rem max(var(--hv-rail-pad), env(safe-area-inset-right)) 1.25rem
    max(var(--hv-rail-pad), env(safe-area-inset-left));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
}

.hv-wordmark {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  min-width: 0;
  text-decoration: none;
}

.hv-wordmark:hover {
  text-decoration: none;
}

.hv-wordmark-serif {
  font-family: var(--hv-font-editorial);
  font-size: clamp(1.55rem, 3vw, 2.05rem);
  line-height: 1;
  color: var(--hv-brand-green);
  letter-spacing: -0.015em;
  white-space: nowrap;
}

.hv-nav-right {
  display: flex;
  align-items: center;
  gap: clamp(1.25rem, 2.8vw, 2.75rem);
}

.hv-nav-links {
  display: flex;
  align-items: center;
  gap: clamp(1.25rem, 2.4vw, 2.5rem);
}

.hv-nav-links a {
  color: var(--hv-ink-body);
  font-size: 0.94rem;
  font-weight: 500;
  white-space: nowrap;
}

.hv-nav-links a:hover {
  color: var(--hv-brand-green);
}

.hv-nav-tag {
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--hv-ink-primary);
  white-space: nowrap;
}

/* Signature Pill Buttons */
.hv-pill-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  min-height: 46px;
  padding: 0.68rem 1.65rem;
  border-radius: var(--hv-radius-pill);
  font-weight: 600;
  font-size: 0.94rem;
  line-height: 1.2;
  white-space: nowrap;
  border: 1px solid transparent;
  text-decoration: none;
  transition:
    background-color var(--hv-duration-fast) var(--hv-ease-out),
    transform var(--hv-duration-fast) var(--hv-ease-out);
}

.hv-pill-btn:hover {
  text-decoration: none;
}

.hv-pill-btn--lg {
  min-height: 50px;
  padding: 0.78rem 2rem;
  font-size: 0.98rem;
}

.hv-pill-btn--full {
  width: 100%;
  min-height: 50px;
}

.hv-pill-btn--primary {
  background-color: var(--hv-brand-green);
  color: var(--hv-ink-on-brand);
}

.hv-pill-btn--primary:hover {
  background-color: var(--hv-brand-green-hover);
  transform: translateY(-1px);
}

/* Main */
.hv-main {
  width: 100%;
  display: flex;
  flex-direction: column;
}

/* 2. Split 50/50 Hero Band */
.hv-hero-band {
  position: relative;
  width: 100%;
  overflow: hidden;
  background: var(--hv-bg-cream);
  padding: clamp(1.25rem, 2.8vw, 2.5rem) 0 clamp(2rem, 3.8vw, 3.25rem);
}

.hv-hero-ambient {
  position: absolute;
  border-radius: 50%;
  filter: blur(100px);
  pointer-events: none;
}

.hv-hero-ambient--left {
  width: 620px;
  height: 620px;
  left: -120px;
  top: -80px;
  background: rgba(217, 255, 137, 0.14);
}

.hv-hero-ambient--right {
  width: 600px;
  height: 600px;
  right: -100px;
  bottom: -140px;
  background: rgba(255, 132, 68, 0.08);
}

.hv-hero {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: clamp(1.5rem, 3.5vw, 3rem);
  min-height: clamp(460px, calc(100vh - 210px), 600px);
}

.hv-hero-copy {
  flex: 1 0 0;
  display: flex;
  flex-direction: column;
  gap: 1.35rem;
  min-width: 0;
}

.hv-hero-title {
  font-size: clamp(2.55rem, 4.5vw, 4.15rem);
  font-weight: 500;
  color: var(--hv-brand-green);
  letter-spacing: -0.032em;
  line-height: 1.08;
}

.hv-hero-lead {
  font-size: clamp(1.05rem, 1.45vw, 1.32rem);
  line-height: 1.46;
  color: var(--hv-ink-body);
  max-width: 540px;
}

.hv-hero-lead em {
  font-family: var(--hv-font-editorial);
  font-style: italic;
  font-size: 1.15em;
  color: var(--hv-ink-primary);
}

.hv-hero-actions {
  padding-top: 0.5rem;
}

.hv-hero-visual {
  flex: 1 0 0;
  display: flex;
  justify-content: center;
  align-items: center;
  min-width: 0;
}

/* 3. Full-Bleed Pure White Landmark Bar */
.hv-logo-strip {
  position: relative;
  width: 100%;
  background: #ffffff;
  overflow: hidden;
  padding: 2.1rem 0;
}

.hv-logo-strip::before,
.hv-logo-strip::after {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  width: clamp(32px, 6vw, 96px);
  z-index: 2;
  pointer-events: none;
}

.hv-logo-strip::before {
  left: 0;
  background: linear-gradient(90deg, #ffffff 0%, rgba(255, 255, 255, 0) 100%);
}

.hv-logo-strip::after {
  right: 0;
  background: linear-gradient(270deg, #ffffff 0%, rgba(255, 255, 255, 0) 100%);
}

.hv-logo-track {
  display: flex;
  align-items: center;
  width: max-content;
  will-change: transform;
  animation: hv-marquee 34s linear infinite;
}

.hv-logo-strip:hover .hv-logo-track {
  animation-play-state: paused;
}

.hv-logo-track--gentle {
  animation-duration: 92s;
}

.hv-logo-group {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: clamp(2.25rem, 4vw, 4.25rem);
  padding-right: clamp(2.25rem, 4vw, 4.25rem);
}

.hv-logo-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  min-height: 40px;
  padding: 0.35rem 0.5rem;
  border: none;
  background: transparent;
  color: #9e9e9e;
  font-family: var(--hv-font-display);
  font-size: 0.92rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  white-space: nowrap;
  transition: color var(--hv-duration-fast) ease;
}

.hv-logo-chip:hover {
  color: var(--hv-brand-green);
}

/* Shared Section Headings */
.hv-band-title {
  text-align: center;
  font-size: clamp(2rem, 3.6vw, 3.35rem);
  font-weight: 500;
  line-height: 1.14;
  letter-spacing: -0.025em;
  color: var(--hv-brand-green);
}

.hv-band-title--light {
  color: var(--hv-ink-on-dark);
}

/* 4. Full-Bleed Dark Emerald Interactive 3D Village Section */
.hv-dark-world-band {
  width: 100%;
  background:
    radial-gradient(circle at 18% 12%, rgba(0, 184, 101, 0.2), transparent 44%),
    radial-gradient(circle at 82% 88%, rgba(0, 96, 52, 0.36), transparent 50%),
    linear-gradient(155deg, #00341c 0%, #032817 100%);
  padding: clamp(3.5rem, 6.5vw, 5.5rem) 0 clamp(3.5rem, 6vw, 5rem);
}

.hv-dark-world-inner {
  display: flex;
  flex-direction: column;
  gap: clamp(2rem, 3.8vw, 3.25rem);
}

.hv-world-stage {
  width: 100%;
}

/* 5. Warm Cream Unboxed 4x2 Destinations Grid (DesignMind #benefits Style) */
.hv-cream-section {
  position: relative;
  width: 100%;
  background: var(--hv-bg-cream);
}

.hv-benefits-band {
  overflow: hidden;
  padding: clamp(4rem, 7vw, 6rem) 0 clamp(3.5rem, 6vw, 5rem);
}

.hv-swirl-watermark {
  position: absolute;
  top: 2rem;
  right: -2rem;
  width: clamp(180px, 22vw, 290px);
  height: auto;
  pointer-events: none;
  opacity: 0.78;
}

.hv-benefits-inner {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: clamp(2.5rem, 5vw, 4.25rem);
}

.hv-benefits-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: clamp(2.25rem, 4.5vw, 3.75rem) clamp(1.75rem, 3.2vw, 3rem);
}

.hv-benefit-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.7rem;
  padding: 0.25rem;
  border: none;
  background: transparent;
  text-align: left;
  color: var(--hv-ink-body);
  border-radius: 16px;
  transition: transform var(--hv-duration-fast) var(--hv-ease-out);
}

.hv-benefit-item:hover {
  transform: translateY(-3px);
}

.hv-orange-badge {
  width: 52px;
  height: 52px;
  border-radius: 14px;
  background: var(--hv-accent-vermilion);
  color: #ffffff;
  display: grid;
  place-items: center;
  box-shadow: 0 10px 22px rgba(255, 67, 16, 0.22);
  margin-bottom: 0.35rem;
}

.hv-benefit-item--active .hv-orange-badge {
  background: var(--hv-brand-green);
  box-shadow: 0 10px 22px rgba(0, 96, 52, 0.24);
}

.hv-benefit-title {
  font-size: clamp(1.2rem, 1.5vw, 1.42rem);
  font-weight: 500;
  color: var(--hv-ink-primary);
  letter-spacing: -0.02em;
}

.hv-benefit-desc {
  font-size: 0.94rem;
  line-height: 1.55;
  color: var(--hv-ink-secondary);
}

.hv-benefit-link {
  margin-top: auto;
  padding-top: 0.2rem;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--hv-brand-green);
  opacity: 0.85;
  transition: opacity var(--hv-duration-fast) ease, gap var(--hv-duration-fast) ease;
}

.hv-benefit-item:hover .hv-benefit-link {
  opacity: 1;
  gap: 0.55rem;
}

.hv-empty-note {
  text-align: center;
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-muted);
}

/* 6. Centered Inset Rounded Dark Emerald Spotlight Card */
.hv-inset-band {
  padding: clamp(1.5rem, 3vw, 2.5rem) 0 clamp(4rem, 7vw, 6rem);
}

.hv-inset-emerald-card {
  width: 100%;
  border-radius: clamp(28px, 3.8vw, 48px);
  background:
    radial-gradient(circle at 78% 22%, rgba(0, 184, 101, 0.26), transparent 46%),
    radial-gradient(circle at 18% 82%, rgba(0, 96, 52, 0.35), transparent 50%),
    linear-gradient(145deg, #032817 0%, #021f12 100%);
  color: var(--hv-ink-on-dark);
  padding: clamp(3rem, 6.5vw, 5.75rem) clamp(1.5rem, 5vw, 4rem);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 1.85rem;
  box-shadow: 0 26px 60px rgba(3, 40, 23, 0.16);
}

.hv-quote-mark {
  font-family: var(--hv-font-editorial);
  font-size: 4.5rem;
  line-height: 0.5;
  color: var(--hv-accent-vermilion);
}

.hv-inset-quote {
  max-width: 880px;
  font-family: var(--hv-font-display);
  font-size: clamp(1.5rem, 2.75vw, 2.45rem);
  font-weight: 500;
  line-height: 1.32;
  letter-spacing: -0.02em;
  color: #ffffff;
}

.hv-inset-quote em {
  font-family: var(--hv-font-editorial);
  font-style: italic;
  font-weight: 400;
}

.hv-inset-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.9rem;
}

.hv-inset-signature {
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: rgba(247, 245, 240, 0.72);
}

/* 7. Full-Bleed Dark Emerald 2-Card Comparison Band (DesignMind #pricing Signature) */
.hv-dark-compare-band {
  width: 100%;
  background:
    radial-gradient(circle at 82% 20%, rgba(0, 184, 101, 0.24), transparent 45%),
    radial-gradient(circle at 16% 82%, rgba(0, 96, 52, 0.34), transparent 48%),
    linear-gradient(155deg, #032817 0%, #021d11 100%);
  padding: clamp(4.25rem, 7.5vw, 6.75rem) 0;
}

.hv-dark-compare-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: clamp(2.25rem, 4vw, 3.5rem);
}

.hv-compare-grid {
  width: 100%;
  max-width: 1080px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: clamp(1.5rem, 2.8vw, 2.25rem);
  align-items: stretch;
}

.hv-compare-card {
  position: relative;
  border-radius: clamp(28px, 3vw, 40px);
  padding: clamp(2rem, 3.6vw, 3.25rem) clamp(1.65rem, 3.4vw, 3rem);
  display: flex;
  flex-direction: column;
  gap: 1.65rem;
  min-width: 0;
}

.hv-compare-card--glass {
  background: rgba(255, 255, 255, 0.05);
  border: 2px solid rgba(255, 255, 255, 0.12);
  backdrop-filter: blur(10px);
  color: var(--hv-ink-on-dark);
}

.hv-compare-card--light {
  background: #eaece8;
  color: var(--hv-ink-primary);
  box-shadow: 0 22px 48px rgba(0, 0, 0, 0.22);
}

.hv-loved-pill {
  position: absolute;
  top: 1.35rem;
  right: 1.5rem;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  padding: 0.3rem 0.78rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid rgba(26, 26, 26, 0.14);
  background: rgba(255, 255, 255, 0.55);
  color: var(--hv-ink-primary);
}

.hv-compare-head {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding-top: 0.6rem;
}

.hv-compare-kicker {
  font-size: 1.05rem;
  font-weight: 600;
  color: var(--hv-ink-primary);
}

.hv-compare-kicker--light {
  color: var(--hv-ink-on-dark);
}

.hv-compare-big {
  font-size: clamp(1.85rem, 2.8vw, 2.55rem);
  font-weight: 500;
  letter-spacing: -0.03em;
  line-height: 1.12;
  color: var(--hv-ink-primary);
}

.hv-compare-big--light {
  color: #ffffff;
}

.hv-compare-sub {
  font-size: 0.9rem;
  color: var(--hv-ink-secondary);
}

.hv-compare-sub--light {
  color: var(--hv-ink-on-dark-muted);
}

.hv-compare-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
}

.hv-compare-list li {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  font-size: 0.94rem;
  line-height: 1.45;
  color: rgba(247, 245, 240, 0.9);
}

.hv-compare-list strong {
  color: #ffffff;
  font-weight: 600;
}

.hv-dot-check {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: grid;
  place-items: center;
}

.hv-dot-check--bright {
  background: var(--hv-brand-emerald-bright);
  color: #022012;
}

.hv-dot-check--dark {
  background: #1a1a1a;
  color: #ffffff;
}

.hv-comfort-controls {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.hv-control-group {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  margin-bottom: 0.25rem;
}

.hv-control-label {
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--hv-ink-primary);
}

.hv-segmented {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.25rem;
  padding: 4px;
  border-radius: var(--hv-radius-pill);
  background: rgba(255, 255, 255, 0.78);
  border: 1px solid rgba(26, 26, 26, 0.12);
}

.hv-seg-btn {
  border: none;
  border-radius: var(--hv-radius-pill);
  background: transparent;
  color: var(--hv-ink-body);
  font-size: 0.84rem;
  font-weight: 600;
  min-height: 38px;
  padding: 0.35rem 0.5rem;
  white-space: nowrap;
  transition: background-color var(--hv-duration-fast) ease;
}

.hv-seg-btn--active {
  background: var(--hv-brand-green);
  color: #ffffff;
}

.hv-toggle-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  min-height: 44px;
  padding: 0.45rem 0.75rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid rgba(26, 26, 26, 0.1);
  background: rgba(255, 255, 255, 0.65);
  color: var(--hv-ink-primary);
  font-size: 0.92rem;
  font-weight: 500;
  text-align: left;
  transition:
    background-color var(--hv-duration-fast) ease,
    border-color var(--hv-duration-fast) ease;
}

.hv-toggle-row:hover {
  background: #ffffff;
  border-color: var(--hv-brand-green);
}

.hv-toggle-row--on .hv-dot-check--dark {
  background: var(--hv-brand-green);
}

.hv-compare-cta-wrap {
  margin-top: auto;
  padding-top: 0.5rem;
}

.hv-state-dark {
  font-size: 0.92rem;
  color: var(--hv-ink-on-dark-muted);
}

.hv-state-dark--error {
  color: var(--hv-status-error-on-dark);
}

/* 8. Full-Bleed Pure White Oversized Uppercase Marquee */
.hv-big-marquee-band {
  position: relative;
  width: 100%;
  background: #ffffff;
  overflow: hidden;
  padding: clamp(2.5rem, 5vw, 4.25rem) 0;
}

.hv-big-marquee-track {
  display: flex;
  align-items: center;
  width: max-content;
  will-change: transform;
  animation: hv-marquee 30s linear infinite;
}

.hv-big-marquee-band:hover .hv-big-marquee-track {
  animation-play-state: paused;
}

.hv-big-marquee-track--gentle {
  animation-duration: 90s;
}

.hv-big-marquee-group {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: clamp(2rem, 3.8vw, 3.5rem);
  padding-right: clamp(2rem, 3.8vw, 3.5rem);
}

.hv-big-marquee-item {
  display: inline-flex;
  align-items: center;
  gap: clamp(2rem, 3.8vw, 3.5rem);
  font-family: var(--hv-font-display);
  font-size: clamp(2.35rem, 5vw, 4.65rem);
  font-weight: 500;
  letter-spacing: -0.025em;
  line-height: 1;
  color: var(--hv-brand-green);
  white-space: nowrap;
}

.hv-big-marquee-star {
  color: var(--hv-brand-green);
  font-weight: 400;
}

@keyframes hv-marquee {
  from {
    transform: translate3d(0, 0, 0);
  }
  to {
    transform: translate3d(-50%, 0, 0);
  }
}

/* 9. Common Questions Accordion (DesignMind #faqs Style) */
.hv-faq-band {
  padding: clamp(4rem, 7vw, 6rem) 0 clamp(2.5rem, 5vw, 4rem);
}

.hv-faq-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: clamp(2rem, 3.8vw, 3rem);
}

.hv-faq-list {
  width: 100%;
  max-width: 920px;
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}

.hv-faq-item {
  background: #ffffff;
  border-radius: 14px;
  border: 1px solid rgba(26, 26, 26, 0.06);
  box-shadow: 0 2px 6px rgba(3, 40, 23, 0.03);
  overflow: hidden;
}

.hv-faq-trigger {
  width: 100%;
  min-height: 62px;
  padding: 1.1rem 1.6rem;
  border: none;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.25rem;
  text-align: left;
  font-size: 1.02rem;
  font-weight: 500;
  color: var(--hv-ink-primary);
}

.hv-faq-trigger:hover {
  color: var(--hv-brand-green);
}

.hv-faq-icon {
  flex-shrink: 0;
  color: var(--hv-ink-body);
  display: grid;
  place-items: center;
}

.hv-faq-answer {
  padding: 0 1.6rem 1.35rem;
  font-size: 0.94rem;
  line-height: 1.62;
  color: var(--hv-ink-secondary);
}

/* 10. Centered Inset Dark Emerald Bottom CTA Card */
.hv-cta-band {
  padding: clamp(1rem, 2.5vw, 2rem) 0 clamp(3rem, 5.5vw, 4.75rem);
}

.hv-cta-emerald-card {
  width: 100%;
  border-radius: clamp(28px, 3.8vw, 48px);
  background:
    radial-gradient(circle at 76% 62%, rgba(0, 184, 101, 0.28), transparent 46%),
    linear-gradient(145deg, #032817 0%, #021f12 100%);
  padding: clamp(3.5rem, 7vw, 6.25rem) clamp(1.5rem, 4vw, 3rem);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 1.75rem;
  box-shadow: 0 24px 56px rgba(3, 40, 23, 0.16);
}

.hv-cta-title {
  max-width: 700px;
  color: #ffffff;
  font-size: clamp(1.85rem, 3.4vw, 3.1rem);
  font-weight: 500;
  line-height: 1.15;
  letter-spacing: -0.025em;
}

/* 11. Minimal 2-Column Editorial Footer */
.hv-footer-band {
  width: 100%;
  background: linear-gradient(180deg, var(--hv-bg-cream) 0%, #ffffff 100%);
  padding: 1.5rem 0 max(3.5rem, env(safe-area-inset-bottom));
}

.hv-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 2.5rem;
}

.hv-footer-left {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  max-width: 440px;
}

.hv-footer-wordmark {
  font-size: 1.7rem;
}

.hv-footer-tagline {
  font-size: 0.92rem;
  color: var(--hv-brand-green);
  font-weight: 500;
}

.hv-footer-copy {
  font-size: 0.82rem;
  color: var(--hv-ink-muted);
}

.hv-footer-cols {
  display: flex;
  gap: clamp(2.5rem, 6vw, 6.5rem);
}

.hv-footer-col {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.hv-footer-col a {
  color: var(--hv-ink-primary);
  font-size: 0.94rem;
  font-weight: 500;
}

.hv-footer-col a:hover {
  color: var(--hv-brand-green);
}

/* Scroll & GPU Optimization */
.hv-benefits-band,
.hv-inset-band,
.hv-dark-compare-band,
.hv-faq-band,
.hv-cta-band {
  content-visibility: auto;
  contain-intrinsic-size: auto 560px;
}

.hv-dark-world-band,
.hv-benefits-band,
.hv-inset-band,
.hv-dark-compare-band,
.hv-faq-band {
  scroll-margin-top: 5rem;
}

/* Responsive Breakpoints */
@media (max-width: 1120px) {
  .hv-benefits-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 960px) {
  .hv-nav-links,
  .hv-nav-tag {
    display: none;
  }

  .hv-hero {
    flex-direction: column;
    align-items: flex-start;
    min-height: auto;
    gap: 2rem;
  }

  .hv-hero-visual {
    width: 100%;
    max-width: min(360px, 82vw);
    margin: 0 auto;
  }

  .hv-compare-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 900px), (hover: none) and (pointer: coarse) {
  .hv-nav-wrap {
    background: rgba(248, 245, 241, 0.98);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }

  .hv-compare-card--glass {
    background: rgba(11, 56, 36, 0.88);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }
}

@media (max-width: 640px) {
  .hv-nav {
    padding: 0.85rem max(1rem, env(safe-area-inset-right)) 0.85rem
      max(1rem, env(safe-area-inset-left));
  }

  .hv-nav-cta {
    min-height: 40px;
    padding: 0.48rem 1rem;
    font-size: 0.85rem;
  }

  .hv-benefits-grid {
    grid-template-columns: 1fr;
    gap: 2rem;
  }

  .hv-loved-pill {
    position: static;
    width: fit-content;
  }

  .hv-faq-trigger {
    padding: 1rem 1.15rem;
    font-size: 0.95rem;
  }

  .hv-faq-answer {
    padding: 0 1.15rem 1.15rem;
  }

  .hv-footer-cols {
    gap: 2.5rem;
  }
}

@media (max-width: 360px) {
  .hv-nav-cta-extra {
    display: none;
  }
}
</style>
