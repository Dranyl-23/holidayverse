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

  it('clamps Cozy Cabin multi-channel mix within [0, 1] without initializing AudioContext', () => {
    const audio = new AudioManager();

    audio.setMix({ fire: 1.8, wind: -0.25, chimes: 0.72 });
    expect(audio.getMix()).toEqual({
      fire: 1,
      wind: 0,
      chimes: 0.72,
    });
    // Changing mixer sliders while muted must never autoplay or construct AudioContext
    expect(audio.isEnabled()).toBe(false);
    expect(audio.isContextInitialized()).toBe(false);

    audio.dispose();
  });

  it('keeps procedural SFX completely silent without initializing AudioContext while muted', () => {
    const audio = new AudioManager();

    audio.playFootstep('snow');
    audio.playFootstep('cobble');
    audio.playFootstep('wood');
    audio.playEnvelopeUnseal();
    audio.playFestiveChime('gift');
    audio.playFestiveChime('wish');
    audio.playFestiveChime('kindness');
    audio.playFestiveChime('portal');
    audio.playFireworkPop();

    expect(audio.isEnabled()).toBe(false);
    expect(audio.isContextInitialized()).toBe(false);

    audio.dispose();
  });
});
