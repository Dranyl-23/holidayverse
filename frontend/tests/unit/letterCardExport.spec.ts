import { describe, expect, it } from 'vitest';
import {
  buildLetterKeepsakeFilename,
  wrapTextLines,
} from '@/features/letters/letterCardExport';

describe('letterCardExport keepsake utilities', () => {
  it('builds clean filesystem-safe PNG filenames from letter titles', () => {
    expect(
      buildLetterKeepsakeFilename({
        public_id: 'ltr-01abc',
        title: 'A Quiet Chair by the Window!',
      }),
    ).toBe('holidayverse-letter-a-quiet-chair-by-the-window.png');

    expect(
      buildLetterKeepsakeFilename({
        public_id: 'ltr-fallback-999',
        title: '!!!',
      }),
    ).toBe('holidayverse-letter-ltr-fallback.png');
  });

  it('wraps long paragraphs cleanly without exceeding maximum width', () => {
    const text = 'May tonight bring you gentle rest and quiet warmth across the snowy village.';
    // Simulate 10px per character monospace width
    const lines = wrapTextLines(text, 240, (s) => s.length * 10);

    expect(lines.length).toBeGreaterThan(2);
    for (const line of lines) {
      expect(line.length * 10).toBeLessThanOrEqual(240);
    }
    expect(lines.join(' ')).toBe(text);
  });
});
