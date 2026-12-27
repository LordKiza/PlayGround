// Shared drawing helpers + the player character.
export function hexToRgb(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function shade(hex, amt) {
  const [r, g, b] = hexToRgb(hex);
  const f = v => Math.max(0, Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
export function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
export function rr(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
export function ell(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}
export function circ(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }
export function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}
export function line(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }

export const OUT = 'rgba(26,34,30,0.42)';

export function shadow(ctx, x, y, rx, ry, a = 0.24) {
  ctx.save();
  ctx.fillStyle = `rgba(8,22,18,${a})`;
  ell(ctx, x, y, rx, ry); ctx.fill();
  ctx.restore();
}

export function eye(ctx, x, y, r = 2.4, color = '#1b2523') {
  ctx.fillStyle = color;
  ell(ctx, x, y, r * 0.86, r * 1.08); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  circ(ctx, x - r * 0.28, y - r * 0.36, r * 0.34); ctx.fill();
}

// A flickering flame shape pointing upward
export function flame(ctx, x, y, w, h, color, inner, time = 0, seed = 0) {
  const wob = Math.sin(time * 9 + seed) * w * 0.16;
  const lean = Math.sin(time * 6.3 + seed * 2.1) * w * 0.22;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(x - w * 0.9, y - h * 0.12, x - w * 0.7 + wob * 0.4, y - h * 0.55, x + lean, y - h);
  ctx.bezierCurveTo(x + w * 0.2 + wob, y - h * 0.62, x + w * 0.95, y - h * 0.48, x + w * 0.72, y - h * 0.2);
  ctx.bezierCurveTo(x + w * 0.8, y - h * 0.06, x + w * 0.3, y + h * 0.05, x, y);
  ctx.fill();
  if (inner) {
    ctx.fillStyle = inner;
    ctx.beginPath();
    ctx.moveTo(x, y - h * 0.04);
    ctx.bezierCurveTo(x - w * 0.45, y - h * 0.12, x - w * 0.28 + wob * 0.4, y - h * 0.4, x + lean * 0.7, y - h * 0.66);
    ctx.bezierCurveTo(x + w * 0.25 + wob * 0.6, y - h * 0.42, x + w * 0.5, y - h * 0.3, x + w * 0.38, y - h * 0.14);
    ctx.bezierCurveTo(x + w * 0.3, y - h * 0.05, x + w * 0.15, y - h * 0.02, x, y - h * 0.04);
    ctx.fill();
  }
}

export function sparkle(ctx, x, y, r, color = '#fff2b0', alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const rad = i % 2 === 0 ? r : r * 0.3;
    ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function leafShape(ctx, x, y, len, wid, rot, color) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.45, -wid, len, 0);
  ctx.quadraticCurveTo(len * 0.45, wid, 0, 0);
  ctx.fill();
  ctx.restore();
}

// ===========================================================================
// Player — a chibi pal tamer with a teal cloak, amber scarf and a tool
// ===========================================================================
export function drawPlayer(ctx, x, y, o = {}) {
  const time = o.time || 0;
  const moving = !!o.moving;
  const dir = o.dir || 1;
  const aim = o.aim || 0;
  const tier = o.weaponTier || 0;
  const swing = o.swing || 0, swingDur = o.swingDur || 0.3;
  const invuln = !!o.invuln;

  shadow(ctx, x, y + 1, 18, 8, 0.28);

  ctx.save();
  ctx.translate(x, y);
  if (invuln) ctx.globalAlpha = 0.55 + Math.sin(time * 40) * 0.25;

  const stride = moving ? Math.sin(time * 12) * 5.5 : 0;
  const bob = moving ? Math.abs(Math.sin(time * 12)) * 2.2 : Math.sin(time * 2.2) * 0.7;

  // legs / boots
  ctx.strokeStyle = OUT; ctx.lineWidth = 1.3;
  ctx.fillStyle = '#3b2c2a';
  rr(ctx, -10, -12 + stride * 0.4, 9, 13, 4); ctx.fill(); ctx.stroke();
  rr(ctx, 2, -12 - stride * 0.4, 9, 13, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7a5334';
  ell(ctx, -5.5, -1 + stride * 0.3, 6.2, 3.6); ctx.fill();
  ell(ctx, 6.5, -1 - stride * 0.3, 6.2, 3.6); ctx.fill();

  ctx.translate(0, -bob);

  // small backpack behind
  ctx.fillStyle = '#7a5a3a'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.4;
  rr(ctx, dir > 0 ? -19 : 8, -33, 12, 17, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#5e432a';
  rr(ctx, dir > 0 ? -19 : 8, -30, 12, 5, 2); ctx.fill();

  // cape / cloak tail behind
  ctx.fillStyle = '#1f5a57'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-12 * dir, -33);
  ctx.quadraticCurveTo(-22 * dir, -22, -15 * dir, -9);
  ctx.quadraticCurveTo(-8 * dir, -13, -5 * dir, -22);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  // torso tunic
  const grad = ctx.createLinearGradient(0, -36, 0, -10);
  grad.addColorStop(0, '#3f9a8d'); grad.addColorStop(1, '#276b66');
  ctx.fillStyle = grad; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
  rr(ctx, -12, -36, 24, 27, 10); ctx.fill(); ctx.stroke();
  // tunic front panel & belt
  ctx.fillStyle = 'rgba(255,244,214,0.22)';
  rr(ctx, -4, -34, 8, 16, 4); ctx.fill();
  ctx.fillStyle = '#6b4326';
  rr(ctx, -12.5, -21, 25, 5.5, 2.5); ctx.fill();
  ctx.fillStyle = '#ffd15c';
  rr(ctx, -3.5, -21.4, 7, 6.2, 1.8); ctx.fill();
  ctx.fillStyle = '#a8772a'; rr(ctx, -1.5, -19.4, 3, 2.4, 0.8); ctx.fill();
  // satchel
  ctx.fillStyle = '#a56c3d'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.2;
  rr(ctx, 7 * (dir > 0 ? 1 : -1) - 5, -19, 10, 9, 3); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d9a366'; circ(ctx, 7 * (dir > 0 ? 1 : -1), -15, 1.2); ctx.fill();

  // scarf collar
  ctx.fillStyle = '#ffb347'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.3;
  rr(ctx, -11, -38, 22, 7, 3.5); ctx.fill(); ctx.stroke();
  // scarf tail fluttering
  const flut = Math.sin(time * 5) * 2;
  ctx.fillStyle = '#f59a2f';
  ctx.beginPath();
  ctx.moveTo(-8 * dir, -34);
  ctx.quadraticCurveTo(-17 * dir, -31 + flut, -19 * dir, -22 + flut);
  ctx.lineTo(-13 * dir, -24 + flut);
  ctx.quadraticCurveTo(-12 * dir, -29, -6 * dir, -31);
  ctx.closePath(); ctx.fill();

  // head
  ctx.fillStyle = '#f3c698'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
  circ(ctx, 0, -47, 11.5); ctx.fill(); ctx.stroke();
  // ear
  ctx.fillStyle = '#eeb586'; circ(ctx, -10 * dir, -46, 2.8); ctx.fill();
  // hair cap + fringe
  ctx.fillStyle = '#4b2f26';
  ctx.beginPath();
  ctx.arc(0, -48, 12, Math.PI * 1.02, Math.PI * 1.98);
  ctx.quadraticCurveTo(10 * dir, -50, 7 * dir, -46);
  ctx.quadraticCurveTo(2 * dir, -52, -4 * dir, -45);
  ctx.quadraticCurveTo(-8 * dir, -48, -12 * dir, -45);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6b4534';
  ctx.beginPath(); ctx.ellipse(-3 * dir, -55, 5, 3, -0.3 * dir, 0, Math.PI * 2); ctx.fill();
  // hair tuft
  ctx.strokeStyle = '#4b2f26'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-1 * dir, -58); ctx.quadraticCurveTo(3 * dir, -64, 7 * dir, -60); ctx.stroke();
  // face
  const look = dir > 0 ? 1.2 : -1.2;
  eye(ctx, -3.8 + look, -46.5, 2.15);
  eye(ctx, 4.4 + look, -46.5, 2.15);
  ctx.fillStyle = 'rgba(255,140,120,0.5)';
  ell(ctx, -6.5 + look, -43.2, 2.4, 1.4); ctx.fill();
  ell(ctx, 7.6 + look, -43.2, 2.4, 1.4); ctx.fill();
  ctx.strokeStyle = '#7c4a3a'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0.6 + look, -43.4, 2.5, 0.25, Math.PI - 0.4); ctx.stroke();
  // hood trim
  ctx.strokeStyle = '#d6f5e9'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-1 * dir, -36, 7, 0.15, Math.PI - 0.3); ctx.stroke();

  // weapon arm
  const swingP = swing > 0 ? 1 - swing / swingDur : 0;
  const ease = swing > 0 ? 1 - Math.pow(1 - swingP, 2.2) : 0;
  const swingOff = swing > 0 ? -1.15 + ease * 2.25 : 0;
  ctx.save();
  ctx.translate(0, -29);
  ctx.rotate(aim + swingOff);
  // sleeve & hand
  ctx.strokeStyle = '#2f817a'; ctx.lineWidth = 7.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(15, 1); ctx.stroke();
  ctx.fillStyle = '#f3c698'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.2;
  circ(ctx, 17, 1, 4.2); ctx.fill(); ctx.stroke();
  // weapon by tier
  if (tier === 0) {
    ctx.strokeStyle = '#8a5a36'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(16, 1); ctx.lineTo(36, 1); ctx.stroke();
    ctx.fillStyle = '#b9c2c8'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.2;
    poly(ctx, [[32, -6], [44, 0], [40, 6], [32, 8], [30, 1]]); ctx.fill(); ctx.stroke();
  } else if (tier === 1) {
    ctx.strokeStyle = '#9a6638'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(14, 1); ctx.lineTo(36, 1); ctx.stroke();
    ctx.fillStyle = '#9d9082'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.3;
    rr(ctx, 32, -8, 16, 18, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c8bdb0'; rr(ctx, 35, -5, 5, 6, 2); ctx.fill();
  } else if (tier === 2) {
    ctx.strokeStyle = '#b97a45'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(13, 1); ctx.lineTo(32, 1); ctx.stroke();
    ctx.fillStyle = '#ffd15c'; rr(ctx, 22, -4, 4, 10, 2); ctx.fill();
    ctx.fillStyle = '#d7e0ea'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.2;
    poly(ctx, [[31, -5], [57, -2], [50, 4], [31, 6]]); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f6fafd'; poly(ctx, [[33, -3], [54, -1.4], [34, 1]]); ctx.fill();
  } else {
    ctx.strokeStyle = '#9a6638'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(12, 1); ctx.lineTo(42, 1); ctx.stroke();
    // crystal head
    ctx.save();
    ctx.translate(48, -1);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
    g.addColorStop(0, 'rgba(190,245,255,0.85)'); g.addColorStop(1, 'rgba(120,220,255,0)');
    ctx.fillStyle = g; circ(ctx, 0, 0, 18); ctx.fill();
    ctx.fillStyle = '#7fe3ff'; ctx.strokeStyle = '#1e6f9e'; ctx.lineWidth = 1.3;
    poly(ctx, [[0, -11], [8, -2], [4, 10], [-5, 10], [-9, -2]]); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d4f8ff'; poly(ctx, [[0, -11], [8, -2], [0, 1], [-4, -4]]); ctx.fill();
    ctx.fillStyle = '#fff'; sparkle(ctx, 0, -1, 4, '#ffffff', 0.9);
    ctx.restore();
  }
  ctx.restore();

  ctx.restore();
}
