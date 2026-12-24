import { z } from 'zod';
import {
  AuthoritativeTimeSchema,
  DrawnGiftSchema,
  GiftCategorySchema,
  KindnessItemSchema,
  PaginationMetaSchema,
  PrivateMemorySchema,
  PrivateWishSchema,
  PublicMemorySchema,
  PublicResolutionSchema,
  PublicWishSchema,
  ReportReceiptSchema,
  SubmissionResultSchema,
  type AuthoritativeTime,
  type DrawnGift,
  type GiftCategory,
  type KindnessItem,
  type PaginationMeta,
  type PrivateMemory,
  type PrivateWish,
  type PublicMemory,
  type PublicResolution,
  type PublicWish,
  type ReportReceipt,
  type SubmissionResult,
} from '@/contracts';
import { apiRequest } from './apiClient';

function extractPagination(meta?: Record<string, unknown>): PaginationMeta | null {
  if (!meta || !('pagination' in meta)) return null;
  const parsed = PaginationMetaSchema.safeParse(meta.pagination);
  return parsed.success ? parsed.data : null;
}

// 5A — New Year's Observatory
export async function fetchAuthoritativeTime(signal?: AbortSignal): Promise<AuthoritativeTime> {
  const res = await apiRequest('/celebrations/time', AuthoritativeTimeSchema, { signal });
  return res.data;
}

export async function fetchResolutions(page = 1): Promise<{
  items: PublicResolution[];
  pagination: PaginationMeta | null;
}> {
  const res = await apiRequest(
    `/celebrations/resolutions?page=${page}`,
    z.array(PublicResolutionSchema),
  );
  return { items: res.data, pagination: extractPagination(res.meta) };
}

export async function submitResolution(payload: {
  content: string;
  display_alias?: string;
  visibility: 'private' | 'public';
}): Promise<SubmissionResult> {
  const res = await apiRequest('/celebrations/resolutions', SubmissionResultSchema, {
    method: 'POST',
    body: payload,
  });
  return res.data;
}

// 5C — Mystery Gift Workshop
export async function fetchGiftCategories(): Promise<GiftCategory[]> {
  const res = await apiRequest('/gifts/categories', z.array(GiftCategorySchema));
  return res.data;
}

export async function drawMysteryGift(options: {
  category?: string | null;
  exclude?: string[];
}): Promise<{ gift: DrawnGift | null; note: string | null }> {
  const res = await apiRequest('/gifts/draw', DrawnGiftSchema.nullable(), {
    method: 'POST',
    body: {
      category: options.category ?? null,
      exclude: options.exclude ?? [],
    },
  });
  const note =
    typeof res.meta?.selection_note === 'string'
      ? res.meta.selection_note
      : typeof res.meta?.fallback === 'string'
        ? res.meta.fallback
        : null;
  return { gift: res.data, note };
}

// 5D — The Wishing Garden
export async function fetchPublicWishes(page = 1): Promise<{
  items: PublicWish[];
  pagination: PaginationMeta | null;
}> {
  const res = await apiRequest(`/wishes?page=${page}`, z.array(PublicWishSchema));
  return { items: res.data, pagination: extractPagination(res.meta) };
}

export async function submitWish(payload: {
  content: string;
  display_alias?: string;
  visibility: 'private' | 'public';
}): Promise<SubmissionResult> {
  const res = await apiRequest('/wishes', SubmissionResultSchema, {
    method: 'POST',
    body: payload,
  });
  return res.data;
}

export async function fetchPrivateWish(publicId: string, token: string): Promise<PrivateWish> {
  const res = await apiRequest(
    `/wishes/private/${encodeURIComponent(publicId.trim())}`,
    PrivateWishSchema,
    {
      headers: { 'X-Private-Token': token.trim() },
    },
  );
  return res.data;
}

// 5E — Kindness Square & Reports
export async function fetchKindnessWall(page = 1): Promise<{
  items: KindnessItem[];
  pagination: PaginationMeta | null;
}> {
  const res = await apiRequest(`/kindness?page=${page}`, z.array(KindnessItemSchema));
  return { items: res.data, pagination: extractPagination(res.meta) };
}

export async function submitKindnessMessage(payload: {
  message_type: 'gratitude' | 'appreciation' | 'chain';
  content: string;
  display_alias?: string;
  parent_public_id?: string | null;
}): Promise<SubmissionResult> {
  const res = await apiRequest('/kindness', SubmissionResultSchema, {
    method: 'POST',
    body: payload,
  });
  return res.data;
}

export async function submitContentReport(payload: {
  target_type: 'wish' | 'kindness' | 'memory';
  target_public_id: string;
  reason_code: 'spam' | 'harassment' | 'inappropriate' | 'personal_info' | 'other';
  details?: string;
}): Promise<ReportReceipt> {
  const res = await apiRequest('/reports', ReportReceiptSchema, {
    method: 'POST',
    body: payload,
  });
  return res.data;
}

// 5F — Memory Lane & Time Capsules
export async function fetchPublicMemories(page = 1): Promise<{
  items: PublicMemory[];
  pagination: PaginationMeta | null;
}> {
  const res = await apiRequest(`/memories?page=${page}`, z.array(PublicMemorySchema));
  return { items: res.data, pagination: extractPagination(res.meta) };
}

export async function submitMemory(payload: {
  entry_type: 'recap' | 'scrapbook' | 'time_capsule';
  title: string;
  body: string;
  visibility: 'private' | 'public';
  unlock_at?: string | null;
}): Promise<SubmissionResult> {
  const res = await apiRequest('/memories', SubmissionResultSchema, {
    method: 'POST',
    body: payload,
  });
  return res.data;
}

export async function fetchPrivateMemory(
  publicId: string,
  token: string,
): Promise<PrivateMemory> {
  const res = await apiRequest(
    `/memories/private/${encodeURIComponent(publicId.trim())}`,
    PrivateMemorySchema,
    {
      headers: { 'X-Private-Token': token.trim() },
    },
  );
  return res.data;
}
