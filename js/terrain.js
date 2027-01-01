import * as THREE from 'three';
import { fbm, noise2, clamp, lerp, smoothstep, mulberry32, canvasTexture, TAU } from './utils.js';

export const WORLD_SIZE = 580;
export const WORLD_HALF = WORLD_SIZE / 2;
export const WATER_LEVEL = 2.2;
export const LAKE = { x: -2, z: -30, rx: 46, rz: 42 };
export const CAMP = { x: 30, z: 99 };
export const SPAWN = { x: 46, z: 113 };

export const TRAIL = [
  [31, 101], [34, 92], [31, 80], [27, 68], [27, 56], [22, 44],
  [18, 32], [13, 22], [9, 13], [4, 6], [0, 0]
];
const TRAIL_BRANCH = [[27, 56], [40, 52], [54, 47], [68, 38], [78, 26]];

export function distToPolyline(x, z, pts) {
  let best = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
    const dx = bx - ax, dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    const px = ax + dx * t, pz = az + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < best) best = d;
  }
  return best;
}

export function trailDistance(x, z) {
  return Math.min(distToPolyline(x, z, TRAIL), distToPolyline(x, z, TRAIL_BRANCH) + 1.0);
}

// Rolling meadow corridor along the main trail & south shore of the lake
export function meadowFactor(x, z) {
  const dTrail = distToPolyline(x, z, TRAIL);
  const along = smoothstep(112, 80, z) * smoothstep(-14, 14, z);
  const corridor = Math.exp(-Math.pow(dTrail / 36, 2)) * 0.85;
  const bowl = Math.exp(-(Math.pow((x - 20) / 46, 2) + Math.pow((z - 55) / 52, 2))) * 0.9;
  return clamp(Math.max(corridor * along, bowl));
}

export function terrainHeight(x, z) {
  const f = fbm(x * 0.0085 + 12.3, z * 0.0085 + 4.7, 4);
  const f2 = fbm(x * 0.026 + 2.1, z * 0.026 + 8.3, 3);
  const f3 = fbm(x * 0.055 + 31.7, z * 0.055 + 1.3, 2);
  let h = 5.2 + (f - 0.5) * 16.5 + (f2 - 0.5) * 5.0 + (f3 - 0.5) * 1.1;

  // Gentle pool of open meadow in front of camp
  const m = meadowFactor(x, z);
  h = lerp(h, 6.0 + (f - 0.5) * 5.5 + (f2 - 0.5) * 2.2, m * 0.5);

  // Mountain rim around the reserve
  const r = Math.hypot(x * 0.96, z * 1.0) / 232;
  const rim = smoothstep(0.73, 1.13, r);
  const ridge = fbm(x * 0.018 + 5.5, z * 0.018 + 9.1, 4);
  h += rim * rim * 112 + rim * (ridge - 0.42) * 95 + Math.pow(rim, 3) * 55;
  // Jagged far peaks
  const r2 = Math.hypot(x * 0.9, z * 0.92) / 232;
  h += smoothstep(0.9, 1.2, r2) * (fbm(x * 0.045, z * 0.045, 3) - 0.35) * 38;

  // Lake basin
  const ld = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz);
  const lake = smoothstep(1.02, 0.42, ld);
  const bed = -0.9 + f2 * 1.1 + ld * 1.3;
  h = lerp(h, bed, lake * 0.985);

  // Camp pad
  const cd = Math.hypot(x - CAMP.x, z - CAMP.z);
  const camp = smoothstep(21, 7, cd);
  h = lerp(h, 6.35, camp * 0.88);

  // Spawn pad
  const sd = Math.hypot(x - SPAWN.x, z - SPAWN.z);
  h = lerp(h, 6.55, smoothstep(12, 4, sd) * 0.8);

  return h;
}

const _n = new THREE.Vector3();
export function terrainNormal(x, z, out = _n) {
  const e = 0.8;
  const hL = terrainHeight(x - e, z), hR = terrainHeight(x + e, z);
  const hD = terrainHeight(x, z - e), hU = terrainHeight(x, z + e);
  out.set(hL - hR, 2 * e, hD - hU).normalize();
  return out;
}

export function terrainSlope(x, z) {
  terrainNormal(x, z, _n);
  return 1 - _n.y;
}

export function isWater(x, z, margin = 0) {
  return terrainHeight(x, z) < WATER_LEVEL + margin;
}

export function buildTerrain() {
  const seg = 200;
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, terrainHeight(x, z));
  }
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const cA = new THREE.Color(), cB = new THREE.Color(), cOut = new THREE.Color();
  const sand = new THREE.Color('#a08a66');
  const mud = new THREE.Color('#655640');
  const rock = new THREE.Color('#6f6960');
  const rockWarm = new THREE.Color('#8a8175');
  const snow = new THREE.Color('#dfe6ec');
  const grassDeep = new THREE.Color('#3f5a2b');
  const grassOlive = new THREE.Color('#687537');
  const grassGold = new THREE.Color('#999050');
  const grassDry = new THREE.Color('#b09c62');
  const forestFloor = new THREE.Color('#3a4a27');
  const dirt = new THREE.Color('#9a805c');
  const dirtDark = new THREE.Color('#725c42');

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const ny = nrm.getY(i);
    const n1 = fbm(x * 0.035 + 7, z * 0.035 + 2, 3);
    const n2 = noise2(x * 0.11 + 9, z * 0.11 + 4);
    const n3 = fbm(x * 0.012 + 21, z * 0.012 + 17, 3);
    const slope = 1 - ny;

    // Meadow grasses with dry golden patches
    cOut.copy(grassDeep).lerp(grassOlive, clamp(n1 * 1.5 - 0.1));
    cOut.lerp(grassGold, clamp((n2 - 0.45) * 1.1));
    cOut.lerp(grassDry, clamp((n3 - 0.55) * 1.9) * 0.75);
    // Forest floor darker under dense canopy
    const forest = smoothstep(0.48, 0.66, fbm(x * 0.011 + 40, z * 0.011 + 11, 3));
    cOut.lerp(forestFloor, forest * 0.55 * (1 - meadowFactor(x, z) * 0.8));

    // Altitude tints: dry high meadows, then rock, then snow
    cOut.lerp(rockWarm, smoothstep(22, 38, y + n1 * 6) * 0.55);
    cOut.lerp(rock, clamp(smoothstep(0.11, 0.26, slope) + smoothstep(40, 58, y) * 0.85));
    cOut.lerp(rockWarm, clamp((n1 - 0.5) * 0.7));
    cOut.lerp(snow, smoothstep(60, 82, y + (n1 - 0.45) * 22) * smoothstep(0.3, 0.06, slope) * 0.95);

    // Shoreline sand / mud
    const wet = smoothstep(WATER_LEVEL + 1.35, WATER_LEVEL - 0.1, y + (n1 - 0.5) * 0.6);
    cOut.lerp(sand, clamp(wet * 1.25));
    cOut.lerp(mud, smoothstep(WATER_LEVEL + 0.15, WATER_LEVEL - 0.9, y));

    // Trail & camp dirt
    const td = trailDistance(x, z) + (n2 - 0.5) * 0.9;
    const trail = smoothstep(2.8, 1.0, td);
    cOut.lerp(dirt, trail * 0.88);
    cOut.lerp(dirtDark, smoothstep(1.2, 0.2, td + (n1 - 0.5)) * 0.3);
    const campD = Math.hypot(x - CAMP.x, z - CAMP.z) + (n2 - 0.5) * 4;
    cOut.lerp(dirt, smoothstep(15.5, 8.5, campD) * 0.85);

    // Subtle patchy variation
    const v = 0.9 + n2 * 0.2;
    colors[i * 3] = cOut.r * v;
    colors[i * 3 + 1] = cOut.g * v;
    colors[i * 3 + 2] = cOut.b * v;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const detail = canvasTexture(256, 256, (ctx, w, h) => {
    const rng = mulberry32(909);
    ctx.fillStyle = '#e8e6e0'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      const g = 190 + Math.floor(rng() * 65);
      ctx.fillStyle = `rgba(${g},${g - 4},${g - 10},${0.25 + rng() * 0.3})`;
      const s = 1 + rng() * 2.5;
      ctx.fillRect(rng() * w, rng() * h, s, s * (1 + rng() * 2));
    }
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = `rgba(40,35,25,${0.05 + rng() * 0.1})`;
      ctx.beginPath(); ctx.ellipse(rng() * w, rng() * h, 1 + rng() * 4, 1 + rng() * 2, rng() * 3, 0, TAU); ctx.fill();
    }
  });
  detail.repeat.set(110, 110);

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, map: detail, bumpMap: detail, bumpScale: 0.35,
    roughness: 0.96, metalness: 0.0, color: 0xffffff
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.name = 'terrain';
  return mesh;
}

// Pre-render a top-down minimap of the reserve. Returns { canvas, bounds, worldToMap }.
export function renderReserveMap(size = 640) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const half = 330;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const x = (px / (size - 1) * 2 - 1) * half;
      const z = (py / (size - 1) * 2 - 1) * half;
      const h = terrainHeight(x, z);
      let r, g, b;
      if (h < WATER_LEVEL) {
        const d = clamp((WATER_LEVEL - h) * 1.7);
        r = lerp(62, 20, d); g = lerp(108, 62, d); b = lerp(120, 82, d);
      } else {
        const n = fbm(x * 0.02 + 3, z * 0.02 + 8, 2);
        const m = meadowFactor(x, z);
        const forest = smoothstep(0.48, 0.66, fbm(x * 0.011 + 40, z * 0.011 + 11, 3));
        // parchment-meadow palette
        r = lerp(72, 120, n); g = lerp(92, 112, n); b = lerp(52, 72, n);
        const fmix = forest * (1 - m * 0.85) * 0.7;
        r = lerp(r, 46, fmix); g = lerp(g, 74, fmix); b = lerp(b, 44, fmix);
        r += (m - 0.5) * 20; g += (m - 0.5) * 10;
        if (h > 24) { const t = smoothstep(24, 46, h); r = lerp(r, 112, t); g = lerp(g, 106, t); b = lerp(b, 96, t); }
        if (h > 60) { const t = smoothstep(60, 82, h); r = lerp(r, 214, t); g = lerp(g, 220, t); b = lerp(b, 224, t); }
        if (h < WATER_LEVEL + 1.4) { const t = smoothstep(WATER_LEVEL + 1.4, WATER_LEVEL, h); r = lerp(r, 156, t); g = lerp(g, 140, t); b = lerp(b, 104, t); }
        const td = trailDistance(x, z);
        if (td < 2.4 && h > WATER_LEVEL + 0.2) { const t = smoothstep(2.4, 0.9, td); r = lerp(r, 190, t); g = lerp(g, 164, t); b = lerp(b, 116, t); }
        const cd = Math.hypot(x - CAMP.x, z - CAMP.z);
        if (cd < 15) { const t = smoothstep(15, 8, cd) * 0.8; r = lerp(r, 168, t); g = lerp(g, 140, t); b = lerp(b, 100, t); }
      }
      const i = (py * size + px) * 4;
      img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  // subtle contour lines
  ctx.globalAlpha = 0.13; ctx.strokeStyle = '#10160b'; ctx.lineWidth = 1;
  for (let gy = 0; gy < size; gy += 8) {
    ctx.beginPath();
    for (let gx = 0; gx <= size; gx += 8) {
      const h = terrainHeight((gx / size * 2 - 1) * half, (gy / size * 2 - 1) * half);
      const s = (h % 10) / 10;
      gx === 0 ? ctx.moveTo(gx, gy + s * 5) : ctx.lineTo(gx, gy + s * 5);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return { canvas: c, half };
}
