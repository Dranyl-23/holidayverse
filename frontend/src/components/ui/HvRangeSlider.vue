<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    modelValue: number;
    min?: number;
    max?: number;
    step?: number;
    accent?: 'evergreen' | 'ember' | 'gold';
    ariaLabel?: string;
  }>(),
  {
    min: 0,
    max: 100,
    step: 1,
    accent: 'evergreen',
    ariaLabel: 'Adjust value',
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: number];
  input: [value: number];
}>();

const pct = computed(() => {
  const span = Math.max(1, props.max - props.min);
  const clamped = Math.min(props.max, Math.max(props.min, props.modelValue));
  return ((clamped - props.min) / span) * 100;
});

function onInput(ev: Event): void {
  const val = Number((ev.target as HTMLInputElement).value);
  emit('update:modelValue', val);
  emit('input', val);
}
</script>

<template>
  <div class="hv-range-shell" :class="`hv-range-shell--${accent}`">
    <div class="hv-range-track" aria-hidden="true">
      <div class="hv-range-fill" :style="{ width: `${pct}%` }" />
    </div>
    <div class="hv-range-thumb" :style="{ left: `${pct}%` }" aria-hidden="true" />
    <input
      class="hv-range-native"
      type="range"
      :min="min"
      :max="max"
      :step="step"
      :value="modelValue"
      :aria-label="ariaLabel"
      @input="onInput"
    >
  </div>
</template>

<style scoped>
.hv-range-shell {
  position: relative;
  width: 100%;
  height: 28px;
  display: flex;
  align-items: center;
  --hv-slider-fill: linear-gradient(90deg, #006034 0%, #00b865 100%);
  --hv-slider-ring: #006034;
}

.hv-range-shell--ember {
  --hv-slider-fill: linear-gradient(90deg, #d93b0a 0%, #ff7028 100%);
  --hv-slider-ring: #e6390a;
}

.hv-range-shell--gold {
  --hv-slider-fill: linear-gradient(90deg, #006034 0%, #c9922c 100%);
  --hv-slider-ring: #006034;
}

.hv-range-track {
  position: relative;
  width: 100%;
  height: 8px;
  border-radius: 9999px;
  background: rgba(0, 96, 52, 0.12);
  overflow: hidden;
  pointer-events: none;
}

.hv-range-fill {
  height: 100%;
  border-radius: 9999px;
  background: var(--hv-slider-fill);
  transition: width 60ms linear;
}

.hv-range-thumb {
  position: absolute;
  top: 50%;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #ffffff;
  border: 2.5px solid var(--hv-slider-ring);
  box-shadow: 0 3px 10px rgba(3, 40, 23, 0.2);
  transform: translate(-50%, -50%);
  pointer-events: none;
  transition:
    transform 120ms ease,
    box-shadow 120ms ease;
}

.hv-range-native {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: pointer;
}

.hv-range-shell:hover .hv-range-thumb {
  transform: translate(-50%, -50%) scale(1.1);
}

.hv-range-shell:has(.hv-range-native:focus-visible) .hv-range-thumb {
  box-shadow: var(--hv-focus-ring);
  transform: translate(-50%, -50%) scale(1.12);
}
</style>
