<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import { ArrowUp, Hand } from '@lucide/vue';

const props = defineProps<{
  hasActivePrompt: boolean;
  promptActionHint?: string;
  rotated90?: boolean;
  compactLandscape?: boolean;
}>();

const emit = defineEmits<{
  'joystick-move': [x: number, y: number];
  'look-delta': [dx: number, dy: number];
  interact: [];
  jump: [];
}>();

const joystickEl = ref<HTMLElement | null>(null);
const knobX = ref(0);
const knobY = ref(0);

let joyPointerId: number | null = null;
let joyCenterX = 0;
let joyCenterY = 0;
const JOY_MAX_RADIUS = 38;

let lookPointerId: number | null = null;
let lastLookX = 0;
let lastLookY = 0;

function resetJoystick(): void {
  joyPointerId = null;
  knobX.value = 0;
  knobY.value = 0;
  emit('joystick-move', 0, 0);
}

function onJoyDown(ev: PointerEvent): void {
  if (joyPointerId !== null || !joystickEl.value) return;
  ev.stopPropagation();
  const rect = joystickEl.value.getBoundingClientRect();
  joyCenterX = rect.left + rect.width / 2;
  joyCenterY = rect.top + rect.height / 2;
  joyPointerId = ev.pointerId;
  joystickEl.value.setPointerCapture(ev.pointerId);
  updateJoystickFromEvent(ev);
}

function onJoyMove(ev: PointerEvent): void {
  if (ev.pointerId !== joyPointerId) return;
  ev.stopPropagation();
  updateJoystickFromEvent(ev);
}

function onJoyUp(ev: PointerEvent): void {
  if (ev.pointerId !== joyPointerId) return;
  ev.stopPropagation();
  resetJoystick();
}

function updateJoystickFromEvent(ev: PointerEvent): void {
  const screenDx = ev.clientX - joyCenterX;
  const screenDy = ev.clientY - joyCenterY;
  // When parent frame is CSS-rotated 90deg clockwise, remap screen offsets into landscape local axes
  const rawDx = props.rotated90 ? screenDy : screenDx;
  const rawDy = props.rotated90 ? -screenDx : screenDy;
  const dist = Math.hypot(rawDx, rawDy);
  const clampedDist = Math.min(dist, JOY_MAX_RADIUS);
  const angle = Math.atan2(rawDy, rawDx);

  const dx = dist > 0 ? Math.cos(angle) * clampedDist : 0;
  const dy = dist > 0 ? Math.sin(angle) * clampedDist : 0;

  knobX.value = dx;
  knobY.value = dy;

  // Landscape Y down is negative forward movement
  const normX = dx / JOY_MAX_RADIUS;
  const normY = -dy / JOY_MAX_RADIUS;
  emit('joystick-move', normX, normY);
}

function onLookDown(ev: PointerEvent): void {
  if (lookPointerId !== null) return;
  ev.stopPropagation();
  lookPointerId = ev.pointerId;
  lastLookX = ev.clientX;
  lastLookY = ev.clientY;
  (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
}

function onLookMove(ev: PointerEvent): void {
  if (ev.pointerId !== lookPointerId) return;
  ev.stopPropagation();
  const screenDx = ev.clientX - lastLookX;
  const screenDy = ev.clientY - lastLookY;
  lastLookX = ev.clientX;
  lastLookY = ev.clientY;
  const dx = props.rotated90 ? screenDy : screenDx;
  const dy = props.rotated90 ? -screenDx : screenDy;
  emit('look-delta', dx, dy);
}

function onLookUp(ev: PointerEvent): void {
  if (ev.pointerId !== lookPointerId) return;
  ev.stopPropagation();
  lookPointerId = null;
}

onBeforeUnmount(() => {
  resetJoystick();
  lookPointerId = null;
});
</script>

<template>
  <div
    class="hv-mobile-controls"
    :class="{ 'hv-mobile-controls--landscape': compactLandscape }"
    aria-label="Touch movement and camera controls"
  >
    <!-- Left Virtual Analog Joystick -->
    <div
      ref="joystickEl"
      class="hv-joystick-base"
      role="application"
      aria-label="Virtual movement joystick"
      @pointerdown="onJoyDown"
      @pointermove="onJoyMove"
      @pointerup="onJoyUp"
      @pointercancel="onJoyUp"
      @lostpointercapture="resetJoystick"
    >
      <div
        class="hv-joystick-knob"
        :style="{ transform: `translate(${knobX}px, ${knobY}px)` }"
      />
    </div>

    <!-- Right Touch Look Zone & Action Buttons -->
    <div class="hv-mobile-right">
      <div
        class="hv-look-pad"
        aria-label="Drag to rotate camera"
        @pointerdown="onLookDown"
        @pointermove="onLookMove"
        @pointerup="onLookUp"
        @pointercancel="onLookUp"
      >
        <span>Look</span>
      </div>

      <div class="hv-action-buttons">
        <button
          v-if="hasActivePrompt"
          type="button"
          class="hv-touch-btn hv-touch-btn--interact"
          :aria-label="promptActionHint ?? 'Interact'"
          @click="emit('interact')"
        >
          <Hand :size="20" aria-hidden="true" />
        </button>

        <button
          type="button"
          class="hv-touch-btn"
          aria-label="Jump"
          @click="emit('jump')"
        >
          <ArrowUp :size="20" aria-hidden="true" />
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.hv-mobile-controls {
  position: absolute;
  left: 1rem;
  right: 1rem;
  bottom: 4.5rem;
  z-index: 5;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  pointer-events: none;
}

.hv-joystick-base {
  pointer-events: auto;
  touch-action: none;
  width: 108px;
  height: 108px;
  border-radius: 50%;
  background: rgba(3, 40, 23, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.24);
  backdrop-filter: blur(8px);
  display: grid;
  place-items: center;
  user-select: none;
}

.hv-joystick-knob {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: var(--hv-bg-cream);
  border: 2px solid var(--hv-brand-green);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
  pointer-events: none;
}

.hv-mobile-right {
  display: flex;
  align-items: flex-end;
  gap: 0.65rem;
  pointer-events: none;
}

.hv-look-pad {
  pointer-events: auto;
  touch-action: none;
  width: 92px;
  height: 92px;
  border-radius: 22px;
  background: rgba(3, 40, 23, 0.48);
  border: 1px dashed rgba(255, 255, 255, 0.28);
  backdrop-filter: blur(6px);
  color: var(--hv-ink-on-dark-muted);
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  display: grid;
  place-items: center;
  user-select: none;
}

.hv-action-buttons {
  pointer-events: auto;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.hv-touch-btn {
  width: 50px;
  height: 50px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.24);
  background: rgba(3, 40, 23, 0.8);
  color: var(--hv-ink-on-dark);
  display: grid;
  place-items: center;
  backdrop-filter: blur(8px);
}

.hv-touch-btn--interact {
  background: var(--hv-accent-vermilion);
  border-color: var(--hv-accent-vermilion);
  color: var(--hv-ink-on-brand);
  box-shadow: 0 8px 20px rgba(255, 67, 16, 0.35);
}

.hv-mobile-controls--landscape {
  left: max(1rem, env(safe-area-inset-top));
  right: max(1rem, env(safe-area-inset-bottom));
  bottom: 3.7rem;
}

.hv-mobile-controls--landscape .hv-joystick-base {
  width: 92px;
  height: 92px;
}

.hv-mobile-controls--landscape .hv-joystick-knob {
  width: 38px;
  height: 38px;
}

.hv-mobile-controls--landscape .hv-look-pad {
  width: 82px;
  height: 82px;
  border-radius: 18px;
}

.hv-mobile-controls--landscape .hv-touch-btn {
  width: 44px;
  height: 44px;
}
</style>
