export interface CountdownBreakdown {
  readonly days: number;
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;
  readonly remainingMs: number;
  readonly hasArrived: boolean;
}

/**
 * Computes an authoritative countdown strictly from server remainingMs + monotonic elapsed time
 * (performance.now()) so an inaccurate visitor OS clock or foreign timezone never corrupts
 * the Philippine-time (Asia/Manila) New Year countdown.
 */
export function computeMonotonicRemainingMs(
  serverRemainingMsAtSync: number,
  syncedAtMonotonicMs: number,
  currentMonotonicMs: number,
): number {
  const elapsed = Math.max(0, currentMonotonicMs - syncedAtMonotonicMs);
  return Math.max(0, Math.round(serverRemainingMsAtSync - elapsed));
}

export function splitCountdownMs(remainingMs: number): CountdownBreakdown {
  const safeMs = Math.max(0, Math.floor(remainingMs));
  const totalSeconds = Math.floor(safeMs / 1000);

  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    days,
    hours,
    minutes,
    seconds,
    remainingMs: safeMs,
    hasArrived: safeMs === 0,
  };
}
