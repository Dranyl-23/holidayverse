<script setup lang="ts">
import { useRoute } from 'vue-router';

const route = useRoute();
</script>

<template>
  <main class="hv-placeholder">
    <h1>A Letter For You</h1>
    <p>
      Public share route <code>/letters/{{ route.params.publicId }}</code> is reserved for
      <strong>Phase 4 (Letters You Needed)</strong> and will display only published public letters.
    </p>
    <RouterLink to="/">Return to Christmas Village</RouterLink>
  </main>
</template>

<style scoped>
.hv-placeholder {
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
