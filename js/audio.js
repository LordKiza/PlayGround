// Tiny synthesized sound engine — no audio files required.
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.noiseBuf = null;
    try { this.muted = localStorage.getItem('palhaven.muted') === '1'; } catch { /* ignore */ }
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 1.2;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(m) {
    this.muted = m;
    try { localStorage.setItem('palhaven.muted', m ? '1' : '0'); } catch { /* ignore */ }
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.02);
  }

  get ready() { return this.ctx && !this.muted; }

  tone(freq, dur = 0.12, { type = 'sine', vol = 0.2, slide = null, delay = 0, attack = 0.008 } = {}) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  noise(dur = 0.15, { vol = 0.18, freq = 1200, q = 0.8, delay = 0, type = 'lowpass', slide = null } = {}) {
    if (!this.ready || !this.noiseBuf) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (slide) f.frequency.exponentialRampToValueAtTime(Math.max(60, slide), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur + 0.03);
  }

  click() { this.tone(520, 0.06, { type: 'triangle', vol: 0.13, slide: 720 }); }
  open() { this.tone(430, 0.08, { type: 'sine', vol: 0.12, slide: 620 }); this.tone(620, 0.1, { type: 'sine', vol: 0.08, slide: 860, delay: 0.05 }); }
  close() { this.tone(560, 0.08, { type: 'sine', vol: 0.1, slide: 360 }); }
  error() { this.tone(190, 0.12, { type: 'square', vol: 0.07, slide: 140 }); }
  swing() { this.noise(0.13, { vol: 0.16, freq: 1800, type: 'bandpass', q: 1.2, slide: 500 }); }
  hit() {
    this.noise(0.09, { vol: 0.28, freq: 700, type: 'lowpass' });
    this.tone(150, 0.1, { type: 'triangle', vol: 0.18, slide: 70 });
  }
  nodeHit() {
    this.noise(0.07, { vol: 0.22, freq: 900, type: 'bandpass', q: 1.5 });
    this.tone(180, 0.07, { type: 'square', vol: 0.08, slide: 120 });
  }
  nodeBreak() {
    this.noise(0.22, { vol: 0.28, freq: 1500, type: 'lowpass', slide: 240 });
    this.tone(240, 0.16, { type: 'triangle', vol: 0.13, slide: 90 });
  }
  pickup() {
    this.tone(660, 0.07, { type: 'triangle', vol: 0.12 });
    this.tone(990, 0.1, { type: 'triangle', vol: 0.11, delay: 0.055 });
  }
  collect() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.12, { type: 'triangle', vol: 0.11, delay: i * 0.055 }));
  }
  throw() { this.noise(0.18, { vol: 0.14, freq: 900, type: 'bandpass', q: 1, slide: 2200 }); }
  bounce() { this.tone(320, 0.09, { type: 'sine', vol: 0.15, slide: 180 }); }
  wiggle() { this.tone(430, 0.08, { type: 'sine', vol: 0.17, slide: 560 }); this.noise(0.05, { vol: 0.08, freq: 2000 }); }
  capture() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.18, { type: 'triangle', vol: 0.14, delay: i * 0.075 }));
    this.tone(1568, 0.4, { type: 'sine', vol: 0.1, delay: 0.36 });
  }
  fail() {
    this.noise(0.2, { vol: 0.18, freq: 1200, slide: 300 });
    this.tone(320, 0.2, { type: 'sawtooth', vol: 0.07, slide: 110 });
  }
  hurt() {
    this.noise(0.14, { vol: 0.22, freq: 500, slide: 180 });
    this.tone(220, 0.15, { type: 'sawtooth', vol: 0.1, slide: 90 });
  }
  eat() { this.tone(420, 0.07, { type: 'triangle', vol: 0.13 }); this.tone(520, 0.08, { type: 'triangle', vol: 0.11, delay: 0.08 }); this.tone(640, 0.1, { type: 'triangle', vol: 0.1, delay: 0.16 }); }
  craft() {
    this.noise(0.08, { vol: 0.12, freq: 1600, q: 2 });
    this.tone(500, 0.09, { type: 'triangle', vol: 0.14, delay: 0.05 });
    this.tone(750, 0.14, { type: 'triangle', vol: 0.14, delay: 0.12 });
  }
  build() {
    this.tone(130, 0.16, { type: 'triangle', vol: 0.22, slide: 70 });
    this.noise(0.12, { vol: 0.2, freq: 600 });
    this.tone(660, 0.12, { type: 'sine', vol: 0.1, delay: 0.12, slide: 880 });
  }
  placeFail() { this.tone(180, 0.12, { type: 'square', vol: 0.07 }); this.tone(140, 0.14, { type: 'square', vol: 0.07, delay: 0.08 }); }
  quest() {
    [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.24, { type: 'triangle', vol: 0.13, delay: i * 0.09 }));
  }
  levelUp() {
    [440, 554, 659, 880].forEach((f, i) => this.tone(f, 0.24, { type: 'sine', vol: 0.15, delay: i * 0.09 }));
    this.tone(1319, 0.5, { type: 'triangle', vol: 0.1, delay: 0.36 });
  }
  ability(kind = 'flame') {
    if (kind === 'flame') { this.noise(0.3, { vol: 0.22, freq: 700, type: 'bandpass', slide: 1800 }); this.tone(180, 0.25, { type: 'sawtooth', vol: 0.1, slide: 380 }); }
    else if (kind === 'drop') { this.noise(0.35, { vol: 0.2, freq: 500, type: 'bandpass', slide: 1300 }); this.tone(300, 0.3, { type: 'sine', vol: 0.12, slide: 600 }); }
    else if (kind === 'leaf') { [523, 659, 784].forEach((f, i) => this.tone(f, 0.3, { type: 'sine', vol: 0.12, delay: i * 0.07 })); }
    else if (kind === 'rock') { this.tone(90, 0.35, { type: 'triangle', vol: 0.3, slide: 45 }); this.noise(0.35, { vol: 0.3, freq: 500, slide: 160 }); }
    else if (kind === 'vine') { this.noise(0.22, { vol: 0.2, freq: 1300, type: 'bandpass', slide: 300 }); this.tone(260, 0.2, { type: 'sawtooth', vol: 0.1, slide: 140 }); }
    else if (kind === 'bolt') { this.noise(0.18, { vol: 0.2, freq: 3500, type: 'highpass' }); this.tone(900, 0.1, { type: 'square', vol: 0.08, slide: 200 }); this.tone(1400, 0.15, { type: 'sawtooth', vol: 0.08, slide: 300, delay: 0.05 }); }
    else if (kind === 'snow') { [1319, 1047, 784, 988].forEach((f, i) => this.tone(f, 0.28, { type: 'sine', vol: 0.09, delay: i * 0.05 })); this.noise(0.35, { vol: 0.14, freq: 4200, type: 'highpass' }); }
    else if (kind === 'flower') { [659, 784, 988, 1319].forEach((f, i) => this.tone(f, 0.3, { type: 'sine', vol: 0.11, delay: i * 0.08 })); }
    else if (kind === 'prism') { this.tone(1568, 0.25, { type: 'sine', vol: 0.13, slide: 2200 }); this.tone(1047, 0.25, { type: 'triangle', vol: 0.1, slide: 1568 }); this.noise(0.22, { vol: 0.14, freq: 3800, type: 'highpass' }); }
    else if (kind === 'wind') { this.noise(0.28, { vol: 0.22, freq: 900, type: 'bandpass', q: 1.4, slide: 2600 }); this.tone(440, 0.2, { type: 'sine', vol: 0.08, slide: 880 }); }
    else if (kind === 'sprout') { this.tone(110, 0.3, { type: 'triangle', vol: 0.26, slide: 55 }); [392, 523, 659].forEach((f, i) => this.tone(f, 0.2, { type: 'triangle', vol: 0.1, delay: 0.1 + i * 0.07 })); }
    else { this.tone(520, 0.2, { type: 'triangle', vol: 0.14, slide: 880 }); }
  }
  roar() { this.tone(120, 0.6, { type: 'sawtooth', vol: 0.16, slide: 60 }); this.noise(0.5, { vol: 0.2, freq: 380, slide: 120 }); }
  spire() {
    [262, 330, 392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.6, { type: 'triangle', vol: 0.12, delay: i * 0.11 }));
    this.noise(0.8, { vol: 0.12, freq: 500, type: 'bandpass', slide: 2800, delay: 0.2 });
  }
  victory() {
    [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.4, { type: 'triangle', vol: 0.13, delay: i * 0.13 }));
  }
  splash() { this.noise(0.2, { vol: 0.18, freq: 900, type: 'bandpass', slide: 500 }); }
}
