import * as THREE from 'three';
import { furTexture, clamp, TAU } from './utils.js';

const GEO = {
  sphere: new THREE.SphereGeometry(1, 16, 12),
  sphereLo: new THREE.SphereGeometry(1, 10, 8),
  eye: new THREE.SphereGeometry(1, 8, 6),
  cone: new THREE.ConeGeometry(1, 1, 8),
  hoof: new THREE.CylinderGeometry(0.82, 1.05, 1, 8),
};
let _fur = null;
function fur() { return _fur || (_fur = furTexture()); }

export function solidMat(hex, roughness = 0.82, extra = {}) {
  return new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness, metalness: 0, ...extra });
}
export function animalFurMat(hex, roughness = 0.9, map = true) {
  return new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness, metalness: 0, map: map ? fur() : null });
}

export function addBone(parent, a, b, rA, rB, material, seg = 7) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const dir = new THREE.Vector3().subVectors(end, start);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(rB, rA, len, seg);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(start).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function addEllipsoid(parent, material, pos, scale, geo = GEO.sphere) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(...pos); m.scale.set(...scale);
  m.castShadow = true; m.receiveShadow = false;
  parent.add(m);
  return m;
}

function marker(parent, pos, r, part, list) {
  const o = new THREE.Object3D();
  o.position.set(...pos);
  parent.add(o);
  list.push({ obj: o, r, part });
  return o;
}

function addTube(parent, points, radius, material, tubular = 14, radial = 6) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const geo = new THREE.TubeGeometry(curve, tubular, radius, radial, false);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

// ---------- Antlers & horns ----------
function addBranchingAntlers(head, hd, s, mat, kind) {
  const hw = hd.w, hh = hd.h, hl = hd.l;
  const A = kind === 'elk' ? 1.35 : 1.0;
  for (const side of [-1, 1]) {
    const p0 = [side * hw * 0.3, hh * 0.34, hl * 0.0];
    const p1 = [side * hw * 0.42, hh * 0.34 + 0.22 * s * A, -hl * 0.1];
    const p2 = [side * hw * 0.72, hh * 0.34 + 0.46 * s * A, -hl * 0.24];
    const p3 = [side * hw * 0.92, hh * 0.34 + 0.72 * s * A, -hl * 0.1];
    const p4 = [side * hw * 0.86, hh * 0.34 + 0.95 * s * A, hl * 0.12];
    const r = 0.034 * Math.sqrt(s) * (kind === 'elk' ? 1.28 : 1.0);
    addBone(head, p0, p1, r * 1.15, r, mat);
    addBone(head, p1, p2, r, r * 0.9, mat);
    addBone(head, p2, p3, r * 0.9, r * 0.78, mat);
    addBone(head, p3, p4, r * 0.78, r * 0.45, mat);
    // brow tine
    addBone(head, p1, [side * hw * 0.34, hh * 0.34 + 0.48 * s * A, hl * 0.25], r * 0.75, r * 0.35, mat);
    // G2 tine
    addBone(head, p2, [side * hw * 0.52, hh * 0.34 + 0.76 * s * A, hl * 0.12], r * 0.7, r * 0.34, mat);
    if (kind === 'elk') {
      addBone(head, p2, [side * hw * 0.64, hh * 0.34 + 0.86 * s * A, -hl * 0.38], r * 0.66, r * 0.3, mat);
      addBone(head, p3, [side * hw * 1.05, hh * 0.34 + 1.0 * s * A, -hl * 0.15], r * 0.62, r * 0.28, mat);
      addBone(head, p3, [side * hw * 0.98, hh * 0.34 + 1.05 * s * A, hl * 0.3], r * 0.58, r * 0.28, mat);
    } else {
      addBone(head, p2, [side * hw * 0.98, hh * 0.34 + 0.72 * s * A, -hl * 0.38], r * 0.62, r * 0.28, mat);
      // small fork on G2 for a 4x4 mule deer rack
      addBone(head, [side * hw * 0.52, hh * 0.34 + 0.56 * s * A, hl * 0.03], [side * hw * 0.76, hh * 0.34 + 0.74 * s * A, hl * 0.12], r * 0.5, r * 0.25, mat);
    }
  }
}

function addPalmateAntlers(head, hd, s, mat) {
  const hw = hd.w, hh = hd.h, hl = hd.l;
  for (const side of [-1, 1]) {
    addBone(head, [side * hw * 0.26, hh * 0.3, 0], [side * hw * 0.62, hh * 0.38 + 0.14 * s, -hl * 0.04], 0.04, 0.034, mat);
    // palm: flattened ellipse reaching outward
    const palm = addEllipsoid(head, mat, [side * (hw * 0.62 + 0.3 * s), hh * 0.36 + 0.2 * s, -hl * 0.02 + 0.02], [0.3 * s, 0.055 * s, 0.24 * s]);
    palm.rotation.z = -side * 0.18; palm.rotation.x = -0.08;
    // finger-like tines around outer rim
    for (let i = 0; i < 5; i++) {
      const a = -0.85 + i * 0.4;
      const bx = side * (hw * 0.62 + 0.3 * s + Math.cos(a) * 0.25 * s);
      const bz = -hl * 0.02 + Math.sin(a) * 0.21 * s;
      addBone(head, [bx, hh * 0.36 + 0.2 * s, bz], [bx + side * 0.13 * s, hh * 0.36 + (0.42 + 0.02 * i) * s, bz + Math.sin(a) * 0.08 * s], 0.03, 0.016, mat);
    }
  }
}

function addCurlHorns(head, hd, s, mat, full = true) {
  const hw = hd.w, hh = hd.h, hl = hd.l;
  for (const side of [-1, 1]) {
    if (!full) {
      addBone(head, [side * hw * 0.3, hh * 0.36, 0], [side * hw * 0.45, hh * 0.56, -hl * 0.12], 0.05, 0.02, mat, 6);
      continue;
    }
    const sx = side;
    const pts = [
      [sx * hw * 0.28, hh * 0.34, hl * 0.02],
      [sx * hw * 0.58, hh * 0.64, -hl * 0.1],
      [sx * hw * 0.86, hh * 0.5, -hl * 0.36],
      [sx * hw * 0.85, hh * 0.12, -hl * 0.48],
      [sx * hw * 0.68, hh * 0.0, -hl * 0.3],
      [sx * hw * 0.55, hh * 0.22, -hl * 0.08],
      [sx * hw * 0.64, hh * 0.42, 0.02],
    ];
    addTube(head, pts, 0.074 * Math.sqrt(s), mat, 22, 7);
    // ridges to suggest growth rings
    for (let k = 0; k < 4; k++) {
      const t = 0.3 + k * 0.16;
      const idx = Math.floor(t * (pts.length - 1));
      const p = pts[idx];
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.072 * Math.sqrt(s), 0.009, 4, 10), mat);
      ring.position.set(...p); ring.rotation.y = Math.PI / 2 + (k % 2 ? 0.3 : -0.2); ring.rotation.x = 0.4 * k;
      head.add(ring);
    }
  }
}

function addProngHorns(head, hd, s, mat) {
  const hw = hd.w, hh = hd.h, hl = hd.l;
  for (const side of [-1, 1]) {
    addBone(head, [side * hw * 0.28, hh * 0.38, 0], [side * hw * 0.38, hh * 0.38 + 0.24 * s, -hl * 0.05], 0.042, 0.036, mat, 6);
    addBone(head, [side * hw * 0.38, hh * 0.38 + 0.24 * s, -hl * 0.05], [side * hw * 0.34, hh * 0.38 + 0.42 * s, hl * 0.1], 0.036, 0.012, mat, 6);
    addBone(head, [side * hw * 0.35, hh * 0.38 + 0.32 * s, hl * 0.01], [side * hw * 0.27, hh * 0.38 + 0.4 * s, hl * 0.17], 0.024, 0.008, mat, 5);
  }
}

function addShortHorns(head, hd, mat) {
  const hw = hd.w, hh = hd.h;
  for (const side of [-1, 1]) {
    const p0 = [side * hw * 0.42, hh * 0.34, -0.02];
    const p1 = [side * hw * 0.78, hh * 0.42, -0.02];
    const p2 = [side * hw * 0.92, hh * 0.68, 0.1];
    addBone(head, p0, p1, 0.055, 0.042, mat, 7);
    addBone(head, p1, p2, 0.042, 0.012, mat, 6);
  }
}

function addTusks(head, hd, mat) {
  const hw = hd.w, hh = hd.h, hl = hd.l;
  for (const side of [-1, 1]) {
    const p0 = [side * hw * 0.28, -hh * 0.3, hl * 0.55];
    const p1 = [side * hw * 0.42, -hh * 0.08, hl * 0.64];
    const p2 = [side * hw * 0.46, hh * 0.24, hl * 0.58];
    addBone(head, p0, p1, 0.036, 0.03, mat, 6);
    addBone(head, p1, p2, 0.03, 0.006, mat, 6);
  }
}

function addEars(head, hd, colors, rng, shape, mats) {
  const hw = hd.w, hh = hd.h, hl = hd.l;
  for (const side of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(side * hw * 0.4, hh * 0.37, -hl * 0.05);
    let sx = hw * 0.19, sy = hh * 0.44, sz = 0.03, rz = 0.55, rx = -0.15;
    if (shape === 'deer' || shape === 'elk') { sx = hw * 0.24; sy = hh * 0.62; sz = 0.035; rz = 0.72; }
    else if (shape === 'moose') { sx = hw * 0.2; sy = hh * 0.46; rz = 0.8; }
    else if (shape === 'bear') { sx = hw * 0.22; sy = hh * 0.2; sz = hw * 0.14; rz = 0.3; rx = -0.05; }
    else if (shape === 'wolf') { sx = hw * 0.22; sy = hh * 0.42; rz = 0.28; rx = -0.05; }
    else if (shape === 'fox') { sx = hw * 0.3; sy = hh * 0.54; rz = 0.25; rx = -0.05; }
    else if (shape === 'cougar') { sx = hw * 0.24; sy = hh * 0.24; sz = hw * 0.1; rz = 0.55; }
    else if (shape === 'hare') { sx = hw * 0.24; sy = hh * 1.05; sz = hw * 0.07; rz = 0.16; rx = -0.12; }
    else if (shape === 'boar') { sx = hw * 0.2; sy = hh * 0.3; sz = 0.028; rz = 0.7; rx = -0.25; }
    else if (shape === 'sheep' || shape === 'pronghorn') { sx = hw * 0.2; sy = hh * 0.34; rz = 0.7; }
    const ear = addEllipsoid(g, mats.main, [0, sy * 0.7, 0], [sx, sy, sz]);
    ear.rotation.z = -side * rz; ear.rotation.x = rx;
    if (shape === 'deer' || shape === 'elk' || shape === 'hare') {
      const inner = addEllipsoid(g, mats.belly, [side * sx * 0.12, sy * 0.66, sz * 0.7], [sx * 0.58, sy * 0.72, sz * 0.6]);
      inner.rotation.z = -side * rz;
    }
    if (shape === 'fox') {
      const tip = addEllipsoid(g, mats.dark, [0, sy * 1.42, 0], [sx * 0.52, sy * 0.24, sz * 1.1]);
      tip.rotation.z = -side * rz;
    }
    if (shape === 'hare') {
      const tip = addEllipsoid(g, mats.dark, [0, sy * 1.66, 0], [sx * 0.72, sy * 0.18, sz * 1.06]);
      tip.rotation.z = -side * rz;
    }
    head.add(g);
  }
}

// ---------- Main quadruped builder ----------
export function buildQuadruped(def, colors, rng, opts = {}) {
  const d = def.dims, hd = d.head, nd = d.neck, shape = def.shape;
  const male = opts.male !== false;
  const model = new THREE.Group();
  const markers = [];
  const mats = {
    main: animalFurMat(colors.main), belly: animalFurMat(colors.belly),
    dark: animalFurMat(colors.dark, 0.9, shape === 'hare' || shape === 'fox' || shape === 'bison' ? false : true),
    leg: animalFurMat(colors.leg), rump: animalFurMat(colors.rump, 0.92, false),
    sock: animalFurMat(colors.leg, 0.92, false),
    nose: solidMat(colors.nose, 0.55), hoof: solidMat(colors.hoof, 0.7),
    antler: solidMat(colors.antler, 0.78), eye: solidMat('#0c0a08', 0.18),
    white: solidMat('#f0e8da', 0.9), tusk: solidMat(colors.antler, 0.55),
  };
  const L = d.bodyL, H = d.bodyH, W = d.girthW, legLen = d.legLen, legR = d.legR;
  const bodyY = legLen + H * 0.22;
  const torso = new THREE.Group(); torso.position.y = bodyY; model.add(torso);

  // core torso + chest + belly
  addEllipsoid(torso, mats.main, [0, 0, 0], [W * 0.5, H * 0.5, L * 0.5]);
  addEllipsoid(torso, mats.main, [0, H * 0.08, L * 0.31], [W * 0.46, H * 0.45, L * 0.24]);
  addEllipsoid(torso, mats.belly, [0, -H * 0.24, -L * 0.01], [W * 0.4, H * 0.29, L * 0.43]);

  const patchShapes = ['deer', 'elk', 'sheep', 'pronghorn', 'bison', 'moose'];
  if (patchShapes.includes(shape)) {
    addEllipsoid(torso, mats.rump, [0, H * 0.03, -L * 0.43], [W * 0.37, H * 0.33, L * 0.14]);
  }
  if (shape === 'pronghorn') {
    addEllipsoid(torso, mats.white, [0, H * 0.21, L * 0.37], [W * 0.3, H * 0.34, L * 0.2]);
    addEllipsoid(torso, mats.white, [0, -H * 0.1, L * 0.44], [W * 0.4, H * 0.28, L * 0.13]);
  }
  if (shape === 'fox') {
    addEllipsoid(torso, mats.belly, [0, -H * 0.18, L * 0.3], [W * 0.34, H * 0.34, L * 0.26]);
  }
  if (shape === 'bear') {
    addEllipsoid(torso, mats.main, [0, H * 0.34, L * 0.15], [W * 0.42, H * 0.4, L * 0.26]);
    addEllipsoid(torso, mats.main, [0, H * 0.22, L * 0.34], [W * 0.5, H * 0.44, L * 0.18]);
    addEllipsoid(torso, mats.dark, [0, H * 0.46, L * 0.12], [W * 0.2, H * 0.12, L * 0.2]); // grizzly silver-tip hump
  }
  if (shape === 'bison') {
    addEllipsoid(torso, mats.main, [0, H * 0.42, L * 0.18], [W * 0.52, H * 0.42, L * 0.3]);
    addEllipsoid(torso, mats.dark, [0, H * 0.34, L * 0.33], [W * 0.5, H * 0.56, L * 0.24]);
    addEllipsoid(torso, mats.dark, [0, H * 0.36, L * 0.05], [W * 0.42, H * 0.26, L * 0.3]);
    addEllipsoid(torso, mats.dark, [0, -H * 0.42, L * 0.4], [W * 0.2, H * 0.3, L * 0.13]); // beard
  }
  if (shape === 'moose') {
    addEllipsoid(torso, mats.main, [0, H * 0.36, L * 0.16], [W * 0.42, H * 0.35, L * 0.25]);
  }
  if (shape === 'boar') {
    addEllipsoid(torso, mats.main, [0, H * 0.38, L * 0.16], [W * 0.4, H * 0.32, L * 0.23]);
    for (let i = 0; i < 4; i++) {
      addEllipsoid(torso, mats.dark, [0, H * 0.47, L * (0.34 - i * 0.15)], [W * 0.15, H * 0.14, L * 0.1]);
    }
  }
  if (shape === 'wolf') {
    addEllipsoid(torso, mats.dark, [0, H * 0.36, -L * 0.02], [W * 0.35, H * 0.2, L * 0.32]);
    addEllipsoid(torso, mats.main, [0, H * 0.2, L * 0.35], [W * 0.46, H * 0.42, L * 0.19]);
  }
  if (shape === 'cougar') {
    addEllipsoid(torso, mats.main, [0, H * 0.2, L * 0.32], [W * 0.47, H * 0.4, L * 0.2]);
  }

  // Neck
  const neck = new THREE.Group();
  neck.position.set(0, H * 0.16, L * 0.4);
  torso.add(neck);
  let neckMat = mats.main;
  if (shape === 'elk' || shape === 'moose' || shape === 'bison') neckMat = mats.dark;
  addBone(neck, [0, 0, 0], [0, nd.rise, nd.forward], nd.r * 1.4, nd.r * 0.92, neckMat, 9);
  addEllipsoid(neck, neckMat, [0, nd.rise * 0.1, nd.forward * 0.12], [nd.r * 1.5, nd.r * 1.5, nd.r * 1.5]);
  if (shape === 'elk') {
    addEllipsoid(neck, mats.dark, [0, nd.rise * 0.45, nd.forward * 0.42], [nd.r * 1.45, nd.r * 1.7, nd.r * 1.5]);
  }
  if (shape === 'bison') {
    addEllipsoid(neck, mats.dark, [0, nd.rise * 0.3, nd.forward * 0.5], [nd.r * 1.45, nd.r * 1.55, nd.r * 1.4]);
  }
  if (shape === 'pronghorn') {
    addEllipsoid(neck, mats.white, [0, nd.rise * 0.35, nd.forward * 0.5], [nd.r * 1.25, nd.r * 0.55, nd.r * 1.1]);
    addEllipsoid(neck, mats.white, [0, nd.rise * 0.72, nd.forward * 0.62], [nd.r * 1.15, nd.r * 0.5, nd.r * 1.0]);
  }
  if (shape === 'boar') {
    addEllipsoid(neck, mats.main, [0, 0.04, nd.forward * 0.4], [nd.r * 1.3, nd.r * 1.2, nd.r * 1.35]);
  }

  const head = new THREE.Group();
  head.position.set(0, nd.rise, nd.forward);
  neck.add(head);
  const hw = hd.w, hh = hd.h, hl = hd.l;
  const snoutMat = (shape === 'bear') ? mats.belly : shape === 'moose' ? mats.main : mats.main;
  addEllipsoid(head, mats.main, [0, hh * 0.03, hl * 0.06], [hw * 0.58, hh * 0.55, hl * 0.44]);
  addEllipsoid(head, mats.main, [0, -hh * 0.08, hl * 0.2], [hw * 0.5, hh * 0.43, hl * 0.3]);
  if (shape === 'moose') {
    addEllipsoid(head, snoutMat, [0, -hh * 0.14, hl * 0.48], [hw * 0.41, hh * 0.35, hl * 0.32]);
    addEllipsoid(head, snoutMat, [0, -hh * 0.22, hl * 0.72], [hw * 0.36, hh * 0.3, hl * 0.18]);
    addEllipsoid(head, mats.dark, [0, -hh * 0.32, hl * 0.84], [hw * 0.27, hh * 0.2, hl * 0.09]);
    addEllipsoid(head, mats.dark, [0, -hh * 0.95, hl * 0.12], [0.07, 0.17, 0.08]); // bell
  } else if (shape === 'bear') {
    addEllipsoid(head, mats.belly, [0, -hh * 0.12, hl * 0.44], [hw * 0.34, hh * 0.28, hl * 0.34]);
    addEllipsoid(head, mats.nose, [0, -hh * 0.08, hl * 0.71], [hw * 0.2, hh * 0.16, hl * 0.1]);
  } else if (shape === 'boar') {
    addEllipsoid(head, mats.main, [0, -hh * 0.14, hl * 0.48], [hw * 0.37, hh * 0.29, hl * 0.38]);
    addEllipsoid(head, solidMat(colors.nose, 0.7), [0, -hh * 0.13, hl * 0.79], [hw * 0.25, hh * 0.2, hl * 0.09]);
  } else {
    addEllipsoid(head, snoutMat, [0, -hh * 0.12, hl * 0.42], [hw * 0.36, hh * 0.27, hl * 0.34]);
    addEllipsoid(head, mats.nose, [0, -hh * 0.07, hl * 0.7], [hw * 0.2, hh * 0.17, hl * 0.11]);
  }
  if (shape === 'deer' || shape === 'elk' || shape === 'sheep' || shape === 'pronghorn') {
    addEllipsoid(head, mats.belly, [0, -hh * 0.22, hl * 0.33], [hw * 0.3, hh * 0.19, hl * 0.27]); // pale chin/throat
  }
  if (shape === 'fox') {
    addEllipsoid(head, mats.belly, [0, -hh * 0.14, hl * 0.4], [hw * 0.32, hh * 0.26, hl * 0.33]);
  }
  // eyes
  for (const side of [-1, 1]) {
    const eye = addEllipsoid(head, mats.eye, [side * hw * 0.43, hh * 0.13, hl * 0.22], [hw * 0.085, hw * 0.085, hw * 0.085], GEO.eye);
    if (shape === 'wolf' || shape === 'fox' || shape === 'cougar') {
      eye.material = solidMat('#c9952e', 0.3);
    }
  }
  addEars(head, hd, colors, rng, shape, mats);

  // horns / antlers
  const antlerScale = opts.antlerScale || 1.0;
  if (male && shape === 'deer') addBranchingAntlers(head, hd, antlerScale, mats.antler, 'deer');
  if (male && shape === 'elk') addBranchingAntlers(head, hd, antlerScale, mats.antler, 'elk');
  if (male && shape === 'moose') addPalmateAntlers(head, hd, antlerScale, mats.antler);
  if (shape === 'sheep') addCurlHorns(head, hd, male ? antlerScale : 0.7, mats.antler, male);
  if (male && shape === 'pronghorn') addProngHorns(head, hd, antlerScale, mats.antler);
  if (shape === 'bison') addShortHorns(head, hd, mats.antler);
  if (male && shape === 'boar') addTusks(head, hd, mats.tusk);

  // Legs
  const legs = [];
  const legDefs = [
    { n: 'FL', side: -1, front: true }, { n: 'FR', side: 1, front: true },
    { n: 'HL', side: -1, front: false }, { n: 'HR', side: 1, front: false },
  ];
  for (const ld of legDefs) {
    const g = new THREE.Group();
    const ll = legLen * (shape === 'hare' && !ld.front ? 1.1 : 1.0);
    g.position.set(ld.side * W * 0.34, (shape === 'hare' && !ld.front ? ll : legLen), (ld.front ? L * 0.32 : -L * 0.34));
    const upperMat = mats.main;
    const lowerMat = (shape === 'fox') ? mats.dark : mats.leg;
    const topR = legR * (ld.front ? 1.22 : 1.32), midR = legR * 0.84, botR = legR * 0.58;
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(topR, midR, ll * 0.52, 8), upperMat);
    upper.position.y = -ll * 0.26; upper.castShadow = true; g.add(upper);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(midR * 0.94, botR, ll * 0.5, 8), shape === 'moose' ? mats.sock : lowerMat);
    lower.position.y = -ll * 0.76; lower.castShadow = true; g.add(lower);
    if (shape === 'bear' || shape === 'wolf' || shape === 'fox' || shape === 'cougar' || shape === 'hare') {
      const paw = addEllipsoid(g, lowerMat, [0, -ll + legR * 0.38, legR * 0.75], [legR * 1.18, legR * 0.56, legR * (shape === 'hare' ? 2.5 : 1.65)]);
      if (shape === 'hare') paw.position.y = -ll + legR * 0.3;
    } else {
      const hoof = new THREE.Mesh(GEO.hoof, mats.hoof);
      hoof.scale.set(botR * 1.25, ll * 0.11, botR * 1.55); hoof.position.set(0, -ll + ll * 0.045, legR * 0.45); hoof.castShadow = true; g.add(hoof);
    }
    // knee joint
    addEllipsoid(g, upperMat, [0, -ll * 0.52, legR * 0.15], [midR * 1.05, midR * 1.05, midR * 1.12], GEO.sphereLo);
    model.add(g); legs.push(g);
    marker(g, [0, -ll * 0.4, 0], legR * 2.4, 'leg', markers);
  }

  // Tail
  const tail = new THREE.Group();
  tail.position.set(0, H * 0.1, -L * 0.48);
  torso.add(tail);
  if (shape === 'deer' || shape === 'elk' || shape === 'sheep' || shape === 'pronghorn') {
    const tl = shape === 'elk' ? 0.22 : 0.17;
    addBone(tail, [0, 0, 0], [0, 0.06, -tl], 0.055, 0.02, mats.main, 6);
    addEllipsoid(tail, mats.rump, [0, 0.08, -tl * 0.9], [0.075, 0.13, 0.065]);
  } else if (shape === 'moose' || shape === 'bison' || shape === 'boar') {
    addBone(tail, [0, 0, 0], [0, -0.1, -0.22], 0.045, 0.03, mats.dark, 5);
    addEllipsoid(tail, mats.dark, [0, -0.12, -0.26], [0.065, 0.12, 0.09]);
  } else if (shape === 'bear') {
    addEllipsoid(tail, mats.main, [0, -0.03, -0.07], [0.1, 0.09, 0.12]);
  } else if (shape === 'hare') {
    addEllipsoid(tail, mats.rump, [0, 0.04, -0.09], [0.11, 0.11, 0.1]);
  } else if (shape === 'wolf') {
    addBone(tail, [0, 0, 0], [0, -0.22, -0.34], 0.075, 0.065, mats.main, 7);
    addBone(tail, [0, -0.22, -0.34], [0, -0.48, -0.62], 0.07, 0.03, mats.main, 7);
    addEllipsoid(tail, mats.dark, [0, -0.5, -0.62], [0.055, 0.075, 0.1]);
  } else if (shape === 'fox') {
    const tx = new THREE.Group(); tx.rotation.x = -0.45; tail.add(tx);
    addEllipsoid(tx, mats.main, [0, -0.05, -0.25], [0.13, 0.14, 0.34]);
    addEllipsoid(tx, mats.main, [0, -0.07, -0.52], [0.105, 0.11, 0.2]);
    addEllipsoid(tx, mats.white, [0, -0.09, -0.7], [0.07, 0.075, 0.12]);
  } else if (shape === 'cougar') {
    addTube(tail, [[0, 0, 0], [0, 0.05, -0.24], [0, -0.04, -0.5], [0, -0.2, -0.74], [0, -0.26, -0.92]], 0.062, mats.main, 12, 7);
    addEllipsoid(tail, mats.dark, [0, -0.27, -0.94], [0.062, 0.07, 0.1]);
  }

  // hit volumes (local to animated bones)
  marker(head, [0, 0, hl * 0.14], hw * 0.68, 'head', markers);
  marker(torso, [0, H * 0.16 + nd.rise * 0.55, L * 0.4 + nd.forward * 0.55], nd.r * 1.48, 'neck', markers);
  const vitalR = Math.max(W * 0.32, H * 0.24);
  marker(torso, [0, -H * 0.06, L * 0.13], vitalR, 'vital', markers);
  marker(torso, [0, H * 0.01, -L * 0.01], Math.max(L * 0.38, H * 0.64, W * 0.68), 'body', markers);
  marker(torso, [0, 0, -L * 0.28], Math.max(L * 0.27, H * 0.55, W * 0.58), 'body', markers);

  return { model, torso, neck, head, legs, tail, wings: null, fan: null, hitMarkers: markers, bodyY, dims: { legLen, L, H, W } };
}
