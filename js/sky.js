import * as THREE from 'three';
import { clamp, lerp, smoothstep, TAU } from './utils.js';
import { WATER_LEVEL, LAKE } from './terrain.js';

const skyVert = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_Position.z = gl_Position.w * 0.99995;
}`;

const skyFrag = /* glsl */`
precision highp float;
varying vec3 vDir;
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform float uTime;
uniform float uNight;
uniform float uCloud;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(13.1, 7.7); a *= 0.5; }
  return v;
}
void main() {
  vec3 dir = normalize(vDir);
  float h = max(dir.y, 0.0);
  vec3 col = mix(uHorizon, uTop, pow(h, 0.52));
  float sd = max(dot(dir, uSunDir), 0.0);
  // warm scattering around the sun and along the horizon
  float horizBand = 1.0 - smoothstep(0.0, 0.55, h);
  col += uSunColor * pow(sd, 5.0) * 0.30 * horizBand;
  col += uSunColor * pow(sd, 36.0) * 0.55;
  // horizon haze opposite the sun
  col += uHorizon * 0.12 * (1.0 - smoothstep(0.0, 0.25, h));
  // sun disc
  float disc = smoothstep(0.99955, 0.99982, sd);
  col = mix(col, uSunColor * 4.0, disc * smoothstep(-0.055, 0.01, uSunDir.y));
  // clouds
  if (dir.y > 0.005) {
    vec2 p = dir.xz / (dir.y + 0.16) * 1.15;
    p += vec2(uTime * 0.006, uTime * 0.0025);
    float warp = fbm(p * 0.7 + 3.0);
    float n = fbm(p * 1.45 + warp * 0.8);
    float n2 = fbm(p * 1.45 + warp * 0.8 + uSunDir.xz * 0.09);
    float cover = smoothstep(0.62 - uCloud * 0.14, 0.86, n + 0.1 * n2);
    cover *= smoothstep(0.015, 0.2, dir.y);
    float lit = clamp(0.55 + (n - n2) * 3.0, 0.0, 1.0);
    float lowSun = 1.0 - smoothstep(0.05, 0.55, uSunDir.y);
    vec3 cloudShade = mix(vec3(0.38, 0.42, 0.52), vec3(0.11, 0.14, 0.22), uNight);
    vec3 cloudLit = mix(vec3(1.0, 0.94, 0.86), uSunColor * 1.35, 0.45 + lowSun * 0.45);
    cloudLit = mix(cloudLit, uSunColor * 0.95, lowSun * 0.65);
    vec3 cloudCol = mix(cloudShade, cloudLit, lit);
    cloudCol += uSunColor * pow(sd, 12.0) * 0.45;
    col = mix(col, cloudCol, cover * 0.88);
  }
  // stars and faint moon glow at night
  if (uNight > 0.02 && dir.y > 0.02) {
    vec2 sp = dir.xz / (dir.y + 0.35) * 130.0;
    vec2 cell = floor(sp);
    float rnd = hash(cell);
    vec2 offs = fract(sp) - 0.5;
    float star = smoothstep(0.09, 0.0, length(offs + (vec2(hash(cell + 7.0), hash(cell + 19.0)) - 0.5) * 0.6));
    float twinkle = 0.65 + 0.35 * sin(uTime * 2.3 + rnd * 60.0);
    col += vec3(0.8, 0.88, 1.0) * step(0.93, rnd) * star * twinkle * uNight * 1.6;
    float md = max(dot(dir, -uSunDir * vec3(1.0, -1.0, 1.0) + vec3(0.0, 0.25, 0.0)), 0.0);
    col += vec3(0.62, 0.72, 0.95) * pow(max(dot(dir, normalize(vec3(0.35, 0.55, 0.55))), 0.0), 240.0) * uNight * 2.2;
  }
  // slight dithering
  col += (hash(gl_FragCoord.xy) - 0.5) * 0.012;
  gl_FragColor = vec4(col, 1.0);
}`;

const waterVert = /* glsl */`
uniform float uTime;
varying vec3 vWorld;
varying float vFogDepth;
void main() {
  vec3 p = position;
  float w = sin(p.x * 0.32 + uTime * 0.75) * 0.055 + sin(p.z * 0.55 - uTime * 0.6 + p.x * 0.12) * 0.045;
  p.y += w;
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vWorld = wp.xyz;
  vec4 mv = viewMatrix * wp;
  vFogDepth = length(mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;

const waterFrag = /* glsl */`
precision highp float;
varying vec3 vWorld;
varying float vFogDepth;
uniform float uTime;
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uNight;
float waveH(vec2 p) {
  return sin(p.x * 0.36 + uTime * 0.85) * 0.065 + sin(p.y * 0.52 - uTime * 0.62 + p.x * 0.14) * 0.05
       + sin(p.x * 1.45 + p.y * 1.12 + uTime * 1.7) * 0.022 + sin(p.x * 2.9 - p.y * 2.2 - uTime * 2.1) * 0.01;
}
void main() {
  vec2 p = vWorld.xz;
  float e = 0.22;
  float hC = waveH(p), hX = waveH(p + vec2(e, 0.0)), hZ = waveH(p + vec2(0.0, e));
  vec3 n = normalize(vec3(hC - hX, e * 0.55, hC - hZ));
  vec3 viewDir = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - clamp(dot(n, viewDir), 0.0, 1.0), 3.2);
  fres = mix(0.06, 0.88, fres);
  vec3 refl = reflect(-viewDir, n);
  vec3 reflCol = mix(uHorizon, uTop, pow(clamp(refl.y, 0.0, 1.0), 0.45));
  // darken reflection below horizon
  reflCol = mix(reflCol * 0.55, reflCol, smoothstep(-0.08, 0.15, refl.y));
  float deep = smoothstep(0.15, 0.8, 1.0 - clamp(viewDir.y * 3.0, 0.0, 1.0));
  vec3 base = mix(vec3(0.16, 0.36, 0.36), vec3(0.035, 0.11, 0.15), deep);
  base *= mix(1.0, 0.32, uNight);
  vec3 col = mix(base, reflCol, fres);
  float spec = pow(max(dot(reflect(-viewDir, n), uSunDir), 0.0), 180.0);
  col += uSunColor * spec * 3.2 * (1.0 - uNight * 0.75);
  float glint = pow(max(dot(reflect(-viewDir, n), uSunDir), 0.0), 14.0);
  col += uSunColor * glint * 0.16;
  // soft ripples/foam streaks
  float streak = smoothstep(0.72, 0.9, sin(vWorld.x * 1.2 + waveH(p) * 90.0 + uTime) * 0.5 + 0.5);
  col += vec3(0.55, 0.62, 0.6) * streak * 0.025;
  float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
  col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}`;

const C = (hex) => new THREE.Color(hex);
const COLORS = {
  goldenTop: C('#2f5d99'), goldenHorizon: C('#f0ab77'), goldenSun: C('#ffd39a'),
  duskTop: C('#22336b'), duskHorizon: C('#f07950'), duskSun: C('#ff9e62'),
  twilightTop: C('#0d1738'), twilightHorizon: C('#5e3556'), twilightSun: C('#c96b54'),
  nightTop: C('#050b1b'), nightHorizon: C('#111f3a'), nightSun: C('#6f8fc4'),
};

export function createEnvironment(scene, camera) {
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: skyVert, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: C('#2f5d99').clone() }, uHorizon: { value: C('#f0ab77').clone() },
      uSunColor: { value: C('#ffd39a').clone() }, uSunDir: { value: new THREE.Vector3(-0.5, 0.3, -0.7).normalize() },
      uTime: { value: 0 }, uNight: { value: 0 }, uCloud: { value: 0.5 },
    }
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 22), skyMat);
  sky.frustumCulled = false; sky.renderOrder = -10; sky.name = 'sky';
  scene.add(sky);

  // Water plane
  const waterGeo = new THREE.PlaneGeometry(150, 150, 80, 80);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.ShaderMaterial({
    vertexShader: waterVert, fragmentShader: waterFrag,
    uniforms: {
      uTime: { value: 0 }, uTop: { value: C('#2f5d99').clone() }, uHorizon: { value: C('#f0ab77').clone() },
      uSunDir: { value: new THREE.Vector3() }, uSunColor: { value: C('#ffd39a').clone() },
      uFogColor: { value: C('#d8a47f').clone() }, uFogDensity: { value: 0.0021 }, uNight: { value: 0 },
    }
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.set(LAKE.x, WATER_LEVEL, LAKE.z);
  water.name = 'water';
  scene.add(water);

  // Sun
  const sun = new THREE.DirectionalLight(0xffd2a0, 3.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 300;
  sun.shadow.camera.left = -68; sun.shadow.camera.right = 68;
  sun.shadow.camera.top = 68; sun.shadow.camera.bottom = -68;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
  scene.add(sun); scene.add(sun.target);

  const fill = new THREE.DirectionalLight(0xffb27a, 0.45);
  fill.position.set(60, 28, 80);
  scene.add(fill);
  const moon = new THREE.DirectionalLight(0x8fa9e6, 0.0);
  moon.position.set(40, 80, -30);
  scene.add(moon);

  const hemi = new THREE.HemisphereLight(0xbbd5ff, 0x5a4630, 0.85);
  scene.add(hemi);
  const ambient = new THREE.AmbientLight(0xffe0bf, 0.22);
  scene.add(ambient);

  scene.fog = new THREE.FogExp2(0xd9a67f, 0.0022);

  const wind = { dir: new THREE.Vector2(0.74, -0.67).normalize(), speed: 3.4, gust: 0, time: 0 };
  const state = {
    sunDir: new THREE.Vector3(), sunElevation: 0.3, hour: 16.7, night: 0,
    topColor: new THREE.Color(), horizonColor: new THREE.Color(), sunColor: new THREE.Color(), fogColor: new THREE.Color(),
    fogDensity: 0.0022, daylight: 1, exposure: 1.0, cloud: 0.5,
  };
  const tmpA = new THREE.Color();

  function update(hour, dt, focusPos, elapsed) {
    wind.time += dt;
    wind.speed = 3.1 + Math.sin(wind.time * 0.11) * 0.7 + Math.sin(wind.time * 0.37 + 1.3) * 0.35;
    wind.dir.set(0.74 + Math.sin(wind.time * 0.03) * 0.06, -0.67 + Math.cos(wind.time * 0.027) * 0.05).normalize();

    const t = clamp((hour - 15.4) / (20.05 - 15.4), 0, 1.35);
    const elevDeg = lerp(27, -11, t);
    const el = THREE.MathUtils.degToRad(elevDeg);
    const az = THREE.MathUtils.degToRad(lerp(36, 80, clamp(t, 0, 1.1)));
    const sd = state.sunDir.set(-Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
    state.sunElevation = el;
    state.hour = hour;

    const elev = elevDeg;
    const night = smoothstep(-2, -10, elev);
    state.night = night;
    const day = smoothstep(-5, 6, elev);

    if (elev > 8) {
      const k = smoothstep(8, 24, elev);
      state.topColor.copy(COLORS.duskTop).lerp(COLORS.goldenTop, k);
      state.horizonColor.copy(COLORS.duskHorizon).lerp(COLORS.goldenHorizon, k);
      state.sunColor.copy(COLORS.duskSun).lerp(COLORS.goldenSun, k);
    } else if (elev > -2) {
      const k = smoothstep(-2, 8, elev);
      state.topColor.copy(COLORS.twilightTop).lerp(COLORS.duskTop, k);
      state.horizonColor.copy(COLORS.twilightHorizon).lerp(COLORS.duskHorizon, k);
      state.sunColor.copy(COLORS.twilightSun).lerp(COLORS.duskSun, k);
    } else {
      const k = smoothstep(-2, -10, elev);
      state.topColor.copy(COLORS.duskTop).lerp(COLORS.nightTop, k);
      state.horizonColor.copy(COLORS.duskHorizon).lerp(COLORS.nightHorizon, k);
      state.sunColor.copy(COLORS.duskSun).lerp(COLORS.nightSun, k);
    }
    state.daylight = day;
    state.fogDensity = lerp(0.0023, 0.0021, day) + night * 0.0006;
    state.fogColor.copy(state.horizonColor).lerp(state.topColor, 0.22);
    state.exposure = lerp(1.2, 0.95, day) + night * 0.15;

    scene.fog.color.copy(state.fogColor);
    scene.fog.density = state.fogDensity;

    const u = skyMat.uniforms;
    u.uTop.value.copy(state.topColor); u.uHorizon.value.copy(state.horizonColor);
    u.uSunColor.value.copy(state.sunColor); u.uSunDir.value.copy(sd);
    u.uTime.value = elapsed; u.uNight.value = night; u.uCloud.value = state.cloud;
    sky.position.copy(camera.position);

    const wu = waterMat.uniforms;
    wu.uTime.value = elapsed; wu.uTop.value.copy(state.topColor); wu.uHorizon.value.copy(state.horizonColor);
    wu.uSunDir.value.copy(sd); wu.uSunColor.value.copy(state.sunColor); wu.uFogColor.value.copy(state.fogColor);
    wu.uFogDensity.value = state.fogDensity; wu.uNight.value = night;

    // Shadow-casting sun follows the action
    const fx = focusPos ? focusPos.x : 0, fz = focusPos ? focusPos.z : 0;
    sun.target.position.set(fx, 0, fz);
    sun.position.set(fx + sd.x * 130, Math.max(20, sd.y * 130), fz + sd.z * 130);
    sun.color.copy(state.sunColor);
    sun.intensity = day * lerp(2.7, 3.6, smoothstep(6, 22, elev));

    hemi.color.copy(state.topColor).lerp(new THREE.Color(0xbcd4ff), 0.55);
    hemi.groundColor.set(0x5c4a34).multiplyScalar(lerp(0.5, 1, day));
    hemi.intensity = lerp(0.28, 0.95, day);

    ambient.color.copy(state.horizonColor).lerp(new THREE.Color(0xffe4c4), 0.6);
    ambient.intensity = lerp(0.25, 0.22, day);
    fill.color.copy(state.horizonColor); fill.intensity = day * 0.42;
    fill.position.set(fx - sd.x * 90, 35, fz - sd.z * 90);

    moon.intensity = night * 0.42;
    moon.position.set(fx + 55, 95, fz - 45);

    return state;
  }

  return { sky, water, sun, hemi, fill, moon, ambient, wind, state, update, skyMat, waterMat };
}
