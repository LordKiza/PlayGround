// ============================================================================
// Timberline — central game integration: runtime, player, weapons, wildlife, HUD & flow.
// ============================================================================
import * as THREE from 'three';
import { clamp, lerp, damp, TAU, smoothstep, mulberry32, formatTime } from './utils.js';
import {
  terrainHeight, terrainSlope, trailDistance, renderReserveMap, buildTerrain,
  WATER_LEVEL, LAKE, CAMP, SPAWN, WORLD_HALF
} from './terrain.js';
import { buildWorld } from './world.js';
import { createEnvironment } from './sky.js';
import { Animal, pickAnimalForAim } from './animals.js';
import { SPECIES, SPECIES_LIST, CATEGORY_COLORS } from './species.js';
import { WEAPONS, WEAPON_ORDER, WeaponView } from './weapons.js';
import { SoundEngine } from './audio.js';
import { ClueSystem, ProjectileSystem, WeatherSystem } from './effects.js';
import {
  buildLoadoutCards, buildWeaponSlots, speciesCardsHTML, speciesDetailHTML,
  ballisticsHTML, dropAt, windDriftAt
} from './guide.js';

const $ = (id) => document.getElementById(id);
const nextFrame = () => new Promise(res => requestAnimationFrame(() => setTimeout(res, 0)));
const progress = (text) => { const el = document.querySelector('.loader-sub'); if (el) el.textContent = text; };

// ------------------------------------------------------------------ constants
const STANCE = {
  stand: { eye: 1.68, speed: 4.2, label: 'STANDING' },
  crouch: { eye: 1.12, speed: 2.05, label: 'CROUCHED' },
  prone: { eye: 0.62, speed: 0.95, label: 'PRONE' },
};
const PART_LABEL = { vital: 'Vital zone', head: 'Head', neck: 'Neck', body: 'Body', leg: 'Leg' };
const PLACEMENT = {
  vital: 'Vital · Double lung', head: 'Head · Instant', neck: 'Neck · Spine',
  body: 'Body · Single lung', leg: 'Leg · Non-vital',
};
const PLACE_MULT = { vital: 1.25, head: 1.2, neck: 1.15, body: 1.0, leg: 0.7 };

// Terrain-verified home ranges for each species.
const SITES = {
  muleDeer: { spots: [[27, 74], [8, 48], [40, 32], [4, 12]], group: [1, 2], trophy: 0.2 },
  elk: { spots: [[52, 42], [-18, 28], [46, 10]], group: [1, 2], trophy: 0.18 },
  moose: { spots: [[-33, -2], [-8, 9]], group: [1, 1], trophy: 0.15 },
  bison: { spots: [[-48, 58], [-64, 38]], group: [1, 2], trophy: 0.15 },
  bighorn: { spots: [[100, 6], [118, -16]], group: [1, 1], trophy: 0.2 },
  pronghorn: { spots: [[72, 66], [92, 44]], group: [1, 2], trophy: 0.18 },
  wildBoar: { spots: [[58, 88], [72, 24]], group: [1, 2], trophy: 0.14 },
  brownBear: { spots: [[74, -8]], group: [1, 1], trophy: 0.22 },
  grayWolf: { spots: [[-48, 18], [-66, 30]], group: [1, 1], trophy: 0.18 },
  cougar: { spots: [[60, -45]], group: [1, 1], trophy: 0.2 },
  redFox: { spots: [[54, 84], [4, 66]], group: [1, 1], trophy: 0.15 },
  snowshoeHare: { spots: [[38, 90], [24, 68], [36, 48]], group: [1, 2], trophy: 0.1 },
  wildTurkey: { spots: [[38, 84], [16, 54], [58, 30]], group: [1, 2], trophy: 0.15 },
  ringPheasant: { spots: [[24, 80], [10, 40], [48, 58]], group: [1, 2], trophy: 0.12 },
  canadaGoose: { spots: [[-12, -33], [-18, -24], [6, -38]], group: [1, 2], trophy: 0.12 },
  mallard: { spots: [[0, -19], [-6, -26], [7, -13], [-14, -15]], group: [1, 2], trophy: 0.1 },
};

const QUOTA = [
  { id: 'deer', title: 'Mule Deer Buck', desc: 'Harvest a buck mule deer', test: r => r.species === 'muleDeer' && r.male },
  { id: 'bird', title: 'Bird Harvest', desc: 'Take any upland bird or waterfowl', test: r => r.category === 'Waterfowl' || r.category === 'Upland Bird' },
  { id: 'heavy', title: 'Heavy Game', desc: 'Take an elk, moose, bison or grizzly', test: r => ['elk', 'moose', 'bison', 'brownBear'].includes(r.species) },
];

const DAY_START = 16.7, HOUR_RATE = 0.0085;
const WEATHER_NAMES = {
  clear: 'Skies clearing', overcast: 'Clouds rolling in', rain: 'Rain moving through the valley', storm: 'Thunderstorm breaking',
};

// ------------------------------------------------------------------ runtime state
let renderer, scene, camera, env, world, weaponView, sound, clues, projectiles, weather;
let mapCanvas = null;
let terrain = null;
let colliders = [];
let animals = [];
let respawnQueue = [];

let mode = 'loading';                 // loading | menu | playing | paused | harvest | guide | complete | dead
let locked = false;
let isTouch = false;
let elapsed = 0;
let hour = DAY_START;

// player
let px = SPAWN.x, pz = SPAWN.z, py = terrainHeight(SPAWN.x, SPAWN.z);
let yaw = 0.33, pitch = -0.035, eyeH = STANCE.stand.eye;
let stance = 'stand';
let speed = 0, moveBlend = 0, bobPhase = 0, wading = false, sprinting = false, inCamp = false;
let health = 100, stamina = 100, staminaDelay = 0, lastDamageT = -99, campToastT = -99;
let lastStepDist = 0, stepPhase = 0;

// weapons / aim
let currentWeapon = 'ridgeline', selectedWeapon = 'ridgeline';
const ammo = {};
let aiming = false, aimBlend = 0, steadying = false;
let reloading = false, reloadTimer = 0, reloadTotal = 0;
let cycleT = 0, charging = false, wasCharging = false, drawCharge = 0;
let bloom = 0, recoilPitch = 0, recoilYaw = 0, swayPitch = 0, swayYaw = 0;
let lookDX = 0, lookDY = 0;
let shotSeq = 0, hitShots = new Set();
let wearHintTimer = 0, switchBannerTimer = 0, reloadHintCooldown = 0, emptyHintCooldown = 0;
let reticleFlash = 0, reticleKill = 0;

// world interaction
let callCooldown = 0, senseOn = false, senseTimer = 0;
let promptTarget = null, aimTarget = null, aimTargetTimer = 0, scopeTimer = 0;
let tutorialDismissed = false, tutorialTimer = 0;
let guideReturn = 'menu';
let pendingComplete = false, completeShown = false;
let quota = QUOTA.map(q => ({ id: q.id, title: q.title, desc: q.desc, test: q.test, done: false }));
let records = {};
let stats = { harvests: 0, score: 0, shots: 0 };
let tempC = 12;
let currentHarvest = null;

// input
const keys = new Set();
const input = { aim: false, fire: false, joyX: 0, joyY: 0, joySprint: false };
const _fwd = new THREE.Vector3(), _right = new THREE.Vector3(), _dir = new THREE.Vector3();
const _origin = new THREE.Vector3(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

// ------------------------------------------------------------------ boot
async function boot() {
  const canvas = $('game-canvas');
  progress('Charting the reserve…');
  await nextFrame();

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.08, 1400);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  progress('Raising the mountains…');
  await nextFrame();
  terrain = buildTerrain();
  terrain.receiveShadow = true;
  terrain.castShadow = false;
  scene.add(terrain);

  progress('Planting the timberline…');
  await nextFrame();
  world = buildWorld(scene, colliders);

  progress('Lighting the golden hour…');
  await nextFrame();
  env = createEnvironment(scene, camera);

  progress('Outfitting the pack…');
  await nextFrame();
  weaponView = new WeaponView(camera);
  sound = new SoundEngine();
  clues = new ClueSystem(scene);
  projectiles = new ProjectileSystem(scene, { onHitAnimal, onTerrain, onExpire });
  weather = new WeatherSystem(scene);

  progress('Sketching the field map…');
  await nextFrame();
  mapCanvas = renderReserveMap(600).canvas;

  progress('Releasing the wildlife…');
  await nextFrame();
  initUI();
  resetExpedition();
  bindEvents();
  updateCamera(0);
  env.state.cloud = weather.cloud;
  env.update(hour, 1 / 60, { x: px, z: pz }, 0);
  world.update(1 / 60, 0, camera, env.state.night);
  weaponView.root.visible = false;

  progress('Ready');
  await nextFrame();
  setMode('menu');
  $('loader').classList.add('done');
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

function bootError(err) {
  console.error('Timberline failed to start:', err);
  const loader = $('loader');
  if (loader) {
    let box = loader.querySelector('.loader-error');
    if (!box) { box = document.createElement('div'); box.className = 'loader-error'; loader.querySelector('.loader-inner')?.appendChild(box); }
    box.textContent = 'The reserve could not be loaded: ' + (err?.message || err);
  }
}

// ------------------------------------------------------------------ mode & UI helpers
function setMode(m) {
  mode = m;
  const body = document.body;
  body.classList.toggle('playing', m === 'playing');
  body.classList.toggle('in-game', m !== 'menu' && m !== 'loading');
  body.classList.toggle('steady', m === 'playing' && steadying);
  if (m !== 'playing') body.classList.remove('scoped', 'bow-draw');
  $('menu').classList.toggle('leaving', m !== 'menu' && m !== 'loading');
  $('hud').classList.toggle('hidden', m === 'menu' || m === 'loading');
  if (weaponView) weaponView.root.visible = m !== 'menu' && m !== 'loading';
}

let toastMax = 4;
function toast(text, cls = '', ms = 3000) {
  const wrap = $('toasts');
  if (!wrap) return;
  while (wrap.children.length >= toastMax) wrap.removeChild(wrap.firstChild);
  const el = document.createElement('div');
  el.className = 'toast ' + cls;
  el.textContent = text;
  wrap.appendChild(el);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 380);
  }, ms);
}

function wearHint(text, ms = 1800) {
  const el = $('wear-hint');
  if (!el) return;
  el.textContent = text;
  el.classList.remove('hidden');
  wearHintTimer = ms / 1000;
}

function flashDamage() {
  const el = $('damage-vignette');
  if (!el) return;
  el.classList.add('hit');
  setTimeout(() => el.classList.remove('hit'), 180);
}

function initUI() {
  // All four arms are carried in the pack.
  $('weapon-slots').innerHTML = buildWeaponSlots(selectedWeapon);
  for (const el of $('weapon-slots').querySelectorAll('.wslot')) {
    el.classList.add('owned');
    const w = WEAPONS[el.dataset.wslot];
    if (w) el.title = w.name;
  }
  $('ballistics-content').innerHTML = ballisticsHTML();
  $('loadout-cards').innerHTML = buildLoadoutCards(selectedWeapon);

  // Dynamic hunter-sense layer (styled in hud.css).
  if (!$('sense-layer')) {
    const layer = document.createElement('div');
    layer.id = 'sense-layer';
    $('hud').appendChild(layer);
  }
  // Dynamic death modal (styled in modals.css).
  if (!$('death-modal')) {
    const death = document.createElement('div');
    death.id = 'death-modal';
    death.className = 'modal-layer hidden';
    death.innerHTML = `<div class="death-card">
      <div class="eyebrow">THE WILDERNESS WINS</div>
      <h2>The ridge claims another.</h2>
      <p id="death-text">A predator got the better of you. The reserve does not forgive a careless approach.</p>
      <button class="btn-primary" id="death-restart"><span class="btn-label">TRY AGAIN</span></button>
    </div>`;
    $('app').appendChild(death);
  }
  renderObjectives();
}

function refreshLoadoutUI() {
  const wrap = $('loadout-cards');
  wrap.innerHTML = buildLoadoutCards(selectedWeapon);
}

function renderObjectives() {
  const list = $('objective-list');
  list.innerHTML = quota.map(q => `<div class="obj-item${q.done ? ' done' : ''}" data-obj="${q.id}">
      <span class="obj-check"></span>
      <span class="obj-text"><b>${q.title}</b><span>${q.desc}</span></span>
    </div>`).join('');
  const done = quota.filter(q => q.done).length;
  $('quota-count').textContent = `${done} / ${quota.length}`;
  $('obj-foot-text').textContent = done >= quota.length
    ? 'Quota filled — stay out as long as you like' : 'Complete all quotas to finish the expedition';
}

// ------------------------------------------------------------------ weapon HUD
const pad2 = (n) => String(Math.max(0, Math.round(n))).padStart(2, '0');

function updateWeaponUI() {
  const w = WEAPONS[currentWeapon];
  const a = ammo[currentWeapon];
  if (!w || !a) return;
  $('weapon-type').textContent = w.type.toUpperCase();
  $('weapon-zero').textContent = `ZERO ${w.zero} M`;
  $('weapon-name').textContent = w.short;
  $('ammo-mag').textContent = pad2(a.mag);
  $('ammo-reserve').textContent = pad2(a.reserve);
  $('ammo-mag').parentElement.classList.toggle('empty', a.mag === 0);
  $('ammo-name').textContent = w.ammoName;
  let html = '';
  if (w.arrow) {
    html = `<span class="rd arrow${a.mag > 0 ? '' : ' spent'}"></span>`;
  } else {
    for (let i = w.magSize - 1; i >= 0; i--) html += `<span class="rd${i >= a.mag ? ' spent' : ''}"></span>`;
  }
  $('rounds').innerHTML = html;
  for (const el of $('weapon-slots').querySelectorAll('.wslot')) el.classList.toggle('active', el.dataset.wslot === currentWeapon);
  const mName = $('m-ammo-name'), mMag = $('m-ammo-mag'), mRes = $('m-ammo-reserve'), mAmmo = $('mobile-ammo');
  if (mName && mMag && mRes && mAmmo) {
    mName.textContent = w.short;
    mMag.textContent = pad2(a.mag);
    mRes.textContent = pad2(a.reserve);
    mAmmo.classList.toggle('empty', a.mag === 0);
  }
  syncTouchControls();
}

function applyWeapon(id) {
  if (!WEAPONS[id]) return;
  currentWeapon = id;
  if (weaponView) weaponView.setWeapon(id);
  updateWeaponUI();
}

function switchWeapon(id) {
  if (!WEAPONS[id] || mode !== 'playing') return;
  if (id === currentWeapon) return;
  if (reloading) { reloading = false; reloadTimer = 0; }
  charging = false; drawCharge = 0; wasCharging = false;
  aiming = false; input.aim = false; input.fire = false;
  cycleT = Math.max(cycleT, 0.28);
  applyWeapon(id);
  bloom = 0;
  $('ws-slot').textContent = WEAPONS[id].slot;
  $('ws-name').textContent = WEAPONS[id].name.toUpperCase();
  $('ws-type').textContent = WEAPONS[id].type.toUpperCase();
  $('weapon-switch').classList.remove('hidden');
  switchBannerTimer = 1.8;
  sound?.click('bolt');
}

// ------------------------------------------------------------------ guide / pause / harvest / complete flow
let guideTab = 'species', guideSpecies = 'muleDeer';

function ensureSpeciesPane() {
  const pane = $('pane-species');
  if (pane.querySelector('.species-layout')) return;
  const grid = $('species-grid');
  const detail = document.createElement('div');
  detail.className = 'species-detail'; detail.id = 'species-detail';
  const layout = document.createElement('div');
  layout.className = 'species-layout';
  pane.innerHTML = '';
  layout.appendChild(grid); layout.appendChild(detail);
  pane.appendChild(layout);
}

function renderGuideSpecies() {
  ensureSpeciesPane();
  $('species-grid').innerHTML = speciesCardsHTML(records);
  if (!SPECIES[guideSpecies]) guideSpecies = SPECIES_LIST[0].id;
  $('species-detail').innerHTML = speciesDetailHTML(SPECIES[guideSpecies], records);
  for (const el of $('species-grid').querySelectorAll('.species-card')) {
    el.classList.toggle('active', el.dataset.species === guideSpecies);
  }
}

function selectGuideTab(tab) {
  guideTab = tab;
  for (const b of document.querySelectorAll('.guide-tabs button')) b.classList.toggle('active', b.dataset.tab === tab);
  for (const p of document.querySelectorAll('.guide-pane')) p.classList.toggle('active', p.id === 'pane-' + tab);
}

function openGuide(returnTo = 'game') {
  guideReturn = returnTo;
  $('pause-modal').classList.add('hidden');
  $('harvest-modal').classList.add('hidden');
  $('complete-modal').classList.add('hidden');
  $('guide-modal').classList.remove('hidden');
  renderGuideSpecies();
  selectGuideTab(guideTab || 'species');
  releaseLock(); clearInput();
  setMode('guide');
  triggerSoundInit(); sound?.click('nock');
}

function closeGuide() {
  $('guide-modal').classList.add('hidden');
  if (guideReturn === 'pause') { $('pause-modal').classList.remove('hidden'); setMode('paused'); }
  else if (guideReturn === 'menu') { setMode('menu'); }
  else { setMode('playing'); requestLock(); }
}

function onGuideClick(e) {
  const tab = e.target.closest('.guide-tabs button');
  if (tab) { selectGuideTab(tab.dataset.tab); sound?.click('nock'); return; }
  const card = e.target.closest('.species-card');
  if (card) { guideSpecies = card.dataset.species; renderGuideSpecies(); sound?.click('nock'); }
}

function openPause() {
  if (mode !== 'playing') return;
  releaseLock(); clearInput();
  $('pause-summary').innerHTML = `<div><span>Harvests</span><b>${stats.harvests}</b></div>
    <div><span>Total score</span><b>${stats.score}</b></div>
    <div><span>Species</span><b>${Object.keys(records).length} / ${SPECIES_LIST.length}</b></div>`;
  $('pause-modal').classList.remove('hidden');
  setMode('paused');
}

function closePause() {
  $('pause-modal').classList.add('hidden');
  setMode('playing');
  requestLock();
}

function openComplete() {
  releaseLock(); clearInput();
  const acc = stats.shots > 0 ? Math.round(hitShots.size / stats.shots * 100) : 0;
  $('complete-stats').innerHTML = `<div><span>Harvests</span><b>${stats.harvests}</b></div>
    <div><span>Total score</span><b>${stats.score}</b></div>
    <div><span>Species</span><b>${Object.keys(records).length}/${SPECIES_LIST.length}</b></div>
    <div><span>Accuracy</span><b>${acc}%</b></div>`;
  $('complete-modal').classList.remove('hidden');
  setMode('complete');
  sound?.click('levelup');
}

function closeComplete() {
  $('complete-modal').classList.add('hidden');
  setMode('playing');
  requestLock();
  toast('The quota is filled — keep hunting for trophies', 'gold', 3400);
}

function closeHarvest() {
  if (mode !== 'harvest') return;
  $('harvest-modal').classList.add('hidden');
  currentHarvest = null;
  if (pendingComplete) { pendingComplete = false; openComplete(); return; }
  setMode('playing');
  requestLock();
}

function openDeath(animal) {
  releaseLock(); clearInput();
  aiming = false; input.aim = false;
  $('death-text').textContent = animal
    ? `A ${animal.def.name.toLowerCase()} got the better of you. Keep your distance from dangerous game — and keep a heavy rifle close.`
    : 'The wilderness claimed you. Take a breath and try again.';
  $('death-modal').classList.remove('hidden');
  setMode('dead');
  flashDamage();
}

function restartExpedition() {
  resetExpedition();
  setMode('playing');
  requestLock();
  tutorialTimer = 0;
  toast('A fresh expedition begins — the ridge is calling', 'gold', 3400);
}

function returnToTitle() {
  releaseLock(); clearInput();
  $('guide-modal').classList.add('hidden');
  $('pause-modal').classList.add('hidden');
  $('harvest-modal').classList.add('hidden');
  $('complete-modal').classList.add('hidden');
  resetExpedition();
  setMode('menu');
  if (sound) sound?.click('nock');
}

// ------------------------------------------------------------------ input plumbing
function triggerSoundInit() {
  if (!sound) return;
  sound.init();
}

function toggleSound() {
  if (!sound) return;
  triggerSoundInit();
  sound.setMuted(!sound.muted);
  $('menu-sound').classList.toggle('muted', sound.muted);
  if (mode !== 'menu' && mode !== 'loading') toast(sound.muted ? 'Sound muted' : 'Sound on', '', 1400);
}

function requestLock() {
  if (isTouch) return;
  try {
    const p = $('game-canvas').requestPointerLock?.();
    if (p && p.catch) p.catch(() => {});
  } catch (e) { /* pointer lock unavailable */ }
}

function releaseLock() {
  locked = false;
  if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) { /* ignore */ } }
}

function onPointerLockChange() {
  locked = document.pointerLockElement === $('game-canvas');
  if (!locked && mode === 'playing' && !isTouch) openPause();
}

function clearInput() {
  keys.clear();
  input.aim = false; input.fire = false; input.joyX = 0; input.joyY = 0; input.joySprint = false;
  aiming = false; charging = false; wasCharging = false; drawCharge = 0;
  const stick = $('stick'), joy = $('joystick'), label = document.querySelector('.joy-label');
  if (stick) stick.style.transform = 'translate(0px, 0px)';
  if (joy) joy.classList.remove('active', 'sprint');
  if (label) label.textContent = 'MOVE';
  for (const b of document.querySelectorAll('.mbtn.down, .mweapon.down')) b.classList.remove('down');
  syncTouchControls();
}

/** Keep touch button highlights and ARIA state in sync with gameplay state. */
function syncTouchControls() {
  if (!isTouch) return;
  for (const b of document.querySelectorAll('.mweapon')) {
    const on = b.dataset.weapon === currentWeapon;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  for (const b of document.querySelectorAll('.mbtn[data-act]')) {
    const act = b.dataset.act;
    if (!['crouch', 'prone', 'aim', 'sense'].includes(act)) continue;
    const on = (act === 'crouch' && stance === 'crouch') || (act === 'prone' && stance === 'prone')
      || (act === 'aim' && input.aim) || (act === 'sense' && senseOn);
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
}

function dismissTutorial() {
  tutorialDismissed = true;
  const tut = $('tutorial');
  if (tut) tut.classList.add('dismissed');
}

function onKeyDown(e) {
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (e.code === 'Tab') e.preventDefault();
  if (e.repeat) return;

  if (mode === 'playing') {
    keys.add(e.code);
    switch (e.code) {
      case 'KeyC': toggleStance('crouch'); break;
      case 'KeyZ': toggleStance('prone'); break;
      case 'KeyE': if (promptTarget) harvestAnimal(promptTarget); break;
      case 'KeyR': startReload(); break;
      case 'KeyQ': gameCall(); break;
      case 'KeyH': toggleSense(); break;
      case 'KeyM': toggleSound(); break;
      case 'Digit1': switchWeapon(WEAPON_ORDER[0]); break;
      case 'Digit2': switchWeapon(WEAPON_ORDER[1]); break;
      case 'Digit3': switchWeapon(WEAPON_ORDER[2]); break;
      case 'Digit4': switchWeapon(WEAPON_ORDER[3]); break;
      case 'Tab': openGuide('game'); break;
      case 'Escape': openPause(); break;
      default: break;
    }
    return;
  }
  if (e.code === 'Escape') {
    if (mode === 'paused') closePause();
    else if (mode === 'guide') closeGuide();
    else if (mode === 'harvest') closeHarvest();
    else if (mode === 'complete') closeComplete();
    return;
  }
  if (mode === 'guide' && e.code === 'Tab') { closeGuide(); return; }
  if (mode === 'menu') {
    if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); startPlaying(); }
    else if (e.code === 'KeyG') openGuide('menu');
  }
}

function onKeyUp(e) { keys.delete(e.code); }

function onCanvasMouseDown(e) {
  triggerSoundInit();
  if (isTouch || mode !== 'playing') return;
  if (!isTouch && !locked) requestLock();
  if (e.button === 0) { input.fire = true; onPrimaryDown(); }
  else if (e.button === 2) { input.aim = true; }
}

function onWindowMouseUp(e) {
  if (e.button === 0) input.fire = false;
  else if (e.button === 2) input.aim = false;
}

function onMouseMove(e) {
  if (mode !== 'playing' || !locked) return;
  const w = WEAPONS[currentWeapon];
  const zoomK = 0.32 + 0.68 * (camera.fov / 68);
  const sens = 0.0022 * zoomK * (w.scoped && aiming ? 0.9 : 1);
  yaw -= e.movementX * sens;
  pitch = clamp(pitch - e.movementY * sens, -1.42, 1.42);
  lookDX += e.movementX * 0.0005; lookDY += e.movementY * 0.0005;
}

function startPlaying() {
  if (mode !== 'menu') return;
  triggerSoundInit(); sound?.click('bolt');
  applyWeapon(selectedWeapon);
  $('weapon-switch').classList.add('hidden');
  setMode('playing');
  requestLock();
  tutorialTimer = 0;
  const tut = $('tutorial');
  if (tut) tut.classList.toggle('dismissed', tutorialDismissed);
  setTimeout(() => { if (mode === 'playing' && stats.harvests === 0) toast('Expedition underway — fill your three tags', 'gold', 3600); }, 900);
}

const QUALITY = {
  high: { dpr: 2, shadows: true, map: 2048, label: 'HIGH' },
  medium: { dpr: 1, shadows: true, map: 1024, label: 'MEDIUM' },
  low: { dpr: 0.5, shadows: false, map: 512, label: 'LOW' },
  potato: { dpr: 0.34, shadows: false, map: 256, label: 'MINIMAL' },
};
let qualityName = 'high', pixelCap = QUALITY.high.dpr;

function applyQuality(name) {
  const q = QUALITY[name] || QUALITY.high;
  qualityName = QUALITY[name] ? name : 'high';
  pixelCap = q.dpr;
  if (!renderer) return;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelCap));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  const shadowsChanged = renderer.shadowMap.enabled !== q.shadows;
  renderer.shadowMap.enabled = q.shadows;
  if (env?.sun) {
    env.sun.castShadow = q.shadows;
    if (env.sun.shadow) {
      env.sun.shadow.mapSize.set(q.map, q.map);
      if (env.sun.shadow.map) { env.sun.shadow.map.dispose(); env.sun.shadow.map = null; }
    }
  }
  if (shadowsChanged && scene) {
    scene.traverse(o => {
      if (!o.material) return;
      for (const m of (Array.isArray(o.material) ? o.material : [o.material])) m.needsUpdate = true;
    });
  }
}

function onResize() {
  if (!renderer || !camera) return;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelCap));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
}

function bindEvents() {
  window.addEventListener('resize', onResize);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => { clearInput(); });
  document.addEventListener('pointerlockchange', onPointerLockChange);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onWindowMouseUp);

  const canvas = $('game-canvas');
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('mousedown', onCanvasMouseDown);

  $('btn-begin').addEventListener('click', startPlaying);
  $('btn-guide').addEventListener('click', () => openGuide('menu'));
  $('menu-sound').addEventListener('click', toggleSound);
  $('loadout-cards').addEventListener('click', (e) => {
    const card = e.target.closest('.loadout-card');
    if (!card) return;
    selectedWeapon = card.dataset.weapon;
    triggerSoundInit(); sound?.click('nock');
    refreshLoadoutUI();
  });
  $('tut-close').addEventListener('click', dismissTutorial);
  $('harvest-continue').addEventListener('click', closeHarvest);
  $('harvest-x').addEventListener('click', closeHarvest);
  $('guide-x').addEventListener('click', closeGuide);
  $('guide-modal').addEventListener('click', onGuideClick);
  $('pause-resume').addEventListener('click', closePause);
  $('pause-guide').addEventListener('click', () => openGuide('pause'));
  $('pause-restart').addEventListener('click', () => { $('pause-modal').classList.add('hidden'); restartExpedition(); });
  $('pause-quit').addEventListener('click', () => { $('pause-modal').classList.add('hidden'); returnToTitle(); });
  $('complete-continue').addEventListener('click', closeComplete);
  $('complete-quit').addEventListener('click', () => { $('complete-modal').classList.add('hidden'); returnToTitle(); });
  $('death-modal').addEventListener('click', (e) => {
    if (e.target.closest('#death-restart')) { $('death-modal').classList.add('hidden'); restartExpedition(); }
  });
  $('prompt').addEventListener('click', () => { if (isTouch && promptTarget) harvestAnimal(promptTarget); });

  setupTouch();
}

// ------------------------------------------------------------------ player movement, stance & camera
let moveDirX = 0, moveDirZ = -1, wasInCamp = false;

function toggleStance(next) {
  if (mode !== 'playing') return;
  if (next === 'crouch') stance = stance === 'crouch' ? 'stand' : 'crouch';
  else if (next === 'prone') stance = stance === 'prone' ? 'stand' : 'prone';
  $('stance-text').textContent = STANCE[stance].label;
  sound?.click('nock');
  syncTouchControls();
}

function noiseRadiusNow() {
  if (speed < 0.25) return 0.4;
  if (sprinting) return 38;
  if (stance === 'prone') return 3.2 * clamp(speed / 0.95, 0.4, 1.2);
  if (stance === 'crouch') return 7.5 * clamp(speed / 2.05, 0.4, 1.2);
  return 16.5 * clamp(speed / 4.2, 0.4, 1.2);
}

function blockedAt(x, z) {
  if (Math.abs(x) > 236 || Math.abs(z) > 236) return true;
  const h = terrainHeight(x, z);
  if (h < WATER_LEVEL - 1.0 || h > 48) return true;
  return terrainSlope(x, z) > 0.6;
}

function resolveMovement(ox, oz, nx, nz) {
  if (blockedAt(nx, nz)) {
    if (!blockedAt(nx, oz)) nz = oz;
    else if (!blockedAt(ox, nz)) nx = ox;
    else { nx = ox; nz = oz; }
  }
  // push out of tree / rock / camp colliders
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      const dx = nx - c.x, dz = nz - c.z;
      const rr = c.r + 0.42;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && d2 > 1e-7) {
        const d = Math.sqrt(d2);
        nx = c.x + dx / d * rr; nz = c.z + dz / d * rr;
      }
    }
  }
  if (blockedAt(nx, nz)) { nx = ox; nz = oz; }
  return [nx, nz];
}

function onFootstep() {
  if (!sound) return;
  let surface = 'grass';
  if (wading) surface = 'water';
  else if (trailDistance(px, pz) < 2.6 || Math.hypot(px - CAMP.x, pz - CAMP.z) < 15) surface = 'dirt';
  sound.step(surface, stance !== 'stand');
  if (wading) { animalCtx.onSplash?.(px, py + 0.05, pz, true, 0.25); }
}

function resupplyAtCamp() {
  let did = false;
  for (const id of WEAPON_ORDER) {
    const w = WEAPONS[id], a = ammo[id];
    if (!a) continue;
    if (a.reserve < w.reserveMax) { a.reserve = w.reserveMax; did = true; }
    if (a.mag < w.magSize) { a.mag = w.magSize; did = true; }
  }
  if (health < 100 || stamina < 100) { health = 100; stamina = 100; did = true; }
  if (did) {
    updateWeaponUI();
    toast('Base camp — resupplied and rested', 'good', 2600);
    campToastT = elapsed;
  }
}

function updatePlayer(dt) {
  // keyboard look fallback (also handy without pointer lock)
  if (keys.has('ArrowLeft')) yaw += 1.55 * dt;
  if (keys.has('ArrowRight')) yaw -= 1.55 * dt;
  if (keys.has('ArrowUp') && !locked) pitch = clamp(pitch + 0.9 * dt, -1.42, 1.42);
  if (keys.has('ArrowDown') && !locked) pitch = clamp(pitch - 0.9 * dt, -1.42, 1.42);

  let fIn = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0) - input.joyY;
  let sIn = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0) + input.joyX;
  const mag = Math.hypot(fIn, sIn);
  if (mag > 1) { fIn /= mag; sIn /= mag; }
  const movingInput = mag > 0.08;
  const shiftKey = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const sprintRequested = shiftKey || input.joySprint;
  const w = WEAPONS[currentWeapon];

  decisionSprint:
  {
    const canSprint = stamina > (sprinting ? 0.5 : 8);
    sprinting = sprintRequested && !input.aim && stance === 'stand' && !reloading && fIn > 0.25 && !wading && !charging && canSprint;
    if (sprinting) break decisionSprint;
    sprinting = false;
  }

  // stamina & breath
  if (sprinting) { stamina = Math.max(0, stamina - 14 * dt); staminaDelay = 0.9; }
  else if (steadying && input.aim) { stamina = Math.max(0, stamina - 8.5 * dt); staminaDelay = 0.65; }
  else {
    staminaDelay = Math.max(0, staminaDelay - dt);
    if (staminaDelay <= 0) stamina = Math.min(100, stamina + (stance === 'stand' ? 13 : 18) * dt);
  }
  // slow recovery out of combat
  if (health > 0 && health < 100 && elapsed - lastDamageT > 9) health = Math.min(100, health + 1.7 * dt);

  // speed
  let targetSpeed = STANCE[stance].speed;
  if (sprinting) targetSpeed *= 1.72;
  if (input.aim) targetSpeed *= 0.62;
  if (wading) targetSpeed *= 0.55;
  if (reloading) targetSpeed *= 0.85;
  if (terrainSlope(px, pz) > 0.2) targetSpeed *= 0.85;
  if (!movingInput) targetSpeed = 0;
  else targetSpeed *= clamp(mag, 0.35, 1);
  speed = damp(speed, targetSpeed, movingInput ? 8.5 : 12, dt);
  if (speed < 0.02) speed = 0;

  if (movingInput) {
    const wishX = -Math.sin(yaw) * fIn + Math.cos(yaw) * sIn;
    const wishZ = -Math.cos(yaw) * fIn - Math.sin(yaw) * sIn;
    const wl = Math.hypot(wishX, wishZ) || 1;
    moveDirX = wishX / wl; moveDirZ = wishZ / wl;
  }

  const ox = px, oz = pz;
  const nx = px + moveDirX * speed * dt, nz = pz + moveDirZ * speed * dt;
  const res = resolveMovement(ox, oz, nx, nz);
  px = res[0]; pz = res[1];
  py = terrainHeight(px, pz);
  wading = py < WATER_LEVEL - 0.03;

  // footsteps
  const moved = Math.hypot(px - ox, pz - oz);
  stepPhase += moved;
  const stride = stance === 'stand' ? (sprinting ? 2.55 : 1.95) : stance === 'crouch' ? 1.45 : 1.1;
  if (stepPhase > stride && speed > 0.35) { stepPhase = 0; onFootstep(); }

  // base camp safety & resupply
  inCamp = Math.hypot(px - CAMP.x, pz - CAMP.z) < 17;
  if (inCamp) {
    if (!wasInCamp) { if (health < 100 || stamina < 100) resupplyAtCamp(); else if (elapsed - campToastT > 30) { toast('Base camp — safe ground', '', 2200); campToastT = elapsed; } }
    else if (elapsed - campToastT > 25) resupplyAtCamp();
    wasInCamp = true;
  } else wasInCamp = false;
}

function updateCamera(dt) {
  if (!camera) return;
  eyeH = damp(eyeH, STANCE[stance].eye, 12, dt);
  moveBlend = damp(moveBlend, clamp(speed / 4.2, 0, 1.5), 8, dt);
  bobPhase += speed * dt * (sprinting ? 1.35 : 1.15);
  const bobY = Math.sin(bobPhase * 2) * 0.024 * moveBlend;
  const bobX = Math.cos(bobPhase) * 0.018 * moveBlend;

  const w = WEAPONS[currentWeapon];
  const t = elapsed;
  const stanceK = stance === 'prone' ? 0.55 : stance === 'crouch' ? 0.78 : 1;
  const motionK = 1 + clamp(speed / 3.2, 0, 1.2) * 1.5;
  const steadyK = steadying ? 0.22 : 1;
  const fatigueK = 1 + (1 - stamina / 100) * 0.55;
  const amp = (0.0015 + aimBlend * 0.0015) * stanceK * motionK * steadyK * fatigueK;
  swayPitch = (Math.sin(t * 1.05) * 0.6 + Math.sin(t * 2.37 + 1.2) * 0.28) * amp;
  swayYaw = (Math.sin(t * 0.83 + 0.7) * 0.62 + Math.sin(t * 1.91) * 0.3) * amp;

  camera.position.set(px + Math.cos(yaw) * bobX, py + eyeH + bobY, pz - Math.sin(yaw) * bobX);
  _euler.set(pitch + recoilPitch + swayPitch, yaw + recoilYaw + swayYaw, 0, 'YXZ');
  camera.rotation.copy(_euler);

  let targetFov = 68;
  if (sprinting) targetFov = 71;
  targetFov = lerp(targetFov, w.zoomFov, aimBlend);
  if (dt <= 0) camera.fov = targetFov;
  else camera.fov = damp(camera.fov, targetFov, 12, dt);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}

// ------------------------------------------------------------------ weapons: reload, fire, aim & scope
let emptyDelay = 0.55;

function startReload(silent = false) {
  if (mode !== 'playing' || reloading) return;
  const w = WEAPONS[currentWeapon], a = ammo[currentWeapon];
  if (!w || !a) return;
  if (a.mag >= w.magSize) { if (!silent) wearHint(w.arrow ? 'Arrow already nocked' : 'Magazine full', 900); return; }
  if (a.reserve <= 0) {
    if (!silent) { wearHint(w.arrow ? 'Out of arrows — resupply at camp' : 'Out of ammunition — resupply at camp', 1800); sound?.click('empty'); }
    return;
  }
  reloading = true;
  reloadTotal = Math.max(0.2, w.reloadTime);
  reloadTimer = reloadTotal;
  charging = false; drawCharge = 0;
  sound?.click(w.arrow ? 'nock' : (w.pellets > 1 ? 'shell' : 'bolt'));
}

function finishReloadStep(w, a) {
  if (w.arrow) {
    if (a.mag < w.magSize && a.reserve > 0) { a.mag++; a.reserve--; }
    reloading = false; reloadTimer = 0;
    sound?.click('nock');
    updateWeaponUI();
    return;
  }
  if (w.pellets > 1) {
    // pump shotgun loads shell by shell
    if (a.mag < w.magSize && a.reserve > 0) { a.mag++; a.reserve--; sound?.click('shell'); updateWeaponUI(); }
    if (a.mag < w.magSize && a.reserve > 0) { reloadTimer = reloadTotal; return; }
    reloading = false; reloadTimer = 0;
    if (a.mag > 0) sound?.click('pump');
    updateWeaponUI();
    return;
  }
  // box magazine fed from the reserve
  const take = Math.min(w.magSize - a.mag, a.reserve);
  a.mag += take; a.reserve -= take;
  reloading = false; reloadTimer = 0;
  sound?.click('bolt');
  updateWeaponUI();
}

function fireSpread(w, power) {
  let base = lerp(w.spreadHip, w.spreadAim, aimBlend);
  const moveK = 1 + clamp(speed / 4.2, 0, 1.3) * 1.45;
  const stanceK = stance === 'prone' ? 0.68 : stance === 'crouch' ? 0.85 : 1;
  const steadyK = steadying ? 0.45 : 1;
  const bowK = w.arrow ? lerp(1.9, 1.0, power) : 1;
  return (base * moveK * stanceK * steadyK + bloom) * bowK;
}

function onPrimaryDown() {
  if (mode !== 'playing') return;
  const w = WEAPONS[currentWeapon];
  if (w.arrow) return; // bow charges while the trigger is held
  tryFireGun();
}

// ------------------------------------------------------------------ touch controls
function setupTouch() {
  const coarse = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;
  isTouch = coarse || /[?&]touch=1\b/.test(location.search);
  document.body.classList.toggle('touch-device', isTouch);
  if (!isTouch) return;

  const stick = $('stick'), joy = $('joystick');
  const joyLabel = joy?.querySelector('.joy-label');
  if (joy && stick) {
    let joyId = null, cx = 0, cy = 0, maxR = 40;
    const setStick = (dx, dy) => { stick.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`; };
    const setSprint = (on) => {
      if (input.joySprint === on) return;
      input.joySprint = on;
      joy.classList.toggle('sprint', on);
      if (joyLabel) joyLabel.textContent = on ? 'SPRINT' : 'MOVE';
    };
    const resetJoy = () => {
      joyId = null; input.joyX = 0; input.joyY = 0; setSprint(false);
      setStick(0, 0);
      joy.classList.remove('active');
    };
    const moveJoy = (e) => {
      if (e.pointerId !== joyId) return;
      if (mode !== 'playing') { resetJoy(); return; }
      e.preventDefault();
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > maxR) { dx = dx / d * maxR; dy = dy / d * maxR; }
      setStick(dx, dy);
      input.joyX = dx / maxR; input.joyY = dy / maxR;
      // Pushing the stick to the rim straight ahead sprints; lighter tilts walk.
      setSprint(input.joyY < -0.82 && Math.abs(input.joyX) < 0.5);
    };
    const endJoy = (e) => {
      if (joyId === null || (e.pointerId !== undefined && e.pointerId !== joyId)) return;
      resetJoy();
    };
    joy.addEventListener('pointerdown', (e) => {
      if (joyId !== null || mode !== 'playing') return;
      e.preventDefault();
      triggerSoundInit();
      const r = joy.getBoundingClientRect();
      cx = r.left + r.width / 2; cy = r.top + r.height / 2; maxR = r.width * 0.34;
      joyId = e.pointerId;
      try { joy.setPointerCapture(joyId); } catch (err) { /* ignore */ }
      joy.classList.add('active');
      moveJoy(e);
    });
    joy.addEventListener('pointermove', moveJoy);
    joy.addEventListener('pointerup', endJoy);
    joy.addEventListener('pointercancel', endJoy);
    joy.addEventListener('lostpointercapture', endJoy);
  }

  for (const btn of document.querySelectorAll('.mbtn[data-act]')) {
    const act = btn.dataset.act;
    const down = (e) => {
      e.preventDefault(); e.stopPropagation();
      triggerSoundInit();
      if (mode !== 'playing') return;
      try { btn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      btn.classList.add('down');
      if (act === 'fire') { input.fire = true; onPrimaryDown(); }
      else if (act === 'aim') { input.aim = !input.aim; }
      else if (act === 'reload') startReload();
      else if (act === 'call') gameCall();
      else if (act === 'sense') toggleSense();
      else if (act === 'crouch') toggleStance('crouch');
      else if (act === 'prone') toggleStance('prone');
      syncTouchControls();
    };
    const up = () => {
      btn.classList.remove('down');
      if (act === 'fire') input.fire = false;
      syncTouchControls();
    };
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('lostpointercapture', up);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // Weapon loadout dock
  for (const btn of document.querySelectorAll('.mweapon')) {
    const down = (e) => {
      e.preventDefault(); e.stopPropagation();
      triggerSoundInit();
      if (mode !== 'playing') return;
      btn.classList.add('down');
      switchWeapon(btn.dataset.weapon);
    };
    const up = () => btn.classList.remove('down');
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('lostpointercapture', up);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  const pauseBtn = $('mobile-pause');
  if (pauseBtn) {
    pauseBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (mode === 'playing') { triggerSoundInit(); openPause(); }
    });
    pauseBtn.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // On touch screens the harvest prompt is a direct tap target.
  const prompt = $('prompt');
  if (prompt) {
    prompt.setAttribute('role', 'button');
    prompt.setAttribute('tabindex', '0');
    const key = prompt.querySelector('kbd'); if (key) key.textContent = 'TAP';
  }

  // Drag anywhere on the scene to look around (multi-touch friendly).
  const canvas = $('game-canvas');
  let lookId = null, lx = 0, ly = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'playing' || lookId !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    triggerSoundInit();
    lookId = e.pointerId; lx = e.clientX; ly = e.clientY;
    try { canvas.setPointerCapture(lookId); } catch (err) { /* ignore */ }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lookId) return;
    if (mode !== 'playing') { lookId = null; return; }
    e.preventDefault();
    const dx = e.clientX - lx, dy = e.clientY - ly;
    lx = e.clientX; ly = e.clientY;
    const zoomK = 0.45 + 0.55 * (camera.fov / 68);
    const sens = 0.006 * zoomK;
    yaw -= dx * sens;
    pitch = clamp(pitch - dy * sens, -1.42, 1.42);
    lookDX += dx * 0.0006; lookDY += dy * 0.0006;
  });
  const endLook = (e) => { if (e.pointerId === lookId) lookId = null; };
  canvas.addEventListener('pointerup', endLook);
  canvas.addEventListener('pointercancel', endLook);
  canvas.addEventListener('lostpointercapture', endLook);

  syncTouchControls();
}

function tryFireGun() {
  if (mode !== 'playing') return;
  const w = WEAPONS[currentWeapon], a = ammo[currentWeapon];
  if (reloading || cycleT > 0 || charging) return;
  if (a.mag <= 0) {
    if (a.reserve > 0) startReload();
    else { sound?.click('empty'); wearHint('Out of ammunition — resupply at camp', 1600); }
    return;
  }
  fireWeapon(1);
}

function fireWeapon(power) {
  const w = WEAPONS[currentWeapon], a = ammo[currentWeapon];
  if (!w || !a || a.mag <= 0) return;
  a.mag--;
  stats.shots++;
  const shotId = ++shotSeq;

  // make sure the camera reflects the very latest aim before tracing
  updateCamera(1 / 240);
  camera.getWorldDirection(_dir);
  camera.matrixWorld.extractBasis(_right, _fwd, _v2); // right, up, back (camera looks down -Z)

  const spreadRad = THREE.MathUtils.degToRad(fireSpread(w, power));
  const count = w.pellets > 1 ? w.pellets : 1;
  _origin.copy(camera.position).addScaledVector(_dir, 0.8).addScaledVector(_fwd, -0.09).addScaledVector(_right, 0.09);
  if (_origin.y < terrainHeight(_origin.x, _origin.z) + 0.12) _origin.y = terrainHeight(_origin.x, _origin.z) + 0.12;

  for (let i = 0; i < count; i++) {
    const dir = _v.copy(_dir);
    if (spreadRad > 0.00001) {
      const ang = Math.random() * TAU;
      const rad = Math.sqrt(Math.random()) * spreadRad * (w.pellets > 1 ? 1 : 0.6);
      dir.addScaledVector(_right, Math.cos(ang) * rad).addScaledVector(_fwd, Math.sin(ang) * rad).normalize();
    }
    const speed = w.muzzleVelocity * (w.arrow ? (0.45 + 0.55 * power) : 1);
    const damage = w.damage * (w.arrow ? (0.32 + 0.68 * power) : 1);
    projectiles.spawn({
      pos: _origin.clone(), dir: dir.clone(), speed,
      weapon: { ...w, damage }, isArrow: !!w.arrow,
      maxRange: w.arrow ? w.maxRange * (0.5 + 0.5 * power) : w.maxRange,
      info: { shotId, weaponId: w.id, weaponName: w.name, power },
    });
  }

  if (w.arrow) {
    weaponView.fire(true);
    sound?.bowRelease();
    cycleT = 0.62;
  } else {
    weaponView.fire(false);
    sound?.gunshot(w.id);
    cycleT = w.cycleTime || 0.8;
    const kick = w.id === 'bruin' ? 0.03 : w.id === 'marshland' ? 0.022 : 0.017;
    recoilPitch += kick * (aimBlend > 0.5 ? 0.85 : 1);
    recoilYaw += (Math.random() - 0.5) * kick * 0.55;
    bloom = Math.min(4.5, bloom + (w.pellets > 1 ? 0.9 : 1.1));
    animalCtx.elapsed = elapsed;
    for (const an of animals) an.hearNoise(px, pz, w.noise, 'shot', animalCtx);
  }
  updateWeaponUI();
  if (!w.arrow && a.mag === 0 && a.reserve === 0) wearHint('Last round fired — resupply at camp', 1700);
}

function updateWeapons(dt) {
  const w = WEAPONS[currentWeapon], a = ammo[currentWeapon];
  if (!w || !a) return;
  cycleT = Math.max(0, cycleT - dt);
  bloom = Math.max(0, bloom - dt * 3.4);
  callCooldown = Math.max(0, callCooldown - dt);
  recoilPitch = damp(recoilPitch, 0, 6.5, dt);
  recoilYaw = damp(recoilYaw, 0, 6.5, dt);
  lookDX = damp(lookDX, 0, 9, dt);
  lookDY = damp(lookDY, 0, 9, dt);

  aiming = input.aim && !reloading;
  const shift = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const steadyInput = shift || (isTouch && input.aim);
  steadying = aiming && steadyInput && stamina > 0.5 && !wading && cycleT <= 0.05;
  aimBlend = damp(aimBlend, aiming ? 1 : 0, 9, dt);

  if (reloading) {
    reloadTimer -= dt;
    if (reloadTimer <= 0) finishReloadStep(w, a);
  }

  // recurve bow: hold to draw, release to loose
  if (w.arrow) {
    if (input.fire && !reloading && a.mag > 0 && cycleT <= 0) {
      charging = true;
      drawCharge = Math.min(1, drawCharge + dt / 0.72);
    } else if (charging) {
      charging = false;
      const ch = drawCharge; drawCharge = 0;
      if (ch >= 0.12) fireWeapon(ch);
    } else {
      drawCharge = 0;
    }
  } else {
    charging = false; drawCharge = 0;
  }

  // auto reload when empty and the action has cycled
  if (!reloading && !charging && a.mag === 0 && a.reserve > 0 && cycleT <= 0) {
    emptyDelay -= dt;
    if (emptyDelay <= 0) { startReload(true); emptyDelay = 0.55; }
  } else if (a.mag > 0) emptyDelay = 0.55;

  const playing = mode === 'playing';
  const scopedNow = playing && aiming && w.scoped && aimBlend > 0.6;
  document.body.classList.toggle('scoped', scopedNow);
  document.body.classList.toggle('bow-draw', playing && !!w.arrow && charging);
  document.body.classList.toggle('steady', playing && steadying);
  $('hold-breath-tag').classList.toggle('show', playing && steadying && aimBlend > 0.4);

  const ri = $('reload-indicator');
  ri.classList.toggle('hidden', !reloading);
  if (reloading) $('reload-fill').style.width = `${clamp(1 - reloadTimer / Math.max(0.01, reloadTotal), 0, 1) * 100}%`;

  if (wearHintTimer > 0) { wearHintTimer -= dt; if (wearHintTimer <= 0) $('wear-hint').classList.add('hidden'); }
  if (switchBannerTimer > 0) { switchBannerTimer -= dt; if (switchBannerTimer <= 0) $('weapon-switch').classList.add('hidden'); }
  if (reticleFlash > 0) { reticleFlash -= dt; if (reticleFlash <= 0) $('reticle').classList.remove('hit', 'kill'); }

  if (scopedNow) {
    scopeTimer -= dt;
    if (scopeTimer <= 0) { scopeTimer = 0.1; updateScopeReadout(w); }
  } else scopeTimer = 0;
}

function updateWeaponView(dt) {
  const w = WEAPONS[currentWeapon], a = ammo[currentWeapon];
  if (!weaponView || !w) return;
  const reloadProgress = reloading ? clamp(1 - reloadTimer / Math.max(0.01, reloadTotal), 0.02, 1) : 0;
  weaponView.update(dt, {
    aimBlend, scopedHidden: aiming && w.scoped && aimBlend > 0.55,
    speed, sprinting, charging, charge: drawCharge, reload: reloadProgress,
    time: elapsed, lookDX, lookDY, steady: steadying ? 0.35 : 1, moving: speed > 0.3,
    arrowReady: !!w.arrow && a.mag > 0 && !charging && !reloading && cycleT <= 0,
  });
}

function updateScopeReadout(w) {
  camera.getWorldDirection(_dir);
  _origin.copy(camera.position);
  let range = 0;
  const hit = pickAnimalForAim(animals, _origin, _dir, Math.min(w.maxRange || 420, 460));
  if (hit) range = hit.dist;
  else {
    for (let d = 6; d <= 440; d += 3) {
      _v.copy(_origin).addScaledVector(_dir, d);
      if (_v.y <= terrainHeight(_v.x, _v.z)) { range = d; break; }
    }
    if (!range) range = 320;
  }
  range = Math.max(6, range);
  const drop = Math.max(0, dropAt(w, range));
  const drift = windDriftAt(w, range, env.wind.speed);
  _right.set(1, 0, 0).applyQuaternion(camera.quaternion);
  const cross = env.wind.dir.x * _right.x + env.wind.dir.y * _right.z;
  const driftM = drift * cross;
  const dropMil = drop / range * 1000;
  const windMil = driftM / range * 1000;
  $('scope-range').textContent = `${String(Math.round(range)).padStart(3, '0')} M`;
  $('scope-wind').textContent = `${Math.abs(windMil).toFixed(1)} MIL ${windMil > 0.03 ? 'R' : windMil < -0.03 ? 'L' : ''}`.trim();
  $('scope-zero').textContent = `${w.zero} M`;
  $('scope-drop').textContent = `${dropMil.toFixed(1)} MIL`;
}

// ------------------------------------------------------------------ hunter sense & game call
function toggleSense() {
  senseOn = !senseOn;
  senseTimer = 0;
  if (!senseOn) { const layer = $('sense-layer'); if (layer) layer.innerHTML = ''; }
  toast(senseOn ? 'Hunter sense on — game within 110 m is marked' : 'Hunter sense off', senseOn ? 'gold' : '', 1600);
  syncTouchControls();
}

function gameCall() {
  if (mode !== 'playing') return;
  if (callCooldown > 0) { wearHint(`Call ready in ${callCooldown.toFixed(1)} s`, 900); return; }
  callCooldown = 4.0;
  animalCtx.elapsed = elapsed;

  let best = null, bestD = 150;
  for (const a of animals) {
    if (!a.def.lure || a.dead || a.flying || a.harvested || a.gone || a.wounded) continue;
    const d = Math.hypot(a.root.position.x - px, a.root.position.z - pz);
    if (d < bestD) { bestD = d; best = a; }
  }
  const callSpecies = best ? best.species : 'elk';
  if (callSpecies === 'muleDeer') sound?.call('muleDeer', 'answer');
  else sound?.call(callSpecies, 'call');

  let answers = 0;
  for (const a of animals) {
    if (!a.def.lure || a.dead || a.harvested || a.gone || a.wounded) continue;
    const d = Math.hypot(a.root.position.x - px, a.root.position.z - pz);
    if (d > 140) continue;
    if (!['graze', 'wander', 'peck', 'float', 'alert'].includes(a.state)) continue;
    const chance = d < 35 ? 0.9 : d < 75 ? 0.55 : d < 115 ? 0.32 : 0.16;
    if (Math.random() < chance) { if (a.lure(animalCtx)) answers++; }
  }
  if (answers > 0) toast(`Game call — ${answers} animal${answers > 1 ? 's' : ''} ${answers > 1 ? 'answer' : 'answers'}`, 'good', 2000);
  else wearHint(best ? 'No answer — give it a moment and try again' : 'No callable game within earshot', 1500);

  for (const a of animals) a.hearNoise(px, pz, 7, 'call', animalCtx);
}

// ------------------------------------------------------------------ wildlife context & projectile hooks
let lastAnimalSound = -10, lastHitToast = -1, lastGroundSound = -1, lastSplashSound = -1, spawnSeq = 0;

const animalCtx = {
  elapsed: 0,
  playerPos: new THREE.Vector3(SPAWN.x, terrainHeight(SPAWN.x, SPAWN.z), SPAWN.z),
  eyeHeight: STANCE.stand.eye,
  noiseRadius: 0.4,
  windSpeed: 3.4, windDir: new THREE.Vector2(0.74, -0.67).normalize(),
  night: 0, stance: 'stand', playerSpeed: 0, playerHealth: 100, inCamp: false,

  onSound(animal, kind) {
    if (elapsed - lastAnimalSound < 0.22) return;
    lastAnimalSound = elapsed;
    sound?.call(animal.species, kind);
  },
  dropBlood(animal) {
    if (!clues) return;
    const r = animal.root.position;
    const x = r.x + (animal.rng() - 0.5) * 0.9, z = r.z + (animal.rng() - 0.5) * 0.9;
    if (terrainHeight(x, z) < WATER_LEVEL - 0.05) return;
    clues.add('blood', x, z, { scale: 0.8 + animal.rng() * 0.5, yaw: animal.rng() * TAU, ttl: 110 });
  },
  onDeath(animal, instant) {
    reticleFlash = 0.6;
    const el = $('reticle');
    el.classList.remove('hit'); el.classList.add('kill');
    toast(`${animal.sexName} ${animal.def.name} down — ${instant ? 'clean shot' : 'tracked and recovered'}`, 'gold', 2400);
    sound?.click('hit');
  },
  onAttack(dmg, animal) {
    if (mode !== 'playing') return;
    health = Math.max(0, health - dmg);
    lastDamageT = elapsed;
    flashDamage();
    recoilPitch -= 0.045; recoilYaw += (Math.random() - 0.5) * 0.06;
    sound?.fleshHit();
    toast(`${animal.def.name} attack! −${Math.round(dmg)} vitality`, 'warn', 1900);
    if (health <= 0) openDeath(animal);
  },
  onSplash(x, y, z, isWater) {
    if (!isWater) return;
    if (Math.hypot(x - px, z - pz) > 85) return;
    if (elapsed - lastSplashSound < 0.12) return;
    lastSplashSound = elapsed;
    sound?.splash();
  },
};

function onHitAnimal(animal, part, p) {
  const info = p.info || {};
  animal.hitCount = (animal.hitCount || 0) + 1;
  const res = animal.takeHit(part, p.damage, info, animalCtx);
  if (info.shotId != null) hitShots.add(info.shotId);
  sound?.fleshHit();
  if (p.isArrow) sound?.arrowHit();
  if (clues) {
    const pt = p.pos;
    if (terrainHeight(pt.x, pt.z) > WATER_LEVEL - 0.05) {
      clues.add('blood', pt.x + (Math.random() - 0.5) * 0.7, pt.z + (Math.random() - 0.5) * 0.7, { scale: 0.9 + Math.random() * 0.6, ttl: 120 });
    }
  }
  const dead = !!res?.dead;
  const ret = $('reticle');
  ret.classList.remove('hit', 'kill');
  ret.classList.add(dead ? 'kill' : 'hit');
  reticleFlash = dead ? 0.6 : 0.3;
  if (!dead && info.shotId !== lastHitToast) {
    lastHitToast = info.shotId ?? -1;
    toast(`${PART_LABEL[part] || 'Hit'} — ${animal.def.name} wounded`, part === 'leg' ? 'warn' : '', 1500);
  }
  if (part === 'leg' && !dead) animal.bleed = Math.max(animal.bleed, 1.2);
}

function onTerrain(pos, inWater, p) {
  if (inWater) {
    if (elapsed - lastSplashSound > 0.1) { lastSplashSound = elapsed; sound?.splash(); }
  } else if (elapsed - lastGroundSound > 0.055) {
    lastGroundSound = elapsed; sound?.groundHit();
  }
}

function onExpire() { /* projectile reached the end of its flight */ }

// ------------------------------------------------------------------ spawning & lifecycle
function spawnGroupAtSite(defId, siteIdx, count) {
  const def = SPECIES[defId], site = SITES[defId];
  if (!def || !site) return;
  const spot = site.spots[siteIdx] || site.spots[0];
  const rng = Math.random;
  for (let i = 0; i < count; i++) {
    let x = spot[0], z = spot[1], ok = false;
    for (let t = 0; t < 14 && !ok; t++) {
      const a = rng() * TAU, d = def.water ? rng() * 5.5 : 1.2 + rng() * 7.5;
      x = spot[0] + Math.cos(a) * d; z = spot[1] + Math.sin(a) * d;
      const h = terrainHeight(x, z);
      if (def.water) ok = h < WATER_LEVEL - 0.35;
      else ok = h > WATER_LEVEL + 0.3 && terrainSlope(x, z) < 0.35;
    }
    if (!ok) { x = spot[0]; z = spot[1]; }
    const seed = (((spawnSeq + 1) * 2654435761) ^ ((Date.now() + i * 7919) & 0x7fffffff)) >>> 0; spawnSeq++;
    const male = i === 0 ? rng() < 0.72 : rng() < 0.42;
    const trophy = male && rng() < (site.trophy || 0.15);
    const a = new Animal(def, { x, z, male, trophy, seed, yaw: rng() * TAU });
    a.homeSite = siteIdx; a.siteId = defId; a.hitCount = 0;
    scene.add(a.root);
    animals.push(a);
  }
}

function spawnInitialAnimals() {
  for (const defId of Object.keys(SITES)) {
    const site = SITES[defId];
    site.spots.forEach((_, i) => {
      const extra = site.group[1] > site.group[0] && Math.random() < 0.42 ? 1 : 0;
      spawnGroupAtSite(defId, i, site.group[0] + extra);
    });
  }
}

function resetExpedition() {
  for (const a of animals) scene.remove(a.root);
  animals.length = 0; respawnQueue.length = 0;
  clues.clear(); projectiles.clear();

  // clock & weather
  hour = DAY_START;
  weather.cloud = 0.5; weather.rain = 0; weather.lightning = 0; weather.mode = 'clear'; weather.time = 0;
  weather.targetCloud = 0.46; weather.targetRain = 0; weather.timer = 170;
  env.state.cloud = 0.5;

  // player
  px = SPAWN.x; pz = SPAWN.z; py = terrainHeight(px, pz);
  yaw = 0.33; pitch = -0.035; stance = 'stand'; eyeH = STANCE.stand.eye;
  speed = 0; moveBlend = 0; bobPhase = 0; moveDirX = 0; moveDirZ = -1; stepPhase = 0;
  sprinting = false; wading = false; inCamp = false; wasInCamp = false;
  health = 100; stamina = 100; staminaDelay = 0; lastDamageT = -99; campToastT = -99;
  recoilPitch = 0; recoilYaw = 0; bloom = 0; swayPitch = 0; swayYaw = 0; lookDX = 0; lookDY = 0;
  aiming = false; aimBlend = 0; steadying = false; charging = false; drawCharge = 0; cycleT = 0;
  reloading = false; reloadTimer = 0; emptyDelay = 0.55;
  callCooldown = 0; senseOn = false; senseTimer = 0; promptTarget = null; aimTarget = null; reticleFlash = 0;
  wearHintTimer = 0; switchBannerTimer = 0; scopeTimer = 0; senseTimer = 0;
  stats = { harvests: 0, score: 0, shots: 0 }; hitShots = new Set(); shotSeq = 0;
  records = {}; quota = QUOTA.map(q => ({ id: q.id, title: q.title, desc: q.desc, test: q.test, done: false }));
  pendingComplete = false; completeShown = false; currentHarvest = null; lastHitToast = -1;
  currentWeapon = selectedWeapon;

  for (const id of WEAPON_ORDER) {
    const w = WEAPONS[id];
    ammo[id] = { mag: w.magSize, reserve: w.reserveMax };
  }
  applyWeapon(currentWeapon);
  spawnInitialAnimals();

  // UI reset
  renderObjectives();
  updateWeaponUI();
  $('sense-layer').innerHTML = '';
  $('target-tag').classList.add('hidden');
  $('prompt').classList.add('hidden');
  $('weapon-switch').classList.add('hidden');
  $('hold-breath-tag').classList.remove('show');
  $('reload-indicator').classList.add('hidden');
  $('predator-warning').classList.remove('show');
  $('toasts').innerHTML = '';
  $('stance-text').textContent = STANCE.stand.label;
  document.body.classList.remove('scoped', 'bow-draw', 'steady');
  if ($('tutorial') && mode === 'loading') $('tutorial').classList.add('dismissed');
  const slow = document.querySelectorAll('.vital .fill');
  slow.forEach(el => { el.style.width = '100%'; el.classList.remove('low', 'spent'); });
  $('health-num').textContent = '100'; $('stamina-num').textContent = '100';
  updateHUD(true);
}

function updateAnimals(dt) {
  animalCtx.elapsed = elapsed;
  animalCtx.playerPos.set(px, py, pz);
  animalCtx.eyeHeight = eyeH;
  animalCtx.noiseRadius = noiseRadiusNow();
  animalCtx.windSpeed = env.wind.speed;
  animalCtx.windDir.copy(env.wind.dir);
  animalCtx.night = env.state.night;
  animalCtx.stance = stance;
  animalCtx.playerSpeed = speed;
  animalCtx.playerHealth = health;
  animalCtx.inCamp = inCamp;

  for (let i = animals.length - 1; i >= 0; i--) {
    const a = animals[i];
    if (a.gone) {
      scene.remove(a.root);
      animals.splice(i, 1);
      respawnQueue.push({ defId: a.species, siteIdx: a.homeSite ?? 0, timer: 45 + Math.random() * 45 });
      continue;
    }
    const d = Math.hypot(a.root.position.x - px, a.root.position.z - pz);
    // distance LOD: animated detail up close, a single baked mesh at range
    a.setLOD(d < (a.dead ? 140 : 46) ? 2 : d < 195 ? 1 : 0);
    a.setShadowCasting(d < 54);
    a.update(animalCtx, dt);
    // footprint trail for moving land animals
    if (!a.dead && !a.isBird && a.speed > 0.55 && !a.harvested) {
      a._trackAcc = (a._trackAcc || 0) + a.speed * dt;
      if (a._trackAcc > 3.2) {
        a._trackAcc = 0;
        const rx = a.root.position.x, rz = a.root.position.z;
        if (terrainHeight(rx, rz) > WATER_LEVEL + 0.05) {
          clues.add('track', rx + (Math.random() - 0.5) * 0.35, rz + (Math.random() - 0.5) * 0.35, { yaw: a.yaw, scale: clamp(a.scale, 0.55, 1.5), ttl: 150 });
        }
      }
    }
  }

  // repopulate vacated home ranges
  for (let i = respawnQueue.length - 1; i >= 0; i--) {
    const q = respawnQueue[i];
    q.timer -= dt;
    if (q.timer <= 0) {
      respawnQueue.splice(i, 1);
      const existing = animals.filter(a => a.species === q.defId && (a.homeSite ?? 0) === q.siteIdx && !a.gone).length;
      if (existing < 1 && animals.length < 74) spawnGroupAtSite(q.defId, q.siteIdx, 1);
    }
  }
  clues.update(dt);
  updatePredatorWarning();
}

function updatePredatorWarning() {
  let threat = null, bestD = 72;
  for (const a of animals) {
    if (a.dead || a.gone || a.harvested || a.state !== 'stalk') continue;
    const d = Math.hypot(a.root.position.x - px, a.root.position.z - pz);
    if (d < bestD) { bestD = d; threat = a; }
  }
  const el = $('predator-warning');
  if (threat && !inCamp && health > 0) {
    el.classList.add('show');
    $('pw-text').textContent = `${threat.def.name} stalking · ${Math.round(bestD)} m`;
  } else el.classList.remove('show');
}

// ------------------------------------------------------------------ harvest & scoring
function harvestAnimal(a) {
  if (!a || !a.dead || a.harvested || a.gone || a.state === 'falling') return;
  if (Math.hypot(a.root.position.x - px, a.root.position.z - pz) > 4.6) return;
  if (!a.harvest(animalCtx)) return;
  sound?.click('harvest');
  const def = a.def;
  const info = a.lastHit || {};
  const part = PLACEMENT[info.part] ? info.part : 'body';
  const weaponName = info.weaponName || WEAPONS[currentWeapon].name;
  const dist = Math.max(1, Math.round(info.distance ?? a.playerDist ?? 0));
  const hits = Math.max(1, a.hitCount || 1);
  const clean = hits === 1 && ['vital', 'head', 'neck'].includes(part);
  const base = def.points;
  const rows = [];
  let subtotal = base;
  rows.push({ label: 'Base score', value: `${base}` });
  if (a.trophy) { const v = Math.round(base * 0.25); subtotal += v; rows.push({ label: 'Trophy class', value: `+${v}` }); }
  if (a.male) { const v = Math.round(base * 0.1); subtotal += v; rows.push({ label: 'Mature male', value: `+${v}` }); }
  const mult = PLACE_MULT[part] || 1;
  const afterMult = Math.round(subtotal * mult);
  rows.push({ label: `Shot placement — ${PLACEMENT[part]}`, value: `×${mult}` });
  let extra = 0;
  const distBonus = dist >= 35 ? Math.min(220, Math.round((dist - 25) * 0.55)) : 0;
  if (distBonus > 0) rows.push({ label: `Long shot — ${dist} m`, value: `+${distBonus}` });
  let cleanBonus = 0;
  if (clean) { cleanBonus = Math.round(base * 0.15); rows.push({ label: 'One-shot, clean kill', value: `+${cleanBonus}` }); }
  if (hits > 1) {
    extra = hits - 1;
    const pen = Math.round(base * 0.12 * extra);
    rows.push({ label: `Follow-up shots ×${extra}`, value: `−${pen}`, neg: true });
    extra = pen; // reuse as penalty amount below
  }
  const pen = hits > 1 ? extra : 0;
  const total = Math.max(40, afterMult + distBonus + cleanBonus - pen);
  rows.push({ label: 'TOTAL SCORE', value: `${total}`, total: true });

  const rec = {
    species: def.id, category: def.category, male: a.male, trophy: a.trophy,
    weight: Math.round(a.weight), score: total, weapon: weaponName, distance: dist, part, clean,
  };
  const prev = records[def.id] || { count: 0, best: 0, trophy: false };
  records[def.id] = { count: prev.count + 1, best: Math.max(prev.best, total), trophy: prev.trophy || a.trophy };
  stats.harvests += 1; stats.score += total;

  let anyNew = false;
  for (const q of quota) {
    if (!q.done && q.test(rec)) { q.done = true; anyNew = true; toast(`Quota filled — ${q.title}`, 'gold', 2800); }
  }
  if (anyNew) renderObjectives();
  if (quota.every(q => q.done) && !completeShown) { completeShown = true; pendingComplete = true; }

  openHarvestModal(a, rec, rows, total, clean, hits - 1);
}

function openHarvestModal(a, rec, rows, total, clean, extraShots) {
  const def = a.def;
  releaseLock(); clearInput();
  $('harvest-eyebrow').textContent = `${a.trophy ? 'TROPHY · ' : ''}${clean ? 'CLEAN HARVEST' : 'HARD-WON HARVEST'}`;
  $('harvest-title').textContent = `${a.trophy ? 'Trophy ' : ''}${a.sexName} ${def.name}`;
  $('harvest-sub').textContent = `${def.category} · ${Math.round(a.weight)} kg · ${def.sci}`;
  $('harvest-score').textContent = total;
  $('harvest-points').textContent = `+${total} PTS`;
  let quote;
  if (clean) {
    quote = rec.part === 'head' ? '“A surgeon’s shot — nothing wasted, nothing suffered.”'
      : rec.part === 'neck' ? '“The spine dropped it where it stood. Decisive and humane.”'
      : '“One shot, one clean kill. The mark of a true woodsman.”';
  } else if (extraShots > 0) quote = '“It took more than one shot, but the animal is recovered and the tag is filled.”';
  else quote = '“Not the cleanest hit, but the tracking held true and the meat is won.”';
  $('harvest-quote').textContent = quote;
  $('harvest-placement').textContent = PLACEMENT[rec.part] || 'Body';
  $('harvest-distance').textContent = `${rec.distance} m`;
  $('harvest-weapon').textContent = rec.weapon;
  $('harvest-weight').textContent = `${rec.weight} kg`;
  $('harvest-breakdown').innerHTML = rows.map(r =>
    `<div class="hb-row${r.neg ? ' neg' : ''}${r.total ? ' total' : ''}"><span><i></i>${r.label}</span><b>${r.value}</b></div>`
  ).join('');
  $('harvest-modal').classList.remove('hidden');
  setMode('harvest');
  currentHarvest = a;
}

// ------------------------------------------------------------------ HUD: text, compass, minimap, markers
const COMPASS8 = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

function periodName(h, night) {
  if (night > 0.7) return 'NIGHTFALL';
  if (h >= 15.4 && h < 17.5) return 'GOLDEN HOUR';
  if (h >= 17.5 && h < 19.3) return 'SUNSET';
  if (h >= 19.3 && h < 20.4) return 'DUSK';
  if (h >= 20.4 || h < 4.6) return 'NIGHTFALL';
  if (h >= 4.6 && h < 7.5) return 'FIRST LIGHT';
  return 'DAYLIGHT';
}

function drawCompass() {
  const cv = $('compass'); if (!cv) return;
  const cssW = cv.clientWidth || 560, cssH = cv.clientHeight || 40;
  const W = Math.round(Math.max(320, cssW * 1.25)), H = Math.round(Math.max(36, cssH * 1.25));
  if (cv.width !== W) cv.width = W;
  if (cv.height !== H) cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  const heading = ((-yaw * 180 / Math.PI) % 360 + 360) % 360;
  const span = 150, cx = W / 2, ppd = W / span;
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let deg = 0; deg < 360; deg += 5) {
    let d = deg - heading; if (d > 180) d -= 360; if (d < -180) d += 360;
    if (Math.abs(d) > span / 2 + 2) continue;
    const x = cx + d * ppd;
    const edge = clamp(1 - Math.abs(d) / (span / 2), 0, 1);
    ctx.globalAlpha = 0.2 + 0.8 * edge;
    if (deg % 45 === 0) {
      ctx.fillStyle = deg === 0 ? '#f4cf8c' : '#f1e9d8';
      ctx.fillRect(x - 1.1, H * 0.08, 2.2, H * 0.2);
      ctx.font = `700 ${Math.round(H * 0.46)}px Barlow, sans-serif`;
      ctx.fillText(names[deg], x, H * 0.62);
    } else if (deg % 15 === 0) {
      ctx.fillStyle = 'rgba(241,233,216,0.72)';
      ctx.fillRect(x - 1, H * 0.12, 2, H * 0.2);
      ctx.font = `600 ${Math.round(H * 0.29)}px Barlow, sans-serif`;
      ctx.fillStyle = 'rgba(241,233,216,0.62)';
      ctx.fillText(String(deg), x, H * 0.64);
    } else {
      ctx.fillStyle = 'rgba(241,233,216,0.46)';
      ctx.fillRect(x - 0.8, H * 0.16, 1.6, H * 0.12);
    }
  }
  ctx.globalAlpha = 1;
}

function drawMinimap() {
  const cv = $('minimap'); if (!cv || !mapCanvas) return;
  const S = cv.width, viewM = 95, halfW = 330;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, S, S);
  ctx.save();
  ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2, 0, TAU); ctx.clip();
  ctx.fillStyle = '#1a2418'; ctx.fillRect(0, 0, S, S);
  const sw = (viewM * 2 / (halfW * 2)) * mapCanvas.width;
  const sx = ((px + halfW - viewM) / (halfW * 2)) * mapCanvas.width;
  const sy = ((pz + halfW - viewM) / (halfW * 2)) * mapCanvas.height;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(mapCanvas, sx, sy, sw, sw, 0, 0, S, S);
  const scale = S / (viewM * 2);
  // wildlife blips: close animals, or all within sense range while hunter sense is active
  for (const a of animals) {
    if (a.dead || a.gone || a.harvested) continue;
    const dx = a.root.position.x - px, dz = a.root.position.z - pz;
    const d = Math.hypot(dx, dz);
    if (Math.abs(dx) > viewM - 3 || Math.abs(dz) > viewM - 3) continue;
    if (!senseOn && d > 48) continue;
    if (a.flying && d > 70 && !senseOn) continue;
    const x = S / 2 + dx * scale, y = S / 2 + dz * scale;
    ctx.beginPath(); ctx.arc(x, y, a.isPredator ? 4 : 3, 0, TAU);
    ctx.fillStyle = a.isPredator ? '#ef7a63' : '#f4cf8c';
    ctx.globalAlpha = senseOn ? 1 : 0.75;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // player arrow
  ctx.translate(S / 2, S / 2);
  ctx.rotate(-yaw);
  ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(8, 9); ctx.lineTo(0, 4.5); ctx.lineTo(-8, 9); ctx.closePath();
  ctx.fillStyle = '#fff3dd'; ctx.strokeStyle = 'rgba(10,14,10,0.92)'; ctx.lineWidth = 2.6;
  ctx.stroke(); ctx.fill();
  ctx.restore();

  $('minimap-coords').textContent = `X ${String(Math.round(px)).padStart(3, '0')} · Z ${String(Math.round(pz)).padStart(3, '0')}`;
  const camp = document.querySelector('.minimap-camp');
  if (camp) {
    const dx = (CAMP.x - px) * scale, dz = (CAMP.z - pz) * scale;
    if (Math.hypot(dx, dz) < S * 0.45) {
      camp.style.visibility = 'visible';
      camp.style.left = `${((S / 2 + dx) / S * 100).toFixed(1)}%`;
      camp.style.top = `${((S / 2 + dz) / S * 100).toFixed(1)}%`;
    } else camp.style.visibility = 'hidden';
  }
}

function updateSenseMarkers() {
  const layer = $('sense-layer'); if (!layer) return;
  let html = '';
  if (senseOn && mode === 'playing') {
    const W = window.innerWidth, H = window.innerHeight;
    for (const a of animals) {
      if (a.gone || a.harvested) continue;
      const p = a.root.position;
      const d = Math.hypot(p.x - px, p.z - pz);
      if (d > 115) continue;
      _v.set(p.x, p.y + (a.isBird ? a.bodyH * a.scale + 0.35 : a.def.dims.bodyH * a.scale + 1.0), p.z);
      _v.project(camera);
      if (_v.z > 1 || _v.z < -1) continue;
      const sx = (_v.x * 0.5 + 0.5) * W, sy = (-_v.y * 0.5 + 0.5) * H;
      if (sx < -50 || sx > W + 50 || sy < -50 || sy > H + 50) continue;
      const cls = a.isPredator ? ' predator' : '';
      const nm = a.dead ? `${a.sexName} ${a.def.name} · down` : `${a.sexName} ${a.def.name}`;
      const extra = a.dead ? ' · harvest' : a.state === 'stalk' ? ' · stalking' : a.state === 'flee' ? ' · fleeing' : a.state === 'alert' ? ' · alert' : '';
      html += `<div class="sense-mark${cls}" style="left:${sx.toFixed(1)}px;top:${sy.toFixed(1)}px"><span class="sm-dot"></span><b>${nm}</b><span>${Math.round(d)} m${extra}</span></div>`;
    }
  }
  if (layer._html !== html) { layer.innerHTML = html; layer._html = html; }
}

function updateAimInfo() {
  const tag = $('target-tag'), pe = $('prompt');
  if (mode !== 'playing') {
    tag.classList.add('hidden'); pe.classList.add('hidden'); promptTarget = null; aimTarget = null;
    return;
  }
  camera.getWorldDirection(_dir);
  _origin.copy(camera.position);
  const hit = pickAnimalForAim(animals, _origin, _dir, 260);
  if (hit && hit.dist < 235) {
    aimTarget = hit;
    const a = hit.animal;
    tag.classList.remove('hidden');
    $('tt-species').textContent = (a.trophy ? 'Trophy ' : '') + a.def.name;
    $('tt-sex').textContent = a.sexName;
    $('tt-dist').textContent = `${Math.round(hit.dist)} m`;
    $('tt-cat').textContent = a.def.category;
    $('tt-weight').textContent = `Est. ${Math.round(a.weight)} kg`;
    const hint = a.isPredator ? 'PREDATOR · DANGEROUS GAME'
      : a.state === 'stalk' ? 'CHARGING · STAND YOUR GROUND'
        : aimBlend > 0.5 ? 'BROAD SIDE · VITAL ZONE' : 'HOLD RMB TO AIM';
    $('tt-hint').textContent = hint;
    tag.classList.toggle('predator', !!a.isPredator);
    tag.classList.toggle('vital', !a.isPredator && aimBlend > 0.5);
  } else {
    aimTarget = null;
    tag.classList.add('hidden');
  }

  // harvest prompt near a downed animal
  let best = null, bestD = 4.9;
  for (const a of animals) {
    if (!a.dead || a.harvested || a.gone || a.state === 'falling') continue;
    const d = Math.hypot(a.root.position.x - px, a.root.position.z - pz);
    if (d < bestD) { bestD = d; best = a; }
  }
  promptTarget = best;
  if (best) {
    $('prompt-text').textContent = `Harvest ${best.trophy ? 'Trophy ' : ''}${best.sexName} ${best.def.name}`;
    pe.classList.remove('hidden');
  } else pe.classList.add('hidden');
}

function updateHUD() {
  if (!env || !$('hud-clock')) return;
  const night = env.state.night;
  $('hud-clock').textContent = formatTime(hour);
  $('hud-period').textContent = periodName(hour, night);
  tempC = Math.max(-8, 12 - night * 6.5 - weather.rain * 2.5);
  $('hud-temp').textContent = `${Math.round(tempC)}°C`;

  // wind ribbon & scent warning
  const wdir = env.wind.dir, wspeed = env.wind.speed;
  const toDeg = Math.atan2(wdir.x, -wdir.y) * 180 / Math.PI;
  const fromDeg = ((toDeg + 180) % 360 + 360) % 360;
  const label = COMPASS8[Math.round(fromDeg / 45) % 8];
  $('wind-speed').textContent = wspeed.toFixed(1);
  $('hud-wind-text').textContent = `WIND ${label} ${wspeed.toFixed(1)} m/s`;
  $('wind-arrow').textContent = label;
  const heading = ((-yaw * 180 / Math.PI) % 360 + 360) % 360;
  let rel = toDeg - heading; rel = ((rel + 540) % 360) - 180;
  const icon = $('wind-chip').querySelector('svg');
  if (icon) icon.style.transform = `rotate(${rel.toFixed(0)}deg)`;
  let risk = false;
  if (mode === 'playing') {
    for (const a of animals) {
      if (a.dead || a.gone) continue;
      const dx = a.root.position.x - px, dz = a.root.position.z - pz;
      const d = Math.hypot(dx, dz);
      if (d > 75 || d < 1) continue;
      if ((dx * wdir.x + dz * wdir.y) / d > 0.32) { risk = true; break; }
    }
  }
  $('wind-chip').classList.toggle('scent-warn', risk);

  // vitals
  $('health-num').textContent = String(Math.ceil(health));
  $('health-bar').style.width = `${clamp(health, 0, 100)}%`;
  $('health-bar').classList.toggle('low', health < 30);
  $('stamina-num').textContent = String(Math.round(stamina));
  $('stamina-bar').style.width = `${clamp(stamina, 0, 100)}%`;
  $('stamina-bar').classList.toggle('spent', stamina < 18);
  $('stance-text').textContent = STANCE[stance].label;

  const nr = noiseRadiusNow();
  let lvl = 0, nlabel = 'QUIET';
  if (nr >= 22) { lvl = 3; nlabel = 'LOUD'; } else if (nr >= 9) { lvl = 2; nlabel = 'MODERATE'; } else if (nr >= 2) { lvl = 1; nlabel = 'LOW'; }
  $('noise-text').textContent = nlabel;
  $('noise-chip').dataset.level = String(lvl);

  updateWeaponUI();
  drawCompass();
  drawMinimap();
  updateAimInfo();
  updateSenseMarkers();
}

// ------------------------------------------------------------------ main loop
let lastTime = 0, fpsEstimate = 60, hudAcc = 0, frameCount = 0;
const _focus = { x: 0, z: 0 };

function simulate(dt) {
  if (mode !== 'playing' && mode !== 'menu') return;
  elapsed += dt;

  if (mode === 'playing') {
    // time of day & weather
    hour = (hour + dt * HOUR_RATE) % 24;
    weather.timer -= dt;
    if (weather.timer <= 0) {
      const next = weather.roll();
      const prev = weather.mode;
      if (next !== prev) {
        weather.setMode(next, true);
        toast(WEATHER_NAMES[next], next === 'storm' ? 'warn' : '', 3200);
      } else weather.timer = 130;
    }
    updatePlayer(dt);
    updateWeapons(dt);
    updateCamera(dt);
    updateWeaponView(dt);
    updateAnimals(dt);
    projectiles.update(dt, { environment: env, animals });
    tutorialTimer += dt;
    if (!tutorialDismissed && tutorialTimer > 34) dismissTutorial();
  } else {
    // menu backdrop: living, breathing wilderness at golden hour
    eyeH = STANCE.stand.eye;
    updateCamera(dt);
    updateAnimals(dt);
  }

  const wx = weather.update(dt, camera, elapsed, env.wind);
  env.state.cloud = wx.cloud;
  _focus.x = px; _focus.z = pz;
  env.update(hour, dt, _focus, elapsed);
  world.update(dt, elapsed, camera, env.state.night);
  sound.update(dt, { night: env.state.night, windSpeed: env.wind.speed, active: mode === 'playing' });

  if (mode === 'playing') {
    hudAcc += dt;
    if (hudAcc >= 0.08) { hudAcc = 0; updateHUD(); }
  }
}

function loop(now) {
  requestAnimationFrame(loop);
  const rawDt = clamp(((now - lastTime) / 1000) || 0, 0, 0.1);
  lastTime = now;
  const dt = Math.min(rawDt, 0.05);
  frameCount++;
  if (rawDt > 0.0005) fpsEstimate = lerp(fpsEstimate, 1 / Math.max(rawDt, 0.001), 0.06);
  simulate(dt);
  if (renderer && scene && camera) renderer.render(scene, camera);
}

// ------------------------------------------------------------------ debug / QA handle
window.__timberline = {
  get state() {
    return {
      mode, locked, isTouch, px, pz, py, yaw, pitch, stance, health, stamina, speed, hour,
      weapon: currentWeapon, ammo: JSON.parse(JSON.stringify(ammo)), reloading, charge: drawCharge,
      animals: animals.length, aliveAnimals: animals.filter(a => !a.dead && !a.gone).length,
      deadAnimals: animals.filter(a => a.dead && !a.gone).length,
      stats: { ...stats, hitShots: hitShots.size }, quota: quota.map(q => ({ id: q.id, done: q.done })),
      records: Object.keys(records), weather: weather?.mode, night: env?.state?.night, scentRisk: $('wind-chip')?.classList.contains('scent-warn'),
      fps: Math.round(fpsEstimate), drawCalls: renderer?.info.render.calls, triangles: renderer?.info.render.triangles,
      senseOn, tutorialDismissed, colliders: colliders.length, frames: frameCount, elapsed, quality: qualityName,
      input: { ...input },
    };
  },
  get animals() { return animals; },
  start: startPlaying,
  teleport(x, z, y) { px = x; pz = z; py = terrainHeight(x, z); if (y !== undefined) yaw = y; updateCamera(0.001); updateHUD(); },
  look(y, p) { if (y !== undefined) yaw = y; if (p !== undefined) pitch = p; updateCamera(0.001); },
  setHour(h) { hour = h; },
  setWeather(m) { weather.setMode(m, false); },
  fire: onPrimaryDown,
  reload: startReload,
  call: gameCall,
  toggleSense,
  harvest: harvestAnimal,
  harvestNearest() {
    let best = null, bd = 1e9;
    for (const a of animals) {
      if (!a.dead || a.harvested || a.gone || a.state === 'falling') continue;
      const d = Math.hypot(a.root.position.x - px, a.root.position.z - pz);
      if (d < bd) { bd = d; best = a; }
    }
    if (best) { px = best.root.position.x + 1.2; pz = best.root.position.z + 1.2; py = terrainHeight(px, pz); harvestAnimal(best); }
    return best ? best.species : null;
  },
  killNearest(part = 'vital') {
    let best = null, bd = 1e9;
    for (const a of animals) {
      if (a.dead || a.gone || a.harvested) continue;
      const d = Math.hypot(a.root.position.x - px, a.root.position.z - pz);
      if (d < bd) { bd = d; best = a; }
    }
    if (!best) return null;
    best.hitCount = (best.hitCount || 0) + 1;
    best.takeHit(part, 99999, { weaponName: WEAPONS[currentWeapon].name, weaponId: currentWeapon, distance: Math.max(20, Math.round(bd)), shotId: ++shotSeq }, animalCtx);
    return best.species;
  },
  spawn(species, x, z, opts = {}) {
    const def = SPECIES[species]; if (!def) return null;
    const a = new Animal(def, { x, z, ...opts, seed: opts.seed ?? ((Math.random() * 1e9) | 0) });
    a.homeSite = 0; a.siteId = species; a.hitCount = 0; scene.add(a.root); animals.push(a);
    return a;
  },
  setInput(obj) { Object.assign(input, obj); },
  setQuality: applyQuality,
  advance(seconds = 1, step = 1 / 60) {
    let left = Math.min(Math.max(0, seconds), 600), n = 0;
    while (left > 1e-6 && n < 40000) { const d = Math.min(step, left); simulate(d); left -= d; n++; }
    if (mode === 'playing') updateHUD();
    return { elapsed, steps: n };
  },
  renderNow() { if (renderer && scene && camera) { updateCamera(0.0001); renderer.render(scene, camera); } },
  setKeys(arr) { keys.clear(); for (const k of arr) keys.add(k); },
  press(code) { keys.add(code); },
  release(code) { keys.delete(code); },
  dismissTutorial,
  openGuide, closeGuide, openPause, closePause, closeHarvest, closeComplete,
  action(name) {
    if (name === 'switch1') switchWeapon(WEAPON_ORDER[0]);
    else if (name === 'switch2') switchWeapon(WEAPON_ORDER[1]);
    else if (name === 'switch3') switchWeapon(WEAPON_ORDER[2]);
    else if (name === 'switch4') switchWeapon(WEAPON_ORDER[3]);
    else if (name === 'reload') startReload();
    else if (name === 'call') gameCall();
    else if (name === 'sense') toggleSense();
    else if (name === 'crouch') toggleStance('crouch');
    else if (name === 'prone') toggleStance('prone');
  },
  get renderer() { return renderer; },
  get scene() { return scene; },
  get camera() { return camera; },
  get env() { return env; },
  get world() { return world; },
  get weather() { return weather; },
  get clues() { return clues; },
  get projectiles() { return projectiles; },
  get weaponView() { return weaponView; },
  get terrain() { return terrain; },
  THREE,
  get mapCanvas() { return mapCanvas; },
  get quotaDefs() { return QUOTA; },
  get keysDown() { return [...keys]; },
  get inputState() { return { ...input }; },
  terrainHeight, terrainSlope, blockedAt, collisionCount: () => colliders.length,
  SPECIES, WEAPONS, SITES,
};

boot().catch(bootError);
