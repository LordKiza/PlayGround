import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => clamp((v - a) / (b - a));
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const damp = (current, target, lambda, dt) => lerp(current, target, 1 - Math.exp(-lambda * dt));
export const randRange = (rng, a, b) => a + (b - a) * rng();
export const pick = (rng, arr) => arr[Math.floor(rng() * arr.length) % arr.length];

export function angleDelta(from, to) {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth value noise + fBm (deterministic, seedable bias)
function hash2(ix, iy) {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
export function noise2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy), b = hash2(ix + 1, iy), c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
}
export function fbm(x, y, oct = 4) {
  let v = 0, amp = 0.5, freq = 1, norm = 0;
  for (let i = 0; i < oct; i++) {
    v += amp * noise2(x * freq, y * freq);
    norm += amp; amp *= 0.5; freq *= 2.03;
  }
  return v / norm;
}

export function canvasTexture(w, h, draw, { repeat = true, srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; }
  tex.anisotropy = 4;
  return tex;
}

let _furTex, _woodTex, _grassTex, _smokeTex, _clothTex;
export function furTexture() {
  if (_furTex) return _furTex;
  _furTex = canvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#d8d2c8'; ctx.fillRect(0, 0, w, h);
    const rng = mulberry32(77);
    for (let i = 0; i < 2400; i++) {
      const x = rng() * w, y = rng() * h, len = 3 + rng() * 8;
      const sh = 150 + Math.floor(rng() * 95);
      ctx.strokeStyle = `rgba(${sh},${sh - 6},${sh - 14},${0.16 + rng() * 0.25})`;
      ctx.lineWidth = 0.6 + rng() * 0.8;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rng() - 0.5) * 2, y + len); ctx.stroke();
    }
    for (let i = 0; i < 140; i++) {
      const x = rng() * w, y = rng() * h;
      ctx.fillStyle = `rgba(70,55,40,${0.05 + rng() * 0.08})`;
      ctx.beginPath(); ctx.ellipse(x, y, 2 + rng() * 7, 2 + rng() * 4, rng() * 3, 0, TAU); ctx.fill();
    }
  });
  _furTex.repeat.set(3, 2);
  return _furTex;
}

export function woodTexture() {
  if (_woodTex) return _woodTex;
  _woodTex = canvasTexture(128, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#6e4424'); g.addColorStop(0.5, '#8a5a31'); g.addColorStop(1, '#5c361c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const rng = mulberry32(19);
    for (let i = 0; i < 70; i++) {
      const x = rng() * w;
      ctx.strokeStyle = `rgba(${rng() > 0.5 ? '40,22,10' : '190,130,75'},${0.06 + rng() * 0.16})`;
      ctx.lineWidth = 0.5 + rng() * 1.8;
      ctx.beginPath();
      for (let y = 0; y <= h; y += 12) {
        const xx = x + Math.sin(y * 0.04 + i) * (3 + rng() * 5);
        y === 0 ? ctx.moveTo(xx, y) : ctx.lineTo(xx, y);
      }
      ctx.stroke();
    }
  });
  _woodTex.repeat.set(1, 1);
  return _woodTex;
}

export function grassTexture() {
  if (_grassTex) return _grassTex;
  _grassTex = canvasTexture(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const rng = mulberry32(123);
    for (let i = 0; i < 26; i++) {
      const bx = 8 + rng() * (w - 16);
      const bh = 45 + rng() * 75;
      const bend = (rng() - 0.5) * 54;
      const wid = 2.2 + rng() * 3.5;
      const lum = 150 + Math.floor(rng() * 105);
      const grad = ctx.createLinearGradient(0, h, 0, h - bh);
      grad.addColorStop(0, `rgba(${Math.floor(lum * 0.55)},${Math.floor(lum * 0.62)},${Math.floor(lum * 0.36)},1)`);
      grad.addColorStop(0.65, `rgba(${Math.floor(lum * 0.78)},${Math.floor(lum * 0.82)},${Math.floor(lum * 0.45)},1)`);
      grad.addColorStop(1, `rgba(${Math.min(255, Math.floor(lum * 1.03))},${Math.floor(lum * 0.95)},${Math.floor(lum * 0.58)},1)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(bx - wid, h);
      ctx.quadraticCurveTo(bx - wid * 0.5 + bend * 0.4, h - bh * 0.55, bx + bend, h - bh);
      ctx.quadraticCurveTo(bx + wid * 0.6 + bend * 0.4, h - bh * 0.5, bx + wid, h);
      ctx.closePath(); ctx.fill();
    }
  }, { repeat: false });
  return _grassTex;
}

export function smokeTexture() {
  if (_smokeTex) return _smokeTex;
  _smokeTex = canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.42)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }, { repeat: false });
  return _smokeTex;
}

export function clothTexture() {
  if (_clothTex) return _clothTex;
  _clothTex = canvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#8c7a5b'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(60,45,25,0.18)'; ctx.lineWidth = 1;
    for (let i = 0; i < w; i += 4) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke(); }
    for (let i = 0; i < h; i += 4) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke(); }
    ctx.fillStyle = 'rgba(40,30,15,0.06)';
    for (let i = 0; i < 30; i++) ctx.fillRect(Math.random() * w, Math.random() * h, 18, 8);
  });
  return _clothTex;
}

export function formatTime(hours) {
  const h = Math.floor(((hours % 24) + 24) % 24);
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function disposeObject(obj) {
  obj.traverse(o => {
    if (o.geometry) o.geometry.dispose();
  });
}
