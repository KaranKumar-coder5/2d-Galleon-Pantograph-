export class AudioEngine {
  constructor({ muted = false } = {}) {
    this.ctx = null;
    this.master = null;
    this.sfx = null;
    this.ambientGain = null;
    this.ambientLevel = 0;
    this.muted = muted;
    this.noiseBuffer = null;
  }

  get ready() {
    return Boolean(this.ctx);
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    try {
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.75;
      this.master.connect(this.ctx.destination);
      this.sfx = this.ctx.createGain();
      this.sfx.gain.value = 0.7;
      this.sfx.connect(this.master);
      this.buildNoise();
      this.buildAmbient();
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    } catch {
      this.ctx = null;
      return false;
    }
  }

  buildNoise() {
    const length = this.ctx.sampleRate * 1.2;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.035 * white) / 1.035;
      data[i] = last * 3.2;
    }
    this.noiseBuffer = buffer;
  }

  buildAmbient() {
    const ctx = this.ctx;
    this.ambientGain = ctx.createGain();
    this.ambientGain.gain.value = 0;
    this.ambientGain.connect(this.master);

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.16;
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.ambientGain);
    noise.start();

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 90;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    const drone = ctx.createOscillator();
    drone.type = 'sine';
    drone.frequency.value = 49;
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.055;
    drone.connect(droneGain);
    droneGain.connect(this.ambientGain);
    drone.start();

    this.setAmbient(this.ambientLevel);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.setTargetAtTime(muted ? 0 : 0.75, this.ctx.currentTime, 0.05);
    }
  }

  toggleMuted() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setAmbient(level) {
    this.ambientLevel = level;
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(level * 0.5, this.ctx.currentTime, 0.4);
    }
  }

  tone(frequency, duration, { type = 'sine', gain = 0.12, slideTo = null, delay = 0, attack = 0.005 } = {}) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + duration);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(gain, t + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(amp);
    amp.connect(this.sfx);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  noise(duration, { gain = 0.2, frequency = 600, q = 0.8, delay = 0 } = {}) {
    if (!this.ctx || this.muted || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter);
    filter.connect(amp);
    amp.connect(this.sfx);
    src.start(t);
    src.stop(t + duration + 0.02);
  }

  switchClick() {
    this.tone(340, 0.07, { type: 'square', gain: 0.06 });
    this.tone(180, 0.1, { type: 'triangle', gain: 0.08, delay: 0.035 });
    this.noise(0.08, { gain: 0.09, frequency: 1900, q: 1.4 });
  }

  mirrorAlign() {
    this.tone(660, 0.22, { type: 'sine', gain: 0.07 });
    this.tone(990, 0.3, { type: 'sine', gain: 0.05, delay: 0.05 });
  }

  engage() {
    this.tone(880, 0.1, { type: 'sine', gain: 0.04 });
    this.tone(1320, 0.12, { type: 'sine', gain: 0.03, delay: 0.03 });
  }

  disengage() {
    this.tone(520, 0.09, { type: 'sine', gain: 0.03, slideTo: 380 });
  }

  warning() {
    this.tone(96, 0.4, { type: 'sawtooth', gain: 0.05 });
    this.tone(72, 0.36, { type: 'sine', gain: 0.09, delay: 0.06 });
  }

  cannon() {
    this.noise(0.55, { gain: 0.32, frequency: 180, q: 0.6 });
    this.tone(62, 0.5, { type: 'sine', gain: 0.22, slideTo: 34 });
  }

  hit() {
    this.noise(0.35, { gain: 0.36, frequency: 320, q: 0.7 });
    this.tone(110, 0.4, { type: 'square', gain: 0.08, slideTo: 52 });
  }

  targetComplete() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this.tone(f, 0.42, { type: 'sine', gain: 0.075, delay: i * 0.09 }));
    this.noise(0.4, { gain: 0.05, frequency: 2400, q: 2 });
  }

  success() {
    const notes = [392, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this.tone(f, 0.6, { type: 'triangle', gain: 0.07, delay: i * 0.12 }));
  }

  fail() {
    const notes = [233.08, 196, 155.56, 116.54];
    notes.forEach((f, i) => this.tone(f, 0.55, { type: 'sine', gain: 0.1, delay: i * 0.14 }));
    this.noise(0.8, { gain: 0.1, frequency: 120, q: 0.4 });
  }

  uiClick() {
    this.tone(620, 0.06, { type: 'triangle', gain: 0.045 });
  }
}
