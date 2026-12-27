import { z } from 'zod';
import { DESTINATION_IDS, type DestinationId } from '@/contracts';

const PASSPORT_STORAGE_KEY = 'hv2026_explorer_passport_v1';

export interface PassportLandmarkEntry {
  readonly id: DestinationId;
  readonly name: string;
  readonly shortLabel: string;
  readonly stampMotto: string;
  readonly inkHex: string;
}

export const PASSPORT_LANDMARKS: readonly PassportLandmarkEntry[] = [
  {
    id: 'christmas-village',
    name: 'Christmas Village Plaza',
    shortLabel: 'Central Plaza',
    stampMotto: 'Lanterns & Great Tree',
    inkHex: '#006034',
  },
  {
    id: 'letter-house',
    name: 'The Letter House',
    shortLabel: 'Letter House',
    stampMotto: 'Letters You Needed',
    inkHex: '#ff4310',
  },
  {
    id: 'new-years-observatory',
    name: "New Year's Observatory",
    shortLabel: 'Observatory',
    stampMotto: 'Countdown to 2027',
    inkHex: '#1d4f7a',
  },
  {
    id: 'cozy-cabin',
    name: 'The Cozy Cabin',
    shortLabel: 'Cozy Cabin',
    stampMotto: 'Fireside Hangout',
    inkHex: '#8c4420',
  },
  {
    id: 'gift-workshop',
    name: 'Mystery Gift Workshop',
    shortLabel: 'Gift Workshop',
    stampMotto: 'Seasonal Surprises',
    inkHex: '#b32d2e',
  },
  {
    id: 'wishing-garden',
    name: 'The Wishing Garden',
    shortLabel: 'Wishing Garden',
    stampMotto: 'Glowing Wish Stars',
    inkHex: '#a1731b',
  },
  {
    id: 'kindness-square',
    name: 'Kindness Square',
    shortLabel: 'Kindness Square',
    stampMotto: 'Gratitude Forward',
    inkHex: '#0b7042',
  },
  {
    id: 'memory-lane',
    name: 'Memory Lane',
    shortLabel: 'Memory Lane',
    stampMotto: '2026 Keepsakes',
    inkHex: '#5e3d75',
  },
] as const;

const PassportStateSchema = z.object({
  stamps: z.record(z.string(), z.string()),
  celebrationAwarded: z.boolean(),
});

export interface PassportState {
  readonly stamps: Partial<Record<DestinationId, string>>;
  readonly celebrationAwarded: boolean;
}

const VALID_ID_SET = new Set<string>(DESTINATION_IDS);

export function loadExplorerPassport(): PassportState {
  try {
    const raw = window.localStorage.getItem(PASSPORT_STORAGE_KEY);
    if (!raw) return { stamps: {}, celebrationAwarded: false };
    const parsed = PassportStateSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return { stamps: {}, celebrationAwarded: false };

    const cleanStamps: Partial<Record<DestinationId, string>> = {};
    for (const [key, value] of Object.entries(parsed.data.stamps)) {
      if (VALID_ID_SET.has(key) && typeof value === 'string' && value.length > 0) {
        cleanStamps[key as DestinationId] = value;
      }
    }
    return {
      stamps: cleanStamps,
      celebrationAwarded: parsed.data.celebrationAwarded,
    };
  } catch {
    return { stamps: {}, celebrationAwarded: false };
  }
}

export function saveExplorerPassport(state: PassportState): void {
  try {
    window.localStorage.setItem(PASSPORT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / private-browsing failures
  }
}

export function getPassportProgress(state: PassportState): {
  count: number;
  total: number;
  complete: boolean;
} {
  const count = PASSPORT_LANDMARKS.filter((entry) => Boolean(state.stamps[entry.id])).length;
  const total = PASSPORT_LANDMARKS.length;
  return {
    count,
    total,
    complete: count >= total,
  };
}

export function recordPassportVisit(id: DestinationId): {
  state: PassportState;
  newlyStamped: boolean;
  justCompletedAll: boolean;
  landmark: PassportLandmarkEntry;
} {
  const landmark =
    PASSPORT_LANDMARKS.find((entry) => entry.id === id) ?? PASSPORT_LANDMARKS[0]!;
  const current = loadExplorerPassport();

  if (current.stamps[id]) {
    return {
      state: current,
      newlyStamped: false,
      justCompletedAll: false,
      landmark,
    };
  }

  const nextStamps: Partial<Record<DestinationId, string>> = {
    ...current.stamps,
    [id]: new Date().toISOString(),
  };

  const count = PASSPORT_LANDMARKS.filter((entry) => Boolean(nextStamps[entry.id])).length;
  const justCompletedAll = count >= PASSPORT_LANDMARKS.length && !current.celebrationAwarded;

  const nextState: PassportState = {
    stamps: nextStamps,
    celebrationAwarded: current.celebrationAwarded || justCompletedAll,
  };

  saveExplorerPassport(nextState);

  return {
    state: nextState,
    newlyStamped: true,
    justCompletedAll,
    landmark,
  };
}

export function buildExplorerBadgeFilename(): string {
  return 'holidayverse-2026-explorer-passport.png';
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  fill: string,
): void {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

/**
 * Renders a 1080x1350 HolidayVerse 2026 Village Explorer Passport Keepsake Badge PNG
 * featuring all 8 landmark medallion stamps.
 */
export function renderExplorerBadgeCanvas(state: PassportState): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const progress = getPassportProgress(state);

  // 1. Deep emerald archival outer frame
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#022214');
  bg.addColorStop(0.5, '#043c23');
  bg.addColorStop(1, '#021d11');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  drawFourPointStar(ctx, 72, 70, 12, 3.5, 'rgba(240, 204, 128, 0.78)');
  drawFourPointStar(ctx, W - 72, 70, 12, 3.5, 'rgba(240, 204, 128, 0.78)');
  drawFourPointStar(ctx, 72, H - 70, 10, 3, 'rgba(240, 204, 128, 0.56)');
  drawFourPointStar(ctx, W - 72, H - 70, 10, 3, 'rgba(240, 204, 128, 0.56)');

  // 2. Warm cream passport page
  const pad = 54;
  const sx = pad;
  const sy = pad;
  const sw = W - pad * 2;
  const sh = H - pad * 2;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 12, 6, 0.45)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = '#f8f5ef';
  ctx.beginPath();
  ctx.roundRect(sx, sy, sw, sh, 32);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(182, 146, 84, 0.48)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(sx + 22, sy + 22, sw - 44, sh - 44, 22);
  ctx.stroke();

  // 3. Header Crest & Title
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const crestY = sy + 102;
  ctx.fillStyle = progress.complete ? '#ff4310' : '#006034';
  ctx.beginPath();
  ctx.arc(W / 2, crestY, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f8e6bd';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(W / 2, crestY, 27, 0, Math.PI * 2);
  ctx.stroke();
  drawFourPointStar(ctx, W / 2, crestY, 15, 5.5, '#fff8eb');

  ctx.fillStyle = '#ff4310';
  ctx.font = '700 20px "DM Sans", "Segoe UI", system-ui, sans-serif';
  ctx.fillText('HOLIDAYVERSE 2026  ·  OFFICIAL PASSPORT', W / 2, sy + 168);

  ctx.fillStyle = '#00562e';
  ctx.font = '400 60px "Instrument Serif", Georgia, serif';
  ctx.fillText(
    progress.complete ? 'Master Village Explorer' : 'Village Explorer Passport',
    W / 2,
    sy + 232,
  );

  // Progress badge pill
  const pillW = 360;
  const pillH = 44;
  ctx.fillStyle = progress.complete ? 'rgba(0, 96, 52, 0.12)' : 'rgba(92, 107, 98, 0.1)';
  ctx.beginPath();
  ctx.roundRect(W / 2 - pillW / 2, sy + 276, pillW, pillH, 22);
  ctx.fill();
  ctx.fillStyle = '#00562e';
  ctx.font = '700 21px "DM Sans", "Segoe UI", system-ui, sans-serif';
  ctx.fillText(
    `${progress.count} of ${progress.total} Landmarks Stamped`,
    W / 2,
    sy + 298,
  );

  // 4. 2 x 4 Stamp Medallions Grid
  const gridLeft = sx + 74;
  const gridTop = sy + 358;
  const colW = (sw - 148 - 32) / 2;
  const rowH = 166;

  PASSPORT_LANDMARKS.forEach((entry, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = gridLeft + col * (colW + 32);
    const y = gridTop + row * (rowH + 22);
    const stampedAt = state.stamps[entry.id];
    const isStamped = Boolean(stampedAt);

    ctx.save();
    ctx.fillStyle = isStamped ? '#ffffff' : 'rgba(242, 237, 227, 0.65)';
    ctx.beginPath();
    ctx.roundRect(x, y, colW, rowH, 20);
    ctx.fill();

    ctx.strokeStyle = isStamped ? entry.inkHex : 'rgba(130, 140, 132, 0.35)';
    ctx.lineWidth = isStamped ? 2.5 : 1.5;
    if (!isStamped) ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.roundRect(x, y, colW, rowH, 20);
    ctx.stroke();
    ctx.setLineDash([]);

    // Medallion circle on left side of card
    const cx = x + 64;
    const cy = y + rowH / 2;
    ctx.fillStyle = isStamped ? entry.inkHex : 'rgba(130, 140, 132, 0.16)';
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fill();

    if (isStamped) {
      ctx.strokeStyle = 'rgba(255, 248, 235, 0.78)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 27, 0, Math.PI * 2);
      ctx.stroke();
      drawFourPointStar(ctx, cx, cy, 13, 5, '#fff8eb');
    } else {
      ctx.fillStyle = '#8b968f';
      ctx.font = '700 22px "DM Sans", "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(idx + 1), cx, cy + 1);
    }

    // Landmark text
    ctx.textAlign = 'left';
    ctx.fillStyle = isStamped ? '#00562e' : '#6c7a72';
    ctx.font = '700 23px "DM Sans", "Segoe UI", system-ui, sans-serif';
    ctx.fillText(entry.shortLabel, x + 116, y + 58);

    ctx.fillStyle = '#5a6860';
    ctx.font = '400 18px "DM Sans", "Segoe UI", system-ui, sans-serif';
    ctx.fillText(entry.stampMotto, x + 116, y + 89);

    ctx.fillStyle = isStamped ? entry.inkHex : '#8d9992';
    ctx.font = '700 15px "DM Sans", "Segoe UI", system-ui, sans-serif';
    ctx.fillText(isStamped ? 'STAMPED · VISITED' : 'NOT YET VISITED', x + 116, y + 122);
    ctx.restore();
  });

  // 5. Footer
  const footY = sy + sh - 88;
  ctx.fillStyle = 'rgba(0, 96, 52, 0.14)';
  ctx.fillRect(sx + 74, footY, sw - 148, 2);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#526158';
  ctx.font = '600 20px "DM Sans", "Segoe UI", system-ui, sans-serif';
  ctx.fillText('HolidayVerse 2026', sx + 74, footY + 32);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#6f7c73';
  ctx.font = '400 19px "DM Sans", "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Warmth Crafted. Moments Kept.', sx + sw - 74, footY + 32);

  return canvas;
}

export async function downloadExplorerBadgeImage(state: PassportState): Promise<boolean> {
  const canvas = renderExplorerBadgeCanvas(state);
  if (!canvas) return false;

  const filename = buildExplorerBadgeFilename();
  try {
    const blob = await new Promise<Blob | null>((resolve) => {
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob((res) => resolve(res), 'image/png');
      } else {
        resolve(null);
      }
    });

    const link = document.createElement('a');
    link.download = filename;

    if (blob) {
      const url = URL.createObjectURL(blob);
      link.href = url;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      return true;
    }

    link.href = canvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return true;
  } catch {
    return false;
  }
}
