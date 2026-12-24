import { z } from 'zod';
import { WorldConfigSchema, type DestinationSummarySchema } from '@/contracts';

export const AdminRoleSchema = z.enum(['super_admin', 'moderator', 'editor']);
export type AdminRole = z.infer<typeof AdminRoleSchema>;

export const AdminUserProfileSchema = z.object({
  public_id: z.string(),
  name: z.string(),
  email: z.string().email(),
  role: AdminRoleSchema,
  is_active: z.boolean(),
  last_login_at: z.string().nullable(),
  permissions: z.object({
    editorial: z.boolean(),
    moderation: z.boolean(),
    system: z.boolean(),
  }),
});
export type AdminUserProfile = z.infer<typeof AdminUserProfileSchema>;

export const AdminAuthPayloadSchema = z.object({
  user: AdminUserProfileSchema,
});

export const AdminDashboardSchema = z.object({
  letters: z.object({
    total: z.number(),
    published: z.number(),
    in_review: z.number(),
    draft: z.number(),
    archived: z.number(),
  }),
  gifts: z.object({
    total: z.number(),
    active: z.number(),
  }),
  moderation: z.object({
    pending_wishes: z.number(),
    pending_kindness: z.number(),
    pending_memories: z.number(),
    pending_resolutions: z.number(),
    open_reports: z.number(),
    total_pending: z.number(),
  }),
  analytics: z.object({
    window_days: z.number(),
    by_event_type: z.record(z.string(), z.number()),
    by_destination: z.record(z.string(), z.number()),
  }),
  audit_total: z.number().nullable(),
});
export type AdminDashboard = z.infer<typeof AdminDashboardSchema>;

export const AdminLetterSchema = z.object({
  public_id: z.string(),
  category: z.object({
    slug: z.string(),
    name: z.string(),
  }),
  title: z.string(),
  body: z.string(),
  attribution: z.string().nullable(),
  tags: z.array(z.string()),
  status: z.enum(['draft', 'in_review', 'published', 'archived']),
  reviewed_at: z.string().nullable(),
  published_at: z.string().nullable(),
  updated_at: z.string().nullable(),
});
export type AdminLetter = z.infer<typeof AdminLetterSchema>;

export const AdminGiftSchema = z.object({
  public_id: z.string(),
  category: z.string(),
  title: z.string(),
  description: z.string(),
  payload_type: z.string(),
  message: z.string(),
  is_active: z.boolean(),
  weight: z.number(),
  updated_at: z.string().nullable(),
});
export type AdminGift = z.infer<typeof AdminGiftSchema>;

export const ModerationItemSchema = z.object({
  item_type: z.enum(['wish', 'kindness_message', 'memory', 'resolution']),
  public_id: z.string(),
  title: z.string().nullable(),
  content: z.string(),
  display_alias: z.string().nullable(),
  moderation_status: z.enum(['pending', 'approved', 'rejected']),
  report_count: z.number(),
  created_at: z.string().nullable(),
});
export type ModerationItem = z.infer<typeof ModerationItemSchema>;

export const ModerationReportSchema = z.object({
  report_id: z.number(),
  reportable_type: z.string(),
  target_public_id: z.string().nullable(),
  target_excerpt: z.string(),
  reason: z.string().nullable(),
  details: z.string().nullable(),
  status: z.string(),
  created_at: z.string().nullable(),
});
export type ModerationReport = z.infer<typeof ModerationReportSchema>;

export const ModerationQueueSchema = z.object({
  items: z.array(ModerationItemSchema),
  reports: z.array(ModerationReportSchema),
});
export type ModerationQueue = z.infer<typeof ModerationQueueSchema>;

export const AuditLogEntrySchema = z.object({
  public_id: z.string(),
  actor_email: z.string(),
  actor_role: z.string(),
  action: z.string(),
  target_type: z.string(),
  target_public_id: z.string().nullable(),
  before_state: z.record(z.string(), z.unknown()).nullable(),
  after_state: z.record(z.string(), z.unknown()).nullable(),
  reason: z.string().nullable(),
  created_at: z.string().nullable(),
});
export type AuditLogEntry = z.infer<typeof AuditLogEntrySchema>;

export const AdminWorldSettingsSchema = WorldConfigSchema;
export type AdminDestinationSetting = z.infer<typeof DestinationSummarySchema>;
