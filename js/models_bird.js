import * as THREE from 'three';
import { animalFurMat, solidMat, addBone } from './models_quad.js';
import { canvasTexture, TAU } from './utils.js';

let _featherTex = null;
const BIRD_SPHERE = new THREE.SphereGeometry(1, 14, 10);
const BIRD_EYE = new THREE.SphereGeometry(1, 7, 5);
function featherTexture() {
  if (_featherTex) return _featherTex;
  _featherTex = canvasTexture(64, 256, (ctx, w, h) => {
    ctx.fillStyle = '#7c5a3a'; ctx.fillRect(0, 0, w, h);
    const bands = ['#3b2a1c', '#a5865f', '#48321f', '#d0b488', '#2a1d14', '#8b6b48'];
    bands.forEach((col, i) => {
      ctx.fillStyle = col; ctx.globalAlpha = 0.85;
      ctx.fillRect(0, 30 + i * 36, w, 16);
    });
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#d9b170'; ctx.fillRect(0, 0, w, 26);
    ctx.fillStyle = '#1b120c'; ctx.fillRect(0, h - 46, w, 46);
    for (let i = 0; i < 26; i++) {
      ctx.strokeStyle = 'rgba(20,12,8,0.25)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(i * 2.6, 0); ctx.lineTo(i * 2.6 + 8, h); ctx.stroke();
    }
  }, { repeat: false });
  return _featherTex;
}

function makeWingGeometry(side, span, chord, c) {
  const s = span;
  const X = side;
  // polygon in local XZ, root at origin, extending to X*s
  const pts = [
    [0, chord * 0.46], [s * 0.36, chord * 0.3], [s * 0.76, chord * 0.0],
    [s * 1.0, -chord * 0.44], [s * 0.66, -chord * 0.64], [s * 0.3, -chord * 0.56], [0, -chord * 0.48]
  ];
  const colRoot = new THREE.Color(c.root), colMid = new THREE.Color(c.mid), colTip = new THREE.Color(c.tip);
  const positions = [], colors = [], uvs = [], indices = [];
  const shades = [colRoot, colMid, colMid, colTip, colTip, colMid, colRoot];
  for (let i = 0; i < pts.length; i++) {
    const [px, pz] = pts[i];
    positions.push(px * X, 0, pz);
    colors.push(shades[i].r, shades[i].g, shades[i].b);
    uvs.push(i / (pts.length - 1), (pz + chord * 0.7) / (chord * 1.2));
  }
  for (let i = 1; i < pts.length - 1; i++) indices.push(0, i, i + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function addEllipsoid(parent, material, pos, scale, geo) {
  const m = new THREE.Mesh(geo || BIRD_SPHERE, material);
  m.position.set(...pos); m.scale.set(...scale); m.castShadow = true; parent.add(m); return m;
}

export function buildBird(def, colors, rng, opts = {}) {
  const d = def.dims, shape = def.shape;
  const bodyL = d.bodyL, bodyH = d.bodyH, bodyW = d.bodyW;
  const model = new THREE.Group();
  const body = new THREE.Group(); model.add(body);
  const markers = [];
  const male = opts.male !== false;

  const mats = {
    main: animalFurMat(colors.main, 0.9), belly: animalFurMat(colors.belly, 0.9), dark: animalFurMat(colors.dark, 0.9),
    wing: solidMat(colors.wing, 0.9), wingTip: solidMat(colors.wingTip, 0.9),
    head: solidMat(colors.head, shape === 'mallard' ? 0.42 : 0.72, shape === 'mallard' ? { metalness: 0.25 } : {}),
    wattle: solidMat(colors.wattle, 0.65), beak: solidMat(colors.beak, 0.55), leg: solidMat(colors.leg, 0.7),
    tail: solidMat(colors.tail, 0.9), eye: solidMat('#0b0908', 0.16), foot: solidMat(colors.leg, 0.75),
  };
  mats.main.map = null; mats.belly.map = null; mats.dark.map = null;

  // Body
  addEllipsoid(body, mats.main, [0, 0, 0], [bodyW * 0.5, bodyH * 0.5, bodyL * 0.5]);
  addEllipsoid(body, mats.belly, [0, -bodyH * 0.12, bodyL * 0.04], [bodyW * 0.44, bodyH * 0.36, bodyL * 0.4]);
  if (shape === 'goose' || shape === 'mallard') {
    addEllipsoid(body, mats.belly, [0, bodyH * 0.06, bodyL * 0.28], [bodyW * 0.42, bodyH * 0.42, bodyL * 0.27]);
  }
  if (shape === 'turkey') {
    addEllipsoid(body, mats.main, [0, bodyH * 0.08, bodyL * 0.24], [bodyW * 0.46, bodyH * 0.44, bodyL * 0.27]);
    addEllipsoid(body, mats.dark, [0, -bodyH * 0.05, bodyL * 0.34], [bodyW * 0.4, bodyH * 0.4, bodyL * 0.2]); // beard tuft
  }
  if (shape === 'pheasant') {
    addEllipsoid(body, mats.belly, [0, bodyH * 0.08, bodyL * 0.27], [bodyW * 0.4, bodyH * 0.42, bodyL * 0.24]);
    addEllipsoid(body, mats.main, [0, bodyH * 0.12, bodyL * 0.05], [bodyW * 0.45, bodyH * 0.38, bodyL * 0.38]);
  }

  // Neck & head
  const neckH = d.neckLen;
  const nRise = shape === 'goose' ? neckH * 0.94 : shape === 'turkey' ? neckH * 0.72 : neckH * 0.7;
  const nFwd = shape === 'goose' ? neckH * 0.22 : neckH * 0.36;
  const neck = new THREE.Group();
  neck.position.set(0, bodyH * 0.28, bodyL * 0.33);
  body.add(neck);
  const neckMat = shape === 'goose' ? mats.dark : shape === 'mallard' ? mats.head : shape === 'turkey' ? mats.head : mats.head;
  addBone(neck, [0, 0, 0], [0, nRise, nFwd], d.neckR * 1.35, d.neckR * 0.92, shape === 'goose' ? mats.dark : mats.main, 8);
  if (shape === 'goose') {
    addEllipsoid(neck, mats.dark, [0, nRise * 0.55, nFwd * 0.55], [d.neckR * 1.1, nRise * 0.56, d.neckR * 1.1]);
  } else if (shape === 'mallard' || shape === 'pheasant' || shape === 'turkey') {
    addEllipsoid(neck, neckMat, [0, nRise * 0.74, nFwd * 0.74], [d.neckR * 1.12, nRise * 0.36, d.neckR * 1.05]);
  }
  const head = new THREE.Group();
  head.position.set(0, nRise, nFwd);
  neck.add(head);
  const hr = d.headR;
  addEllipsoid(head, mats.head, [0, 0.01, hr * 0.15], [hr, hr * 0.94, hr * 1.08], BIRD_SPHERE);
  const beakLen = shape === 'goose' ? hr * 1.35 : shape === 'mallard' ? hr * 1.55 : shape === 'turkey' ? hr * 1.05 : hr * 1.2;
  const beak = new THREE.Mesh(new THREE.ConeGeometry(hr * 0.36, beakLen, 8), mats.beak);
  beak.rotation.x = Math.PI / 2; beak.scale.set(1, 1, 0.72);
  beak.position.set(0, shape === 'goose' ? hr * 0.02 : -hr * 0.05, hr * 0.98 + beakLen * 0.46);
  beak.castShadow = true; head.add(beak);
  for (const side of [-1, 1]) {
    addEllipsoid(head, mats.eye, [side * hr * 0.64, hr * 0.2, hr * 0.52], [hr * 0.16, hr * 0.16, hr * 0.16], BIRD_EYE);
  }
  if (shape === 'goose') {
    for (const side of [-1, 1]) {
      addEllipsoid(head, mats.wattle, [side * hr * 0.72, -hr * 0.12, hr * 0.15], [hr * 0.24, hr * 0.38, hr * 0.62]);
    }
    addEllipsoid(head, mats.dark, [0, hr * 0.86, -hr * 0.05], [hr * 0.6, hr * 0.25, hr * 0.7]);
  }
  if (shape === 'mallard') {
    if (male) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(hr * 0.82, hr * 0.2, 6, 14), mats.wattle);
      ring.rotation.x = Math.PI / 2; ring.position.set(0, -hr * 0.92, -hr * 0.1); head.add(ring);
    }
  }
  if (shape === 'pheasant') {
    if (male) {
      addEllipsoid(head, mats.wattle, [hr * 0.55, hr * 0.02, hr * 0.5], [hr * 0.34, hr * 0.42, hr * 0.44]);
      addEllipsoid(head, mats.wattle, [-hr * 0.55, hr * 0.02, hr * 0.5], [hr * 0.34, hr * 0.42, hr * 0.44]);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(d.neckR * 1.05, hr * 0.24, 6, 14), mats.wattle);
      ring.rotation.x = Math.PI / 2; ring.position.set(0, -nRise * 0.25, -nFwd * 0.2); neck.add(ring);
    }
  }
  if (shape === 'turkey') {
    // bare red neck skin & wattle
    addEllipsoid(neck, mats.wattle, [0, nRise * 0.34, nFwd * 0.34], [d.neckR * 1.25, nRise * 0.3, d.neckR * 1.25]);
    addEllipsoid(head, mats.wattle, [0, -hr * 0.62, hr * 0.3], [hr * 0.3, hr * 0.7, hr * 0.34]);
    addEllipsoid(head, mats.wattle, [0, hr * 0.9, hr * 0.12], [hr * 0.38, hr * 0.32, hr * 0.44]); // red crown
    addBone(head, [0, hr * 0.92, hr * 0.1], [0, hr * 1.35, hr * 0.45], hr * 0.17, hr * 0.02, mats.wattle, 5);
  }

  // Wings
  const wingRootX = bodyW * 0.37, wingY = bodyH * 0.2, wingZ = bodyL * 0.02;
  const span = d.wingSpan * 0.5;
  const wingColors = { root: colors.wing, mid: colors.wing, tip: colors.wingTip };
  const wingMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide, flatShading: false });
  const wings = [];
  for (const side of (opts.wingOrder || [1, -1])) {
    const g = new THREE.Group();
    g.position.set(side * wingRootX, wingY, wingZ);
    const geo = makeWingGeometry(side, span, d.chord, wingColors);
    const m = new THREE.Mesh(geo, wingMat); m.castShadow = true;
    g.add(m);
    // secondary dark trailing feathers for shape
    const sec = new THREE.Mesh(makeWingGeometry(side, span * 0.78, d.chord * 0.5, { root: colors.wingTip, mid: colors.wingTip, tip: colors.dark }), wingMat);
    sec.position.set(side * span * 0.06, -0.008, -d.chord * 0.19); sec.castShadow = false;
    g.add(sec);
    body.add(g);
    wings.push(g);
    // wing hit volumes
    for (const [t, rr] of [[0.45, 0.2], [0.78, 0.14]]) {
      const o = new THREE.Object3D(); o.position.set(side * span * t, 0, -d.chord * 0.12); g.add(o);
      markers.push({ obj: o, r: d.chord * rr, part: 'body' });
    }
  }

  // Tail
  const tail = new THREE.Group();
  tail.position.set(0, bodyH * 0.12, -bodyL * 0.44);
  body.add(tail);
  let fan = null;
  if (shape === 'turkey') {
    addEllipsoid(tail, mats.main, [0, -bodyH * 0.08, -bodyL * 0.1], [bodyW * 0.34, bodyH * 0.26, bodyL * 0.22]);
    fan = new THREE.Group();
    fan.position.set(0, bodyH * 0.08, -bodyL * 0.12);
    const fMat = new THREE.MeshStandardMaterial({ map: featherTexture(), roughness: 0.9, side: THREE.DoubleSide });
    const fGeo = new THREE.PlaneGeometry(0.105, 0.62); fGeo.translate(0, 0.31, 0);
    const n = 11;
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - 0.5) * 2.1;
      const f = new THREE.Mesh(fGeo, fMat);
      f.rotation.z = a; f.castShadow = true; f.position.z = -Math.abs(a) * 0.035;
      fan.add(f);
    }
    fan.rotation.x = -0.35;
    tail.add(fan);
  } else if (shape === 'pheasant') {
    const fMat = new THREE.MeshStandardMaterial({ map: featherTexture(), roughness: 0.9, side: THREE.DoubleSide });
    const tl = male ? 0.98 : 0.55;
    const fGeo = new THREE.PlaneGeometry(0.075, tl); fGeo.translate(0, tl * 0.5, 0);
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(fGeo, fMat);
      f.position.set((i - 1) * 0.028, 0.02, 0.0);
      f.rotation.x = -1.32 + (i === 1 ? 0.04 : 0);
      f.rotation.z = (i - 1) * 0.13;
      f.castShadow = true; tail.add(f);
    }
    addEllipsoid(tail, mats.main, [0, 0, -bodyL * 0.08], [bodyW * 0.3, bodyH * 0.24, bodyL * 0.25]);
  } else {
    // wedge-shaped tail for geese and ducks
    addEllipsoid(tail, mats.tail, [0, 0.02, -bodyL * 0.1], [bodyW * 0.3, bodyH * 0.2, bodyL * 0.26]);
    if (shape === 'goose') {
      addEllipsoid(tail, mats.wattle, [0, 0.04, -bodyL * 0.12], [bodyW * 0.22, bodyH * 0.17, bodyL * 0.16]);
      addEllipsoid(tail, mats.dark, [0, 0.05, -bodyL * 0.26], [bodyW * 0.13, bodyH * 0.12, bodyL * 0.12]);
    } else if (shape === 'mallard' && male) {
      addEllipsoid(tail, mats.wattle, [0, 0.03, -bodyL * 0.2], [bodyW * 0.12, bodyH * 0.1, bodyL * 0.17]);
      addEllipsoid(tail, mats.dark, [0, 0.05, -bodyL * 0.28], [bodyW * 0.1, bodyH * 0.12, bodyL * 0.1]);
    }
  }
  // dorsal wing coverts patch
  addEllipsoid(body, mats.dark, [0, bodyH * 0.36, -bodyL * 0.04], [bodyW * 0.28, bodyH * 0.12, bodyL * 0.3]);

  // Legs
  const standHeight = d.legLen + bodyH * 0.48;
  const legs = [];
  const legTopY = -bodyH * 0.28;
  const legHeight = Math.max(0.06, standHeight + legTopY);
  for (const side of [-1, 1]) {
    const lg = new THREE.Group();
    lg.position.set(side * bodyW * 0.17, legTopY, bodyL * 0.02);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(d.legR || 0.02, (d.legR || 0.02) * 0.8, legHeight, 6), mats.leg);
    shin.position.y = -legHeight * 0.5; shin.castShadow = true; lg.add(shin);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.022, 0.13), mats.leg);
    foot.position.set(0, -legHeight + 0.01, 0.045); foot.castShadow = true; lg.add(foot);
    body.add(lg); legs.push(lg);
    markers.push({ obj: lg, r: Math.max(0.035, (d.legR || 0.02) * 2.2), part: 'leg' });
  }

  // Hit volumes
  const headM = new THREE.Object3D(); headM.position.set(0, 0.02, hr * 0.15); head.add(headM);
  markers.push({ obj: headM, r: hr * 1.3, part: 'head' });
  const vitalM = new THREE.Object3D(); vitalM.position.set(0, -bodyH * 0.02, bodyL * 0.1); body.add(vitalM);
  markers.push({ obj: vitalM, r: Math.max(bodyW * 0.36, bodyH * 0.34), part: 'vital' });
  const bodyM = new THREE.Object3D(); bodyM.position.set(0, 0, -bodyL * 0.1); body.add(bodyM);
  markers.push({ obj: bodyM, r: Math.max(bodyW * 0.48, bodyH * 0.56, bodyL * 0.34), part: 'body' });
  const neckM = new THREE.Object3D(); neckM.position.set(0, nRise * 0.58, nFwd * 0.58); neck.add(neckM);
  markers.push({ obj: neckM, r: d.neckR * 1.7, part: 'neck' });

  // Folded wing default pose (index 0 = +X, 1 = -X)
  wings[0].rotation.y = 1.12; wings[0].rotation.z = -0.34;
  wings[1].rotation.y = -1.12; wings[1].rotation.z = 0.34;

  return {
    model, body, torso: body, neck, head, legs, wings, fan, tail, hitMarkers: markers,
    standHeight, legTopY, bodyL, bodyH, bodyW, nRise, nFwd, fanBase: fan
  };
}
