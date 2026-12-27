const POSTCARD_WIDTH = 1600;
const POSTCARD_HEIGHT = 1080;

export interface PostcardRenderOptions {
  readonly landmarkName: string;
  readonly caption?: string;
}

/**
 * Generates a clean, filesystem-safe filename for a downloaded 3D Winter Postcard PNG.
 */
export function buildPostcardFilename(landmarkName: string): string {
  const slug = landmarkName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
  const tail = slug.length > 0 ? slug : 'christmas-village';
  return `holidayverse-2026-postcard-${tail}.png`;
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
 * Composites a captured 3D WebGL frame into a framed 1600x1080 Editorial Evergreen
 * HolidayVerse 2026 Winter Postcard ready to save or share.
 */
export function renderPostcardCanvas(
  source: CanvasImageSource & { width: number; height: number },
  options: PostcardRenderOptions,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = POSTCARD_WIDTH;
  canvas.height = POSTCARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // 1. Warm archival cream postcard paper base
  ctx.fillStyle = '#f8f5ef';
  ctx.fillRect(0, 0, POSTCARD_WIDTH, POSTCARD_HEIGHT);

  // Subtle champagne-gold border frame around the outer edge
  ctx.strokeStyle = 'rgba(182, 146, 84, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, POSTCARD_WIDTH - 44, POSTCARD_HEIGHT - 44);

  // 2. Center-cropped ("cover"-fitted) 3D village photograph inside rounded window
  const photoX = 48;
  const photoY = 48;
  const photoW = POSTCARD_WIDTH - 96;
  const photoH = 850;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(photoX, photoY, photoW, photoH, 24);
  ctx.clip();

  const srcW = Math.max(1, source.width);
  const srcH = Math.max(1, source.height);
  const srcAspect = srcW / srcH;
  const dstAspect = photoW / photoH;

  let drawX = photoX;
  let drawY = photoY;
  let drawW = photoW;
  let drawH = photoH;

  if (srcAspect > dstAspect) {
    drawW = photoH * srcAspect;
    drawX = photoX - (drawW - photoW) / 2;
  } else {
    drawH = photoW / srcAspect;
    drawY = photoY - (drawH - photoH) / 2;
  }

  ctx.drawImage(source, drawX, drawY, drawW, drawH);

  // Very delicate warm vignette along bottom edge of photo for print depth
  const vignette = ctx.createLinearGradient(0, photoY + photoH - 120, 0, photoY + photoH);
  vignette.addColorStop(0, 'rgba(3, 40, 23, 0)');
  vignette.addColorStop(1, 'rgba(3, 40, 23, 0.28)');
  ctx.fillStyle = vignette;
  ctx.fillRect(photoX, photoY + photoH - 120, photoW, 120);
  ctx.restore();

  // Crisp hairline around photograph
  ctx.strokeStyle = 'rgba(0, 96, 52, 0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(photoX, photoY, photoW, photoH, 24);
  ctx.stroke();

  // 3. Bottom Editorial Postcard Footer Strip
  const footCenterY = photoY + photoH + (POSTCARD_HEIGHT - (photoY + photoH)) / 2 - 4;

  // Vermilion holiday wax seal emblem
  const sealX = photoX + 30;
  ctx.fillStyle = '#ff4310';
  ctx.beginPath();
  ctx.arc(sealX, footCenterY, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 232, 200, 0.78)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sealX, footCenterY, 20, 0, Math.PI * 2);
  ctx.stroke();
  drawFourPointStar(ctx, sealX, footCenterY, 11, 4, '#fff8eb');

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff4310';
  ctx.font = '700 18px "DM Sans", "Segoe UI", system-ui, sans-serif';
  ctx.fillText('GREETINGS FROM HOLIDAYVERSE 2026', sealX + 46, footCenterY - 19);

  ctx.fillStyle = '#00562e';
  ctx.font = '400 44px "Instrument Serif", Georgia, serif';
  ctx.fillText(options.landmarkName, sealX + 46, footCenterY + 18);

  // Right side seasonal postmark
  ctx.textAlign = 'right';
  ctx.fillStyle = '#00562e';
  ctx.font = '600 22px "DM Sans", "Segoe UI", system-ui, sans-serif';
  ctx.fillText(
    options.caption ?? 'Warmth Crafted. Moments Kept.',
    photoX + photoW,
    footCenterY - 12,
  );

  ctx.fillStyle = '#6d7a72';
  ctx.font = '500 18px "DM Sans", "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Winter Village Postcard · 2026 Edition', photoX + photoW, footCenterY + 20);

  return canvas;
}

export async function downloadPostcardFromDataUrl(
  dataUrl: string,
  options: PostcardRenderOptions,
): Promise<boolean> {
  if (typeof document === 'undefined' || !dataUrl) return false;

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode WebGL capture'));
      el.src = dataUrl;
    });

    const canvas = renderPostcardCanvas(img, options);
    if (!canvas) return false;

    const filename = buildPostcardFilename(options.landmarkName);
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
