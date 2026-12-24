<script setup lang="ts">
import { useRoute } from 'vue-router';

const route = useRoute();
</script>

<template>
  <main class="hv-placeholder-wrap">
    <article class="hv-placeholder">
      <span class="hv-kicker">THE LETTER HOUSE · PUBLIC SHARE</span>
      <h1>A Letter For You</h1>
      <p>
        Public share route <code>/letters/{{ route.params.publicId }}</code> is reserved for
        <strong>Phase 4 (Letters You Needed)</strong> and will display only published public
        letters without exposing visitor history.
      </p>
      <RouterLink to="/" class="hv-back-pill">Return to Christmas Village</RouterLink>
    </article>
  </main>
</template>

<style scoped>
.hv-placeholder-wrap {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: var(--hv-space-5);
  background: var(--hv-bg-cream);
}

.hv-placeholder {
  max-width: 620px;
  width: 100%;
  padding: var(--hv-space-6);
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  border-radius: var(--hv-radius-lg);
  box-shadow: var(--hv-shadow-card);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-4);
}

.hv-kicker {
  font-size: var(--hv-text-xs);
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--hv-accent-vermilion);
}

.hv-back-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: fit-content;
  min-height: var(--hv-touch-min);
  padding: 0.65rem 1.4rem;
  border-radius: var(--hv-radius-pill);
  background: var(--hv-brand-green);
  color: var(--hv-ink-on-brand);
  font-weight: 600;
}
</style>
