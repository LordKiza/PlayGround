// Hand-drawn procedural pal sprites.
import { SPECIES } from './data.js';
import {
  OUT, shadow, eye, flame, sparkle, leafShape, rr, ell, circ, poly, line, rgba, shade,
} from './art_util.js';

// ---------------------------------------------------------------------------
// Flarepup — ember hound
// ---------------------------------------------------------------------------
function drawFlarepup(ctx, t, o) {
  const c = SPECIES.flarepup.colors;
  const bob = -Math.abs(Math.sin(t)) * 1.3;
  ctx.save(); ctx.translate(0, bob);

  // flame tail
  const sway = Math.sin(t * 0.8) * 3;
  ctx.save();
  ctx.strokeStyle = c.main; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-12, -20); ctx.quadraticCurveTo(-24, -22, -26 + sway, -34); ctx.stroke();
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.moveTo(-29 + sway, -28);
  ctx.quadraticCurveTo(-40 + sway, -38, -30 + sway, -50);
  ctx.quadraticCurveTo(-26 + sway, -42, -22 + sway, -45);
  ctx.quadraticCurveTo(-19 + sway, -34, -24 + sway, -27);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff7a2e';
  ctx.beginPath();
  ctx.moveTo(-28 + sway, -31);
  ctx.quadraticCurveTo(-34 + sway, -38, -29 + sway, -44);
  ctx.quadraticCurveTo(-25 + sway, -37, -24 + sway, -31);
  ctx.closePath(); ctx.fill();
  ctx.restore();

  // legs
  ctx.fillStyle = c.dark; ctx.strokeStyle = OUT; ctx.lineWidth = 1.4;
  rr(ctx, -13, -9, 7.5, 10, 3.5); ctx.fill(); ctx.stroke();
  rr(ctx, 3, -9, 7.5, 10, 3.5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.belly;
  rr(ctx, -13, -3.5, 7.5, 4.5, 2.5); ctx.fill();
  rr(ctx, 3, -3.5, 7.5, 4.5, 2.5); ctx.fill();

  // body
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  ell(ctx, -1, -20, 17, 12.5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.belly;
  ell(ctx, 3, -15.5, 10.5, 7.2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-1, -20, 12.5, Math.PI * 1.08, Math.PI * 1.45); ctx.stroke();

  // ears
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
  poly(ctx, [[2, -36], [-1, -51], [10, -40]]); ctx.fill(); ctx.stroke();
  poly(ctx, [[13, -40], [19, -53], [22, -36]]); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.dark;
  poly(ctx, [[4, -39], [2, -46], [8, -41]]); ctx.fill();
  poly(ctx, [[16, -42], [19, -48], [20, -39]]); ctx.fill();

  // head
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  circ(ctx, 11, -30, 12); ctx.fill(); ctx.stroke();
  // hair tuft
  ctx.fillStyle = c.accent;
  ctx.beginPath(); ctx.moveTo(7, -40); ctx.quadraticCurveTo(8, -48, 13, -44); ctx.quadraticCurveTo(14, -49, 17, -41); ctx.closePath(); ctx.fill();
  // snout
  ctx.fillStyle = c.belly; ctx.strokeStyle = OUT; ctx.lineWidth = 1.3;
  ell(ctx, 20, -26, 8, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3a241c'; circ(ctx, 25.5, -27.5, 2.2); ctx.fill();
  ctx.strokeStyle = '#3a241c'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(21, -22.5); ctx.quadraticCurveTo(23.5, -21, 25.5, -23); ctx.stroke();
  // eyes
  eye(ctx, 9, -33, 2.7);
  eye(ctx, 17, -32, 2.4);
  ctx.fillStyle = c.dark;
  ctx.beginPath(); ctx.ellipse(5, -28, 2.6, 1.5, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,220,160,0.65)';
  ell(ctx, 13, -37.5, 3.6, 1.7, -0.3); ctx.fill();

  // chest ember mark
  ctx.fillStyle = c.accent;
  ctx.beginPath(); ctx.moveTo(4, -24); ctx.quadraticCurveTo(8, -21, 4, -17); ctx.quadraticCurveTo(0, -21, 4, -24); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Aquafin — tide otter
// ---------------------------------------------------------------------------
function drawAquafin(ctx, t, o) {
  const c = SPECIES.aquafin.colors;
  const bob = -Math.abs(Math.sin(t)) * 1.3;
  ctx.save(); ctx.translate(0, bob);

  // fish tail
  const wag = Math.sin(t * 1.2) * 3;
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-12, -17);
  ctx.quadraticCurveTo(-25, -20, -29, -31 + wag);
  ctx.quadraticCurveTo(-20, -28, -17, -24);
  ctx.quadraticCurveTo(-23, -20, -32, -15 + wag);
  ctx.quadraticCurveTo(-22, -13, -12, -12);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.belly;
  ctx.beginPath(); ctx.moveTo(-16, -21); ctx.quadraticCurveTo(-25, -25, -28, -29 + wag); ctx.quadraticCurveTo(-22, -23, -16, -19); ctx.fill();

  // back fin
  ctx.fillStyle = c.dark; ctx.strokeStyle = OUT; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-7, -27); ctx.quadraticCurveTo(-2, -40, 7, -29); ctx.closePath(); ctx.fill(); ctx.stroke();

  // body
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  ell(ctx, 0, -19, 16.5, 12.5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.belly;
  ell(ctx, 4, -14.5, 10.5, 7.2); ctx.fill();

  // flippers
  ctx.fillStyle = c.dark; ctx.strokeStyle = OUT; ctx.lineWidth = 1.4;
  ell(ctx, -6, -8, 7.5, 4.2, -0.25); ctx.fill(); ctx.stroke();
  ell(ctx, 8, -8, 7, 4, 0.2); ctx.fill(); ctx.stroke();

  // ears / head fins
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
  poly(ctx, [[1, -38], [-5, -48], [8, -42]]); ctx.fill(); ctx.stroke();
  poly(ctx, [[14, -42], [24, -48], [23, -36]]); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.belly;
  poly(ctx, [[3, -40], [-1, -45], [7, -42]]); ctx.fill();
  poly(ctx, [[18, -43], [22, -45], [21, -39]]); ctx.fill();

  // head
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  circ(ctx, 12, -31, 11.5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.belly;
  ell(ctx, 17, -27, 7, 5.5); ctx.fill();
  // whisker dots + whiskers
  ctx.fillStyle = c.dark; circ(ctx, 22, -28, 1.1); ctx.fill(); circ(ctx, 24, -26, 1); ctx.fill();
  ctx.strokeStyle = 'rgba(240,252,255,0.9)'; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
  line(ctx, 22, -26, 31, -29); line(ctx, 22, -25, 31, -24); line(ctx, 21, -24, 28, -20);

  // water-drop crest
  ctx.fillStyle = c.accent; ctx.strokeStyle = OUT; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(10, -42); ctx.quadraticCurveTo(16, -48, 12, -56); ctx.quadraticCurveTo(7, -49, 10, -42); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e9fbff'; circ(ctx, 11, -49, 1.4); ctx.fill();

  // eyes
  eye(ctx, 9, -33, 2.8);
  eye(ctx, 18, -32, 2.5);
  ctx.fillStyle = 'rgba(255,150,170,0.45)'; ell(ctx, 5.5, -28, 2.6, 1.5); ctx.fill();
  ell(ctx, 19, -28, 2.4, 1.4); ctx.fill();
  // golden pendant
  ctx.fillStyle = c.accent; ctx.strokeStyle = '#9c6b16'; ctx.lineWidth = 1;
  circ(ctx, 4, -23, 3); ctx.fill(); ctx.stroke();
  sparkle(ctx, 4, -23, 2.2, '#fff8d0', 0.9);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Mossling — grove shell
// ---------------------------------------------------------------------------
function drawMossling(ctx, t, o) {
  const c = SPECIES.mossling.colors;
  const bob = -Math.abs(Math.sin(t * 0.8)) * 0.9;
  ctx.save(); ctx.translate(0, bob);

  // tail leaf
  leafShape(ctx, -20, -14, 16, 6, -2.5 + Math.sin(t) * 0.08, c.dark);
  leafShape(ctx, -20, -14, 14, 5, -2.35 + Math.sin(t) * 0.08, '#8ad46b');

  // feet
  ctx.fillStyle = c.dark; ctx.strokeStyle = OUT; ctx.lineWidth = 1.4;
  rr(ctx, -14, -8, 10, 8.5, 4); ctx.fill(); ctx.stroke();
  rr(ctx, 3, -8, 10, 8.5, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.belly;
  rr(ctx, -14, -3.5, 10, 4, 2); ctx.fill(); rr(ctx, 3, -3.5, 10, 4, 2); ctx.fill();

  // shell
  ctx.fillStyle = c.dark; ctx.strokeStyle = OUT; ctx.lineWidth = 1.8;
  ell(ctx, -3, -21, 21, 14.5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.main;
  ell(ctx, -3, -23, 17.5, 10.5); ctx.fill();
  // shell segments
  ctx.strokeStyle = 'rgba(26,70,45,0.45)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-14, -22); ctx.quadraticCurveTo(-6, -30, 2, -29); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-9, -17); ctx.quadraticCurveTo(0, -21, 8, -25); ctx.stroke();
  ctx.fillStyle = c.belly;
  ctx.beginPath(); ctx.arc(-10, -29, 4.5, Math.PI, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-1, -31, 4, Math.PI, Math.PI * 2); ctx.fill();
  // little mushroom on shell
  ctx.fillStyle = '#f3e2c4'; rr(ctx, 5, -34, 3, 6, 1.5); ctx.fill();
  ctx.fillStyle = '#ff9fc0'; ell(ctx, 6.5, -35, 5, 3.2); ctx.fill();
  ctx.fillStyle = '#fff3f8'; circ(ctx, 5.2, -35.6, 1); ctx.fill(); circ(ctx, 8, -34.6, 0.8); ctx.fill();

  // head
  ctx.fillStyle = '#8bd47c'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  circ(ctx, 15, -25, 10.5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c9eeae'; ell(ctx, 20, -21, 6, 4.6); ctx.fill();
  eye(ctx, 13, -27, 2.5);
  eye(ctx, 20, -26.5, 2.1);
  ctx.strokeStyle = '#355d3d'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(18.5, -22.5, 2.3, 0.1, Math.PI - 0.5); ctx.stroke();
  ctx.fillStyle = 'rgba(255,150,180,0.5)'; ell(ctx, 9.5, -22, 2.4, 1.5); ctx.fill();

  // head sprout + flower
  const sway = Math.sin(t * 1.1) * 2;
  ctx.strokeStyle = '#3e8b4a'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(12, -34); ctx.quadraticCurveTo(10, -42, 11 + sway, -47); ctx.stroke();
  leafShape(ctx, 11 + sway, -42, 9, 4, -0.55 + sway * 0.03, '#6fcf62');
  leafShape(ctx, 10 + sway, -40, 8, 3.6, -2.55, '#4faf52');
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + t * 0.12;
    ctx.fillStyle = c.accent;
    circ(ctx, 11 + sway + Math.cos(a) * 4.2, -50 + Math.sin(a) * 4.2, 3.2); ctx.fill();
  }
  ctx.fillStyle = '#ffe27a'; circ(ctx, 11 + sway, -50, 2.6); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Pebblit — grumpy boulder
// ---------------------------------------------------------------------------
function drawPebblit(ctx, t, o) {
  const c = SPECIES.pebblit.colors;
  const bob = -Math.abs(Math.sin(t * 0.9)) * 0.8;
  ctx.save(); ctx.translate(0, bob);

  // legs
  ctx.fillStyle = c.dark; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
  rr(ctx, -15, -9, 11, 9, 3); ctx.fill(); ctx.stroke();
  rr(ctx, 4, -9, 11, 9, 3); ctx.fill(); ctx.stroke();

  // left arm (behind)
  ctx.fillStyle = shade(c.main, -0.14); ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-15, -26); ctx.quadraticCurveTo(-28, -26, -27, -12); ctx.lineTo(-17, -11); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.dark; circ(ctx, -24, -10, 7); ctx.fill(); ctx.stroke();

  // body boulder
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.8;
  poly(ctx, [[-20, -13], [-17, -31], [-5, -40], [10, -37], [19, -25], [18, -10], [4, -4], [-11, -5]]);
  ctx.fill(); ctx.stroke();
  // facets
  ctx.fillStyle = shade(c.main, 0.22);
  poly(ctx, [[-15, -29], [-5, -37.5], [7, -35], [1, -24], [-9, -22]]); ctx.fill();
  ctx.fillStyle = shade(c.main, -0.22);
  poly(ctx, [[7, -35], [17, -24], [16, -11], [5, -15]]); ctx.fill();
  ctx.fillStyle = shade(c.main, -0.1);
  poly(ctx, [[-18, -14], [-9, -22], [1, -24], [2, -7], [-9, -6]]); ctx.fill();
  // cracks
  ctx.strokeStyle = 'rgba(40,34,30,0.55)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(1, -24); ctx.lineTo(-2, -17); ctx.lineTo(2, -12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, -28); ctx.lineTo(13, -21); ctx.lineTo(11, -17); ctx.stroke();

  // moss cap
  ctx.fillStyle = '#7cc463';
  ctx.beginPath(); ctx.arc(-6, -37, 6.5, Math.PI, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(2, -38, 5.5, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#a5df80';
  ctx.beginPath(); ctx.arc(-7, -38, 3.5, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd76a'; circ(ctx, 0, -42, 2.2); ctx.fill();
  ctx.fillStyle = '#fff4c8'; circ(ctx, 0, -42, 1); ctx.fill();

  // face
  ctx.fillStyle = c.dark;
  poly(ctx, [[-3, -28], [7, -26], [6, -23.5], [-2, -25]]); ctx.fill();
  poly(ctx, [[9, -26], [18, -28], [17, -24.5], [9, -23.5]]); ctx.fill();
  // glowing eyes
  const glow = 0.75 + Math.sin(t * 2) * 0.2;
  ctx.fillStyle = c.accent;
  ell(ctx, 3, -24.5, 2.7, 2.1); ctx.fill();
  ell(ctx, 13, -25, 2.5, 2); ctx.fill();
  ctx.fillStyle = `rgba(255,235,160,${glow})`;
  circ(ctx, 3.4, -25, 1); ctx.fill(); circ(ctx, 13.4, -25.4, 0.9); ctx.fill();
  // underbite mouth
  ctx.fillStyle = c.dark; rr(ctx, 3, -18, 10, 3.5, 1.5); ctx.fill();
  ctx.fillStyle = '#fff2d8'; rr(ctx, 4.5, -18.5, 3.4, 3, 1); ctx.fill(); rr(ctx, 8.6, -18.5, 3.4, 3, 1); ctx.fill();

  // right arm (front) — big fist
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(15, -25); ctx.quadraticCurveTo(26, -24, 26, -12); ctx.lineTo(17, -11); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = shade(c.main, 0.08); circ(ctx, 23, -10, 8); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(40,34,30,0.5)'; ctx.lineWidth = 1.3;
  line(ctx, 20, -12, 26, -11); line(ctx, 21, -8, 27, -8);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Thornex — briar boar
// ---------------------------------------------------------------------------
function drawThornex(ctx, t, o) {
  const c = SPECIES.thornex.colors;
  const bob = -Math.abs(Math.sin(t)) * 1.2;
  ctx.save(); ctx.translate(0, bob);

  // tail
  ctx.strokeStyle = c.dark; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-22, -24); ctx.quadraticCurveTo(-31, -28, -28, -34); ctx.stroke();
  ctx.fillStyle = c.accent; leafShape(ctx, -28, -34, 9, 3.5, -0.8, c.accent);

  // legs
  ctx.fillStyle = c.dark; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
  rr(ctx, -18, -10, 9, 11, 3.5); ctx.fill(); ctx.stroke();
  rr(ctx, -6, -10, 9, 11, 3.5); ctx.fill(); ctx.stroke();
  rr(ctx, 8, -10, 9, 11, 3.5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2e1c12'; rr(ctx, -18, -3.5, 9, 4.5, 2); ctx.fill(); rr(ctx, -6, -3.5, 9, 4.5, 2); ctx.fill(); rr(ctx, 8, -3.5, 9, 4.5, 2); ctx.fill();

  // leafy back ridge (behind body)
  for (let i = 0; i < 6; i++) {
    const bx = -20 + i * 5.6, by = -31 - Math.sin(i / 5 * Math.PI) * 5;
    leafShape(ctx, bx, by, 17 - Math.abs(i - 2.5) * 1.4, 5.5, -1.25 + i * 0.13, i % 2 ? '#4fae52' : c.accent);
  }

  // body
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.8;
  ell(ctx, -2, -21, 23, 15); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.belly;
  ell(ctx, 3, -14.5, 14, 7.5); ctx.fill();
  // shaggy fur strokes
  ctx.strokeStyle = c.dark; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-19, -28); ctx.lineTo(-15, -24); ctx.moveTo(-12, -30); ctx.lineTo(-8, -26); ctx.stroke();
  // thorny vine across body
  ctx.strokeStyle = c.accent; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-15, -17); ctx.quadraticCurveTo(-4, -22, 6, -20); ctx.stroke();
  ctx.fillStyle = c.accent;
  poly(ctx, [[-8, -22], [-6, -27], [-4, -21]]); ctx.fill();
  poly(ctx, [[-1, -22], [1, -27], [3, -21]]); ctx.fill();

  // ears
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
  poly(ctx, [[8, -35], [7, -45], [17, -38]]); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.belly; poly(ctx, [[10, -37], [9, -42], [14, -38]]); ctx.fill();

  // head
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.7;
  circ(ctx, 17, -26, 12.5); ctx.fill(); ctx.stroke();
  // snout
  ctx.fillStyle = c.belly; ctx.strokeStyle = OUT; ctx.lineWidth = 1.4;
  ell(ctx, 28, -21, 8.5, 6.8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#4a2b1a'; circ(ctx, 30, -22.5, 1.4); ctx.fill(); circ(ctx, 33, -21.5, 1.3); ctx.fill();
  // tusks
  ctx.fillStyle = '#fff0d0'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.1;
  poly(ctx, [[25, -16], [29, -24], [29.5, -15]]); ctx.fill(); ctx.stroke();
  poly(ctx, [[31.5, -15.5], [35.5, -22], [34, -14.5]]); ctx.fill(); ctx.stroke();
  // eye + brow
  eye(ctx, 19, -29, 2.5);
  ctx.strokeStyle = c.dark; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  line(ctx, 14, -33.5, 23, -31.5);
  // prickly bristles on cheek
  ctx.strokeStyle = c.accent; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(9, -20); ctx.lineTo(4, -17); ctx.moveTo(9, -16); ctx.lineTo(5, -12); ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Sparkit — static hare
// ---------------------------------------------------------------------------
function drawSparkit(ctx, t, o) {
  const c = SPECIES.sparkit.colors;
  const bob = -Math.abs(Math.sin(t * 1.2)) * 1.6;
  ctx.save(); ctx.translate(0, bob);

  // lightning tail
  const zz = Math.sin(t * 1.5) * 1.5;
  ctx.save(); ctx.translate(-13, -18);
  ctx.strokeStyle = '#b88310'; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-9, -6); ctx.lineTo(-5 - zz, -13); ctx.lineTo(-16, -20); ctx.lineTo(-11 - zz, -27); ctx.stroke();
  ctx.strokeStyle = c.accent; ctx.lineWidth = 3.6;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-9, -6); ctx.lineTo(-5 - zz, -13); ctx.lineTo(-16, -20); ctx.lineTo(-11 - zz, -27); ctx.stroke();
  ctx.restore();

  // ears
  const earTilt = Math.sin(t * 0.7) * 0.08;
  ctx.save(); ctx.translate(0, 0);
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  ctx.save(); ctx.translate(2, -37); ctx.rotate(-0.22 + earTilt);
  rr(ctx, -5.5, -25, 11, 29, 5.5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.dark; rr(ctx, -5.5, -25, 11, 9, 5); ctx.fill();
  ctx.fillStyle = '#fff3b8'; rr(ctx, -2.8, -15, 5.6, 14, 2.8); ctx.fill();
  ctx.restore();
  ctx.save(); ctx.translate(13, -38); ctx.rotate(0.16 - earTilt);
  ctx.fillStyle = c.main; rr(ctx, -5.5, -25, 11, 29, 5.5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.dark; rr(ctx, -5.5, -25, 11, 9, 5); ctx.fill();
  ctx.fillStyle = '#fff3b8'; rr(ctx, -2.8, -15, 5.6, 14, 2.8); ctx.fill();
  ctx.restore();
  ctx.restore();

  // feet
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
  ell(ctx, -7, -4.5, 10, 5.2); ctx.fill(); ctx.stroke();
  ell(ctx, 7, -4.5, 10, 5.2); ctx.fill(); ctx.stroke();

  // body
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  ell(ctx, -1, -17, 13.5, 12.5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.belly;
  ell(ctx, 2, -13, 8, 7); ctx.fill();

  // tiny arms
  ctx.fillStyle = c.dark; ell(ctx, 9, -15, 4.5, 3.4, 0.4); ctx.fill();
  ell(ctx, -9, -15, 4.2, 3.2, -0.4); ctx.fill();

  // head
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  circ(ctx, 9, -31, 11.5); ctx.fill(); ctx.stroke();
  // cheeks
  ctx.fillStyle = '#ff9b5a';
  circ(ctx, 1, -27, 3.5); ctx.fill(); circ(ctx, 18.5, -27, 3.3); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,200,0.7)';
  circ(ctx, 0, -28.2, 1.2); ctx.fill(); circ(ctx, 17.7, -28.2, 1.1); ctx.fill();
  // face
  eye(ctx, 6, -33, 2.5);
  eye(ctx, 14, -32.5, 2.4);
  ctx.fillStyle = '#6b4a2a'; poly(ctx, [[8.5, -28.5], [11.5, -28.5], [10, -26.8]]); ctx.fill();
  ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(10, -26.8); ctx.quadraticCurveTo(8.5, -24.8, 6.8, -25.6); ctx.moveTo(10, -26.8); ctx.quadraticCurveTo(11.5, -24.8, 13.2, -25.6); ctx.stroke();
  // little spark bolts off cheeks
  ctx.fillStyle = c.accent;
  const fl = 0.6 + Math.sin(t * 3) * 0.3;
  ctx.save(); ctx.globalAlpha = fl;
  poly(ctx, [[-4, -30], [-8, -31], [-5, -33], [-10, -36], [-3, -34], [-5, -32], [-1, -31]]); ctx.fill();
  poly(ctx, [[23, -31], [27, -32], [24.5, -34], [28.5, -37], [23, -35.5], [24.5, -33.5], [21, -32]]); ctx.fill();
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Frostwing — rime owl
// ---------------------------------------------------------------------------
function drawFrostwing(ctx, t, o) {
  const c = SPECIES.frostwing.colors;
  const bob = -Math.abs(Math.sin(t * 0.9)) * 1.1;
  const flap = Math.sin(t * 1.5) * 0.14;
  ctx.save(); ctx.translate(0, bob);

  // tail feathers
  ctx.fillStyle = c.dark; ctx.strokeStyle = OUT; ctx.lineWidth = 1.4;
  poly(ctx, [[-10, -12], [-22, -2], [-8, -5]]); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.accent; poly(ctx, [[-8, -11], [-15, 1], [-3, -4]]); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.main; poly(ctx, [[-4, -10], [-6, 2], [3, -5]]); ctx.fill(); ctx.stroke();

  // wings
  ctx.save(); ctx.translate(-8, -24); ctx.rotate(-flap);
  ctx.fillStyle = c.dark; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-22, -18, -35, -10); ctx.quadraticCurveTo(-31, -2, -25, -1); ctx.quadraticCurveTo(-29, 5, -20, 4); ctx.quadraticCurveTo(-22, 10, -12, 8); ctx.quadraticCurveTo(-8, 11, 0, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.main;
  ctx.beginPath(); ctx.moveTo(-3, -1); ctx.quadraticCurveTo(-18, -12, -29, -7); ctx.quadraticCurveTo(-23, 0, -17, 1); ctx.quadraticCurveTo(-14, 5, -4, 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d9f4ff';
  ctx.beginPath(); ctx.moveTo(-5, 0); ctx.quadraticCurveTo(-16, -7, -23, -4); ctx.quadraticCurveTo(-14, 1, -5, 3); ctx.fill();
  ctx.restore();
  ctx.save(); ctx.translate(9, -24); ctx.rotate(flap);
  ctx.fillStyle = c.dark; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(20, -20, 36, -12); ctx.quadraticCurveTo(32, -3, 27, -2); ctx.quadraticCurveTo(31, 4, 22, 3); ctx.quadraticCurveTo(22, 9, 12, 7); ctx.quadraticCurveTo(7, 10, 0, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.main;
  ctx.beginPath(); ctx.moveTo(3, -1); ctx.quadraticCurveTo(18, -13, 30, -9); ctx.quadraticCurveTo(24, -1, 18, 0); ctx.quadraticCurveTo(14, 5, 4, 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d9f4ff';
  ctx.beginPath(); ctx.moveTo(5, 0); ctx.quadraticCurveTo(16, -8, 24, -5); ctx.quadraticCurveTo(15, 0, 5, 3); ctx.fill();
  ctx.restore();

  // body
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.7;
  ell(ctx, 1, -23, 14, 16); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.belly;
  ell(ctx, 4, -19, 9, 11); ctx.fill();
  // feather scallops
  ctx.strokeStyle = 'rgba(50,110,150,0.45)'; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(1 + i * 0.8, -16 - i * 5, 4, 0.2, Math.PI - 0.4); ctx.stroke(); }

  // talons
  ctx.fillStyle = c.accent; ctx.strokeStyle = OUT; ctx.lineWidth = 1.2;
  poly(ctx, [[-6, -8], [-8, -1], [-3, -1]]); ctx.fill(); ctx.stroke();
  poly(ctx, [[5, -8], [5, -1], [10, -1]]); ctx.fill(); ctx.stroke();

  // ear tufts
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
  poly(ctx, [[0, -42], [-5, -55], [7, -46]]); ctx.fill(); ctx.stroke();
  poly(ctx, [[11, -46], [20, -55], [19, -41]]); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.accent; poly(ctx, [[2, -45], [-1, -51], [5, -46]]); ctx.fill(); poly(ctx, [[15, -47], [19, -51], [18, -44]]); ctx.fill();

  // head
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.7;
  circ(ctx, 9, -37, 12); ctx.fill(); ctx.stroke();
  // facial disc
  ctx.fillStyle = c.belly;
  ell(ctx, 4, -37, 6.5, 6.8); ctx.fill();
  ell(ctx, 14.5, -36.5, 6.2, 6.5); ctx.fill();
  // eyes
  ctx.fillStyle = '#fffdf5'; circ(ctx, 4.5, -37, 4.4); ctx.fill();
  circ(ctx, 14.5, -36.5, 4.3); ctx.fill();
  ctx.fillStyle = '#ffb43c'; circ(ctx, 5, -37, 3); ctx.fill(); circ(ctx, 14.8, -36.5, 2.9); ctx.fill();
  eye(ctx, 5.2, -37, 1.7, '#1b2523');
  eye(ctx, 15, -36.5, 1.7, '#1b2523');
  // beak
  ctx.fillStyle = c.accent; ctx.strokeStyle = OUT; ctx.lineWidth = 1.1;
  poly(ctx, [[8, -34], [12.5, -34], [10.2, -28]]); ctx.fill(); ctx.stroke();
  // snowflake crest
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
  line(ctx, 9, -50, 9, -44); line(ctx, 6.5, -48.5, 11.5, -45.5); line(ctx, 11.5, -48.5, 6.5, -45.5);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Lumibloom — glowcap sprite
// ---------------------------------------------------------------------------
function drawLumibloom(ctx, t, o) {
  const c = SPECIES.lumibloom.colors;
  const bob = Math.sin(t * 0.9) * 1.2;
  ctx.save(); ctx.translate(0, bob);

  // leaf feet
  ctx.fillStyle = c.dark; ctx.strokeStyle = OUT; ctx.lineWidth = 1.4;
  ell(ctx, -6, -4, 6.5, 4, -0.2); ctx.fill(); ctx.stroke();
  ell(ctx, 6, -4, 6.5, 4, 0.2); ctx.fill(); ctx.stroke();

  // glowing cap halo
  const glow = ctx.createRadialGradient(0, -37, 4, 0, -37, 34);
  glow.addColorStop(0, 'rgba(255,170,235,0.28)'); glow.addColorStop(1, 'rgba(255,170,235,0)');
  ctx.fillStyle = glow; circ(ctx, 0, -37, 34); ctx.fill();

  // arms
  ctx.fillStyle = c.belly; ctx.strokeStyle = OUT; ctx.lineWidth = 1.4;
  ell(ctx, -12, -20, 4.5, 6, -0.5); ctx.fill(); ctx.stroke();
  ell(ctx, 12.5, -19, 4.5, 6, 0.5); ctx.fill(); ctx.stroke();

  // body / stalk
  ctx.fillStyle = '#f6e8ff'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-9, -28); ctx.quadraticCurveTo(-13, -14, -9, -6); ctx.quadraticCurveTo(0, -1, 9, -6); ctx.quadraticCurveTo(13, -14, 9, -28); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e6cdf5';
  ell(ctx, 2, -11, 6.5, 5); ctx.fill();

  // face
  eye(ctx, 0, -21, 2.6);
  eye(ctx, 8, -20.5, 2.4);
  ctx.fillStyle = 'rgba(255,140,190,0.5)'; ell(ctx, -4, -17.5, 2.6, 1.5); ctx.fill(); ell(ctx, 11.5, -17, 2.6, 1.5); ctx.fill();
  ctx.strokeStyle = '#7c4497'; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(4, -16.5, 2.6, 0.15, Math.PI - 0.4); ctx.stroke();

  // petal collar
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + (i / 6) * Math.PI;
    leafShape(ctx, Math.cos(a) * 11, -28 + Math.sin(a) * 4, 8, 3.5, a * 0.8, i % 2 ? '#ffb1d0' : '#ffd76a');
  }

  // cap underside
  ctx.fillStyle = '#ffe8f7'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.4;
  ell(ctx, 0, -33, 20, 6.5); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(150,95,170,0.35)'; ctx.lineWidth = 1.1;
  for (let i = -3; i <= 3; i++) { line(ctx, i * 4.6, -35.5, i * 3.2, -31); }

  // cap dome
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.7;
  ctx.beginPath(); ctx.moveTo(-21, -34); ctx.quadraticCurveTo(-21, -54, 0, -55); ctx.quadraticCurveTo(21, -54, 21, -34); ctx.quadraticCurveTo(0, -29, -21, -34); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = shade(c.main, 0.2);
  ctx.beginPath(); ctx.moveTo(-16, -38); ctx.quadraticCurveTo(-14, -50, 0, -52); ctx.quadraticCurveTo(-6, -46, -6, -36); ctx.closePath(); ctx.fill();
  // glowing spots
  const spots = [[-10, -43, 4.6], [2, -48, 3.6], [11, -41, 4.2], [-2, -38, 2.6], [15, -36, 2.2]];
  for (const [sx, sy, sr] of spots) {
    ctx.fillStyle = c.accent; circ(ctx, sx, sy, sr); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; circ(ctx, sx - sr * 0.3, sy - sr * 0.3, sr * 0.35); ctx.fill();
  }
  ctx.restore();

  // floating spores
  for (let i = 0; i < 4; i++) {
    const a = t * 0.6 + i * 1.7;
    const px = Math.cos(a) * (22 + i * 3), py = -30 + Math.sin(a * 1.3) * 14;
    ctx.fillStyle = `rgba(255,224,140,${0.45 + Math.sin(t * 2 + i) * 0.3})`;
    circ(ctx, px, py, 1.8); ctx.fill();
  }
}

// ---------------------------------------------------------------------------
// Glimmer — prism wisp
// ---------------------------------------------------------------------------
function drawGlimmer(ctx, t, o) {
  const c = SPECIES.glimmer.colors;
  // crystal wings / shards
  ctx.save(); ctx.translate(0, 0);
  const shards = [
    [-5, -24, -33, -49, -21, -31, -15, -17, '#7d96e8'],
    [5, -24, 34, -51, 24, -31, 16, -18, '#93abf2'],
    [-7, -18, -30, -14, -23, -6, -9, -10, '#c0d2ff'],
    [7, -18, 30, -12, 24, -5, 9, -9, '#b2c6ff'],
  ];
  for (const s of shards) {
    ctx.fillStyle = s[8]; ctx.strokeStyle = OUT; ctx.lineWidth = 1.3;
    poly(ctx, [[s[0], s[1]], [s[2], s[3]], [s[4], s[5]], [s[6], s[7]]]); ctx.fill(); ctx.stroke();
  }
  ctx.restore();

  // body crystal
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.7;
  poly(ctx, [[0, -48], [13, -31], [8, -14], [-2, -8], [-13, -22], [-10, -37]]); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#dfe9ff';
  poly(ctx, [[0, -48], [13, -31], [1, -27], [-10, -37]]); ctx.fill();
  ctx.fillStyle = '#7189dd';
  poly(ctx, [[13, -31], [8, -14], [-2, -8], [1, -27]]); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  poly(ctx, [[0, -48], [-10, -37], [-12, -24], [-5, -33]]); ctx.fill();

  // face — bright eyes
  ctx.fillStyle = '#ffffff';
  ell(ctx, -2, -27, 2.5, 3.2); ctx.fill();
  ell(ctx, 6, -27, 2.5, 3.2); ctx.fill();
  ctx.fillStyle = '#3f58b0';
  circ(ctx, -1.4, -26.4, 1.2); ctx.fill(); circ(ctx, 6.6, -26.4, 1.2); ctx.fill();
  ctx.fillStyle = 'rgba(255,190,210,0.5)'; ell(ctx, -6, -22, 2.2, 1.2); ctx.fill(); ell(ctx, 10, -22, 2.2, 1.2); ctx.fill();
  ctx.fillStyle = c.accent;
  poly(ctx, [[2, -20], [5, -17], [2, -14], [-1, -17]]); ctx.fill();

  // orbiting shards
  for (let i = 0; i < 3; i++) {
    const a = t * 0.9 + i * Math.PI * 2 / 3;
    const ox = Math.cos(a) * 25, oy = -28 + Math.sin(a) * 9;
    ctx.fillStyle = i === 0 ? c.accent : '#bfe8ff';
    ctx.strokeStyle = OUT; ctx.lineWidth = 1;
    ctx.save(); ctx.translate(ox, oy); ctx.rotate(a);
    poly(ctx, [[0, -4.5], [3.2, 0], [0, 4.5], [-3.2, 0]]); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#fff';
  sparkle(ctx, 12, -44, 3.5 + Math.sin(t * 2.4) * 1.2, '#fff4c2', 0.9);
  sparkle(ctx, -15, -18, 2.4, '#d6f5ff', 0.7 + Math.sin(t * 2 + 1) * 0.3);
}

// ---------------------------------------------------------------------------
// Driftle — breeze manta
// ---------------------------------------------------------------------------
function drawDriftle(ctx, t, o) {
  const c = SPECIES.driftle.colors;
  const flap = Math.sin(t * 1.4) * 0.25;

  // tail
  const tw = Math.sin(t * 0.9) * 3;
  ctx.strokeStyle = c.dark; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-10, -16); ctx.quadraticCurveTo(-24, -12, -34, -9 + tw); ctx.stroke();
  ctx.fillStyle = c.accent; ctx.beginPath(); ctx.moveTo(-34, -14 + tw); ctx.quadraticCurveTo(-41, -9 + tw, -34, -4 + tw); ctx.quadraticCurveTo(-29, -9 + tw, -34, -14 + tw); ctx.fill();

  // wings
  ctx.save(); ctx.translate(-8, -23); ctx.rotate(-0.2 - flap);
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-18, -16, -36, -10); ctx.quadraticCurveTo(-30, 2, -20, 7); ctx.quadraticCurveTo(-10, 10, 0, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.dark;
  ctx.beginPath(); ctx.moveTo(-22, -9); ctx.quadraticCurveTo(-31, -10, -36, -10); ctx.quadraticCurveTo(-30, 0, -24, 4); ctx.quadraticCurveTo(-22, -3, -22, -9); ctx.fill();
  ctx.fillStyle = c.belly;
  ctx.beginPath(); ctx.moveTo(-3, 0); ctx.quadraticCurveTo(-14, -4, -22, 2); ctx.quadraticCurveTo(-12, 6, -3, 4); ctx.fill();
  ctx.restore();
  ctx.save(); ctx.translate(8, -23); ctx.rotate(0.2 + flap);
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(18, -16, 37, -11); ctx.quadraticCurveTo(31, 2, 21, 7); ctx.quadraticCurveTo(11, 10, 0, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.dark;
  ctx.beginPath(); ctx.moveTo(23, -10); ctx.quadraticCurveTo(32, -11, 37, -11); ctx.quadraticCurveTo(31, 0, 25, 4); ctx.quadraticCurveTo(23, -3, 23, -10); ctx.fill();
  ctx.fillStyle = c.belly;
  ctx.beginPath(); ctx.moveTo(3, 0); ctx.quadraticCurveTo(14, -4, 23, 2); ctx.quadraticCurveTo(12, 6, 3, 4); ctx.fill();
  ctx.restore();

  // body
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.7;
  ell(ctx, 0, -21, 15.5, 12.5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.belly;
  ell(ctx, 2, -17, 10.5, 7); ctx.fill();
  // cloud scallops on belly
  ctx.strokeStyle = 'rgba(120,190,190,0.6)'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.arc(-2, -15, 3.2, 0, Math.PI); ctx.arc(4, -14, 3.2, 0, Math.PI); ctx.stroke();

  // head bumps
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
  poly(ctx, [[2, -31], [-2, -42], [8, -34]]); ctx.fill(); ctx.stroke();
  poly(ctx, [[11, -34], [18, -42], [17, -30]]); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.belly;
  poly(ctx, [[3.5, -33], [1, -38.5], [6.5, -34]]); ctx.fill();

  // face
  eye(ctx, 2, -24.5, 2.7);
  eye(ctx, 12, -24, 2.5);
  ctx.strokeStyle = '#2a6f73'; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(8, -21.5, 2.4, 0.2, Math.PI - 0.5); ctx.stroke();
  ctx.fillStyle = 'rgba(255,150,170,0.45)'; ell(ctx, -2.5, -20.5, 2.5, 1.4); ctx.fill(); ell(ctx, 16, -20, 2.4, 1.4); ctx.fill();
  // forehead swirl
  ctx.strokeStyle = c.accent; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(8, -30, 3.2, 0.3, Math.PI * 1.5); ctx.stroke();
}

// ---------------------------------------------------------------------------
// Terrabok — tillersprout
// ---------------------------------------------------------------------------
function drawTerrabok(ctx, t, o) {
  const c = SPECIES.terrabok.colors;
  const bob = -Math.abs(Math.sin(t * 0.9)) * 1;
  ctx.save(); ctx.translate(0, bob);

  // tail
  ctx.fillStyle = c.dark; ctx.strokeStyle = OUT; ctx.lineWidth = 1.4;
  ell(ctx, -21, -12, 6, 4.5, 0.4); ctx.fill(); ctx.stroke();

  // feet
  ctx.fillStyle = c.dark; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
  ell(ctx, -11, -5, 9, 5.5); ctx.fill(); ctx.stroke();
  ell(ctx, 7, -5, 9.5, 5.5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.belly;
  ell(ctx, -9, -3, 5, 2.5); ctx.fill(); ell(ctx, 9, -3, 5.5, 2.5); ctx.fill();

  // body
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.8;
  ell(ctx, -2, -20, 21, 15.5); ctx.fill(); ctx.stroke();
  // back stripes
  ctx.fillStyle = shade(c.main, -0.22);
  ctx.beginPath(); ctx.ellipse(-11, -28, 4, 7, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-3, -31, 4, 7, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c.belly;
  ell(ctx, 3, -14, 13, 8); ctx.fill();

  // left claw arm near belly
  ctx.fillStyle = c.dark; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
  ell(ctx, -2, -11, 7, 5, 0.2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff0d2'; ctx.strokeStyle = OUT; ctx.lineWidth = 1;
  poly(ctx, [[-6, -8], [-9, -2], [-2, -6]]); ctx.fill(); ctx.stroke();
  poly(ctx, [[-1, -7], [-1, -1], [3, -7]]); ctx.fill(); ctx.stroke();

  // ears
  ctx.fillStyle = c.dark; ctx.strokeStyle = OUT; ctx.lineWidth = 1.4;
  circ(ctx, 6, -39, 5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f0b0a0'; circ(ctx, 6, -39, 2.4); ctx.fill();

  // head
  ctx.fillStyle = c.main; ctx.strokeStyle = OUT; ctx.lineWidth = 1.8;
  circ(ctx, 16, -28, 12.5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.belly;
  ell(ctx, 21, -23, 8.5, 6.2); ctx.fill();
  // nose + whiskers
  ctx.fillStyle = '#4b2b1c'; ell(ctx, 27, -25, 2.6, 2); ctx.fill();
  ctx.strokeStyle = c.dark; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
  line(ctx, 25, -21, 32, -24); line(ctx, 25, -20, 32, -18);
  // eyes
  eye(ctx, 13, -31, 2.6);
  eye(ctx, 21, -30, 2.3);
  // big buck teeth
  ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = OUT; ctx.lineWidth = 1;
  rr(ctx, 22, -19, 3.6, 4.6, 1); ctx.fill(); ctx.stroke();
  rr(ctx, 25.8, -19, 3.6, 4.6, 1); ctx.fill(); ctx.stroke();
  // cheek patch
  ctx.fillStyle = 'rgba(255,170,150,0.45)'; ell(ctx, 10.5, -25, 2.8, 1.7); ctx.fill();

  // head sprout
  const sway = Math.sin(t * 1.1) * 2;
  ctx.strokeStyle = '#4f9a4a'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(14, -40); ctx.quadraticCurveTo(14, -47, 16 + sway, -51); ctx.stroke();
  leafShape(ctx, 15, -46, 10, 4.5, -0.5 + sway * 0.03, c.accent);
  leafShape(ctx, 15, -45, 9, 4, -2.6, '#5cbb57');
  ctx.fillStyle = '#ffe27a'; circ(ctx, 16 + sway, -52, 2.6); ctx.fill();

  // big digging claw (front)
  ctx.fillStyle = shade(c.main, 0.06); ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
  ell(ctx, 17, -11, 7.5, 5.5, 0.25); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff0d2'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.1;
  poly(ctx, [[19, -8], [26, -9], [21, -4]]); ctx.fill(); ctx.stroke();
  poly(ctx, [[21, -5.5], [28, -4], [22, 0]]); ctx.fill(); ctx.stroke();
  poly(ctx, [[17, -6], [21, 1], [16, -1]]); ctx.fill(); ctx.stroke();
  ctx.restore();
}

const DRAW = {
  flarepup: drawFlarepup, aquafin: drawAquafin, mossling: drawMossling, pebblit: drawPebblit,
  thornex: drawThornex, sparkit: drawSparkit, frostwing: drawFrostwing, lumibloom: drawLumibloom,
  glimmer: drawGlimmer, driftle: drawDriftle, terrabok: drawTerrabok,
};

export function drawCreatureAt(ctx, x, y, speciesId, time = 0, opts = {}) {
  const sp = SPECIES[speciesId];
  if (!sp) return;
  const dir = opts.dir || 1;
  const scale = opts.scale || (opts.radius ? opts.radius / 21.5 : 1);
  const alpha = !!opts.alpha;
  const phase = opts.phase || 0;

  // shadow
  shadow(ctx, x, y + 1, (sp.floating ? 15 : 19) * scale, (sp.floating ? 6 : 8) * scale, 0.26);

  // alpha aura
  if (alpha) {
    const pulse = 0.55 + Math.sin(time * 3.2) * 0.2;
    ctx.save();
    const g = ctx.createRadialGradient(x, y, 6 * scale, x, y, 42 * scale);
    g.addColorStop(0, `rgba(255,196,80,${0.35 * pulse})`);
    g.addColorStop(0.7, `rgba(255,120,50,${0.14 * pulse})`);
    g.addColorStop(1, 'rgba(255,120,50,0)');
    ctx.fillStyle = g; ell(ctx, x, y, 44 * scale, 20 * scale); ctx.fill();
    ctx.strokeStyle = `rgba(255,214,110,${0.55 * pulse})`; ctx.lineWidth = 2;
    ctx.setLineDash([7, 7]); ctx.lineDashOffset = -time * 26 * scale;
    ell(ctx, x, y, 31 * scale, 13 * scale); ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x, y);
  if (opts.shrink !== undefined) ctx.scale(opts.shrink, opts.shrink);
  if (sp.floating) {
    const hov = -7 + Math.sin(time * 2.6 + phase) * 3;
    ctx.translate(0, hov);
  }
  ctx.scale(dir * scale, scale);
  (DRAW[speciesId] || drawFlarepup)(ctx, time * 3 + phase, opts);
  ctx.restore();

  // hit flash
  if (opts.hitFlash > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.65, opts.hitFlash * 4);
    ctx.fillStyle = '#ffffff';
    ell(ctx, x, y - 28 * scale, 24 * scale, 28 * scale); ctx.fill();
    ctx.restore();
  }

  // alpha crown
  if (alpha) {
    const hy = y - (sp.floating ? 62 : 60) * scale + Math.sin(time * 2.2) * 2;
    ctx.save();
    ctx.translate(x, hy);
    ctx.scale(scale * 0.95, scale * 0.95);
    ctx.fillStyle = '#ffd45c'; ctx.strokeStyle = '#8f5a12'; ctx.lineWidth = 1.5; ctx.lineJoin = 'round';
    poly(ctx, [[-13, 4], [-15, -8], [-7, -3], [0, -12], [7, -3], [15, -8], [13, 4]]); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff8a3c'; circ(ctx, 0, -1, 2.2); ctx.fill();
    ctx.fillStyle = '#7fe3ff'; circ(ctx, -8, 1, 1.7); ctx.fill(); circ(ctx, 8, 1, 1.7); ctx.fill();
    ctx.restore();
  }
}

// Draw a crisp creature portrait into a small canvas (for HUD / Palbox)
export function drawCreaturePortrait(canvas, speciesId, opts = {}) {
  const sp = SPECIES[speciesId];
  if (!sp) return;
  const size = opts.size || 64;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = size * dpr; canvas.height = size * dpr;
  if (canvas.style) { canvas.style.width = size + 'px'; canvas.style.height = size + 'px'; }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // background pond
  const c = sp.colors;
  const g = ctx.createRadialGradient(size * 0.5, size * 0.42, 2, size * 0.5, size * 0.52, size * 0.72);
  g.addColorStop(0, rgba(c.main, 0.34));
  g.addColorStop(0.65, rgba(c.dark, 0.2));
  g.addColorStop(1, 'rgba(8,22,20,0.05)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); ctx.fill();
  // ground line
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath(); ctx.ellipse(size / 2, size * 0.88, size * 0.26, size * 0.055, 0, 0, Math.PI * 2); ctx.fill();
  const scale = (opts.scale || 1) * size / 78;
  drawCreatureAt(ctx, size * 0.5, size * (sp.floating ? 0.86 : 0.9), speciesId, opts.time || 0, {
    scale, dir: opts.dir || 1, alpha: !!opts.alpha, phase: opts.phase || 0,
  });
}
