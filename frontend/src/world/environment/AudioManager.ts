import type { CabinAudioMix } from '@/contracts';

export type FootstepSurface = 'snow' | 'cobble' | 'wood';
export type FestiveChimeVariant = 'gift' | 'wish' | 'kindness' | 'portal';

/**
 * Strictly opt-in winter village & Cozy Cabin multi-channel ambience + procedural SFX engine.
 * Never constructs or resumes an AudioContext until the visitor explicitly enables audio.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private fireGain: GainNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private fireSource: AudioBufferSourceNode | null = null;
  private sfxNoiseBuffer: AudioBuffer | null = null;
  private chimeTimer: ReturnType<typeof setInterval> | null = null;

  private enabled = false;
  private hiddenMuted = false;
  private volume = 0.32;
  private mix: CabinAudioMix = { fire: 0.45, wind: 0.65, chimes: 0.5 };
  private disposed = false;

  isEnabled(): boolean {
    return this.enabled;
  }

  isContextInitialized(): boolean {
    return this.ctx !== null;
  }

  getVolume(): number {
    return this.volume;
  }

  getMix(): CabinAudioMix {
    return { ...this.mix };
  }

  setMix(partial: Partial<CabinAudioMix>): void {
    this.mix = {
      fire: this.clamp01(partial.fire ?? this.mix.fire),
      wind: this.clamp01(partial.wind ?? this.mix.wind),
      chimes: this.clamp01(partial.chimes ?? this.mix.chimes),
    };
    this.applyChannelGains();
  }

  async setEnabled(nextEnabled: boolean): Promise<void> {
    if (this.disposed) return;
    this.enabled = nextEnabled;

    if (!nextEnabled) {
      this.applyMasterTarget(0);
      this.stopChimes();
      if (this.ctx && this.ctx.state === 'running') {
        await this.ctx.suspend().catch(() => undefined);
      }
      return;
    }

    this.ensureAudioGraph();
    if (!this.ctx) return;

    if (!this.hiddenMuted) {
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume().catch(() => undefined);
      }
      this.applyChannelGains();
      this.applyMasterTarget(this.volume);
      this.startChimes();
    }
  }

  setVolume(nextVolume: number): void {
    this.volume = this.clamp01(nextVolume);
    if (this.enabled && !this.hiddenMuted) {
      this.applyMasterTarget(this.volume);
    }
  }

  setDocumentHidden(hidden: boolean): void {
    this.hiddenMuted = hidden;
    if (!this.ctx) return;

    if (hidden) {
      this.applyMasterTarget(0);
      this.stopChimes();
      void this.ctx.suspend().catch(() => undefined);
    } else if (this.enabled && !this.disposed) {
      void this.ctx.resume().catch(() => undefined);
      this.applyChannelGains();
      this.applyMasterTarget(this.volume);
      this.startChimes();
    }
  }

  dispose(): void {
    this.disposed = true;
    this.enabled = false;
    this.stopChimes();

    for (const src of [this.noiseSource, this.fireSource]) {
      if (src) {
        try {
          src.stop();
          src.disconnect();
        } catch {
          // Ignore already stopped source
        }
      }
    }
    this.noiseSource = null;
    this.fireSource = null;

    this.windGain?.disconnect();
    this.fireGain?.disconnect();
    this.masterGain?.disconnect();
    this.windGain = null;
    this.fireGain = null;
    this.masterGain = null;
    this.sfxNoiseBuffer = null;

    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
  }

  /**
   * Plays a subtle procedural winter footstep matched to the surface underfoot.
   * Strictly silent unless the visitor explicitly turned Winter Sounds on.
   */
  playFootstep(surface: FootstepSurface): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const jitter = 0.92 + Math.random() * 0.16;

    if (surface === 'snow' && this.sfxNoiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.sfxNoiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(920 * jitter, now);
      filter.Q.setValueAtTime(1.4, now);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.16, now + 0.025);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

      src.connect(filter);
      filter.connect(env);
      env.connect(this.masterGain);
      src.start(now, Math.random() * 0.15, 0.13);
      return;
    }

    // Cobble or warm oak plank tap
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    const isWood = surface === 'wood';
    osc.type = isWood ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime((isWood ? 155 : 225) * jitter, now);
    osc.frequency.exponentialRampToValueAtTime((isWood ? 88 : 118) * jitter, now + 0.065);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(isWood ? 0.13 : 0.1, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  /**
   * Soft parchment rustle + gentle two-note celesta chord as a wax-sealed envelope opens.
   */
  playEnvelopeUnseal(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    if (this.sfxNoiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.sfxNoiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600, now);
      filter.frequency.exponentialRampToValueAtTime(2800, now + 0.22);
      filter.Q.setValueAtTime(1.8, now);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.14, now + 0.06);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

      src.connect(filter);
      filter.connect(env);
      env.connect(this.masterGain);
      src.start(now, 0, 0.28);
    }

    this.scheduleChimeSequence([659.25, 987.77], 0.12, 0.14, 0.11);
  }

  /**
   * Plays a crystalline music-box celesta arpeggio for gifts, wishes, kindness, or doorways.
   */
  playFestiveChime(variant: FestiveChimeVariant = 'gift'): void {
    if (!this.canPlaySfx()) return;
    const sequences: Record<FestiveChimeVariant, number[]> = {
      gift: [523.25, 659.25, 783.99, 1046.5],
      wish: [587.33, 880.0, 1174.66],
      kindness: [698.46, 880.0],
      portal: [392.0, 587.33],
    };
    this.scheduleChimeSequence(sequences[variant], 0.0, 0.095, 0.12);
  }

  /**
   * Distant muffled firework aerial pop + delicate winter-sky sparkle tail.
   */
  playFireworkPop(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const thump = this.ctx.createOscillator();
    const thumpEnv = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(115, now);
    thump.frequency.exponentialRampToValueAtTime(38, now + 0.18);

    thumpEnv.gain.setValueAtTime(0.0001, now);
    thumpEnv.gain.exponentialRampToValueAtTime(0.22, now + 0.014);
    thumpEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

    thump.connect(thumpEnv);
    thumpEnv.connect(this.masterGain);
    thump.start(now);
    thump.stop(now + 0.26);

    if (this.sfxNoiseBuffer) {
      const sparkle = this.ctx.createBufferSource();
      sparkle.buffer = this.sfxNoiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(3200, now + 0.04);

      const sEnv = this.ctx.createGain();
      sEnv.gain.setValueAtTime(0.0001, now + 0.04);
      sEnv.gain.exponentialRampToValueAtTime(0.14, now + 0.09);
      sEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

      sparkle.connect(hp);
      hp.connect(sEnv);
      sEnv.connect(this.masterGain);
      sparkle.start(now + 0.04, 0, 0.34);
    }
  }

  private canPlaySfx(): boolean {
    return (
      !this.disposed &&
      this.enabled &&
      !this.hiddenMuted &&
      this.ctx !== null &&
      this.masterGain !== null &&
      this.ctx.state === 'running'
    );
  }

  private scheduleChimeSequence(
    frequencies: readonly number[],
    initialDelaySec: number,
    spacingSec: number,
    peakGain: number,
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const baseTime = this.ctx.currentTime + initialDelaySec;

    for (let i = 0; i < frequencies.length; i++) {
      const freq = frequencies[i]!;
      const t0 = baseTime + i * spacingSec;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);

      env.gain.setValueAtTime(0.0001, t0);
      env.gain.exponentialRampToValueAtTime(peakGain, t0 + 0.018);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.95);

      osc.connect(env);
      env.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 1.0);
    }
  }

  private clamp01(v: number): number {
    return Math.max(0, Math.min(1, v));
  }

  private ensureAudioGraph(): void {
    if (this.ctx || typeof window === 'undefined') return;

    const AudioCtxCtor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtxCtor) return;

    const ctx = new AudioCtxCtor();
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.connect(ctx.destination);

    // Channel 1: Soft filtered winter wind breeze
    const windBufferSize = ctx.sampleRate * 4;
    const windBuffer = ctx.createBuffer(1, windBufferSize, ctx.sampleRate);
    const windChan = windBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < windBufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      const edgeFade = Math.min(1, i / 1200, (windBufferSize - i) / 1200);
      windChan[i] = (b0 + b1 + b2) * 0.16 * edgeFade;
    }

    const windSource = ctx.createBufferSource();
    windSource.buffer = windBuffer;
    windSource.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.setValueAtTime(340, ctx.currentTime);

    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(this.mix.wind, ctx.currentTime);
    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(masterGain);
    windSource.start();

    // Channel 2: Warm hearth fireplace rumble + gentle crackle pops
    const fireBufferSize = ctx.sampleRate * 3;
    const fireBuffer = ctx.createBuffer(1, fireBufferSize, ctx.sampleRate);
    const fireChan = fireBuffer.getChannelData(0);
    let rumble = 0;
    for (let i = 0; i < fireBufferSize; i++) {
      const white = Math.random() * 2 - 1;
      rumble = 0.98 * rumble + white * 0.06;
      const crackle = Math.random() > 0.9988 ? (Math.random() * 2 - 1) * 0.45 : 0;
      const edgeFade = Math.min(1, i / 900, (fireBufferSize - i) / 900);
      fireChan[i] = (rumble * 0.22 + crackle) * edgeFade;
    }

    const fireSource = ctx.createBufferSource();
    fireSource.buffer = fireBuffer;
    fireSource.loop = true;

    const fireFilter = ctx.createBiquadFilter();
    fireFilter.type = 'lowpass';
    fireFilter.frequency.setValueAtTime(620, ctx.currentTime);

    const fireGain = ctx.createGain();
    fireGain.gain.setValueAtTime(this.mix.fire, ctx.currentTime);
    fireSource.connect(fireFilter);
    fireFilter.connect(fireGain);
    fireGain.connect(masterGain);
    fireSource.start();

    // Reusable short noise buffer for snow footsteps, parchment rustle & firework sparkles
    const sfxBufferSize = Math.floor(ctx.sampleRate * 0.45);
    const sfxNoiseBuffer = ctx.createBuffer(1, sfxBufferSize, ctx.sampleRate);
    const sfxChan = sfxNoiseBuffer.getChannelData(0);
    for (let i = 0; i < sfxBufferSize; i++) {
      sfxChan[i] = Math.random() * 2 - 1;
    }

    this.ctx = ctx;
    this.masterGain = masterGain;
    this.windGain = windGain;
    this.fireGain = fireGain;
    this.noiseSource = windSource;
    this.fireSource = fireSource;
    this.sfxNoiseBuffer = sfxNoiseBuffer;
  }

  private applyChannelGains(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.windGain?.gain.setTargetAtTime(Math.max(0.0001, this.mix.wind), now, 0.15);
    this.fireGain?.gain.setTargetAtTime(Math.max(0.0001, this.mix.fire), now, 0.15);
  }

  private applyMasterTarget(target: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(Math.max(0.0001, target), now, 0.22);
  }

  private startChimes(): void {
    if (this.chimeTimer || !this.ctx || !this.masterGain) return;
    const notes = [523.25, 587.33, 659.25, 783.99, 1046.5];
    let step = 0;

    this.chimeTimer = setInterval(() => {
      if (!this.ctx || !this.masterGain || !this.enabled || this.hiddenMuted) return;
      if (this.mix.chimes < 0.02) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[step % notes.length] ?? 523.25, now);
      step += 1;

      const peak = Math.max(0.001, 0.075 * this.mix.chimes);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(peak, now + 0.08);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);

      osc.connect(env);
      env.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 2.5);
    }, 6200);
  }

  private stopChimes(): void {
    if (this.chimeTimer) {
      clearInterval(this.chimeTimer);
      this.chimeTimer = null;
    }
  }
}
