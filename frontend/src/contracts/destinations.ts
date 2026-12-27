import { z } from 'zod';

export const AuthoritativeTimeSchema = z.object({
  timezone: z.string(),
  server_utc: z.string(),
  server_epoch_ms: z.number(),
  manila_iso: z.string(),
  target_manila_iso: z.string(),
  target_epoch_ms: z.number(),
  remaining_ms: z.number().nonnegative(),
  has_arrived: z.boolean(),
});
export type AuthoritativeTime = z.infer<typeof AuthoritativeTimeSchema>;

export const PublicResolutionSchema = z.object({
  public_id: z.string().min(10),
  content: z.string(),
  display_alias: z.string().nullable(),
  created_at: z.string(),
});
export type PublicResolution = z.infer<typeof PublicResolutionSchema>;

export const GiftCategorySchema = z.object({
  slug: z.string(),
  name: z.string(),
  count: z.number().int().nonnegative(),
});
export type GiftCategory = z.infer<typeof GiftCategorySchema>;

export const DrawnGiftSchema = z.object({
  public_id: z.string().min(10),
  category: z.string(),
  title: z.string(),
  description: z.string(),
  payload_type: z.string(),
  payload: z.record(z.string(), z.unknown()),
});
export type DrawnGift = z.infer<typeof DrawnGiftSchema>;

export const PublicWishSchema = z.object({
  public_id: z.string().min(10),
  content: z.string(),
  display_alias: z.string().nullable(),
  warmth_count: z.number().int().nonnegative().default(0),
  created_at: z.string(),
});
export type PublicWish = z.infer<typeof PublicWishSchema>;

export const WarmthReceiptSchema = z.object({
  public_id: z.string().min(10),
  warmth_count: z.number().int().nonnegative(),
  already_warmed: z.boolean(),
});
export type WarmthReceipt = z.infer<typeof WarmthReceiptSchema>;

export const PrivateWishSchema = z.object({
  public_id: z.string().min(10),
  content: z.string(),
  display_alias: z.string().nullable(),
  visibility: z.string(),
  created_at: z.string(),
});
export type PrivateWish = z.infer<typeof PrivateWishSchema>;

export const SubmissionResultSchema = z.object({
  public_id: z.string().min(10),
  visibility: z.string().optional(),
  moderation_status: z.string(),
  private_token: z.string().nullable().optional(),
  unlock_at: z.string().nullable().optional(),
  message: z.string(),
});
export type SubmissionResult = z.infer<typeof SubmissionResultSchema>;

export const KindnessReplySchema = z.object({
  public_id: z.string().min(10),
  message_type: z.string(),
  content: z.string(),
  display_alias: z.string().nullable(),
  created_at: z.string(),
});

export const KindnessItemSchema = z.object({
  public_id: z.string().min(10),
  message_type: z.string(),
  content: z.string(),
  display_alias: z.string().nullable(),
  warmth_count: z.number().int().nonnegative().default(0),
  created_at: z.string(),
  chain_replies: z.array(KindnessReplySchema),
});
export type KindnessItem = z.infer<typeof KindnessItemSchema>;

export const PublicMemorySchema = z.object({
  public_id: z.string().min(10),
  entry_type: z.string(),
  title: z.string(),
  body: z.string(),
  media_url: z.string().nullable(),
  created_at: z.string(),
});
export type PublicMemory = z.infer<typeof PublicMemorySchema>;

export const PrivateMemorySchema = z.object({
  public_id: z.string().min(10),
  entry_type: z.string(),
  title: z.string(),
  locked: z.boolean(),
  unlock_at: z.string().nullable(),
  body: z.string().nullable(),
  media_url: z.string().nullable(),
  created_at: z.string(),
});
export type PrivateMemory = z.infer<typeof PrivateMemorySchema>;

export const REPORT_TARGET_TYPES = ['wish', 'kindness', 'memory', 'cabin'] as const;
export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

export const REPORT_REASON_CODES = [
  'spam',
  'harassment',
  'inappropriate',
  'personal_info',
  'other',
] as const;
export type ReportReasonCode = (typeof REPORT_REASON_CODES)[number];

export const ReportReceiptSchema = z.object({
  public_id: z.string().min(10),
  status: z.string(),
  already_reported: z.boolean().optional(),
  message: z.string(),
});
export type ReportReceipt = z.infer<typeof ReportReceiptSchema>;

export interface CabinAudioMix {
  readonly fire: number;
  readonly wind: number;
  readonly chimes: number;
}

export const CABIN_MOODS = ['fireplace', 'cocoa', 'snow', 'music', 'reading'] as const;
export type CabinMood = (typeof CABIN_MOODS)[number];

export const CABIN_SEATS = ['hearth', 'sofa', 'window', 'bookshelf'] as const;
export type CabinSeat = (typeof CABIN_SEATS)[number];

export const CABIN_REACTIONS = ['fire', 'cocoa', 'wave', 'snow', 'sparkle'] as const;
export type CabinReactionKey = (typeof CABIN_REACTIONS)[number];

export const CabinGuestSchema = z.object({
  display_name: z.string(),
  mood: z.enum(CABIN_MOODS),
  seat: z.enum(CABIN_SEATS),
  is_self: z.boolean(),
});
export type CabinGuest = z.infer<typeof CabinGuestSchema>;

export const CabinMessageSchema = z.object({
  public_id: z.string().min(10),
  display_name: z.string(),
  kind: z.enum(['chat', 'reaction']),
  body: z.string(),
  reaction_key: z.enum(CABIN_REACTIONS).nullable(),
  created_at: z.string(),
});
export type CabinMessage = z.infer<typeof CabinMessageSchema>;

export const CabinLoungeStateSchema = z.object({
  active_count: z.number().int().nonnegative(),
  guests: z.array(CabinGuestSchema),
  messages: z.array(CabinMessageSchema),
});
export type CabinLoungeState = z.infer<typeof CabinLoungeStateSchema>;

export const CabinHeartbeatResultSchema = z.object({
  active_count: z.number().int().nonnegative(),
  display_name: z.string(),
  mood: z.enum(CABIN_MOODS),
  seat: z.enum(CABIN_SEATS),
});
export type CabinHeartbeatResult = z.infer<typeof CabinHeartbeatResultSchema>;

export const CabinLeaveResultSchema = z.object({
  left: z.boolean(),
});
export type CabinLeaveResult = z.infer<typeof CabinLeaveResultSchema>;

export const CabinPostMessageResultSchema = z.object({
  public_id: z.string().min(10),
  display_name: z.string(),
  kind: z.enum(['chat', 'reaction']),
  body: z.string(),
  reaction_key: z.enum(CABIN_REACTIONS).nullable(),
  moderation_status: z.string(),
  created_at: z.string(),
});
export type CabinPostMessageResult = z.infer<typeof CabinPostMessageResultSchema>;
