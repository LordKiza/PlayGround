import * as THREE from 'three';
import {
  terrainHeight, terrainNormal, terrainSlope, trailDistance, meadowFactor,
  WATER_LEVEL, LAKE, CAMP, SPAWN
} from './terrain.js';
import {
  mulberry32, fbm, noise2, clamp, lerp, smoothstep, TAU, grassTexture, smokeTexture,
  woodTexture, clothTexture, canvasTexture
} from './utils.js';

function makeInstanced(geo, mat, list, { castShadow = false, receiveShadow = true } = {}) {
  const mesh = new THREE.InstancedMesh(geo, mat, list.length);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  list.forEach((it, i) => {
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
    dummy.scale.set(it.sx ?? it.s ?? 1, it.sy ?? it.s ?? 1, it.sz ?? it.s ?? 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    if (it.color) mesh.setColorAt(i, col.set(it.color));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = castShadow; mesh.receiveShadow = receiveShadow;
  mesh.frustumCulled = false;
  return mesh;
}

function makePineTierGeo(seed) {
  const g = new THREE.ConeGeometry(1, 1, 9, 2, false);
  g.translate(0, 0.5, 0);
  const pos = g.attributes.position;
  const rng = mulberry32(seed);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.001) {
      const ang = Math.atan2(z, x);
      const k = 0.82 + 0.34 * noise2(Math.cos(ang) * 1.7 + seed, Math.sin(ang) * 1.7);
      pos.setX(i, x * k); pos.setZ(i, z * k);
      if (y < 0.25) pos.setY(i, y - (0.05 + rng() * 0.16) * (1 - y));
    }
  }
  g.computeVertexNormals();
  return g;
}

function makeBlobGeo(seed = 1) {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const k = 0.86 + 0.28 * noise2(x * 1.8 + seed, z * 1.8 + y * 1.3 + seed * 2.1);
    pos.setXYZ(i, x * k, y * k * 0.94, z * k);
  }
  g.computeVertexNormals();
  return g;
}

function makeCrossedBladesGeo(planes = 3) {
  const positions = [], uvs = [], normals = [], indices = [];
  for (let k = 0; k < planes; k++) {
    const a = (k / planes) * Math.PI;
    const cx = Math.cos(a), sz = Math.sin(a);
    const base = k * 4;
    const pts = [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]];
    for (const [px, py] of pts) {
      positions.push(px * cx, py, px * sz);
      uvs.push(px + 0.5, py);
      normals.push(-sz, 0.35, cx);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setIndex(indices);
  return g;
}

function addGrassSway(material, uniforms) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float wphase = instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.23;
        float wamt = transformed.y * transformed.y;
        transformed.x += sin(uTime * 1.7 + wphase) * 0.11 * wamt;
        transformed.z += cos(uTime * 1.3 + wphase * 1.4) * 0.07 * wamt;
      #endif`
    );
  };
  material.customProgramCacheKey = () => 'grass-sway-v1';
}

function addCollider(list, x, z, r) { list.push({ x, z, r }); }

function buildTrees(scene, colliders) {
  const rng = mulberry32(202701);
  const pines = [], broadleaf = [];
  const pinTints = ['#d9e6cf', '#c7d8bd', '#e7efcf', '#b9d0bc', '#dce3c0', '#a9c4ad'];
  const leafPalette = ['#e0a43a', '#d58b2c', '#c9752c', '#b85a2b', '#a9482a', '#8f983f', '#6d8438', '#e7b84a', '#c98a3e'];

  const validTreeSpot = (x, z, meadowMax, campR, trailR) => {
    const h = terrainHeight(x, z);
    if (h < WATER_LEVEL + 1.25 || h > 48) return null;
    if (terrainSlope(x, z) > 0.3) return null;
    if (Math.hypot(x - CAMP.x, z - CAMP.z) < campR) return null;
    if (Math.hypot(x - SPAWN.x, z - SPAWN.z) < 13) return null;
    if (trailDistance(x, z) < trailR) return null;
    if (meadowFactor(x, z) > meadowMax) return null;
    return h;
  };

  // Pines
  let attempts = 0;
  while (pines.length < 690 && attempts++ < 42000) {
    const rad = Math.sqrt(rng()) * 228;
    const ang = rng() * TAU;
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    const h = validTreeSpot(x, z, 0.3, 24, 6.2);
    if (h === null) continue;
    const forest = fbm(x * 0.011 + 40, z * 0.011 + 11, 3);
    const near = Math.hypot(x - 20, z - 55) < 150 ? 0.06 : 0.17;
    if (forest < 0.43 + near + rng() * 0.09) continue;
    const s = 0.82 + rng() * 0.62 + (rng() < 0.12 ? 0.25 : 0);
    const tint = pinTints[Math.floor(rng() * pinTints.length)];
    pines.push({ x, z, h, s, ry: rng() * TAU, tint, seed: Math.floor(rng() * 4) });
    addCollider(colliders, x, z, 0.36 * s);
  }
  // Broadleaf trees (autumn hardwoods) + a handful of hand-placed meadow sentinels
  const sentinels = [
    [58, 86], [66, 68], [11, 83], [-11, 67], [48, 34], [38, 21], [-10, 44], [37, 64], [76, 54], [5, 28]
  ];
  for (const [x, z] of sentinels) {
    const h = terrainHeight(x, z);
    if (h > WATER_LEVEL + 1 && terrainSlope(x, z) < 0.25) {
      broadleaf.push({ x, z, h, s: 0.95 + rng() * 0.3, ry: rng() * TAU, tint: leafPalette[Math.floor(rng() * 4)], seed: rng() * 20, pale: rng() < 0.35 });
      addCollider(colliders, x, z, 0.4);
    }
  }
  attempts = 0;
  while (broadleaf.length < 265 && attempts++ < 30000) {
    const rad = Math.sqrt(rng()) * 218;
    const ang = rng() * TAU;
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    const h = validTreeSpot(x, z, 0.165, 25, 6.5);
    if (h === null) continue;
    const forest = fbm(x * 0.011 + 40, z * 0.011 + 11, 3);
    const n = noise2(x * 0.02 + 3, z * 0.02 + 7);
    if (forest < 0.42 && n < 0.62) continue;
    if (rng() < 0.45) continue;
    const s = 0.82 + rng() * 0.52;
    const tint = leafPalette[Math.floor(rng() * leafPalette.length)];
    broadleaf.push({ x, z, h, s, ry: rng() * TAU, tint, seed: rng() * 20, pale: rng() < 0.32 });
    addCollider(colliders, x, z, 0.4 * s);
  }

  // Trunks
  const trunkGeo = new THREE.CylinderGeometry(0.62, 1.0, 1, 7);
  trunkGeo.translate(0, 0.5, 0);
  const barkMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  const trunkList = [];
  for (const p of pines) {
    trunkList.push({ x: p.x, y: p.h - 0.25, z: p.z, sx: 0.28 * p.s, sy: 8.3 * p.s, sz: 0.28 * p.s, ry: p.ry, color: p.seed % 2 ? '#5a4431' : '#4b3a2b' });
  }
  for (const b of broadleaf) {
    trunkList.push({ x: b.x, y: b.h - 0.2, z: b.z, sx: 0.27 * b.s, sy: (b.pale ? 6.0 : 5.0) * b.s, sz: 0.27 * b.s, ry: b.ry, color: b.pale ? '#c9c1aa' : '#5d4734' });
  }
  const trunks = makeInstanced(trunkGeo, barkMat, trunkList, { castShadow: true });
  scene.add(trunks);

  // Pine tiers
  const pineTiers = [
    { geo: makePineTierGeo(3), y: 2.3, r: 2.55, h: 4.2, tint: 0.95, rot: 0.2 },
    { geo: makePineTierGeo(7), y: 4.45, r: 2.0, h: 3.9, tint: 1.03, rot: 1.4 },
    { geo: makePineTierGeo(11), y: 6.45, r: 1.5, h: 3.55, tint: 1.12, rot: 2.5 },
    { geo: makePineTierGeo(17), y: 8.35, r: 0.95, h: 3.1, tint: 1.18, rot: 0.9 },
  ];
  const pineMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0, flatShading: true });
  for (const tier of pineTiers) {
    const list = pines.map(p => ({
      x: p.x, y: p.h - 0.2 + tier.y * p.s, z: p.z, ry: p.ry + tier.rot,
      sx: tier.r * p.s, sy: tier.h * p.s, sz: tier.r * p.s,
      color: new THREE.Color(p.tint).multiply(new THREE.Color(tier.tint === 0.95 ? '#3d5a36' : tier.tint === 1.03 ? '#45643a' : tier.tint === 1.12 ? '#4f6c40' : '#587446'))
    }));
    const mesh = makeInstanced(tier.geo, pineMat, list, { castShadow: true });
    scene.add(mesh);
  }

  // Broadleaf canopies
  const blob = makeBlobGeo(5);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
  const blobs = [];
  for (const b of broadleaf) {
    const c = new THREE.Color(b.tint);
    const rot = b.ry;
    const add = (ox, oy, oz, sx, sy, sz, mul, ry) => {
      const rx = ox * Math.cos(rot) - oz * Math.sin(rot);
      const rz = ox * Math.sin(rot) + oz * Math.cos(rot);
      blobs.push({
        x: b.x + rx * b.s, y: b.h + (oy + 2.0) * b.s, z: b.z + rz * b.s,
        sx: sx * b.s, sy: sy * b.s, sz: sz * b.s, ry: rot + ry,
        color: c.clone().multiplyScalar(mul)
      });
    };
    add(0, 2.5, 0, 2.85, 2.25, 2.85, 1.0, 0.0);
    add(1.65, 1.55, 0.6, 2.0, 1.65, 2.0, 0.86, 1.1);
    add(-1.5, 2.8, -0.7, 2.1, 1.75, 2.1, 1.08, 2.2);
    add(0.3, 3.7, 0.5, 1.8, 1.5, 1.8, 1.16, 0.6);
    add(-0.5, 1.2, 1.4, 1.7, 1.35, 1.7, 0.8, 2.9);
  }
  const canopy = makeInstanced(blob, leafMat, blobs, { castShadow: true });
  scene.add(canopy);
  return { pineCount: pines.length, broadleafCount: broadleaf.length };
}

function buildGroundCover(scene, colliders, uniforms) {
  const rng = mulberry32(7771);
  const grassMat = new THREE.MeshStandardMaterial({
    map: grassTexture(), alphaTest: 0.36, side: THREE.DoubleSide, roughness: 1,
    color: 0xffffff, transparent: false
  });
  addGrassSway(grassMat, uniforms);
  const bladeGeo = makeCrossedBladesGeo(3);
  const grassList = [];
  let attempts = 0;
  while (grassList.length < 3200 && attempts++ < 20000) {
    const x = (rng() - 0.5) * 300, z = 35 + (rng() - 0.5) * 245;
    const m = meadowFactor(x, z);
    if (m < 0.2 && Math.hypot(x - SPAWN.x, z - SPAWN.z) > 35) continue;
    const h = terrainHeight(x, z);
    if (h < WATER_LEVEL + 0.55 || h > 30 || terrainSlope(x, z) > 0.35) continue;
    if (trailDistance(x, z) < 1.35) continue;
    const cd = Math.hypot(x - CAMP.x, z - CAMP.z);
    if (cd < 10.5) continue;
    const g = rng();
    const tint = g < 0.34 ? '#d7cf9a' : g < 0.6 ? '#c7c68f' : g < 0.82 ? '#b9c48d' : '#e2c67a';
    const sc = 0.55 + rng() * 0.62;
    grassList.push({
      x, y: h - 0.04, z, ry: rng() * TAU, sx: sc * (1.3 + rng() * 0.9), sy: sc * (0.7 + rng() * 0.5), sz: sc * (1.3 + rng() * 0.9),
      color: new THREE.Color(tint).multiplyScalar(0.86 + rng() * 0.28)
    });
  }
  const grass = makeInstanced(bladeGeo, grassMat, grassList, { castShadow: false, receiveShadow: true });
  scene.add(grass);

  // Shore reeds / cattails
  const reedList = [];
  attempts = 0;
  while (reedList.length < 520 && attempts++ < 16000) {
    const ang = rng() * TAU;
    const rr = 0.78 + rng() * 0.3;
    const x = LAKE.x + Math.cos(ang) * LAKE.rx * rr;
    const z = LAKE.z + Math.sin(ang) * LAKE.rz * rr;
    const h = terrainHeight(x, z);
    if (h < WATER_LEVEL - 0.45 || h > WATER_LEVEL + 0.75) continue;
    const cluster = 0.6 + noise2(x * 0.2, z * 0.2) * 0.8;
    const sc = 0.9 + rng() * 0.7;
    const tint = rng() < 0.5 ? '#c9b270' : '#b6b07a';
    reedList.push({
      x, y: Math.max(h, WATER_LEVEL - 0.15) - 0.05, z, ry: rng() * TAU,
      sx: sc * 0.55, sy: sc * (1.35 + cluster * 0.75), sz: sc * 0.55,
      color: new THREE.Color(tint).multiplyScalar(0.82 + rng() * 0.25)
    });
  }
  const reeds = makeInstanced(bladeGeo, grassMat, reedList, { castShadow: false });
  scene.add(reeds);

  // Flowers
  const flowerGeo = new THREE.IcosahedronGeometry(1, 0);
  flowerGeo.scale(0.08, 0.17, 0.08);
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, flatShading: true });
  const flowerColors = ['#f1ead6', '#f0cd4e', '#8d72c2', '#e58d3f', '#d8634b', '#b7a0e0', '#f7e7a1'];
  const flowers = [];
  attempts = 0;
  while (flowers.length < 850 && attempts++ < 12000) {
    const x = 25 + (rng() - 0.5) * 180, z = 60 + (rng() - 0.5) * 150;
    if (meadowFactor(x, z) < 0.25) continue;
    const h = terrainHeight(x, z);
    if (h < WATER_LEVEL + 0.7 || terrainSlope(x, z) > 0.3 || trailDistance(x, z) < 1.1) continue;
    if (Math.hypot(x - CAMP.x, z - CAMP.z) < 11) continue;
    const col = flowerColors[Math.floor(rng() * flowerColors.length)];
    const n = 1 + Math.floor(rng() * 3);
    for (let k = 0; k < n; k++) {
      flowers.push({
        x: x + (rng() - 0.5) * 0.5, y: h + 0.26 + rng() * 0.2, z: z + (rng() - 0.5) * 0.5,
        ry: rng() * TAU, s: 0.7 + rng() * 0.7, color: col
      });
    }
  }
  const flowerMesh = makeInstanced(flowerGeo, flowerMat, flowers, { receiveShadow: false });
  scene.add(flowerMesh);

  // Shrubs
  const shrubGeo = makeBlobGeo(13);
  const shrubMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true });
  const shrubs = [];
  attempts = 0;
  while (shrubs.length < 230 && attempts++ < 10000) {
    const x = (rng() - 0.5) * 260, z = 10 + (rng() - 0.5) * 230;
    const h = terrainHeight(x, z);
    if (h < WATER_LEVEL + 0.9 || h > 40 || terrainSlope(x, z) > 0.35) continue;
    if (trailDistance(x, z) < 3.0 || Math.hypot(x - CAMP.x, z - CAMP.z) < 16) continue;
    const m = meadowFactor(x, z);
    const forest = fbm(x * 0.011 + 40, z * 0.011 + 11, 3);
    if (forest < 0.46 && m > 0.5) continue;
    if (m < 0.2) continue;
    const s = 0.45 + rng() * 0.85;
    const col = rng() < 0.4 ? '#8a8b3f' : rng() < 0.6 ? '#6e7d3c' : '#a57a3a';
    shrubs.push({
      x, y: h + s * 0.45, z, ry: rng() * TAU, sx: s * (1.0 + rng() * 0.4), sy: s * 0.72, sz: s * (1.0 + rng() * 0.4),
      color: new THREE.Color(col).multiplyScalar(0.82 + rng() * 0.3)
    });
  }
  const shrubMesh = makeInstanced(shrubGeo, shrubMat, shrubs, { castShadow: true });
  scene.add(shrubMesh);
  return { grassCount: grassList.length, reedCount: reedList.length, flowerCount: flowers.length };
}

function buildRocks(scene, colliders) {
  const rng = mulberry32(3301);
  const rockGeo = new THREE.IcosahedronGeometry(1, 1);
  const pos = rockGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const k = 0.8 + 0.38 * noise2(x * 2.3 + y * 1.9, z * 2.1 + 5.5);
    pos.setXYZ(i, x * k * 1.25, y * k * 0.82, z * k);
  }
  rockGeo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, flatShading: true });
  const list = [];
  const cols = ['#8a877f', '#76736d', '#9a9388', '#64625e', '#a29a8c', '#7f7b72'];
  const addRock = (x, z, s, sink = 0.28, landmark = false) => {
    const h = terrainHeight(x, z);
    if (h < WATER_LEVEL - 0.1) return;
    list.push({
      x, y: h + s * (1 - sink) * 0.58, z, ry: rng() * TAU, rx: (rng() - 0.5) * 0.4, rz: (rng() - 0.5) * 0.4,
      sx: s * (0.8 + rng() * 0.5), sy: s * (0.6 + rng() * 0.4), sz: s * (0.8 + rng() * 0.5),
      color: cols[Math.floor(rng() * cols.length)]
    });
    if (landmark) addCollider(colliders, x, z, s * 0.85);
  };
  // Scattered boulders
  let attempts = 0;
  while (list.length < 170 && attempts++ < 8000) {
    const rad = Math.sqrt(rng()) * 225, ang = rng() * TAU;
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    const h = terrainHeight(x, z);
    if (h < WATER_LEVEL - 0.3 || Math.hypot(x - CAMP.x, z - CAMP.z) < 15 || trailDistance(x, z) < 2.2) continue;
    if (Math.hypot(x - SPAWN.x, z - SPAWN.z) < 8) continue;
    const s = 0.35 + Math.pow(rng(), 2.2) * 2.0 + (h > 25 ? rng() * 1.3 : 0);
    addRock(x, z, s, 0.3, s > 1.3);
  }
  // Landmark outcrops for bighorn sheep & viewpoints
  const landmarks = [
    [72, 80, 2.6], [63, 70, 1.8], [34, 76, 1.3], [-22, 62, 1.6], [-30, 74, 2.2],
    [82, 60, 2.8], [68, 92, 2.0], [-42, 48, 2.4], [56, 62, 1.2], [-8, 86, 1.4],
    [10, 3, 0.85], [-12, 2, 0.7], [23, 1, 0.8], [-25, 1.5, 1.1]
  ];
  for (const [x, z, s] of landmarks) addRock(x, z, s, 0.22, true);
  // Small shoreline stones
  for (let i = 0; i < 34; i++) {
    const ang = rng() * TAU, rr = 0.92 + rng() * 0.14;
    const x = LAKE.x + Math.cos(ang) * LAKE.rx * rr, z = LAKE.z + Math.sin(ang) * LAKE.rz * rr;
    addRock(x, z, 0.25 + rng() * 0.55, 0.32, false);
  }
  const mesh = makeInstanced(rockGeo, mat, list, { castShadow: true });
  scene.add(mesh);
  return list.length;
}

function buildFallenWood(scene, colliders) {
  const rng = mulberry32(5519);
  const logGeo = new THREE.CylinderGeometry(0.28, 0.34, 1, 8);
  logGeo.rotateZ(Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  const logs = [];
  let attempts = 0;
  while (logs.length < 26 && attempts++ < 600) {
    const x = (rng() - 0.5) * 220, z = 10 + (rng() - 0.5) * 210;
    const h = terrainHeight(x, z);
    if (h < WATER_LEVEL + 1 || h > 35 || terrainSlope(x, z) > 0.25) continue;
    if (trailDistance(x, z) < 4 || Math.hypot(x - CAMP.x, z - CAMP.z) < 22) continue;
    if (meadowFactor(x, z) > 0.35) continue;
    const len = 2.2 + rng() * 3.4, r = 0.75 + rng() * 0.5;
    logs.push({ x, y: h + 0.28 * r, z, ry: rng() * TAU, rz: (rng() - 0.5) * 0.15, sx: len, sy: r, sz: r, color: rng() < 0.5 ? '#6b543e' : '#7a6249' });
  }
  // fallen log near spawn trail for foreground interest
  logs.push({ x: 17, y: terrainHeight(17, 78) + 0.32, z: 78, ry: 1.2, sx: 4.4, sy: 1.15, sz: 1.15, color: '#735b43' });
  addCollider(colliders, 17, 78, 1.0);
  const mesh = makeInstanced(logGeo, mat, logs, { castShadow: true });
  scene.add(mesh);
}

function makeTent() {
  const group = new THREE.Group();
  const canvas = new THREE.MeshStandardMaterial({ map: clothTexture(), color: 0xd8c49b, roughness: 0.95, side: THREE.DoubleSide });
  const trim = new THREE.MeshStandardMaterial({ color: 0x5a3e2b, roughness: 0.9 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a1b12, roughness: 1, side: THREE.DoubleSide });
  const glow = new THREE.MeshBasicMaterial({ color: 0xffb15c });
  const w = 2.3, h = 2.75, len = 4.2;

  function triPlane(side) {
    const g = new THREE.BufferGeometry();
    const x1 = side * w;
    const verts = new Float32Array([
      0, h, len / 2, x1, 0.05, len / 2, x1, 0.05, -len / 2,
      0, h, len / 2, x1, 0.05, -len / 2, 0, h, -len / 2,
    ]);
    const uvs = new Float32Array([0.5, 1, 0, 0, 0, 1, 0.5, 1, 0, 1, 0.5, 0]);
    g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, canvas); m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  group.add(triPlane(-1), triPlane(1));
  // back wall
  const back = new THREE.BufferGeometry();
  back.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0.05, -len / 2, w, 0.05, -len / 2, 0, h, -len / 2], 3));
  back.computeVertexNormals();
  group.add(new THREE.Mesh(back, canvas));
  // front opening flaps
  const flapL = new THREE.BufferGeometry();
  flapL.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0.05, len / 2, -w * 0.22, 0.05, len / 2, 0, h, len / 2], 3));
  flapL.computeVertexNormals();
  const flapR = new THREE.BufferGeometry();
  flapR.setAttribute('position', new THREE.Float32BufferAttribute([w, 0.05, len / 2, 0, h, len / 2, w * 0.28, 0.05, len / 2], 3));
  flapR.computeVertexNormals();
  group.add(new THREE.Mesh(flapL, canvas), new THREE.Mesh(flapR, canvas));
  // warm interior
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.0), dark);
  inner.position.set(0, 1.05, -len / 2 + 0.06); group.add(inner);
  const glowPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.15), glow);
  glowPlane.position.set(-0.45, 1.2, -len / 2 + 0.08); group.add(glowPlane);
  // ridge pole & supports
  const poleGeo = new THREE.CylinderGeometry(0.05, 0.055, 1, 6);
  const ridge = new THREE.Mesh(poleGeo, trim); ridge.scale.y = len + 1.1; ridge.rotation.x = Math.PI / 2; ridge.position.set(0, h + 0.05, 0); group.add(ridge);
  for (const zz of [len / 2 + 0.35, -len / 2 - 0.35]) {
    const pole = new THREE.Mesh(poleGeo, trim); pole.scale.y = h + 0.3; pole.position.set(0, (h + 0.3) / 2 - 0.15, zz); group.add(pole);
  }
  // guy lines
  const lineMat = new THREE.LineBasicMaterial({ color: 0xbfae8d });
  for (const [sx, zz] of [[-1.8, 1.5], [1.8, 1.5], [-1.8, -1.5], [1.8, -1.5]]) {
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(sx > 0 ? w : -w, 0.1, zz), new THREE.Vector3(sx * 1.35, 0.02, zz * 1.15)]);
    group.add(new THREE.Line(g, lineMat));
  }
  // bedroll & lantern inside
  const bed = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.16, 1.9), new THREE.MeshStandardMaterial({ color: 0x39493e, roughness: 1 }));
  bed.position.set(0.95, 0.14, -0.65); bed.rotation.y = 0.12; group.add(bed);
  return group;
}

function makeSign(lines, width = 2.4, height = 0.9) {
  const tex = canvasTexture(512, 192, (ctx, w, h) => {
    ctx.fillStyle = '#6f4c2c'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      ctx.strokeStyle = `rgba(${i % 2 ? '40,24,10' : '180,130,80'},${0.1 + (i % 5) * 0.02})`;
      ctx.lineWidth = 1 + (i % 3);
      ctx.beginPath(); ctx.moveTo(0, i * 8 + 2); ctx.lineTo(w, i * 8 - 3); ctx.stroke();
    }
    ctx.strokeStyle = '#c9a36d'; ctx.lineWidth = 5; ctx.strokeRect(9, 9, w - 18, h - 18);
    ctx.fillStyle = '#f6e3bd'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '700 58px Georgia, serif';
    ctx.fillText(lines[0], w / 2, lines[1] ? h * 0.4 : h * 0.52);
    if (lines[1]) { ctx.font = '500 28px Georgia, serif'; ctx.fillStyle = '#d9bf93'; ctx.fillText(lines[1], w / 2, h * 0.72); }
  }, { repeat: false });
  const group = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.09), [
    new THREE.MeshStandardMaterial({ color: 0x5c3e24 }), new THREE.MeshStandardMaterial({ color: 0x5c3e24 }),
    new THREE.MeshStandardMaterial({ color: 0x5c3e24 }), new THREE.MeshStandardMaterial({ color: 0x5c3e24 }),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }), new THREE.MeshStandardMaterial({ color: 0x5c3e24 }),
  ]);
  board.position.y = 2.25; board.castShadow = true; group.add(board);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x59402a, roughness: 0.95 });
  for (const px of [-width * 0.36, width * 0.36]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 2.2, 6), postMat);
    post.position.set(px, 1.05, -0.05); post.castShadow = true; group.add(post);
  }
  return group;
}

function buildCamp(scene, colliders, fx) {
  const camp = new THREE.Group();
  const ground = terrainHeight(CAMP.x, CAMP.z);
  camp.position.set(CAMP.x, ground, CAMP.z);
  scene.add(camp);

  // Tent
  const tent = makeTent();
  tent.position.set(-2.6, 0.02, -1.8);
  tent.rotation.y = -0.22;
  camp.add(tent);
  addCollider(colliders, CAMP.x - 2.6, CAMP.z - 1.8, 3.0);

  // Campfire, 3.2m east-forward of tent
  const fire = new THREE.Group();
  fire.position.set(3.6, 0.08, -0.9);
  camp.add(fire);
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x77736b, roughness: 0.95, flatShading: true });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2 + (i % 3) * 0.04, 0), stoneMat);
    st.position.set(Math.cos(a) * 0.62, 0.08, Math.sin(a) * 0.62); st.rotation.set(i, i * 2, i * 0.3); st.castShadow = true; fire.add(st);
  }
  const logMat = new THREE.MeshStandardMaterial({ color: 0x4b3220, roughness: 0.95 });
  for (let i = 0; i < 4; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.95, 6), logMat);
    log.position.set(Math.cos(i * 1.57) * 0.18, 0.22, Math.sin(i * 1.57) * 0.18);
    log.rotation.z = 1.05; log.rotation.y = i * 1.57 + 0.5; fire.add(log);
  }
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  const flameMat2 = new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  const flames = [];
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.18 + i * 0.04, 0.55 + (i % 2) * 0.25, 6), i % 2 ? flameMat2 : flameMat);
    f.position.set((i - 1.5) * 0.11, 0.42 + (i % 2) * 0.08, (i % 2 - 0.5) * 0.12);
    fire.add(f); flames.push(f);
  }
  const fireLight = new THREE.PointLight(0xff8a3a, 26, 20, 1.8);
  fireLight.position.set(0, 1.0, 0); fire.add(fireLight);
  fx.fireLight = fireLight; fx.flames = flames; fx.fireWorld = new THREE.Vector3(CAMP.x + 3.6, ground + 0.6, CAMP.z - 0.9);
  addCollider(colliders, CAMP.x + 3.6, CAMP.z - 0.9, 1.15);

  // Smoke sprites
  const smokeTex = smokeTexture();
  fx.smoke = [];
  for (let i = 0; i < 16; i++) {
    const sm = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0, depthWrite: false, color: 0xd8cfc2 }));
    sm.userData = { phase: i / 16, drift: Math.random() * 2 - 1 };
    scene.add(sm); fx.smoke.push(sm);
  }

  // Log benches
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.95 });
  for (const [bx, bz, ry] of [[4.4, 1.6, 0.45], [1.2, -3.1, -0.85]]) {
    const bench = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 2.5, 8), benchMat);
    bench.rotation.z = Math.PI / 2; bench.rotation.y = ry;
    bench.position.set(bx, 0.28, bz); bench.castShadow = true; bench.receiveShadow = true; camp.add(bench);
    addCollider(colliders, CAMP.x + bx, CAMP.z + bz, 0.9);
  }

  // Supply crates & camp table
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x92734c, roughness: 0.9 });
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.72, 0.82), crateMat);
  crate.position.set(5.9, 0.36, -3.4); crate.rotation.y = 0.28; crate.castShadow = true; crate.receiveShadow = true; camp.add(crate);
  const crate2 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.65), new THREE.MeshStandardMaterial({ color: 0x7c8a66, roughness: 0.9 }));
  crate2.position.set(6.1, 0.97, -3.45); crate2.rotation.y = -0.2; crate2.castShadow = true; camp.add(crate2);
  addCollider(colliders, CAMP.x + 5.9, CAMP.z - 3.4, 1.0);

  // Lantern on crate
  const lantern = new THREE.Group();
  const lMetal = new THREE.MeshStandardMaterial({ color: 0x2b2a27, roughness: 0.55, metalness: 0.6 });
  const lGlass = new THREE.MeshBasicMaterial({ color: 0xffc56e });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.08, 8), lMetal); base.position.y = 0.04; lantern.add(base);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.3, 8), lGlass); glass.position.y = 0.24; lantern.add(glass);
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.12, 8), lMetal); top.position.y = 0.45; lantern.add(top);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.015, 5, 12, Math.PI), lMetal); handle.position.y = 0.51; lantern.add(handle);
  lantern.position.set(5.75, 0.72, -3.28); camp.add(lantern);
  const lanternLight = new THREE.PointLight(0xffb55c, 8, 11, 2);
  lanternLight.position.set(5.75, 1.2, -3.2); camp.add(lanternLight);
  fx.lanternLight = lanternLight;

  // Sign near the trail
  const sign = makeSign(['TIMBERLINE RIDGE', 'WILDERNESS RESERVE · EST. 1894']);
  const sx = CAMP.x + 8.2, sz = CAMP.z - 9.5;
  sign.position.set(sx, terrainHeight(sx, sz) - 0.05, sz);
  sign.rotation.y = 0.28;
  scene.add(sign);

  // String lights between tent ridge & a post
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 2.8, 6), new THREE.MeshStandardMaterial({ color: 0x4e3a27 }));
  post.position.set(6.8, 1.4, -1.8); post.castShadow = true; camp.add(post);
  const stringMat = new THREE.LineBasicMaterial({ color: 0x2d241c });
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const x = lerp(-1.4, 6.8, t), z = lerp(-1.8, -1.8, t) + Math.sin(t * Math.PI) * 0.1;
    const y = lerp(2.72, 2.75, t) - Math.sin(t * Math.PI) * 0.72;
    pts.push(new THREE.Vector3(x, y, z));
    if (i > 0 && i < 10 && i % 2 === 0) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 5), new THREE.MeshBasicMaterial({ color: i % 4 === 0 ? 0xffc36b : 0xffdf9e }));
      bulb.position.set(x, y - 0.07, z); camp.add(bulb);
    }
  }
  camp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), stringMat));

  // Potted plants / small props for lived-in feel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.85, 10), new THREE.MeshStandardMaterial({ color: 0x4d5d6b, roughness: 0.6, metalness: 0.3 }));
  barrel.position.set(7.4, 0.42, 1.4); barrel.castShadow = true; camp.add(barrel);
  const barrelTop = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 10), new THREE.MeshStandardMaterial({ color: 0x7a8b9a, roughness: 0.5, metalness: 0.4 }));
  barrelTop.position.set(7.4, 0.86, 1.4); camp.add(barrelTop);
}

function buildDock(scene, colliders) {
  // A small timber dock and canoe at the southern shore near the end of the trail.
  const group = new THREE.Group();
  const shoreZ = 1.5, dockEndZ = -9.0, dx = 2.6;
  const mats = {
    plank: new THREE.MeshStandardMaterial({ color: 0x8a6b48, roughness: 0.95 }),
    post: new THREE.MeshStandardMaterial({ color: 0x5d4630, roughness: 0.95 }),
    red: new THREE.MeshStandardMaterial({ color: 0x9e3b2c, roughness: 0.6 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2b1e17, roughness: 0.9, side: THREE.DoubleSide }),
  };
  const deckY = WATER_LEVEL + 0.42;
  for (let z = shoreZ; z >= dockEndZ; z -= 0.62) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.11, 0.52), mats.plank);
    plank.position.set(dx, deckY, z); plank.rotation.y = (Math.sin(z * 1.7) * 0.025); plank.castShadow = true; plank.receiveShadow = true; group.add(plank);
  }
  for (const px of [dx - 1.15, dx + 1.15]) {
    for (const pz of [-1.5, -5.2, -8.6]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.2, 7), mats.post);
      post.position.set(px, deckY - 0.9, pz); post.castShadow = true; group.add(post);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 10.5), mats.plank);
    rail.position.set(px, deckY + 0.55, (shoreZ + dockEndZ) / 2 - 0.2); group.add(rail);
    for (const pz of [-1.6, -5.2, -8.7]) {
      const rp = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.65, 6), mats.post);
      rp.position.set(px, deckY + 0.28, pz); group.add(rp);
    }
  }
  // Canoe moored beside the dock
  const canoe = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), mats.red);
  hull.scale.set(0.52, 0.26, 2.25); hull.castShadow = true; canoe.add(hull);
  const cavity = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), mats.dark);
  cavity.scale.set(0.43, 0.2, 2.08); cavity.position.y = 0.09; canoe.add(cavity);
  for (const sz of [-0.65, 0.25]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.28), mats.plank); seat.position.set(0, 0.16, sz); canoe.add(seat);
  }
  const paddle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.9, 5), mats.plank);
  paddle.rotation.z = 1.1; paddle.rotation.y = 0.3; paddle.position.set(0.3, 0.26, 0.1); canoe.add(paddle);
  canoe.position.set(dx + 2.0, WATER_LEVEL + 0.06, -4.4); canoe.rotation.y = 0.06; group.add(canoe);
  scene.add(group);
  return { dx, deckY, canoe };
}

function buildAtmosphere(scene) {
  const rng = mulberry32(888);
  // Pollen / dust motes
  const count = 260;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (rng() - 0.5) * 46; pos[i * 3 + 1] = rng() * 12 + 0.5; pos[i * 3 + 2] = (rng() - 0.5) * 46;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const tex = canvasTexture(32, 32, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(0.4, 'rgba(255,220,160,0.55)'); g.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }, { repeat: false });
  const mat = new THREE.PointsMaterial({ size: 0.14, map: tex, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffe4b0, sizeAttenuation: true });
  const motes = new THREE.Points(geo, mat);
  motes.frustumCulled = false; scene.add(motes);

  // Drifting leaves
  const leafGeo = new THREE.PlaneGeometry(0.14, 0.09);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.8 });
  const leafRng = mulberry32(299);
  const leaves = [];
  for (let i = 0; i < 34; i++) {
    const m = new THREE.Mesh(leafGeo, leafMat.clone());
    m.material.color.set(['#d99a36', '#c46a2a', '#b74b2a', '#e2b54a', '#8d8c3c'][i % 5]);
    m.userData = { ox: (leafRng() - 0.5) * 46, oz: (leafRng() - 0.5) * 46, oy: 0.5 + leafRng() * 9, ph: leafRng() * TAU, sp: 0.25 + leafRng() * 0.4, spin: leafRng() * 2 + 1 };
    scene.add(m); leaves.push(m);
  }

  // Distant uncatchable bird flock (ambient life)
  const flock = new THREE.Group();
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x23201c, side: THREE.DoubleSide });
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.75, 0.08, -0.15, 0.22, 0, 0.3], 3));
  wingGeo.computeVertexNormals();
  const flyers = [];
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Group();
    const l = new THREE.Mesh(wingGeo, birdMat); const r = new THREE.Mesh(wingGeo, birdMat); r.scale.x = -1;
    b.add(l, r); b.userData = { l, r, ox: (i % 3 - 1) * 3.2 + (i > 5 ? 1.6 : 0), oz: Math.floor(i / 3) * 2.6, ph: i * 1.3 };
    flock.add(b); flyers.push(b);
  }
  scene.add(flock);

  // Fireflies for dusk
  const ffCount = 90;
  const ffPos = new Float32Array(ffCount * 3);
  const ffBase = [];
  for (let i = 0; i < ffCount; i++) {
    const x = 10 + (rng() - 0.5) * 110, z = 55 + (rng() - 0.5) * 110;
    const y = terrainHeight(x, z) + 0.6 + rng() * 2.0;
    ffBase.push({ x, y, z, ph: rng() * TAU, sp: 0.4 + rng() * 0.8 });
    ffPos[i * 3] = x; ffPos[i * 3 + 1] = y; ffPos[i * 3 + 2] = z;
  }
  const ffGeo = new THREE.BufferGeometry(); ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const ffMat = new THREE.PointsMaterial({ size: 0.22, map: tex, color: 0xffe680, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const fireflies = new THREE.Points(ffGeo, ffMat); fireflies.frustumCulled = false; scene.add(fireflies);

  return { motes, leaves, flock, flyers, fireflies, ffBase, ffGeo, ffMat, moteMat: mat };
}

export function buildWorld(scene, colliders) {
  const uniforms = { uTime: { value: 0 } };
  const treeStats = buildTrees(scene, colliders);
  const coverStats = buildGroundCover(scene, colliders, uniforms);
  const rockCount = buildRocks(scene, colliders);
  buildFallenWood(scene, colliders);
  const fx = {};
  buildCamp(scene, colliders, fx);
  const dock = buildDock(scene, colliders);
  const atmo = buildAtmosphere(scene);
  // A couple more colliders: sign, dock rails
  addCollider(colliders, CAMP.x + 8.2, CAMP.z - 9.5, 0.8);

  function update(dt, elapsed, camera, night) {
    uniforms.uTime.value = elapsed;
    // campfire flicker
    const flick = 0.82 + Math.sin(elapsed * 11.3) * 0.1 + Math.sin(elapsed * 23.7 + 1.2) * 0.07;
    if (fx.fireLight) fx.fireLight.intensity = 24 * flick;
    if (fx.lanternLight) fx.lanternLight.intensity = 7.5 + Math.sin(elapsed * 5.1) * 0.8;
    if (fx.flames) fx.flames.forEach((f, i) => {
      const s = 1 + Math.sin(elapsed * (7 + i * 2.1) + i * 1.7) * 0.2;
      f.scale.set(0.85 + s * 0.15, s, 0.85 + s * 0.15);
      f.rotation.y = elapsed * (0.6 + i * 0.2);
    });
    // smoke
    if (fx.smoke && fx.fireWorld) {
      for (const sm of fx.smoke) {
        const ph = (elapsed * 0.075 + sm.userData.phase) % 1;
        const rise = ph * 16;
        sm.position.set(
          fx.fireWorld.x + ph * 4.2 + Math.sin(ph * 7 + sm.userData.phase * 9) * 0.9 + sm.userData.drift * 0.4,
          fx.fireWorld.y + 0.5 + rise,
          fx.fireWorld.z + Math.sin(ph * 5.2 + sm.userData.phase * 17) * 0.8 - ph * 1.6
        );
        const sc = 0.45 + ph * 4.2;
        sm.scale.setScalar(sc);
        sm.material.opacity = Math.sin(Math.min(1, ph * 1.1) * Math.PI) * 0.34 * (1 - ph * 0.35);
        sm.material.rotation = ph * 0.7 + sm.userData.phase * 6;
      }
    }
    // motes follow camera
    if (atmo.motes) {
      atmo.motes.position.set(camera.position.x, Math.max(0, camera.position.y - 3), camera.position.z);
      atmo.moteMat.opacity = 0.32 + night * 0.25;
      atmo.motes.rotation.y = elapsed * 0.012;
    }
    // leaves
    if (atmo.leaves) {
      for (const m of atmo.leaves) {
        const u = m.userData;
        const ph = u.ph + elapsed * u.sp;
        const x = camera.position.x + u.ox + Math.sin(ph * 0.8) * 3.2 + ((elapsed * 0.6 * u.sp) % 8) - 4;
        const z = camera.position.z + u.oz + Math.cos(ph * 0.6) * 3.0;
        const py = ((u.oy - elapsed * u.sp * 0.55) % 9 + 9) % 9;
        m.position.set(x, terrainHeight(x, z) + 0.2 + py, z);
        m.rotation.set(ph * u.spin, ph * u.spin * 0.7, ph * 0.5);
      }
    }
    // ambient flock circles far over the lake
    if (atmo.flock) {
      const a = elapsed * 0.045;
      atmo.flock.position.set(-25 + Math.cos(a) * 95, 62 + Math.sin(a * 1.7) * 6, -70 + Math.sin(a) * 78);
      atmo.flock.rotation.y = -a;
      for (const b of atmo.flyers) {
        const u = b.userData;
        const flap = Math.sin(elapsed * 5.2 + u.ph) * 0.55;
        u.l.rotation.z = flap; u.r.rotation.z = -flap;
        b.position.set(u.ox, Math.sin(elapsed * 0.6 + u.ph) * 0.4, u.oz);
      }
    }
    // fireflies at dusk
    if (atmo.fireflies) {
      atmo.ffMat.opacity = clamp(night * 1.15, 0, 0.95);
      if (night > 0.02) {
        const p = atmo.ffGeo.attributes.position;
        for (let i = 0; i < atmo.ffBase.length; i++) {
          const b = atmo.ffBase[i];
          p.setXYZ(i, b.x + Math.sin(elapsed * b.sp + b.ph) * 1.8, b.y + Math.sin(elapsed * b.sp * 1.3 + b.ph * 2) * 0.55, b.z + Math.cos(elapsed * b.sp * 0.8 + b.ph) * 1.8);
        }
        p.needsUpdate = true;
      }
    }
    // canoe bob
    if (dock.canoe) {
      dock.canoe.position.y = WATER_LEVEL + 0.06 + Math.sin(elapsed * 0.9) * 0.025;
      dock.canoe.rotation.z = Math.sin(elapsed * 0.7 + 1) * 0.025;
    }
  }

  return { update, stats: { ...treeStats, ...coverStats, rockCount }, fx, dock, atmo, uniforms };
}
