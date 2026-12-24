/**
 * Strictly opt-in winter village ambience engine.
 * Never constructs or resumes an AudioContext until the visitor explicitly enables audio.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private chimeTimer: ReturnType<typeof setInterval> | null = null;

  private enabled = false;
  private hiddenMuted = false;
  private volume = 0.28;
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

  async setEnabled(nextEnabled: boolean): Promise<void> {
    if (this.disposed) return;
    this.enabled = nextEnabled;

    if (!nextEnabled) {
      this.applyGainTarget(0);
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
      this.applyGainTarget(this.volume);
      this.startChimes();
    }
  }

  setVolume(nextVolume: number): void {
    this.volume = Math.max(0, Math.min(1, nextVolume));
    if (this.enabled && !this.hiddenMuted) {
      this.applyGainTarget(this.volume);
    }
  }

  setDocumentHidden(hidden: boolean): void {
    this.hiddenMuted = hidden;
    if (!this.ctx) return;

    if (hidden) {
      this.applyGainTarget(0);
      this.stopChimes();
      void this.ctx.suspend().catch(() => undefined);
    } else if (this.enabled && !this.disposed) {
      void this.ctx.resume().catch(() => undefined);
      this.applyGainTarget(this.volume);
      this.startChimes();
    }
  }

  dispose(): void {
    this.disposed = true;
    this.enabled = false;
    this.stopChimes();

    if (this.noiseSource) {
      try {
        this.noiseSource.stop();
        this.noiseSource.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      this.noiseSource = null;
    }

    if (this.masterGain) {
      this.masterGain.disconnect();
      this.masterGain = null;
    }

    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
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

    // Gentle filtered pink-ish winter breeze bed (4 seconds seamless loop)
    const bufferSize = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const channel = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      // Smooth edge crossfade to prevent clicks at loop boundary
      const edgeFade = Math.min(1, i / 1200, (bufferSize - i) / 1200);
      channel[i] = (b0 + b1 + b2) * 0.16 * edgeFade;
    }

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = buffer;
    noiseSource.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, ctx.currentTime);
    filter.Q.setValueAtTime(0.7, ctx.currentTime);

    noiseSource.connect(filter);
    filter.connect(masterGain);
    noiseSource.start();

    this.ctx = ctx;
    this.masterGain = masterGain;
    this.noiseSource = noiseSource;
  }

  private applyGainTarget(target: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(Math.max(0.0001, target), now, 0.25);
  }

  private startChimes(): void {
    if (this.chimeTimer || !this.ctx || !this.masterGain) return;
    // Soft winter pentatonic chime accent every 6.5s
    const notes = [523.25, 587.33, 659.25, 783.99, 1046.5];
    let step = 0;

    this.chimeTimer = setInterval(() => {
      if (!this.ctx || !this.masterGain || !this.enabled || this.hiddenMuted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      const freq = notes[step % notes.length] ?? 523.25;
      step += 1;
      osc.frequency.setValueAtTime(freq, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.06, now + 0.08);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);

      osc.connect(env);
      env.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 2.5);
    }, 6500);
  }

  private stopChimes(): void {
    if (this.chimeTimer) {
      clearInterval(this.chimeTimer);
      this.chimeTimer = null;
    }
  }
}
