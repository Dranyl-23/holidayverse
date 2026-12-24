<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { CalendarClock, ChevronDown, ChevronLeft, ChevronRight } from '@lucide/vue';

const props = withDefaults(
  defineProps<{
    modelValue: string; // YYYY-MM-DDTHH:mm
    ariaLabel?: string;
  }>(),
  {
    ariaLabel: 'Choose opening date and time',
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

const open = ref(false);
const triggerRef = ref<HTMLButtonElement | null>(null);
const popRef = ref<HTMLDivElement | null>(null);
const popStyle = ref<Record<string, string>>({});

function parseValue(raw: string): {
  year: number;
  month: number;
  day: number;
  hour24: number;
  minute: number;
} {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(raw);
  if (m) {
    return {
      year: Number(m[1]),
      month: Math.min(11, Math.max(0, Number(m[2]) - 1)),
      day: Math.min(31, Math.max(1, Number(m[3]))),
      hour24: Math.min(23, Math.max(0, Number(m[4]))),
      minute: Math.min(59, Math.max(0, Number(m[5]))),
    };
  }
  return { year: 2027, month: 0, day: 1, hour24: 0, minute: 0 };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatValue(parts: {
  year: number;
  month: number;
  day: number;
  hour24: number;
  minute: number;
}): string {
  return `${parts.year}-${pad2(parts.month + 1)}-${pad2(parts.day)}T${pad2(parts.hour24)}:${pad2(parts.minute)}`;
}

const current = computed(() => parseValue(props.modelValue));
const viewYear = ref(current.value.year);
const viewMonth = ref(current.value.month);

watch(
  () => props.modelValue,
  (val) => {
    const parsed = parseValue(val);
    viewYear.value = parsed.year;
    viewMonth.value = parsed.month;
  },
);

const displayHour12 = computed(() => {
  const h = current.value.hour24 % 12;
  return h === 0 ? 12 : h;
});
const displayPeriod = computed<'AM' | 'PM'>(() => (current.value.hour24 >= 12 ? 'PM' : 'AM'));

const friendlyLabel = computed(() => {
  const p = current.value;
  const monthShort = MONTHS[p.month]?.slice(0, 3) ?? 'Jan';
  return `${monthShort} ${p.day}, ${p.year} · ${displayHour12.value}:${pad2(p.minute)} ${displayPeriod.value} (PH Time)`;
});

const calendarCells = computed(() => {
  const firstDow = new Date(viewYear.value, viewMonth.value, 1).getDay();
  const daysInMonth = new Date(viewYear.value, viewMonth.value + 1, 0).getDate();
  const cells: Array<{ key: string; day: number | null }> = [];
  for (let i = 0; i < firstDow; i++) {
    cells.push({ key: `pad-${i}`, day: null });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ key: `d-${viewYear.value}-${viewMonth.value}-${d}`, day: d });
  }
  return cells;
});

function updateParts(
  patch: Partial<{ year: number; month: number; day: number; hour24: number; minute: number }>,
): void {
  const next = { ...current.value, ...patch };
  const maxDay = new Date(next.year, next.month + 1, 0).getDate();
  next.day = Math.min(next.day, maxDay);
  emit('update:modelValue', formatValue(next));
}

function shiftMonth(delta: number): void {
  const dt = new Date(viewYear.value, viewMonth.value + delta, 1);
  viewYear.value = dt.getFullYear();
  viewMonth.value = dt.getMonth();
}

function selectDay(day: number): void {
  updateParts({ year: viewYear.value, month: viewMonth.value, day });
}

function setHour12(hour12: number): void {
  const isPm = displayPeriod.value === 'PM';
  const hour24 = (hour12 % 12) + (isPm ? 12 : 0);
  updateParts({ hour24 });
}

function setPeriod(period: 'AM' | 'PM'): void {
  const h12 = displayHour12.value % 12;
  updateParts({ hour24: period === 'PM' ? h12 + 12 : h12 });
}

function applyPreset(isoLocal: string): void {
  emit('update:modelValue', isoLocal);
  const parsed = parseValue(isoLocal);
  viewYear.value = parsed.year;
  viewMonth.value = parsed.month;
}

function updatePosition(): void {
  const trigger = triggerRef.value;
  if (!trigger) return;
  const rect = trigger.getBoundingClientRect();
  const viewportH = window.innerHeight;
  const viewportW = window.innerWidth;
  const width = Math.min(340, viewportW - 24);
  const measuredHeight = popRef.value?.getBoundingClientRect().height ?? 440;
  const height = Math.min(measuredHeight, viewportH - 24);
  const left = Math.min(Math.max(12, rect.left), Math.max(12, viewportW - width - 12));

  const spaceBelow = viewportH - rect.bottom - 12;
  const spaceAbove = rect.top - 12;

  let top: number;
  if (spaceBelow >= height) {
    top = rect.bottom + 8;
  } else if (spaceAbove >= height) {
    top = rect.top - height - 8;
  } else {
    top = Math.max(12, Math.min(viewportH - height - 12, rect.bottom + 8));
  }

  popStyle.value = {
    position: 'fixed',
    left: `${Math.round(left)}px`,
    top: `${Math.round(top)}px`,
    width: `${Math.round(width)}px`,
  };
}

function toggleOpen(): void {
  open.value = !open.value;
  if (open.value) {
    viewYear.value = current.value.year;
    viewMonth.value = current.value.month;
    void nextTick(() => updatePosition());
  }
}

function onGlobalPointerDown(ev: PointerEvent): void {
  if (!open.value) return;
  const target = ev.target as Node | null;
  if (!target) return;
  if (triggerRef.value?.contains(target) || popRef.value?.contains(target)) return;
  open.value = false;
}

function onGlobalKeydown(ev: KeyboardEvent): void {
  if (ev.key === 'Escape' && open.value) {
    ev.stopPropagation();
    open.value = false;
    triggerRef.value?.focus();
  }
}

watch(open, (isOpen) => {
  if (isOpen) {
    window.addEventListener('pointerdown', onGlobalPointerDown, true);
    window.addEventListener('keydown', onGlobalKeydown, true);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
  } else {
    window.removeEventListener('pointerdown', onGlobalPointerDown, true);
    window.removeEventListener('keydown', onGlobalKeydown, true);
    window.removeEventListener('resize', updatePosition);
    window.removeEventListener('scroll', updatePosition, true);
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', onGlobalPointerDown, true);
  window.removeEventListener('keydown', onGlobalKeydown, true);
  window.removeEventListener('resize', updatePosition);
  window.removeEventListener('scroll', updatePosition, true);
});
</script>

<template>
  <div class="hv-dt-wrap">
    <button
      ref="triggerRef"
      type="button"
      class="hv-dt-trigger"
      :class="{ 'hv-dt-trigger--open': open }"
      :aria-label="ariaLabel"
      :aria-expanded="open"
      aria-haspopup="dialog"
      @click="toggleOpen"
    >
      <span class="hv-dt-left">
        <CalendarClock :size="16" class="hv-dt-icon" aria-hidden="true" />
        <span>{{ friendlyLabel }}</span>
      </span>
      <ChevronDown
        :size="16"
        class="hv-dt-chevron"
        :class="{ 'hv-dt-chevron--open': open }"
        aria-hidden="true"
      />
    </button>

    <Teleport to="body">
      <Transition name="hv-pop">
        <div
          v-if="open"
          ref="popRef"
          class="hv-dt-popover"
          :style="popStyle"
          role="dialog"
          :aria-label="ariaLabel"
        >
          <div class="hv-dt-presets">
            <button type="button" class="hv-dt-preset" @click="applyPreset('2027-01-01T00:00')">
              New Year 2027
            </button>
            <button type="button" class="hv-dt-preset" @click="applyPreset('2027-06-01T09:00')">
              Mid-Year 2027
            </button>
            <button type="button" class="hv-dt-preset" @click="applyPreset('2027-12-25T00:00')">
              Christmas 2027
            </button>
          </div>

          <div class="hv-dt-cal-head">
            <button type="button" class="hv-dt-nav" aria-label="Previous month" @click="shiftMonth(-1)">
              <ChevronLeft :size="16" aria-hidden="true" />
            </button>
            <strong>{{ MONTHS[viewMonth] }} {{ viewYear }}</strong>
            <button type="button" class="hv-dt-nav" aria-label="Next month" @click="shiftMonth(1)">
              <ChevronRight :size="16" aria-hidden="true" />
            </button>
          </div>

          <div class="hv-dt-weekdays">
            <span v-for="w in WEEKDAYS" :key="w">{{ w }}</span>
          </div>

          <div class="hv-dt-days">
            <template v-for="cell in calendarCells" :key="cell.key">
              <span v-if="cell.day === null" class="hv-dt-empty" />
              <button
                v-else
                type="button"
                class="hv-dt-day"
                :class="{
                  'hv-dt-day--selected':
                    cell.day === current.day &&
                    viewMonth === current.month &&
                    viewYear === current.year,
                }"
                @click="selectDay(cell.day)"
              >
                {{ cell.day }}
              </button>
            </template>
          </div>

          <div class="hv-dt-time-row">
            <span class="hv-dt-time-label">Time</span>
            <div class="hv-dt-time-controls">
              <button
                type="button"
                class="hv-dt-step"
                aria-label="Previous hour"
                @click="setHour12(displayHour12 === 1 ? 12 : displayHour12 - 1)"
              >
                −
              </button>
              <span class="hv-dt-num">{{ pad2(displayHour12) }}</span>
              <button
                type="button"
                class="hv-dt-step"
                aria-label="Next hour"
                @click="setHour12(displayHour12 === 12 ? 1 : displayHour12 + 1)"
              >
                +
              </button>

              <span class="hv-dt-colon">:</span>

              <button
                type="button"
                class="hv-dt-step"
                aria-label="Decrease minutes"
                @click="updateParts({ minute: (current.minute + 45) % 60 })"
              >
                −
              </button>
              <span class="hv-dt-num">{{ pad2(current.minute) }}</span>
              <button
                type="button"
                class="hv-dt-step"
                aria-label="Increase minutes"
                @click="updateParts({ minute: (current.minute + 15) % 60 })"
              >
                +
              </button>

              <div class="hv-dt-ampm" role="group" aria-label="AM or PM">
                <button
                  type="button"
                  :class="{ 'hv-dt-ampm--active': displayPeriod === 'AM' }"
                  @click="setPeriod('AM')"
                >
                  AM
                </button>
                <button
                  type="button"
                  :class="{ 'hv-dt-ampm--active': displayPeriod === 'PM' }"
                  @click="setPeriod('PM')"
                >
                  PM
                </button>
              </div>
            </div>
          </div>

          <button type="button" class="hv-dt-done" @click="open = false">
            Confirm Date &amp; Time
          </button>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.hv-dt-wrap {
  width: 100%;
}

.hv-dt-trigger {
  width: 100%;
  min-height: 44px;
  padding: 0.55rem 0.9rem;
  border-radius: var(--hv-radius-sm);
  border: 1.5px solid var(--hv-border-light);
  background: var(--hv-bg-cream);
  color: var(--hv-ink-primary);
  font-size: var(--hv-text-sm);
  font-weight: 500;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  transition:
    border-color var(--hv-duration-fast) ease,
    background-color var(--hv-duration-fast) ease,
    box-shadow var(--hv-duration-fast) ease;
}

.hv-dt-trigger:hover {
  border-color: rgba(0, 96, 52, 0.48);
  background: var(--hv-bg-white);
}

.hv-dt-trigger--open {
  border-color: var(--hv-brand-green);
  background: var(--hv-bg-white);
  box-shadow: 0 0 0 3px rgba(0, 96, 52, 0.14);
}

.hv-dt-left {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
}

.hv-dt-icon,
.hv-dt-chevron {
  color: var(--hv-brand-green);
  flex-shrink: 0;
}

.hv-dt-chevron {
  transition: transform var(--hv-duration-fast) var(--hv-ease-out);
}

.hv-dt-chevron--open {
  transform: rotate(180deg);
}
</style>

<style>
.hv-dt-popover {
  z-index: 960;
  padding: 0.9rem;
  max-height: calc(100dvh - 24px);
  overflow-y: auto;
  border-radius: 20px;
  border: 1px solid rgba(0, 96, 52, 0.16);
  background: rgba(255, 255, 255, 0.99);
  box-shadow:
    0 22px 48px rgba(3, 40, 23, 0.18),
    0 4px 12px rgba(3, 40, 23, 0.08);
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.hv-dt-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.hv-dt-preset {
  min-height: 28px;
  padding: 0.2rem 0.65rem;
  border-radius: 9999px;
  border: 1px solid rgba(0, 96, 52, 0.22);
  background: var(--hv-bg-cream);
  color: var(--hv-brand-green);
  font-size: 0.72rem;
  font-weight: 600;
}

.hv-dt-preset:hover {
  background: rgba(0, 96, 52, 0.1);
}

.hv-dt-cal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--hv-brand-green);
  font-size: var(--hv-text-sm);
}

.hv-dt-nav {
  width: 32px;
  height: 32px;
  min-height: 32px;
  border-radius: 50%;
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-cream);
  color: var(--hv-brand-green);
  display: grid;
  place-items: center;
}

.hv-dt-weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--hv-ink-muted);
}

.hv-dt-days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 0.2rem;
}

.hv-dt-day {
  width: 32px;
  height: 32px;
  min-height: 32px;
  margin: 0 auto;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: var(--hv-ink-primary);
  font-size: 0.8rem;
  font-weight: 500;
  display: grid;
  place-items: center;
}

.hv-dt-day:hover {
  background: var(--hv-bg-cream);
  color: var(--hv-brand-green);
}

.hv-dt-day--selected {
  background: var(--hv-brand-green);
  color: #ffffff;
  font-weight: 700;
}

.hv-dt-day--selected:hover {
  background: var(--hv-brand-green-hover);
  color: #ffffff;
}

.hv-dt-time-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding-top: 0.65rem;
  border-top: 1px solid var(--hv-border-light);
}

.hv-dt-time-label {
  font-size: var(--hv-text-xs);
  font-weight: 700;
  color: var(--hv-ink-muted);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.hv-dt-time-controls {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.hv-dt-step {
  width: 28px;
  height: 28px;
  min-height: 28px;
  border-radius: 8px;
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-cream);
  color: var(--hv-brand-green);
  font-weight: 700;
  display: grid;
  place-items: center;
}

.hv-dt-num {
  min-width: 24px;
  text-align: center;
  font-family: var(--hv-font-mono);
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--hv-ink-primary);
}

.hv-dt-colon {
  font-weight: 700;
  color: var(--hv-ink-muted);
  padding: 0 0.05rem;
}

.hv-dt-ampm {
  display: inline-flex;
  margin-left: 0.25rem;
  padding: 2px;
  border-radius: 9999px;
  background: var(--hv-bg-cream);
  border: 1px solid var(--hv-border-light);
}

.hv-dt-ampm button {
  min-height: 26px;
  padding: 0 0.5rem;
  border-radius: 9999px;
  border: none;
  background: transparent;
  color: var(--hv-ink-muted);
  font-size: 0.72rem;
  font-weight: 700;
}

.hv-dt-ampm button.hv-dt-ampm--active {
  background: var(--hv-brand-green);
  color: #ffffff;
}

.hv-dt-done {
  min-height: 38px;
  border-radius: 9999px;
  border: none;
  background: var(--hv-brand-green);
  color: #ffffff;
  font-size: var(--hv-text-xs);
  font-weight: 600;
}

.hv-dt-done:hover {
  background: var(--hv-brand-green-hover);
}
</style>
