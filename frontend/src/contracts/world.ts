import { z } from 'zod';

export const DESTINATION_IDS = [
  'christmas-village',
  'letter-house',
  'gift-workshop',
  'wishing-garden',
  'kindness-square',
  'cozy-cabin',
  'memory-lane',
  'new-years-observatory',
] as const;

export type DestinationId = (typeof DESTINATION_IDS)[number];

export const DestinationIdSchema = z.enum(DESTINATION_IDS);

export const QUALITY_PRESETS = ['low', 'medium', 'high'] as const;
export type QualityPreset = (typeof QUALITY_PRESETS)[number];
export const QualityPresetSchema = z.enum(QUALITY_PRESETS);

export const AVATAR_OUTFIT_THEMES = ['evergreen', 'holly', 'frost', 'cocoa'] as const;
export type AvatarOutfitTheme = (typeof AVATAR_OUTFIT_THEMES)[number];
export const AvatarOutfitThemeSchema = z.enum(AVATAR_OUTFIT_THEMES);

export const DESTINATION_STATUSES = ['available', 'preview', 'coming_soon'] as const;
export type DestinationStatus = (typeof DESTINATION_STATUSES)[number];

export const DestinationSummarySchema = z.object({
  id: DestinationIdSchema,
  name: z.string().min(1),
  tagline: z.string().min(1),
  status: z.enum(DESTINATION_STATUSES),
  enabled: z.boolean(),
});

export type DestinationSummary = z.infer<typeof DestinationSummarySchema>;

export const WorldConfigSchema = z.object({
  app_name: z.string().min(1),
  season: z.string().min(1),
  timezone: z.string().min(1),
  new_year_target_iso: z.string().min(1),
  features: z.object({
    submissions_enabled: z.boolean(),
    memory_uploads_enabled: z.boolean(),
    webgl_recommended: z.boolean(),
  }),
  destinations: z.array(DestinationSummarySchema),
});

export type WorldConfig = z.infer<typeof WorldConfigSchema>;

export const HealthStatusSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  database: z.enum(['connected', 'unavailable']),
  timezone: z.string().min(1),
  server_time_utc: z.string().min(1),
  server_time_manila: z.string().min(1),
});

export type HealthStatus = z.infer<typeof HealthStatusSchema>;

export interface Vector3Like {
  x: number;
  y: number;
  z: number;
}

export interface WorldContext {
  readonly qualityPreset: QualityPreset;
  readonly reducedMotion: boolean;
}

export interface SceneLifecycle {
  readonly id: DestinationId;
  preload(onProgress?: (pct: number) => void): Promise<void>;
  mount(ctx: WorldContext): Promise<void>;
  enter(spawnPoint?: string): Promise<void>;
  update(dt: number, elapsed: number): void;
  exit(): Promise<void>;
  dispose(): void;
}
