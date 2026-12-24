<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { Compass, RefreshCw, ShieldCheck, Sparkles, Volume2, VolumeX } from '@lucide/vue';
import { QUALITY_PRESETS, type QualityPreset } from '@/contracts';
import { useWorldStore } from '@/app/stores/worldStore';

const worldStore = useWorldStore();
const abortController = ref<AbortController | null>(null);

async function reloadConfig(): Promise<void> {
  abortController.value?.abort();
  const controller = new AbortController();
  abortController.value = controller;
  await worldStore.loadWorldBootstrap(controller.signal);
}

function onSelectQuality(preset: QualityPreset): void {
  worldStore.setQualityPreset(preset);
}

onMounted(() => {
  worldStore.initializePreferences();
  void reloadConfig();
});
</script>

<template>
  <main class="hv-shell">
    <header class="hv-hero">
      <div class="hv-badge">
        <Sparkles :size="16" aria-hidden="true" />
        <span>HolidayVerse 2026 · Phase 1 Foundation Shell</span>
      </div>
      <h1 class="hv-title">Welcome to the Christmas Village</h1>
      <p class="hv-subtitle">
        A warm, public 3D digital world for heartfelt letters, shared kindness, quiet winter
        reflections, and counting down to 2027 in Philippine Time.
      </p>
    </header>

    <section
      v-if="worldStore.isFallback2DMode"
      class="hv-banner hv-banner--notice"
      role="status"
      aria-live="polite"
    >
      <strong>2D Accessible Mode Ready:</strong>
      <span>
        WebGL is currently unavailable on this browser ({{ worldStore.webgl.reason ?? 'no context' }}).
        HolidayVerse will automatically use the accessible 2D village experience.
      </span>
    </section>

    <section class="hv-grid" aria-label="Environment & Preferences">
      <article class="hv-panel">
        <h2 class="hv-panel-title">
          <Compass :size="18" aria-hidden="true" />
          <span>World &amp; Server Readiness</span>
        </h2>

        <div v-if="worldStore.loading" class="hv-state" role="status" aria-live="polite">
          Connecting to HolidayVerse API and verifying world configuration…
        </div>

        <div v-else-if="worldStore.errorMessage" class="hv-state hv-state--error" role="alert">
          <p>{{ worldStore.errorMessage }}</p>
          <button type="button" class="hv-button hv-button--secondary" @click="reloadConfig">
            <RefreshCw :size="16" aria-hidden="true" />
            <span>Retry Connection</span>
          </button>
        </div>

        <dl v-else-if="worldStore.config && worldStore.health" class="hv-specs">
          <div class="hv-spec-row">
            <dt>API &amp; Database</dt>
            <dd class="hv-status-ok">
              {{ worldStore.health.status.toUpperCase() }} · DB {{ worldStore.health.database }}
            </dd>
          </div>
          <div class="hv-spec-row">
            <dt>Authoritative Time ({{ worldStore.config.timezone }})</dt>
            <dd class="hv-mono">{{ worldStore.health.server_time_manila }}</dd>
          </div>
          <div class="hv-spec-row">
            <dt>New Year Countdown Target</dt>
            <dd class="hv-mono">{{ worldStore.config.new_year_target_iso }}</dd>
          </div>
          <div class="hv-spec-row">
            <dt>3D Graphics Capability</dt>
            <dd>
              {{
                worldStore.webgl.supported
                  ? `${worldStore.webgl.version.toUpperCase()} (Recommended: ${worldStore.webgl.recommendedPreset})`
                  : '2D Fallback Active'
              }}
            </dd>
          </div>
        </dl>

        <div v-else class="hv-state">No world configuration loaded yet.</div>
      </article>

      <article class="hv-panel">
        <h2 class="hv-panel-title">
          <ShieldCheck :size="18" aria-hidden="true" />
          <span>Visitor Comfort &amp; Quality</span>
        </h2>

        <div class="hv-control-group">
          <span id="quality-label" class="hv-label">Graphics Preset</span>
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

        <div class="hv-control-row">
          <button
            type="button"
            class="hv-button hv-button--secondary"
            :aria-pressed="worldStore.audioEnabled"
            @click="worldStore.setAudioEnabled(!worldStore.audioEnabled)"
          >
            <Volume2 v-if="worldStore.audioEnabled" :size="16" aria-hidden="true" />
            <VolumeX v-else :size="16" aria-hidden="true" />
            <span>{{ worldStore.audioEnabled ? 'Ambient Audio: On' : 'Ambient Audio: Off (Opt-In)' }}</span>
          </button>

          <button
            type="button"
            class="hv-button hv-button--secondary"
            :aria-pressed="worldStore.reducedMotion"
            @click="worldStore.setReducedMotion(!worldStore.reducedMotion)"
          >
            <span>{{ worldStore.reducedMotion ? 'Reduced Motion: On' : 'Reduced Motion: Off' }}</span>
          </button>
        </div>

        <p class="hv-hint">
          Preferences are saved locally on this device only. No account or registration is required
          to explore HolidayVerse.
        </p>
      </article>
    </section>

    <section class="hv-destinations" aria-labelledby="destinations-heading">
      <div class="hv-section-header">
        <h2 id="destinations-heading">Eight Village Destinations</h2>
        <p class="hv-hint">
          Live directory loaded from Laravel. 3D scenes and destination interactions are built
          incrementally across Phases 2–5.
        </p>
      </div>

      <ul v-if="worldStore.config?.destinations.length" class="hv-dest-list">
        <li
          v-for="dest in worldStore.config.destinations"
          :key="dest.id"
          class="hv-dest-item"
        >
          <div class="hv-dest-head">
            <h3>{{ dest.name }}</h3>
            <span class="hv-pill" :class="`hv-pill--${dest.status}`">
              {{ dest.status.replace('_', ' ') }}
            </span>
          </div>
          <p class="hv-dest-tagline">{{ dest.tagline }}</p>
        </li>
      </ul>

      <p v-else-if="!worldStore.loading" class="hv-state">
        Destination directory will appear once the API connection succeeds.
      </p>
    </section>
  </main>
</template>

<style scoped>
.hv-shell {
  max-width: 1040px;
  margin: 0 auto;
  padding: var(--hv-space-6) var(--hv-space-4) var(--hv-space-8);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-6);
}

.hv-hero {
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-3);
  max-width: 720px;
}

.hv-badge {
  display: inline-flex;
  align-items: center;
  gap: var(--hv-space-2);
  width: fit-content;
  padding: 0.35rem 0.85rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid var(--hv-border-warm);
  background: var(--hv-surface-subtle);
  color: var(--hv-accent-gold);
  font-size: var(--hv-text-sm);
}

.hv-title {
  font-size: var(--hv-text-hero);
  color: var(--hv-text-primary);
  letter-spacing: -0.01em;
}

.hv-subtitle {
  font-size: var(--hv-text-lg);
  color: var(--hv-text-secondary);
}

.hv-banner {
  padding: var(--hv-space-4);
  border-radius: var(--hv-radius-md);
  border: 1px solid var(--hv-border-strong);
  background: rgba(231, 185, 99, 0.1);
  display: flex;
  flex-wrap: wrap;
  gap: var(--hv-space-2);
  font-size: var(--hv-text-sm);
}

.hv-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: var(--hv-space-5);
}

.hv-panel {
  background: var(--hv-surface-elevated);
  border: 1px solid var(--hv-border-warm);
  border-radius: var(--hv-radius-lg);
  padding: var(--hv-space-5);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-4);
}

.hv-panel-title {
  display: flex;
  align-items: center;
  gap: var(--hv-space-2);
  font-size: var(--hv-text-xl);
  color: var(--hv-accent-gold);
}

.hv-specs {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-3);
}

.hv-spec-row {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  padding-bottom: var(--hv-space-2);
  border-bottom: 1px solid rgba(255, 248, 232, 0.08);
}

.hv-spec-row:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.hv-spec-row dt {
  font-size: var(--hv-text-xs);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--hv-text-muted);
}

.hv-spec-row dd {
  margin: 0;
  font-size: var(--hv-text-sm);
  color: var(--hv-text-primary);
}

.hv-mono {
  font-family: var(--hv-font-mono);
}

.hv-status-ok {
  color: var(--hv-status-ok);
  font-weight: 600;
}

.hv-state {
  font-size: var(--hv-text-sm);
  color: var(--hv-text-secondary);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-3);
}

.hv-state--error {
  color: var(--hv-status-error);
}

.hv-control-group {
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-2);
}

.hv-label {
  font-size: var(--hv-text-sm);
  color: var(--hv-text-secondary);
}

.hv-segmented {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--hv-space-2);
}

.hv-seg-btn {
  border-radius: var(--hv-radius-sm);
  border: 1px solid var(--hv-border-warm);
  background: transparent;
  color: var(--hv-text-secondary);
  padding: 0.5rem 0.75rem;
  transition: background-color var(--hv-duration-fast) var(--hv-ease-out);
}

.hv-seg-btn--active {
  background: var(--hv-accent-gold);
  color: var(--hv-text-ink);
  border-color: var(--hv-accent-gold);
  font-weight: 600;
}

.hv-control-row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--hv-space-2);
}

.hv-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--hv-space-2);
  padding: 0.55rem 1rem;
  border-radius: var(--hv-radius-sm);
  border: 1px solid var(--hv-border-warm);
  background: var(--hv-surface-subtle);
  color: var(--hv-text-primary);
  font-size: var(--hv-text-sm);
}

.hv-button--secondary:hover {
  border-color: var(--hv-border-strong);
}

.hv-hint {
  font-size: var(--hv-text-sm);
  color: var(--hv-text-muted);
}

.hv-destinations {
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-4);
}

.hv-section-header {
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-1);
}

.hv-dest-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: var(--hv-space-4);
}

.hv-dest-item {
  background: var(--hv-surface-elevated);
  border: 1px solid var(--hv-border-warm);
  border-radius: var(--hv-radius-md);
  padding: var(--hv-space-4);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-2);
}

.hv-dest-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--hv-space-2);
}

.hv-dest-head h3 {
  font-size: var(--hv-text-lg);
}

.hv-dest-tagline {
  font-size: var(--hv-text-sm);
  color: var(--hv-text-secondary);
}

.hv-pill {
  font-size: var(--hv-text-xs);
  padding: 0.15rem 0.55rem;
  border-radius: var(--hv-radius-pill);
  text-transform: capitalize;
  white-space: nowrap;
  border: 1px solid var(--hv-border-warm);
  color: var(--hv-text-secondary);
}

.hv-pill--available {
  border-color: var(--hv-status-ok);
  color: var(--hv-status-ok);
}

.hv-pill--preview {
  border-color: var(--hv-accent-gold);
  color: var(--hv-accent-gold);
}
</style>
