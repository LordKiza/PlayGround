// World-space projectiles, weather, and track/blood clues.
import * as THREE from 'three';
import { clamp, lerp, damp, mulberry32, TAU, canvasTexture } from './utils.js';
import { terrainHeight, WATER_LEVEL } from './terrain.js';
import { hitAnimal } from './animals.js';

const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const FWD = new THREE.Vector3(0, 0, 1);

// ------------------------------------------------------------------ clues
function makePrintTexture() {
  return canvasTexture(64, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(20, 15, 10, 0.82)';
    // cloven hoof print
    ctx.beginPath(); ctx.ellipse(23, 35, 7, 14, 0.25, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(41, 35, 7, 14, -0.25, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(32, 54, 3, 4, 0, 0, TAU); ctx.fill();
  }, { repeat: false });
}
function makeBloodTexture() {
  return canvasTexture(64, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const rng = mulberry32(51);
    for (let i = 0; i < 16; i++) {
      const a = rng() * TAU, d = rng() * 25;
      ctx.fillStyle = `rgba(${95 + Math.floor(rng() * 55)},${10 + Math.floor(rng() * 14)},${8 + Math.floor(rng() * 8)},${0.45 + rng() * 0.45})`;
      ctx.beginPath(); ctx.ellipse(32 + Math.cos(a) * d, 32 + Math.sin(a) * d, 2 + rng() * 8, 1.5 + rng() * 5, a, 0, TAU); ctx.fill();
    }
  }, { repeat: false });
}
function makeScatTexture() {
  return canvasTexture(64, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const rng = mulberry32(90);
    ctx.fillStyle = 'rgba(38, 29, 20, 0.88)';
    for (let i = 0; i < 9; i++) {
      const x = 16 + rng() * 32, y = 20 + rng() * 26;
      ctx.beginPath(); ctx.ellipse(x, y, 3 + rng() * 4, 2 + rng() * 3, rng() * 3, 0, TAU); ctx.fill();
    }
  }, { repeat: false });
}

export class ClueSystem {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group(); this.group.name = 'clues'; scene.add(this.group);
    this.clues = [];
    const tex = { track: makePrintTexture(), blood: makeBloodTexture(), scat: makeScatTexture() };
    this.mats = {
      track: new THREE.MeshBasicMaterial({ map: tex.track, transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      blood: new THREE.MeshBasicMaterial({ map: tex.blood, transparent: true, opacity: 0.86, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
      scat: new THREE.MeshBasicMaterial({ map: tex.scat, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    };
    this.geo = new THREE.PlaneGeometry(1, 1);
    this.max = 70;
  }
  add(type, x, z, opts = {}) {
    if (this.clues.length >= this.max) {
      const old = this.clues.findIndex(c => c.age > 4);
      if (old >= 0) this._remove(old); else return;
    }
    const mat = this.mats[type] || this.mats.track;
    const m = new THREE.Mesh(this.geo, mat);
    const s = (opts.scale || 1) * (type === 'track' ? 0.32 : type === 'blood' ? 0.55 : 0.34);
    m.scale.set(s, s, s);
    m.rotation.set(-Math.PI / 2, 0, -(opts.yaw || 0));
    const inWater = terrainHeight(x, z) < WATER_LEVEL;
    const y = (inWater ? WATER_LEVEL + 0.035 : terrainHeight(x, z) + 0.035);
    m.position.set(x, y, z);
    m.renderOrder = 2;
    this.group.add(m);
    this.clues.push({ mesh: m, type, age: 0, ttl: opts.ttl || (type === 'blood' ? 100 : 150), baseOpacity: mat === this.mats.blood ? 0.86 : 0.72, x, z });
  }
  _remove(i) {
    const c = this.clues[i];
    this.group.remove(c.mesh);
    this.clues.splice(i, 1);
  }
  update(dt) {
    for (let i = this.clues.length - 1; i >= 0; i--) {
      const c = this.clues[i];
      c.age += dt;
      if (c.age > c.ttl) { this._remove(i); continue; }
      // shared materials: fade only very old clues via scale (opacity is shared)
      const k = c.age / c.ttl;
      if (k > 0.86) {
        const s = 1 - (k - 0.86) / 0.14;
        c.mesh.scale.setScalar(Math.max(0.02, c.mesh.scale.x) * 1.0);
        c.mesh.visible = s > 0.12;
      }
    }
  }
  clear() {
    while (this.clues.length) this._remove(this.clues.length - 1);
  }
}

// ------------------------------------------------------------------ projectiles
function arrowMesh() {
  const g = new THREE.Group();
  const shaftMat = new THREE.MeshStandardMaterial({ color: 0x2b2620, roughness: 0.6, metalness: 0.2 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.78, 5), shaftMat);
  shaft.rotation.x = Math.PI / 2; g.add(shaft);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.09, 4), new THREE.MeshStandardMaterial({ color: 0xb9bcc0, roughness: 0.3, metalness: 0.8 }));
  tip.rotation.x = Math.PI / 2; tip.rotation.z = Math.PI / 4; tip.position.z = 0.43; g.add(tip);
  const featherMat = new THREE.MeshBasicMaterial({ color: 0xd8cdb8, side: THREE.DoubleSide });
  const redMat = new THREE.MeshBasicMaterial({ color: 0xb4462e, side: THREE.DoubleSide });
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.055, 0.13), i === 0 ? redMat : featherMat);
    f.position.set(Math.cos(i * 2.094) * 0.022, Math.sin(i * 2.094) * 0.022, -0.33);
    f.rotation.z = i * 2.094; f.rotation.y = Math.PI / 2; g.add(f);
  }
  return g;
}

export class ProjectileSystem {
  constructor(scene, hooks = {}) {
    this.scene = scene; this.hooks = hooks;
    this.list = [];
    this.loose = [];
    this.tracerGeo = new THREE.CylinderGeometry(0.012, 0.004, 1, 5, 1, true);
    this.tracerGeo.rotateX(Math.PI / 2);
    this.tracerMats = {
      bullet: new THREE.MeshBasicMaterial({ color: 0xffdf9a, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false }),
      pellet: new THREE.MeshBasicMaterial({ color: 0xffcf8e, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }),
    };
  }

  // opts: { pos, dir, speed, weapon, isArrow, maxRange, info }
  spawn(opts) {
    const { pos, dir, speed, weapon, isArrow = false, info = {} } = opts;
    const mesh = isArrow ? arrowMesh() : new THREE.Mesh(this.tracerGeo, weapon.pellets > 1 ? this.tracerMats.pellet : this.tracerMats.bullet);
    if (!isArrow) mesh.scale.set(1, 1, 2.6);
    mesh.position.copy(pos);
    if (isArrow) mesh.quaternion.setFromUnitVectors(FWD, dir); else mesh.quaternion.setFromUnitVectors(FWD, dir);
    this.scene.add(mesh);
    const p = {
      pos: pos.clone(), vel: dir.clone().multiplyScalar(speed), mesh, isArrow,
      weaponId: weapon.id, weaponName: weapon.name, damage: weapon.damage,
      gravityScale: weapon.gravityScale ?? 1, drag: weapon.drag ?? 0.04, windFactor: weapon.windFactor ?? 1,
      maxRange: opts.maxRange ?? weapon.maxRange ?? 420, dist: 0, age: 0, attached: false,
      info: { ...info, weaponId: weapon.id, weaponName: weapon.name, distance: 0 },
      trail: 0, wobble: isArrow ? Math.random() * TAU : 0,
      windK: isArrow ? 0.5 : 0.28, trailTimer: 0,
    };
    this.list.push(p);
    return p;
  }

  _removeAt(i) {
    const p = this.list[i];
    if (p.mesh && !p.attached) this.scene.remove(p.mesh);
    this.list.splice(i, 1);
  }

  _stick(p, animal, point) {
    p.attached = true;
    animal.root.updateMatrixWorld(true);
    // Attach mesh to the animal at its aimed hit point, pointing back along the shaft.
    p.mesh.position.copy(point).addScaledVector(p.vel.clone().normalize(), -0.3);
    animal.root.attach(p.mesh);
  }

  update(dt, ctx) {
    for (let i = this.loose.length - 1; i >= 0; i--) {
      const l = this.loose[i]; l.age += dt;
      if (l.age > l.ttl) { this.scene.remove(l.mesh); this.loose.splice(i, 1); }
    }
    const wind = ctx.environment.wind;
    const windSpeed = wind.speed;
    const wx = wind.dir.x * windSpeed, wz = wind.dir.y * windSpeed;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.age += dt;
      let remaining = Math.min(dt, 0.05);
      const maxStep = p.isArrow ? 1 / 90 : 1 / 150;
      let dead = false;
      while (remaining > 1e-6 && !dead) {
        const h = Math.min(remaining, maxStep); remaining -= h;
        // drag + gravity + wind drift
        const dampF = Math.max(0.5, 1 - p.drag * h);
        p.vel.x *= dampF; p.vel.y *= dampF; p.vel.z *= dampF;
        p.vel.x += wx * p.windK * h; p.vel.z += wz * p.windK * h;
        p.vel.y -= 9.81 * p.gravityScale * h;
        const prev = _v.copy(p.pos);
        const prevX = _v.x, prevY = _v.y, prevZ = _v.z;
        p.pos.addScaledVector(p.vel, h);
        const stepLen = p.pos.distanceTo(prev);
        p.dist += stepLen;
        // Animals: choose nearest hit on this segment
        let bestHit = null, bestAnimal = null, bestD = Infinity;
        for (const a of ctx.animals) {
          if (a.dead || a.harvested || a.gone) continue;
          // cheap reject
          const dx = a.root.position.x - prevX, dz = a.root.position.z - prevZ;
          const maxR = (a.isBird && a.flying ? 5 : a.def.dims.bodyL * 1.2 + 3.5) * a.scale + stepLen;
          if (dx * dx + dz * dz > maxR * maxR) continue;
          const hit = hitAnimal(a, prev, p.pos);
          if (hit) {
            const d = hit.point.distanceTo(prev);
            if (d < bestD) { bestD = d; bestHit = hit; bestAnimal = a; }
          }
        }
        if (bestHit) {
          p.info.distance = Math.round(p.dist);
          if (p.isArrow) { this._stick(p, bestAnimal, bestHit.point); }
          this.hooks.onHitAnimal?.(bestAnimal, bestHit.part, p);
          this._removeAt(i); dead = true; break;
        }
        // terrain / water
        const ground = terrainHeight(p.pos.x, p.pos.z);
        if (p.pos.y <= ground + (p.isArrow ? 0.03 : 0.0)) {
          const inWater = ground < WATER_LEVEL;
          p.info.distance = Math.round(p.dist);
          this.hooks.onTerrain?.(p.pos.clone(), inWater, p);
          if (p.isArrow) {
            // a spent arrow stays in the soil for a short while, then vanishes
            p.attached = true;
            p.mesh.position.copy(p.pos); p.mesh.position.y += 0.05;
            p.mesh.quaternion.setFromUnitVectors(FWD, p.vel.clone().normalize());
            this.loose.push({ mesh: p.mesh, age: 0, ttl: 22 });
            this._removeAt(i); dead = true; break;
          }
          this._removeAt(i); dead = true; break;
        }
        if (p.dist >= p.maxRange || p.age > 9) {
          this.hooks.onExpire?.(p);
          this._removeAt(i); dead = true; break;
        }
      }
      if (!dead && p.mesh) {
        p.mesh.position.copy(p.pos);
        if (p.isArrow) {
          // subtle wobble in flight
          p.wobble += dt * 17;
          _v.copy(p.vel).normalize();
          p.mesh.quaternion.setFromUnitVectors(FWD, _v);
          p.mesh.rotateZ(Math.sin(p.wobble) * 0.025);
        }
      }
    }
  }

  clear() {
    for (let i = this.list.length - 1; i >= 0; i--) this._removeAt(i);
    for (const l of this.loose) this.scene.remove(l.mesh);
    this.loose.length = 0;
  }
}

// ------------------------------------------------------------------ weather
export class WeatherSystem {
  constructor(scene) {
    this.scene = scene;
    this.cloud = 0.5; this.rain = 0;
    this.targetCloud = 0.5; this.targetRain = 0;
    this.mode = 'clear';
    this.timer = 170;           // seconds until next natural change
    this.lightning = 0;
    const count = 900;
    const pos = new Float32Array(count * 6);
    this.drops = [];
    const rng = mulberry32(4141);
    for (let i = 0; i < count; i++) {
      this.drops.push({
        x: (rng() - 0.5) * 64, z: (rng() - 0.5) * 64, y: rng() * 26,
        speed: 17 + rng() * 9, len: 0.55 + rng() * 0.65, drift: rng() * 0.5,
      });
    }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.mat = new THREE.LineBasicMaterial({ color: 0xb8ccd2, transparent: true, opacity: 0, depthWrite: false });
    this.lines = new THREE.LineSegments(this.geo, this.mat);
    this.lines.frustumCulled = false; this.lines.visible = false; this.lines.name = 'rain';
    scene.add(this.lines);
    this.time = 0;
  }

  setMode(mode, announce = true) {
    const prev = this.mode;
    this.mode = mode;
    if (mode === 'clear') { this.targetCloud = 0.46; this.targetRain = 0; }
    else if (mode === 'overcast') { this.targetCloud = 0.83; this.targetRain = 0; }
    else if (mode === 'rain') { this.targetCloud = 0.96; this.targetRain = 0.72; this.timer = 190; }
    else if (mode === 'storm') { this.targetCloud = 1.0; this.targetRain = 1.0; this.timer = 150; }
    return prev !== mode && announce;
  }

  roll(weather = null) {
    // weighted random weather; clear dominates so golden hour remains the signature look
    const r = Math.random();
    if (r < 0.46) return 'clear';
    if (r < 0.74) return 'overcast';
    if (r < 0.94) return 'rain';
    return 'storm';
  }

  update(dt, camera, elapsed, wind) {
    this.time += dt;
    this.timer -= dt;
    this.cloud = damp(this.cloud, this.targetCloud, 0.16, dt);
    this.rain = damp(this.rain, this.targetRain, 0.22, dt);
    if (this.lightning > 0) this.lightning = Math.max(0, this.lightning - dt * 2.5);
    const raining = this.rain > 0.02;
    this.lines.visible = raining;
    if (raining) {
      const attr = this.geo.attributes.position;
      const arr = attr.array;
      const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
      const n = Math.floor(this.drops.length * clamp(this.rain * 1.15, 0, 1));
      const wx = wind ? wind.dir.x * 2.6 : 0.8, wz = wind ? wind.dir.y * 2.6 : 0.5;
      for (let i = 0; i < this.drops.length; i++) {
        const d = this.drops[i];
        if (i >= n) { arr[i * 6 + 1] = -9999; arr[i * 6 + 4] = -9999; continue; }
        const fall = (d.y - ((this.time * d.speed + d.drift * 13) % 26) + 26) % 26;
        const x = cx + d.x + wx * (fall / 20), z = cz + d.z + wz * (fall / 20);
        const y = cy + 16 - fall;
        const len = d.len * (1 + this.rain * 0.3);
        arr[i * 6] = x; arr[i * 6 + 1] = y; arr[i * 6 + 2] = z;
        arr[i * 6 + 3] = x + wx * 0.045 * len * 4; arr[i * 6 + 4] = y - len; arr[i * 6 + 5] = z + wz * 0.045 * len * 4;
      }
      attr.needsUpdate = true;
      this.mat.opacity = 0.28 + this.rain * 0.3;
    }
    return { cloud: this.cloud, rain: this.rain };
  }
}
