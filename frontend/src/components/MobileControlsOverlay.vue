<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { ArrowUp, Hand, MoveHorizontal, Sparkles } from '@lucide/vue';

const props = defineProps<{
  hasActivePrompt: boolean;
  promptActionHint?: string;
  hasBottomDock?: boolean;
  isExpanded?: boolean;
  rotated90?: boolean;
  compactLandscape?: boolean;
  reducedMotion?: boolean;
}>();

const emit = defineEmits<{
  'joystick-move': [x: number, y: number, sprint: boolean];
  'look-delta': [dx: number, dy: number];
  interact: [];
  jump: [];
}>();

const joyZoneEl = ref<HTMLElement | null>(null);
const isJoyActive = ref(false);
const isSprinting = ref(false);
const isLooking = ref(false);
const showLookHint = ref(true);

// Floating thumbstick origin offset relative to its resting corner anchor (in local control coords)
const joyOriginX = ref(0);
const joyOriginY = ref(0);
const knobX = ref(0);
const knobY = ref(0);
const knobAngleDeg = ref(0);
const knobMagnitude = ref(0);

const JOY_MAX_RADIUS = 42;
const JOY_DEADZONE = 0.1;
const JOY_SPRINT_THRESHOLD = 0.84;

let joyPointerId: number | null = null;
let joyCenterClientX = 0;
let joyCenterClientY = 0;

let lookPointerId: number | null = null;
let lookStartClientX = 0;
let lookStartClientY = 0;
let lookGestureLocked = false;
let lastLookClientX = 0;
let lastLookClientY = 0;
let lastLookTimeMs = 0;
let lookVelX = 0;
let lookVelY = 0;
let inertiaRafId: number | null = null;
let hintTimerId: number | null = null;

const compactActionLabel = computed(() => {
  const hint = (props.promptActionHint ?? '').toLowerCase();
  if (hint.includes('sit')) return 'Sit';
  if (hint.includes('return') || hint.includes('exit')) return 'Exit';
  if (hint.includes('open') || hint.includes('letter') || hint.includes('read')) return 'Open';
  if (hint.includes('enter') || hint.includes('visit') || hint.includes('step')) return 'Enter';
  return 'Use';
});

function hapticTick(ms = 8): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch {
    // Haptics are optional and unsupported on iOS Safari
  }
}

function stopLookInertia(): void {
  if (inertiaRafId !== null) {
    window.cancelAnimationFrame(inertiaRafId);
    inertiaRafId = null;
  }
  lookVelX = 0;
  lookVelY = 0;
}

function startLookInertia(): void {
  if (props.reducedMotion) {
    stopLookInertia();
    return;
  }
  if (Math.hypot(lookVelX, lookVelY) < 0.08) {
    stopLookInertia();
    return;
  }

  let prevMs = performance.now();
  const step = (nowMs: number) => {
    const dtMs = Math.min(34, Math.max(4, nowMs - prevMs));
    prevMs = nowMs;

    emit('look-delta', lookVelX * dtMs, lookVelY * dtMs);

    const decay = Math.exp(-0.011 * dtMs);
    lookVelX *= decay;
    lookVelY *= decay;

    if (Math.hypot(lookVelX, lookVelY) < 0.035) {
      inertiaRafId = null;
      lookVelX = 0;
      lookVelY = 0;
      return;
    }
    inertiaRafId = window.requestAnimationFrame(step);
  };

  inertiaRafId = window.requestAnimationFrame(step);
}

function resetJoystick(): void {
  detachWindowJoyListeners();
  joyPointerId = null;
  isJoyActive.value = false;
  isSprinting.value = false;
  joyOriginX.value = 0;
  joyOriginY.value = 0;
  knobX.value = 0;
  knobY.value = 0;
  knobMagnitude.value = 0;
  emit('joystick-move', 0, 0, false);
}

function onJoyZoneDown(ev: PointerEvent): void {
  if (joyPointerId !== null || !joyZoneEl.value) return;
  ev.stopPropagation();

  const rect = joyZoneEl.value.getBoundingClientRect();
  const baseRadius = props.compactLandscape ? 46 : 54;
  // Resting visual center inside joyZoneEl (lower-left corner with comfortable margin)
  const localRestX = baseRadius + 8;
  const localRestY = (props.rotated90 ? rect.width : rect.height) - baseRadius - 8;

  // Convert client touch point into local unrotated coordinates inside joyZoneEl
  let localTouchX: number;
  let localTouchY: number;
  if (props.rotated90) {
    localTouchX = ev.clientY - rect.top;
    localTouchY = rect.right - ev.clientX;
  } else {
    localTouchX = ev.clientX - rect.left;
    localTouchY = ev.clientY - rect.top;
  }

  const maxLocalW = props.rotated90 ? rect.height : rect.width;
  const maxLocalH = props.rotated90 ? rect.width : rect.height;

  const clampedX = Math.max(baseRadius, Math.min(maxLocalW - baseRadius, localTouchX));
  const clampedY = Math.max(baseRadius, Math.min(maxLocalH - baseRadius, localTouchY));

  joyOriginX.value = clampedX - localRestX;
  joyOriginY.value = clampedY - localRestY;

  // Store screen-space coordinates of the floating joystick origin for drag deltas
  if (props.rotated90) {
    joyCenterClientX = rect.right - clampedY;
    joyCenterClientY = rect.top + clampedX;
  } else {
    joyCenterClientX = rect.left + clampedX;
    joyCenterClientY = rect.top + clampedY;
  }

  joyPointerId = ev.pointerId;
  isJoyActive.value = true;
  try {
    joyZoneEl.value.setPointerCapture(ev.pointerId);
  } catch {
    // Fallback window listeners handle drag seamlessly when pointer capture is unsupported
  }
  window.addEventListener('pointermove', onWindowJoyMove);
  window.addEventListener('pointerup', onWindowJoyUp);
  window.addEventListener('pointercancel', onWindowJoyUp);
  updateJoystickFromEvent(ev);
}

function detachWindowJoyListeners(): void {
  window.removeEventListener('pointermove', onWindowJoyMove);
  window.removeEventListener('pointerup', onWindowJoyUp);
  window.removeEventListener('pointercancel', onWindowJoyUp);
}

function onWindowJoyMove(ev: PointerEvent): void {
  if (ev.pointerId !== joyPointerId) return;
  updateJoystickFromEvent(ev);
}

function onWindowJoyUp(ev: PointerEvent): void {
  if (ev.pointerId !== joyPointerId) return;
  resetJoystick();
}

function onJoyZoneMove(ev: PointerEvent): void {
  if (ev.pointerId !== joyPointerId) return;
  ev.stopPropagation();
  updateJoystickFromEvent(ev);
}

function onJoyZoneUp(ev: PointerEvent): void {
  if (ev.pointerId !== joyPointerId) return;
  ev.stopPropagation();
  resetJoystick();
}

function updateJoystickFromEvent(ev: PointerEvent): void {
  const screenDx = ev.clientX - joyCenterClientX;
  const screenDy = ev.clientY - joyCenterClientY;
  const rawDx = props.rotated90 ? screenDy : screenDx;
  const rawDy = props.rotated90 ? -screenDx : screenDy;

  const dist = Math.hypot(rawDx, rawDy);
  const maxR = props.compactLandscape ? 36 : JOY_MAX_RADIUS;
  const clampedDist = Math.min(dist, maxR);
  const angle = Math.atan2(rawDy, rawDx);

  const dx = dist > 0 ? Math.cos(angle) * clampedDist : 0;
  const dy = dist > 0 ? Math.sin(angle) * clampedDist : 0;

  knobX.value = dx;
  knobY.value = dy;
  knobAngleDeg.value = (angle * 180) / Math.PI;

  const rawMag = clampedDist / maxR;
  knobMagnitude.value = rawMag;

  if (rawMag < JOY_DEADZONE) {
    isSprinting.value = false;
    emit('joystick-move', 0, 0, false);
    return;
  }

  // Smooth non-linear sensitivity curve: gentle precision walk near center, brisk speed at rim
  const normalized = (rawMag - JOY_DEADZONE) / (1 - JOY_DEADZONE);
  const curved = normalized * (0.48 + 0.52 * normalized);
  const sprint = rawMag >= JOY_SPRINT_THRESHOLD;
  isSprinting.value = sprint;

  const outX = Math.cos(angle) * curved;
  const outY = -Math.sin(angle) * curved;
  emit('joystick-move', outX, outY, sprint);
}

function onLookSurfaceDown(ev: PointerEvent): void {
  if (lookPointerId !== null) return;
  if (ev.pointerType === 'mouse' && ev.button !== 0 && ev.button !== 2) return;

  stopLookInertia();

  lookPointerId = ev.pointerId;
  lookStartClientX = ev.clientX;
  lookStartClientY = ev.clientY;
  lastLookClientX = ev.clientX;
  lastLookClientY = ev.clientY;
  lastLookTimeMs = performance.now();

  if (props.isExpanded || ev.pointerType === 'mouse') {
    // Fullscreen touch OR desktop mouse drag (when touch controls are manually enabled) orbits immediately
    lookGestureLocked = true;
    isLooking.value = true;
    showLookHint.value = false;
    ev.stopPropagation();
    try {
      (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    } catch {
      // Ignore synthetic events without active pointer
    }
  } else {
    // Inline touch mode yields vertical swipes to native browser page scrolling (touch-action: pan-y)
    // and only engages horizontal camera orbiting once a clear sideways swipe is detected.
    lookGestureLocked = false;
  }
}

function onLookSurfaceMove(ev: PointerEvent): void {
  if (ev.pointerId !== lookPointerId) return;

  if (!lookGestureLocked) {
    const totalDx = Math.abs(ev.clientX - lookStartClientX);
    const totalDy = Math.abs(ev.clientY - lookStartClientY);

    // Yield immediately to native vertical page scroll when vertical motion leads
    if (totalDy > 8 && totalDy >= totalDx * 0.9) {
      lookPointerId = null;
      return;
    }

    if (totalDx > 8 && totalDx > totalDy * 1.15) {
      lookGestureLocked = true;
      isLooking.value = true;
      showLookHint.value = false;
      lastLookClientX = ev.clientX;
      lastLookClientY = ev.clientY;
      lastLookTimeMs = performance.now();
      try {
        (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
      } catch {
        // Ignore if pointer already released
      }
    } else {
      return;
    }
  }

  ev.stopPropagation();

  const nowMs = performance.now();
  const dtMs = Math.max(4, nowMs - lastLookTimeMs);
  const screenDx = ev.clientX - lastLookClientX;
  const screenDy = ev.clientY - lastLookClientY;
  lastLookClientX = ev.clientX;
  lastLookClientY = ev.clientY;
  lastLookTimeMs = nowMs;

  const dx = props.rotated90 ? screenDy : screenDx;
  // Allow full vertical pitch on mouse drags and fullscreen touch; keep inline touch horizontal-only for smooth page scroll
  const allowVertical = props.isExpanded || ev.pointerType === 'mouse';
  const dy = allowVertical ? (props.rotated90 ? -screenDx : screenDy) : 0;

  // Exponentially smoothed release velocity for natural touch-camera momentum
  const instVx = dx / dtMs;
  const instVy = dy / dtMs;
  lookVelX = lookVelX * 0.45 + instVx * 0.55;
  lookVelY = lookVelY * 0.45 + instVy * 0.55;

  emit('look-delta', dx, dy);
}

function onLookSurfaceUp(ev: PointerEvent): void {
  if (ev.pointerId !== lookPointerId) return;
  const wasLocked = lookGestureLocked;
  lookPointerId = null;
  lookGestureLocked = false;
  isLooking.value = false;

  if (!wasLocked) {
    stopLookInertia();
    return;
  }

  ev.stopPropagation();

  // Only coast if finger moved within the last 75ms (holding still before lift stops cleanly)
  if (performance.now() - lastLookTimeMs < 75) {
    startLookInertia();
  } else {
    stopLookInertia();
  }
}

function onTapInteract(): void {
  hapticTick(12);
  emit('interact');
}

function onTapJump(): void {
  hapticTick(8);
  emit('jump');
}

onMounted(() => {
  hintTimerId = window.setTimeout(() => {
    showLookHint.value = false;
  }, 4200);
});

onBeforeUnmount(() => {
  if (hintTimerId !== null) {
    window.clearTimeout(hintTimerId);
    hintTimerId = null;
  }
  stopLookInertia();
  resetJoystick();
  lookPointerId = null;
});
</script>

<template>
  <!-- Seamless Full-Canvas Touch-Look Surface (pan-y inline for smooth page scrolling; full 360 in fullscreen) -->
  <div
    class="hv-touch-look-surface"
    :class="{ 'hv-touch-look-surface--fullscreen': isExpanded }"
    aria-label="Drag anywhere to rotate camera"
    @pointerdown="onLookSurfaceDown"
    @pointermove="onLookSurfaceMove"
    @pointerup="onLookSurfaceUp"
    @pointercancel="onLookSurfaceUp"
    @lostpointercapture="onLookSurfaceUp"
  />

  <!-- Brief Auto-Fading Touch Onboarding Hint -->
  <Transition name="hv-hint-fade">
    <div
      v-if="showLookHint && !hasActivePrompt"
      class="hv-look-hint"
      :class="{
        'hv-look-hint--no-dock': !hasBottomDock,
        'hv-look-hint--landscape': compactLandscape,
      }"
      aria-hidden="true"
    >
      <MoveHorizontal :size="13" />
      <span>{{ isExpanded ? 'Swipe anywhere to look' : 'Swipe sideways to look · Scroll freely' }}</span>
    </div>
  </Transition>

  <!-- Ergonomic Dual-Thumb Controller Layer -->
  <div
    class="hv-mobile-controls"
    :class="{
      'hv-mobile-controls--no-dock': !hasBottomDock,
      'hv-mobile-controls--landscape': compactLandscape,
    }"
    aria-label="Touch movement and action controls"
  >
    <!-- Generous Lower-Left Floating Thumbstick Zone -->
    <div
      ref="joyZoneEl"
      class="hv-joy-zone"
      role="application"
      aria-label="Virtual movement joystick"
      @pointerdown="onJoyZoneDown"
      @pointermove="onJoyZoneMove"
      @pointerup="onJoyZoneUp"
      @pointercancel="onJoyZoneUp"
      @lostpointercapture="resetJoystick"
    >
      <div
        class="hv-joystick-base"
        :class="{
          'hv-joystick-base--active': isJoyActive,
          'hv-joystick-base--sprint': isSprinting,
        }"
        :style="{ transform: `translate(${joyOriginX}px, ${joyOriginY}px)` }"
      >
        <!-- Subtle Directional Compass Ticks -->
        <span class="hv-joy-tick hv-joy-tick--n" aria-hidden="true" />
        <span class="hv-joy-tick hv-joy-tick--s" aria-hidden="true" />
        <span class="hv-joy-tick hv-joy-tick--e" aria-hidden="true" />
        <span class="hv-joy-tick hv-joy-tick--w" aria-hidden="true" />

        <!-- Dynamic Heading Glow Arc -->
        <div
          v-if="knobMagnitude >= 0.1"
          class="hv-joy-heading"
          :class="{ 'hv-joy-heading--sprint': isSprinting }"
          :style="{
            transform: `rotate(${knobAngleDeg}deg)`,
            opacity: Math.min(1, knobMagnitude * 1.15),
          }"
          aria-hidden="true"
        />

        <!-- Tactile Glass Thumb Knob -->
        <div
          class="hv-joystick-knob"
          :class="{
            'hv-joystick-knob--active': isJoyActive,
            'hv-joystick-knob--sprint': isSprinting,
          }"
          :style="{ transform: `translate(${knobX}px, ${knobY}px)` }"
        />
      </div>
    </div>

    <!-- Clean Lower-Right Ergonomic Thumb Action Arc -->
    <div class="hv-action-arc">
      <Transition name="hv-orb-pop">
        <button
          v-if="hasActivePrompt"
          type="button"
          class="hv-touch-btn hv-touch-btn--interact"
          :aria-label="promptActionHint ?? 'Interact'"
          @pointerdown.stop
          @click.stop="onTapInteract"
        >
          <Sparkles v-if="compactActionLabel === 'Open'" :size="18" aria-hidden="true" />
          <Hand v-else :size="18" aria-hidden="true" />
          <span class="hv-touch-label">{{ compactActionLabel }}</span>
        </button>
      </Transition>

      <button
        type="button"
        class="hv-touch-btn hv-touch-btn--jump"
        aria-label="Jump"
        @pointerdown.stop
        @click.stop="onTapJump"
      >
        <ArrowUp :size="20" aria-hidden="true" />
      </button>
    </div>
  </div>
</template>

<style scoped>
/* Full-screen invisible swipe-to-look layer: pan-y inline so vertical page scroll never traps fingers */
.hv-touch-look-surface {
  position: absolute;
  inset: 0;
  z-index: 3;
  pointer-events: auto;
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}

.hv-touch-look-surface--fullscreen {
  touch-action: none;
}

.hv-look-hint {
  position: absolute;
  left: 50%;
  bottom: 4.7rem;
  transform: translateX(-50%);
  z-index: 4;
  pointer-events: none;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.32rem 0.78rem;
  border-radius: var(--hv-radius-pill);
  background: rgba(3, 40, 23, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(8px);
  color: rgba(248, 245, 241, 0.88);
  font-size: 0.72rem;
  font-weight: 500;
  white-space: nowrap;
}

.hv-look-hint--no-dock {
  bottom: 1.25rem;
}

.hv-look-hint--landscape {
  bottom: 3.65rem;
}

.hv-hint-fade-enter-active,
.hv-hint-fade-leave-active {
  transition: opacity 420ms ease, transform 420ms ease;
}

.hv-hint-fade-enter-from,
.hv-hint-fade-leave-to {
  opacity: 0;
  transform: translate(-50%, 6px);
}

/* Ergonomic Bottom Controller Layer */
.hv-mobile-controls {
  position: absolute;
  left: 0.75rem;
  right: 0.85rem;
  bottom: 4.15rem;
  z-index: 5;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  pointer-events: none;
}

/* Inside interiors (Letter House) where bottom landmark dock is hidden, seat controls comfortably low */
.hv-mobile-controls--no-dock {
  bottom: 0.95rem;
}

/* Generous invisible left-thumb capture zone so thumb never misses the joystick */
.hv-joy-zone {
  position: relative;
  pointer-events: auto;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  width: min(46%, 184px);
  height: 158px;
  display: flex;
  align-items: flex-end;
  justify-content: flex-start;
  padding: 8px;
}

.hv-joystick-base {
  position: relative;
  width: 108px;
  height: 108px;
  border-radius: 50%;
  background: radial-gradient(
    circle at 50% 50%,
    rgba(3, 40, 23, 0.24) 0%,
    rgba(3, 40, 23, 0.52) 100%
  );
  border: 1.5px solid rgba(255, 255, 255, 0.24);
  box-shadow:
    inset 0 0 0 1px rgba(232, 198, 122, 0.14),
    0 10px 24px rgba(1, 18, 10, 0.24);
  backdrop-filter: blur(8px);
  display: grid;
  place-items: center;
  opacity: 0.78;
  pointer-events: none;
  transition:
    opacity 180ms ease,
    border-color 180ms ease,
    box-shadow 180ms ease,
    transform 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

.hv-joystick-base--active {
  opacity: 1;
  border-color: rgba(255, 255, 255, 0.42);
  transition:
    opacity 120ms ease,
    border-color 140ms ease,
    box-shadow 140ms ease;
}

.hv-joystick-base--sprint {
  border-color: rgba(232, 198, 122, 0.85);
  box-shadow:
    inset 0 0 14px rgba(232, 198, 122, 0.26),
    0 0 18px rgba(232, 198, 122, 0.28);
}

.hv-joy-tick {
  position: absolute;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: rgba(248, 245, 241, 0.42);
}

.hv-joy-tick--n {
  top: 9px;
  left: 50%;
  transform: translateX(-50%);
}

.hv-joy-tick--s {
  bottom: 9px;
  left: 50%;
  transform: translateX(-50%);
}

.hv-joy-tick--e {
  right: 9px;
  top: 50%;
  transform: translateY(-50%);
}

.hv-joy-tick--w {
  left: 9px;
  top: 50%;
  transform: translateY(-50%);
}

.hv-joy-heading {
  position: absolute;
  inset: -2px;
  border-radius: 50%;
  border: 2.5px solid transparent;
  border-right-color: var(--hv-brand-emerald-bright);
  pointer-events: none;
}

.hv-joy-heading--sprint {
  border-right-color: #f4d382;
}

.hv-joystick-knob {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: radial-gradient(circle at 36% 32%, #ffffff 0%, #f4ede0 68%, #e2d5bf 100%);
  border: 2px solid rgba(0, 96, 52, 0.88);
  box-shadow:
    0 6px 14px rgba(1, 18, 10, 0.34),
    inset 0 1px 2px rgba(255, 255, 255, 0.8);
  pointer-events: none;
  transition: transform 160ms cubic-bezier(0.22, 1, 0.36, 1);
}

.hv-joystick-knob--active {
  transition: none;
  box-shadow:
    0 8px 18px rgba(1, 18, 10, 0.42),
    0 0 0 4px rgba(0, 184, 101, 0.22);
}

.hv-joystick-knob--sprint {
  border-color: var(--hv-accent-vermilion);
  box-shadow:
    0 8px 20px rgba(255, 67, 16, 0.35),
    0 0 0 4px rgba(244, 211, 130, 0.32);
}

/* Ergonomic Bottom-Right Thumb Arc */
.hv-action-arc {
  pointer-events: auto;
  display: flex;
  align-items: flex-end;
  gap: 0.65rem;
  padding-bottom: 8px;
}

.hv-touch-btn {
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 255, 255, 0.28);
  background: rgba(3, 40, 23, 0.72);
  color: var(--hv-ink-on-dark);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  backdrop-filter: blur(10px);
  box-shadow: 0 8px 20px rgba(1, 18, 10, 0.3);
  transition:
    transform 110ms cubic-bezier(0.22, 1, 0.36, 1),
    background-color 140ms ease,
    box-shadow 140ms ease;
}

.hv-touch-btn:active {
  transform: scale(0.91);
}

.hv-touch-btn--jump {
  width: 50px;
  height: 50px;
  min-height: 50px;
}

.hv-touch-btn--interact {
  width: 60px;
  height: 60px;
  min-height: 60px;
  margin-bottom: 10px;
  background: linear-gradient(145deg, #ff5b24 0%, var(--hv-accent-vermilion) 65%, #d92d00 100%);
  border-color: rgba(255, 238, 218, 0.55);
  color: var(--hv-ink-on-brand);
  box-shadow:
    0 10px 24px rgba(255, 67, 16, 0.42),
    0 0 0 4px rgba(255, 67, 16, 0.18);
}

.hv-touch-label {
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  line-height: 1;
}

.hv-orb-pop-enter-active,
.hv-orb-pop-leave-active {
  transition:
    opacity 180ms var(--hv-ease-out),
    transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.hv-orb-pop-enter-from,
.hv-orb-pop-leave-to {
  opacity: 0;
  transform: scale(0.74) translateY(8px);
}

/* Compact Landscape Fullscreen Tuning */
.hv-mobile-controls--landscape {
  left: max(0.85rem, env(safe-area-inset-top));
  right: max(1rem, env(safe-area-inset-bottom));
  bottom: 3.55rem;
}

.hv-mobile-controls--landscape.hv-mobile-controls--no-dock {
  bottom: 0.75rem;
}

.hv-mobile-controls--landscape .hv-joy-zone {
  height: 132px;
}

.hv-mobile-controls--landscape .hv-joystick-base {
  width: 92px;
  height: 92px;
}

.hv-mobile-controls--landscape .hv-joystick-knob {
  width: 38px;
  height: 38px;
}

.hv-mobile-controls--landscape .hv-touch-btn--jump {
  width: 44px;
  height: 44px;
  min-height: 44px;
}

.hv-mobile-controls--landscape .hv-touch-btn--interact {
  width: 54px;
  height: 54px;
  min-height: 54px;
  margin-bottom: 6px;
}
</style>
