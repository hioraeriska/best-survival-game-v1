// Emberfall Vale — sound. A tiny WebAudio synth: no audio files, no
// network, just oscillators. Silent until the first click or keypress.
export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    ensure() {
      if (!this.ctx) {
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          this.ctx = new AC();
        } catch (e) {
          this.ctx = null;
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },
    blip(freq, dur, type, vol, slideTo) {
      if (this.muted) return;
      const ctx = this.ensure();
      if (!ctx) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      gain.gain.setValueAtTime(vol || 0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    },
    chop() { this.blip(180, 0.09, 'square', 0.08, 90); },
    pickup() { this.blip(660, 0.12, 'sine', 0.1, 990); },
    swing() { this.blip(320, 0.1, 'sawtooth', 0.05, 140); },
    hit() { this.blip(140, 0.12, 'square', 0.12, 60); },
    hurt() { this.blip(220, 0.25, 'sawtooth', 0.12, 70); },
    eat() { this.blip(520, 0.1, 'sine', 0.1, 780); },
    build() {
      this.blip(240, 0.1, 'triangle', 0.1, 360);
      setTimeout(() => this.blip(360, 0.14, 'triangle', 0.1, 540), 90);
    },
    nightfall() {
      this.blip(196, 0.5, 'sine', 0.07, 98);
      setTimeout(() => this.blip(147, 0.6, 'sine', 0.06, 73), 200);
    },
    dawn() {
      this.blip(262, 0.3, 'sine', 0.07, 392);
      setTimeout(() => this.blip(392, 0.4, 'sine', 0.07, 523), 180);
    },
  };
  window.addEventListener('pointerdown', () => audio.ensure(), { once: true });
  window.addEventListener('keydown', () => audio.ensure(), { once: true });
  return audio;
}
