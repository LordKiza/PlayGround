import * as THREE from 'three';
import { woodTexture, clamp, lerp, damp, TAU } from './utils.js';

export const WEAPONS = {
  ridgeline: {
    id: 'ridgeline', slot: 1, name: 'Ridgeline .308', short: 'RIDGELINE .308', type: 'Bolt-Action Rifle',
    ammoName: '.308 Win · 150 gr AccuBond', magSize: 5, reserveMax: 25, zero: 100,
    muzzleVelocity: 810, damage: 88, pellets: 1, spreadHip: 1.35, spreadAim: 0.045, zoomFov: 15, scoped: true,
    reloadTime: 2.2, cycleTime: 0.82, noise: 160, gravityScale: 1.0, drag: 0.04, windFactor: 1.0, maxRange: 480,
    desc: 'A crisp-shooting mountain rifle with a 3–9× optic. Zeroed at 100 m; use the lower hash marks for longer shots.',
    stats: { Power: 68, Range: 88, Stealth: 34, Speed: 42 }, hip: [0.235, -0.225, -0.46], ads: [0.0, -0.13, -0.33],
  },
  bruin: {
    id: 'bruin', slot: 2, name: 'Bruin .375', short: 'BRUIN .375', type: 'Magnum Bolt-Action',
    ammoName: '.375 H&H · 300 gr Solid', magSize: 3, reserveMax: 15, zero: 100,
    muzzleVelocity: 750, damage: 174, pellets: 1, spreadHip: 1.8, spreadAim: 0.06, zoomFov: 17, scoped: true,
    reloadTime: 2.8, cycleTime: 1.08, noise: 215, gravityScale: 1.0, drag: 0.045, windFactor: 1.05, maxRange: 460,
    desc: 'Heavy artillery for heavy game. Enough energy to anchor a grizzly or bison — if you can bear the recoil.',
    stats: { Power: 96, Range: 80, Stealth: 24, Speed: 28 }, hip: [0.24, -0.23, -0.45], ads: [0.0, -0.13, -0.33],
  },
  whisper: {
    id: 'whisper', slot: 3, name: 'Whisper Recurve', short: 'WHISPER BOW', type: 'Traditional Recurve Bow',
    ammoName: 'Carbon Hunter · 125 gr Broadhead', magSize: 1, reserveMax: 20, zero: 40,
    muzzleVelocity: 64, damage: 74, pellets: 1, spreadHip: 1.9, spreadAim: 0.1, zoomFov: 44, scoped: false,
    reloadTime: 0.55, cycleTime: 0, noise: 8, gravityScale: 0.82, drag: 0.02, windFactor: 1.25, maxRange: 140, arrow: true,
    desc: 'Silent, deadly inside 35 metres and a joy to draw. Hold aim to reach full draw; arrows arc sharply with distance.',
    stats: { Power: 58, Range: 42, Stealth: 96, Speed: 55 }, hip: [0.21, -0.25, -0.36], ads: [0.0, -0.115, -0.34],
  },
  marshland: {
    id: 'marshland', slot: 4, name: 'Marshland 12g', short: 'MARSHLAND 12G', type: 'Pump-Action Shotgun',
    ammoName: '12 ga · 3" No. 4 Wing Load', magSize: 4, reserveMax: 28, zero: 25,
    muzzleVelocity: 410, damage: 15, pellets: 9, spreadHip: 3.4, spreadAim: 1.75, zoomFov: 52, scoped: false,
    reloadTime: 0.52, cycleTime: 0.58, noise: 150, gravityScale: 0.75, drag: 0.11, windFactor: 1.1, maxRange: 85,
    desc: 'A fast-handling pump gun for birds and brush. Nine pellets fill the sky; effective inside 35 metres. Reloads shell by shell.',
    stats: { Power: 55, Range: 32, Stealth: 30, Speed: 78 }, hip: [0.235, -0.235, -0.45], ads: [0.0, -0.135, -0.34],
  }
};
export const WEAPON_ORDER = ['ridgeline', 'bruin', 'whisper', 'marshland'];

const mat = {
  metal: new THREE.MeshStandardMaterial({ color: 0x24272b, metalness: 0.85, roughness: 0.32 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x4a4d52, metalness: 0.9, roughness: 0.28 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x141517, metalness: 0.55, roughness: 0.45 }),
  wood: new THREE.MeshStandardMaterial({ map: woodTexture(), color: 0xc79a6a, roughness: 0.62, metalness: 0.0 }),
  walnut: new THREE.MeshStandardMaterial({ map: woodTexture(), color: 0x8c5c3c, roughness: 0.55, metalness: 0.0 }),
  leather: new THREE.MeshStandardMaterial({ color: 0x4b3424, roughness: 0.82 }),
  glove: new THREE.MeshStandardMaterial({ color: 0x3b2f25, roughness: 0.92 }),
  sleeve: new THREE.MeshStandardMaterial({ color: 0x4c5439, roughness: 0.96 }),
  sleeveCamo: new THREE.MeshStandardMaterial({ color: 0x5d5b43, roughness: 0.96 }),
  lens: new THREE.MeshStandardMaterial({ color: 0x234d63, metalness: 0.7, roughness: 0.08, emissive: 0x0a2230, emissiveIntensity: 0.6 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xc89a45, metalness: 0.9, roughness: 0.3 }),
  string: new THREE.MeshBasicMaterial({ color: 0xd9d2bf }),
  feather: new THREE.MeshStandardMaterial({ color: 0xe7e0cf, roughness: 0.8, side: THREE.DoubleSide }),
  featherRed: new THREE.MeshStandardMaterial({ color: 0xb7482f, roughness: 0.8, side: THREE.DoubleSide }),
};
const woodMap = () => { const t = woodTexture().clone(); t.needsUpdate = true; t.repeat.set(1.2, 2.4); return t; };
mat.wood.map = woodMap(); mat.walnut.map = woodMap();

function cylZ(rBack, rFront, len, material, seg = 14) {
  const g = new THREE.CylinderGeometry(rBack, rFront, len, seg);
  g.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(g, material); return m;
}
function box(w, h, d, material, pos, rot) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  if (pos) m.position.set(...pos); if (rot) m.rotation.set(...rot);
  return m;
}
function ell(rx, ry, rz, material, pos, rot) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), material);
  m.scale.set(rx, ry, rz); if (pos) m.position.set(...pos); if (rot) m.rotation.set(...rot);
  return m;
}
function capsuleZ(radius, length, material, pos, squashY = 1) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 6, 12), material);
  m.rotation.x = Math.PI / 2; m.scale.y = squashY; if (pos) m.position.set(...pos); return m;
}

function buildArm(side, parent, sleeveMat = mat.sleeve) {
  // side: +1 right hand, -1 left hand. Returns hand group: position it at the grip point.
  const g = new THREE.Group();
  const hand = ell(0.046, 0.058, 0.07, mat.glove, [0, 0, 0]); g.add(hand);
  const thumb = ell(0.022, 0.03, 0.036, mat.glove, [-side * 0.036, 0.034, 0.018], [0, 0, side * 0.5]); g.add(thumb);
  // fingers wrap
  for (let i = 0; i < 3; i++) g.add(ell(0.046, 0.017, 0.022, mat.glove, [0, 0.012 - i * 0.02, -0.045 - i * 0.004]));
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.13, 10), sleeveMat);
  cuff.position.set(side * 0.04, -0.075, 0.13); cuff.rotation.x = 1.05; cuff.rotation.z = -side * 0.38; g.add(cuff);
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.42, 10), sleeveMat);
  sleeve.position.set(side * 0.14, -0.21, 0.36); sleeve.rotation.x = 0.95; sleeve.rotation.z = -side * 0.5; g.add(sleeve);
  parent.add(g);
  return g;
}

function buildRifle(opts = {}) {
  const g = new THREE.Group();
  const heavy = !!opts.heavy;
  const wood = heavy ? mat.walnut : mat.wood;
  const barrelZ = heavy ? -0.82 : -0.80;
  // stock
  g.add(ell(0.058, 0.082, 0.2, wood, [0, -0.058, 0.2], [0.1, 0, 0]));
  g.add(box(0.064, 0.105, 0.1, mat.leather, [0, -0.072, 0.345], [0.1, 0, 0])); // recoil pad
  g.add(ell(0.046, 0.062, 0.12, wood, [0, -0.015, 0.07], [-0.28, 0, 0]));
  g.add(box(0.058, 0.062, 0.32, wood, [0, -0.008, -0.2], [0.04, 0, 0]));
  g.add(box(0.062, 0.035, 0.15, wood, [0, -0.04, -0.12], [-0.08, 0, 0])); // cheek rest
  // grip checkering wrap
  g.add(ell(0.05, 0.056, 0.06, mat.leather, [0, -0.02, 0.075], [-0.3, 0, 0]));
  // receiver
  g.add(box(0.066, 0.082, 0.24, mat.metal, [0, 0.03, -0.06]));
  g.add(cylZ(0.036, 0.034, 0.07, mat.metal, 12).translateY(0.032).translateZ(0.055));
  // bolt
  const bolt = new THREE.Group();
  const boltBody = cylZ(0.014, 0.014, 0.085, mat.steel, 8); boltBody.rotation.z = 0.0;
  boltBody.position.set(0.055, 0.036, -0.035); boltBody.rotation.y = 0.0;
  const boltArm = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.075, 7), mat.steel);
  boltArm.rotation.z = -1.05; boltArm.position.set(0.075, 0.008, -0.035);
  const boltKnob = ell(0.022, 0.022, 0.022, mat.metal, [0.108, -0.018, -0.035]);
  bolt.add(boltBody, boltArm, boltKnob); g.add(bolt);
  // barrel & muzzle
  const br = heavy ? 0.021 : 0.016;
  g.add(cylZ(br, br * 0.82, 0.62, mat.metal, 14).translateY(0.042).translateZ(-0.47));
  g.add(cylZ(br * 1.35, br * 1.25, 0.085, mat.steel, 12).translateY(0.042).translateZ(-0.78));
  g.add(cylZ(br * 0.95, br * 0.95, 0.015, mat.dark, 10).translateY(0.042).translateZ(-0.825));
  // fore-end tip & sling swivel
  g.add(box(0.064, 0.07, 0.035, mat.metal, [0, 0.002, -0.37]));
  g.add(box(0.05, 0.02, 0.05, mat.metal, [0, -0.06, -0.29]));
  // scope
  const scopeY = 0.118, scopeZ = -0.11;
  const scope = new THREE.Group();
  scope.add(cylZ(0.035, 0.035, 0.3, mat.dark, 16).translateY(scopeY).translateZ(scopeZ));
  scope.add(cylZ(0.049, 0.04, 0.085, mat.dark, 16).translateY(scopeY).translateZ(scopeZ - 0.185));
  scope.add(cylZ(0.044, 0.04, 0.07, mat.dark, 16).translateY(scopeY).translateZ(scopeZ + 0.18));
  const lensF = cylZ(0.046, 0.046, 0.008, mat.lens, 18); lensF.position.set(0, scopeY, scopeZ - 0.23); scope.add(lensF);
  const lensB = cylZ(0.04, 0.04, 0.008, mat.lens, 18); lensB.position.set(0, scopeY, scopeZ + 0.218); scope.add(lensB);
  // turrets
  const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.028, 10), mat.steel); turret.position.set(0, scopeY + 0.046, scopeZ); scope.add(turret);
  const turret2 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.026, 10), mat.steel); turret2.rotation.z = Math.PI / 2; turret2.position.set(0.045, scopeY, scopeZ); scope.add(turret2);
  // rings
  for (const rz of [scopeZ - 0.11, scopeZ + 0.1]) {
    scope.add(box(0.072, 0.03, 0.028, mat.metal, [0, scopeY - 0.038, rz]));
    scope.add(box(0.05, 0.055, 0.028, mat.steel, [0, scopeY - 0.008, rz]));
  }
  scope.add(box(0.07, 0.02, 0.34, mat.metal, [0, scopeY - 0.052, scopeZ]));
  g.add(scope);
  // leather sling loop
  g.add(ell(0.067, 0.02, 0.07, mat.leather, [0, 0.016, -0.24]));
  // hands
  const rightHand = buildArm(1, g, mat.sleeve); rightHand.position.set(0.012, -0.07, 0.095); rightHand.rotation.set(0.15, -0.15, 0.08);
  const leftHand = buildArm(-1, g, mat.sleeve); leftHand.position.set(-0.005, -0.05, -0.25); leftHand.rotation.set(0.1, 0.2, -0.3);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.042, -0.84); g.add(muzzle);
  return { group: g, bolt, pump: null, muzzle, rightHand, leftHand, scope };
}

function buildShotgun() {
  const g = new THREE.Group();
  g.add(ell(0.058, 0.084, 0.21, mat.walnut, [0, -0.06, 0.2], [0.1, 0, 0]));
  g.add(box(0.066, 0.1, 0.055, mat.dark, [0, -0.074, 0.34], [0.1, 0, 0]));
  g.add(ell(0.047, 0.062, 0.12, mat.walnut, [0, -0.02, 0.07], [-0.3, 0, 0]));
  g.add(box(0.064, 0.085, 0.22, mat.metal, [0, 0.03, -0.06]));
  g.add(cylZ(0.027, 0.022, 0.68, mat.metal, 14).translateY(0.05).translateZ(-0.5));
  g.add(cylZ(0.021, 0.021, 0.54, mat.steel, 12).translateY(0.012).translateZ(-0.43));
  g.add(cylZ(0.026, 0.026, 0.075, mat.dark, 12).translateY(0.012).translateZ(-0.69));
  g.add(cylZ(0.012, 0.009, 0.025, mat.brass, 8).translateY(0.076).translateZ(-0.835));
  g.add(box(0.05, 0.018, 0.09, mat.dark, [0, 0.038, 0.035])); // top safety
  // pump fore-end
  const pump = new THREE.Group();
  pump.add(box(0.068, 0.064, 0.22, mat.walnut, [0, 0.005, -0.31]));
  for (let i = 0; i < 6; i++) pump.add(box(0.073, 0.012, 0.018, mat.leather, [0, -0.022, -0.39 + i * 0.032]));
  g.add(pump);
  // hands
  const leftHand = buildArm(-1, g, mat.sleeveCamo); leftHand.position.set(0.0, -0.052, -0.3); leftHand.rotation.set(0.1, 0.2, -0.3);
  pump.attach(leftHand); // hand follows pump
  const rightHand = buildArm(1, g, mat.sleeveCamo); rightHand.position.set(0.012, -0.075, 0.095); rightHand.rotation.set(0.15, -0.15, 0.08);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.05, -0.86); g.add(muzzle);
  return { group: g, bolt: null, pump, muzzle, rightHand, leftHand, scope: null };
}

function buildBow() {
  const g = new THREE.Group();
  const wood = mat.wood;
  // riser
  const riser = new THREE.Group(); g.add(riser);
  riser.add(box(0.04, 0.22, 0.05, wood, [0, -0.02, 0]));
  riser.add(box(0.033, 0.12, 0.038, mat.leather, [0, -0.045, 0.006]));
  riser.add(box(0.048, 0.035, 0.065, mat.metal, [0, 0.085, -0.004]));
  // arrow shelf
  riser.add(box(0.07, 0.012, 0.045, mat.leather, [-0.032, 0.07, -0.012]));
  // limbs (curved tubes)
  function limb(sign) {
    const pts = sign > 0
      ? [[0.0, 0.1, 0.0], [0.0, 0.16, -0.035], [0.0, 0.26, -0.06], [0.0, 0.37, -0.045], [0.0, 0.43, 0.015]]
      : [[0.0, -0.12, 0.0], [0.0, -0.19, -0.035], [0.0, -0.29, -0.06], [0.0, -0.39, -0.045], [0.0, -0.45, 0.015]];
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
    const geo = new THREE.TubeGeometry(curve, 12, 0.015, 6, false);
    const m = new THREE.Mesh(geo, sign > 0 ? mat.dark : mat.dark); riser.add(m);
    // wood veneer overlay strip
    const vgeo = new THREE.TubeGeometry(curve, 10, 0.018, 6, false, 0);
    return { curve, tip: pts[pts.length - 1] };
  }
  const up = limb(1), down = limb(-1);
  // string & arrow
  const stringGeo = new THREE.BufferGeometry();
  stringGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  const stringLine = new THREE.Line(stringGeo, new THREE.LineBasicMaterial({ color: 0xe6dfce }));
  g.add(stringLine);
  const arrow = new THREE.Group();
  const shaft = cylZ(0.006, 0.006, 0.84, mat.dark, 6); shaft.position.z = -0.22; arrow.add(shaft);
  const broad = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.085, 3), mat.steel); broad.rotation.x = -Math.PI / 2; broad.rotation.z = Math.PI / 6; broad.scale.z = 0.35; broad.position.z = -0.68; arrow.add(broad);
  const nock = cylZ(0.009, 0.009, 0.028, mat.brass, 6); nock.position.z = 0.215; arrow.add(nock);
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.042, 0.11), i === 0 ? mat.featherRed : mat.feather);
    f.position.set(Math.cos(i * 2.094) * 0.018, Math.sin(i * 2.094) * 0.018, 0.13);
    f.rotation.z = i * 2.094; f.rotation.y = Math.PI / 2; arrow.add(f);
  }
  g.add(arrow);
  // hands
  const leftHand = buildArm(-1, g, mat.sleeveCamo); leftHand.position.set(-0.012, -0.07, 0.02); leftHand.rotation.set(0.2, 0.5, -0.55);
  const rightHand = buildArm(1, g, mat.sleeveCamo); rightHand.position.set(0.0, 0.02, 0.2); rightHand.rotation.set(-0.2, -0.2, 0.25);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.04, -0.62); g.add(muzzle);
  return { group: g, bolt: null, pump: null, muzzle, rightHand, leftHand, bow: { up, down, stringLine, arrow, nock: null } };
}

function buildMuzzleFlash() {
  const g = new THREE.Group();
  const m1 = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const m2 = new THREE.MeshBasicMaterial({ color: 0xff8a2e, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (let i = 0; i < 5; i++) {
    const petal = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.24 + (i % 2) * 0.1, 4, 1, true), i % 2 ? m2 : m1);
    petal.rotation.x = Math.PI / 2; petal.rotation.z = i * 1.2566; petal.position.z = -0.12;
    const pivot = new THREE.Group(); pivot.rotation.z = i * 1.2566; pivot.add(petal); g.add(pivot);
  }
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), m1); g.add(core);
  g.visible = false;
  return g;
}

export class WeaponView {
  constructor(camera) {
    this.camera = camera;
    this.root = new THREE.Group();
    camera.add(this.root);
    this.rigs = {
      ridgeline: buildRifle({ heavy: false }), bruin: buildRifle({ heavy: true }),
      marshland: buildShotgun(), whisper: buildBow(),
    };
    for (const id of WEAPON_ORDER) {
      const r = this.rigs[id];
      r.group.visible = false;
      r.group.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
      this.root.add(r.group);
    }
    this.flash = buildMuzzleFlash();
    this.camera.add(this.flash);
    this.flashLight = new THREE.PointLight(0xffb45e, 0, 8, 2);
    camera.add(this.flashLight);
    // gentle fill light so the viewmodel reads at dusk
    this.fillLight = new THREE.PointLight(0xffe0bd, 0.7, 2.2, 2);
    this.fillLight.position.set(0.3, 0.1, 0.1);
    camera.add(this.fillLight);

    this.current = 'ridgeline';
    this.rig = this.rigs[this.current];
    this.rig.group.visible = true;
    this.kick = 0; this.kickRot = 0; this.flashTimer = 0; this.cycleT = 0; this.cycleDur = 0.8; this.boltBack = 0;
    this.pumpBack = 0; this.drawAnim = 0; this.nockT = 1; this.aimBlend = 0; this.bobPhase = 0;
    this.baseFov = 68;
    this.sway = { x: 0, y: 0 };
    this.muzzleWorld = new THREE.Vector3();
    this.charge = 0;
  }

  setWeapon(id) {
    if (!this.rigs[id]) return;
    this.rigs[this.current].group.visible = false;
    this.current = id; this.rig = this.rigs[id]; this.rig.group.visible = true;
    this.kick = 0; this.cycleT = 0; this.boltBack = 0; this.nockT = 1; this.aimBlend = 0;
    for (const w of this.rigs[id].group.children) w.visible = true;
    this.rig.group.scale.setScalar(1);
    this.rig.group.rotation.set(0, 0, 0);
    this.rig.group.position.set(0, 0, 0);
  }

  fire(isBow) {
    this.kick = isBow ? 0.35 : 1.0;
    this.kickRot = isBow ? 0.25 : 1.0;
    if (!isBow) {
      this.flashTimer = 0.055;
      this.flash.visible = true;
      this.flash.rotation.z = Math.random() * TAU;
      this.flash.scale.setScalar(0.75 + Math.random() * 0.55);
      const w = WEAPONS[this.current];
      this.flashLight.position.copy(this.rig.muzzle.position);
      this.flashLight.intensity = 9;
      this.cycleDur = w.cycleTime || 0.8; this.cycleT = this.cycleDur;
    } else {
      this.nockT = 0;
    }
  }

  releaseArrow() { this.nockT = 0; this.drawAnim = 1; }

  update(dt, s) {
    // s: { aimBlend, scopedHidden, speed, sprinting, charging, charge, reload, time, lookDX, lookDY, steady, moving, arrowReady }
    const w = WEAPONS[this.current], rig = this.rig, g = rig.group;
    this.aimBlend = s.aimBlend;
    this.rigs[this.current].group.visible = !s.scopedHidden;
    this.kick = damp(this.kick, 0, 13, dt);
    this.kickRot = damp(this.kickRot, 0, 11, dt);
    if (this.flashTimer > 0) {
      this.flashTimer -= dt; this.flashLight.intensity = Math.max(0, this.flashTimer / 0.055 * 9);
      if (this.flashTimer <= 0) { this.flash.visible = false; this.flashLight.intensity = 0; }
    }
    const hip = w.hip, ads = w.ads, a = this.aimBlend;
    const isBow = !!w.arrow;
    const targetX = lerp(hip[0], ads[0], a), targetY = lerp(hip[1], ads[1], a), targetZ = lerp(hip[2], ads[2], a);
    // walk bob
    const moving = clamp(s.speed / 4, 0, 1.4);
    this.bobPhase += dt * (s.speed * (s.sprinting ? 2.4 : 2.0) + 0.4);
    const bobScale = moving * lerp(1, 0.18, a * (isBow ? 0.6 : 1));
    const bobX = Math.sin(this.bobPhase) * 0.012 * bobScale;
    const bobY = Math.abs(Math.cos(this.bobPhase)) * 0.012 * bobScale - 0.004 * bobScale;
    // mouse sway
    this.sway.x = damp(this.sway.x, clamp(s.lookDX || 0, -0.06, 0.06), 9, dt);
    this.sway.y = damp(this.sway.y, clamp(s.lookDY || 0, -0.06, 0.06), 9, dt);
    const swayScale = lerp(1.0, 0.35, a) * (1 + (1 - (s.steady ?? 1)) * 1.6);
    const breathX = Math.sin(s.time * 1.15) * 0.006 * swayScale + Math.sin(s.time * 2.7) * 0.0025 * swayScale;
    const breathY = Math.cos(s.time * 1.45) * 0.005 * swayScale + Math.sin(s.time * 2.2) * 0.002 * swayScale;
    let px = targetX + bobX - this.sway.x * swayScale + breathX;
    let py = targetY + bobY - this.sway.y * swayScale + breathY;
    let pz = targetZ - this.kick * (isBow ? 0.02 : 0.055);
    let rx = -this.kickRot * (isBow ? 0.04 : 0.055) - (this.sway.y * 0.4) * swayScale, ry = this.sway.x * 0.7 + 0.015 * Math.sin(s.time * 0.7), rz = 0;

    // reload dip
    if (s.reload > 0) {
      const r = Math.sin(Math.min(1, s.reload) * Math.PI);
      py -= r * 0.24; rx -= r * 0.55; rz += r * 0.38; px += r * 0.05;
    }
    // bolt/pump cycle
    this.boltBack = 0; this.pumpBack = 0;
    if (this.cycleT > 0) {
      this.cycleT = Math.max(0, this.cycleT - dt);
      const t = 1 - this.cycleT / this.cycleDur;
      const env = Math.sin(Math.PI * clamp(t, 0, 1));
      if (this.current === 'marshland') {
        this.pumpBack = env;
        pz += env * 0.055; rz += env * 0.34; py -= env * 0.035; rx += env * 0.1;
      } else {
        this.boltBack = env;
        rz += env * 0.26; py -= env * 0.03; rx += env * 0.16; pz += env * 0.02;
      }
    }
    // bow draw
    let stringNockZ = 0.035;
    if (isBow) {
      this.nockT = damp(this.nockT, s.arrowReady ? 1 : 0, 10, dt);
      this.charge = damp(this.charge, s.charging ? s.charge : 0, s.charging ? 12 : 22, dt);
      const dr = this.charge;
      pz -= dr * 0.035; px += dr * 0.015; rx += dr * 0.02;
      stringNockZ = 0.035 + dr * 0.21 * 0.82;
      const bow = rig.bow;
      const pos = bow.stringLine.geometry.attributes.position;
      const upTip = bow.up.tip, loTip = bow.down.tip;
      pos.setXYZ(0, upTip[0], upTip[1], upTip[2]);
      pos.setXYZ(1, 0, 0.085, stringNockZ);
      pos.setXYZ(2, loTip[0], loTip[1], loTip[2]);
      pos.needsUpdate = true;
      bow.arrow.position.set(0, 0.086, stringNockZ + 0.01);
      bow.arrow.visible = this.nockT > 0.15;
      rig.rightHand.position.set(0.0 + dr * 0.015, 0.02, 0.2 + dr * 0.17);
      rig.rightHand.rotation.x = -0.2 + dr * 0.25;
    }
    if (this.current === 'marshland' && rig.pump) rig.pump.position.z = this.pumpBack * 0.085;
    if ((this.current === 'ridgeline' || this.current === 'bruin') && rig.bolt) {
      rig.bolt.position.z = this.boltBack * 0.075;
      rig.bolt.rotation.x = -this.boltBack * 0.9;
    }
    // sprint lower
    const sprintLower = s.sprinting ? 0.055 : 0;
    py -= sprintLower * (1 - a);
    rz += (s.sprinting ? -0.2 : 0) * (1 - a);
    // apply smoothing to avoid jitter (except immediate targets)
    g.position.set(px, py, pz);
    g.rotation.set(rx, ry, rz);
    // muzzle world
    rig.muzzle.getWorldPosition(this.muzzleWorld);
    // flash follow muzzle
    if (this.flashTimer > 0) {
      this.flash.position.copy(this.muzzleWorld); this.flash.quaternion.copy(this.camera.getWorldQuaternion(new THREE.Quaternion())).invert().multiply(new THREE.Quaternion());
      // flash object is child of camera, so use local coordinates relative to camera
      const local = this.camera.worldToLocal(this.muzzleWorld.clone());
      this.flash.position.copy(local);
      this.flash.rotation.set(0, 0, this.flashTimer * 50);
      this.flashLight.position.copy(local);
    }
  }
}
