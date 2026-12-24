<script setup lang="ts">
// Lazy-loaded Admin CMS boundary — implemented in Phase 6 with Laravel Sanctum SPA auth & RBAC
</script>

<template>
  <main class="hv-admin-wrap">
    <article class="hv-admin-placeholder">
      <span class="hv-kicker">PROTECTED CMS · PHASE 6</span>
      <h1>HolidayVerse Administration</h1>
      <p>
        The protected Editorial &amp; Moderation CMS (Sanctum SPA auth, RBAC policies, and audit
        logging) is scheduled for <strong>Phase 6</strong>. This route is code-split so public
        visitors download zero admin bundles.
      </p>
      <RouterLink to="/" class="hv-back-pill">Return to Christmas Village</RouterLink>
    </article>
  </main>
</template>

<style scoped>
.hv-admin-wrap {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: var(--hv-space-5);
  background: linear-gradient(155deg, var(--hv-bg-emerald-deep) 0%, var(--hv-bg-emerald-mid) 100%);
}

.hv-admin-placeholder {
  max-width: 620px;
  width: 100%;
  padding: var(--hv-space-6);
  background: var(--hv-bg-white);
  border-radius: var(--hv-radius-lg);
  box-shadow: var(--hv-shadow-elevated);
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
