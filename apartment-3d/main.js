import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { STYLES, createMaterials, applyStyle } from './styles.js';
import { buildWorld, buildSurroundings, WX, WZ, ROOMS, TERRACES, FLOOR, WALLS, H, floorAt } from './world.js';
import { GEN } from './textures.js';

const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const MOBILE = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
document.body.classList.toggle('mobile', MOBILE);
const CAPTURE = /capture/.test(location.hash);

// ---------------- renderer / scene ----------------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: CAPTURE });
let DPR = Math.min(devicePixelRatio, 2);
renderer.setPixelRatio(DPR);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.localClippingEnabled = true;
$('#stage').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.05, 12000);
camera.rotation.order = 'YXZ';

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.fog = new THREE.Fog(0xcfdcea, 250, 4200);

const sky = new Sky(); sky.scale.setScalar(9000); scene.add(sky);
const skyU = sky.material.uniforms;
skyU.mieCoefficient.value = 0.0025; skyU.mieDirectionalG.value = 0.82;

const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(MOBILE ? 2048 : 4096, MOBILE ? 2048 : 4096);
Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 120 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
sun.target.position.set(0, 0, 2);
const hemi = new THREE.HemisphereLight(0xdfe9f5, 0xa89a88, 0.8); scene.add(hemi);

// ---------------- world ----------------
const M = createMaterials();
let styleIdx = 0;
applyStyle(M, STYLES[0]);
const world = buildWorld(scene, M);
const env = buildSurroundings(scene);

// cut-away clipping for the top view (interior materials only)
const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 100);
const interiorMats = new Set([...Object.values(M), ...world.extraMats]);
world.furniture.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => interiorMats.add(m)); });
interiorMats.forEach((m) => { m.clippingPlanes = [clipPlane]; });

// blueprint overlay used during the intro
const bpBounds = [150, 0, 1650, 2600];
const bp = new THREE.Mesh(new THREE.PlaneGeometry(15, 26), new THREE.MeshBasicMaterial({ map: GEN.blueprint(WALLS, bpBounds), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
bp.rotation.x = -Math.PI / 2; bp.position.set(WX(900), 0.02, WZ(1300)); scene.add(bp);

// ---------------- post-processing ----------------
const rt = new THREE.WebGLRenderTarget(innerWidth * DPR, innerHeight * DPR, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.setPixelRatio(DPR); composer.setSize(innerWidth, innerHeight); // render at full device resolution (was 1x → pixelated)
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.3, 0.55, 0.88);
composer.addPass(bloom);
composer.addPass(new OutputPass());
function setDPR(v) { DPR = v; renderer.setPixelRatio(v); composer.setPixelRatio(v); resize(); }
// Keep a natural horizontal field of view on every screen: on a portrait phone a fixed
// vertical FOV gives a ~37° slit that makes the rooms feel far smaller than they are.
let fovOverride = 0;
function fitFov() {
  const a = innerWidth / innerHeight, base = 62, hMin = 78;
  const v = 2 * Math.atan(Math.tan(hMin * Math.PI / 360) / a) * 180 / Math.PI;
  camera.fov = fovOverride || Math.min(100, Math.max(base, v));
}
function resize() {
  camera.aspect = innerWidth / innerHeight; fitFov(); camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  bloom.resolution.set(innerWidth / 2, innerHeight / 2);
}
addEventListener('resize', resize); fitFov(); camera.updateProjectionMatrix();

// ---------------- areas ----------------
const areaOf = (r) => r.rects.reduce((s, [a, b, c, d]) => s + (c - a) * (d - b) / 1e4, 0);
const ALL = [...ROOMS, ...TERRACES];
ALL.forEach((r) => { r.area = areaOf(r); });
const interiorArea = ROOMS.reduce((s, r) => s + r.area, 0);
const terraceArea = TERRACES.reduce((s, r) => s + r.area, 0);
$('#areaChip').innerHTML = `<b>160</b> מ״ר פנים · <b>60</b> מ״ר מרפסות`;
function roomAt(x, y) { return ALL.find((r) => r.rects.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d)); }

// ---------------- collision: distance field on a 5 cm grid ----------------
const G = { x0: 150, y0: 0, s: 5, w: 340, h: 520 };
const dist = new Float32Array(G.w * G.h);
(function buildGrid() {
  const c = document.createElement('canvas'); c.width = G.w; c.height = G.h;
  const ctx = c.getContext('2d');
  const tx = (x) => (x - G.x0) / G.s, ty = (y) => (y - G.y0) / G.s;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, G.w, G.h);
  ctx.fillStyle = '#fff'; ctx.beginPath(); FLOOR.forEach(([x, y], i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, tx(x), ty(y))); ctx.fill();
  for (const t of TERRACES) if (t.walk) for (const [a, b, cc, d] of t.rects) ctx.fillRect(tx(a), ty(b - 10), (cc - a) / G.s, (d - b + 10) / G.s);
  ctx.fillStyle = '#000';
  for (const [ext, holes] of WALLS) { ctx.beginPath(); for (const ring of [ext, ...holes]) { ring.forEach(([x, y], i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, tx(x), ty(y))); ctx.closePath(); } ctx.fill('evenodd'); }
  for (const [a, b, cc, d] of world.blockers) ctx.fillRect(tx(a), ty(b), (cc - a) / G.s, (d - b) / G.s);
  const px = ctx.getImageData(0, 0, G.w, G.h).data;
  const INF = 1e9;
  for (let i = 0; i < G.w * G.h; i++) dist[i] = px[i * 4] > 128 ? INF : 0;
  // two-pass chamfer distance (in cm)
  const a = G.s, b = G.s * 1.4142;
  for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) {
    const i = y * G.w + x; let v = dist[i]; if (!v) continue;
    if (x > 0) v = Math.min(v, dist[i - 1] + a);
    if (y > 0) { v = Math.min(v, dist[i - G.w] + a); if (x > 0) v = Math.min(v, dist[i - G.w - 1] + b); if (x < G.w - 1) v = Math.min(v, dist[i - G.w + 1] + b); }
    dist[i] = v;
  }
  for (let y = G.h - 1; y >= 0; y--) for (let x = G.w - 1; x >= 0; x--) {
    const i = y * G.w + x; let v = dist[i]; if (!v) continue;
    if (x < G.w - 1) v = Math.min(v, dist[i + 1] + a);
    if (y < G.h - 1) { v = Math.min(v, dist[i + G.w] + a); if (x < G.w - 1) v = Math.min(v, dist[i + G.w + 1] + b); if (x > 0) v = Math.min(v, dist[i + G.w - 1] + b); }
    dist[i] = v;
  }
})();
function dAt(x, y) { const gx = Math.floor((x - G.x0) / G.s), gy = Math.floor((y - G.y0) / G.s); if (gx < 0 || gy < 0 || gx >= G.w || gy >= G.h) return 0; return dist[gy * G.w + gx]; }
const cmOf = (v) => [v.x * 100 + 840, v.z * 100 + 1060];
function nearestFree(x, y, min = 30) {
  if (dAt(x, y) >= min) return [x, y];
  for (let r = 5; r < 300; r += 5) for (let a = 0; a < 24; a++) {
    const nx = x + Math.cos(a / 24 * Math.PI * 2) * r, ny = y + Math.sin(a / 24 * Math.PI * 2) * r;
    if (dAt(nx, ny) >= min) return [nx, ny];
  }
  return [x, y];
}

// A* on a 10 cm grid, preferring the middle of corridors
function findPath(from, to) {
  const s = 10, w = G.w / 2, h = G.h / 2;
  const idx = (x, y) => Math.floor((y - G.y0) / s) * w + Math.floor((x - G.x0) / s);
  const cx = (i) => G.x0 + (i % w) * s + s / 2, cy = (i) => G.y0 + Math.floor(i / w) * s + s / 2;
  const ok = (i) => dAt(cx(i), cy(i)) >= 26;
  const start = idx(...from), goal = idx(...to);
  const gS = new Float32Array(w * h).fill(Infinity), came = new Int32Array(w * h).fill(-1), closed = new Uint8Array(w * h);
  const open = [[0, start]]; gS[start] = 0;
  const hfn = (i) => Math.hypot(cx(i) - cx(goal), cy(i) - cy(goal));
  const push = (n) => { open.push(n); let k = open.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (open[p][0] <= open[k][0]) break; [open[p], open[k]] = [open[k], open[p]]; k = p; } };
  const pop = () => { const top = open[0], last = open.pop(); if (open.length) { open[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < open.length && open[l][0] < open[m][0]) m = l; if (r < open.length && open[r][0] < open[m][0]) m = r; if (m === k) break; [open[m], open[k]] = [open[k], open[m]]; k = m; } } return top; };
  let iter = 0;
  while (open.length && iter++ < 60000) {
    const [, cur] = pop(); if (closed[cur]) continue; closed[cur] = 1;
    if (cur === goal) break;
    const x = cur % w, y = Math.floor(cur / w);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const n = ny * w + nx; if (closed[n] || (!ok(n) && n !== goal)) continue;
      const d = dAt(cx(n), cy(n));
      const g = gS[cur] + s * (dx && dy ? 1.414 : 1) * (1 + 40 / Math.max(d, 1));
      if (g < gS[n]) { gS[n] = g; came[n] = cur; push([g + hfn(n), n]); }
    }
  }
  if (came[goal] < 0) return [from, to];
  const pts = []; for (let i = goal; i >= 0 && i !== start; i = came[i]) pts.push([cx(i), cy(i)]);
  pts.push(from); pts.reverse(); pts[pts.length - 1] = to;
  // simplify: keep every ~6th point
  return pts.filter((p, i) => i === 0 || i === pts.length - 1 || i % 6 === 0);
}
function pathCurve(pts, y = 1.6) {
  return new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(WX(x), y, WZ(z))), false, 'centripetal');
}

// ---------------- time of day ----------------
const KEYS = [
  { h: 0, sun: 0, hs: '#1a2442', hg: '#0b0b10', hi: 0.22, exp: 0.95, fog: '#0d1324', zen: '#040814', hor: '#16203a', lights: 1, stars: 1, bloom: 0.8, env: 0.08, turb: 2, ray: 0.5 },
  { h: 5.2, sun: 0, hs: '#24304f', hg: '#0f0f14', hi: 0.25, exp: 0.95, fog: '#1a2135', zen: '#0a1226', hor: '#3a3550', lights: 1, stars: 0.8, bloom: 0.75, env: 0.1, turb: 2, ray: 0.6 },
  { h: 6.3, sun: 0.9, hs: '#a5a9c4', hg: '#6b5a50', hi: 0.45, exp: 1.0, fog: '#d9aa8c', zen: '#5d7cb0', hor: '#f2b28a', lights: 0.55, stars: 0.1, bloom: 0.5, env: 0.28, turb: 4, ray: 2.2 },
  { h: 8, sun: 2.6, hs: '#d2e2f6', hg: '#a89a88', hi: 0.75, exp: 1.0, fog: '#d0deec', zen: '#5d8fd0', hor: '#dbe8f3', lights: 0, stars: 0, bloom: 0.22, env: 0.55, turb: 4, ray: 1.3 },
  { h: 13, sun: 3.2, hs: '#d8e8fa', hg: '#b4a694', hi: 0.9, exp: 1.0, fog: '#d5e2ef', zen: '#4b84cf', hor: '#dfeaf5', lights: 0, stars: 0, bloom: 0.2, env: 0.6, turb: 3.5, ray: 1.0 },
  { h: 16.8, sun: 2.8, hs: '#e8dccb', hg: '#a88b70', hi: 0.75, exp: 0.92, fog: '#e6cfb2', zen: '#6a8fc4', hor: '#f3d6ae', lights: 0.05, stars: 0, bloom: 0.25, env: 0.5, turb: 3, ray: 1.3 },
  { h: 18.5, sun: 1.6, hs: '#dc9f80', hg: '#6e4d40', hi: 0.5, exp: 0.62, fog: '#c98a66', zen: '#4a5f95', hor: '#ff9d5c', lights: 0.75, stars: 0, bloom: 0.45, env: 0.35, turb: 2.6, ray: 2.2 },
  { h: 19.3, sun: 0, hs: '#4f5280', hg: '#2a2228', hi: 0.33, exp: 1.0, fog: '#40416a', zen: '#1d2754', hor: '#7c5d78', lights: 1, stars: 0.35, bloom: 0.75, env: 0.18, turb: 6, ray: 2.5 },
  { h: 20.5, sun: 0, hs: '#1f2a4a', hg: '#0d0d12', hi: 0.24, exp: 0.95, fog: '#121a2e', zen: '#060b1a', hor: '#1d2742', lights: 1, stars: 0.9, bloom: 0.8, env: 0.09, turb: 2, ray: 0.5 },
  { h: 24, sun: 0, hs: '#1a2442', hg: '#0b0b10', hi: 0.22, exp: 0.95, fog: '#0d1324', zen: '#040814', hor: '#16203a', lights: 1, stars: 1, bloom: 0.8, env: 0.08, turb: 2, ray: 0.5 },
];
const tmpA = new THREE.Color(), tmpB = new THREE.Color();
function samplePalette(h) {
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].h <= h) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = clamp((h - a.h) / (b.h - a.h), 0, 1);
  const o = {};
  for (const k of Object.keys(a)) o[k] = typeof a[k] === 'number' ? lerp(a[k], b[k], t) : tmpA.set(a[k]).lerp(tmpB.set(b[k]), t).getHex();
  return o;
}
let hour = 16.9, lightsOverride = null, timelapse = false;
const sunDir = new THREE.Vector3();
function setHour(h) {
  hour = (h + 24) % 24;
  const P = samplePalette(hour);
  const tt = (hour - 6) / 13;
  const el = THREE.MathUtils.degToRad(58 * Math.sin(Math.PI * tt));
  const az = THREE.MathUtils.degToRad(75 + tt * 210);
  sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  skyU.sunPosition.value.copy(sunDir);
  skyU.turbidity.value = P.turb; skyU.rayleigh.value = P.ray;
  const up = sunDir.y > 0;
  const moonDir = new THREE.Vector3(0.4, 0.75, 0.5).normalize();
  sun.position.copy(sun.target.position).addScaledVector(up ? sunDir : moonDir, 50);
  const lowWarm = clamp(sunDir.y / 0.45, 0, 1);
  sun.color.set(up ? new THREE.Color('#ff9a52').lerp(new THREE.Color('#fff3e2'), lowWarm) : new THREE.Color('#8fa6d8'));
  sun.intensity = up ? P.sun * clamp(sunDir.y * 8, 0, 1) : 0.12;
  hemi.color.setHex(P.hs); hemi.groundColor.setHex(P.hg); hemi.intensity = P.hi;
  renderer.toneMappingExposure = P.exp;
  scene.fog.color.setHex(P.fog);
  scene.environmentIntensity = P.env;
  bloom.strength = P.bloom;
  env.seaU.uSunDir.value.copy(sunDir); env.seaU.uSunColor.value.copy(sun.color).multiplyScalar(up ? 1 : 0.3);
  env.seaU.uSky.value.setHex(P.zen); env.seaU.uHorizon.value.setHex(P.hor);
  env.seaU.uDeep.value.setHex(P.zen).multiplyScalar(0.25).lerp(new THREE.Color(0.01, 0.1, 0.13), up ? 0.6 : 0.1);
  env.stars.material.opacity = P.stars;
  const night = clamp(P.lights, 0, 1);
  env.cityMat.emissiveIntensity = night * 1.4; env.towerMat.emissiveIntensity = night * 0.8;
  env.ground.material.color.setHex(up ? 0x8d8a80 : 0x22232a);
  applyLights();
  $('#hourVal').textContent = `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.floor((hour % 1) * 60)).padStart(2, '0')}`;
  $('#timeRange').value = hour;
  const ico = hour >= 6.3 && hour < 19.2 ? 'sun' : 'moon';
  $('#timeIcon').dataset.icon = ico;
}
let lightLevel = 0;
function applyLights() {
  const auto = samplePalette(hour).lights;
  const lv = lightsOverride == null ? auto : (lightsOverride ? 1 : 0);
  lightLevel = lv;
  for (const l of world.roomLights) l.intensity = lv * (l.userData.room === 'terrace' ? 6 : 6.5);
  world.led.emissiveIntensity = 0.25 + lv * 2.6;
  world.bulb.emissiveIntensity = 0.3 + lv * 3.2;
  if (world.glow) { world.glow[0].emissiveIntensity = lv * 0.55; world.glow[1].emissiveIntensity = lv * 0.35; }
  $('#lightsBtn').classList.toggle('on', lv > 0.5);
}

// ---------------- camera modes ----------------
let mode = 'intro';
const player = { x: 1300, y: 1560, yaw: Math.PI / 2 - 0.15, pitch: -0.05, bob: 0 };
const orbit = new OrbitControls(camera, renderer.domElement);
orbit.enableDamping = true; orbit.dampingFactor = 0.07; orbit.maxPolarAngle = 1.25; orbit.minDistance = 6; orbit.maxDistance = 60;
orbit.target.set(WX(880), 0, WZ(1270)); orbit.enabled = false;
const CUT = 1.55;
let shellScale = 1, shellTarget = 1, flight = null;

function setShell(top) {
  shellTarget = top ? CUT / H : 1;
  world.ceiling.visible = !top;
  clipPlane.constant = top ? CUT + 0.01 : 100;
}
function flyTo(pos, look, dur = 1.6, done) {
  const q0 = camera.quaternion.clone(), p0 = camera.position.clone();
  const m = new THREE.Matrix4().lookAt(pos, look, new THREE.Vector3(0, 1, 0));
  const q1 = new THREE.Quaternion().setFromRotationMatrix(m);
  flight = { t: 0, dur, p0, p1: pos.clone(), q0, q1, done };
}
function eyeOf(x, y) { return new THREE.Vector3(WX(x), 1.62 + floorAt(x, y), WZ(y)); }

function enterWalk(x, y, look) {
  [x, y] = nearestFree(x, y, 25);
  const fromTop = mode === 'top';
  setMode('walkfly');
  setShell(false);
  const pos = eyeOf(x, y), tgt = look ? new THREE.Vector3(WX(look[0]), look[2] ?? 1.4, WZ(look[1])) : pos.clone().add(new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw)));
  flyTo(pos, tgt, fromTop ? 2.2 : 1.4, () => {
    player.x = x; player.y = y;
    const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
    player.yaw = e.y; player.pitch = e.x;
    setMode('walk');
  });
}
function enterTop() {
  stopTour();
  setMode('topfly'); setShell(true);
  const tgt = new THREE.Vector3(WX(880), 0, WZ(1300));
  orbit.target.copy(tgt);
  flyTo(new THREE.Vector3(WX(1320), 23, WZ(2400)), tgt, 2.0, () => { setMode('top'); orbit.enabled = true; orbit.update(); });
}
function enterExt() {
  stopTour();
  setMode('extfly'); setShell(false);
  const tgt = new THREE.Vector3(12, -42, 2);
  orbit.target.copy(tgt);
  flyTo(new THREE.Vector3(-62, -58, 78), tgt, 2.6, () => { setMode('ext'); orbit.enabled = true; orbit.update(); });
}
function setMode(m) {
  if (!m.endsWith('fly')) flight = null; // a new mode cancels any camera flight still in progress
  mode = m;
  document.body.dataset.mode = m;
  orbit.enabled = m === 'top' || m === 'ext';
  if (m === 'ext') Object.assign(orbit, { minDistance: 15, maxDistance: 260, maxPolarAngle: 1.95 });
  else Object.assign(orbit, { minDistance: 6, maxDistance: 60, maxPolarAngle: 1.25 });
  for (const b of document.querySelectorAll('#dock [data-mode]')) b.classList.toggle('active', m.startsWith(b.dataset.mode));
  if (m !== 'walk' && document.pointerLockElement) document.exitPointerLock();
}

// ---------------- walk input ----------------
const keys = {};
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  keys[e.code] = true;
  if (mode.startsWith('intro')) return;
  if (e.code === 'KeyT') mode === 'top' ? enterWalk(player.x, player.y) : enterTop();
  if (e.code === 'KeyL') toggleLights();
  if (e.code === 'KeyM') $('#minimapWrap').classList.toggle('hidden');
  if (/^Digit[1-4]$/.test(e.code)) setStyle(+e.code.slice(5) - 1);
  if (e.code === 'Escape') closeGallery();
  if (mode === 'tour' && e.code === 'Space') { e.preventDefault(); tour.paused = !tour.paused; updateTourUI(); }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
let dragging = null;
renderer.domElement.addEventListener('pointerdown', (e) => {
  document.body.classList.remove('stylesOpen', 'timeOpen');
  if (mode !== 'walk') return;
  if (e.pointerType === 'mouse') {
    if (!document.pointerLockElement) {
      try { const p = renderer.domElement.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (_) {}
      dragging = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: 0 };
    }
  } else if (!joy.active || joy.id !== e.pointerId) {
    dragging = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: 0, t: performance.now() };
  }
});
addEventListener('pointermove', (e) => {
  if (mode !== 'walk') return;
  if (document.pointerLockElement === renderer.domElement && e.pointerType === 'mouse') {
    player.yaw -= e.movementX * 0.0022; player.pitch -= e.movementY * 0.0022;
  } else if (dragging && dragging.id === e.pointerId) {
    const dx = e.clientX - dragging.x, dy = e.clientY - dragging.y;
    dragging.x = e.clientX; dragging.y = e.clientY; dragging.moved += Math.abs(dx) + Math.abs(dy);
    const k = e.pointerType === 'mouse' ? 0.004 : 0.0055;
    player.yaw += dx * k; player.pitch += dy * k;
    autoPath = null;
  }
  player.pitch = clamp(player.pitch, -1.35, 1.35);
});
addEventListener('pointerup', (e) => {
  if (dragging && dragging.id === e.pointerId) {
    if (e.pointerType !== 'mouse' && dragging.moved < 10 && performance.now() - dragging.t < 350) tapToWalk(e.clientX, e.clientY);
    dragging = null;
  }
});
document.addEventListener('pointerlockchange', () => document.body.classList.toggle('locked', !!document.pointerLockElement));

// tap-to-walk: raycast the floor and walk there along an A* path
const ray = new THREE.Raycaster(), floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let autoPath = null;
function tapToWalk(cx, cy) {
  ray.setFromCamera(new THREE.Vector2(cx / innerWidth * 2 - 1, -cy / innerHeight * 2 + 1), camera);
  floorPlane.constant = -floorAt(player.x, player.y);
  const hit = new THREE.Vector3(); if (!ray.ray.intersectPlane(floorPlane, hit)) return;
  if (hit.distanceTo(camera.position) > 14) return;
  const target = nearestFree(...cmOf(hit), 25);
  const pts = findPath([player.x, player.y], target);
  autoPath = { curve: pathCurve(pts), t: 0, len: 0 };
  autoPath.len = autoPath.curve.getLength();
  showRipple(cx, cy);
}
function showRipple(x, y) { const r = document.createElement('div'); r.className = 'ripple'; r.style.left = x + 'px'; r.style.top = y + 'px'; document.body.appendChild(r); setTimeout(() => r.remove(), 700); }

// on-screen joystick (phones)
const joy = { active: false, id: null, x: 0, y: 0, cx: 0, cy: 0 };
const joyEl = $('#joy'), knob = $('#joyKnob');
joyEl.addEventListener('pointerdown', (e) => {
  e.preventDefault(); e.stopPropagation();
  const r = joyEl.getBoundingClientRect();
  Object.assign(joy, { active: true, id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2 });
  joyEl.setPointerCapture(e.pointerId); moveJoy(e); autoPath = null;
});
function moveJoy(e) {
  if (!joy.active || e.pointerId !== joy.id) return;
  let dx = e.clientX - joy.cx, dy = e.clientY - joy.cy; const L = Math.hypot(dx, dy), max = 46;
  if (L > max) { dx *= max / L; dy *= max / L; }
  joy.x = dx / max; joy.y = dy / max; knob.style.transform = `translate(${dx}px,${dy}px)`;
}
joyEl.addEventListener('pointermove', moveJoy);
const endJoy = (e) => { if (e.pointerId !== joy.id) return; joy.active = false; joy.x = joy.y = 0; knob.style.transform = ''; };
joyEl.addEventListener('pointerup', endJoy); joyEl.addEventListener('pointercancel', endJoy);

function tryMove(nx, ny) {
  const R = 18;
  if (dAt(nx, ny) >= R) { player.x = nx; player.y = ny; return true; }
  if (dAt(nx, player.y) >= R) { player.x = nx; return true; }
  if (dAt(player.x, ny) >= R) { player.y = ny; return true; }
  return false;
}
let lastRoom = null;
function updateWalk(dt) {
  let f = 0, s = 0;
  if (keys.KeyW || keys.ArrowUp) f += 1; if (keys.KeyS || keys.ArrowDown) f -= 1;
  if (keys.KeyD || keys.ArrowRight) s += 1; if (keys.KeyA || keys.ArrowLeft) s -= 1;
  if (joy.active) { f -= joy.y; s += joy.x; }
  if (keys.KeyQ) player.yaw += dt * 1.6; if (keys.KeyE) player.yaw -= dt * 1.6;
  const run = keys.ShiftLeft || keys.ShiftRight;
  const speed = (run ? 3.4 : 1.7) * 100;
  const moving = Math.hypot(f, s) > 0.05;
  if (moving) {
    autoPath = null;
    const L = Math.max(1, Math.hypot(f, s)); f /= L; s /= L;
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
    tryMove(player.x + (fx * f + rx * s) * speed * dt, player.y + (fz * f + rz * s) * speed * dt);
    player.bob += dt * (run ? 13 : 8.5);
  } else if (autoPath) {
    autoPath.t = Math.min(1, autoPath.t + (150 * dt) / (autoPath.len * 100));
    const p = autoPath.curve.getPointAt(autoPath.t), tan = autoPath.curve.getTangentAt(Math.min(0.999, autoPath.t));
    const [nx, ny] = cmOf(p); player.x = nx; player.y = ny;
    const yaw = Math.atan2(-tan.x, -tan.z); let d = yaw - player.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    player.yaw += d * Math.min(1, dt * 3); player.bob += dt * 8.5;
    if (autoPath.t >= 1) autoPath = null;
  }
  player.fy = lerp(player.fy ?? floorAt(player.x, player.y), floorAt(player.x, player.y), 1 - Math.exp(-dt * 9));
  camera.position.set(WX(player.x), 1.62 + player.fy + Math.sin(player.bob) * 0.018, WZ(player.y));
  camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
  const r = roomAt(player.x, player.y);
  if (r && r !== lastRoom && !r.skip) toast(r);
  lastRoom = r || lastRoom;
}
let toastT = 0;
function toast(r) {
  $('#toastName').textContent = r.name; $('#toastArea').textContent = `${r.area.toFixed(1)} מ״ר`;
  const el = $('#toast'); el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2600);
}

// ---------------- virtual tour ----------------
const TOUR = [...ROOMS.filter((r) => !r.skip), ...TERRACES.filter((t) => t.walk)];
const tour = { i: -1, phase: 'idle', t: 0, curve: null, len: 1, paused: false, lookFrom: new THREE.Vector3(), lookTo: new THREE.Vector3(), dwell: 6.5 };
function startTour(i = 0) {
  setMode('tour'); setShell(false); autoPath = null;
  $('#tourCard').classList.add('show');
  goStop(i);
}
function goStop(i) {
  tour.i = (i + TOUR.length) % TOUR.length;
  const r = TOUR[tour.i];
  const from = cmOf(camera.position);
  const to = nearestFree(r.cam[0], r.cam[1], 28);
  const near = Math.hypot(from[0] - to[0], from[1] - to[1]) < 30;
  const pts = near ? [from, to] : findPath(nearestFree(...from, 22), to);
  tour.curve = pathCurve(pts, 1.6); tour.len = Math.max(0.3, tour.curve.getLength());
  tour.y0 = camera.position.y; tour.y1 = r.cam[2];
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  tour.lookFrom.copy(camera.position).addScaledVector(dir, 3);
  tour.lookTo.set(WX(r.look[0]), r.look[2], WZ(r.look[1]));
  tour.phase = 'move'; tour.t = 0;
  tour.moveDur = clamp(tour.len / 1.15, 1.4, 9);
  // coming from the building / top view (camera outside or high above): cut straight to the stop
  if (camera.position.y > H + 0.6 || Math.hypot(from[0] - to[0], from[1] - to[1]) > 2500) {
    camera.position.set(WX(r.cam[0]), r.cam[2], WZ(r.cam[1])); camera.lookAt(tour.lookTo);
    tour.phase = 'dwell'; tour.t = 0; updateTourUI(true); showStopInfo(); return;
  }
  updateTourUI(true);
}
const _look = new THREE.Vector3(), _tan = new THREE.Vector3();
function updateTour(dt) {
  if (tour.paused) return;
  tour.t += dt;
  if (tour.phase === 'move') {
    const k = clamp(tour.t / tour.moveDur, 0, 1), e = ease(k);
    const p = tour.curve.getPointAt(e); p.y = lerp(tour.y0, tour.y1, e);
    camera.position.copy(p);
    tour.curve.getTangentAt(Math.min(0.999, e), _tan);
    const ahead = p.clone().addScaledVector(_tan, 3); ahead.y = 1.45;
    const w = clamp((k - 0.45) / 0.5, 0, 1), w0 = clamp(1 - k / 0.25, 0, 1);
    _look.copy(ahead).lerp(tour.lookTo, ease(w)).lerp(tour.lookFrom, w0 * 0.8);
    camera.lookAt(_look);
    $('#tourBar').style.width = (k * 30) + '%';
    if (k >= 1) { tour.phase = 'dwell'; tour.t = 0; showStopInfo(); }
  } else {
    const k = clamp(tour.t / tour.dwell, 0, 1);
    const base = new THREE.Vector3(WX(TOUR[tour.i].cam[0]), TOUR[tour.i].cam[2], WZ(TOUR[tour.i].cam[1]));
    const sway = Math.sin(k * Math.PI) * 0.12;
    const dir = tour.lookTo.clone().sub(base); const yaw = Math.atan2(dir.x, dir.z) + (k - 0.5) * 0.28;
    const L = Math.hypot(dir.x, dir.z);
    camera.position.copy(base).add(new THREE.Vector3(Math.sin(yaw + Math.PI / 2), 0, Math.cos(yaw + Math.PI / 2)).multiplyScalar(sway));
    camera.lookAt(base.x + Math.sin(yaw) * L, tour.lookTo.y, base.z + Math.cos(yaw) * L);
    $('#tourBar').style.width = (30 + k * 70) + '%';
    if (k >= 1) goStop(tour.i + 1);
  }
}
function showStopInfo() { $('#tourCard').classList.add('info'); }
function updateTourUI(newStop) {
  const r = TOUR[tour.i];
  if (newStop) $('#tourCard').classList.remove('info');
  $('#tourIdx').textContent = `${String(tour.i + 1).padStart(2, '0')} / ${String(TOUR.length).padStart(2, '0')}`;
  $('#tourName').textContent = r.name;
  $('#tourArea').textContent = `${r.area.toFixed(1)} מ״ר`;
  $('#tourDesc').textContent = r.desc;
  $('#tourPause').dataset.icon = tour.paused ? 'play' : 'pause';
}
function stopTour() { $('#tourCard').classList.remove('show'); }
$('#tourNext').onclick = () => goStop(tour.i + 1);
$('#tourPrev').onclick = () => goStop(tour.i - 1);
$('#tourPause').onclick = () => { tour.paused = !tour.paused; updateTourUI(); };
$('#tourExit').onclick = () => { stopTour(); const [x, y] = cmOf(camera.position); const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ'); player.yaw = e.y; player.pitch = e.x; [player.x, player.y] = nearestFree(x, y, 25); setMode('walk'); };

// ---------------- top-view labels ----------------
const labels = [];
for (const r of ALL) {
  if (r.skip || !r.rects) continue;
  const [a, b, c, d] = r.rects.reduce((m, q) => ((q[2] - q[0]) * (q[3] - q[1]) > (m[2] - m[0]) * (m[3] - m[1]) ? q : m));
  const el = document.createElement('button'); el.className = 'roomLabel';
  el.innerHTML = `<span>${r.name}</span><small>${r.area.toFixed(1)} מ״ר</small>`;
  el.onclick = () => enterWalk(r.cam ? r.cam[0] : (a + c) / 2, r.cam ? r.cam[1] : (b + d) / 2, r.look);
  if (!r.cam) el.disabled = true;
  $('#labels').appendChild(el);
  labels.push({ el, area: r.area, p: new THREE.Vector3(WX((a + c) / 2), CUT + 0.1, WZ((b + d) / 2)) });
}
labels.sort((p, q) => q.area - p.area);
{
}
function updateLabels() {
  // labels only in the settled top view; hidden instantly (no fade) the moment the camera starts moving elsewhere,
  // so they never lag behind or slide off-screen
  const show = mode === 'top' && !flight;
  $('#labels').classList.toggle('show', show);
  if (!show) return;
  const placed = [];
  for (const l of labels) {
    const v = l.p.clone().project(camera);
    const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight;
    l.el.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px)`;
    if (!l.w) { l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; }
    const r = [x - l.w / 2 - 3, y - l.h / 2 - 3, x + l.w / 2 + 3, y + l.h / 2 + 3];
    const off = v.z >= 1 || v.z <= -1 || r[0] < 4 || r[1] < 60 || r[2] > innerWidth - 4 || r[3] > innerHeight - 70;
    const hit = off || placed.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]);
    l.el.style.opacity = hit ? 0 : 1; l.el.style.pointerEvents = hit ? 'none' : '';
    if (!hit) placed.push(r);
  }
}

// ---------------- minimap ----------------
const mm = $('#minimap'), mctx = mm.getContext('2d');
const MB = [200, 40, 1540, 2500];
function drawMinimap() {
  const W = mm.width, Hh = mm.height, sc = Math.min(W / (MB[2] - MB[0]), Hh / (MB[3] - MB[1]));
  const ox = (W - (MB[2] - MB[0]) * sc) / 2, oy = (Hh - (MB[3] - MB[1]) * sc) / 2;
  const P = (x, y) => [ox + (x - MB[0]) * sc, oy + (y - MB[1]) * sc];
  mctx.clearRect(0, 0, W, Hh);
  const cur = mode === 'walk' || mode === 'tour' ? roomAt(...cmOf(camera.position)) : null;
  for (const r of ALL) for (const [a, b, c, d] of r.rects) {
    const [x0, y0] = P(a, b), [x1, y1] = P(c, d);
    mctx.fillStyle = r === cur ? 'rgba(214,170,120,0.55)' : (TERRACES.includes(r) ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.12)');
    mctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  }
  mctx.fillStyle = 'rgba(245,240,232,0.95)';
  for (const [ext, holes] of WALLS) { mctx.beginPath(); for (const ring of [ext, ...holes]) { ring.forEach(([x, y], i) => (i ? mctx.lineTo : mctx.moveTo).call(mctx, ...P(x, y))); mctx.closePath(); } mctx.fill('evenodd'); }
  const [cx, cy] = cmOf(camera.position); const [px, py] = P(cx, cy);
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir); const a = Math.atan2(dir.z, dir.x);
  const g = mctx.createRadialGradient(px, py, 2, px, py, 46);
  g.addColorStop(0, 'rgba(255,200,130,0.55)'); g.addColorStop(1, 'rgba(255,200,130,0)');
  mctx.fillStyle = g; mctx.beginPath(); mctx.moveTo(px, py); mctx.arc(px, py, 46, a - 0.55, a + 0.55); mctx.fill();
  mctx.fillStyle = '#ffb26b'; mctx.strokeStyle = '#1b1714'; mctx.lineWidth = 2;
  mctx.beginPath(); mctx.arc(px, py, 5, 0, Math.PI * 2); mctx.fill(); mctx.stroke();
  mm._map = { P, sc, ox, oy };
}
mm.addEventListener('click', (e) => {
  const r = mm.getBoundingClientRect(), { sc, ox, oy } = mm._map;
  const x = MB[0] + ((e.clientX - r.left) * (mm.width / r.width) - ox) / sc, y = MB[1] + ((e.clientY - r.top) * (mm.height / r.height) - oy) / sc;
  stopTour();
  const room = roomAt(x, y);
  enterWalk(x, y, room && room.look && Math.hypot(room.cam[0] - x, room.cam[1] - y) < 250 ? room.look : null);
});

// ---------------- styles UI with radial wipe ----------------
const styleList = $('#styleList');
STYLES.forEach((s, i) => {
  const b = document.createElement('button'); b.className = 'styleCard' + (i === 0 ? ' active' : '');
  b.innerHTML = `<div class="sw">${s.swatch.map((c) => `<i style="background:${c}"></i>`).join('')}</div><div class="st"><b>${s.name}</b><small>${s.sub}</small></div><kbd>${i + 1}</kbd>`;
  b.onclick = (e) => setStyle(i, e.clientX, e.clientY);
  styleList.appendChild(b);
});
let wipe = null;
function setStyle(i, cx = innerWidth / 2, cy = innerHeight / 2) {
  if (i === styleIdx || i < 0 || i >= STYLES.length) return;
  composer.render();
  const url = renderer.domElement.toDataURL('image/jpeg', 0.85);
  const ov = $('#wipe'); ov.style.backgroundImage = `url(${url})`; ov.style.display = 'block';
  styleIdx = i; applyStyle(M, STYLES[i]);
  document.querySelectorAll('.styleCard').forEach((el, k) => el.classList.toggle('active', k === i));
  wipe = { t: 0, cx, cy, R: Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy)) };
  $('#styleName').textContent = STYLES[i].name;
}
function updateWipe(dt) {
  if (!wipe) return;
  wipe.t += dt / 1.1; const r = ease(clamp(wipe.t, 0, 1)) * wipe.R;
  const m = `radial-gradient(circle at ${wipe.cx}px ${wipe.cy}px, transparent ${r}px, #000 ${r + 60}px)`;
  const ov = $('#wipe'); ov.style.webkitMaskImage = m; ov.style.maskImage = m;
  if (wipe.t >= 1) { ov.style.display = 'none'; wipe = null; }
}

// ---------------- time UI ----------------
$('#timeRange').addEventListener('input', (e) => { timelapse = false; $('#lapseBtn').classList.remove('on'); setHour(+e.target.value); });
document.querySelectorAll('[data-hour]').forEach((b) => (b.onclick = () => animateHour(+b.dataset.hour)));
let hourAnim = null;
function animateHour(h) { let d = h - hour; if (d < -12) d += 24; if (d > 12) d -= 24; hourAnim = { from: hour, d, t: 0 }; }
$('#lapseBtn').onclick = () => { timelapse = !timelapse; $('#lapseBtn').classList.toggle('on', timelapse); };
function toggleLights() { lightsOverride = lightLevel > 0.5 ? false : true; applyLights(); }
$('#lightsBtn').onclick = toggleLights;
$('#lightsAuto').onclick = () => { lightsOverride = null; applyLights(); };

// ---------------- dock ----------------
$('#btnWalk').onclick = () => { stopTour(); if (mode !== 'walk') enterWalk(player.x, player.y); };
$('#btnTop').onclick = () => enterTop();
$('#btnExt').onclick = () => enterExt();
$('#btnTour').onclick = () => (mode === 'tour' ? $('#tourExit').onclick() : startTour(0));
$('#btnGallery').onclick = () => openGallery();
// fullscreen: native API where available, otherwise an "immersive" mode that hides the UI chrome (iPhone Safari)
const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement) || document.body.classList.contains('immersive');
function syncFull() {
  const on = isFull();
  $('#btnFull').classList.toggle('on', on);
  $('#tourFull span').textContent = on ? 'יציאה ממסך מלא' : 'מסך מלא';
  setTimeout(() => window.dispatchEvent(new Event('resize')), 120);
}
function toggleFull(force) {
  const d = document, e = d.documentElement, want = force ?? !isFull();
  if (!want) {
    d.body.classList.remove('immersive');
    if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
  } else {
    const req = e.requestFullscreen || e.webkitRequestFullscreen;
    const fallback = () => d.body.classList.add('immersive');
    try { const p = req ? req.call(e, { navigationUI: 'hide' }) : (fallback(), null); if (p && p.catch) p.catch(fallback); } catch (_) { fallback(); }
  }
  syncFull();
}
document.addEventListener('fullscreenchange', syncFull); document.addEventListener('webkitfullscreenchange', syncFull);
$('#btnFull').onclick = () => toggleFull();
$('#tourFull').onclick = () => toggleFull();
$('#helpFull').onclick = () => { $('#help').classList.remove('show'); toggleFull(true); };
$('.iSlides').onclick = () => { if ($('#intro').classList.contains('ready')) $('#enterBtn').onclick(); };
$('#enterFull').onclick = () => { toggleFull(true); $('#enterBtn').onclick(); };
$('#btnStyles').onclick = () => document.body.classList.toggle('stylesOpen');
$('#btnTime').onclick = () => document.body.classList.toggle('timeOpen');
$('#btnMap').onclick = () => $('#minimapWrap').classList.toggle('hidden');
$('#helpClose').onclick = () => $('#help').classList.remove('show');

// ---------------- ambient sea sound (synthesised) ----------------
let audio = null;
$('#btnSound').onclick = () => {
  try {
    if (!audio) {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      let last = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 650;
      const g = ctx.createGain(); g.gain.value = 0.0;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.11; const lg = ctx.createGain(); lg.gain.value = 0.22;
      lfo.connect(lg); lg.connect(g.gain); src.connect(lp); lp.connect(g); g.connect(ctx.destination);
      const base = ctx.createConstantSource ? ctx.createConstantSource() : null; if (base) { base.offset.value = 0.3; base.connect(g.gain); base.start(); }
      src.start(); lfo.start(); audio = { ctx, on: true };
    } else { audio.on = !audio.on; audio.on ? audio.ctx.resume() : audio.ctx.suspend(); }
    $('#btnSound').classList.toggle('on', audio.on);
  } catch (_) {}
};

// ---------------- gallery ----------------
const GALLERY = window.GALLERY || [];
function openGallery() {
  const g = $('#gallery'); g.classList.add('show');
  if (!g.dataset.built) {
    g.dataset.built = 1;
    const groups = {};
    GALLERY.forEach((it) => (groups[it.group] = groups[it.group] || []).push(it));
    const body = $('#galleryBody');
    for (const [name, items] of Object.entries(groups)) {
      const h = document.createElement('h3'); h.textContent = name; body.appendChild(h);
      const row = document.createElement('div'); row.className = 'grow';
      items.forEach((it) => {
        const f = document.createElement('figure');
        f.innerHTML = `<img loading="lazy" src="${it.src}" alt="${it.title}"><figcaption>${it.title}</figcaption>`;
        f.onclick = () => openLightbox(GALLERY.indexOf(it)); row.appendChild(f);
      });
      body.appendChild(row);
    }
  }
}
function closeGallery() { $('#gallery').classList.remove('show'); $('#lightbox').classList.remove('show'); }
let lbIdx = 0;
function openLightbox(i) { lbIdx = (i + GALLERY.length) % GALLERY.length; const it = GALLERY[lbIdx]; $('#lbImg').src = it.src; $('#lbCap').textContent = `${it.group} · ${it.title}`; $('#lightbox').classList.add('show'); }
$('#lbPrev').onclick = () => openLightbox(lbIdx - 1); $('#lbNext').onclick = () => openLightbox(lbIdx + 1);
$('#lbClose').onclick = () => $('#lightbox').classList.remove('show');
$('#galleryClose').onclick = closeGallery;
addEventListener('keydown', (e) => { if (!$('#lightbox').classList.contains('show')) return; if (e.code === 'ArrowLeft') openLightbox(lbIdx + 1); if (e.code === 'ArrowRight') openLightbox(lbIdx - 1); });

// ---------------- intro ----------------
function introSVG() {
  const [x0, y0, x1, y1] = [200, 150, 1800, 1980];
  const paths = WALLS.map(([ext, holes]) => [ext, ...holes].map((r) => 'M' + r.map(([x, y]) => `${(x - x0).toFixed(0)},${(y - y0).toFixed(0)}`).join('L') + 'Z').join('')).join('');
  const outline = 'M' + FLOOR.map(([x, y]) => `${x - x0},${y - y0}`).join('L') + 'Z';
  const terr = TERRACES.map((t) => t.rects.map(([a, b, c, d]) => `M${a - x0},${b - y0}H${c - x0}V${d - y0}H${a - x0}Z`).join('')).join('');
  $('#introPlan').innerHTML = `<svg viewBox="-20 -120 ${x1 - x0 + 40} ${2500 - y0 + 140}"><path class="o" d="${terr}"/><path class="o" d="${outline}"/><path d="${paths}"/></svg>`;
}
if ($('#introPlan')) introSVG();
$('#iIn').textContent = '160'; $('#iOut').textContent = '60'; $('#iRooms').textContent = ROOMS.length;
let intro = null;
$('#enterBtn').onclick = () => {
  if (!$('#intro').classList.contains('ready')) { window.__wantEnter = true; $('#intro').classList.add('waiting'); return; }
  if (intro || mode === 'introfly') return;
  $('#intro').classList.add('gone');
  setTimeout(() => ($('#intro').style.display = 'none'), 1200);
  intro = { t: 0 };
  setMode('introfly'); setShell(true); shellScale = 0.001;
  world.pops.forEach((g) => { g.userData.s0 = g.scale.clone(); g.scale.setScalar(0.001); });
};
function updateIntro(dt) {
  intro.t += dt; const t = intro.t;
  // camera slowly orbits down
  const a = -0.9 + t * 0.09, R = lerp(30, 24, clamp(t / 6, 0, 1)), hgt = lerp(34, 20, ease(clamp(t / 6, 0, 1)));
  const c = new THREE.Vector3(WX(880), 0, WZ(1300));
  camera.position.set(c.x + Math.sin(a) * R, hgt, c.z + Math.cos(a) * R); camera.lookAt(c);
  bp.material.opacity = clamp(t / 0.8, 0, 1) * (1 - clamp((t - 2.6) / 1.4, 0, 1));
  shellScale = lerp(0.001, CUT / H, ease(clamp((t - 0.9) / 1.8, 0, 1)));
  world.pops.forEach((g, i) => {
    const k = clamp((t - 2.2 - (i % 40) * 0.035) / 0.55, 0, 1);
    const s = k < 1 ? ease(k) * (1 + Math.sin(k * Math.PI) * 0.12) : 1;
    g.scale.copy(g.userData.s0).multiplyScalar(Math.max(0.001, s));
  });
  if (t > 6.2) { intro = null; bp.material.opacity = 0; orbit.target.copy(c); setMode('top'); orbit.update(); $('#dock').classList.add('pulse'); setTimeout(() => $('#help').classList.add('show'), 600); }
}

// ---------------- capture API (used to render the gallery stills) ----------------
window.__view = (o) => {
  if (o.style != null) { styleIdx = o.style; applyStyle(M, STYLES[o.style]); }
  if (o.hour != null) setHour(o.hour);
  $('#intro').style.display = 'none'; if (intro) { intro = null; world.pops.forEach((g) => g.userData.s0 && g.scale.copy(g.userData.s0)); }
  if (o.top) { setShell(true); shellScale = CUT / H; setMode(o.hud ? 'top' : 'capture'); camera.position.set(...o.pos); orbit.target.set(...o.look); camera.lookAt(orbit.target); if (o.hud) orbit.update(); }
  else { setShell(false); shellScale = 1; setMode('capture'); camera.position.set(WX(o.cam[0]), o.cam[2], WZ(o.cam[1])); camera.lookAt(WX(o.look[0]), o.look[2], WZ(o.look[1])); }
  if (o.fov) { fovOverride = o.fov; camera.fov = o.fov; camera.updateProjectionMatrix(); }
};
window.__rooms = ALL;

// ---------------- main loop ----------------
setHour(hour);
camera.position.set(WX(880) - 20, 34, WZ(1300) + 20); camera.lookAt(WX(880), 0, WZ(1300));
setMode('intro');
const clock = new THREE.Clock();
let elapsed = 0, mmT = 0;
const perf = { t: 0, n: 0 };
function frame() {
  const rawDt = clock.getDelta(); const dt = Math.min(rawDt, 0.05); elapsed += dt;
  // adaptive resolution: keep it sharp, step down only if the device really struggles
  if (!CAPTURE && mode !== 'intro') { perf.t += rawDt; perf.n++; if (perf.t > 2.5) { const fps = perf.n / perf.t; perf.t = 0; perf.n = 0;
    if (fps < 24 && DPR > 1) setDPR(Math.max(1, +(DPR - 0.25).toFixed(2))); else if (fps > 55 && DPR < Math.min(devicePixelRatio, 2)) setDPR(Math.min(Math.min(devicePixelRatio, 2), DPR + 0.25)); } }
  if (timelapse) setHour(hour + dt * 0.35);
  if (hourAnim) { hourAnim.t = Math.min(1, hourAnim.t + dt / 2.2); setHour(hourAnim.from + hourAnim.d * ease(hourAnim.t)); if (hourAnim.t >= 1) hourAnim = null; }
  if (intro) updateIntro(Math.min(rawDt, 0.25));
  if (flight) {
    flight.t += dt / flight.dur; const k = ease(clamp(flight.t, 0, 1));
    const p = flight.p0.clone().lerp(flight.p1, k); p.y += Math.sin(k * Math.PI) * (flight.p0.y > 5 ? 0 : 1.2);
    camera.position.copy(p); camera.quaternion.copy(flight.q0).slerp(flight.q1, k);
    if (flight.t >= 1) { const d = flight.done; flight = null; d && d(); }
  }
  if (mode === 'walk') updateWalk(dt);
  if (mode === 'tour') updateTour(dt);
  if (mode === 'top' || mode === 'ext') { orbit.update(); if (mode === 'ext' && camera.position.y < -76.3) camera.position.y = -76.3; }
  if (!intro) shellScale = lerp(shellScale, shellTarget, 1 - Math.exp(-dt * 5));
  world.shell.scale.y = shellScale;
  // ambient animation
  env.seaU.uTime.value = elapsed;
  if (world.fire) {
    world.fire.flames.children.forEach((f) => { if (!f.userData.ph) return; const p = f.userData.ph + elapsed * 7; f.scale.set(0.8 + Math.sin(p * 1.3) * 0.15, 0.7 + Math.sin(p) * 0.25 + Math.sin(p * 2.7) * 0.12, 1); });
    world.fire.light.intensity = (0.6 + lightLevel * 1.6) * (0.85 + Math.sin(elapsed * 13) * 0.08 + Math.sin(elapsed * 7.3) * 0.07);
  }
  if (world.pit) {
    world.pit.flames.children.forEach((f) => { if (!f.userData.ph) return; const p = f.userData.ph + elapsed * 6; f.scale.set(0.8 + Math.sin(p * 1.3) * 0.18, 0.65 + Math.sin(p) * 0.3 + Math.sin(p * 2.7) * 0.12, 1); });
    world.pit.light.intensity = (1.2 + lightLevel * 5) * (0.85 + Math.sin(elapsed * 11) * 0.09 + Math.sin(elapsed * 6.1) * 0.07);
  }
  if (world.water) world.water.position.y = 0.875 + Math.sin(elapsed * 1.3) * 0.003;
  for (const c of world.curtains) {
    const pos = c.geometry.attributes.position, b = c.userData.base, w = c.userData.w;
    for (let i = 0; i < pos.count; i++) {
      const x = b[i * 3], y = b[i * 3 + 1];
      const hgt = (H - 0.08) / 2 - y;
      pos.setZ(i, Math.sin(x / w * Math.PI * 2 * w * 5.5) * 0.045 + Math.sin(elapsed * 0.9 + c.userData.phase + x * 3) * 0.02 * (hgt / H) * (1 + Math.sin(elapsed * 0.37)));
    }
    pos.needsUpdate = true;
  }
  updateWipe(dt);
  updateLabels();
  if ((mmT += dt) > 0.08) { mmT = 0; drawMinimap(); }
  composer.render();
  requestAnimationFrame(frame);
}
// Build every procedural texture once before revealing the button
setTimeout(() => {
  // only the default style up front (the others are generated the first time they are chosen) — keeps phones fast and within memory
  try { applyStyle(M, STYLES[0]); renderer.compile(scene, camera); } catch (e) { console.error(e); }
  $('#intro').classList.add('ready'); $('#intro').classList.remove('waiting');
  if (window.__wantEnter && !CAPTURE) $('#enterBtn').onclick();
  if (CAPTURE) $('#intro').style.display = 'none';
}, 30);
requestAnimationFrame(frame);
$('#styleName').textContent = STYLES[0].name;
