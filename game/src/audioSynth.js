// Synthesized harbor soundscape: rain on awnings, distant gulls, a fog bell,
// and small honest feedback — footsteps in puddles, the copper key's clink, the
// beacon catching. Everything is WebAudio oscillators and filtered noise; the
// game ships no audio files and makes no network request.

export class AudioSynth {
  constructor() {
    this.ctx = null;
    this.rainGain = null;
  }

  ensureStarted() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.startRain();
    this.scheduleFogBell();
  }

  startRain() {
    const ctx = this.ctx;
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1400;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0.05;
    source.connect(filter).connect(this.rainGain).connect(ctx.destination);
    source.start();
  }

  scheduleFogBell() {
    const ring = () => {
      this.tone(196, 2.4, 'sine', 0.05);
      this.tone(294, 1.8, 'sine', 0.02);
      this.bellTimer = setTimeout(ring, 9000 + Math.random() * 7000);
    };
    this.bellTimer = setTimeout(ring, 3500);
  }

  tone(freq, seconds, type = 'sine', volume = 0.08, slideTo = null) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds + 0.05);
  }

  footstep(wading) {
    this.tone(wading ? 240 : 150, 0.09, 'triangle', 0.025, wading ? 120 : 90);
  }

  pickupKey() {
    this.tone(1320, 0.16, 'square', 0.03);
    setTimeout(() => this.tone(1760, 0.22, 'square', 0.03), 90);
  }

  pickupOil() {
    this.tone(660, 0.18, 'sine', 0.06, 990);
  }

  doorCreak() {
    this.tone(110, 0.7, 'sawtooth', 0.035, 70);
  }

  beaconLit() {
    [523, 659, 784, 1046].forEach((f, i) =>
      setTimeout(() => this.tone(f, 0.9, 'sine', 0.07), i * 140));
  }

  caught() {
    this.tone(880, 0.35, 'square', 0.05, 440);
    setTimeout(() => this.tone(880, 0.35, 'square', 0.05, 440), 380);
  }

  upgradeChosen() {
    this.tone(784, 0.4, 'triangle', 0.07);
    setTimeout(() => this.tone(1175, 0.6, 'triangle', 0.07), 160);
  }

  ferryHorn() {
    this.tone(147, 1.6, 'sawtooth', 0.06);
    this.tone(220, 1.6, 'sawtooth', 0.04);
  }
}
