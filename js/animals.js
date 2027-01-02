import * as THREE from 'three';
import { SPECIES } from './species.js';
import { buildQuadruped } from './models_quad.js';
import { buildBird } from './models_bird.js';
import { compactAnimalModel, bakeVertexColoredProxy } from './lod.js';
import { clamp, lerp, damp, TAU, angleDelta, mulberry32, smoothstep } from './utils.js';
import { terrainHeight, terrainSlope, WATER_LEVEL, LAKE, CAMP } from './terrain.js';

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _wp = new THREE.Vector3();

function varyColor(hex, rng, amount = 0.07) {
  const c = new THREE.Color(hex);
  c.offsetHSL((rng() - 0.5) * 0.025, (rng() - 0.5) * 0.1, (rng() - 0.5) * amount);
  return '#' + c.getHexString();
}

function makeColors(def, rng, male) {
  const c = {};
  for (const k of Object.keys(def.colors)) c[k] = varyColor(def.colors[k], rng, k === 'antler' ? 0.08 : 0.075);
  // Sexual dimorphism in plumage / coats
  if (!male) {
    if (def.shape === 'pheasant') Object.assign(c, { main: '#9a7a54', belly: '#6f5a42', dark: '#5a4431', wing: '#8b6e4d', wingTip: '#5a4835', head: '#84694a', wattle: '#a6815c', beak: '#b9a57e', tail: '#8b6b47' });
    if (def.shape === 'mallard') Object.assign(c, { head: '#8c7152', main: '#9d8463', belly: '#b6a387', dark: '#5f4c37', wing: '#8a7355', wingTip: '#e6dfd2', beak: '#c98f3d', wattle: '#d8d1c3' });
    if (def.shape === 'turkey') Object.assign(c, { main: '#493729', wing: '#57422f', tail: '#5a3f29' });
    if (def.shape === 'fox') Object.assign(c, { main: '#a26539', leg: '#3b2a1f' });
  }
  return c;
}

export class Animal {
  constructor(def, opts = {}) {
    if (typeof def === 'string') def = SPECIES[def];
    this.def = def;
    this.species = def.id;
    this.category = def.category;
    this.rng = mulberry32(opts.seed ?? ((Math.random() * 1e9) | 0));
    const rng = this.rng;
    this.male = opts.male !== undefined ? opts.male : rng() < 0.62;
    this.trophy = !!opts.trophy;
    this.habitat = def.water ? 'water' : 'land';
    this.waterbird = !!def.water;
    this.upland = !!def.upland;
    this.scale = (opts.scale ?? 1) * (this.male ? 1.0 : 0.9) * (this.trophy ? 1.13 : 1.0);
    this.weight = lerp(def.weights[0], def.weights[1], this.male ? 0.42 + rng() * 0.52 : 0.18 + rng() * 0.4) * (this.trophy ? 1.08 : 1);
    this.maxHealth = def.health * (this.trophy ? 1.14 : 1) * (this.male ? 1 : 0.9);
    this.health = this.maxHealth;
    this.bleed = 0; this.wounded = false; this.dead = false; this.harvested = false; this.gone = false;
    this.detect = 0; this.spotted = false; this.lastHit = null; this.killedInstantly = false;
    this.flinch = 0; this.deadTime = 0; this.deathSide = 1; this.harvestTimer = 0;
    this.speed = 0; this.yaw = opts.yaw ?? rng() * TAU;
    this.homeX = opts.x; this.homeZ = opts.z;
    this.state = this.waterbird ? 'float' : (this.upland ? 'peck' : 'graze');
    this.sense = { sight: 0, hear: 0, smell: 0 }; this.playerDist = 999; this.senseLos = false;
    this.thinkTimer = rng() * 0.16; this.thinkDt = 0.16;
    this.grazeTimer = 2 + rng() * 6; this.alertTimer = 0; this.fleeTimer = 0; this.approachTimer = 0; this.stalkTimer = 0; this.attackCooldown = 0;
    this.target = new THREE.Vector2(opts.x, opts.z);
    this.approachTarget = new THREE.Vector2();
    this.walkPhase = rng() * 10; this.flapPhase = rng() * 10; this.hopPhase = 0; this.hopY = 0;
    this.breathPhase = rng() * TAU; this.flightBlend = 0; this.wingSpanBlend = 0; this.strut = false; this.strutTimer = 1 + rng() * 4;
    this.flying = false; this.flyTimer = 0; this.flySpeed = def.flySpeed || 0; this.flyTurn = 0; this.vy = 0; this.targetAlt = 0;
    this.velX = 0; this.velY = 0; this.velZ = 0; this.landedWater = false; this.lastCall = -99; this.avoidDir = rng() < 0.5 ? 1 : -1;
    this.grazing = rng() < 0.6;
    this.markerData = [];

    // --- model ---
    this.root = new THREE.Group();
    this.model = new THREE.Group();
    this.root.add(this.model);
    const colors = makeColors(def, rng, this.male);
    const buildOpts = { male: this.male, antlerScale: this.trophy ? (def.maleAntlers ? def.maleAntlers[1] : 1.08) : (def.maleAntlers ? def.maleAntlers[0] : 1.0) };
    this.parts = def.builder === 'bird' ? buildBird(def, colors, rng, buildOpts) : buildQuadruped(def, colors, rng, buildOpts);
    this.model.add(this.parts.model);
    this.model.scale.setScalar(this.scale);
    this.root.rotation.y = this.yaw;

    // Collapse the many small procedural meshes into a handful of merged ones,
    // then bake a single-mesh proxy for distance rendering.
    this.isBird = def.builder === 'bird';
    compactAnimalModel(this.parts, this.isBird);
    this.proxy = bakeVertexColoredProxy(this.parts.model);
    if (this.proxy) { this.proxy.visible = false; this.model.add(this.proxy); }
    this.lod = 2;
    for (const m of this.parts.hitMarkers) {
      this.markerData.push({ obj: m.obj, r: m.r * this.scale, part: m.part });
    }
    this.torso = this.parts.torso; this.neck = this.parts.neck; this.head = this.parts.head; this.legs = this.parts.legs; this.wings = this.parts.wings; this.tail = this.parts.tail;
    this.bodyH = this.isBird ? this.parts.bodyH : def.dims.bodyH;
    this.standH = this.isBird ? this.parts.standHeight * this.scale : 0;

    // --- initial placement ---
    this.root.position.x = opts.x; this.root.position.z = opts.z;
    if (this.isBird) {
      if (this.habitat === 'water') {
        this.root.position.y = WATER_LEVEL + this.bodyH * this.scale * 0.16;
        this.target.set(opts.x, opts.z);
      } else {
        this.root.position.y = terrainHeight(opts.x, opts.z) + this.standH;
      }
    } else {
      this.root.position.y = terrainHeight(opts.x, opts.z);
    }
    this.posY = this.root.position.y;
    if (opts.flying) {
      this.root.position.y = opts.altitude ?? (terrainHeight(opts.x, opts.z) + 18);
      this.flying = true; this.state = 'fly'; this.flySpeed = def.flySpeed || 9; this.targetAlt = this.root.position.y; this.flyTurn = 0; this.flyTimer = 1;
    }
    if (this.waterbird) this._chooseFloatTarget(rng);
  }

  get fleeThreshold() { return 0.6 + (1 - this.def.flighty) * 0.32; }
  get alertThreshold() { return 0.24 + (1 - this.def.flighty) * 0.18; }
  get position() { return this.root.position; }
  get displayName() { return `${this.def.name}`; }
  get sexName() { return this.male ? this.def.sexes[0] : this.def.sexes[1]; }
  get isPredator() { return !!this.def.predator; }
  /** Only marked predators with attack data are allowed to stalk and attack. */
  get isAggressive() { return this.isPredator && (this.def.aggression || 0) > 0.3 && !!this.def.attackRange; }

  /** 0 = hidden, 1 = baked far proxy, 2 = animated detailed model. */
  setLOD(lod) {
    if (this.lod === lod) return;
    this.lod = lod;
    this.root.visible = lod > 0;
    if (this.parts) this.parts.model.visible = lod === 2;
    if (this.proxy) this.proxy.visible = lod === 1;
  }

  /** Enable/disable shadow casting on the near-LOD meshes (proxy never casts). */
  setShadowCasting(on) {
    if (this._shadowOn === on || !this.parts) return;
    this._shadowOn = on;
    this.parts.model.traverse(o => { if (o.isMesh) o.castShadow = on; });
  }

  _call(ctx, kind) {
    if (!ctx) return;
    const now = ctx.elapsed || 0;
    if (now - this.lastCall < 1.0) return;
    this.lastCall = now;
    ctx.onSound?.(this, kind);
  }

  _groundAt(x, z) { return terrainHeight(x, z); }
  _waterAt(x, z) { return terrainHeight(x, z) < WATER_LEVEL - 0.25; }

  _hasLOS(ctx, dx, dz, dist) {
    const px = ctx.playerPos.x, pz = ctx.playerPos.z;
    const py = ctx.playerPos.y + (ctx.eyeHeight || 1.65);
    const ax = this.root.position.x, az = this.root.position.z;
    const ay = this.root.position.y + (this.isBird ? this.bodyH * this.scale * 0.4 : this.bodyH * this.scale * 0.9);
    for (let i = 1; i <= 3; i++) {
      const t = i / 4;
      const h = terrainHeight(lerp(ax, px, t), lerp(az, pz, t));
      if (h > lerp(ay, py, t) + 0.45) return false;
    }
    return true;
  }

  _chooseWanderTarget() {
    const def = this.def, rng = this.rng;
    for (let tries = 0; tries < 10; tries++) {
      const a = rng() * TAU, d = 4 + rng() * 12;
      const tx = this.homeX + Math.cos(a) * d, tz = this.homeZ + Math.sin(a) * d;
      if (this._canStand(tx, tz)) { this.target.set(tx, tz); return; }
    }
    this.target.set(this.homeX, this.homeZ);
  }
  _canStand(x, z) {
    const h = terrainHeight(x, z);
    if (h < WATER_LEVEL + (this.def.shape === 'moose' ? 0.2 : 0.55)) return false;
    if (terrainSlope(x, z) > 0.45) return false;
    if (Math.hypot(x - CAMP.x, z - CAMP.z) < 13 && this.isPredator) return false;
    return true;
  }
  _chooseFloatTarget(rng = this.rng) {
    for (let i = 0; i < 12; i++) {
      const a = rng() * TAU, d = 1 + rng() * 9;
      const tx = this.homeX + Math.cos(a) * d, tz = this.homeZ + Math.sin(a) * d;
      const h = terrainHeight(tx, tz);
      if (h < WATER_LEVEL - 0.7) { this.target.set(tx, tz); return; }
    }
    this.target.set(LAKE.x + (rng() - 0.5) * 10, LAKE.z + 20 + rng() * 8);
  }

  // ---------------------------------------------------------------- senses
  _updateSenses(ctx, dt) {
    const def = this.def, p = ctx.playerPos, r = this.root.position;
    const dx = p.x - r.x, dz = p.z - r.z;
    const dist = Math.hypot(dx, dz) || 0.01;
    this.playerDist = dist;
    let sight = 0, hear = 0, smell = 0;
    const night = ctx.night || 0;
    const nightFactor = 1 - night * 0.58;
    const los = this._hasLOS(ctx, dx, dz, dist);
    this.senseLos = los;
    if (!this.flying && dist < def.sight * 1.08 && los) {
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
      const cosAng = (fx * dx + fz * dz) / dist;
      const halfFov = this.waterbird ? -0.25 : 0.36;
      if (cosAng > halfFov || dist < 8) {
        let s = (1 - dist / (def.sight * 1.08)) * nightFactor;
        if (ctx.stance === 'crouch') s *= 0.6; else if (ctx.stance === 'prone') s *= 0.34;
        if (ctx.playerSpeed < 0.25) s *= 0.58;
        if (ctx.playerSpeed > 5.2) s *= 1.55;
        if (this.state === 'graze' || this.state === 'peck' || this.state === 'float') s *= 0.7;
        if (this.state === 'wander') s *= 0.88;
        if (this.state === 'alert') s *= 1.25;
        this.spotted = true;
        sight = s * 1.28;
      }
    }
    const hearR = ctx.noiseRadius * (def.hearing / 70) * (this.flying ? 0.5 : 1);
    if (hearR > 0.5 && dist < hearR) hear = clamp(1.1 - dist / hearR) * (0.7 + Math.min(1.2, ctx.playerSpeed * 0.11));
    if (!this.flying && dist < 68 && ctx.windSpeed > 0.15) {
      const nx = dx / dist, nz = dz / dist;
      const dot = nx * ctx.windDir.x + nz * ctx.windDir.y; // negative => player is upwind of animal
      if (dot < -0.28) {
        let w = clamp(-dot) * (1 - dist / 68) * (0.55 + ctx.windSpeed / 7.5);
        w *= los ? 1 : 0.35;
        if (this.state === 'graze' || this.state === 'peck' || this.state === 'float') w *= 1.18;
        smell = w;
      }
    }
    this.sense.sight = sight; this.sense.hear = hear; this.sense.smell = smell;
    const gain = sight + hear + smell * 1.08;
    if (gain > 0.025) this.detect = clamp(this.detect + gain * 0.92 * dt, 0, 1);
    else this.detect = clamp(this.detect - (this.state === 'flee' || this.state === 'stalk' ? 0.015 : 0.075) * dt, 0, 1);
    if (this.dead || this.flying) return;

    // Only aggressive predators may stalk; all other species stay defensive.
    if (this.isAggressive && this.habitat === 'land' && this.state !== 'stalk' && this.state !== 'flee' && ctx.playerHealth > 0 && !ctx.inCamp) {
      const nightBoost = night > 0.45 ? 1.22 : 1;
      const ar = (def.aggroRadius || 0) * (this.wounded ? 1.3 : 1) * nightBoost;
      const closeTrigger = ar * 0.42;
      if (dist < ar && (this.wounded || this.detect > 0.27 || dist < closeTrigger)) {
        this._startStalk(ctx);
        return;
      }
    }
    if (this.detect >= this.fleeThreshold && this.state !== 'flee' && this.state !== 'stalk' && this.state !== 'approach') {
      this._startFlee(ctx);
    } else if (this.detect >= this.alertThreshold && ['graze', 'wander', 'peck', 'float'].includes(this.state)) {
      this._alert(ctx);
    } else if (this.detect >= this.fleeThreshold && this.state === 'approach') {
      this._startFlee(ctx);
    }
  }

  _alert(ctx) {
    if (this.dead) return;
    this.state = 'alert'; this.alertTimer = 0; this.speed = 0;
    this._call(ctx, 'alert');
  }

  _startFlee(ctx) {
    if (this.dead || this.harvested || this.flying) return;
    if (this.upland && this.habitat === 'land') {
      if (this.playerDist < 38 || this.wounded || this.detect > 0.9) { this.flush(ctx); return; }
    }
    if (this.waterbird) { this.takeOff(ctx); return; }
    if (this.isAggressive && this.playerDist < 44) { this._startStalk(ctx); return; }
    this.state = 'flee';
    this.fleeTimer = this.wounded ? 10 + this.rng() * 5 : 5 + this.rng() * 4.5;
    this.detect = 1;
    this._call(ctx, 'alarm');
  }

  _startStalk(ctx) {
    if (this.dead || !this.isAggressive) return;
    this.state = 'stalk'; this.stalkTimer = 18; this.detect = 1; this.speed = Math.max(this.speed, 1);
    this._call(ctx, 'threat');
  }

  flush(ctx) {
    if (this.dead || this.flying || this.harvested) return;
    if (!this.isBird) { this._startFlee(ctx); return; }
    this._takeOff(ctx, true);
  }

  takeOff(ctx) { this.flush(ctx); }

  _takeOff(ctx, fromLand = false) {
    if (this.dead || this.flying || this.harvested) return;
    const p = ctx.playerPos, r = this.root.position;
    this.flying = true; this.state = 'fly'; this.flyTimer = 0;
    const def = this.def;
    this.flySpeed = (def.flySpeed || 9) * (0.92 + this.rng() * 0.18);
    let ax = r.x - p.x, az = r.z - p.z; const len = Math.hypot(ax, az) || 1; ax /= len; az /= len;
    const drift = (this.rng() < 0.5 ? -1 : 1) * (0.25 + this.rng() * 0.3);
    let dirX = ax * Math.cos(drift) - az * Math.sin(drift), dirZ = ax * Math.sin(drift) + az * Math.cos(drift);
    this.yaw = Math.atan2(dirX, dirZ);
    this.flyTurn = (this.rng() < 0.5 ? -1 : 1) * (0.13 + this.rng() * 0.16);
    const ground = terrainHeight(r.x, r.z);
    this.targetAlt = fromLand ? Math.max(ground + 6 + this.rng() * 5, r.y + 5) : Math.max(WATER_LEVEL + 11 + this.rng() * 8, ground + 7);
    this.vy = fromLand ? 2.6 : 2.2;
    this.velX = Math.sin(this.yaw) * this.flySpeed; this.velY = this.vy; this.velZ = Math.cos(this.yaw) * this.flySpeed;
    this.wingSpanBlend = 0.2;
    this.detect = 1;
    this._call(ctx, 'flush');
  }

  lure(ctx) {
    if (this.dead || this.flying || this.harvested || this.gone || !this.def.lure || this.wounded) return false;
    if (['flee', 'stalk'].includes(this.state)) return false;
    this.detect = clamp(this.detect + 0.24, 0, 1);
    this._call(ctx, 'answer');
    if (this.waterbird) {
      if (this.state !== 'float') return true;
      this.state = 'alert'; this.alertTimer = 0.6; this.speed = 0;
      const p = ctx.playerPos; this.target.set(LAKE.x + (this.rng() - 0.5) * 12, LAKE.z + 24 + this.rng() * 8);
      return true;
    }
    if (this.upland) {
      this.state = 'alert'; this.alertTimer = 0; this.speed = 0;
      return true;
    }
    const rng = this.rng, p = ctx.playerPos, r = this.root.position;
    const base = Math.atan2(r.x - p.x, r.z - p.z) + (rng() - 0.5) * 0.7;
    let d = 15 + rng() * 9;
    let tx = p.x + Math.sin(base) * d, tz = p.z + Math.cos(base) * d;
    if (!this._canStand(tx, tz) || Math.hypot(tx - this.homeX, tz - this.homeZ) > this.def.homeRange * 1.6) {
      tx = p.x + Math.sin(base) * 11; tz = p.z + Math.cos(base) * 11;
    }
    this.approachTarget.set(tx, tz);
    this.state = 'approach'; this.approachTimer = 11; this.alertTimer = 0;
    return true;
  }

  hearNoise(x, z, radius, type, ctx) {
    if (this.dead || this.harvested || this.gone) return;
    const dist = Math.hypot(x - this.root.position.x, z - this.root.position.z);
    const def = this.def;
    const reach = radius * (0.7 + def.hearing / 230);
    if (dist > reach) return;
    const f = 1 - dist / reach;
    if (type === 'shot') {
      this.detect = clamp(this.detect + 0.28 + f * 0.55, 0, 1);
      if (this.flying) { this.flySpeed = Math.min(def.flySpeed * 1.22, this.flySpeed + 2.2); return; }
      if (this.upland) { if (dist < 40 || this.wounded) this.flush(ctx); return; }
      if (this.waterbird) { if (dist < 72 || this.wounded) this.takeOff(ctx); return; }
      if (this.detect >= this.fleeThreshold && this.state !== 'stalk') this._startFlee(ctx);
      else if (this.detect >= this.alertThreshold && ['graze', 'wander'].includes(this.state)) this._alert(ctx);
    }
  }

  // ---------------------------------------------------------------- combat
  takeHit(part, baseDamage, info = {}, ctx = null) {
    if (this.dead || this.harvested || this.gone) return { dead: true, already: true, part, animal: this };
    const mults = { head: 2.35, neck: 1.45, vital: 1.7, body: 1.0, leg: 0.5 };
    const mult = mults[part] ?? 1;
    let dmg = baseDamage * mult;
    if (part === 'leg') dmg = Math.min(dmg, this.maxHealth * 0.58);
    if (part === 'body' && this.def.shape === 'bison' && baseDamage < 50) dmg *= 0.75;
    this.health -= dmg;
    this.wounded = true;
    this.flinch = 1;
    this.bleed = Math.max(this.bleed, part === 'vital' ? 9.5 : part === 'neck' ? 6.8 : part === 'body' ? 3.8 : 1.4);
    this.lastHit = { part, damage: dmg, baseDamage, ...info, mult };
    const lethal = this.health <= 0 || (part === 'head' && dmg > this.maxHealth * 0.5);
    if (lethal) { this._die(info, true, ctx); return { dead: true, part, damage: dmg, mult, animal: this }; }
    if (this.flying) return { dead: false, part, damage: dmg, mult, animal: this };
    if (ctx) {
      const p = ctx.playerPos;
      this.playerDist = Math.hypot(p.x - this.root.position.x, p.z - this.root.position.z);
      if (this.isAggressive && this.playerDist < 46) this._startStalk(ctx);
      else if (this.state !== 'stalk') this._startFlee(ctx);
    }
    return { dead: false, part, damage: dmg, mult, animal: this };
  }

  _die(info, instant, ctx) {
    if (this.dead) return;
    const wasFlying = this.flying;
    this.dead = true; this.killedInstantly = !!instant; this.deathTime = 0; this.speed = 0; this.detect = 1;
    const yaw = this.yaw;
    const dx = info?.dir?.x ?? Math.sin(yaw), dz = info?.dir?.z ?? Math.cos(yaw);
    const cross = Math.sin(yaw) * dz - Math.cos(yaw) * dx;
    this.deathSide = cross >= 0 ? 1 : -1;
    if (wasFlying) {
      this.state = 'falling'; this.flying = true;
      this.fallVel = new THREE.Vector3(this.velX || Math.sin(yaw) * this.flySpeed, Math.max(-1, this.velY || 0), this.velZ || Math.cos(yaw) * this.flySpeed);
      this.spin = (this.rng() < 0.5 ? -1 : 1) * (3 + this.rng() * 3);
    } else {
      this.flying = false; this.state = 'dead';
      this.deadRestY = this._deadGroundY();
    }
    ctx?.onDeath?.(this, !!instant);
  }

  _deadGroundY() {
    const x = this.root.position.x, z = this.root.position.z;
    const h = terrainHeight(x, z);
    if (this.isBird) {
      if (h < WATER_LEVEL) return WATER_LEVEL + this.bodyH * this.scale * 0.12;
      return h + this.standH * 0.26;
    }
    return h + 0.04 * this.scale;
  }

  harvest(ctx) {
    if (!this.dead || this.harvested) return false;
    if (this.state === 'falling') return false;
    this.harvested = true; this.harvestTimer = 0.9;
    return true;
  }

  // ---------------------------------------------------------------- update
  update(ctx, dt) {
    if (this.gone) return;
    const def = this.def, r = this.root.position, rng = this.rng;
    const elapsed = ctx.elapsed;
    this.flinch = Math.max(0, this.flinch - dt * 3.2);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.harvested) {
      this.harvestTimer -= dt;
      r.y -= dt * 0.4;
      const s = Math.max(0.05, this.root.scale.x * (1 - dt * 1.8));
      this.root.scale.setScalar(s);
      if (this.harvestTimer <= 0) this.gone = true;
      return;
    }
    if (this.dead) { this._updateDead(ctx, dt); if (this.lod === 2) this._updateModel(ctx, dt, 0); return; }

    // bleeding
    if (this.wounded) {
      this.health -= this.bleed * dt;
      this.bloodTimer = (this.bloodTimer || 0) - dt;
      if (this.bloodTimer <= 0 && this.speed > 0.5) {
        this.bloodTimer = this.flying ? 0.25 : 0.85;
        ctx.dropBlood?.(this);
      }
      if (this.health <= 0) {
        this._die(this.lastHit || {}, false, ctx);
        return;
      }
    }

    // senses every ~0.16s
    this.thinkTimer -= dt;
    if (this.thinkTimer <= 0 && !this.flying) {
      const st = 0.16 - Math.min(0.1, this.thinkTimer);
      this.thinkTimer = 0.16; this.thinkDt = st;
      this._updateSenses(ctx, st);
    }
    this.updateAI(ctx, dt);
    if (this.lod === 2) this._updateModel(ctx, dt, this.speed);
  }

  updateAI(ctx, dt) {
    const def = this.def, r = this.root.position, rng = this.rng;
    const p = ctx.playerPos;
    const dxp = p.x - r.x, dzp = p.z - r.z, distP = Math.hypot(dxp, dzp) || 0.01;
    this.playerDist = distP;

    if (this.flying) { this._updateFlight(ctx, dt); return; }

    if (this.habitat === 'water') {
      // waterfowl afloat
      const targetY = WATER_LEVEL + this.bodyH * this.scale * 0.16 + Math.sin(ctx.elapsed * 1.5 + this.breathPhase) * 0.022 * this.scale;
      r.y = damp(r.y, targetY, 5, dt);
      const tx = this.target.x - r.x, tz = this.target.y - r.z, td = Math.hypot(tx, tz);
      if (this.state === 'float') {
        if (td > 0.8) {
          const desired = Math.atan2(tx, tz);
          this.yaw += clamp(angleDelta(this.yaw, desired), -1.2 * dt, 1.2 * dt);
          this.speed = damp(this.speed, 0.34 + 0.15 * Math.sin(ctx.elapsed * 0.5 + this.breathPhase), 2, dt);
          this._moveLand(dt, desired, this.speed, ctx, 0.5, true);
        } else {
          this.speed = damp(this.speed, 0, 4, dt);
          this.grazeTimer -= dt;
          if (this.grazeTimer <= 0) { this.grazeTimer = 4 + rng() * 6; this._chooseFloatTarget(); }
        }
        if (this.sense.hear > 0.45) { this.takeOff(ctx); return; }
        if (this.detect >= this.fleeThreshold) { this.takeOff(ctx); return; }
      } else if (this.state === 'alert') {
        this.speed = damp(this.speed, 0.05, 3, dt);
        this.alertTimer += dt;
        const desired = Math.atan2(dxp, dzp);
        this.yaw += clamp(angleDelta(this.yaw, desired), -1.6 * dt, 1.6 * dt);
        if (this.detect >= this.fleeThreshold) { this.takeOff(ctx); return; }
        if (this.alertTimer > 2.2 && this.detect < this.alertThreshold * 0.7) { this.state = 'float'; this.grazeTimer = 2 + rng() * 3; }
      }
      r.x = clamp(r.x, LAKE.x - 45, LAKE.x + 45); r.z = clamp(r.z, LAKE.z - 41, LAKE.z + 41);
      this.root.position.copy(r);
      return;
    }

    // Land animals
    switch (this.state) {
      case 'graze': {
        this.speed = damp(this.speed, 0, 5, dt);
        this.grazeTimer -= dt;
        if (this.grazeTimer <= 0) {
          if (rng() < 0.68) { this._chooseWanderTarget(); this.state = 'wander'; this.wanderTimer = 8 + rng() * 8; }
          else { this.grazeTimer = 2.5 + rng() * 4; this.grazing = !this.grazing; }
        }
        break;
      }
      case 'peck': {
        this.speed = damp(this.speed, 0, 5, dt);
        this.grazeTimer -= dt;
        if (this.grazeTimer <= 0) {
          if (rng() < 0.55) { this._chooseWanderTarget(); this.state = 'wander'; this.wanderTimer = 5 + rng() * 6; }
          else this.grazeTimer = 2 + rng() * 3.5;
        }
        break;
      }
      case 'wander': {
        this.wanderTimer -= dt;
        const tx = this.target.x - r.x, tz = this.target.y - r.z, td = Math.hypot(tx, tz);
        if (td < 1.1 || this.wanderTimer <= 0) { this.state = this.upland ? 'peck' : 'graze'; this.grazeTimer = 2 + rng() * 4.5; if (rng() < 0.5) this.grazing = true; break; }
        let desired = Math.atan2(tx, tz);
        // stay within home range
        const hx = r.x - this.homeX, hz = r.z - this.homeZ, hd = Math.hypot(hx, hz);
        if (hd > def.homeRange) desired = Math.atan2(this.homeX - r.x, this.homeZ - r.z);
        const sp = def.walk * (this.upland ? 1.1 : 1.0) * (this.wounded ? 0.72 : 1);
        this._moveLand(dt, desired, sp, ctx);
        break;
      }
      case 'approach': {
        this.approachTimer -= dt;
        const tx = this.approachTarget.x - r.x, tz = this.approachTarget.y - r.z, td = Math.hypot(tx, tz);
        if (this.approachTimer <= 0 || td < 2.0) { this.state = 'alert'; this.alertTimer = 0.5; break; }
        const desired = Math.atan2(tx, tz);
        this._moveLand(dt, desired, def.walk * 1.15 * (this.isBird ? 0.9 : 1), ctx);
        break;
      }
      case 'alert': {
        this.alertTimer += dt;
        this.speed = damp(this.speed, 0, 6, dt);
        const desired = Math.atan2(dxp, dzp);
        const tr = (this.isBird ? 2.6 : 2.1) * dt;
        this.yaw += clamp(angleDelta(this.yaw, desired), -tr, tr);
        if (this.detect >= this.fleeThreshold) { this._startFlee(ctx); break; }
        if (this.alertTimer > 2.6 && this.detect < this.alertThreshold * 0.72) {
          this.state = this.upland ? 'peck' : 'graze'; this.grazeTimer = 1.5 + rng() * 3; this.grazing = false; this.alertTimer = 0;
        }
        if (this.alertTimer > 4.5) { this.alertTimer = 0; if (this.isAggressive && distP < (this.def.aggroRadius || 0)) this._startStalk(ctx); }
        break;
      }
      case 'flee': {
        this.fleeTimer -= dt;
        if (this.upland) { this.flush(ctx); break; }
        let ax = r.x - p.x, az = r.z - p.z; let len = Math.hypot(ax, az) || 1; ax /= len; az /= len;
        // add weaving so fleeing animals are harder to lead
        const weave = Math.sin(ctx.elapsed * 1.7 + this.breathPhase) * 0.28;
        let desired = Math.atan2(ax - az * weave, az + ax * weave);
        const rr = Math.hypot(r.x, r.z);
        if (rr > 192) { const cx = -r.x / rr, cz = -r.z / rr; desired = Math.atan2(cx - cz * 0.5, cz + cx * 0.5); }
        const fatigue = this.health < this.maxHealth * 0.4 ? 0.82 : 1.0;
        const sp = def.run * fatigue * (this.wounded ? 0.94 : 1.0) * (0.9 + 0.1 * Math.sin(ctx.elapsed * 0.9 + this.breathPhase));
        this._moveLand(dt, desired, sp, ctx);
        if (this.fleeTimer <= 0 && !this.wounded && distP > 38) {
          this.detect *= 0.4;
          this.state = 'alert'; this.alertTimer = 0; this.detect = Math.min(this.detect, 0.55);
        }
        break;
      }
      case 'stalk': {
        this.stalkTimer -= dt;
        if (!this.isAggressive || ctx.inCamp || distP > 62 || this.stalkTimer <= 0) {
          this.state = 'alert'; this.alertTimer = 0; this.detect = Math.min(this.detect, 0.5); break;
        }
        if (ctx.playerHealth <= 0) { this.state = 'wander'; this.target.set(r.x + Math.cos(this.yaw) * 8, r.z - 8); break; }
        const desired = Math.atan2(dxp, dzp);
        const sp = def.run * (this.isPredator ? 0.93 : 0.86) * (this.isBird ? 0.5 : 1);
        this._moveLand(dt, desired, sp, ctx);
        const ar = def.attackRange || 2.2;
        if (distP < ar + 0.6 && this.attackCooldown <= 0) {
          this.attackCooldown = 1.85;
          this.lunge = 0.3;
          ctx.onAttack?.(def.attackDamage || 15, this);
        }
        break;
      }
      default: this.state = 'graze';
    }
    this.root.position.copy(r);
    this.root.rotation.y = this.yaw;
  }

  _moveLand(dt, desiredYaw, targetSpeed, ctx, speedDamp = 3.0, isFloat = false) {
    const def = this.def, r = this.root.position;
    const isLandBird = this.isBird && this.habitat === 'land';
    const accel = targetSpeed > this.speed ? speedDamp : speedDamp * 1.5;
    this.speed = damp(this.speed, targetSpeed, accel, dt);
    const turnRate = (def.turn || 2.5) * (isFloat ? 0.45 : 1) * (1 - Math.min(0.5, this.speed / ((def.run || 6) * 2.4)));
    const dYaw = angleDelta(this.yaw, desiredYaw);
    this.yaw += clamp(dYaw, -turnRate * dt, turnRate * dt);
    if (Math.abs(dYaw) > 1.2 && this.speed > def.walk * 2) this.speed *= (1 - 0.7 * dt);
    if (this.speed < 0.01) return;

    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const nx = r.x + fx * this.speed * dt, nz = r.z + fz * this.speed * dt;

    if (isFloat) {
      const h = terrainHeight(nx, nz);
      if (h < WATER_LEVEL - 0.28) { r.x = nx; r.z = nz; }
      else { this.yaw += this.avoidDir * 1.4 * dt; if (this.rng() < 0.03) this._chooseFloatTarget(); }
      return;
    }

    let blocked = false;
    if (Math.hypot(nx, nz) > 204) blocked = true;
    const h = terrainHeight(nx, nz);
    if (!blocked) {
      const minH = WATER_LEVEL + (this.def.shape === 'moose' ? 0.15 : 0.42);
      if (h < minH && !this.def.upland) blocked = true;
      if (this.def.upland && h < WATER_LEVEL + 0.15) blocked = true;
      if (terrainSlope(nx, nz) > (isLandBird ? 0.48 : 0.6)) blocked = true;
      if (this.isPredator && Math.hypot(nx - CAMP.x, nz - CAMP.z) < 13) blocked = true;
    }
    if (blocked) {
      this.yaw += this.avoidDir * 2.4 * dt;
      this.speed *= (1 - 2.4 * dt);
      if (this.state === 'wander' || this.state === 'graze' || this.state === 'peck') { if (this.rng() < 0.08) this._chooseWanderTarget(); }
      return;
    }
    r.x = nx; r.z = nz;
    const newY = h + (this.isBird ? this.standH : 0) + (this.def.hop ? this.hopY : 0);
    if (this.def.hop) {
      this.hopPhase += dt * (5.5 + this.speed * 1.35);
      const air = Math.abs(Math.sin(this.hopPhase));
      this.hopY = this.speed > 0.35 ? air * (0.12 + 0.14 * clamp(this.speed / def.run)) * this.scale : damp(this.hopY, 0, 10, dt);
      r.y = damp(r.y, h + this.hopY, 18, dt);
    } else {
      r.y = damp(r.y, newY, 14, dt);
    }
  }

  _updateFlight(ctx, dt) {
    const def = this.def, r = this.root.position, rng = this.rng;
    if (this.state === 'fly') {
      this.flyTimer += dt;
      // bank gently away
      const turnRate = this.flyTurn + Math.sin(this.flyTimer * 0.45 + this.breathPhase) * 0.05;
      this.yaw += turnRate * dt;
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
      this.flySpeed = damp(this.flySpeed, (def.flySpeed || 9) * (this.wounded ? 0.86 : 1.02), 1.5, dt);
      const nx = r.x + fx * this.flySpeed * dt, nz = r.z + fz * this.flySpeed * dt;
      r.x = nx; r.z = nz;
      const ground = terrainHeight(nx, nz);
      const minAlt = Math.max(ground + 3.2, WATER_LEVEL + 3.0);
      const diff = this.targetAlt - r.y;
      this.vy = damp(this.vy, clamp(diff * 0.9, -2.6, 3.4), 2.2, dt);
      r.y += this.vy * dt;
      if (r.y < minAlt) { r.y = damp(r.y, minAlt, 5, dt); this.vy = Math.max(this.vy, 0.8); }
      this.velX = fx * this.flySpeed; this.velY = this.vy; this.velZ = fz * this.flySpeed;
      const rr = Math.hypot(nx, nz);
      if (this.flyTimer > 26 || rr > 232 || (this.flyTimer > 6 && this.playerDist > 185)) { this.gone = true; return; }
      this.root.rotation.y = this.yaw;
      this.root.position.copy(r);
    }
  }

  _updateDead(ctx, dt) {
    const r = this.root.position, m = this.model;
    this.deadTime += dt;
    if (this.state === 'falling') {
      const v = this.fallVel;
      v.y -= 9.81 * dt;
      r.x += v.x * dt; r.z += v.z * dt; r.y += v.y * dt;
      this.spinAngle = (this.spinAngle || 0) + (this.spin || 4) * dt;
      m.rotation.z = Math.sin(this.spinAngle) * 0.9 + this.deathSide * 0.7;
      m.rotation.x = Math.cos(this.spinAngle * 0.7) * 0.4;
      const ground = terrainHeight(r.x, r.z);
      const isWater = ground < WATER_LEVEL;
      const rest = isWater ? WATER_LEVEL + this.bodyH * this.scale * 0.14 : ground + this.standH * 0.26;
      if (r.y <= rest) {
        r.y = rest; this.state = 'dead'; this.flying = false; this.landedWater = isWater;
        this.deadRestY = rest; this.hitWater = isWater;
        ctx.onSplash?.(r.x, r.y, r.z, isWater);
        ctx.dropBlood?.(this);
      }
      return;
    }
    // settle on the ground
    if (this.deadRestY === undefined) this.deadRestY = this._deadGroundY();
    r.y = damp(r.y, this.deadRestY, 7, dt);
    m.rotation.z = damp(m.rotation.z, this.deathSide * 1.44, 5.5, dt);
    m.rotation.x = damp(m.rotation.x, this.deathSide * 0.08, 4, dt);
    this.speed = 0;
  }

  // ---------------------------------------------------------------- animation
  _updateModel(ctx, dt, speed) {
    const p = this.parts, def = this.def, t = ctx.elapsed;
    const state = this.state;
    const dead = this.dead;

    if (this.isBird) {
      // ---- wings
      const flyingPose = (state === 'fly' || state === 'falling') ? 1 : 0;
      this.flightBlend = damp(this.flightBlend, flyingPose, 7, dt);
      const fb = this.flightBlend;
      const isFalling = state === 'falling';
      const flapSpeed = isFalling ? 21 : (this.waterbird ? (def.shape === 'goose' ? 9.5 : 15) : (def.shape === 'turkey' ? 11 : 17));
      this.flapPhase += dt * flapSpeed * (0.4 + fb);
      const flapAmp = isFalling ? 0.9 : (this.vy > 0.8 ? 0.86 : 0.62);
      const flap = Math.sin(this.flapPhase) * flapAmp + 0.06;
      const [wL, wR] = this.wings;
      wL.rotation.y = lerp(1.12, 0.14, fb);
      wL.rotation.z = lerp(-0.34, flap, fb);
      wR.rotation.y = lerp(-1.12, -0.14, fb);
      wR.rotation.z = lerp(0.34, -flap, fb);
      // legs
      const showLegs = !dead && !this.flying && !this.waterbird;
      for (let i = 0; i < p.legs.length; i++) {
        const lg = p.legs[i];
        lg.visible = showLegs || (this.waterbird && false);
        if (showLegs) lg.rotation.x = Math.sin(this.walkPhase + i * Math.PI) * 0.55 * clamp(speed / 1.5, 0, 1);
      }
      // neck & head
      let neckX = 0.16;
      if (state === 'fly') neckX = def.shape === 'goose' ? -0.1 : def.shape === 'turkey' ? -0.06 : 0.04;
      else if (state === 'alert') neckX = def.shape === 'goose' ? -0.12 : -0.08;
      else if (state === 'graze' || state === 'peck') neckX = (def.shape === 'goose' && this.habitat === 'water' ? 0.35 : 1.05) + Math.sin(t * 2.4 + this.breathPhase) * 0.18;
      else if (state === 'wander' || state === 'float' || state === 'approach') neckX = 0.3 + Math.sin(this.walkPhase) * 0.06;
      if (state === 'flee' || state === 'stalk') neckX = -0.02;
      if (dead) neckX = 0.35;
      this.neck.rotation.x = damp(this.neck.rotation.x, neckX, 8, dt);
      this.neck.rotation.z = Math.sin(t * 0.7 + this.breathPhase) * 0.06 * (1 - fb) + this.flinch * Math.sin(t * 40) * 0.15;
      this.head.rotation.x = -this.neck.rotation.x * 0.42;
      // body bob / walking
      if (!this.flying) {
        this.walkPhase += dt * (3 + speed * 2.4);
        const bob = this.state === 'float' ? Math.sin(t * 1.5 + this.breathPhase) * 0.008 : Math.abs(Math.sin(this.walkPhase)) * 0.02 * clamp(speed, 0, 1);
        p.body.position.y = damp(p.body.position.y, bob, 8, dt);
        p.body.rotation.z = damp(p.body.rotation.z, Math.sin(this.walkPhase) * 0.04 * clamp(speed / 2, 0, 1), 6, dt);
        p.body.rotation.x = damp(p.body.rotation.x, state === 'alert' ? -0.12 : 0, 5, dt) - this.flinch * 0.28;
      } else {
        p.body.position.y = 0;
        p.body.rotation.z = clamp(-(this.flyTurn || 0) * 2.2, -0.45, 0.45);
        p.body.rotation.x = -0.06 + this.flinch * 0.1;
      }
      // turkey fan
      if (p.fan) {
        this.strutTimer -= dt;
        if (this.strutTimer <= 0) { this.strut = !this.strut; this.strutTimer = this.strut ? 2.5 + this.rng() * 3 : 3 + this.rng() * 6; }
        const canStrut = this.male && !dead && !this.flying && ['graze', 'peck', 'wander', 'alert'].includes(state) && !this.wounded;
        const target = canStrut ? (this.strut ? 1 : 0.22) : 0.08;
        const sp = damp(p.fan.scale.x, 0.35 + target * 0.95, 3.2, dt);
        p.fan.scale.set(sp, 1, 1);
        p.fan.rotation.x = -0.15 - target * 0.48;
      }
      if (this.tail && def.shape === 'pheasant' && !dead) {
        this.tail.rotation.x = Math.sin(t * 2.1 + this.breathPhase) * 0.05 + (this.flying ? -0.15 : 0);
        this.tail.rotation.z = Math.sin(this.walkPhase * 0.5) * 0.08 * clamp(speed, 0, 1);
      }
      return;
    }

    // ---- quadrupeds
    const gait = (!dead && speed > 0.08) ? speed : 0;
    const cycle = def.dims.legLen * 2.0 + 0.32;
    const prevPhase = this.walkPhase;
    if (gait > 0) this.walkPhase += dt * (gait / cycle) * TAU;
    const running = clamp(speed / def.run, 0, 1.25);
    const amp = dead ? 0.1 : clamp(0.16 + running * 0.72, 0, 0.88);
    // leg swing, diagonal pairs
    const legPhase = [1, -1, -1, 1];
    for (let i = 0; i < this.legs.length; i++) {
      const targetRot = dead ? (i < 2 ? -0.25 : 0.3) * this.deathSide : Math.sin(this.walkPhase) * legPhase[i] * amp * (i < 2 ? 0.92 : 1.0);
      this.legs[i].rotation.x = damp(this.legs[i].rotation.x, targetRot, dead ? 4 : 16, dt);
    }
    // torso bob + breathing
    const bob = dead ? 0 : Math.abs(Math.sin(this.walkPhase)) * 0.035 * def.dims.legLen * clamp(running + (gait > 0 ? 0.3 : 0), 0, 1.2);
    const breathe = Math.sin(t * 1.7 + this.breathPhase) * 0.006;
    this.torso.position.y = this.parts.bodyY + bob + (dead ? -0.02 * def.dims.legLen : 0);
    this.torso.rotation.z = damp(this.torso.rotation.z, dead ? 0 : Math.sin(this.walkPhase) * 0.02 * clamp(running, 0, 1) * (this.parts.rotationZ ?? 1), 8, dt);
    this.torso.rotation.x = damp(this.torso.rotation.x, (running > 0.45 && !dead ? -0.035 * running : 0) - this.flinch * 0.16, 9, dt);
    // neck targets
    let neckX = 0.26, grazeDepth = 1.0;
    const shape = def.shape;
    if (shape === 'bear' || shape === 'boar') grazeDepth = 0.58;
    else if (shape === 'hare') grazeDepth = 0.45;
    else if (shape === 'moose') grazeDepth = 0.78;
    else if (shape === 'bison') grazeDepth = 0.62;
    if (dead) neckX = 0.18;
    else if (state === 'graze') neckX = this.grazing ? grazeDepth + Math.sin(t * 1.2 + this.breathPhase) * 0.07 : -0.1;
    else if (state === 'wander') neckX = 0.28;
    else if (state === 'approach') neckX = -0.12;
    else if (state === 'alert') neckX = -0.3 + Math.sin(t * 2 + this.breathPhase) * 0.03;
    else if (state === 'flee') neckX = shape === 'bison' || shape === 'bear' ? 0.05 : -0.12;
    else if (state === 'stalk') neckX = 0.16;
    if (dead) this.neck.rotation.x = damp(this.neck.rotation.x, neckX, 3, dt);
    else this.neck.rotation.x = damp(this.neck.rotation.x, neckX, 6, dt);
    this.neck.rotation.z = Math.sin(t * 0.6 + this.breathPhase) * 0.04 * (state === 'graze' || state === 'alert' ? 0.5 : 1) + this.flinch * Math.sin(t * 46) * 0.2;
    this.head.rotation.x = -this.neck.rotation.x * 0.34 + (state === 'graze' && this.grazing ? -0.15 : 0.02);
    this.head.rotation.y = (state === 'graze' || state === 'wander') ? Math.sin(t * 0.45 + this.breathPhase) * 0.12 : 0;
    if (this.tail) {
      const wag = dead ? 0 : Math.sin(t * (state === 'alert' ? 1.2 : 2.4) + this.breathPhase) * (state === 'alert' ? 0.22 : 0.12);
      this.tail.rotation.z = damp(this.tail.rotation.z, wag, 6, dt);
    }
    // gunshot flinch
    this.model.rotation.x = dead ? 0 : -this.flinch * 0.12;
  }

  // ---------------------------------------------------------------- aiming helpers
  getCenter(out = _v) {
    if (this.isBird) {
      return out.set(this.root.position.x, this.root.position.y - (this.flying ? 0 : 0) + (this.flying ? 0 : 0), this.root.position.z);
    }
    return out.set(this.root.position.x, this.root.position.y + (this.parts.bodyY) * this.scale, this.root.position.z);
  }
  getAimRadius() {
    if (this.isBird) return Math.max(this.parts.bodyL * 0.5, this.parts.bodyW * 0.6, this.parts.wing ? 0.5 : 0.5) * this.scale + (this.flying ? 0.4 : 0.1);
    return this.def.dims.bodyL * 0.56 * this.scale;
  }
  onScreenLabel() {
    return `${this.trophy ? 'Trophy ' : ''}${this.sexName} ${this.def.name}`;
  }
}

// World-space hit detection against an animal's anatomical spheres. Returns best part or null.
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _ab = new THREE.Vector3();
export function hitAnimal(animal, segA, segB) {
  if (animal.dead || animal.harvested || animal.gone) return null;
  // quick reject by root distance
  const center = animal.root.position;
  const maxR = (animal.isBird && animal.flying ? animal.def.dims.wingSpan * 0.55 : animal.def.dims.bodyL * 0.62 + 0.6) * animal.scale;
  _ab.subVectors(segB, segA);
  const segLen = _ab.length();
  _a.subVectors(center, segA);
  if (_a.lengthSq() > (maxR + segLen) * (maxR + segLen)) {
    // coarse check may still miss for tall antlered animals, so don't reject too aggressively
    const t = clamp(_a.dot(_ab) / (_ab.lengthSq() || 1));
    _b.copy(segA).addScaledVector(_ab, t);
    if (_b.distanceToSquared(center) > (maxR + 2.2) * (maxR + 2.2)) return null;
  }
  animal.root.updateMatrixWorld(true);
  const partsFound = {};
  for (const m of animal.markerData) {
    m.obj.getWorldPosition(_c);
    // segment vs sphere
    _a.subVectors(_c, segA);
    const proj = clamp(_a.dot(_ab) / (segLen * segLen || 1), 0, 1);
    _b.copy(segA).addScaledVector(_ab, proj);
    const d2 = _b.distanceToSquared(_c);
    if (d2 <= m.r * m.r) {
      const prev = partsFound[m.part];
      const tDist = _a.dot(_ab) / (segLen * segLen || 1);
      const score = (m.part === 'vital' || m.part === 'head' || m.part === 'neck') ? -1 + m.r : m.r * 0.5;
      if (!prev || score > prev.score) partsFound[m.part] = { score, part: m.part, point: _b.clone(), radius: m.r };
    }
  }
  if (partsFound.head) return partsFound.head;
  if (partsFound.vital) return partsFound.vital;
  if (partsFound.neck) return partsFound.neck;
  if (partsFound.body) return partsFound.body;
  if (partsFound.leg) return partsFound.leg;
  return null;
}

// Tighter centre-ray pick for HUD identification.
export function pickAnimalForAim(animals, origin, dir, maxDist = 260) {
  let best = null, bestT = maxDist;
  const end = _v2.copy(origin).addScaledVector(dir, maxDist);
  for (const a of animals) {
    if (a.dead || a.gone || a.harvested) continue;
    const hit = hitAnimal(a, origin, end);
    if (!hit) continue;
    const t = hit.point.distanceTo(origin);
    if (t < bestT) { bestT = t; best = { animal: a, dist: t, part: hit.part }; }
  }
  return best;
}
