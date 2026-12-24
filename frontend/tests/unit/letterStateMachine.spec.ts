import { describe, expect, it } from 'vitest';
import type { PublishedLetter } from '@/contracts';
import {
  canTransition,
  createInitialLetterContext,
  transitionLetterMachine,
} from '@/features/letters/letterStateMachine';

const SAMPLE_LETTER: PublishedLetter = {
  public_id: '01JFV2026CAT01000000000001',
  category: { slug: 'for-the-tired', name: 'For the Tired' },
  title: 'You Do Not Have to Earn Tonight’s Rest',
  body: 'Paragraph one.\n\nParagraph two.',
  attribution: 'HolidayVerse Editorial Desk',
  tags: ['rest'],
  published_at: '2026-12-01T00:00:00+00:00',
};

describe('Letters You Needed 8-state FSM', () => {
  it('completes the full nominal cycle IDLE -> SELECTED -> OPENING -> REVEALING -> READING -> ACTIONS -> CLOSING -> IDLE', () => {
    let ctx = createInitialLetterContext();
    expect(ctx.state).toBe('IDLE');

    ctx = transitionLetterMachine(ctx, { type: 'OPEN_EXPERIENCE', category: 'for-the-tired' });
    expect(ctx.state).toBe('SELECTED');

    ctx = transitionLetterMachine(ctx, {
      type: 'LETTER_LOADED',
      letter: SAMPLE_LETTER,
      notice: null,
    });
    expect(ctx.state).toBe('OPENING');
    expect(ctx.currentLetter?.public_id).toBe(SAMPLE_LETTER.public_id);

    ctx = transitionLetterMachine(ctx, { type: 'ENVELOPE_OPENED' });
    expect(ctx.state).toBe('REVEALING');

    ctx = transitionLetterMachine(ctx, { type: 'REVEAL_COMPLETE' });
    expect(ctx.state).toBe('READING');

    ctx = transitionLetterMachine(ctx, { type: 'ENABLE_ACTIONS' });
    expect(ctx.state).toBe('ACTIONS');

    // Read another returns cleanly to SELECTED
    ctx = transitionLetterMachine(ctx, { type: 'READ_ANOTHER' });
    expect(ctx.state).toBe('SELECTED');
    expect(ctx.currentLetter).toBeNull();

    // Closing path returns cleanly to IDLE
    ctx = transitionLetterMachine(ctx, { type: 'REQUEST_CLOSE' });
    expect(ctx.state).toBe('CLOSING');
    ctx = transitionLetterMachine(ctx, { type: 'CLOSE_COMPLETE' });
    expect(ctx.state).toBe('IDLE');
  });

  it('supports instant full-text display and safe cancellation from every active state', () => {
    expect(canTransition('IDLE', 'READING')).toBe(false);
    expect(canTransition('OPENING', 'CLOSING')).toBe(true);
    expect(canTransition('REVEALING', 'CLOSING')).toBe(true);

    let ctx = createInitialLetterContext();
    ctx = transitionLetterMachine(ctx, { type: 'OPEN_EXPERIENCE' });
    ctx = transitionLetterMachine(ctx, { type: 'LETTER_LOADED', letter: SAMPLE_LETTER });
    ctx = transitionLetterMachine(ctx, { type: 'ENVELOPE_OPENED' });
    ctx = transitionLetterMachine(ctx, { type: 'SHOW_FULL_NOW' });
    expect(ctx.state).toBe('READING');

    // Escape / cancel from OPENING or READING must always enter CLOSING -> IDLE
    ctx = transitionLetterMachine(ctx, { type: 'REQUEST_CLOSE' });
    expect(ctx.state).toBe('CLOSING');
    ctx = transitionLetterMachine(ctx, { type: 'CLOSE_COMPLETE' });
    expect(ctx.state).toBe('IDLE');
  });

  it('recovers cleanly to SELECTED on API errors without locking controls', () => {
    let ctx = createInitialLetterContext();
    ctx = transitionLetterMachine(ctx, { type: 'OPEN_EXPERIENCE' });
    ctx = transitionLetterMachine(ctx, { type: 'FAIL', message: 'Server unavailable' });

    expect(ctx.state).toBe('SELECTED');
    expect(ctx.errorMessage).toBe('Server unavailable');

    ctx = transitionLetterMachine(ctx, { type: 'REQUEST_CLOSE' });
    ctx = transitionLetterMachine(ctx, { type: 'CLOSE_COMPLETE' });
    expect(ctx.state).toBe('IDLE');
    expect(ctx.errorMessage).toBeNull();
  });
});
