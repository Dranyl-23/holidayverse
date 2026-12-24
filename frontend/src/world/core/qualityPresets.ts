import type { QualityPreset } from '@/contracts';

export interface QualityPresetConfig {
  readonly preset: QualityPreset;
  readonly maxPixelRatio: number;
  readonly shadowsEnabled: boolean;
  readonly shadowMapSize: number;
  readonly snowCount: number;
  readonly fogDensity: number;
  readonly farClip: number;
  readonly antialias: boolean;
}

export const QUALITY_PRESET_CONFIGS: Record<QualityPreset, QualityPresetConfig> = {
  low: {
    preset: 'low',
    maxPixelRatio: 1.0,
    shadowsEnabled: false,
    shadowMapSize: 512,
    snowCount: 250,
    fogDensity: 0.0145,
    farClip: 130,
    antialias: false,
  },
  medium: {
    preset: 'medium',
    maxPixelRatio: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    snowCount: 750,
    fogDensity: 0.0105,
    farClip: 180,
    antialias: true,
  },
  high: {
    preset: 'high',
    maxPixelRatio: 2.0,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    snowCount: 1500,
    fogDensity: 0.0085,
    farClip: 240,
    antialias: true,
  },
};

export const MAX_FRAME_DELTA_SECONDS = 0.05;

export function getQualityConfig(preset: QualityPreset): QualityPresetConfig {
  return QUALITY_PRESET_CONFIGS[preset];
}

export function clampFrameDelta(rawDeltaSeconds: number): number {
  if (!Number.isFinite(rawDeltaSeconds) || rawDeltaSeconds <= 0) {
    return 0;
  }
  return Math.min(rawDeltaSeconds, MAX_FRAME_DELTA_SECONDS);
}
