// Procedural Web Audio API sound synthesizer (zero external audio files)

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private rainNode: AudioNode | null = null;
  private rainGain: GainNode | null = null;

  public unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.setupRainLoop();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(m ? 0 : 0, this.ctx.currentTime, 0.08);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private setupRainLoop() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    filter.Q.value = 0.6;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();

    this.rainNode = src;
    this.rainGain = gain;
  }

  public setRainVolume(vol: number) {
    if (!this.ctx || !this.rainGain) return;
    const target = this.muted ? 0 : Math.min(0.14, Math.max(0, vol));
    this.rainGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.35);
  }

  private noiseBurst(dur: number, freq: number, gainVal: number, type: BiquadFilterType = 'lowpass') {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filt = this.ctx.createBiquadFilter();
    filt.type = type;
    filt.frequency.value = freq;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filt);
    filt.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
  }

  private tone(freq0: number, freq1: number, dur: number, vol: number, type: OscillatorType = 'triangle') {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq0, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq1), now + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  public playBreak(kind: 'stone' | 'wood' | 'dirt' | 'glass' = 'dirt') {
    if (kind === 'stone') {
      this.noiseBurst(0.11, 1400, 0.2, 'bandpass');
      this.tone(180, 75, 0.09, 0.14, 'square');
    } else if (kind === 'wood') {
      this.noiseBurst(0.09, 750, 0.16, 'bandpass');
      this.tone(240, 95, 0.08, 0.14, 'triangle');
    } else if (kind === 'glass') {
      this.tone(1600, 900, 0.12, 0.1, 'sine');
      this.noiseBurst(0.09, 3200, 0.14, 'highpass');
    } else {
      this.noiseBurst(0.1, 480, 0.18, 'lowpass');
      this.tone(130, 55, 0.08, 0.12, 'triangle');
    }
  }

  public playPlace() {
    this.tone(190, 290, 0.065, 0.12, 'triangle');
    this.noiseBurst(0.045, 900, 0.07, 'bandpass');
  }

  public playHit(heavy = false) {
    this.noiseBurst(heavy ? 0.15 : 0.09, heavy ? 600 : 1100, heavy ? 0.26 : 0.18, 'lowpass');
    this.tone(heavy ? 150 : 260, 55, heavy ? 0.14 : 0.09, heavy ? 0.22 : 0.16, 'sawtooth');
  }

  public playSwing() {
    this.noiseBurst(0.09, 1600, 0.08, 'bandpass');
  }

  public playBow() {
    this.tone(360, 140, 0.14, 0.13, 'sawtooth');
    this.noiseBurst(0.08, 2200, 0.08, 'highpass');
  }

  public playHurt() {
    this.tone(180, 72, 0.18, 0.2, 'sawtooth');
    this.noiseBurst(0.12, 500, 0.15, 'lowpass');
  }

  public playZombieGroan() {
    this.tone(110 + Math.random() * 25, 62, 0.36, 0.11, 'sawtooth');
  }

  public playCoin() {
    this.tone(880, 1320, 0.09, 0.1, 'sine');
    setTimeout(() => this.tone(1320, 1760, 0.12, 0.09, 'sine'), 55);
  }

  public playCraft() {
    this.tone(420, 620, 0.08, 0.11, 'triangle');
    setTimeout(() => this.tone(540, 820, 0.11, 0.1, 'triangle'), 70);
  }

  public playEat() {
    this.noiseBurst(0.07, 1200, 0.1, 'bandpass');
    setTimeout(() => this.noiseBurst(0.07, 900, 0.09, 'bandpass'), 85);
  }

  public playHeal() {
    this.tone(523, 784, 0.15, 0.11, 'sine');
    setTimeout(() => this.tone(659, 1046, 0.2, 0.11, 'sine'), 90);
  }

  public playSplash() {
    this.noiseBurst(0.28, 1250, 0.14, 'bandpass');
    this.tone(320, 150, 0.14, 0.07, 'sine');
  }

  public playHoof() {
    this.noiseBurst(0.04, 340, 0.07, 'bandpass');
    this.tone(120, 70, 0.04, 0.06, 'triangle');
  }

  public playThunder() {
    this.noiseBurst(1.15, 190, 0.28, 'lowpass');
    this.tone(68, 30, 0.85, 0.2, 'sawtooth');
  }

  public playJump() {
    this.tone(160, 290, 0.08, 0.07, 'triangle');
  }

  public playDawn() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => setTimeout(() => this.tone(n, n * 1.02, 0.22, 0.09, 'triangle'), i * 110));
  }

  public dispose() {
    try {
      if (this.rainNode) (this.rainNode as AudioBufferSourceNode).stop();
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
  }
}

export const sound = new SoundEngine();
