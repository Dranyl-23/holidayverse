import { describe, expect, it } from 'vitest';
import { AudioManager } from '@/world/environment/AudioManager';

describe('AudioManager opt-in behavior', () => {
  it('stays completely silent and never initializes AudioContext on construction', () => {
    const audio = new AudioManager();

    expect(audio.isEnabled()).toBe(false);
    expect(audio.isContextInitialized()).toBe(false);

    // Visibility changes while disabled must not initialize audio
    audio.setDocumentHidden(true);
    audio.setDocumentHidden(false);
    expect(audio.isContextInitialized()).toBe(false);

    audio.dispose();
  });

  it('clamps volume safely within [0, 1]', () => {
    const audio = new AudioManager();
    audio.setVolume(2.5);
    expect(audio.getVolume()).toBe(1);
    audio.setVolume(-0.4);
    expect(audio.getVolume()).toBe(0);
    audio.dispose();
  });
});
