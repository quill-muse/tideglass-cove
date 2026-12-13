// Tideglass Cove — every sound synthesised with WebAudio. No assets.
// The context is created lazily on the first user gesture.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.ambientStarted = false;
    this.lastReelTick = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(this.ctx.destination);
    this.startAmbient();
    return true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.55, this.ctx.currentTime, 0.03);
    }
  }

  noiseBuffer(seconds = 1) {
    const rate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, Math.floor(rate * seconds), rate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 3.2;
    }
    return buffer;
  }

  startAmbient() {
    if (this.ambientStarted || !this.ctx) return;
    this.ambientStarted = true;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(3);
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.055;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.028;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start();
    lfo.start();
  }

  tone(freq, dur, { type = 'sine', vol = 0.2, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noiseHit(dur, { vol = 0.25, from = 900, to = 300, delay = 0, type = 'bandpass' } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(Math.max(0.2, dur));
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(from, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  ui() { this.tone(660, 0.07, { type: 'triangle', vol: 0.08 }); }
  error() { this.tone(170, 0.16, { type: 'square', vol: 0.07, slideTo: 120 }); }
  cast() { this.noiseHit(0.42, { vol: 0.16, from: 500, to: 2400 }); }
  splash(big = false) {
    this.noiseHit(big ? 0.5 : 0.3, { vol: big ? 0.34 : 0.2, from: 1600, to: 380 });
    this.tone(big ? 220 : 300, 0.18, { vol: 0.08, slideTo: 90 });
  }
  nibble() {
    this.tone(980, 0.06, { type: 'triangle', vol: 0.1 });
    this.noiseHit(0.08, { vol: 0.06, from: 2000, to: 900 });
  }
  bite() {
    this.tone(1240, 0.12, { type: 'triangle', vol: 0.18 });
    this.tone(1560, 0.16, { type: 'triangle', vol: 0.18, delay: 0.09 });
    this.splash(false);
  }
  hook() {
    this.noiseHit(0.2, { vol: 0.22, from: 700, to: 2600 });
    this.tone(520, 0.14, { type: 'triangle', vol: 0.14, slideTo: 880 });
  }
  reelTick() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastReelTick < 0.07) return;
    this.lastReelTick = now;
    this.tone(1900, 0.025, { type: 'square', vol: 0.028 });
  }
  surge() { this.noiseHit(0.4, { vol: 0.2, from: 500, to: 1500 }); }
  snap() {
    this.noiseHit(0.12, { vol: 0.3, from: 3200, to: 500, type: 'highpass' });
    this.tone(1400, 0.3, { vol: 0.12, slideTo: 180 });
  }
  escape() {
    this.splash(true);
    this.tone(440, 0.35, { type: 'triangle', vol: 0.1, slideTo: 220 });
  }
  coin() {
    this.tone(1320, 0.09, { type: 'triangle', vol: 0.13 });
    this.tone(1760, 0.16, { type: 'triangle', vol: 0.13, delay: 0.07 });
  }
  unlock() {
    [523, 659, 784, 1046].forEach((f, i) => {
      this.tone(f, 0.22, { type: 'triangle', vol: 0.14, delay: i * 0.1 });
    });
  }
  catchJingle(rare = false) {
    const notes = rare ? [659, 784, 988, 1318, 1568] : [523, 659, 784, 1046];
    notes.forEach((f, i) => {
      this.tone(f, 0.26, { type: 'triangle', vol: 0.16, delay: i * 0.11 });
    });
    this.splash(false);
  }
  dayEnd() {
    [392, 330, 262].forEach((f, i) => {
      this.tone(f, 0.4, { type: 'sine', vol: 0.14, delay: i * 0.22 });
    });
  }
}
