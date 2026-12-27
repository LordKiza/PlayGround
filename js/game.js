// PALHAVEN — core game loop, simulation, combat, capture, crafting and rendering.
import {
  WORLD, SPECIES, RARITY, ITEMS, WORK, WORK_ICON, WEAPONS, ARMORS, RECIPES, STRUCTURES,
  STRUCTURE_ORDER, NODE_DEFS, BEACON_DEFS, QUESTS, TERRAIN, T, REGIONS, SPAWN_POOLS,
  xpToNext, fmtTime,
} from './data.js';
import {
  World, makeCreature, chunkOf, chunkKey, CHUNK_PX, hash2, mulberry32,
} from './world.js';
import {
  drawPlayer, drawCreatureAt, drawNode, drawStructure, drawBeacon, shadow,
  flame, sparkle, rr, ell, circ, poly, rgba, shade, OUT,
} from './art.js';
import { icon } from './icons.js';

const TILE = WORLD.TILE;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
const RAW_DROP_COLOR = { wood: '#f0c58a', stone: '#d7dde0', fiber: '#a8e67a', berry: '#ff8a9a', ore: '#ffd07a', coal: '#aab4c4', crystal: '#9be9ff' };

export class Game {
  constructor(canvas, ui, sound) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ui = ui;
    this.sound = sound;
    this.lightCanvas = document.createElement('canvas');
    this.lctx = this.lightCanvas.getContext('2d');

    this.mode = 'title';
    this.viewW = window.innerWidth; this.viewH = window.innerHeight;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.time = 0;
    this.last = performance.now();
    this.uiTimer = 0;
    this.saveTimer = 0;
    this.questTimer = 0;
    this.timeScale = 1;

    this.keys = new Set();
    this.mouse = { x: this.viewW / 2, y: this.viewH / 2, wx: 0, wy: 0, moved: false, down: false };
    this.touch = { joyX: 0, joyY: 0, active: false, attackHeld: false };
    this.aimAssist = false;
    this.cam = { x: 0, y: 0, shake: 0 };
    this.placement = null;
    this.placementPos = { x: 0, y: 0, valid: false };
    this.hoverCreature = null;
    this.interactTarget = null;
    this.discoveredSet = new Set();
    this.activeFx = { particles: [], floaters: [], rings: [], beams: [], projectiles: [], thrown: [], capture: [], ambient: [], bolts: [] };
    this.castBanner = null;
    this.regionBannerCd = 0;
    this.currentRegion = null;
    this.regionsVisited = new Set();
    this.pendingVictoryT = -1;
    this.autoTarget = null;
    this.titleT = 0;
    this.zoom = 1;

    this.resize();
    this.initTitleWorld();
    this.bindInput();
    this.last = performance.now();
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  // =========================================================================
  // Setup / state
  // =========================================================================
  resize() {
    this.viewW = window.innerWidth; this.viewH = window.innerHeight;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
    this.canvas.style.width = this.viewW + 'px';
    this.canvas.style.height = this.viewH + 'px';
    this.lightCanvas.width = Math.round(this.viewW);
    this.lightCanvas.height = Math.round(this.viewH);
  }

  newState(seed, origin) {
    return {
      version: 1, seed, origin: { x: origin.x, y: origin.y },
      day: 1, timeOfDay: 0.34, playTime: 0,
      player: {
        x: origin.x, y: origin.y, hp: 100, maxHp: 100, level: 1, xp: 0,
        hunger: 88, maxHunger: 100, weapon: 0, armor: 0,
        inv: { pal_sphere: 5, berry: 3 },
      },
      sphere: 'pal_sphere',
      roster: [], partyIds: [], capturedIds: [], defeatedIds: [],
      removedNodes: {}, openedChests: {}, structures: [],
      beaconsActive: [false, false, false],
      discovered: [], discoveredSpecies: [], speciesSeen: [], speciesCounts: {},
      questIndex: 0,
      stats: { gathered: {}, captures: 0, kills: 0, crafted: 0, structuresBuilt: 0, ingots: 0, coresCrafted: {}, distance: 0, quests: 0, bossKills: 0 },
      flags: { victory: false },
      nextId: 1,
      lastCamp: { x: origin.x, y: origin.y, name: 'Landing Site' },
      savedAt: Date.now(),
    };
  }

  initTitleWorld() {
    // Behind the title screen we render a live, gently drifting slice of the world.
    const seed = WORLD.SEED_DEFAULT;
    const world = new World(seed, {});
    const state = this.newState(seed, world.origin);
    this.attachWorld(state, world);
    this.state = state; this.world = world;
    this.mode = 'title';
    this.titleT = 0;
    this.world.forEachChunkNear(world.origin.x, world.origin.y, 2, () => {});
    this.snapCamera();
    // give the hero a few pals for the title vista
  }

  attachWorld(state, world) {
    this.state = state;
    this.world = world;
    this.p = state.player;
    if (!this.p.inv) this.p.inv = {};
    // transient runtime fields
    Object.assign(this.p, {
      swing: 0, swingDur: 0.34, attackCd: 0, dodgeCd: 0, dodgeT: 0, dodgeDx: 0, dodgeDy: 0,
      invulnT: 0, hurtT: 0, eatCd: 0, throwCd: 0, shield: 0, shieldT: 0, lastCombatT: 99,
      facing: 1, moving: false, animTime: 0, sprinting: false, stepT: 0,
    });
    this.discoveredSet = new Set(state.discovered || []);
    this.state.discoveredSpecies = this.state.discoveredSpecies || [];
    this.state.roster.forEach(pal => { pal.cooldown = 0; });
    this.activeFx = { particles: [], floaters: [], rings: [], beams: [], projectiles: [], thrown: [], capture: [], ambient: [], bolts: [] };
    this.hoverCreature = null; this.interactTarget = null; this.placement = null;
    this.currentRegion = null; this.regionBannerCd = 0; this.castBanner = null;
    this.ensureSurroundings(true);
    this.snapCamera();
    this.updateAmbientTheme(true);
  }

  snapCamera() {
    const W = this.viewW, H = this.viewH;
    let tx, ty;
    if (this.mode === 'title') {
      const o = this.world.origin;
      tx = o.x - W / 2 + (W > 760 ? 150 : 0) + Math.sin(this.time * 0.11) * 70;
      ty = o.y - H / 2 - 6 + Math.cos(this.time * 0.08) * 38;
    } else {
      tx = this.p.x - W / 2; ty = this.p.y - H / 2;
    }
    this.cam.x = tx; this.cam.y = ty;
  }

  saveGame(showToast = false) {
    if (this.mode !== 'playing') return false;
    try {
      this.state.origin = { x: this.world.origin.x, y: this.world.origin.y };
      this.state.discovered = Array.from(this.discoveredSet);
      this.state.player.x = this.p.x; this.state.player.y = this.p.y;
      this.state.savedAt = Date.now();
      localStorage.setItem(WORLD.SAVE_KEY, JSON.stringify(this.state));
      if (showToast) this.ui.toast('Journey saved', 'info', 'save');
      this.ui.flashSaved();
      return true;
    } catch (err) {
      console.warn('Save failed', err);
      if (showToast) this.ui.toast('Could not save (storage full?)', 'warn');
      return false;
    }
  }

  saveSoon() {
    if (this._saveSoonT) clearTimeout(this._saveSoonT);
    this._saveSoonT = setTimeout(() => { this._saveSoonT = null; this.saveGame(false); }, 500);
  }

  static loadSave() {
    try {
      const raw = localStorage.getItem(WORLD.SAVE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || data.version !== 1 || !data.player || !Number.isFinite(data.seed)) return null;
      return data;
    } catch { return null; }
  }

  hasSave() { return !!Game.loadSave(); }

  startNewGame(seed = null) {
    const s = seed || (Math.floor(Math.random() * 899999) + 100000);
    const world = new World(s, {});
    const state = this.newState(s, world.origin);
    this.state = state;
    this.attachWorld(state, world);
    this.mode = 'playing';
    this.snapCamera();
    this.ui.onGameStart(this, true);
    this.discoverCurrentRegion(true);
    this.saveGame(false);
    this.ui.toast('Welcome to Palhaven. Your adventure begins!', 'good', 'sparkle');
    this.ui.toast('Hold Left Click / J to swing. Press C to craft or build.', 'info', 'hammer');
    this.sound.unlock();
  }

  continueGame() {
    const save = Game.loadSave();
    if (!save) { this.startNewGame(); return; }
    const state = save;
    // fill defaults for forward compatibility
    state.stats = Object.assign({ gathered: {}, captures: 0, kills: 0, crafted: 0, structuresBuilt: 0, ingots: 0, coresCrafted: {}, distance: 0, quests: 0, bossKills: 0 }, state.stats || {});
    state.stats.gathered = state.stats.gathered || {};
    state.stats.coresCrafted = state.stats.coresCrafted || {};
    state.discoveredSpecies = state.discoveredSpecies || [];
    state.speciesSeen = state.speciesSeen || [];
    state.beaconsActive = state.beaconsActive || [false, false, false];
    state.structures = state.structures || [];
    state.roster = state.roster || [];
    state.partyIds = state.partyIds || [];
    state.lastCamp = state.lastCamp || { x: state.origin.x, y: state.origin.y, name: 'Landing Site' };
    const world = new World(state.seed, {
      origin: state.origin, structures: state.structures, removedNodes: state.removedNodes || {},
      openedChests: state.openedChests || {}, capturedIds: state.capturedIds || [], defeatedIds: state.defeatedIds || [],
    });
    state.origin = { x: world.origin.x, y: world.origin.y };
    this.mode = 'playing';
    this.attachWorld(state, world);
    // offline station progress (up to 30 minutes)
    const offline = clamp((Date.now() - (state.savedAt || Date.now())) / 1000, 0, 1800);
    if (offline > 5) {
      this.state.structures.forEach(s => this.advanceStructure(s, offline, true));
    }
    this.snapCamera();
    this.ui.onGameStart(this, false);
    this.discoverCurrentRegion(true);
    this.sound.unlock();
    this.ui.toast('Welcome back, tamer.', 'good', 'sparkle');
    if (offline > 30) {
      const mins = Math.round(offline / 60);
      this.ui.toast(`Your station crew worked for ${mins} min while you were away.`, 'info', 'clock');
    }
  }

  toTitle() {
    if (this.mode === 'playing') this.saveGame(false);
    this.placement = null;
    this.ui.closeAllModals();
    this.initTitleWorld();
  }

  // =========================================================================
  // Input
  // =========================================================================
  bindInput() {
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code) && !e.target.matches('input,textarea')) e.preventDefault();
      if (this.ui.handleKey(e, this)) return;
      if (e.repeat) return;
      if (this.mode !== 'playing' || this.ui.modalOpen) return;
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(code)) this.keys.add(code);
      if (code === 'KeyJ') { this.tryAttack(); }
      if (code === 'KeyQ') { this.throwSphere(); }
      if (code === 'KeyX') { this.cycleSphere(); }
      if (code === 'KeyE') { this.interact(); }
      if (code === 'KeyR' || code === 'KeyF') { this.eatBest(); }
      if (code === 'Space') { this.dodge(); }
      if (code === 'Digit1') this.activateSlot(0);
      if (code === 'Digit2') this.activateSlot(1);
      if (code === 'Digit3') this.activateSlot(2);
      if (code === 'Digit4') this.activateSlot(3);
      if (code === 'KeyC' || code === 'KeyB') { this.ui.openCraft(this, code === 'KeyB' ? 'build' : undefined); }
      if (code === 'KeyP') this.ui.openPalbox(this);
      if (code === 'KeyM') this.ui.openMap(this);
      if (code === 'Escape') {
        if (this.placement) { this.cancelPlacement(); }
        else this.ui.openPause(this);
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear(); this.mouse.down = false; this.touch.attackHeld = false; this.touch.joyX = 0; this.touch.joyY = 0;
    });

    const c = this.canvas;
    const setMouse = (e) => {
      this.mouse.x = e.clientX; this.mouse.y = e.clientY;
      this.mouse.wx = e.clientX + this.cam.x; this.mouse.wy = e.clientY + this.cam.y;
      if (!this.mouse.moved) { this.mouse.moved = true; }
      this.aimAssist = false;
    };
    c.addEventListener('pointermove', (e) => { setMouse(e); if (this.placement && e.pointerType !== 'touch') this.updatePlacementPos(); });
    c.addEventListener('pointerdown', (e) => {
      if (this.mode !== 'playing' || this.ui.modalOpen) return;
      setMouse(e);
      if (e.pointerType === 'touch') {
        this.aimAssist = true;
        this.mouse.wx = e.clientX + this.cam.x; this.mouse.wy = e.clientY + this.cam.y;
        if (this.placement) { this.updatePlacementPos(); this.tryPlaceStructure(); }
        return;
      }
      if (this.placement) { this.updatePlacementPos(); this.tryPlaceStructure(); return; }
      if (e.button === 0) { this.mouse.down = true; this.tryAttack(); }
      else if (e.button === 2) { this.throwSphere(); }
    });
    c.addEventListener('pointerup', (e) => { if (e.button === 0) this.mouse.down = false; });
    c.addEventListener('pointercancel', () => { this.mouse.down = false; });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('wheel', (e) => {
      if (this.mode !== 'playing' || this.ui.modalOpen) return;
      e.preventDefault();
      this.cycleSphere(e.deltaY > 0 ? 1 : -1);
    }, { passive: false });
  }

  setJoystick(x, y) {
    this.touch.joyX = x; this.touch.joyY = y;
    this.aimAssist = true;
    if (Math.hypot(x, y) > 0.2) this.mouse.moved = false;
  }

  // =========================================================================
  // Main loop
  // =========================================================================
  _loop(now) {
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (!Number.isFinite(dt) || dt <= 0) dt = 0.016;
    dt = Math.min(dt, 0.05);
    this.time += dt;

    if (this.mode === 'playing' && !this.ui.modalOpen) {
      this.update(dt);
    } else if (this.mode === 'title') {
      this.updateTitle(dt);
    }
    // visual-only effects keep running gently when paused? only ambient on title/modal
    if ((this.mode === 'title' || this.ui.modalOpen) && this.mode !== 'playing') {
      this.updateAmbient(dt);
    } else if (this.mode === 'playing' && this.ui.modalOpen) {
      // keep ambient drifting subtly under overlays
      this.updateAmbient(dt * 0.5);
    }
    this.updateCamera(dt);
    this.draw();

    this.uiTimer -= dt;
    if (this.uiTimer <= 0) {
      this.uiTimer = 0.08;
      this.ui.syncHUD(this);
    }
    requestAnimationFrame(this._loop);
  }

  updateTitle(dt) {
    this.titleT += dt;
    this.time += dt * 0.0;
    this.state.timeOfDay = (0.34 + (Math.sin(this.titleT * 0.03) * 0.02 + 0.02)) % 1;
    // wandering creatures & ambience in the title vista
    const chunks = [];
    this.world.forEachChunkNear(this.world.origin.x, this.world.origin.y, 2, (ch) => chunks.push(ch));
    for (const ch of chunks) {
      for (const c of ch.creatures) {
        c.stateT -= dt;
        if (c.stateT <= 0) { c.stateT = 2 + Math.random() * 3; c.tx = c.homeX + (Math.random() - 0.5) * 220; c.ty = c.homeY + (Math.random() - 0.5) * 160; }
        const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy);
        if (d > 6) { const st = (SPECIES[c.species].stats.speed || 1) * 34 * dt; const nx = c.x + dx / d * st, ny = c.y + dy / d * st; if (this.world.isWalkable(nx, ny)) { c.x = nx; c.y = ny; } c.dir = dx >= 0 ? 1 : -1; }
      }
    }
    this.updateAmbient(dt);
  }

  updateCamera(dt) {
    const W = this.viewW, H = this.viewH;
    let tx, ty;
    if (this.mode === 'title') {
      const o = this.world.origin;
      tx = o.x - W / 2 + (W > 760 ? 150 : 0) + Math.sin(this.time * 0.11) * 70;
      ty = o.y - H / 2 - 6 + Math.cos(this.time * 0.08) * 38;
    } else {
      tx = this.p.x - W / 2; ty = this.p.y - H / 2;
    }
    const k = 1 - Math.exp(-dt * 7.5);
    this.cam.x += (tx - this.cam.x) * k;
    this.cam.y += (ty - this.cam.y) * k;
    if (this.cam.shake > 0) this.cam.shake = Math.max(0, this.cam.shake - dt * 36);
    // if player object drifts wildly after resize, snap
    if (Math.abs(this.cam.x - tx) > W || Math.abs(this.cam.y - ty) > H) { this.cam.x = tx; this.cam.y = ty; }
  }
