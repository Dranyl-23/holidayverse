<script setup lang="ts">
import { Compass, X } from '@lucide/vue';
import type { ActiveInspectionCard } from '@/world/scenes/villageInteractables';

defineProps<{
  card: ActiveInspectionCard | null;
}>();

const emit = defineEmits<{
  close: [];
}>();
</script>

<template>
  <Transition name="hv-modal-fade">
    <div
      v-if="card"
      class="hv-inspect-backdrop"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="`inspect-title-${card.id}`"
    >
      <article class="hv-inspect-card">
        <div class="hv-inspect-head">
          <span class="hv-inspect-eyebrow">
            <Compass :size="14" aria-hidden="true" />
            <span>{{ card.eyebrow }}</span>
          </span>
          <button
            type="button"
            class="hv-inspect-close"
            aria-label="Close and return to village"
            @click="emit('close')"
          >
            <X :size="18" aria-hidden="true" />
          </button>
        </div>

        <h3 :id="`inspect-title-${card.id}`" class="hv-inspect-title">{{ card.title }}</h3>
        <p class="hv-inspect-desc">{{ card.description }}</p>

        <ul v-if="card.directions?.length" class="hv-inspect-directions">
          <li v-for="line in card.directions" :key="line">{{ line }}</li>
        </ul>

        <p class="hv-inspect-note">{{ card.phaseNote }}</p>

        <div class="hv-inspect-footer">
          <button type="button" class="hv-inspect-btn" @click="emit('close')">
            Return to Village (Esc)
          </button>
        </div>
      </article>
    </div>
  </Transition>
</template>

<style scoped>
.hv-inspect-backdrop {
  position: absolute;
  inset: 0;
  z-index: 12;
  background: rgba(3, 40, 23, 0.45);
  backdrop-filter: blur(6px);
  display: grid;
  place-items: end center;
  padding: var(--hv-space-5);
}

.hv-inspect-card {
  max-width: 520px;
  width: 100%;
  background: var(--hv-bg-cream);
  color: var(--hv-ink-body);
  border-radius: var(--hv-radius-lg);
  padding: var(--hv-space-5);
  border: 1px solid var(--hv-border-light);
  box-shadow: var(--hv-shadow-elevated);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-3);
}

.hv-inspect-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--hv-space-3);
}

.hv-inspect-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: var(--hv-text-xs);
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--hv-accent-vermilion);
}

.hv-inspect-close {
  width: 40px;
  height: 40px;
  min-height: 40px;
  border-radius: 50%;
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-white);
  color: var(--hv-ink-primary);
  display: grid;
  place-items: center;
}

.hv-inspect-title {
  font-size: 1.65rem;
  color: var(--hv-brand-green);
}

.hv-inspect-desc {
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-primary);
}

.hv-inspect-directions {
  margin: 0;
  padding-left: 1.2rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-body);
}

.hv-inspect-note {
  padding: 0.7rem 0.9rem;
  border-radius: var(--hv-radius-sm);
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  font-size: var(--hv-text-xs);
  color: var(--hv-ink-secondary);
}

.hv-inspect-footer {
  display: flex;
  justify-content: flex-end;
  padding-top: 0.25rem;
}

.hv-inspect-btn {
  padding: 0.6rem 1.35rem;
  border-radius: var(--hv-radius-pill);
  border: none;
  background: var(--hv-brand-green);
  color: var(--hv-ink-on-brand);
  font-size: var(--hv-text-sm);
  font-weight: 600;
}

.hv-modal-fade-enter-active,
.hv-modal-fade-leave-active {
  transition: opacity var(--hv-duration-fast) var(--hv-ease-out);
}

.hv-modal-fade-enter-from,
.hv-modal-fade-leave-to {
  opacity: 0;
}
</style>
