import { beforeEach, describe, expect, it } from 'vitest';
import type { PublishedLetter } from '@/contracts';
import {
  isLetterSavedLocally,
  loadRecentLetterIds,
  loadSavedLetters,
  recordRecentLetterId,
  toggleSaveLetterLocally,
} from '@/features/letters/localSavedLetters';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

const LETTER_A: PublishedLetter = {
  public_id: '01JFV2026CAT01000000000001',
  category: { slug: 'for-the-tired', name: 'For the Tired' },
  title: 'Rest Tonight',
  body: 'Take a calm breath.',
  attribution: 'Editorial Desk',
  tags: ['rest'],
  published_at: '2026-12-01T00:00:00+00:00',
};

describe('localSavedLetters device storage', () => {
  beforeEach(() => {
    const memoryStorage = createMemoryStorage();
    Object.defineProperty(window, 'localStorage', {
      value: memoryStorage,
      configurable: true,
      writable: true,
    });
  });

  it('toggles saved letters locally and verifies presence accurately', () => {
    expect(isLetterSavedLocally(LETTER_A.public_id)).toBe(false);

    const added = toggleSaveLetterLocally(LETTER_A);
    expect(added.saved).toBe(true);
    expect(loadSavedLetters()).toHaveLength(1);
    expect(isLetterSavedLocally(LETTER_A.public_id)).toBe(true);

    const removed = toggleSaveLetterLocally(LETTER_A);
    expect(removed.saved).toBe(false);
    expect(loadSavedLetters()).toHaveLength(0);
  });

  it('deduplicates recent viewed letter IDs and keeps most recent first', () => {
    recordRecentLetterId('01JFV2026CAT01000000000001');
    recordRecentLetterId('01JFV2026CAT01000000000002');
    recordRecentLetterId('01JFV2026CAT01000000000001');

    expect(loadRecentLetterIds()).toEqual([
      '01JFV2026CAT01000000000001',
      '01JFV2026CAT01000000000002',
    ]);
  });

  it('handles corrupted localStorage payloads safely without throwing', () => {
    window.localStorage.setItem('hv2026_saved_letters_v1', '{not-valid-json');
    expect(loadSavedLetters()).toEqual([]);
  });
});
