import { z } from 'zod';
import { apiRequest } from '@/services/apiClient';
import {
  AdminAuthPayloadSchema,
  AdminDashboardSchema,
  AdminGiftSchema,
  AdminLetterSchema,
  AdminWorldSettingsSchema,
  AuditLogEntrySchema,
  ModerationQueueSchema,
  type AdminDashboard,
  type AdminGift,
  type AdminLetter,
  type AdminUserProfile,
  type AuditLogEntry,
  type ModerationQueue,
} from './adminContracts';
import type { WorldConfig } from '@/contracts';

export async function ensureCsrfCookie(): Promise<void> {
  await fetch('/sanctum/csrf-cookie', {
    method: 'GET',
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
  });
}

export async function adminLogin(email: string, password: string): Promise<AdminUserProfile> {
  await ensureCsrfCookie();
  const res = await apiRequest('/admin/login', AdminAuthPayloadSchema, {
    method: 'POST',
    body: { email, password },
  });
  return res.data.user;
}

export async function fetchAdminMe(): Promise<AdminUserProfile> {
  const res = await apiRequest('/admin/me', AdminAuthPayloadSchema);
  return res.data.user;
}

export async function adminLogout(): Promise<void> {
  await ensureCsrfCookie();
  await apiRequest('/admin/logout', z.object({ logged_out: z.boolean() }), {
    method: 'POST',
  });
}

export async function fetchAdminDashboard(): Promise<AdminDashboard> {
  const res = await apiRequest('/admin/dashboard', AdminDashboardSchema);
  return res.data;
}

export async function fetchAdminLetters(filters: {
  status?: string;
  category?: string;
  search?: string;
} = {}): Promise<AdminLetter[]> {
  const params = new URLSearchParams({ per_page: '30' });
  if (filters.status) params.set('status', filters.status);
  if (filters.category) params.set('category', filters.category);
  if (filters.search) params.set('search', filters.search);
  const res = await apiRequest(`/admin/letters?${params.toString()}`, z.array(AdminLetterSchema));
  return res.data;
}

export async function createAdminLetter(payload: {
  category_slug: string;
  title: string;
  body: string;
  attribution?: string | null;
  status?: 'draft' | 'in_review';
}): Promise<AdminLetter> {
  const res = await apiRequest('/admin/letters', AdminLetterSchema, {
    method: 'POST',
    body: payload,
  });
  return res.data;
}

export async function updateAdminLetter(
  publicId: string,
  payload: {
    category_slug?: string;
    title?: string;
    body?: string;
    attribution?: string | null;
  },
): Promise<AdminLetter> {
  const res = await apiRequest(`/admin/letters/${publicId}`, AdminLetterSchema, {
    method: 'PUT',
    body: payload,
  });
  return res.data;
}

export async function transitionAdminLetter(
  publicId: string,
  payload: {
    target_status: 'draft' | 'in_review' | 'published' | 'archived';
    reason?: string;
    checklist?: {
      tone_checked: boolean;
      inclusivity_checked: boolean;
      grammar_checked: boolean;
      duplication_checked: boolean;
    };
  },
): Promise<AdminLetter> {
  const res = await apiRequest(`/admin/letters/${publicId}/transition`, AdminLetterSchema, {
    method: 'POST',
    body: payload,
  });
  return res.data;
}

export async function fetchAdminGifts(): Promise<AdminGift[]> {
  const res = await apiRequest('/admin/gifts', z.array(AdminGiftSchema));
  return res.data;
}

export async function createAdminGift(payload: {
  category: string;
  title: string;
  description: string;
  payload_type: 'keepsake_note' | 'holiday_quote' | 'gentle_prompt';
  message: string;
  is_active: boolean;
  weight: number;
}): Promise<AdminGift> {
  const res = await apiRequest('/admin/gifts', AdminGiftSchema, {
    method: 'POST',
    body: payload,
  });
  return res.data;
}

export async function updateAdminGift(
  publicId: string,
  payload: Partial<{
    title: string;
    description: string;
    message: string;
    is_active: boolean;
    weight: number;
  }>,
): Promise<AdminGift> {
  const res = await apiRequest(`/admin/gifts/${publicId}`, AdminGiftSchema, {
    method: 'PUT',
    body: payload,
  });
  return res.data;
}

export async function deleteAdminGift(publicId: string): Promise<void> {
  await apiRequest(`/admin/gifts/${publicId}`, z.object({ deleted: z.boolean() }), {
    method: 'DELETE',
  });
}

export async function fetchModerationQueue(
  type = 'all',
  status = 'pending',
): Promise<ModerationQueue> {
  const params = new URLSearchParams({ type, status });
  const res = await apiRequest(`/admin/moderation/queue?${params.toString()}`, ModerationQueueSchema);
  return res.data;
}

export async function decideModerationItem(payload: {
  type: 'wish' | 'kindness_message' | 'memory' | 'resolution';
  public_id: string;
  decision: 'approve' | 'reject';
  reason?: string;
}): Promise<void> {
  await apiRequest(
    '/admin/moderation/decide',
    z.object({ type: z.string(), public_id: z.string(), moderation_status: z.string() }),
    { method: 'POST', body: payload },
  );
}

export async function resolveModerationReport(
  reportId: number,
  action: 'keep' | 'hide_content',
  reason?: string,
): Promise<void> {
  await apiRequest(
    `/admin/reports/${reportId}/resolve`,
    z.object({ report_id: z.number(), status: z.string(), action: z.string() }),
    { method: 'POST', body: { action, reason } },
  );
}

export async function fetchAdminWorldSettings(): Promise<WorldConfig> {
  const res = await apiRequest('/admin/world/settings', AdminWorldSettingsSchema);
  return res.data;
}

export async function updateAdminWorldSettings(payload: {
  submissions_enabled?: boolean;
  new_year_target_iso?: string;
  destinations?: Array<{
    id: string;
    status: 'available' | 'preview' | 'coming_soon';
    enabled: boolean;
  }>;
}): Promise<WorldConfig> {
  const res = await apiRequest('/admin/world/settings', AdminWorldSettingsSchema, {
    method: 'PUT',
    body: payload,
  });
  return res.data;
}

export async function fetchAuditLogs(action = ''): Promise<AuditLogEntry[]> {
  const params = new URLSearchParams({ per_page: '30' });
  if (action) params.set('action', action);
  const res = await apiRequest(`/admin/audit-logs?${params.toString()}`, z.array(AuditLogEntrySchema));
  return res.data;
}
