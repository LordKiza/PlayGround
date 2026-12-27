import {
  WORLD, T, TERRAIN, SPECIES, SPAWN_POOLS, NODE_DEFS, BEACON_DEFS, STRUCTURES,
} from './data.js';

const { TILE, CHUNK } = WORLD;
const CHUNK_PX = TILE * CHUNK;

// ---------------------------------------------------------------------------
// Deterministic hashing + value noise
// ---------------------------------------------------------------------------
export function hash2(ix, iy, seed = 0) {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = t => t * t * (3 - 2 * t);
function valueNoise(x, y, seed) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = smooth(x - ix), fy = smooth(y - iy);
  const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
function fbm(x, y, seed, oct = 5, lac = 2, gain = 0.5) {
  let amp = 1, f = 1, sum = 0, norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += valueNoise(x * f, y * f, seed + i * 101) * amp;
    norm += amp; amp *= gain; f *= lac;
  }
  return sum / norm;
}

export function chunkKey(cx, cy) { return cx + ',' + cy; }
export function chunkOf(x, y) { return [Math.floor(x / CHUNK_PX), Math.floor(y / CHUNK_PX)]; }

export function classifyTerrain(e, t, m, d) {
  if (e < 0.312) return T.DEEP;
  if (e < 0.386) return T.WATER;
  if (e < 0.426) return T.SAND;
  if (t < 0.345) return T.SNOW;
  if (t > 0.665 && m < 0.365) return (d > 0.6 && e > 0.44 && e < 0.545) ? T.LAVA : T.ASH;
  if (t > 0.625 && m < 0.49) return T.DESERT;
  if (e > 0.655 && t < 0.56) return T.HIGHLAND;
  if (m > 0.655 && t > 0.53) return T.SWAMP;
  if (m > 0.585) return T.FOREST;
  return T.GRASS;
}

export function makeCreature(id, species, level, x, y, opts = {}) {
  const sp = SPECIES[species];
  const alpha = !!opts.alpha;
  const maxHp = Math.round((sp.stats.hp + level * 7) * (alpha ? 4.4 : 1));
  return {
    id, species, level, alpha,
    name: opts.name || sp.name,
    x, y, homeX: x, homeY: y, hp: maxHp, maxHp,
    atk: (sp.stats.atk + level * 0.85) * (alpha ? 1.35 : 1),
    radius: sp.stats.radius * (alpha ? 1.42 : 1),
    dir: opts.dir || (Math.random() < 0.5 ? -1 : 1),
    state: 'wander', stateT: 1 + Math.random() * 3.5, tx: x, ty: y,
    vx: 0, vy: 0, atkCd: 0.8 + Math.random() * 1.4, telegraph: 0, telegraphKind: null,
    hitFlash: 0, stun: 0, slowT: 0, captureImmune: 0, capturing: false,
    dead: false, removeT: 0, phase: Math.random() * Math.PI * 2, facing: 0,
    rootT: 0, alertT: 0,
  };
}

function nodeTintPalette(t) { return TERRAIN[t].palettes; }

export class World {
  constructor(seed, opts = {}) {
    this.seed = seed | 0;
    this.chunks = new Map();
    this.canvasCache = new Map();
    this.removedNodes = opts.removedNodes || {};
    this.openedChests = opts.openedChests || {};
    this.capturedSet = new Set(opts.capturedIds || []);
    this.defeatedSet = new Set(opts.defeatedIds || []);
    this.reserved = (opts.structures || []).map(s => ({ x: s.x, y: s.y, r: 58 }));
    this.origin = opts.origin || this.findOrigin();
    this.pond = { x: this.origin.x + 430, y: this.origin.y + 285, rx: 142, ry: 98 };
    this.beacons = this.buildBeacons();
    this.alphaMarkers = this.beacons.map(b => ({ x: b.alphaX, y: b.alphaY, r: 110 }));
    this.starterNodes = this.buildStarterNodes();
    this.starterCreatures = this.buildStarterCreatures();
    this._lastRegion = null;
  }

  // --- raw sampling ---------------------------------------------------------
  rawElev(x, y) { return fbm(x / 1500 + 0.37, y / 1500 + 0.61, this.seed + 12, 5); }
  rawTemp(x, y) { return fbm(x / 3200 + 3.1, y / 3200 + 1.7, this.seed + 24, 4); }
  rawMoist(x, y) { return fbm(x / 2200 + 5.3, y / 2200 + 9.2, this.seed + 38, 4); }
  rawDetail(x, y) { return fbm(x / 520 + 7.7, y / 520 + 2.4, this.seed + 51, 3); }

  rawTerrainAt(x, y) {
    return classifyTerrain(this.rawElev(x, y), this.rawTemp(x, y), this.rawMoist(x, y), this.rawDetail(x, y));
  }

  terrainAtTile(tx, ty) {
    const wx = (tx + 0.5) * TILE, wy = (ty + 0.5) * TILE;
    const dx = (wx - this.pond.x) / this.pond.rx, dy = (wy - this.pond.y) / this.pond.ry;
    const d2 = dx * dx + dy * dy;
    if (d2 < 1) return T.WATER;
    if (d2 < 1.34) return T.SAND;
    return classifyTerrain(this.rawElev(wx, wy), this.rawTemp(wx, wy), this.rawMoist(wx, wy), this.rawDetail(wx, wy));
  }

  terrainAt(x, y) {
    return this.terrainAtTile(Math.floor(x / TILE), Math.floor(y / TILE));
  }

  isWalkable(x, y) {
    return TERRAIN[this.terrainAt(x, y)].walkable;
  }

  regionAt(x, y) {
    const t = this.terrainAt(x, y);
    return TERRAIN[t].region;
  }

  // --- origin & landmarks ---------------------------------------------------
  findOrigin() {
    const seeds = this.seed;
    let best = null, bestScore = -Infinity;
    for (let gy = -9; gy <= 9; gy++) {
      for (let gx = -9; gx <= 9; gx++) {
        const x = gx * 280, y = gy * 280;
        const e = this.rawElev(x, y), t = this.rawTemp(x, y), m = this.rawMoist(x, y);
        const terrain = classifyTerrain(e, t, m, this.rawDetail(x, y));
        if (terrain !== T.GRASS && terrain !== T.FOREST) continue;
        if (t < 0.39 || t > 0.6 || m < 0.37 || m > 0.67) continue;
        let landOk = true;
        for (let k = 0; k < 8; k++) {
          const a = k / 8 * Math.PI * 2;
          const tt = classifyTerrain(this.rawElev(x + Math.cos(a) * 150, y + Math.sin(a) * 150), this.rawTemp(x + Math.cos(a) * 150, y + Math.sin(a) * 150), this.rawMoist(x + Math.cos(a) * 150, y + Math.sin(a) * 150), this.rawDetail(x + Math.cos(a) * 150, y + Math.sin(a) * 150));
          if (!TERRAIN[tt].walkable) { landOk = false; break; }
        }
        if (!landOk) continue;
        let nearWater = false, nearbyLand = 0;
        for (let k = 0; k < 10; k++) {
          const a = k / 10 * Math.PI * 2 + 0.3;
          for (const dist of [650, 1000, 1400]) {
            const tt = classifyTerrain(this.rawElev(x + Math.cos(a) * dist, y + Math.sin(a) * dist), this.rawTemp(x + Math.cos(a) * dist, y + Math.sin(a) * dist), this.rawMoist(x + Math.cos(a) * dist, y + Math.sin(a) * dist), this.rawDetail(x + Math.cos(a) * dist, y + Math.sin(a) * dist));
            if (tt === T.WATER || tt === T.DEEP) nearWater = true;
            else if (TERRAIN[tt].walkable) nearbyLand++;
          }
        }
        let score = (terrain === T.GRASS ? 3 : 1) + nearbyLand * 0.25 + (nearWater ? 3 : 0) - Math.hypot(x, y) / 2500;
        if (score > bestScore) { bestScore = score; best = { x, y }; }
      }
    }
    return best || { x: 0, y: 0 };
  }

  findLandNear(x, y, maxR = 500, avoidWater = true) {
    const probe = (px, py) => {
      const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
      const t = this.terrainAtTile(tx, ty);
      return { ok: TERRAIN[t].walkable, x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE, t };
    };
    if (probe(x, y).ok) return probe(x, y);
    for (let r = TILE; r <= maxR; r += TILE * 1.5) {
      const steps = Math.max(12, Math.floor(r / 10));
      for (let k = 0; k < steps; k++) {
        const a = k / steps * Math.PI * 2;
        const p = probe(x + Math.cos(a) * r, y + Math.sin(a) * r);
        if (p.ok) return p;
      }
    }
    return { ...probe(x, y), ok: false };
  }

  buildBeacons() {
    return BEACON_DEFS.map((def, i) => {
      const tx = this.origin.x + Math.cos(def.angle) * def.dist;
      const ty = this.origin.y + Math.sin(def.angle) * def.dist;
      const pos = this.findLandNear(tx, ty, 900);
      const ax = pos.x + 150, ay = pos.y + 105;
      const apos = this.findLandNear(ax, ay, 500);
      return {
        ...def, index: i,
        x: pos.x, y: pos.y,
        alphaX: apos.x, alphaY: apos.y,
        alphaId: 'alpha:' + def.id,
      };
    });
  }

  buildStarterNodes() {
    const o = this.origin;
    const list = [
      ['tree', 'oak', -125, 74],
      ['tree', 'oak', 152, 56],
      ['tree', 'autumn', -205, -96],
      ['rock', 'rock', 86, 150],
      ['rock', 'rock', -56, -166],
      ['ore', 'ore', 166, -120],
      ['coal', 'coal', 250, -36],
      ['crystal', 'crystal', -34, 252],
      ['fiber', 'fiber', -96, 190],
      ['fiber', 'fiber', 186, 164],
      ['fiber', 'fiber', -186, 34],
      ['fiber', 'fiber', 56, -236],
      ['berry', 'berry', 96, 236],
      ['berry', 'berry', -242, -28],
    ];
    return list.map(([kind, variant, dx, dy], i) => this.makeNode(`starter:${i}`, kind, variant, o.x + dx, o.y + dy, i + 1));
  }

  buildStarterCreatures() {
    const o = this.origin;
    return [
      { id: 'starter:pal:flarepup', species: 'flarepup', level: 2, x: o.x + 222, y: o.y - 158 },
      { id: 'starter:pal:mossling', species: 'mossling', level: 2, x: o.x - 200, y: o.y - 168 },
      { id: 'starter:pal:pebblit', species: 'pebblit', level: 3, x: o.x + 64, y: o.y - 252 },
      { id: 'starter:pal:thornex', species: 'thornex', level: 3, x: o.x - 246, y: o.y + 96 },
      { id: 'starter:pal:aquafin', species: 'aquafin', level: 2, x: this.pond.x - this.pond.rx - 14, y: this.pond.y + 12 },
    ];
  }

  makeNode(id, kind, variant, x, y, seed) {
    const def = NODE_DEFS[kind];
    return {
      id, kind, variant, x, y, hp: def.hp, maxHp: def.hp, radius: def.radius, solid: def.solid,
      dead: false, opened: false, shake: 0, hitFlash: 0, seed, scale: 0.9 + hash2(seed, 17, this.seed) * 0.26,
    };
  }

  // --- chunk generation -----------------------------------------------------
  ensureChunk(cx, cy) {
    const key = chunkKey(cx, cy);
    let chunk = this.chunks.get(key);
    if (chunk) return chunk;
    chunk = {
      key, cx, cy, nodes: [], creatures: [], tiles: new Uint8Array(CHUNK * CHUNK),
      waterTiles: [], lavaTiles: [], region: 'meadow', canvas: null,
    };
    // terrain
    const counts = {};
    for (let ty = 0; ty < CHUNK; ty++) {
      for (let tx = 0; tx < CHUNK; tx++) {
        const t = this.terrainAtTile(cx * CHUNK + tx, cy * CHUNK + ty);
        chunk.tiles[ty * CHUNK + tx] = t;
        counts[t] = (counts[t] || 0) + 1;
        if (t === T.WATER || t === T.DEEP) chunk.waterTiles.push({ tx, ty, t });
        if (t === T.LAVA) chunk.lavaTiles.push({ tx, ty });
      }
    }
    // dominant walkable region
    let best = -1, bestT = T.GRASS;
    for (const k of [T.GRASS, T.FOREST, T.SAND, T.SNOW, T.DESERT, T.ASH, T.SWAMP, T.HIGHLAND]) {
      if ((counts[k] || 0) > best) { best = counts[k] || 0; bestT = k; }
    }
    chunk.region = TERRAIN[bestT].region;
    const rng = mulberry32((hash2(cx, cy, this.seed + 303) * 2 ** 31) | 0);
    this.populateChunk(chunk, rng);
    // starter nodes that live in this chunk
    for (const n of this.starterNodes) {
      const [ncx, ncy] = chunkOf(n.x, n.y);
      if (ncx === cx && ncy === cy) chunk.nodes.push(n);
    }
    // starter creatures
    for (const sc of this.starterCreatures) {
      const [ncx, ncy] = chunkOf(sc.x, sc.y);
      if (ncx === cx && ncy === cy && !this.capturedSet.has(sc.id) && !this.defeatedSet.has(sc.id)) {
        chunk.creatures.push(makeCreature(sc.id, sc.species, sc.level, sc.x, sc.y, { dir: 1 }));
      }
    }
    // alpha guardians
    for (const b of this.beacons) {
      const [bcx, bcy] = chunkOf(b.alphaX, b.alphaY);
      if (bcx === cx && bcy === cy && !this.capturedSet.has(b.alphaId) && !this.defeatedSet.has(b.alphaId)) {
        chunk.creatures.push(makeCreature(b.alphaId, b.alpha.species, b.alpha.level, b.alphaX, b.alphaY, { alpha: true, name: b.alpha.name }));
      }
    }
    this.chunks.set(key, chunk);
    return chunk;
  }

  populateChunk(chunk, rng) {
    const { cx, cy } = chunk;
    const region = chunk.region;
    const cfg = {
      meadow:   { trees: 7, rocks: 4, bushes: 6, treeVar: ['oak', 'oak', 'oak', 'autumn'] },
      forest:   { trees: 13, rocks: 4, bushes: 6, treeVar: ['oak', 'oak', 'autumn', 'oak'] },
      shore:    { trees: 2, rocks: 3, bushes: 4, treeVar: ['palm', 'palm', 'oak'] },
      snow:     { trees: 5, rocks: 5, bushes: 3, treeVar: ['pine', 'pine', 'pine', 'dead'] },
      desert:   { trees: 2, rocks: 5, bushes: 3, treeVar: ['palm', 'dead', 'palm'] },
      ash:      { trees: 2, rocks: 5, bushes: 2, treeVar: ['dead'] },
      swamp:    { trees: 7, rocks: 3, bushes: 6, treeVar: ['swamp', 'swamp', 'oak'] },
      highland: { trees: 5, rocks: 6, bushes: 4, treeVar: ['pine', 'oak', 'pine'] },
      water:    { trees: 1, rocks: 2, bushes: 2, treeVar: ['oak'] },
    }[region] || { trees: 6, rocks: 4, bushes: 5, treeVar: ['oak'] };

    const minX = cx * CHUNK_PX, minY = cy * CHUNK_PX;
    const o = this.origin;
    let idx = 0;

    const reserved = (x, y, forChest = false) => {
      if (Math.hypot(x - o.x, y - o.y) < (forChest ? 360 : 345)) return true;
      for (const b of this.beacons) if (Math.hypot(x - b.x, y - b.y) < 160) return true;
      for (const m of this.alphaMarkers) if (Math.hypot(x - m.x, y - m.y) < 95) return true;
      for (const r of this.reserved) if (Math.hypot(x - r.x, y - r.y) < r.r) return true;
      return false;
    };
    const tooClose = (x, y, d) => chunk.nodes.some(n => Math.hypot(n.x - x, n.y - y) < d);
    const findSpot = (minDist, extraCheck) => {
      for (let a = 0; a < 16; a++) {
        const tx = Math.floor(rng() * CHUNK), ty = Math.floor(rng() * CHUNK);
        const t = chunk.tiles[ty * CHUNK + tx];
        if (!TERRAIN[t].walkable) continue;
        const x = minX + tx * TILE + TILE * (0.2 + rng() * 0.6);
        const y = minY + ty * TILE + TILE * (0.2 + rng() * 0.6);
        if (reserved(x, y)) continue;
        if (tooClose(x, y, minDist)) continue;
        if (extraCheck && !extraCheck(x, y, t)) continue;
        return { x, y, t };
      }
      return null;
    };

    // trees (in groves of 1-2 for a natural look)
    const treeCount = Math.max(0, cfg.trees + Math.floor(rng() * 3) - 1);
    for (let i = 0; i < treeCount; i++) {
      const spot = findSpot(64);
      if (!spot) continue;
      const variant = cfg.treeVar[Math.floor(rng() * cfg.treeVar.length)];
      chunk.nodes.push(this.makeNode(`n:${cx}:${cy}:t${idx++}`, 'tree', variant, spot.x, spot.y, Math.floor(rng() * 1e6)));
      if (rng() < 0.4) {
        const ox = (rng() < 0.5 ? -1 : 1) * (62 + rng() * 30), oy = 30 + rng() * 40;
        const tx = Math.floor((spot.x + ox) / TILE), ty = Math.floor((spot.y + oy) / TILE);
        const tt = this.terrainAtTile(tx, ty);
        const nx = spot.x + ox, ny = spot.y + oy;
        if (TERRAIN[tt].walkable && !reserved(nx, ny) && !tooClose(nx, ny, 58)) {
          chunk.nodes.push(this.makeNode(`n:${cx}:${cy}:t${idx++}`, 'tree', variant, nx, ny, Math.floor(rng() * 1e6)));
        }
      }
    }
    // rocks & ores
    const rockCount = Math.max(1, cfg.rocks + Math.floor(rng() * 3) - 1);
    const crystalBonus = ['snow', 'ash', 'highland', 'desert'].includes(region) ? 0.08 : 0.0;
    for (let i = 0; i < rockCount; i++) {
      const spot = findSpot(58);
      if (!spot) continue;
      const r = rng();
      let kind = 'rock', variant = 'rock';
      if (r < 0.54) { kind = 'rock'; variant = rng() < 0.5 ? 'rock' : 'rock2'; }
      else if (r < 0.54 + 0.24) { kind = 'ore'; variant = 'ore'; }
      else if (r < 0.54 + 0.24 + 0.12) { kind = 'coal'; variant = 'coal'; }
      else if (r < 0.54 + 0.24 + 0.12 + 0.06 + crystalBonus) { kind = 'crystal'; variant = 'crystal'; }
      else { kind = 'rock'; variant = 'rock'; }
      chunk.nodes.push(this.makeNode(`n:${cx}:${cy}:r${idx++}`, kind, variant, spot.x, spot.y, Math.floor(rng() * 1e6)));
    }
    // bushes
    const bushCount = Math.max(0, cfg.bushes + Math.floor(rng() * 3) - 1);
    for (let i = 0; i < bushCount; i++) {
      const spot = findSpot(50);
      if (!spot) continue;
      const isBerry = rng() < 0.44;
      const kind = isBerry ? 'berry' : 'fiber';
      chunk.nodes.push(this.makeNode(`n:${cx}:${cy}:b${idx++}`, kind, kind, spot.x, spot.y, Math.floor(rng() * 1e6)));
    }
    // rare supply chest
    if (rng() < 0.15) {
      const spot = findSpot(70, (x, y) => true);
      if (spot) {
        const id = `chest:${cx}:${cy}`;
        const chest = this.makeNode(id, 'chest', 'chest', spot.x, spot.y, Math.floor(rng() * 1e6));
        chest.kind = 'chest';
        chest.opened = !!this.openedChests[id];
        chest.solid = true;
        chest.radius = NODE_DEFS.chest.radius;
        chunk.nodes.push(chest);
      }
    }
    // wild pals
    const pool = SPAWN_POOLS[region] || SPAWN_POOLS.meadow;
    const speciesList = Object.keys(pool);
    const totalW = speciesList.reduce((s, k) => s + pool[k], 0);
    const pickSpecies = () => {
      let r = rng() * totalW;
      for (const k of speciesList) { r -= pool[k]; if (r <= 0) return k; }
      return speciesList[0];
    };
    const nCreatures = (rng() < 0.82 ? 1 : 0) + (rng() < 0.3 ? 1 : 0);
    const distChunks = Math.hypot(cx - Math.floor(o.x / CHUNK_PX), cy - Math.floor(o.y / CHUNK_PX));
    for (let i = 0; i < nCreatures; i++) {
      const spot = findSpot(56, (x, y) => Math.hypot(x - o.x, y - o.y) > 420);
      if (!spot) continue;
      const species = pickSpecies();
      let level = 2 + Math.floor(distChunks * 0.42) + Math.floor(rng() * 3) + (rng() < 0.14 ? 2 : 0);
      level = Math.min(34, Math.max(2, level));
      const id = `w:${cx}:${cy}:${i}`;
      if (this.capturedSet.has(id) || this.defeatedSet.has(id)) continue;
      chunk.creatures.push(makeCreature(id, species, level, spot.x, spot.y));
    }
  }

  // --- chunk canvas ---------------------------------------------------------
  getChunkCanvas(chunk) {
    const existing = this.canvasCache.get(chunk.key);
    if (existing) {
      this.canvasCache.delete(chunk.key);
      this.canvasCache.set(chunk.key, existing);
      return existing;
    }
    const canvas = this.renderChunkBase(chunk);
    this.canvasCache.set(chunk.key, canvas);
    if (this.canvasCache.size > 34) {
      const oldest = this.canvasCache.keys().next().value;
      this.canvasCache.delete(oldest);
    }
    return canvas;
  }

  invalidateChunk(chunk) {
    this.canvasCache.delete(chunk.key);
    chunk.canvas = null;
  }

  tileColorAt(tx, ty, t) {
    const pals = TERRAIN[t].palettes;
    return pals[Math.floor(hash2(tx, ty, this.seed + 777) * pals.length) % pals.length];
  }

  renderChunkBase(chunk) {
    const size = CHUNK * TILE;
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const { cx, cy } = chunk;
    const T00 = (lx, ly) => chunk.tiles[ly * CHUNK + lx];

    // 1. flat base tiles
    for (let ly = 0; ly < CHUNK; ly++) {
      for (let lx = 0; lx < CHUNK; lx++) {
        const t = T00(lx, ly);
        ctx.fillStyle = this.tileColorAt(cx * CHUNK + lx, cy * CHUNK + ly, t);
        ctx.fillRect(lx * TILE, ly * TILE, TILE + 1, TILE + 1);
      }
    }

    // 2. soft corner blending between biomes/water
    const cornerArc = (x, y, r, start, end) => {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, start, end); ctx.closePath(); ctx.fill();
    };
    const R = TILE * 0.42;
    for (let ly = 0; ly < CHUNK; ly++) {
      for (let lx = 0; lx < CHUNK; lx++) {
        const t = T00(lx, ly);
        const gx = cx * CHUNK + lx, gy = cy * CHUNK + ly;
        const x = lx * TILE, y = ly * TILE;
        // neighbors (sample neighboring chunks through terrainAtTile)
        const nT = ly > 0 ? T00(lx, ly - 1) : this.terrainAtTile(gx, gy - 1);
        const sT = ly < CHUNK - 1 ? T00(lx, ly + 1) : this.terrainAtTile(gx, gy + 1);
        const wT = lx > 0 ? T00(lx - 1, ly) : this.terrainAtTile(gx - 1, gy);
        const eT = lx < CHUNK - 1 ? T00(lx + 1, ly) : this.terrainAtTile(gx + 1, gy);
        const edgeColor = (nt, nx, ny) => {
          const pal = TERRAIN[nt].palettes;
          return pal[Math.floor(hash2(nx, ny, this.seed + 777) * pal.length) % pal.length];
        };
        if (nT !== t) {
          ctx.fillStyle = edgeColor(nT, gx, gy - 1);
          cornerArc(x, y, R, 0, Math.PI / 2);
          cornerArc(x + TILE, y, R, Math.PI / 2, Math.PI);
        }
        if (wT !== t) {
          ctx.fillStyle = edgeColor(wT, gx - 1, gy);
          cornerArc(x, y, R, 0, Math.PI / 2);
          cornerArc(x, y + TILE, R, -Math.PI / 2, 0);
        }
        if (sT !== t) {
          ctx.fillStyle = edgeColor(sT, gx, gy + 1);
          cornerArc(x, y + TILE, R, -Math.PI / 2, 0);
          cornerArc(x + TILE, y + TILE, R, Math.PI, Math.PI * 1.5);
        }
        if (eT !== t) {
          ctx.fillStyle = edgeColor(eT, gx + 1, gy);
          cornerArc(x + TILE, y, R, Math.PI / 2, Math.PI);
          cornerArc(x + TILE, y + TILE, R, Math.PI, Math.PI * 1.5);
        }
        // inner corners
        const nwT = (lx > 0 && ly > 0) ? T00(lx - 1, ly - 1) : this.terrainAtTile(gx - 1, gy - 1);
        const neT = (lx < CHUNK - 1 && ly > 0) ? T00(lx + 1, ly - 1) : this.terrainAtTile(gx + 1, gy - 1);
        const swT = (lx > 0 && ly < CHUNK - 1) ? T00(lx - 1, ly + 1) : this.terrainAtTile(gx - 1, gy + 1);
        const seT = (lx < CHUNK - 1 && ly < CHUNK - 1) ? T00(lx + 1, ly + 1) : this.terrainAtTile(gx + 1, gy + 1);
        const R2 = TILE * 0.6;
        if (nwT !== t && nwT !== nT && nwT !== wT) { ctx.fillStyle = edgeColor(nwT, gx - 1, gy - 1); cornerArc(x, y, R2, 0, Math.PI / 2); }
        if (neT !== t && neT !== nT && neT !== eT) { ctx.fillStyle = edgeColor(neT, gx + 1, gy - 1); cornerArc(x + TILE, y, R2, Math.PI / 2, Math.PI); }
        if (swT !== t && swT !== sT && swT !== wT) { ctx.fillStyle = edgeColor(swT, gx - 1, gy + 1); cornerArc(x, y + TILE, R2, -Math.PI / 2, 0); }
        if (seT !== t && seT !== sT && seT !== eT) { ctx.fillStyle = edgeColor(seT, gx + 1, gy + 1); cornerArc(x + TILE, y + TILE, R2, Math.PI, Math.PI * 1.5); }
      }
    }

    // 3. hand-painted tile decorations
    for (let ly = 0; ly < CHUNK; ly++) {
      for (let lx = 0; lx < CHUNK; lx++) {
        const t = T00(lx, ly);
        const gx = cx * CHUNK + lx, gy = cy * CHUNK + ly;
        this.paintTileDecor(ctx, lx * TILE, ly * TILE, t, gx, gy);
      }
    }
    return c;
  }

  paintTileDecor(ctx, x, y, t, gx, gy) {
    const r = (k) => hash2(gx, gy, this.seed + 900 + k);
    const pick = (k, n) => Math.floor(r(k) * n);
    if (t === T.GRASS || t === T.FOREST || t === T.HIGHLAND) {
      const dark = t === T.FOREST ? '#28613a' : t === T.HIGHLAND ? '#5f7f4f' : '#478839';
      const light = t === T.FOREST ? '#56a35b' : t === T.HIGHLAND ? '#a2c085' : '#86c765';
      const tufts = t === T.FOREST ? 2 : 3;
      for (let i = 0; i < tufts; i++) {
        const px = x + 6 + r(10 + i) * 36, py = y + 8 + r(20 + i) * 34;
        ctx.strokeStyle = i % 2 ? dark : light;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1.4; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px, py); ctx.quadraticCurveTo(px - 2, py - 4, px - 4 + r(30 + i) * 3, py - 6 - r(40 + i) * 3);
        ctx.moveTo(px + 2, py); ctx.quadraticCurveTo(px + 3, py - 4, px + 5, py - 5 - r(50 + i) * 3);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // flowers
      if (r(1) > (t === T.FOREST ? 0.9 : 0.86)) {
        const fx = x + 8 + r(2) * 32, fy = y + 8 + r(3) * 32;
        const cols = ['#fff4d6', '#ffe27a', '#ffb1c8', '#c7b3ff', '#bfe8ff'];
        const col = cols[pick(4, cols.length)];
        ctx.fillStyle = '#3f7f3b'; ctx.fillRect(fx - 0.7, fy, 1.4, 5);
        ctx.fillStyle = col;
        for (let k = 0; k < 5; k++) {
          const a = k / 5 * Math.PI * 2 + r(5);
          ctx.beginPath(); ctx.arc(fx + Math.cos(a) * 2.6, fy + Math.sin(a) * 2.6, 1.8, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#ffb63c'; ctx.beginPath(); ctx.arc(fx, fy, 1.4, 0, Math.PI * 2); ctx.fill();
      }
      if (t === T.FOREST && r(2) > 0.78) {
        // fallen leaves
        const lx = x + 8 + r(6) * 32, ly = y + 8 + r(7) * 32;
        ctx.fillStyle = r(8) > 0.5 ? 'rgba(214,143,66,0.55)' : 'rgba(120,160,70,0.6)';
        ctx.beginPath(); ctx.ellipse(lx, ly, 3, 1.7, r(9) * 3, 0, Math.PI * 2); ctx.fill();
      }
      if (t === T.HIGHLAND && r(3) > 0.8) {
        const px = x + 10 + r(4) * 28, py = y + 10 + r(5) * 28;
        ctx.fillStyle = 'rgba(110,115,108,0.55)';
        ctx.beginPath(); ctx.ellipse(px, py, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(190,195,185,0.45)';
        ctx.beginPath(); ctx.ellipse(px - 1, py - 1, 2.5, 1.4, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else if (t === T.SNOW) {
      ctx.strokeStyle = 'rgba(150,185,214,0.4)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (let i = 0; i < 2; i++) {
        const px = x + 8 + r(10 + i) * 30, py = y + 10 + r(20 + i) * 30;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + 6, py - 3, px + 13, py); ctx.stroke();
      }
      if (r(1) > 0.72) {
        const px = x + 10 + r(2) * 28, py = y + 10 + r(3) * 28;
        ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(px - 4, py); ctx.lineTo(px + 4, py); ctx.moveTo(px, py - 4); ctx.lineTo(px, py + 4); ctx.stroke();
      }
    } else if (t === T.SAND) {
      ctx.fillStyle = 'rgba(160,128,74,0.28)';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.arc(x + r(10 + i) * 44, y + r(20 + i) * 44, 1.2 + r(30 + i) * 1.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,246,214,0.45)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      const px = x + 8 + r(1) * 26, py = y + 10 + r(2) * 28;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + 5, py - 3, px + 10, py); ctx.stroke();
      if (r(3) > 0.86) {
        const sx = x + 14 + r(4) * 22, sy = y + 14 + r(5) * 22;
        ctx.fillStyle = '#ffeedd'; ctx.beginPath(); ctx.arc(sx, sy, 3, 0, Math.PI); ctx.fill();
        ctx.fillStyle = 'rgba(180,142,100,0.5)'; ctx.beginPath(); ctx.arc(sx, sy, 1.4, 0, Math.PI * 2); ctx.fill();
      }
    } else if (t === T.DESERT) {
      ctx.strokeStyle = 'rgba(160,112,56,0.34)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      const px = x + 4 + r(1) * 18, py = y + 12 + r(2) * 24;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + 12, py - 8, px + 26, py); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,236,188,0.35)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(px + 3, py + 3); ctx.quadraticCurveTo(px + 13, py - 3, px + 24, py + 2); ctx.stroke();
      if (r(3) > 0.9) {
        const cxp = x + 16 + r(4) * 14, cyp = y + 16 + r(5) * 12;
        ctx.fillStyle = 'rgba(120,164,72,0.85)';
        ctx.beginPath(); ctx.roundRect(cxp - 3, cyp - 12, 6, 20, 3); ctx.fill();
        ctx.beginPath(); ctx.roundRect(cxp - 9, cyp - 7, 5, 9, 2.5); ctx.fill();
        ctx.beginPath(); ctx.roundRect(cxp + 4, cyp - 10, 5, 9, 2.5); ctx.fill();
        ctx.fillStyle = 'rgba(40,90,50,0.45)'; ctx.fillRect(cxp - 6, cyp + 2, 12, 3);
      }
    } else if (t === T.ASH) {
      ctx.strokeStyle = 'rgba(28,22,26,0.5)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      const px = x + 8 + r(1) * 28, py = y + 8 + r(2) * 28;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 6 + r(3) * 6, py + 4); ctx.lineTo(px + 10, py + 11); ctx.stroke();
      if (r(4) > 0.7) {
        ctx.fillStyle = 'rgba(255,128,48,0.75)';
        ctx.beginPath(); ctx.arc(x + 10 + r(5) * 26, y + 10 + r(6) * 26, 1.8, 0, Math.PI * 2); ctx.fill();
      }
    } else if (t === T.SWAMP) {
      if (r(1) > 0.5) {
        const px = x + 10 + r(2) * 24, py = y + 12 + r(3) * 24;
        ctx.fillStyle = 'rgba(40,76,78,0.35)';
        ctx.beginPath(); ctx.ellipse(px, py, 10 + r(4) * 6, 4 + r(5) * 2, r(6), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(150,200,170,0.22)';
        ctx.beginPath(); ctx.ellipse(px - 2, py - 1, 4, 1.5, r(6), 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(131,176,94,0.6)'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
      for (let i = 0; i < 2; i++) {
        const px = x + 6 + r(10 + i) * 34, py = y + 12 + r(20 + i) * 30;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - 2, py - 11 - r(30 + i) * 4); ctx.moveTo(px + 2, py); ctx.lineTo(px + 4, py - 8); ctx.stroke();
      }
    } else if (t === T.LAVA) {
      ctx.strokeStyle = 'rgba(255,214,102,0.55)'; ctx.lineWidth = 1.5;
      const px = x + 8 + r(1) * 20, py = y + 8 + r(2) * 26;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + 8, py - 4, px + 16, py + 2); ctx.stroke();
    } else if (t === T.WATER || t === T.DEEP) {
      // faint depth shading
      if (r(1) > 0.6) {
        ctx.fillStyle = t === T.DEEP ? 'rgba(10,50,86,0.28)' : 'rgba(160,225,245,0.13)';
        ctx.beginPath(); ctx.ellipse(x + 10 + r(2) * 24, y + 10 + r(3) * 24, 10, 5, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  // --- queries --------------------------------------------------------------
  forEachChunkNear(x, y, radiusChunks, fn) {
    const [pcx, pcy] = chunkOf(x, y);
    for (let cy = pcy - radiusChunks; cy <= pcy + radiusChunks; cy++) {
      for (let cx = pcx - radiusChunks; cx <= pcx + radiusChunks; cx++) {
        fn(this.ensureChunk(cx, cy), cx, cy);
      }
    }
  }

  // solid nodes near a point (for collision)
  solidsNear(x, y, radius) {
    const out = [];
    const [pcx, pcy] = chunkOf(x, y);
    const span = Math.ceil((radius + CHUNK_PX) / CHUNK_PX);
    for (let cy = pcy - span; cy <= pcy + span; cy++) {
      for (let cx = pcx - span; cx <= pcx + span; cx++) {
        const ch = this.ensureChunk(cx, cy);
        for (const n of ch.nodes) {
          if (n.dead || !n.solid) continue;
          if (Math.abs(n.x - x) < radius + 30 && Math.abs(n.y - y) < radius + 30) out.push(n);
        }
      }
    }
    return out;
  }

  biomeAt(x, y) { return this.regionAt(x, y); }
}

export { CHUNK_PX };
