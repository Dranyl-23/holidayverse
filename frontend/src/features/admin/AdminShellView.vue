<script setup lang="ts">
// Lazy-loaded Admin CMS boundary — implemented in Phase 6 with Laravel Sanctum SPA auth & RBAC
</script>

<template>
  <main class="hv-admin-placeholder">
    <h1>HolidayVerse Administration</h1>
    <p>
      The protected Editorial &amp; Moderation CMS (Sanctum SPA auth, RBAC policies, and audit
      logging) is scheduled for <strong>Phase 6</strong>. This route is code-split so public
      visitors download zero admin bundles.
    </p>
    <RouterLink to="/">Return to Christmas Village</RouterLink>
  </main>
</template>

<style scoped>
.hv-admin-placeholder {
  max-width: 640px;
  margin: var(--hv-space-8) auto;
  padding: var(--hv-space-6);
  background: var(--hv-surface-elevated);
  border: 1px solid var(--hv-border-warm);
  border-radius: var(--hv-radius-lg);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-4);
}
</style>
