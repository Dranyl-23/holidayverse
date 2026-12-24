import { describe, expect, it } from 'vitest';
import {
  AdminDashboardSchema,
  AuditLogEntrySchema,
} from '@/features/admin/adminContracts';

describe('Admin CMS API contracts', () => {
  it('accepts dashboard payloads when analytics maps are empty JSON objects', () => {
    const parsed = AdminDashboardSchema.safeParse({
      letters: { total: 24, published: 24, in_review: 0, draft: 0, archived: 0 },
      gifts: { total: 12, active: 12 },
      moderation: {
        pending_wishes: 0,
        pending_kindness: 0,
        pending_memories: 0,
        pending_resolutions: 0,
        open_reports: 0,
        total_pending: 0,
      },
      analytics: {
        window_days: 30,
        by_event_type: {},
        by_destination: {},
      },
      audit_total: 1,
    });

    expect(parsed.success).toBe(true);
  });

  it('rejects array-shaped analytics maps so backend object serialization is enforced', () => {
    const parsed = AdminDashboardSchema.safeParse({
      letters: { total: 24, published: 24, in_review: 0, draft: 0, archived: 0 },
      gifts: { total: 12, active: 12 },
      moderation: {
        pending_wishes: 0,
        pending_kindness: 0,
        pending_memories: 0,
        pending_resolutions: 0,
        open_reports: 0,
        total_pending: 0,
      },
      analytics: {
        window_days: 30,
        by_event_type: [],
        by_destination: [],
      },
      audit_total: 1,
    });

    expect(parsed.success).toBe(false);
  });

  it('validates audit log entries with object snapshots or null states', () => {
    const parsed = AuditLogEntrySchema.safeParse({
      public_id: '01JFV2026AUD00000000000001',
      actor_email: 'admin@holidayverse.local',
      actor_role: 'super_admin',
      action: 'admin.login',
      target_type: 'user',
      target_public_id: '01JFV2026ADM00000000000001',
      before_state: null,
      after_state: {},
      reason: null,
      created_at: '2026-12-25T02:00:00+08:00',
    });

    expect(parsed.success).toBe(true);
  });
});
