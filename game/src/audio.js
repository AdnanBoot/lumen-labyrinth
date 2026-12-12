// Tiny WebAudio synth: no audio files, everything is generated. Silent in headless runs.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.enabled = typeof window !== 'undefined' && 'AudioContext' in window;
  }

  ensure() {
    if (!this.enabled || this.muted) return null;
    try {
      if (!this.ctx) this.ctx = new AudioContext();
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    } catch {
      return null;
    }
  }

  tone(freq, duration, type = 'sine', volume = 0.08, when = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration);
  }

  step() { this.tone(220, 0.06, 'triangle', 0.04); }
  coin() { this.tone(880, 0.09, 'sine', 0.07); this.tone(1320, 0.12, 'sine', 0.06, 0.07); }
  key() { this.tone(523, 0.1, 'square', 0.05); this.tone(784, 0.14, 'square', 0.05, 0.09); }
  door() { this.tone(160, 0.25, 'sawtooth', 0.05); this.tone(320, 0.2, 'sawtooth', 0.04, 0.12); }
  locked() { this.tone(110, 0.12, 'square', 0.06); }
  win() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, 'sine', 0.07, i * 0.11));
  }
  lose() { this.tone(330, 0.3, 'sawtooth', 0.05); this.tone(220, 0.4, 'sawtooth', 0.05, 0.2); }
}
