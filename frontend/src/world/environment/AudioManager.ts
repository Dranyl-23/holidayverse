import type { CabinAudioMix } from '@/contracts';

/**
 * Strictly opt-in winter village & Cozy Cabin multi-channel ambience engine.
 * Never constructs or resumes an AudioContext until the visitor explicitly enables audio.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private fireGain: GainNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private fireSource: AudioBufferSourceNode | null = null;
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

    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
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

    this.ctx = ctx;
    this.masterGain = masterGain;
    this.windGain = windGain;
    this.fireGain = fireGain;
    this.noiseSource = windSource;
    this.fireSource = fireSource;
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
