import { describe, expect, it } from 'vitest';
import {
  computeMonotonicRemainingMs,
  splitCountdownMs,
} from '@/features/celebrations/countdownClock';

describe('countdownClock (Asia/Manila monotonic countdown)', () => {
  it('computes remaining time strictly from server remaining_ms and monotonic elapsed delta', () => {
    // Even if visitor OS Date.now() is wrong by days, monotonic delta stays exact
    const remaining = computeMonotonicRemainingMs(100_000, 5_000, 17_500);
    expect(remaining).toBe(87_500);
  });

  it('never increases remaining time if monotonic clock reports backwards skew', () => {
    const remaining = computeMonotonicRemainingMs(60_000, 10_000, 9_500);
    expect(remaining).toBe(60_000);
  });

  it('clamps to zero and marks hasArrived once target timestamp passes', () => {
    const remaining = computeMonotonicRemainingMs(5_000, 1_000, 9_500);
    expect(remaining).toBe(0);

    const breakdown = splitCountdownMs(remaining);
    expect(breakdown).toEqual({
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      remainingMs: 0,
      hasArrived: true,
    });
  });

  it('splits multi-day countdown milliseconds accurately into days, hours, minutes, and seconds', () => {
    // 7 days, 2 hours, 15 minutes, 42 seconds
    const ms =
      7 * 86_400_000 +
      2 * 3_600_000 +
      15 * 60_000 +
      42 * 1_000 +
      890; // sub-second remainder floors cleanly

    const breakdown = splitCountdownMs(ms);
    expect(breakdown.days).toBe(7);
    expect(breakdown.hours).toBe(2);
    expect(breakdown.minutes).toBe(15);
    expect(breakdown.seconds).toBe(42);
    expect(breakdown.hasArrived).toBe(false);
  });

  it('guards negative inputs safely in splitCountdownMs', () => {
    const breakdown = splitCountdownMs(-12_000);
    expect(breakdown.remainingMs).toBe(0);
    expect(breakdown.hasArrived).toBe(true);
    expect(breakdown.seconds).toBe(0);
  });
});
