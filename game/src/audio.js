// All sound is synthesised with WebAudio: engine hum, item jingles, boost
// whoosh, spin whistle and a little gamelan-flavoured pentatonic loop.
// Nothing loads from the network; the context starts on the first user gesture.

export class SoundBox {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.musicTimer = 0;
    this.step = 0;
    this.muted = false;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // Engine: two detuned saws through a low-pass, pitch follows speed.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    const sub = this.ctx.createOscillator();
    sub.type = 'square';
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter);
    sub.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    sub.start();
    this.engineSub = sub;
  }

  setEngine(speedRatio, running) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const freq = 55 + speedRatio * 190;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
    this.engineSub.frequency.setTargetAtTime(freq * 0.5 + 2, t, 0.05);
    this.engineGain.gain.setTargetAtTime(running && !this.muted ? 0.05 + speedRatio * 0.05 : 0, t, 0.08);
  }

  tone(freq, dur, type = 'sine', vol = 0.18, when = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol = 0.2, freq = 1200, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  beep(final) {
    this.tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.16);
  }

  pickup() {
    this.tone(660, 0.1, 'triangle', 0.2);
    this.tone(880, 0.1, 'triangle', 0.2, 0.07);
    this.tone(1320, 0.16, 'triangle', 0.2, 0.14);
  }

  useItem() {
    this.noise(0.18, 0.14, 1800);
    this.tone(520, 0.14, 'triangle', 0.16, 0, 780);
  }

  boost() {
    this.noise(0.55, 0.24, 700);
    this.tone(220, 0.5, 'sawtooth', 0.08, 0, 660);
  }

  spin() {
    this.tone(900, 0.55, 'sine', 0.2, 0, 180);
    this.noise(0.3, 0.12, 500, 0.05);
  }

  bump() {
    this.noise(0.12, 0.22, 300);
    this.tone(120, 0.14, 'sine', 0.22, 0, 70);
  }

  shieldBreak() {
    this.tone(1560, 0.25, 'triangle', 0.2, 0, 620);
    this.noise(0.2, 0.1, 3200);
  }

  lap(final) {
    const notes = final ? [784, 988, 1175, 1568] : [784, 988, 1175];
    notes.forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.2, i * 0.11));
  }

  fanfare() {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => {
      this.tone(f, 0.32, 'triangle', 0.22, i * 0.16);
      this.tone(f / 2, 0.32, 'sine', 0.14, i * 0.16);
    });
  }

  // A cheerful pentatonic loop, scheduled a step at a time from update().
  updateMusic(dt, playing) {
    if (!this.ctx || this.muted || !playing) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 0.21;
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const melody = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 4, 3, 2, 1, 2];
    const idx = melody[this.step % melody.length];
    this.tone(scale[idx], 0.2, 'triangle', 0.055);
    if (this.step % 4 === 0) this.tone(scale[idx] / 4, 0.42, 'sine', 0.11);
    if (this.step % 2 === 0) this.noise(0.03, 0.02, 6000);
    this.step++;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
