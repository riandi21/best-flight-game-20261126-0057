// Sound for Storm Run: everything is synthesised with WebAudio, no audio
// files and no network. The engine hums with throttle, the wind whistles
// with speed, and rings, pickups, crashes and landings each get a sound.
export class SoundBoard {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.windGain = null;
    this.muted = false;
    this.unlocked = false;
  }

  // Browsers only let audio start after a gesture; call this from one.
  unlock() {
    if (this.unlocked) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 52;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();
      // Wind: looped noise through a bandpass, quiet until the plane is fast.
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const band = this.ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 800;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      noise.connect(band);
      band.connect(this.windGain);
      this.windGain.connect(this.ctx.destination);
      noise.start();
      this.unlocked = true;
    } catch {
      this.ctx = null;
    }
  }

  // Continuous engine + wind levels, called every frame while flying.
  setFlight(throttle, speedNorm, windNorm) {
    if (!this.ctx || this.muted) {
      if (this.engineGain) this.engineGain.gain.value = 0;
      if (this.windGain) this.windGain.gain.value = 0;
      return;
    }
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(48 + throttle * 70 + speedNorm * 30, t, 0.08);
    this.engineGain.gain.setTargetAtTime(this.unlocked ? 0.02 + throttle * 0.05 : 0, t, 0.1);
    this.windGain.gain.setTargetAtTime(speedNorm * 0.05 + windNorm * 0.02, t, 0.15);
  }

  setEngine(throttle, speedNorm) {
    this.setFlight(throttle, speedNorm, 0);
  }

  tone(freq, dur, type, vol, when) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime + (when || 0);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(vol || 0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // A sound that cannot play must never break the game.
    }
  }

  click() {
    this.tone(660, 0.07, 'square', 0.05);
  }

  ring() {
    this.tone(880, 0.16, 'sine', 0.14);
    this.tone(1318, 0.22, 'sine', 0.1, 0.07);
  }

  pickup() {
    this.tone(523, 0.1, 'sine', 0.12);
    this.tone(784, 0.14, 'sine', 0.1, 0.06);
  }

  crash() {
    this.tone(90, 0.5, 'sawtooth', 0.2);
    this.tone(55, 0.7, 'sine', 0.18, 0.05);
  }

  landed() {
    this.tone(523, 0.14, 'sine', 0.12);
    this.tone(659, 0.14, 'sine', 0.12, 0.12);
    this.tone(784, 0.24, 'sine', 0.12, 0.24);
  }
}
