import { describe, expect, it } from 'vitest';
import {
  DESTINATION_IDS,
  LETTER_CATEGORY_SLUGS,
  LETTER_FSM_STATES,
  WorldConfigSchema,
  createNeutralInputState,
} from '@/contracts';

describe('HolidayVerse shared contracts', () => {
  it('defines all 8 required destinations and 8 letter categories', () => {
    expect(DESTINATION_IDS).toHaveLength(8);
    expect(LETTER_CATEGORY_SLUGS).toHaveLength(8);
    expect(LETTER_FSM_STATES).toEqual([
      'IDLE',
      'SELECTED',
      'OPENING',
      'REVEALING',
      'READING',
      'ACTIONS',
      'CLOSING',
    ]);
  });

  it('creates a zeroed neutral input state to prevent stuck movement', () => {
    const input = createNeutralInputState();
    expect(input).toEqual({
      moveX: 0,
      moveY: 0,
      lookX: 0,
      lookY: 0,
      sprintHeld: false,
      jumpPressed: false,
      interactPressed: false,
      pausePressed: false,
    });
  });

  it('validates a well-formed world config payload and rejects invalid destination IDs', () => {
    const valid = WorldConfigSchema.safeParse({
      app_name: 'HolidayVerse 2026',
      season: '2026-holiday',
      timezone: 'Asia/Manila',
      new_year_target_iso: '2027-01-01T00:00:00+08:00',
      features: {
        submissions_enabled: false,
        memory_uploads_enabled: false,
        webgl_recommended: true,
      },
      destinations: [
        {
          id: 'letter-house',
          name: 'The Letter House',
          tagline: 'Letters You Needed',
          status: 'coming_soon',
          enabled: true,
        },
      ],
    });
    expect(valid.success).toBe(true);

    const invalid = WorldConfigSchema.safeParse({
      app_name: 'HolidayVerse 2026',
      season: '2026-holiday',
      timezone: 'Asia/Manila',
      new_year_target_iso: '2027-01-01T00:00:00+08:00',
      features: {
        submissions_enabled: false,
        memory_uploads_enabled: false,
        webgl_recommended: true,
      },
      destinations: [
        {
          id: 'unknown-place',
          name: 'Invalid',
          tagline: 'Nope',
          status: 'coming_soon',
          enabled: true,
        },
      ],
    });
    expect(invalid.success).toBe(false);
  });
});
