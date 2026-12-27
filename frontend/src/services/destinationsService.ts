import { z } from 'zod';
import {
  AuthoritativeTimeSchema,
  CabinHeartbeatResultSchema,
  CabinLeaveResultSchema,
  CabinLoungeStateSchema,
  CabinPostMessageResultSchema,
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
  WarmthReceiptSchema,
  type AuthoritativeTime,
  type CabinHeartbeatResult,
  type CabinLeaveResult,
  type CabinLoungeState,
  type CabinMood,
  type CabinPostMessageResult,
  type CabinReactionKey,
  type CabinSeat,
  type DrawnGift,
  type GiftCategory,
  type KindnessItem,
  type PaginationMeta,
  type PrivateMemory,
  type PrivateWish,
  type PublicMemory,
  type PublicResolution,
  type PublicWish,
  type ReportReasonCode,
  type ReportReceipt,
  type ReportTargetType,
  type SubmissionResult,
  type WarmthReceipt,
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

export async function sendWishWarmth(publicId: string): Promise<WarmthReceipt> {
  const res = await apiRequest(
    `/wishes/${encodeURIComponent(publicId.trim())}/warmth`,
    WarmthReceiptSchema,
    { method: 'POST' },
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

export async function sendKindnessWarmth(publicId: string): Promise<WarmthReceipt> {
  const res = await apiRequest(
    `/kindness/${encodeURIComponent(publicId.trim())}/warmth`,
    WarmthReceiptSchema,
    { method: 'POST' },
  );
  return res.data;
}

const WARMED_STORAGE_KEY = 'hv2026_warmed_items_v1';

export function loadWarmedItemIds(): Set<string> {
  try {
    const raw = window.localStorage.getItem(WARMED_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = z.array(z.string()).safeParse(JSON.parse(raw));
    return parsed.success ? new Set(parsed.data) : new Set();
  } catch {
    return new Set();
  }
}

export function markItemWarmedLocally(publicId: string): Set<string> {
  const current = loadWarmedItemIds();
  current.add(publicId);
  const trimmed = Array.from(current).slice(-250);
  try {
    window.localStorage.setItem(WARMED_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota failures
  }
  return new Set(trimmed);
}

export async function submitContentReport(payload: {
  target_type: ReportTargetType;
  target_public_id: string;
  reason_code: ReportReasonCode;
  details?: string;
}): Promise<ReportReceipt> {
  const res = await apiRequest('/reports', ReportReceiptSchema, {
    method: 'POST',
    body: payload,
  });
  return res.data;
}

// 5B — The Cozy Cabin Live Hangout Lounge
export async function fetchCabinLounge(sessionToken: string): Promise<CabinLoungeState> {
  const query = sessionToken ? `?session_token=${encodeURIComponent(sessionToken)}` : '';
  const res = await apiRequest(`/cabin/lounge${query}`, CabinLoungeStateSchema);
  return res.data;
}

export async function sendCabinHeartbeat(payload: {
  session_token: string;
  display_name: string;
  mood: CabinMood;
  seat: CabinSeat;
}): Promise<CabinHeartbeatResult> {
  const res = await apiRequest('/cabin/heartbeat', CabinHeartbeatResultSchema, {
    method: 'POST',
    body: payload,
  });
  return res.data;
}

export async function leaveCabinLounge(sessionToken: string): Promise<CabinLeaveResult> {
  const res = await apiRequest('/cabin/leave', CabinLeaveResultSchema, {
    method: 'POST',
    body: { session_token: sessionToken },
  });
  return res.data;
}

export async function postCabinMessage(payload: {
  session_token: string;
  display_name: string;
  kind: 'chat' | 'reaction';
  body?: string;
  reaction_key?: CabinReactionKey;
}): Promise<CabinPostMessageResult> {
  const res = await apiRequest('/cabin/messages', CabinPostMessageResultSchema, {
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
