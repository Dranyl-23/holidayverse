import { z } from 'zod';
import type { PublishedLetter } from '@/contracts';

const FAVORITES_KEY = 'hv2026_saved_letters_v1';
const RECENT_IDS_KEY = 'hv2026_recent_letter_ids_v1';
const MAX_RECENT_IDS = 50;

const SavedLetterEntrySchema = z.object({
  public_id: z.string().min(10),
  title: z.string().min(1),
  recipient_name: z.string().nullable().optional(),
  body: z.string().min(1),
  attribution: z.string().nullable(),
  category_name: z.string().min(1),
  category_slug: z.string().min(1),
  saved_at: z.string().min(1),
});

export type SavedLetterEntry = z.infer<typeof SavedLetterEntrySchema>;

export function loadSavedLetters(): SavedLetterEntry[] {
  try {
    const raw = window.localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = z.array(SavedLetterEntrySchema).safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

export function isLetterSavedLocally(publicId: string): boolean {
  return loadSavedLetters().some((item) => item.public_id === publicId);
}

export function toggleSaveLetterLocally(letter: PublishedLetter): {
  saved: boolean;
  items: SavedLetterEntry[];
} {
  const current = loadSavedLetters();
  const exists = current.some((item) => item.public_id === letter.public_id);

  let next: SavedLetterEntry[];
  let saved: boolean;

  if (exists) {
    next = current.filter((item) => item.public_id !== letter.public_id);
    saved = false;
  } else {
    const entry: SavedLetterEntry = {
      public_id: letter.public_id,
      title: letter.title,
      recipient_name: letter.recipient_name ?? null,
      body: letter.body,
      attribution: letter.attribution,
      category_name: letter.category.name,
      category_slug: letter.category.slug,
      saved_at: new Date().toISOString(),
    };
    next = [entry, ...current].slice(0, 60);
    saved = true;
  }

  try {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota failures gracefully
  }

  return { saved, items: next };
}

export function loadRecentLetterIds(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_IDS_KEY);
    if (!raw) return [];
    const parsed = z.array(z.string()).safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data.slice(0, MAX_RECENT_IDS) : [];
  } catch {
    return [];
  }
}

export function recordRecentLetterId(publicId: string): string[] {
  const current = loadRecentLetterIds().filter((id) => id !== publicId);
  const next = [publicId, ...current].slice(0, MAX_RECENT_IDS);
  try {
    window.localStorage.setItem(RECENT_IDS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage failures
  }
  return next;
}
