<script setup lang="ts">
import { RouterView } from 'vue-router';
import HvLoadingScreen from '@/components/ui/HvLoadingScreen.vue';
</script>

<template>
  <HvLoadingScreen />
  <RouterView v-slot="{ Component }">
    <Transition name="hv-route-fade" mode="out-in">
      <component :is="Component" />
    </Transition>
  </RouterView>
</template>

<style>
.hv-route-fade-enter-active,
.hv-route-fade-leave-active {
  transition:
    opacity 220ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.hv-route-fade-enter-from {
  opacity: 0;
  transform: translate3d(0, 6px, 0);
}

.hv-route-fade-leave-to {
  opacity: 0;
  transform: translate3d(0, -4px, 0);
}

@media (prefers-reduced-motion: reduce) {
  .hv-route-fade-enter-active,
  .hv-route-fade-leave-active {
    transition: opacity 120ms ease;
  }

  .hv-route-fade-enter-from,
  .hv-route-fade-leave-to {
    transform: none;
  }
}
</style>
