// ============================================================================
// Geometry merging + distance LOD helpers for procedural animals.
// Collapses each animated limb group into one mesh per material (near LOD) and
// bakes the whole animal into a single vertex-coloured mesh (far LOD).
// ============================================================================
import * as THREE from 'three';

const _rel = new THREE.Matrix4();
const _inv = new THREE.Matrix4();
const _col = new THREE.Color();

function collectMeshes(node, stops, out) {
  for (const ch of node.children) {
    if (ch.isMesh) out.push(ch);
    else if (stops.includes(ch)) continue;
    else if (ch.children && ch.children.length) collectMeshes(ch, stops, out);
  }
}

// Concatenate transformed geometries into one BufferGeometry.
// parts: [{ geo, matrix, color?: [r,g,b] }]  (color only used when useColor is true)
function concatParts(parts, { useColor = false, wantUV = false } = {}) {
  let total = 0;
  const prepared = [];
  for (const p of parts) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    g.applyMatrix4(p.matrix);
    const pos = g.attributes.position;
    if (!pos) { g.dispose(); continue; }
    total += pos.count;
    prepared.push({ g, count: pos.count, p });
  }
  if (total === 0) return null;

  const positions = new Float32Array(total * 3);
  const normals = new Float32Array(total * 3);
  const uvs = wantUV ? new Float32Array(total * 2) : null;
  const colors = useColor ? new Float32Array(total * 3) : null;

  let vOff = 0;
  for (const { g, count, p } of prepared) {
    const pos = g.attributes.position;
    positions.set(pos.array.subarray(0, count * 3), vOff * 3);
    const nor = g.attributes.normal;
    if (nor && nor.array.length >= count * 3) normals.set(nor.array.subarray(0, count * 3), vOff * 3);
    else {
      // fall back to upward normals if a geometry lacks them
      for (let i = 0; i < count; i++) { normals[(vOff + i) * 3 + 1] = 1; }
    }
    if (uvs) {
      const uv = g.attributes.uv;
      if (uv && uv.array.length >= count * 2) uvs.set(uv.array.subarray(0, count * 2), vOff * 2);
    }
    if (colors) {
      const ca = g.attributes.color;
      if (ca && ca.array.length >= count * 3) {
        colors.set(ca.array.subarray(0, count * 3), vOff * 3);
      } else {
        const c = p.color || [1, 1, 1];
        for (let i = 0; i < count; i++) {
          colors[(vOff + i) * 3] = c[0]; colors[(vOff + i) * 3 + 1] = c[1]; colors[(vOff + i) * 3 + 2] = c[2];
        }
      }
    }
    vOff += count;
    g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  if (uvs) out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (colors) out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}

/**
 * Merge every static mesh under `group` (descending into plain sub-groups but
 * stopping at animated sub-groups listed in `stops`) into one mesh per material.
 * Returns the number of meshes after merging.
 */
export function mergeSubtreeByMaterial(group, stops = []) {
  if (!group) return 0;
  group.updateWorldMatrix(true, true);
  _inv.copy(group.matrixWorld).invert();

  const meshes = [];
  collectMeshes(group, stops, meshes);
  if (meshes.length === 0) return 0;

  const buckets = new Map();
  for (const m of meshes) {
    const mat = m.material;
    if (!mat || Array.isArray(mat)) continue;
    let b = buckets.get(mat.uuid);
    if (!b) { b = { mat, parts: [], meshes: [] }; buckets.set(mat.uuid, b); }
    _rel.multiplyMatrices(_inv, m.matrixWorld);
    b.parts.push({ geo: m.geometry, matrix: _rel.clone() });
    b.meshes.push(m);
  }

  for (const b of buckets.values()) {
    // remove the source meshes from the tree
    for (const m of b.meshes) m.parent && m.parent.remove(m);
    let geo;
    if (b.meshes.length === 1 && b.meshes[0].parent === group && isIdentityish(b.meshes[0])) {
      geo = b.meshes[0].geometry;
    } else {
      const allUV = b.parts.every(p => p.geo.attributes.uv);
      geo = concatParts(b.parts, { useColor: false, wantUV: allUV || !!b.mat.map });
    }
    if (!geo) continue;
    const merged = new THREE.Mesh(geo, b.mat);
    merged.castShadow = true;
    merged.receiveShadow = false;
    merged.name = 'merged';
    group.add(merged);
  }
  return group.children.reduce((n, c) => n + (c.isMesh ? 1 : 0), 0);
}

function isIdentityish(m) {
  // direct child with an identity transform relative to the group can be reused as-is
  return m.position.lengthSq() < 1e-10 && Math.abs(m.quaternion.w) > 0.999999 && Math.abs(m.scale.x - 1) < 1e-6;
}

let _proxyMat = null;
export function proxyMaterial() {
  if (!_proxyMat) _proxyMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.92, metalness: 0, flatShading: false,
  });
  return _proxyMat;
}

/**
 * Bake the full subtree into a single vertex-coloured mesh (relative to `modelRoot`).
 * Returns a Mesh parented to nothing with identity transform; castShadow off.
 */
export function bakeVertexColoredProxy(modelRoot) {
  modelRoot.updateWorldMatrix(true, true);
  _inv.copy(modelRoot.matrixWorld).invert();
  const parts = [];
  modelRoot.traverse(o => {
    if (!o.isMesh || !o.visible && o.visible === false) return;
    const mat = o.material;
    if (!mat || Array.isArray(mat)) return;
    _rel.multiplyMatrices(_inv, o.matrixWorld);
    const hasVC = !!mat.vertexColors && !!o.geometry.attributes.color;
    if (hasVC) {
      parts.push({ geo: o.geometry, matrix: _rel.clone() });
    } else {
      _col.copy(mat.color || new THREE.Color(0xffffff));
      parts.push({ geo: o.geometry, matrix: _rel.clone(), color: [_col.r, _col.g, _col.b] });
    }
  });
  const geo = concatParts(parts, { useColor: true, wantUV: false });
  if (!geo) return null;
  const mesh = new THREE.Mesh(geo, proxyMaterial());
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = true;
  mesh.name = 'far-proxy';
  return mesh;
}

/** Merge the static meshes of an animal's parts (quads + birds) in place. */
export function compactAnimalModel(parts, isBird) {
  mergeSubtreeByMaterial(parts.head, []);
  mergeSubtreeByMaterial(parts.neck, [parts.head]);
  if (isBird) {
    const stops = [parts.neck, parts.tail, ...(parts.wings || []), ...(parts.legs || [])];
    mergeSubtreeByMaterial(parts.body, stops);
    for (const w of parts.wings || []) mergeSubtreeByMaterial(w, []);
    if (parts.tail) {
      mergeSubtreeByMaterial(parts.tail, parts.fan ? [parts.fan] : []);
      if (parts.fan) mergeSubtreeByMaterial(parts.fan, []);
    }
    for (const l of parts.legs || []) mergeSubtreeByMaterial(l, []);
  } else {
    mergeSubtreeByMaterial(parts.torso, [parts.neck, parts.tail].filter(Boolean));
    if (parts.tail) mergeSubtreeByMaterial(parts.tail, []);
    for (const l of parts.legs || []) mergeSubtreeByMaterial(l, []);
  }
}
