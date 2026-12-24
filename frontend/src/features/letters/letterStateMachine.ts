import type { LetterCategorySlug, LetterMachineState, PublishedLetter } from '@/contracts';

export type LetterSelectionNotice = 'cycle_reset' | 'any_category' | 'empty_catalog' | null;

export interface LetterMachineContext {
  readonly state: LetterMachineState;
  readonly selectedCategory: LetterCategorySlug | null;
  readonly currentLetter: PublishedLetter | null;
  readonly selectionNotice: LetterSelectionNotice;
  readonly errorMessage: string | null;
}

export type LetterMachineEvent =
  | { type: 'OPEN_EXPERIENCE'; category?: LetterCategorySlug | null }
  | { type: 'CHOOSE_CATEGORY'; category: LetterCategorySlug | null }
  | {
      type: 'LETTER_LOADED';
      letter: PublishedLetter;
      notice?: LetterSelectionNotice;
    }
  | { type: 'CATALOG_EMPTY' }
  | { type: 'ENVELOPE_OPENED' }
  | { type: 'REVEAL_COMPLETE' }
  | { type: 'SHOW_FULL_NOW' }
  | { type: 'ENABLE_ACTIONS' }
  | { type: 'READ_ANOTHER'; category?: LetterCategorySlug | null }
  | { type: 'REQUEST_CLOSE' }
  | { type: 'CLOSE_COMPLETE' }
  | { type: 'FAIL'; message: string }
  | { type: 'FORCE_RESET' };

export const VALID_TRANSITIONS: Record<LetterMachineState, readonly LetterMachineState[]> = {
  IDLE: ['SELECTED'],
  SELECTED: ['OPENING', 'CLOSING', 'IDLE'],
  OPENING: ['REVEALING', 'CLOSING'],
  REVEALING: ['READING', 'CLOSING'],
  READING: ['ACTIONS', 'SELECTED', 'CLOSING'],
  ACTIONS: ['SELECTED', 'CLOSING'],
  CLOSING: ['IDLE'],
};

export function createInitialLetterContext(): LetterMachineContext {
  return {
    state: 'IDLE',
    selectedCategory: null,
    currentLetter: null,
    selectionNotice: null,
    errorMessage: null,
  };
}

export function canTransition(from: LetterMachineState, to: LetterMachineState): boolean {
  return VALID_TRANSITIONS[from].includes(to);
}

/**
 * Pure deterministic reducer for the 8-stage Letters You Needed flow:
 * IDLE -> SELECTED -> OPENING -> REVEALING -> READING -> ACTIONS -> CLOSING -> IDLE
 * Guarantees safe cancellation (REQUEST_CLOSE) and recoverable error handling from every active state.
 */
export function transitionLetterMachine(
  ctx: LetterMachineContext,
  event: LetterMachineEvent,
): LetterMachineContext {
  if (event.type === 'FORCE_RESET') {
    return createInitialLetterContext();
  }

  if (event.type === 'REQUEST_CLOSE') {
    if (ctx.state === 'IDLE') return ctx;
    if (ctx.state === 'CLOSING') return ctx;
    return {
      ...ctx,
      state: 'CLOSING',
      errorMessage: null,
    };
  }

  if (event.type === 'FAIL') {
    if (ctx.state === 'IDLE' || ctx.state === 'CLOSING') {
      return createInitialLetterContext();
    }
    return {
      ...ctx,
      state: 'SELECTED',
      currentLetter: null,
      errorMessage: event.message,
    };
  }

  switch (ctx.state) {
    case 'IDLE': {
      if (event.type === 'OPEN_EXPERIENCE') {
        return {
          state: 'SELECTED',
          selectedCategory: event.category ?? null,
          currentLetter: null,
          selectionNotice: null,
          errorMessage: null,
        };
      }
      return ctx;
    }

    case 'SELECTED': {
      if (event.type === 'CHOOSE_CATEGORY') {
        return {
          ...ctx,
          selectedCategory: event.category,
          errorMessage: null,
        };
      }
      if (event.type === 'LETTER_LOADED') {
        return {
          ...ctx,
          state: 'OPENING',
          currentLetter: event.letter,
          selectionNotice: event.notice ?? null,
          errorMessage: null,
        };
      }
      if (event.type === 'CATALOG_EMPTY') {
        return {
          ...ctx,
          currentLetter: null,
          selectionNotice: 'empty_catalog',
          errorMessage: null,
        };
      }
      return ctx;
    }

    case 'OPENING': {
      if (event.type === 'ENVELOPE_OPENED') {
        return {
          ...ctx,
          state: 'REVEALING',
        };
      }
      return ctx;
    }

    case 'REVEALING': {
      if (event.type === 'REVEAL_COMPLETE' || event.type === 'SHOW_FULL_NOW') {
        return {
          ...ctx,
          state: 'READING',
        };
      }
      return ctx;
    }

    case 'READING': {
      if (event.type === 'ENABLE_ACTIONS') {
        return {
          ...ctx,
          state: 'ACTIONS',
        };
      }
      if (event.type === 'READ_ANOTHER') {
        return {
          ...ctx,
          state: 'SELECTED',
          selectedCategory:
            event.category !== undefined ? event.category : ctx.selectedCategory,
          currentLetter: null,
          selectionNotice: null,
          errorMessage: null,
        };
      }
      return ctx;
    }

    case 'ACTIONS': {
      if (event.type === 'READ_ANOTHER') {
        return {
          ...ctx,
          state: 'SELECTED',
          selectedCategory:
            event.category !== undefined ? event.category : ctx.selectedCategory,
          currentLetter: null,
          selectionNotice: null,
          errorMessage: null,
        };
      }
      return ctx;
    }

    case 'CLOSING': {
      if (event.type === 'CLOSE_COMPLETE') {
        return createInitialLetterContext();
      }
      return ctx;
    }
  }
}
