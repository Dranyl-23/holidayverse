import { describe, expect, it } from 'vitest';
import {
  MAX_FRAME_DELTA_SECONDS,
  clampFrameDelta,
  getQualityConfig,
} from '@/world/core/qualityPresets';

describe('Quality Presets & Delta Clamping', () => {
  it('scales pixel ratio, shadow maps, and bounded snow counts across Low, Medium, and High', () => {
    const low = getQualityConfig('low');
    const med = getQualityConfig('medium');
    const high = getQualityConfig('high');

    expect(low.shadowsEnabled).toBe(false);
    expect(med.shadowsEnabled).toBe(true);
    expect(high.shadowsEnabled).toBe(true);

    expect(low.maxPixelRatio).toBeLessThan(med.maxPixelRatio);
    expect(med.maxPixelRatio).toBeLessThan(high.maxPixelRatio);

    expect(low.snowCount).toBeLessThan(med.snowCount);
    expect(med.snowCount).toBeLessThan(high.snowCount);
    expect(high.snowCount).toBeLessThanOrEqual(1500);
  });

  it('clamps tab-suspension delta spikes and sanitizes invalid values', () => {
    expect(clampFrameDelta(0.016)).toBeCloseTo(0.016);
    expect(clampFrameDelta(14.5)).toBe(MAX_FRAME_DELTA_SECONDS);
    expect(clampFrameDelta(-2)).toBe(0);
    expect(clampFrameDelta(Number.NaN)).toBe(0);
    expect(clampFrameDelta(Number.POSITIVE_INFINITY)).toBe(0);
  });
});
