// World objects: resource nodes, player-built stations and ancient spires.
import { NODE_DEFS, SPECIES } from './data.js';
import {
  OUT, shadow, rr, ell, circ, poly, line, flame, sparkle, leafShape, shade, rgba,
} from './art_util.js';

// ===========================================================================
// Resource nodes
// ===========================================================================
function drawCanopy(ctx, circles, colors, seed, time) {
  // circles: [x, y, r, colorIndex]
  const [dark, mid, light, hi] = colors;
  const pick = i => [dark, mid, light, hi][i] || mid;
  // bottom shade pass
  ctx.fillStyle = 'rgba(20,52,34,0.3)';
  for (const [x, y, r] of circles) { circ(ctx, x + 3, y + 6, r); ctx.fill(); }
  for (const [x, y, r, ci] of circles) { ctx.fillStyle = pick(ci); circ(ctx, x, y, r); ctx.fill(); }
  // leaf highlights
  ctx.fillStyle = 'rgba(255,255,230,0.13)';
  for (let i = 0; i < 9; i++) {
    const a = (seed * 13 + i * 47) % 360 * Math.PI / 180;
    const rr2 = 8 + ((seed * 7 + i * 29) % 20);
    const px = Math.cos(a) * rr2 * 0.9, py = -64 + Math.sin(a) * rr2 * 0.65 - 10;
    ctx.beginPath(); ctx.ellipse(px, py, 5, 2.6, a, 0, Math.PI * 2); ctx.fill();
  }
}

function drawTree(ctx, node, time) {
  const v = node.variant;
  const seed = node.seed || 1;
  const sway = Math.sin(time * 1.15 + seed * 0.37) * 2.2;
  const isPine = v === 'pine';
  const isPalm = v === 'palm';
  const isDead = v === 'dead';

  shadow(ctx, 2, 2, isPine ? 24 : isPalm ? 22 : 30, 10, 0.26);

  if (isPine) {
    // trunk
    ctx.fillStyle = '#7a5236'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.4;
    rr(ctx, -5, -24, 10, 25, 3); ctx.fill(); ctx.stroke();
    ctx.translate(sway * 0.5, 0);
    const tiers = [
      { y: -16, w: 31, h: 30, c: '#2c6849' },
      { y: -36, w: 26, h: 30, c: '#357956' },
      { y: -55, w: 21, h: 28, c: '#408a60' },
      { y: -73, w: 14, h: 27, c: '#4b9869' },
    ];
    for (const t of tiers) {
      ctx.fillStyle = t.c; ctx.strokeStyle = OUT; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, t.y - t.h);
      ctx.quadraticCurveTo(t.w * 0.35, t.y - t.h * 0.4, t.w, t.y);
      ctx.quadraticCurveTo(t.w * 0.5, t.y + 4, 0, t.y + 2);
      ctx.quadraticCurveTo(-t.w * 0.5, t.y + 4, -t.w, t.y);
      ctx.quadraticCurveTo(-t.w * 0.35, t.y - t.h * 0.4, 0, t.y - t.h);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.beginPath(); ctx.moveTo(0, t.y - t.h + 4); ctx.quadraticCurveTo(-t.w * 0.3, t.y - t.h * 0.45, -t.w * 0.72, t.y - 4); ctx.quadraticCurveTo(-t.w * 0.25, t.y - t.h * 0.4, 0, t.y - t.h + 4); ctx.fill();
    }
    // snow caps
    ctx.fillStyle = '#f4fbff';
    for (const [sx, sy, sw] of [[-8, -44, 15], [7, -62, 12], [-4, -80, 10], [4, -95, 6]]) {
      ctx.beginPath(); ctx.moveTo(sx, sy - 10); ctx.quadraticCurveTo(sx - sw * 0.5, sy, sx - sw, sy + 1); ctx.quadraticCurveTo(sx, sy + 5, sx + sw, sy); ctx.quadraticCurveTo(sx + sw * 0.4, sy - 4, sx, sy - 10); ctx.fill();
    }
    ctx.translate(-sway * 0.5, 0);
  } else if (isPalm) {
    // curved trunk
    ctx.strokeStyle = '#9a6a3d'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -2); ctx.quadraticCurveTo(-8, -34, 5, -66); ctx.stroke();
    ctx.strokeStyle = '#bd8850'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-1, -2); ctx.quadraticCurveTo(-9, -34, 4, -66); ctx.stroke();
    ctx.strokeStyle = 'rgba(90,55,28,0.55)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 6; i++) {
      const p = i / 6;
      const tx = (1 - p) * (1 - p) * 0 + 2 * (1 - p) * p * (-8) + p * p * 5;
      const ty = (1 - p) * (1 - p) * -2 + 2 * (1 - p) * p * -34 + p * p * -66;
      ctx.beginPath(); ctx.moveTo(tx - 5, ty); ctx.quadraticCurveTo(tx, ty + 2, tx + 5, ty - 1); ctx.stroke();
    }
    ctx.translate(sway, 0);
    // fronds
    const baseX = 5, baseY = -66;
    const fronds = [[-2.95, 40, 17], [-2.5, 44, 18], [-1.95, 42, 16], [-1.2, 44, 18], [-0.65, 42, 16], [-0.15, 40, 16], [0.35, 34, 13]];
    for (let i = 0; i < fronds.length; i++) {
      const [rot, len, wid] = fronds[i];
      const swayL = Math.sin(time * 1.4 + i + seed) * 0.05;
      ctx.save(); ctx.translate(baseX, baseY); ctx.rotate(rot + swayL);
      ctx.fillStyle = i % 2 ? '#3f9460' : '#4fa96a';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.45, -wid, len, wid * 0.55);
      ctx.quadraticCurveTo(len * 0.5, wid * 0.15, 0, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(22,74,52,0.5)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(2, 0); ctx.quadraticCurveTo(len * 0.5, -wid * 0.25, len - 2, wid * 0.5); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#7a4b2a'; circ(ctx, baseX - 4, baseY + 5, 4.2); ctx.fill(); circ(ctx, baseX + 4, baseY + 6, 4); ctx.fill();
    ctx.translate(-sway, 0);
  } else if (isDead) {
    ctx.strokeStyle = '#6c625a'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-2, -26); ctx.lineTo(2, -50); ctx.stroke();
    ctx.strokeStyle = '#847a70'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-1, -2); ctx.lineTo(-3, -26); ctx.lineTo(1, -50); ctx.stroke();
    ctx.strokeStyle = '#6c625a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, -28); ctx.quadraticCurveTo(-16, -36, -24 + sway, -54); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -36); ctx.quadraticCurveTo(14, -44, 22 + sway, -62); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-2, -48); ctx.quadraticCurveTo(-10, -58, -10 + sway, -72); ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-19 + sway, -46); ctx.quadraticCurveTo(-26, -50, -30 + sway, -60); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(18 + sway, -56); ctx.quadraticCurveTo(26, -58, 30 + sway, -68); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(2, -50); ctx.quadraticCurveTo(8, -60, 6 + sway, -74); ctx.stroke();
    ctx.fillStyle = '#3a3532'; ell(ctx, 0, -5, 16, 5); ctx.fill();
  } else {
    // oak / autumn / swamp
    const trunkCol = v === 'swamp' ? '#584432' : '#8a5a36';
    ctx.fillStyle = trunkCol; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-11, 2); ctx.quadraticCurveTo(-6, -4, -6, -14);
    ctx.lineTo(-5, -46); ctx.lineTo(5, -46); ctx.lineTo(7, -14);
    ctx.quadraticCurveTo(8, -4, 13, 2); ctx.quadraticCurveTo(4, 0, 0, -2); ctx.quadraticCurveTo(-5, 0, -11, 2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = shade(trunkCol, 0.18);
    ctx.beginPath(); ctx.moveTo(-4, -44); ctx.lineTo(-1, -44); ctx.lineTo(-2, -8); ctx.lineTo(-6, -5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(50,30,16,0.4)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(2, -14); ctx.quadraticCurveTo(3, -24, 1, -34); ctx.moveTo(-3, -20); ctx.quadraticCurveTo(-2, -28, -3, -36); ctx.stroke();
    ctx.fillStyle = shade(trunkCol, -0.25); ell(ctx, 2, -22, 2.2, 3.4); ctx.fill();

    // canopy
    ctx.save(); ctx.translate(sway, 0);
    const circuls = v === 'autumn'
      ? [[-18, -62, 24, 0], [17, -64, 25, 0], [0, -79, 26, 0], [-9, -56, 23, 1], [12, -56, 22, 1], [-20, -72, 15, 2], [2, -87, 17, 2], [18, -78, 13, 2], [-8, -67, 13, 3], [9, -71, 10, 3]]
      : v === 'swamp'
        ? [[-19, -60, 24, 0], [16, -62, 25, 0], [0, -76, 25, 0], [-8, -55, 22, 1], [12, -54, 21, 1], [-17, -70, 14, 2], [0, -84, 15, 2], [16, -74, 11, 2], [-5, -66, 11, 3], [7, -68, 9, 3]]
        : [[-19, -62, 24, 0], [16, -64, 25, 0], [0, -80, 26, 0], [-9, -57, 23, 1], [12, -57, 22, 1], [-19, -74, 15, 2], [1, -89, 16, 2], [18, -79, 12, 2], [-7, -69, 13, 3], [9, -72, 10, 3]];
    const cols = v === 'autumn'
      ? ['#9c3f27', '#c75a2b', '#e98a38', '#ffc35a']
      : v === 'swamp'
        ? ['#245a45', '#316b4d', '#447f58', '#6c9c6a']
        : ['#2e7740', '#3e9149', '#58aa55', '#84c965'];
    drawCanopy(ctx, circuls, cols, seed, time);
    if (v === 'autumn') {
      for (let i = 0; i < 4; i++) {
        const px = -26 + ((seed * 3 + i * 37) % 52), py = -52 - ((seed + i * 13) % 28);
        ctx.fillStyle = '#ffd76a'; circ(ctx, px, py, 2.4); ctx.fill();
      }
    }
    if (v === 'swamp') {
      // hanging moss
      ctx.strokeStyle = 'rgba(150,190,130,0.65)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const px = -27 + i * 11 + ((seed + i * 5) % 4), len = 12 + ((seed * 3 + i * 11) % 16);
        ctx.beginPath(); ctx.moveTo(px, -46); ctx.quadraticCurveTo(px + 2, -46 + len * 0.5, px + Math.sin(time * 1.2 + i) * 2, -46 + len); ctx.stroke();
      }
      // glowing shroom at base
      ctx.fillStyle = '#d7f3e5'; rr(ctx, -16, -7, 2.6, 6, 1); ctx.fill();
      ctx.fillStyle = '#8fe6c0'; ell(ctx, -14.7, -8, 4.5, 2.8); ctx.fill();
      ctx.fillStyle = '#eafff5'; circ(ctx, -15.6, -8.7, 1); ctx.fill();
    } else if (v !== 'autumn') {
      // tiny blossoms in canopy
      for (let i = 0; i < 4; i++) {
        const px = -24 + ((seed + i * 41) % 48), py = -58 - ((seed * 5 + i * 17) % 30);
        ctx.fillStyle = i % 2 ? '#fff3c8' : '#ffd0dc'; circ(ctx, px, py, 2); ctx.fill();
      }
    }
    ctx.restore();
  }
  if (node.hitFlash > 0) {
    ctx.globalAlpha = Math.min(0.5, node.hitFlash * 2.4);
    ctx.fillStyle = '#ffffff';
    ell(ctx, 0, isPine ? -52 : -64, isPine ? 24 : 30, isPine ? 34 : 28); ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawJaggedRock(ctx, pts, fill, light, dark) {
  ctx.fillStyle = fill; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
  poly(ctx, pts); ctx.fill(); ctx.stroke();
  if (light) { ctx.fillStyle = light; poly(ctx, [pts[0], pts[1], pts[2], [pts[2][0] - 8, pts[2][1] + 9], [pts[0][0] + 8, pts[0][1] - 4]]); ctx.fill(); }
  if (dark) { ctx.fillStyle = dark; poly(ctx, [pts[2], pts[3], pts[4], pts[5] || pts[4], [pts[2][0] - 4, pts[2][1] + 8]]); ctx.fill(); }
}

function drawRockNode(ctx, node, time) {
  const seed = node.seed || 1;
  const kind = node.kind;
  shadow(ctx, 2, 2, 26, 10, 0.28);
  let pts;
  if (node.variant === 'rock2') pts = [[-23, -4], [-20, -22], [-8, -33], [7, -34], [21, -24], [24, -8], [12, -1], [-8, -1]];
  else pts = [[-22, -3], [-25, -16], [-16, -30], [-2, -37], [13, -33], [24, -19], [21, -5], [8, 1], [-9, 0]];

  if (kind === 'rock') {
    const base = '#9da3a5';
    drawJaggedRock(ctx, pts, base, '#cbd1d1', '#7e878a');
    ctx.strokeStyle = 'rgba(50,56,58,0.45)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-2, -30); ctx.lineTo(2, -22); ctx.lineTo(-1, -16); ctx.lineTo(4, -9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, -28); ctx.lineTo(13, -20); ctx.lineTo(10, -14); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ell(ctx, -8, -27, 6, 3, -0.6); ctx.fill();
  } else if (kind === 'ore') {
    drawJaggedRock(ctx, pts, '#777b86', '#a5aab6', '#5a5e69');
    const nug = [[-13, -20, 4.2], [2, -25, 3.6], [12, -16, 4], [-3, -11, 3.4], [-17, -9, 2.8], [6, -7, 2.6]];
    for (let i = 0; i < nug.length; i++) {
      const [nx, ny, nr] = nug[i];
      ctx.fillStyle = i % 2 ? '#ffb453' : '#ffcf6a';
      ctx.strokeStyle = 'rgba(84,46,12,0.55)'; ctx.lineWidth = 1.1;
      poly(ctx, [[nx - nr, ny], [nx - nr * 0.2, ny - nr], [nx + nr, ny - nr * 0.3], [nx + nr * 0.6, ny + nr * 0.8], [nx - nr * 0.5, ny + nr * 0.7]]); ctx.fill(); ctx.stroke();
    }
    sparkle(ctx, 2, -25, 2.5 + Math.sin(time * 3 + seed) * 1.2, '#fff4c8', 0.85);
  } else if (kind === 'coal') {
    drawJaggedRock(ctx, pts, '#4b4d57', '#6b6e7c', '#34363f');
    const chunks = [[-12, -18, 5], [2, -24, 4.2], [11, -13, 4.6], [-4, -8, 3.8], [-18, -7, 2.8]];
    for (const [nx, ny, nr] of chunks) {
      ctx.fillStyle = '#24252d'; ctx.strokeStyle = 'rgba(140,150,170,0.35)'; ctx.lineWidth = 1;
      poly(ctx, [[nx - nr, ny], [nx - nr * 0.2, ny - nr], [nx + nr, ny - nr * 0.2], [nx + nr * 0.5, ny + nr], [nx - nr * 0.6, ny + nr * 0.7]]); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ell(ctx, nx - 1, ny - 1.5, nr * 0.4, nr * 0.22, -0.5); ctx.fill();
    }
    if (Math.sin(time * 2 + seed) > 0.4) {
      ctx.fillStyle = '#ff8a3c'; circ(ctx, -4, -8, 1.8); ctx.fill(); circ(ctx, 11, -13, 1.4); ctx.fill();
    }
  } else if (kind === 'crystal') {
    drawJaggedRock(ctx, pts.map(([x, y]) => [x * 0.92, y + 4]), '#6e7680', '#98a0aa', '#545b64');
    const pulse = 0.65 + Math.sin(time * 2.2 + seed) * 0.25;
    ctx.save();
    const g = ctx.createRadialGradient(0, -34, 4, 0, -34, 44);
    g.addColorStop(0, `rgba(120,225,255,${0.3 * pulse})`); g.addColorStop(1, 'rgba(120,225,255,0)');
    ctx.fillStyle = g; circ(ctx, 0, -34, 44); ctx.fill();
    const crystals = [
      { x: -14, y: -8, w: 11, h: 26, rot: -0.32, c1: '#4fbfe8', c2: '#b8f3ff' },
      { x: 14, y: -8, w: 11, h: 30, rot: 0.3, c1: '#6a8ff0', c2: '#c9d6ff' },
      { x: 0, y: -6, w: 14, h: 42, rot: 0.02, c1: '#56cdf0', c2: '#d4f9ff' },
    ];
    for (const cr of crystals) {
      ctx.save(); ctx.translate(cr.x, cr.y); ctx.rotate(cr.rot);
      ctx.fillStyle = cr.c1; ctx.strokeStyle = 'rgba(20,64,92,0.55)'; ctx.lineWidth = 1.3;
      poly(ctx, [[0, -cr.h], [cr.w * 0.62, -cr.h * 0.72], [cr.w * 0.5, 0], [-cr.w * 0.5, 0], [-cr.w * 0.62, -cr.h * 0.72]]); ctx.fill(); ctx.stroke();
      ctx.fillStyle = cr.c2;
      poly(ctx, [[0, -cr.h], [-cr.w * 0.62, -cr.h * 0.72], [-cr.w * 0.25, -cr.h * 0.18], [0, -cr.h * 0.2]]); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    sparkle(ctx, -4, -46, 3 + Math.sin(time * 3 + seed) * 1.4, '#e8fcff', 0.9);
    sparkle(ctx, 20, -26, 2.2, '#e8fcff', 0.55 + Math.sin(time * 2.4 + 1) * 0.3);
  }
  if (node.hitFlash > 0) {
    ctx.globalAlpha = Math.min(0.55, node.hitFlash * 2.6);
    ctx.fillStyle = '#ffffff'; ell(ctx, 0, -18, 26, 20); ctx.fill(); ctx.globalAlpha = 1;
  }
}

function drawBush(ctx, node, time) {
  const seed = node.seed || 1;
  const sway = Math.sin(time * 1.8 + seed * 0.6) * 1.4;
  shadow(ctx, 0, 2, 22, 8, 0.22);
  if (node.kind === 'fiber') {
    // tall swaying blades with fluffy seed heads
    const blades = [[-16, -6, -22, -36, '#4f9f4a'], [-9, -6, -12, -40, '#6cbf58'], [-2, -6, 0, -44, '#8fdb6a'], [5, -6, 12, -40, '#6cbf58'], [12, -6, 21, -33, '#4f9f4a'], [18, -6, 27, -24, '#7dd065']];
    for (let i = 0; i < blades.length; i++) {
      const [x0, y0, x1, y1, col] = blades[i];
      ctx.strokeStyle = col; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + (x1 - x0) * 0.25, (y0 + y1) / 2, x1 + sway, y1); ctx.stroke();
      ctx.fillStyle = i % 2 ? '#f2e2a6' : '#e7cf8a';
      ell(ctx, x1 + sway, y1 - 3, 3.4, 6.5, (x1 - x0) * 0.025); ctx.fill();
    }
    // low leaves
    ctx.fillStyle = '#3f8f43';
    leafShape(ctx, -5, -2, 16, 5, -2.7, '#3f8f43');
    leafShape(ctx, 5, -2, 16, 5, -0.45, '#3f8f43');
    leafShape(ctx, 0, -2, 14, 4.5, -1.5, '#57ae50');
  } else {
    // berry bush
    ctx.fillStyle = '#2f6f45';
    for (const [x, y, r] of [[-12, -15, 13], [11, -15, 13], [0, -23, 15], [-1, -11, 13]]) { circ(ctx, x, y, r); ctx.fill(); }
    ctx.fillStyle = '#3f8e52';
    for (const [x, y, r] of [[-11, -19, 10], [9, -20, 10], [0, -29, 11], [-3, -12, 10]]) { circ(ctx, x, y, r); ctx.fill(); }
    ctx.fillStyle = '#5fb262';
    for (const [x, y, r] of [[-12, -24, 5], [2, -32, 6], [12, -24, 4.5]]) { circ(ctx, x, y, r); ctx.fill(); }
    // leaf sprigs
    leafShape(ctx, 12, -22, 11, 4, -0.6 + sway * 0.02, '#8fd47c');
    leafShape(ctx, -15, -18, 10, 3.6, -2.3, '#6cc468');
    // berries
    const berries = [[-13, -12], [-4, -19], [5, -12], [13, -19], [0, -30], [9, -28], [-10, -26], [17, -11]];
    for (let i = 0; i < berries.length; i++) {
      const [bx, by] = berries[i];
      ctx.fillStyle = '#d9344f'; circ(ctx, bx, by, 3.4); ctx.fill();
      ctx.fillStyle = '#ff6478'; circ(ctx, bx - 0.6, by - 0.8, 2.3); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.8)'; circ(ctx, bx - 1.2, by - 1.5, 0.9); ctx.fill();
    }
    // little white blossom
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; ctx.fillStyle = '#fff6dd'; circ(ctx, -18 + Math.cos(a) * 2.4, -28 + Math.sin(a) * 2.4, 1.7); ctx.fill(); }
    ctx.fillStyle = '#ffd15c'; circ(ctx, -18, -28, 1.4); ctx.fill();
  }
  if (node.hitFlash > 0) {
    ctx.globalAlpha = Math.min(0.5, node.hitFlash * 2.4);
    ctx.fillStyle = '#ffffff'; ell(ctx, 0, -18, 22, 20); ctx.fill(); ctx.globalAlpha = 1;
  }
}

function drawChest(ctx, node, time) {
  shadow(ctx, 0, 2, 25, 9, 0.28);
  if (!node.opened) {
    const pulse = 0.4 + Math.sin(time * 2.4 + (node.seed || 0)) * 0.2;
    const g = ctx.createRadialGradient(0, -16, 4, 0, -16, 40);
    g.addColorStop(0, `rgba(255,214,110,${0.25 * pulse})`); g.addColorStop(1, 'rgba(255,214,110,0)');
    ctx.fillStyle = g; circ(ctx, 0, -16, 40); ctx.fill();
  }
  // base
  ctx.fillStyle = '#8a5a36'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  rr(ctx, -21, -20, 42, 21, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#a56c3d'; rr(ctx, -18, -18, 36, 8, 2); ctx.fill();
  // bands
  ctx.fillStyle = '#d9b25c';
  rr(ctx, -17, -20, 5, 21, 1.5); ctx.fill(); rr(ctx, 12, -20, 5, 21, 1.5); ctx.fill();
  // lid
  if (node.opened) {
    ctx.save(); ctx.translate(-21, -20); ctx.rotate(-0.95);
    ctx.fillStyle = '#8a5a36'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
    rr(ctx, 0, -15, 42, 16, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d9b25c'; rr(ctx, 4, -15, 5, 16, 1.5); ctx.fill(); rr(ctx, 33, -15, 5, 16, 1.5); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#1f2a2a'; ell(ctx, 0, -19, 17, 4); ctx.fill();
  } else {
    ctx.fillStyle = '#a56c3d'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-22, -20); ctx.quadraticCurveTo(-22, -38, 0, -39); ctx.quadraticCurveTo(22, -38, 22, -20); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(60,35,18,0.5)'; ctx.lineWidth = 1.3;
    line(ctx, -10, -36, -10, -20); line(ctx, 10, -36, 10, -20);
    ctx.fillStyle = '#d9b25c'; rr(ctx, -17, -38, 5, 19, 1.5); ctx.fill(); rr(ctx, 12, -38, 5, 19, 1.5); ctx.fill();
    ctx.fillStyle = '#ffd76a'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.2;
    rr(ctx, -4, -24, 8, 9, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#6b4326'; circ(ctx, 0, -20.5, 1.5); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; sparkle(ctx, 17, -34, 2.5 + Math.sin(time * 3) * 1, '#fff0b8', 0.85);
  }
  if (node.opened) {
    ctx.fillStyle = 'rgba(20,30,30,0.5)'; ctx.font = '600 9px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('EMPTY', 0, 0);
  }
}

export function drawNode(ctx, node, time = 0) {
  if (node.dead) return;
  ctx.save();
  const shake = node.shake > 0 ? Math.sin(time * 74 + (node.seed || 1)) * node.shake : 0;
  ctx.translate(node.x + shake, node.y);
  const sc = node.kind === 'tree' || node.kind === 'rock' || node.kind === 'ore' || node.kind === 'coal' || node.kind === 'crystal' || node.kind === 'chest' ? (node.scale || 1) : 1;
  ctx.scale(sc, sc);
  if (node.kind === 'tree') drawTree(ctx, node, time);
  else if (node.kind === 'rock' || node.kind === 'ore' || node.kind === 'coal' || node.kind === 'crystal') drawRockNode(ctx, node, time);
  else if (node.kind === 'fiber' || node.kind === 'berry') drawBush(ctx, node, time);
  else if (node.kind === 'chest') drawChest(ctx, node, time);
  ctx.restore();
}

// ===========================================================================
// Player-built structures
// ===========================================================================
function drawCampfire(ctx, time) {
  shadow(ctx, 0, 2, 34, 12, 0.26);
  // glow
  const g = ctx.createRadialGradient(0, -26, 4, 0, -26, 74);
  g.addColorStop(0, 'rgba(255,170,70,0.3)'); g.addColorStop(0.55, 'rgba(255,120,40,0.1)'); g.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = g; circ(ctx, 0, -26, 74); ctx.fill();
  // log
  ctx.strokeStyle = '#6b4326'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-20, -7); ctx.lineTo(20, -15); ctx.stroke();
  ctx.strokeStyle = '#8a5a36'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-20, -7); ctx.lineTo(20, -15); ctx.stroke();
  ctx.strokeStyle = '#6b4326'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(-18, -15); ctx.lineTo(18, -6); ctx.stroke();
  // stone ring
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    const sx = Math.cos(a) * 25, sy = 2 + Math.sin(a) * 9;
    ctx.fillStyle = i % 2 ? '#8c9296' : '#a5abae'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.3;
    ell(ctx, sx, sy, 7, 4.6, a * 0.3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ell(ctx, sx - 1.5, sy - 1.3, 3, 1.4, a * 0.3); ctx.fill();
  }
  // flames
  flame(ctx, 0, -8, 16, 38, '#ff7a2e', '#ffd45c', time, 0.5);
  flame(ctx, -10, -8, 11, 26, '#ff8a3c', '#ffe27a', time, 2.1);
  flame(ctx, 11, -8, 12, 28, '#f2622a', '#ffc94a', time, 4.2);
  // embers
  for (let i = 0; i < 5; i++) {
    const ph = (time * (0.5 + i * 0.08) + i * 0.31) % 1;
    const ex = Math.sin(time * 2 + i * 2.2) * (6 + i * 2);
    const ey = -20 - ph * 42;
    ctx.fillStyle = `rgba(255,210,110,${(1 - ph) * 0.9})`;
    circ(ctx, ex, ey, 1.8 - ph); ctx.fill();
  }
}

function drawPlantation(ctx, time, s) {
  shadow(ctx, 0, 3, 42, 14, 0.24);
  ctx.fillStyle = '#855a39'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  rr(ctx, -40, -19, 80, 25, 9); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#6e472c'; rr(ctx, -35, -14, 70, 14, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(50,30,18,0.45)'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-31, -8 + i * 5); ctx.quadraticCurveTo(0, -11 + i * 5, 31, -8 + i * 5); ctx.stroke(); }
  // fence posts
  for (const fx of [-37, 37]) {
    ctx.fillStyle = '#b98a58'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.2;
    rr(ctx, fx - 3, -36, 6, 22, 2); ctx.fill(); ctx.stroke();
  }
  if (s && s.unlocked === false) return;
  // crops in rows
  const rows = [[-24, -11, 0.9], [-10, -14, 1.05], [5, -15, 1.1], [19, -12, 0.95], [29, -9, 0.8]];
  const sway = Math.sin(time * 1.7) * 0.06;
  for (let i = 0; i < rows.length; i++) {
    const [px, py, sc] = rows[i];
    ctx.save(); ctx.translate(px, py - 4); ctx.scale(sc, sc);
    ctx.strokeStyle = '#478c43'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-1, -7, sway * 12, -13); ctx.stroke();
    leafShape(ctx, 0, -5, 10, 3.6, -0.55 + sway, '#6fcf62');
    leafShape(ctx, 0, -5, 10, 3.6, -2.55 - sway, '#55b455');
    ctx.fillStyle = '#e03c55'; circ(ctx, 7 + sway * 6, -4, 2.8); ctx.fill();
    ctx.fillStyle = '#ff7385'; circ(ctx, 6.4 + sway * 6, -4.8, 1.6); ctx.fill();
    ctx.fillStyle = '#f0a04a'; circ(ctx, -8, -8, 2.1); ctx.fill();
    ctx.restore();
  }
  // wooden sign
  ctx.fillStyle = '#b98a58'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.2;
  rr(ctx, -45, -36, 9, 18, 2); ctx.fill(); ctx.stroke();
  leafShape(ctx, -40, -34, 12, 4.5, 0.4, '#7ed36a');
}

function drawQuarry(ctx, time) {
  shadow(ctx, 0, 3, 40, 14, 0.24);
  // pit rim
  ctx.fillStyle = '#6d5a48'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
  ell(ctx, 0, -2, 39, 15); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#8a8378'; ell(ctx, 0, -4, 33, 11); ctx.fill();
  // stacked blocks
  const block = (x, y, w, h, c1, c2) => {
    ctx.fillStyle = c1; ctx.strokeStyle = OUT; ctx.lineWidth = 1.3;
    rr(ctx, x, y, w, h, 2.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c2; rr(ctx, x + 2, y + 2, w - 4, h * 0.38, 1.5); ctx.fill();
  };
  block(-31, -18, 25, 15, '#a7adb0', '#cdd3d3');
  block(-4, -15, 25, 15, '#9299a0', '#b8c0c3');
  block(-20, -32, 24, 15, '#b3b9ba', '#dde2e2');
  block(12, -28, 20, 13, '#9da3a8', '#c5cbcd');
  // wooden gantry
  ctx.strokeStyle = '#7a5236'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(22, -4); ctx.lineTo(22, -60); ctx.stroke();
  ctx.strokeStyle = '#a56c3d'; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(22, -4); ctx.lineTo(22, -60); ctx.moveTo(22, -56); ctx.lineTo(-2, -56); ctx.moveTo(22, -42); ctx.lineTo(7, -56); ctx.stroke();
  // rope + hanging block
  ctx.strokeStyle = '#e0c896'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-2, -56); ctx.lineTo(-2, -33 + Math.sin(time * 1.2) * 1.5); ctx.stroke();
  block(-13, -34 + Math.sin(time * 1.2) * 1.5, 22, 15, '#b9bfc1', '#e2e7e7');
  // pickaxe leaning
  ctx.strokeStyle = '#8a5a36'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-34, -18); ctx.lineTo(-23, -42); ctx.stroke();
  ctx.strokeStyle = '#cfd6da'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-33, -42); ctx.quadraticCurveTo(-24, -48, -15, -40); ctx.stroke();
  // sparkle
  const tw = Math.sin(time * 3.5) * 0.5 + 0.5;
  if (tw > 0.4) sparkle(ctx, 2, -36, 2.6 * tw, '#fff4c8', 0.8);
}

function drawSawmill(ctx, time) {
  shadow(ctx, 0, 3, 42, 14, 0.24);
  // platform
  ctx.fillStyle = '#855a39'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
  rr(ctx, -40, -12, 80, 14, 3); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#a56c3d'; rr(ctx, -37, -14, 74, 6, 2); ctx.fill();
  // posts
  for (const px of [-31, 27]) {
    ctx.fillStyle = '#7a5236'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.4;
    rr(ctx, px - 4, -46, 8, 35, 2); ctx.fill(); ctx.stroke();
  }
  // roof beam
  ctx.fillStyle = '#b98a58'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.4;
  rr(ctx, -37, -50, 74, 7, 2.5); ctx.fill(); ctx.stroke();
  // log on table
  ctx.fillStyle = '#8a5a36'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
  rr(ctx, -26, -24, 40, 12, 5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e0b47c'; ell(ctx, -26, -18, 5, 6); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#b98a58'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(-26, -18, 2.5, 0, Math.PI * 1.6); ctx.stroke();
  // saw blade
  const rot = time * 5.5;
  ctx.save(); ctx.translate(10, -35); ctx.rotate(rot);
  ctx.fillStyle = '#c8d0d9'; ctx.strokeStyle = '#5d6a78'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2;
    const r1 = 19, r2 = i % 2 ? 15.5 : 17.5;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.lineTo(Math.cos(a + 0.16) * r2, Math.sin(a + 0.16) * r2); ctx.lineTo(Math.cos(a + 0.34) * r1, Math.sin(a + 0.34) * r1); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = '#c8d0d9'; circ(ctx, 0, 0, 16); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(90,104,120,0.55)'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 1.35); ctx.stroke();
  ctx.fillStyle = '#5d6a78'; circ(ctx, 0, 0, 3.2); ctx.fill();
  ctx.restore();
  // sawdust particles
  for (let i = 0; i < 4; i++) {
    const ph = (time * 0.6 + i * 0.27) % 1;
    ctx.fillStyle = `rgba(255,228,170,${(1 - ph) * 0.8})`;
    circ(ctx, 10 - 16 + Math.sin(time * 2 + i) * 6, -22 - ph * 16, 1.4); ctx.fill();
  }
  // plank stack
  ctx.fillStyle = '#d9a366'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.2;
  rr(ctx, 22, -17, 16, 5, 1.5); ctx.fill(); ctx.stroke();
  rr(ctx, 21, -22, 16, 5, 1.5); ctx.fill(); ctx.stroke();
}

function drawArcFurnace(ctx, time) {
  shadow(ctx, 0, 3, 36, 13, 0.28);
  // body
  const body = ctx.createLinearGradient(-28, 0, 28, 0);
  body.addColorStop(0, '#7d8794'); body.addColorStop(0.5, '#5e6875'); body.addColorStop(1, '#454e5a');
  ctx.fillStyle = body; ctx.strokeStyle = OUT; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-22, -42); ctx.quadraticCurveTo(0, -52, 22, -42); ctx.lineTo(26, 0); ctx.quadraticCurveTo(0, 4, -26, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  // cap
  ctx.fillStyle = '#8e98a5'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
  rr(ctx, -25, -47, 50, 8, 3); ctx.fill(); ctx.stroke();
  // chimney
  ctx.fillStyle = '#525c68'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
  rr(ctx, 9, -64, 12, 18, 2.5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3d4550'; ell(ctx, 15, -64, 7, 2.6); ctx.fill();
  // bands
  ctx.strokeStyle = '#2f3741'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-24, -12); ctx.quadraticCurveTo(0, -8, 24, -12); ctx.moveTo(-23, -33); ctx.quadraticCurveTo(0, -29, 23, -33); ctx.stroke();
  // glowing mouth
  const glow = 0.75 + Math.sin(time * 5) * 0.2;
  const g = ctx.createRadialGradient(0, -18, 2, 0, -18, 34);
  g.addColorStop(0, `rgba(255,170,60,${0.42 * glow})`); g.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = g; circ(ctx, 0, -18, 34); ctx.fill();
  ctx.fillStyle = '#2a2b30'; ctx.strokeStyle = '#8e98a5'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-12, -7); ctx.lineTo(-12, -19); ctx.quadraticCurveTo(0, -29, 12, -19); ctx.lineTo(12, -7); ctx.closePath(); ctx.fill(); ctx.stroke();
  flame(ctx, 0, -9, 8, 18, '#ff8a3c', '#fff0a8', time, 1.2);
  flame(ctx, -5, -8, 5, 12, '#ffb13c', '#fff5c8', time, 3.3);
  flame(ctx, 5, -8, 5, 12, '#ff7a2e', '#ffe06a', time, 5.0);
  // tesla rod & arcs
  ctx.strokeStyle = '#c8d0d9'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-14, -47); ctx.lineTo(-14, -66); ctx.stroke();
  ctx.fillStyle = '#ffe05a'; ctx.strokeStyle = OUT; ctx.lineWidth = 1;
  circ(ctx, -14, -68, 5); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#fff3a8'; ctx.lineWidth = 1.8; ctx.lineJoin = 'round';
  const j = Math.sin(time * 22) * 3;
  ctx.beginPath(); ctx.moveTo(-14, -63); ctx.lineTo(-9 + j, -57); ctx.lineTo(-13, -54); ctx.lineTo(-5, -49); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-18, -64); ctx.lineTo(-23 - j, -59); ctx.lineTo(-19, -55); ctx.stroke();
  // sparks from chimney
  for (let i = 0; i < 4; i++) {
    const ph = (time * 0.5 + i * 0.25) % 1;
    ctx.fillStyle = `rgba(255,220,120,${1 - ph})`;
    circ(ctx, 15 + Math.sin(time * 2 + i * 2) * 6, -66 - ph * 24, 1.7 - ph * 0.8); ctx.fill();
  }
}

function drawCryoWell(ctx, time) {
  shadow(ctx, 0, 3, 38, 14, 0.26);
  // well body
  const body = ctx.createLinearGradient(-30, 0, 30, 0);
  body.addColorStop(0, '#8d98a7'); body.addColorStop(0.5, '#6d7887'); body.addColorStop(1, '#4e5866');
  ctx.fillStyle = body; ctx.strokeStyle = OUT; ctx.lineWidth = 1.7;
  ctx.beginPath(); ctx.moveTo(-30, -34); ctx.lineTo(-27, -6); ctx.quadraticCurveTo(0, 3, 27, -6); ctx.lineTo(30, -34); ctx.closePath(); ctx.fill(); ctx.stroke();
  // stone blocks pattern
  ctx.strokeStyle = 'rgba(40,48,58,0.4)'; ctx.lineWidth = 1.2;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-28 + i * 0.5, -22 + i * 8); ctx.quadraticCurveTo(0, -16 + i * 8, 28 - i * 0.5, -22 + i * 8); ctx.stroke(); }
  // rim
  ctx.fillStyle = '#a6b0bd'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  ell(ctx, 0, -35, 31, 10.5); ctx.fill(); ctx.stroke();
  // water
  const pulse = 0.7 + Math.sin(time * 2.5) * 0.25;
  ctx.fillStyle = '#2f9fd6'; ell(ctx, 0, -34, 25, 7.5); ctx.fill();
  const g = ctx.createRadialGradient(0, -34, 2, 0, -34, 34);
  g.addColorStop(0, `rgba(140,235,255,${0.5 * pulse})`); g.addColorStop(1, 'rgba(140,235,255,0)');
  ctx.fillStyle = g; ell(ctx, 0, -34, 36, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(230,250,255,0.8)'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.ellipse(0, -34, 11 + Math.sin(time * 2) * 3, 3, 0, 0.2, Math.PI * 1.2); ctx.stroke();
  // posts + little roof
  for (const px of [-27, 27]) {
    ctx.fillStyle = '#7a5236'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.4;
    rr(ctx, px - 4, -72, 8, 42, 2.5); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = '#a56c3d'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
  poly(ctx, [[-38, -66], [0, -86], [38, -66], [30, -60], [0, -74], [-30, -60]]); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#eef9ff';
  poly(ctx, [[-36, -67], [0, -86], [36, -67], [28, -63], [0, -76], [-28, -63]]); ctx.fill();
  // rope + bucket
  ctx.strokeStyle = '#e0c896'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(0, -70); ctx.lineTo(0, -50 + Math.sin(time * 0.9) * 2); ctx.stroke();
  ctx.fillStyle = '#8a5a36'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.2;
  rr(ctx, -6, -51 + Math.sin(time * 0.9) * 2, 12, 10, 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c8d0d9'; rr(ctx, -6, -46 + Math.sin(time * 0.9) * 2, 12, 2.4, 1); ctx.fill();
  // ice crystals
  for (const [cx2, cy2, h, rot, col] of [[-34, -4, 22, -0.3, '#8fe6ff'], [34, -5, 24, 0.3, '#a9edff'], [-25, -3, 13, -0.5, '#c8f5ff']]) {
    ctx.save(); ctx.translate(cx2, cy2); ctx.rotate(rot);
    ctx.fillStyle = col; ctx.strokeStyle = 'rgba(40,100,140,0.5)'; ctx.lineWidth = 1.2;
    poly(ctx, [[0, -h], [5, -h * 0.5], [3, 0], [-3, 0], [-5, -h * 0.5]]); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; poly(ctx, [[0, -h], [-5, -h * 0.5], [-1, -h * 0.2]]); ctx.fill();
    ctx.restore();
  }
  // mist motes
  for (let i = 0; i < 4; i++) {
    const ph = (time * 0.35 + i * 0.25) % 1;
    ctx.fillStyle = `rgba(210,248,255,${(1 - ph) * 0.7})`;
    circ(ctx, Math.sin(time + i * 2.2) * 18, -40 - ph * 28, 2 + (i % 2)); ctx.fill();
  }
}

function drawApothecary(ctx, time) {
  shadow(ctx, 0, 3, 40, 13, 0.24);
  // table
  ctx.fillStyle = '#7a5236'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.4;
  rr(ctx, -36, -10, 7, 12, 2); ctx.fill(); ctx.stroke(); rr(ctx, 29, -10, 7, 12, 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#b98a58'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  rr(ctx, -40, -24, 80, 12, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d9a366'; rr(ctx, -36, -23, 72, 4, 2); ctx.fill();
  // cauldron / flask center
  const g = ctx.createRadialGradient(-2, -40, 2, -2, -40, 32);
  g.addColorStop(0, 'rgba(255,130,190,0.35)'); g.addColorStop(1, 'rgba(255,130,190,0)');
  ctx.fillStyle = g; circ(ctx, -2, -40, 32); ctx.fill();
  ctx.fillStyle = '#e9d8f5'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-8, -44); ctx.lineTo(-3, -44); ctx.lineTo(-3, -37); ctx.quadraticCurveTo(9, -34, 9, -25); ctx.quadraticCurveTo(9, -16, -5, -16); ctx.quadraticCurveTo(-19, -16, -19, -25); ctx.quadraticCurveTo(-19, -34, -8, -37); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff6fa5';
  ctx.beginPath(); ctx.moveTo(-16, -26); ctx.quadraticCurveTo(-4, -30, 7, -26); ctx.quadraticCurveTo(7, -17, -5, -17); ctx.quadraticCurveTo(-15, -17, -16, -26); ctx.fill();
  // bubbles
  for (let i = 0; i < 3; i++) {
    const ph = (time * 0.6 + i * 0.33) % 1;
    ctx.strokeStyle = `rgba(255,180,215,${0.8 - ph * 0.6})`; ctx.lineWidth = 1.2;
    circ(ctx, -9 + i * 5, -30 - ph * 16, 2 + (i % 2)); ctx.stroke();
  }
  // cork
  ctx.fillStyle = '#b97a45'; rr(ctx, -9, -50, 7, 7, 2); ctx.fill();
  // bottles
  const bottle = (x, col, h) => {
    ctx.fillStyle = '#e3f3ef'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.2;
    rr(ctx, x - 4, -24 - h, 8, h, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col; rr(ctx, x - 3, -24 - h * 0.55, 6, h * 0.5, 2); ctx.fill();
    ctx.fillStyle = '#b97a45'; rr(ctx, x - 2, -27 - h, 4, 4, 1); ctx.fill();
  };
  bottle(17, '#7fe0b0', 13); bottle(27, '#ffd15c', 10); bottle(-28, '#8fd6ff', 12);
  // herb pole + hanging bundle
  ctx.strokeStyle = '#8a5a36'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(26, -22); ctx.lineTo(26, -56); ctx.quadraticCurveTo(22, -62, 14, -60); ctx.stroke();
  ctx.strokeStyle = '#e0c896'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(15, -60); ctx.lineTo(15 + Math.sin(time * 1.5) * 1.5, -48); ctx.stroke();
  ctx.save(); ctx.translate(15, -48); ctx.rotate(Math.sin(time * 1.5) * 0.08);
  leafShape(ctx, 0, 0, 9, 3.5, 1.2, '#6fcf62'); leafShape(ctx, 0, 0, 9, 3.5, 2.0, '#8fe27a'); leafShape(ctx, 0, 0, 9, 3.5, 2.8, '#55b455');
  ctx.fillStyle = '#c8a2ff'; circ(ctx, 1, 5, 2.2); ctx.fill();
  ctx.restore();
}

function drawRanch(ctx, time) {
  shadow(ctx, 0, 3, 44, 14, 0.24);
  // barn walls
  ctx.fillStyle = '#f0dfc0'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  rr(ctx, -28, -34, 56, 34, 3); ctx.fill(); ctx.stroke();
  // roof
  ctx.fillStyle = '#c9563f'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  poly(ctx, [[-36, -32], [0, -58], [36, -32], [30, -26], [0, -46], [-30, -26]]); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e06b4f'; poly(ctx, [[-32, -32], [0, -54], [32, -32], [27, -29], [0, -45], [-27, -29]]); ctx.fill();
  // door
  ctx.fillStyle = '#7a4a2e'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(-9, -19); ctx.quadraticCurveTo(0, -28, 9, -19); ctx.lineTo(9, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,230,190,0.3)'; ctx.lineWidth = 1.2; line(ctx, 0, -23, 0, 0); line(ctx, -8, -12, 8, -12);
  // heart sign
  ctx.fillStyle = '#ffd76a'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.1;
  rr(ctx, -8, -57, 16, 11, 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff6f8f'; ctx.beginPath(); ctx.moveTo(0, -48.2); ctx.bezierCurveTo(-6, -53, -2, -56, 0, -53); ctx.bezierCurveTo(2, -56, 6, -53, 0, -48.2); ctx.fill();
  // window
  ctx.fillStyle = '#ffe08a'; ctx.strokeStyle = '#7a4a2e'; ctx.lineWidth = 2;
  rr(ctx, 15, -24, 9, 9, 2); ctx.fill(); ctx.stroke();
  // fence
  ctx.strokeStyle = OUT; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-42, -13); ctx.lineTo(-30, -13); ctx.moveTo(-42, -8); ctx.lineTo(-30, -8); ctx.moveTo(30, -13); ctx.lineTo(44, -13); ctx.moveTo(30, -8); ctx.lineTo(44, -8); ctx.stroke();
  ctx.strokeStyle = '#d9a366'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-42, -13); ctx.lineTo(-30, -13); ctx.moveTo(-42, -8); ctx.lineTo(-30, -8); ctx.moveTo(30, -13); ctx.lineTo(44, -13); ctx.moveTo(30, -8); ctx.lineTo(44, -8); ctx.stroke();
  ctx.fillStyle = '#b98a58'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.2;
  for (const px of [-42, -31, 31, 43]) { rr(ctx, px - 2.5, -20, 5, 21, 1.5); ctx.fill(); ctx.stroke(); }
  // hay bale + egg
  ctx.fillStyle = '#e8c56a'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.3;
  rr(ctx, 16, -8, 17, 10, 3); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#b98a3d'; ctx.lineWidth = 1.2; line(ctx, 20, -7, 20, 1); line(ctx, 28, -7, 28, 1);
  ctx.fillStyle = '#fff6e4'; ell(ctx, -22, -4, 4.5, 5.5); ctx.fill(); ctx.stroke();
  // heart puff
  const ph = (time * 0.4) % 1;
  ctx.globalAlpha = (1 - ph) * 0.8; ctx.fillStyle = '#ff8fae';
  ctx.beginPath(); ctx.moveTo(24, -40 - ph * 16); ctx.bezierCurveTo(20, -44 - ph * 16, 22, -47 - ph * 16, 24, -45 - ph * 16); ctx.bezierCurveTo(26, -47 - ph * 16, 28, -44 - ph * 16, 24, -40 - ph * 16); ctx.fill();
  ctx.globalAlpha = 1;
}

export function drawStructure(ctx, s, time = 0) {
  ctx.save();
  ctx.translate(s.x, s.y);
  switch (s.type) {
    case 'campfire': drawCampfire(ctx, time); break;
    case 'plantation': drawPlantation(ctx, time, s); break;
    case 'quarry': drawQuarry(ctx, time); break;
    case 'sawmill': drawSawmill(ctx, time); break;
    case 'arc_furnace': drawArcFurnace(ctx, time); break;
    case 'cryo_well': drawCryoWell(ctx, time); break;
    case 'apothecary': drawApothecary(ctx, time); break;
    case 'ranch': drawRanch(ctx, time); break;
    default: break;
  }
  ctx.restore();
}

// ===========================================================================
// Ancient Spires (world landmarks)
// ===========================================================================
export function drawBeacon(ctx, b, active, time = 0) {
  ctx.save();
  ctx.translate(b.x, b.y);
  const col = b.color;
  const pulse = 0.6 + Math.sin(time * 2) * 0.25;

  shadow(ctx, 0, 6, 68, 22, 0.32);

  // ground aura
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, -6, 8, 0, -6, active ? 150 : 85);
  g.addColorStop(0, rgba(col, active ? 0.36 : 0.12)); g.addColorStop(0.5, rgba(col, active ? 0.12 : 0.04)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ell(ctx, 0, -6, active ? 160 : 100, active ? 80 : 45); ctx.fill();
  ctx.restore();

  // dais
  ctx.fillStyle = '#333e46'; ctx.strokeStyle = OUT; ctx.lineWidth = 2;
  ell(ctx, 0, 2, 68, 25); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#46535c'; ell(ctx, 0, -4, 63, 22); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3a4650'; ell(ctx, 0, -7, 50, 16); ctx.fill();
  // rune ring
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2 + time * (active ? 0.18 : 0.03);
    const rx = Math.cos(a) * 56, ry = -4 + Math.sin(a) * 18.5;
    ctx.save(); ctx.translate(rx, ry);
    ctx.fillStyle = rgba(active ? b.rune : '#6f7f88', active ? 0.65 + Math.sin(time * 3 + i) * 0.3 : 0.55);
    ctx.rotate(a);
    if (i % 3 === 0) { circ(ctx, 0, 0, 3); ctx.fill(); } else if (i % 3 === 1) { poly(ctx, [[-3, 0], [0, -3], [3, 0], [0, 3]]); ctx.fill(); } else { rr(ctx, -3, -1.2, 6, 2.4, 1); ctx.fill(); }
    ctx.restore();
  }
  // central steps
  ctx.fillStyle = '#5a6772'; ctx.strokeStyle = OUT; ctx.lineWidth = 1.6;
  rr(ctx, -38, -24, 76, 18, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#6b7a86'; rr(ctx, -32, -34, 64, 15, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7d8d99'; rr(ctx, -26, -42, 52, 13, 3); ctx.fill(); ctx.stroke();

  // obelisk
  const og = ctx.createLinearGradient(-24, 0, 24, 0);
  og.addColorStop(0, '#5f6d78'); og.addColorStop(0.42, '#4a5761'); og.addColorStop(1, '#2f3941');
  ctx.fillStyle = og; ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.lineJoin = 'round';
  poly(ctx, [[-23, -36], [23, -36], [15, -158], [-15, -158]]); ctx.fill(); ctx.stroke();
  // facets
  ctx.fillStyle = 'rgba(255,255,255,0.09)'; poly(ctx, [[-20, -38], [-6, -38], [-5, -155], [-13, -155]]); ctx.fill();
  ctx.fillStyle = 'rgba(8,16,20,0.22)'; poly(ctx, [[10, -38], [21, -38], [14, -155], [7, -155]]); ctx.fill();
  // cracks
  ctx.strokeStyle = 'rgba(18,26,30,0.5)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-17, -66); ctx.lineTo(-10, -76); ctx.lineTo(-12, -86); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(11, -110); ctx.lineTo(5, -122); ctx.lineTo(8, -130); ctx.stroke();
  // moss at base
  ctx.fillStyle = '#5c9a5e';
  ctx.beginPath(); ctx.arc(-21, -39, 8, Math.PI, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(17, -38, 6.5, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#89c776'; ctx.beginPath(); ctx.arc(-22, -41, 4.5, Math.PI, Math.PI * 2); ctx.fill();

  // runes down the pillar
  for (let i = 0; i < 6; i++) {
    const ry = -58 - i * 16;
    const glow = active ? 0.85 + Math.sin(time * 3.2 + i * 0.9) * 0.15 : 0.34;
    ctx.save();
    ctx.translate(0, ry);
    ctx.strokeStyle = rgba(active ? b.rune : '#9bb0ba', glow);
    ctx.fillStyle = rgba(active ? b.rune : '#9bb0ba', glow);
    ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    const glyph = (i + b.index * 2) % 5;
    if (glyph === 0) { circ(ctx, 0, 0, 5); ctx.stroke(); circ(ctx, 0, 0, 1.8); ctx.fill(); }
    else if (glyph === 1) { poly(ctx, [[0, -6], [5, 0], [0, 6], [-5, 0]]); ctx.stroke(); }
    else if (glyph === 2) { line(ctx, -5, -5, 5, 5); line(ctx, 5, -5, -5, 5); ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.stroke(); }
    else if (glyph === 3) { line(ctx, 0, -6, 0, 6); line(ctx, -5, -2, 0, -6); line(ctx, 5, -2, 0, -6); }
    else { ctx.beginPath(); ctx.arc(0, 1, 5, Math.PI, Math.PI * 2); ctx.stroke(); line(ctx, 0, 0, 0, 6); }
    ctx.restore();
  }

  // horns / cradle
  ctx.strokeStyle = '#5f6d78'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-12, -156); ctx.quadraticCurveTo(-24, -166, -18, -184); ctx.moveTo(12, -156); ctx.quadraticCurveTo(24, -166, 18, -184); ctx.stroke();
  ctx.strokeStyle = '#8a99a5'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-12, -158); ctx.quadraticCurveTo(-22, -166, -18, -182); ctx.moveTo(12, -158); ctx.quadraticCurveTo(22, -166, 18, -182); ctx.stroke();

  // floating crystal
  const bob = Math.sin(time * 1.8) * 4;
  const cy = -178 + bob;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const cglow = ctx.createRadialGradient(0, cy, 3, 0, cy, active ? 58 : 34);
  cglow.addColorStop(0, rgba(col, active ? 0.7 * pulse + 0.2 : 0.28)); cglow.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = cglow; circ(ctx, 0, cy, active ? 58 : 34); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(0, cy); ctx.rotate(Math.sin(time * 0.8) * 0.15);
  ctx.globalAlpha = active ? 1 : 0.62;
  ctx.fillStyle = col; ctx.strokeStyle = 'rgba(15,26,34,0.55)'; ctx.lineWidth = 1.6;
  poly(ctx, [[0, -21], [13, 0], [0, 23], [-13, 0]]); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; poly(ctx, [[0, -21], [13, 0], [0, 0], [-7, -6]]); ctx.fill();
  ctx.fillStyle = 'rgba(10,20,30,0.25)'; poly(ctx, [[13, 0], [0, 23], [0, 0]]); ctx.fill();
  ctx.restore();
  if (!active) {
    // dormant chains / glyph lock ring
    ctx.strokeStyle = 'rgba(160,180,190,0.5)'; ctx.lineWidth = 2; ctx.setLineDash([4, 5]);
    circ(ctx, 0, cy, 28); ctx.stroke(); ctx.setLineDash([]);
  } else {
    // pillar of light
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const beam = ctx.createLinearGradient(0, cy - 10, 0, cy - 560);
    beam.addColorStop(0, rgba(col, 0.42)); beam.addColorStop(0.5, rgba(col, 0.16)); beam.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = beam;
    poly(ctx, [[-20, cy - 10], [20, cy - 10], [70, cy - 560], [-70, cy - 560]]); ctx.fill();
    ctx.fillStyle = rgba(b.rune, 0.22);
    poly(ctx, [[-6, cy - 10], [6, cy - 10], [16, cy - 560], [-16, cy - 560]]); ctx.fill();
    // orbiting motes
    for (let i = 0; i < 7; i++) {
      const a = time * 0.9 + i * 0.9;
      const rx = Math.cos(a) * (26 + (i % 3) * 5), ry = cy + Math.sin(a) * 8 - ((time * 14 + i * 19) % 60);
      ctx.fillStyle = rgba(b.rune, 0.75 - (i % 3) * 0.15);
      sparkle(ctx, rx, ry, 2.5 + (i % 2), b.rune, 0.8);
    }
    ctx.restore();
  }
  ctx.restore();
}

