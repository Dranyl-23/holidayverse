import type { PublishedLetter } from '@/contracts';

const CARD_WIDTH = 1080;
const CARD_HEIGHT = 1350;

/**
 * Generates a clean, filesystem-safe filename for a downloaded letter keepsake card.
 */
export function buildLetterKeepsakeFilename(letter: Pick<PublishedLetter, 'title' | 'public_id'>): string {
  const slug = letter.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const tail = slug.length > 0 ? slug : letter.public_id.slice(0, 12);
  return `holidayverse-letter-${tail}.png`;
}

/**
 * Splits a paragraph cleanly into wrapped lines using canvas text measurement
 * (or character-count fallback when running without a 2D canvas context).
 */
export function wrapTextLines(
  text: string,
  maxWidth: number,
  measureWidth: (candidate: string) => number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = words[0]!;

  for (let i = 1; i < words.length; i++) {
    const word = words[i]!;
    const candidate = `${current} ${word}`;
    if (measureWidth(candidate) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  lines.push(current);
  return lines;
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
 * Renders a 1080x1350 (4:5 portrait) Editorial Evergreen archival keepsake card
 * suitable for saving on device or sharing on social media / messaging apps.
 */
export function renderLetterKeepsakeCanvas(letter: PublishedLetter): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // 1. Deep evergreen outer mat framing the archival cream stationery sheet
  const bgGrad = ctx.createLinearGradient(0, 0, CARD_WIDTH, CARD_HEIGHT);
  bgGrad.addColorStop(0, '#022415');
  bgGrad.addColorStop(0.55, '#043a22');
  bgGrad.addColorStop(1, '#021f12');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Subtle decorative golden corner stars on dark evergreen mat
  drawFourPointStar(ctx, 74, 72, 12, 3.5, 'rgba(235, 198, 122, 0.72)');
  drawFourPointStar(ctx, CARD_WIDTH - 74, 72, 12, 3.5, 'rgba(235, 198, 122, 0.72)');
  drawFourPointStar(ctx, 74, CARD_HEIGHT - 72, 10, 3, 'rgba(235, 198, 122, 0.52)');
  drawFourPointStar(ctx, CARD_WIDTH - 74, CARD_HEIGHT - 72, 10, 3, 'rgba(235, 198, 122, 0.52)');

  // 2. Warm cream archival letter sheet inset
  const pad = 54;
  const sheetX = pad;
  const sheetY = pad;
  const sheetW = CARD_WIDTH - pad * 2;
  const sheetH = CARD_HEIGHT - pad * 2;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 12, 6, 0.45)';
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = '#f8f5ef';
  ctx.beginPath();
  ctx.roundRect(sheetX, sheetY, sheetW, sheetH, 32);
  ctx.fill();
  ctx.restore();

  // Subtle double archival champagne-gold border inside sheet
  ctx.strokeStyle = 'rgba(182, 146, 84, 0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(sheetX + 22, sheetY + 22, sheetW - 44, sheetH - 44, 22);
  ctx.stroke();

  const innerX = sheetX + 76;
  const contentWidth = sheetW - 152;
  let cursorY = sheetY + 96;

  // 3. Top Header: Wax Seal Crest + Kicker + Category Pill
  const sealCx = innerX + 28;
  const sealCy = cursorY + 10;
  ctx.fillStyle = '#ff4310';
  ctx.beginPath();
  ctx.arc(sealCx, sealCy, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 226, 194, 0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sealCx, sealCy, 22, 0, Math.PI * 2);
  ctx.stroke();
  drawFourPointStar(ctx, sealCx, sealCy, 12, 4.5, '#fff8eb');

  ctx.fillStyle = '#ff4310';
  ctx.font = '700 20px "DM Sans", "Segoe UI", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(
    letter.is_private
      ? 'THE LETTER HOUSE  ·  A PERSONAL LETTER FOR YOU'
      : 'THE LETTER HOUSE  ·  LETTERS YOU NEEDED',
    innerX + 76,
    sealCy - 10,
  );

  ctx.fillStyle = '#006034';
  ctx.font = '600 22px "DM Sans", "Segoe UI", system-ui, sans-serif';
  ctx.fillText(letter.category.name, innerX + 76, sealCy + 18);

  cursorY += 76;

  // Delicate hairline divider
  ctx.fillStyle = 'rgba(0, 96, 52, 0.14)';
  ctx.fillRect(innerX, cursorY, contentWidth, 2);
  cursorY += 54;

  // 4. Letter Title in Editorial Serif
  ctx.fillStyle = '#00562e';
  ctx.font = '400 58px "Instrument Serif", Georgia, serif';
  ctx.textBaseline = 'top';
  const titleLines = wrapTextLines(letter.title, contentWidth, (s) => ctx.measureText(s).width);
  for (const line of titleLines.slice(0, 3)) {
    ctx.fillText(line, innerX, cursorY);
    cursorY += 68;
  }

  // Short vermilion editorial rule beneath title
  cursorY += 8;
  ctx.fillStyle = '#ff4310';
  ctx.beginPath();
  ctx.roundRect(innerX, cursorY, 84, 5, 3);
  ctx.fill();
  cursorY += 38;

  // Optional personal salutation ("Dear [Name],")
  const recipient = letter.recipient_name?.trim();
  if (recipient) {
    ctx.fillStyle = '#006034';
    ctx.font = 'italic 400 34px "Instrument Serif", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Dear ${recipient},`, innerX, cursorY);
    cursorY += 54;
  }

  // 5. Body Paragraphs (auto-scaled gently so long letters stay comfortably readable inside frame)
  const paragraphs = letter.body
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  const footerReserveY = sheetY + sheetH - 186;
  const availableBodyH = Math.max(260, footerReserveY - cursorY);

  let fontSize = 31;
  let lineHeight = 50;
  let paraGap = 28;
  let wrappedParagraphs: string[][] = [];

  for (const candidateSize of [31, 28, 25, 22]) {
    fontSize = candidateSize;
    lineHeight = Math.round(candidateSize * 1.6);
    paraGap = Math.round(candidateSize * 0.88);
    ctx.font = `400 ${fontSize}px "DM Sans", "Segoe UI", system-ui, sans-serif`;

    const measured = paragraphs.map((p) =>
      wrapTextLines(p, contentWidth, (s) => ctx.measureText(s).width),
    );
    const totalLines = measured.reduce((sum, arr) => sum + arr.length, 0);
    const totalH = totalLines * lineHeight + Math.max(0, measured.length - 1) * paraGap;

    wrappedParagraphs = measured;
    if (totalH <= availableBodyH) {
      break;
    }
  }

  ctx.fillStyle = '#1e2621';
  ctx.font = `400 ${fontSize}px "DM Sans", "Segoe UI", system-ui, sans-serif`;

  for (let pIdx = 0; pIdx < wrappedParagraphs.length; pIdx++) {
    const lines = wrappedParagraphs[pIdx]!;
    for (const line of lines) {
      if (cursorY + lineHeight > footerReserveY + 12) break;
      ctx.fillText(line, innerX, cursorY);
      cursorY += lineHeight;
    }
    cursorY += paraGap;
  }

  // 6. Attribution signature + archival footer
  const sigY = sheetY + sheetH - 150;
  if (letter.attribution) {
    ctx.fillStyle = '#006034';
    ctx.font = 'italic 400 34px "Instrument Serif", Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(`— ${letter.attribution}`, innerX + contentWidth, sigY);
  }

  const footRuleY = sheetY + sheetH - 92;
  ctx.fillStyle = 'rgba(0, 96, 52, 0.14)';
  ctx.fillRect(innerX, footRuleY, contentWidth, 2);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#526158';
  ctx.font = '600 20px "DM Sans", "Segoe UI", system-ui, sans-serif';
  ctx.fillText('HolidayVerse 2026', innerX, footRuleY + 24);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#6f7c73';
  ctx.font = '400 19px "DM Sans", "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Warmth Crafted. Moments Kept.', innerX + contentWidth, footRuleY + 24);

  return canvas;
}

/**
 * Exports a curated letter as a high-resolution 1080x1350 PNG keepsake download.
 */
export async function downloadLetterKeepsakeImage(letter: PublishedLetter): Promise<boolean> {
  const canvas = renderLetterKeepsakeCanvas(letter);
  if (!canvas) return false;

  const filename = buildLetterKeepsakeFilename(letter);

  try {
    const blob = await new Promise<Blob | null>((resolve) => {
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob((result) => resolve(result), 'image/png');
      } else {
        resolve(null);
      }
    });

    const link = document.createElement('a');
    link.download = filename;

    if (blob) {
      const objectUrl = URL.createObjectURL(blob);
      link.href = objectUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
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
