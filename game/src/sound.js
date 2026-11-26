// Tiny synthesised sound for Sky Courier: an engine hum tied to throttle,
// a chime when a ring is flown through, a thud on a crash.
// Everything is generated with WebAudio, no audio files. Audio starts only
// after the player's first gesture; if the browser has no audio, it stays
// silent instead of throwing.
export class Sound {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.muted = false;
  }

  unlock() {
    if (this.ctx || typeof window === 'undefined') return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 52;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();
    } catch {
      this.ctx = null;
    }
  }

  setEngine(throttle, speedNorm) {
    if (!this.ctx || !this.engineOsc || !this.engineGain || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      this.engineOsc.frequency.setTargetAtTime(46 + throttle * 44 + speedNorm * 18, t, 0.08);
      this.engineGain.gain.setTargetAtTime(this.muted ? 0 : 0.018 + throttle * 0.02, t, 0.1);
    } catch {
      // Audio is decoration; never let it break the game.
    }
  }

  beep(freq, dur, type, vol) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(vol || 0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // Ignore.
    }
  }

  ring() {
    this.beep(880, 0.16, 'sine', 0.09);
    setTimeout(() => this.beep(1318, 0.22, 'sine', 0.07), 90);
  }

  crash() {
    this.beep(70, 0.4, 'triangle', 0.16);
  }

  click() {
    this.beep(520, 0.07, 'square', 0.04);
  }
}
