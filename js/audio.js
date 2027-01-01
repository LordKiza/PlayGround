// Fully synthesized soundscape & effects — no audio assets required.
import { clamp } from './utils.js';

export class SoundEngine {
  constructor() {
    this.ctx = null; this.master = null; this.ready = false;
    this.muted = false; this.ambient = null; this.birdTimer = 2.5; this.ambientGain = 0.55;
  }

  init() {
    if (this.ready) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.75;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.22;
      this.master.connect(comp); comp.connect(this.ctx.destination);
      this.noise = this._makeNoise(2.2);
      this._startAmbient();
      this.ready = true;
    } catch (e) { console.warn('Audio unavailable', e); }
  }

  _makeNoise(seconds) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.035 * w) / 1.035;
      d[i] = last * 3.2 + w * 0.12;
    }
    return buf;
  }

  _startAmbient() {
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 480; lp.Q.value = 0.4;
    const g = ctx.createGain(); g.gain.value = 0.16;
    src.connect(lp); lp.connect(g); g.connect(this.master); src.start();
    // slow wind modulation
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.07;
    lfo.connect(lfoGain); lfoGain.connect(g.gain); lfo.start();
    // leaf/needle rustle
    const src2 = ctx.createBufferSource(); src2.buffer = this.noise; src2.loop = true; src2.playbackRate.value = 1.3;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2100; bp.Q.value = 0.5;
    const g2 = ctx.createGain(); g2.gain.value = 0.035;
    const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.17;
    const lg2 = ctx.createGain(); lg2.gain.value = 0.022; lfo2.connect(lg2); lg2.connect(g2.gain); lfo2.start();
    src2.connect(bp); bp.connect(g2); g2.connect(this.master); src2.start();
    this.ambient = { lp, g, leaf: g2 };
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.75, this.ctx.currentTime, 0.05);
  }

  _noiseBurst({ when = 0, dur = 0.2, gain = 0.4, type = 'lowpass', f0 = 1200, f1 = 300, q = 0.7, rate = 1 }) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const src = ctx.createBufferSource(); src.buffer = this.noise; src.playbackRate.value = rate;
    const flt = ctx.createBiquadFilter(); flt.type = type; flt.Q.value = q;
    flt.frequency.setValueAtTime(Math.max(30, f0), t); flt.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(this.master);
    src.start(t, Math.random() * 1.5, dur + 0.05); src.stop(t + dur + 0.06);
  }

  _tone({ when = 0, type = 'sine', f0 = 440, f1 = 440, dur = 0.2, gain = 0.25, attack = 0.005, vibrato = 0, vibratoRate = 6, curve = 'exp' }) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(Math.max(20, f0), t);
    if (curve === 'exp') o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    else o.frequency.linearRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + Math.min(attack, dur * 0.4));
    g.gain.setValueAtTime(Math.max(0.0002, gain), t + dur * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (vibrato > 0) {
      const lfo = ctx.createOscillator(); lfo.frequency.value = vibratoRate;
      const lg = ctx.createGain(); lg.gain.value = vibrato; lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + dur + 0.05);
    }
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }

  gunshot(id) {
    if (!this.ready) return;
    const heavy = id === 'bruin', shot = id === 'marshland';
    const base = heavy ? 1.2 : shot ? 0.82 : 1.0;
    this._noiseBurst({ dur: heavy ? 0.55 : 0.4, gain: 0.85 * base, type: 'lowpass', f0: heavy ? 2200 : 3200, f1: 180, q: 0.6 });
    this._noiseBurst({ dur: 0.07, gain: 0.55 * base, type: 'highpass', f0: 2200, f1: 900, q: 0.5 });
    this._tone({ type: 'sine', f0: heavy ? 95 : shot ? 130 : 150, f1: 38, dur: heavy ? 0.32 : 0.24, gain: 0.75 * base, attack: 0.002 });
    this._tone({ type: 'triangle', f0: 220, f1: 60, dur: 0.11, gain: 0.35 * base });
    // rolling valley echo
    this._noiseBurst({ when: 0.17, dur: 0.55, gain: 0.2 * base, type: 'lowpass', f0: 900, f1: 140, q: 0.4 });
    this._noiseBurst({ when: 0.39, dur: 0.7, gain: 0.09 * base, type: 'lowpass', f0: 550, f1: 100, q: 0.4 });
  }

  bowRelease() {
    this._tone({ type: 'triangle', f0: 190, f1: 82, dur: 0.22, gain: 0.32, attack: 0.002 });
    this._noiseBurst({ dur: 0.09, gain: 0.28, type: 'bandpass', f0: 1600, f1: 600, q: 1.5 });
    this._tone({ when: 0.03, type: 'sine', f0: 720, f1: 320, dur: 0.18, gain: 0.09 });
  }

  arrowHit() {
    this._noiseBurst({ dur: 0.11, gain: 0.4, type: 'bandpass', f0: 700, f1: 240, q: 1.2 });
    this._tone({ type: 'sine', f0: 170, f1: 60, dur: 0.14, gain: 0.3 });
  }

  fleshHit() {
    this._noiseBurst({ dur: 0.13, gain: 0.62, type: 'lowpass', f0: 1000, f1: 180, q: 1.2 });
    this._tone({ type: 'sine', f0: 125, f1: 52, dur: 0.16, gain: 0.42, attack: 0.002 });
  }

  groundHit() {
    this._noiseBurst({ dur: 0.14, gain: 0.25, type: 'bandpass', f0: 1400, f1: 420, q: 0.8 });
  }

  splash() {
    this._noiseBurst({ dur: 0.38, gain: 0.45, type: 'bandpass', f0: 1800, f1: 500, q: 0.6 });
    this._noiseBurst({ when: 0.06, dur: 0.3, gain: 0.25, type: 'highpass', f0: 1400, f1: 2800, q: 0.5 });
  }

  step(surface = 'grass', soft = false) {
    if (!this.ready) return;
    const g = soft ? 0.12 : 0.28;
    if (surface === 'water') {
      this._noiseBurst({ dur: 0.16, gain: g * 0.9, type: 'bandpass', f0: 1500, f1: 500, q: 0.7 });
    } else if (surface === 'dirt') {
      this._noiseBurst({ dur: 0.11, gain: g, type: 'lowpass', f0: 800, f1: 180, q: 0.6 });
      this._noiseBurst({ dur: 0.05, gain: g * 0.5, type: 'bandpass', f0: 1800, f1: 900, q: 1 });
    } else {
      this._noiseBurst({ dur: 0.13, gain: g, type: 'bandpass', f0: 950, f1: 320, q: 0.6 });
      this._noiseBurst({ dur: 0.07, gain: g * 0.35, type: 'highpass', f0: 2200, f1: 1500, q: 0.5 });
    }
  }

  click(kind = 'bolt') {
    if (!this.ready) return;
    if (kind === 'bolt') {
      this._noiseBurst({ dur: 0.05, gain: 0.3, type: 'bandpass', f0: 2600, f1: 1100, q: 2 });
      this._tone({ type: 'square', f0: 320, f1: 180, dur: 0.045, gain: 0.08 });
      this._noiseBurst({ when: 0.11, dur: 0.055, gain: 0.3, type: 'bandpass', f0: 1800, f1: 900, q: 2 });
    } else if (kind === 'pump') {
      this._noiseBurst({ dur: 0.09, gain: 0.32, type: 'bandpass', f0: 1400, f1: 480, q: 1.6 });
      this._noiseBurst({ when: 0.16, dur: 0.08, gain: 0.3, type: 'bandpass', f0: 1000, f1: 420, q: 1.6 });
    } else if (kind === 'shell') {
      this._noiseBurst({ dur: 0.05, gain: 0.22, type: 'bandpass', f0: 2000, f1: 900, q: 2 });
    } else if (kind === 'nock') {
      this._noiseBurst({ dur: 0.04, gain: 0.2, type: 'bandpass', f0: 2400, f1: 1200, q: 2 });
    } else if (kind === 'empty') {
      this._noiseBurst({ dur: 0.035, gain: 0.2, type: 'bandpass', f0: 3200, f1: 1600, q: 3 });
    } else if (kind === 'hit') {
      this._tone({ type: 'sine', f0: 900, f1: 500, dur: 0.07, gain: 0.13 });
      this._noiseBurst({ dur: 0.04, gain: 0.18, type: 'highpass', f0: 2500, f1: 1200, q: 1 });
    } else if (kind === 'harvest') {
      this._tone({ type: 'sine', f0: 520, f1: 780, dur: 0.14, gain: 0.14 });
      this._tone({ when: 0.1, type: 'sine', f0: 780, f1: 1040, dur: 0.22, gain: 0.12 });
    } else if (kind === 'levelup') {
      this._tone({ type: 'triangle', f0: 392, f1: 523, dur: 0.28, gain: 0.16 });
      this._tone({ when: 0.14, type: 'triangle', f0: 523, f1: 659, dur: 0.28, gain: 0.15 });
      this._tone({ when: 0.28, type: 'triangle', f0: 659, f1: 784, dur: 0.5, gain: 0.15 });
    }
  }

  call(species, kind) {
    if (!this.ready) return;
    const t = this._tone.bind(this), n = this._noiseBurst.bind(this);
    if (species === 'muleDeer' || species === 'elk' && kind === 'answer') {
      if (species === 'muleDeer') {
        if (kind === 'alert') { n({ dur: 0.18, gain: 0.42, type: 'bandpass', f0: 1100, f1: 520, q: 1.2 }); t({ type: 'sawtooth', f0: 170, f1: 110, dur: 0.14, gain: 0.12 }); }
        else if (kind === 'answer') { t({ type: 'sawtooth', f0: 96, f1: 72, dur: 0.3, gain: 0.16, attack: 0.03 }); n({ dur: 0.2, gain: 0.16, type: 'lowpass', f0: 500, f1: 250 }); }
        else if (kind === 'alarm') { n({ dur: 0.22, gain: 0.4, type: 'bandpass', f0: 900, f1: 380, q: 1.4 }); t({ type: 'sawtooth', f0: 150, f1: 85, dur: 0.32, gain: 0.14 }); }
      }
    }
    if (species === 'elk') {
      if (kind === 'answer' || kind === 'alert' && false) return;
      if (kind === 'threat' || kind === 'answer') {
        t({ type: 'sawtooth', f0: 320, f1: 680, dur: 0.7, gain: 0.16, vibrato: 16, vibratoRate: 7, curve: 'exp' });
        t({ when: 0.5, type: 'sawtooth', f0: 760, f1: 480, dur: 0.85, gain: 0.14, vibrato: 22, vibratoRate: 8 });
        n({ when: 0.1, dur: 1.2, gain: 0.12, type: 'bandpass', f0: 1200, f1: 700, q: 0.7 });
      } else {
        t({ type: 'sawtooth', f0: 200, f1: 160, dur: 0.18, gain: 0.12 });
      }
    } else if (species === 'moose') {
      t({ type: 'sawtooth', f0: 88, f1: 58, dur: 0.6, gain: 0.2, attack: 0.06, vibrato: 4, vibratoRate: 5 });
    } else if (species === 'bison') {
      t({ type: 'sawtooth', f0: 72, f1: 46, dur: 0.7, gain: 0.24, attack: 0.08 });
    } else if (species === 'bighorn') {
      t({ type: 'sawtooth', f0: 520, f1: 380, dur: 0.22, gain: 0.08, vibrato: 20, vibratoRate: 12, attack: 0.03 });
    } else if (species === 'pronghorn') {
      t({ type: 'square', f0: 520, f1: 300, dur: 0.12, gain: 0.08 });
      n({ dur: 0.1, gain: 0.18, type: 'bandpass', f0: 1800, f1: 900, q: 1.6 });
    } else if (species === 'wildBoar') {
      t({ type: 'sawtooth', f0: 150, f1: 78, dur: 0.22, gain: 0.18 });
      n({ dur: 0.16, gain: 0.26, type: 'lowpass', f0: 700, f1: 250, q: 1 });
    } else if (species === 'brownBear') {
      t({ type: 'sawtooth', f0: 95, f1: 48, dur: 0.9, gain: 0.3, attack: 0.08, vibrato: 6, vibratoRate: 17 });
      n({ dur: 0.8, gain: 0.32, type: 'lowpass', f0: 500, f1: 180, q: 1.2 });
    } else if (species === 'grayWolf') {
      t({ type: 'sine', f0: 300, f1: 470, dur: 0.9, gain: 0.16, attack: 0.12, curve: 'lin' });
      t({ when: 0.7, type: 'sine', f0: 470, f1: 340, dur: 1.0, gain: 0.14, vibrato: 8, vibratoRate: 5 });
      t({ when: 0.76, type: 'triangle', f0: 940, f1: 700, dur: 0.9, gain: 0.035 });
    } else if (species === 'cougar') {
      t({ type: 'sawtooth', f0: 900, f1: 480, dur: 0.55, gain: 0.11, vibrato: 45, vibratoRate: 14 });
      n({ dur: 0.4, gain: 0.16, type: 'bandpass', f0: 1600, f1: 700, q: 1.2 });
    } else if (species === 'redFox') {
      t({ type: 'triangle', f0: 520, f1: 280, dur: 0.13, gain: 0.16 });
      t({ when: 0.2, type: 'triangle', f0: 500, f1: 270, dur: 0.13, gain: 0.13 });
    } else if (species === 'snowshoeHare') {
      t({ type: 'sine', f0: 1250, f1: 780, dur: 0.12, gain: 0.12 });
    } else if (species === 'wildTurkey') {
      if (kind === 'answer') { t({ type: 'sawtooth', f0: 220, f1: 130, dur: 0.55, gain: 0.16, vibrato: 20, vibratoRate: 18, attack: 0.02 }); n({ dur: 0.5, gain: 0.15, type: 'bandpass', f0: 1100, f1: 700, q: 0.9 }); }
      else { n({ dur: 0.35, gain: 0.38, type: 'bandpass', f0: 900, f1: 350, q: 0.7 }); t({ type: 'sawtooth', f0: 300, f1: 180, dur: 0.25, gain: 0.14, vibrato: 30, vibratoRate: 22 }); }
    } else if (species === 'ringPheasant') {
      n({ dur: 0.28, gain: 0.36, type: 'bandpass', f0: 1400, f1: 700, q: 1.2 });
      t({ type: 'square', f0: 780, f1: 520, dur: 0.12, gain: 0.08 });
      n({ when: 0.42, dur: 0.4, gain: 0.26, type: 'bandpass', f0: 850, f1: 480, q: 0.8 });
    } else if (species === 'canadaGoose') {
      const base = kind === 'answer' ? 0.12 : 0.22;
      for (let i = 0; i < 3; i++) {
        t({ when: i * 0.23, type: 'sawtooth', f0: 250 - i * 12, f1: 175, dur: 0.2, gain: base, vibrato: 14, vibratoRate: 40, attack: 0.015 });
      }
      if (kind === 'flush') n({ dur: 0.7, gain: 0.3, type: 'bandpass', f0: 700, f1: 400, q: 0.6 });
    } else if (species === 'mallard') {
      const base = kind === 'answer' ? 0.1 : 0.18;
      for (let i = 0; i < 3; i++) {
        t({ when: i * 0.15, type: 'sawtooth', f0: 380 - i * 20, f1: 210, dur: 0.13, gain: base, vibrato: 18, vibratoRate: 45, attack: 0.01 });
      }
      if (kind === 'flush') n({ dur: 0.55, gain: 0.25, type: 'bandpass', f0: 900, f1: 500, q: 0.7 });
    }
    if (kind === 'flush' && (species === 'wildTurkey' || species === 'ringPheasant')) {
      for (let i = 0; i < 5; i++) n({ when: i * 0.075, dur: 0.07, gain: 0.28 - i * 0.03, type: 'bandpass', f0: 680, f1: 320, q: 0.8 });
    }
    if (kind === 'threat' && (species === 'brownBear' || species === 'grayWolf' || species === 'cougar' || species === 'wildBoar' || species === 'bison')) {
      if (species === 'grayWolf') { t({ type: 'sawtooth', f0: 380, f1: 140, dur: 0.4, gain: 0.2, vibrato: 20, vibratoRate: 18 }); n({ dur: 0.3, gain: 0.3, type: 'bandpass', f0: 1100, f1: 500, q: 1.2 }); }
      if (species === 'cougar') n({ dur: 0.7, gain: 0.36, type: 'bandpass', f0: 1200, f1: 450, q: 1.2 });
      if (species === 'wildBoar') { n({ dur: 0.4, gain: 0.36, type: 'bandpass', f0: 900, f1: 380, q: 1.3 }); t({ type: 'sawtooth', f0: 140, f1: 70, dur: 0.4, gain: 0.22, vibrato: 15, vibratoRate: 20 }); }
    }
  }

  chirp() {
    if (!this.ready) return;
    const base = 1800 + Math.random() * 1700;
    const notes = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < notes; i++) {
      const up = Math.random() > 0.5;
      this._tone({ when: i * (0.09 + Math.random() * 0.04), type: 'sine', f0: up ? base : base * 1.3, f1: up ? base * 1.35 : base, dur: 0.07 + Math.random() * 0.05, gain: 0.035 + Math.random() * 0.025, attack: 0.01 });
    }
  }

  update(dt, { night = 0, windSpeed = 3, active = true } = {}) {
    if (!this.ready) return;
    if (this.ambient) {
      const wind = 0.09 + clamp(windSpeed / 9) * 0.15;
      this.ambient.g.gain.value = wind * this.ambientGain;
      this.ambient.leaf.gain.value = (0.018 + clamp(windSpeed / 12) * 0.035) * (1 - night * 0.5);
    }
    if (!active) return;
    this.birdTimer -= dt;
    if (this.birdTimer <= 0) {
      this.birdTimer = (night > 0.5 ? 5 : 2.2) + Math.random() * 5;
      if (night < 0.7) this.chirp();
    }
  }
}
