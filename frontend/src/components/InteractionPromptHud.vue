<script setup lang="ts">
import { Sparkles } from '@lucide/vue';
import type { ActiveInteractionPrompt } from '@/contracts';

defineProps<{
  prompt: ActiveInteractionPrompt | null;
  elevatedForTouch?: boolean;
  compactLandscape?: boolean;
}>();

const emit = defineEmits<{
  activate: [];
}>();
</script>

<template>
  <Transition name="hv-prompt-fade">
    <div
      v-if="prompt"
      class="hv-prompt-wrap"
      :class="{
        'hv-prompt-wrap--touch': elevatedForTouch && !compactLandscape,
        'hv-prompt-wrap--landscape': compactLandscape,
      }"
      role="status"
      aria-live="polite"
    >
      <button type="button" class="hv-prompt-pill" @click="emit('activate')">
        <kbd v-if="!elevatedForTouch" class="hv-prompt-key" aria-hidden="true">E</kbd>
        <Sparkles :size="16" class="hv-prompt-icon" aria-hidden="true" />
        <span class="hv-prompt-text">
          <strong>{{ prompt.actionHint }}</strong>
          <small v-if="!elevatedForTouch">{{ prompt.promptLabel }}</small>
        </span>
      </button>
    </div>
  </Transition>
</template>

<style scoped>
.hv-prompt-wrap {
  position: absolute;
  left: 50%;
  bottom: 4.5rem;
  transform: translateX(-50%);
  z-index: 6;
  pointer-events: auto;
  max-width: calc(100% - 2rem);
}

.hv-prompt-wrap--touch {
  bottom: 12.25rem;
}

.hv-prompt-wrap--landscape {
  bottom: 3.55rem;
}

.hv-prompt-wrap--landscape .hv-prompt-pill {
  min-height: 38px;
  padding: 0.35rem 0.95rem;
}

.hv-prompt-wrap--landscape .hv-prompt-text strong {
  font-size: 0.78rem;
  white-space: nowrap;
}

.hv-prompt-wrap--touch .hv-prompt-pill {
  min-height: 42px;
  padding: 0.45rem 1.05rem;
}

.hv-prompt-wrap--touch .hv-prompt-text strong {
  font-size: 0.82rem;
  white-space: nowrap;
}

.hv-prompt-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  min-height: 48px;
  padding: 0.55rem 1.25rem 0.55rem 0.7rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid rgba(255, 255, 255, 0.25);
  background: rgba(3, 40, 23, 0.9);
  backdrop-filter: blur(12px);
  color: var(--hv-ink-on-dark);
  box-shadow: 0 12px 30px rgba(3, 40, 23, 0.35);
  transition: transform var(--hv-duration-fast) var(--hv-ease-out);
}

.hv-prompt-pill:hover {
  transform: translateY(-1px);
  border-color: var(--hv-brand-emerald-bright);
}

.hv-prompt-key {
  display: inline-grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--hv-accent-vermilion);
  color: var(--hv-ink-on-brand);
  font-family: var(--hv-font-display);
  font-weight: 700;
  font-size: 0.85rem;
  flex-shrink: 0;
}

.hv-prompt-icon {
  color: var(--hv-brand-emerald-bright);
  flex-shrink: 0;
}

.hv-prompt-text {
  display: flex;
  flex-direction: column;
  text-align: left;
  line-height: 1.2;
}

.hv-prompt-text strong {
  font-size: 0.9rem;
  font-weight: 600;
}

.hv-prompt-text small {
  font-size: 0.74rem;
  color: var(--hv-ink-on-dark-muted);
}

.hv-prompt-fade-enter-active,
.hv-prompt-fade-leave-active {
  transition:
    opacity var(--hv-duration-fast) var(--hv-ease-out),
    transform var(--hv-duration-fast) var(--hv-ease-out);
}

.hv-prompt-fade-enter-from,
.hv-prompt-fade-leave-to {
  opacity: 0;
  transform: translate(-50%, 8px);
}
</style>
