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
  created_at: z.string(),
});
export type PublicWish = z.infer<typeof PublicWishSchema>;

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
