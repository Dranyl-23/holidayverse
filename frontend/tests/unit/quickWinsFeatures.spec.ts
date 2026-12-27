import { beforeEach, describe, expect, it } from 'vitest';
import {
  AVATAR_OUTFIT_THEMES,
  DESTINATION_IDS,
  PublishedLetterSchema,
  PublicWishSchema,
  WarmthReceiptSchema,
} from '@/contracts';
import {
  PASSPORT_LANDMARKS,
  buildExplorerBadgeFilename,
  getPassportProgress,
  loadExplorerPassport,
  recordPassportVisit,
} from '@/features/passport/explorerPassport';
import { buildPostcardFilename } from '@/features/photo/postcardExport';
import {
  loadWarmedItemIds,
  markItemWarmedLocally,
} from '@/services/destinationsService';
import {
  AVATAR_OUTFIT_PALETTES,
  CharacterAvatar,
} from '@/world/player/CharacterAvatar';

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

describe('Quick Wins: Village Explorer Passport', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  it('stamps each landmark once and triggers celebration strictly on the 8th unique stamp', () => {
    expect(PASSPORT_LANDMARKS).toHaveLength(8);
    expect(getPassportProgress(loadExplorerPassport())).toEqual({
      count: 0,
      total: 8,
      complete: false,
    });

    const first = recordPassportVisit('christmas-village');
    expect(first.newlyStamped).toBe(true);
    expect(first.justCompletedAll).toBe(false);

    // Revisiting an already stamped landmark does not duplicate or re-trigger
    const repeat = recordPassportVisit('christmas-village');
    expect(repeat.newlyStamped).toBe(false);
    expect(repeat.justCompletedAll).toBe(false);

    // Stamp destinations 2..7
    for (const id of DESTINATION_IDS.slice(1, 7)) {
      const res = recordPassportVisit(id);
      expect(res.newlyStamped).toBe(true);
      expect(res.justCompletedAll).toBe(false);
    }

    // 8th unique stamp completes the passport and awards celebration once
    const finalVisit = recordPassportVisit(DESTINATION_IDS[7]);
    expect(finalVisit.newlyStamped).toBe(true);
    expect(finalVisit.justCompletedAll).toBe(true);
    expect(getPassportProgress(finalVisit.state)).toEqual({
      count: 8,
      total: 8,
      complete: true,
    });

    // Subsequent visit after completion never re-triggers celebration
    const afterDone = recordPassportVisit(DESTINATION_IDS[7]);
    expect(afterDone.justCompletedAll).toBe(false);
    expect(buildExplorerBadgeFilename()).toBe('holidayverse-2026-explorer-passport.png');
  });
});

describe('Quick Wins: Cozy Avatar Wardrobe', () => {
  it('swaps coat, knit, and accent colors in-place across all 4 outfit themes', () => {
    const avatar = new CharacterAvatar();

    for (const theme of AVATAR_OUTFIT_THEMES) {
      avatar.applyOutfitTheme(theme);
      expect(avatar.getOutfitTheme()).toBe(theme);

      const colors = avatar.getOutfitColorHex();
      const palette = AVATAR_OUTFIT_PALETTES[theme];
      expect(colors.coat).toBe(palette.swatchPrimary);
      expect(colors.knit).toBe(palette.swatchSecondary);
      expect(colors.accent).toBe(palette.swatchAccent);
    }

    avatar.dispose();
  });
});

describe('Quick Wins: Postcard Capture, Private Letters & Warmth Contracts', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  it('generates clean Winter Postcard PNG filenames from landmark titles', () => {
    expect(buildPostcardFilename("New Year's Observatory")).toBe(
      'holidayverse-2026-postcard-new-year-s-observatory.png',
    );
    expect(buildPostcardFilename('   ')).toBe('holidayverse-2026-postcard-christmas-village.png');
  });

  it('validates private custom letter fields and warmth glow schemas cleanly', () => {
    const privateLetter = PublishedLetterSchema.parse({
      public_id: '01JFV2026LTR00000000000099',
      category: { slug: 'love-and-appreciation', name: 'Love and Appreciation' },
      title: 'For Your Quiet Winter Evening',
      recipient_name: 'Maya',
      body: 'May 2027 bring you steady joy and warm mornings.',
      attribution: 'A Friend',
      is_private: true,
      tags: ['community', 'personal-link'],
      published_at: '2026-12-27T10:00:00+00:00',
    });
    expect(privateLetter.recipient_name).toBe('Maya');
    expect(privateLetter.is_private).toBe(true);

    const wish = PublicWishSchema.parse({
      public_id: '01JFV2026WSH00000000000001',
      content: 'Peace and joy for everyone in 2027.',
      display_alias: 'Star',
      warmth_count: 5,
      created_at: '2026-12-27T10:00:00+00:00',
    });
    expect(wish.warmth_count).toBe(5);

    const receipt = WarmthReceiptSchema.parse({
      public_id: '01JFV2026WSH00000000000001',
      warmth_count: 6,
      already_warmed: false,
    });
    expect(receipt.warmth_count).toBe(6);

    markItemWarmedLocally(wish.public_id);
    expect(loadWarmedItemIds().has(wish.public_id)).toBe(true);
  });
});
