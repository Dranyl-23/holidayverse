import { z } from 'zod';
import {
  LetterCategorySchema,
  PublishedLetterSchema,
  SubmitLetterResultSchema,
  type LetterCategory,
  type LetterCategorySlug,
  type PublishedLetter,
  type SubmitLetterResult,
} from '@/contracts';
import type { LetterSelectionNotice } from '@/features/letters/letterStateMachine';
import { apiRequest } from './apiClient';

export interface RandomLetterResponse {
  readonly letter: PublishedLetter | null;
  readonly notice: LetterSelectionNotice;
}

export async function fetchLetterCategories(signal?: AbortSignal): Promise<LetterCategory[]> {
  const result = await apiRequest('/letters/categories', z.array(LetterCategorySchema), { signal });
  return result.data;
}

export async function fetchRandomLetter(
  options: {
    category?: LetterCategorySlug | null;
    exclude?: readonly string[];
    signal?: AbortSignal;
  } = {},
): Promise<RandomLetterResponse> {
  const params = new URLSearchParams();
  if (options.category) {
    params.set('category', options.category);
  }
  if (options.exclude && options.exclude.length > 0) {
    params.set('exclude', options.exclude.slice(0, 50).join(','));
  }

  const query = params.toString();
  const path = query ? `/letters/random?${query}` : '/letters/random';

  const result = await apiRequest(path, PublishedLetterSchema.nullable(), {
    signal: options.signal,
  });

  let notice: LetterSelectionNotice = null;
  const meta = result.meta;
  if (meta?.fallback === 'any_category') {
    notice = 'any_category';
  } else if (meta?.selection_note === 'cycle_reset') {
    notice = 'cycle_reset';
  } else if (meta?.selection_note === 'empty_catalog' || result.data === null) {
    notice = 'empty_catalog';
  }

  return {
    letter: result.data,
    notice,
  };
}

export async function fetchSharedLetter(
  publicId: string,
  options?: AbortSignal | { token?: string | null; signal?: AbortSignal },
): Promise<PublishedLetter> {
  const safeId = encodeURIComponent(publicId.trim());
  const signal =
    options && typeof AbortSignal !== 'undefined' && options instanceof AbortSignal
      ? options
      : options && typeof options === 'object' && 'signal' in options
        ? options.signal
        : undefined;
  const token =
    options && typeof options === 'object' && 'token' in options && typeof options.token === 'string'
      ? options.token.trim()
      : '';

  const headers = token ? { 'X-Letter-Token': token } : undefined;
  const result = await apiRequest(`/letters/${safeId}`, PublishedLetterSchema, {
    signal,
    headers,
  });
  return result.data;
}

export async function submitCustomLetter(payload: {
  category_slug: LetterCategorySlug;
  title: string;
  recipient_name?: string;
  body: string;
  attribution?: string;
  is_private?: boolean;
}): Promise<SubmitLetterResult> {
  const result = await apiRequest('/letters', SubmitLetterResultSchema, {
    method: 'POST',
    body: payload,
  });
  return result.data;
}
