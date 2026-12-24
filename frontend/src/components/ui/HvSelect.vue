<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Check, ChevronDown } from '@lucide/vue';

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
}

const props = withDefaults(
  defineProps<{
    modelValue: string;
    options: readonly SelectOption[];
    placeholder?: string;
    ariaLabel?: string;
    disabled?: boolean;
    compact?: boolean;
  }>(),
  {
    placeholder: 'Select an option',
    ariaLabel: undefined,
    disabled: false,
    compact: false,
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: string];
  change: [value: string];
}>();

const open = ref(false);
const triggerRef = ref<HTMLButtonElement | null>(null);
const menuRef = ref<HTMLUListElement | null>(null);
const highlightedIndex = ref(0);
const menuStyle = ref<Record<string, string>>({});

const selectedOption = computed(
  () => props.options.find((opt) => opt.value === props.modelValue) ?? null,
);

const uid = `hv-select-${Math.random().toString(36).slice(2, 9)}`;

function updatePosition(): void {
  const trigger = triggerRef.value;
  if (!trigger) return;
  const rect = trigger.getBoundingClientRect();
  const viewportH = window.innerHeight;
  const viewportW = window.innerWidth;
  const estHeight = Math.min(props.options.length * 42 + 16, 268);
  const spaceBelow = viewportH - rect.bottom - 12;
  const openUpward = spaceBelow < estHeight && rect.top > estHeight;

  const width = Math.max(rect.width, 170);
  const left = Math.min(Math.max(8, rect.left), Math.max(8, viewportW - width - 8));

  menuStyle.value = {
    position: 'fixed',
    left: `${Math.round(left)}px`,
    width: `${Math.round(width)}px`,
    ...(openUpward
      ? { bottom: `${Math.round(viewportH - rect.top + 6)}px` }
      : { top: `${Math.round(rect.bottom + 6)}px` }),
  };
}

function openMenu(): void {
  if (props.disabled || props.options.length === 0) return;
  const idx = props.options.findIndex((o) => o.value === props.modelValue);
  highlightedIndex.value = idx >= 0 ? idx : 0;
  open.value = true;
  void nextTick(() => {
    updatePosition();
    scrollHighlightedIntoView();
  });
}

function closeMenu(restoreFocus = false): void {
  if (!open.value) return;
  open.value = false;
  if (restoreFocus) {
    triggerRef.value?.focus();
  }
}

function toggleMenu(): void {
  if (open.value) {
    closeMenu(false);
  } else {
    openMenu();
  }
}

function selectOption(opt: SelectOption): void {
  const changed = opt.value !== props.modelValue;
  emit('update:modelValue', opt.value);
  if (changed) {
    emit('change', opt.value);
  }
  closeMenu(true);
}

function scrollHighlightedIntoView(): void {
  const menu = menuRef.value;
  if (!menu) return;
  const activeEl = menu.children[highlightedIndex.value] as HTMLElement | undefined;
  activeEl?.scrollIntoView({ block: 'nearest' });
}

function onTriggerKeydown(ev: KeyboardEvent): void {
  if (props.disabled) return;

  if (ev.key === 'ArrowDown') {
    ev.preventDefault();
    if (!open.value) {
      openMenu();
    } else {
      highlightedIndex.value = (highlightedIndex.value + 1) % props.options.length;
      scrollHighlightedIntoView();
    }
    return;
  }

  if (ev.key === 'ArrowUp') {
    ev.preventDefault();
    if (!open.value) {
      openMenu();
    } else {
      highlightedIndex.value =
        (highlightedIndex.value - 1 + props.options.length) % props.options.length;
      scrollHighlightedIntoView();
    }
    return;
  }

  if (ev.key === 'Home' && open.value) {
    ev.preventDefault();
    highlightedIndex.value = 0;
    scrollHighlightedIntoView();
    return;
  }

  if (ev.key === 'End' && open.value) {
    ev.preventDefault();
    highlightedIndex.value = Math.max(0, props.options.length - 1);
    scrollHighlightedIntoView();
    return;
  }

  if (ev.key === 'Enter' || ev.key === ' ') {
    ev.preventDefault();
    if (!open.value) {
      openMenu();
    } else {
      const opt = props.options[highlightedIndex.value];
      if (opt) selectOption(opt);
    }
    return;
  }

  if (ev.key === 'Escape' && open.value) {
    ev.preventDefault();
    ev.stopPropagation();
    closeMenu(true);
    return;
  }

  if (ev.key === 'Tab' && open.value) {
    closeMenu(false);
  }
}

function onGlobalPointerDown(ev: PointerEvent): void {
  if (!open.value) return;
  const target = ev.target as Node | null;
  if (!target) return;
  if (triggerRef.value?.contains(target) || menuRef.value?.contains(target)) return;
  closeMenu(false);
}

function onViewportChange(): void {
  if (open.value) {
    updatePosition();
  }
}

watch(open, (isOpen) => {
  if (isOpen) {
    window.addEventListener('pointerdown', onGlobalPointerDown, true);
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);
  } else {
    window.removeEventListener('pointerdown', onGlobalPointerDown, true);
    window.removeEventListener('resize', onViewportChange);
    window.removeEventListener('scroll', onViewportChange, true);
  }
});

onMounted(() => {
  // No listeners needed until opened
});

onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', onGlobalPointerDown, true);
  window.removeEventListener('resize', onViewportChange);
  window.removeEventListener('scroll', onViewportChange, true);
});
</script>

<template>
  <div class="hv-select-wrap" :class="{ 'hv-select-wrap--compact': compact }">
    <button
      ref="triggerRef"
      type="button"
      role="combobox"
      class="hv-select-trigger"
      :class="{
        'hv-select-trigger--open': open,
        'hv-select-trigger--compact': compact,
      }"
      :disabled="disabled"
      :aria-label="ariaLabel"
      :aria-expanded="open"
      :aria-controls="`${uid}-listbox`"
      aria-haspopup="listbox"
      @click="toggleMenu"
      @keydown="onTriggerKeydown"
    >
      <span class="hv-select-value" :class="{ 'hv-select-value--placeholder': !selectedOption }">
        {{ selectedOption?.label ?? placeholder }}
      </span>
      <ChevronDown
        :size="16"
        class="hv-select-chevron"
        :class="{ 'hv-select-chevron--open': open }"
        aria-hidden="true"
      />
    </button>

    <Teleport to="body">
      <Transition name="hv-pop">
        <ul
          v-if="open"
          :id="`${uid}-listbox`"
          ref="menuRef"
          role="listbox"
          class="hv-select-menu"
          :style="menuStyle"
          :aria-label="ariaLabel ?? placeholder"
        >
          <li
            v-for="(opt, idx) in options"
            :key="opt.value"
            role="option"
            class="hv-select-option"
            :class="{
              'hv-select-option--selected': opt.value === modelValue,
              'hv-select-option--active': idx === highlightedIndex,
            }"
            :aria-selected="opt.value === modelValue"
            @mouseenter="highlightedIndex = idx"
            @mousedown.prevent="selectOption(opt)"
          >
            <span class="hv-select-opt-text">
              <span class="hv-select-opt-label">{{ opt.label }}</span>
              <small v-if="opt.description" class="hv-select-opt-desc">{{ opt.description }}</small>
            </span>
            <Check
              v-if="opt.value === modelValue"
              :size="15"
              class="hv-select-check"
              aria-hidden="true"
            />
          </li>
        </ul>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.hv-select-wrap {
  position: relative;
  display: inline-flex;
  width: 100%;
  min-width: 0;
}

.hv-select-wrap--compact {
  width: auto;
  min-width: 164px;
}

.hv-select-trigger {
  width: 100%;
  min-height: 42px;
  padding: 0.52rem 0.9rem;
  border-radius: var(--hv-radius-sm);
  border: 1.5px solid var(--hv-border-light);
  background: var(--hv-bg-cream);
  color: var(--hv-ink-primary);
  font-size: var(--hv-text-sm);
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  text-align: left;
  transition:
    border-color var(--hv-duration-fast) ease,
    background-color var(--hv-duration-fast) ease,
    box-shadow var(--hv-duration-fast) ease;
}

.hv-select-trigger--compact {
  min-height: 40px;
  padding: 0.45rem 0.85rem;
}

.hv-select-trigger:hover:not(:disabled) {
  border-color: rgba(0, 96, 52, 0.48);
  background: var(--hv-bg-white);
}

.hv-select-trigger--open {
  border-color: var(--hv-brand-green);
  background: var(--hv-bg-white);
  box-shadow: 0 0 0 3px rgba(0, 96, 52, 0.14);
}

.hv-select-trigger:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.hv-select-value {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hv-select-value--placeholder {
  color: var(--hv-ink-muted);
}

.hv-select-chevron {
  flex-shrink: 0;
  color: var(--hv-brand-green);
  transition: transform var(--hv-duration-fast) var(--hv-ease-out);
}

.hv-select-chevron--open {
  transform: rotate(180deg);
}
</style>

<style>
.hv-select-menu {
  z-index: 950;
  list-style: none;
  margin: 0;
  padding: 0.35rem;
  max-height: 268px;
  overflow-y: auto;
  border-radius: 16px;
  border: 1px solid rgba(0, 96, 52, 0.16);
  background: rgba(255, 255, 255, 0.98);
  backdrop-filter: blur(12px);
  box-shadow:
    0 18px 40px rgba(3, 40, 23, 0.16),
    0 4px 12px rgba(3, 40, 23, 0.08);
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.hv-select-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  padding: 0.55rem 0.75rem;
  border-radius: 10px;
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-primary);
  cursor: pointer;
  user-select: none;
  transition:
    background-color 120ms ease,
    color 120ms ease;
}

.hv-select-option--active {
  background: var(--hv-bg-cream);
}

.hv-select-option--selected {
  background: rgba(0, 96, 52, 0.1);
  color: var(--hv-brand-green);
  font-weight: 600;
}

.hv-select-option--selected.hv-select-option--active {
  background: rgba(0, 96, 52, 0.15);
}

.hv-select-opt-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.hv-select-opt-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hv-select-opt-desc {
  font-size: var(--hv-text-xs);
  font-weight: 400;
  color: var(--hv-ink-muted);
}

.hv-select-check {
  flex-shrink: 0;
  color: var(--hv-brand-green);
}

.hv-pop-enter-active,
.hv-pop-leave-active {
  transition:
    opacity 150ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 150ms cubic-bezier(0.22, 1, 0.36, 1);
}

.hv-pop-enter-from,
.hv-pop-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.985);
}
</style>
