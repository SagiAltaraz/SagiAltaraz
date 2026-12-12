// Architecture, furniture, terraces and surroundings. Plan units are cm; world units are metres.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { WALLS, FLOOR, ROOMS, TERRACES, OPENINGS, FILLERS, H, DECK, floorAt } from './plan.js';
import { GEN, rng } from './textures.js';

export const OX = 840, OY = 1060;
export const WX = (x) => (x - OX) / 100;
export const WZ = (y) => (y - OY) / 100;
export const toCm = (v) => [v.x * 100 + OX, v.z * 100 + OY];

const FACE = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 };

// Box UVs in metres so tiled textures keep a real-world scale.
function worldUV(g, w, h, d) {
  const uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0], uv.getY(k) * dims[f][1]);
  }
  return g;
}

export function buildWorld(scene, M, opts = {}) {
  const out = {
    shell: new THREE.Group(), furniture: new THREE.Group(), ceiling: new THREE.Group(), outdoor: new THREE.Group(),
    blockers: [], roomLights: [], led: null, bulb: null, curtains: [], fire: null, extraMats: [], pops: [],
  };
  scene.add(out.shell, out.furniture, out.ceiling, out.outdoor);
  const R = rng(1234);

  // ---------- extra materials ----------
  const led = new THREE.MeshStandardMaterial({ color: 0xfff3dc, emissive: 0xffd7a0, emissiveIntensity: 1.5, roughness: 0.5 });
  const bulb = new THREE.MeshStandardMaterial({ color: 0xfff6e8, emissive: 0xffc77a, emissiveIntensity: 2, roughness: 0.3 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xe6f2f4, transparent: true, opacity: 0.12, roughness: 0.04, metalness: 0, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide });
  const frosted = new THREE.MeshPhysicalMaterial({ color: 0xf4f6f6, transparent: true, opacity: 0.72, roughness: 0.6, depthWrite: false });
  const lampGlass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, roughness: 0.05, envMapIntensity: 2, depthWrite: false });
  const smoke = new THREE.MeshPhysicalMaterial({ color: 0x9a8670, transparent: true, opacity: 0.35, roughness: 0.1, depthWrite: false, side: THREE.DoubleSide });
  const mirror = new THREE.MeshStandardMaterial({ color: 0xdfe3e4, metalness: 1, roughness: 0.03, envMapIntensity: 1.4 });
  const screen = new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.08, metalness: 0.4 });
  const frame = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.5, metalness: 0.5 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xc9cbcc, roughness: 0.28, metalness: 0.85 });
  const ceramic = new THREE.MeshStandardMaterial({ color: 0xf7f7f5, roughness: 0.15 });
  const leaf = new THREE.MeshStandardMaterial({ color: 0x4f6a3a, roughness: 0.7, side: THREE.DoubleSide });
  const leaf2 = new THREE.MeshStandardMaterial({ color: 0x6f8253, roughness: 0.75, side: THREE.DoubleSide, flatShading: true });
  const bark = new THREE.MeshStandardMaterial({ color: 0x6b5a48, roughness: 0.9 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x2b2a28, roughness: 0.9 });
  const curtainMat = new THREE.MeshStandardMaterial({ color: 0xf6f3ee, transparent: true, opacity: 0.62, roughness: 1, side: THREE.DoubleSide, depthWrite: false });
  const plinth = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8 });
  out.led = led; out.bulb = bulb;
  out.extraMats.push(led, bulb, glass, frosted, lampGlass, smoke, mirror, screen, frame, steel, ceramic, leaf, leaf2, bark, capMat, curtainMat, plinth);

  // ---------- helpers ----------
  const shadow = (m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; return m; };
  // box from cm footprint + heights (m)
  function boxCm(parent, x0, y0, x1, y1, h0, h1, mat, cast = true) {
    const w = (x1 - x0) / 100, d = (y1 - y0) / 100, h = h1 - h0;
    const m = shadow(new THREE.Mesh(worldUV(new THREE.BoxGeometry(w, h, d), w, h, d), mat), cast);
    m.position.set(WX((x0 + x1) / 2), h0 + h / 2, WZ((y0 + y1) / 2)); parent.add(m); return m;
  }
  // local box: centre x,z; bottom y
  function bx(g, mat, w, h, d, x = 0, y = 0, z = 0, cast = true) {
    const m = shadow(new THREE.Mesh(worldUV(new THREE.BoxGeometry(w, h, d), w, h, d), mat), cast);
    m.position.set(x, y + h / 2, z); g.add(m); return m;
  }
  function rb(g, mat, w, h, d, x = 0, y = 0, z = 0, r = 0.04) {
    const m = shadow(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), mat));
    m.position.set(x, y + h / 2, z); g.add(m); return m;
  }
  function cyl(g, mat, r, h, x = 0, y = 0, z = 0, seg = 24, r2 = r) {
    const m = shadow(new THREE.Mesh(new THREE.CylinderGeometry(r, r2, h, seg), mat));
    m.position.set(x, y + h / 2, z); g.add(m); return m;
  }
  // place a local group (front = +z) at cm position, facing S/N/E/W; optionally block movement
  function put(g, x, y, face = 'S', block = true, parent = out.furniture) {
    g.position.set(WX(x), g.position.y, WZ(y)); g.rotation.y = FACE[face]; parent.add(g);
    if (block && g.userData.size) {
      let [w, d] = g.userData.size; if (face === 'E' || face === 'W') [w, d] = [d, w];
      out.blockers.push([x - w * 50, y - d * 50, x + w * 50, y + d * 50]);
    }
    out.pops.push(g);
    return g;
  }
  const at = (p, o, x, z) => { o.position.set(x, 0, z); p.add(o); return o; };
  const grp = (w, d) => { const g = new THREE.Group(); g.userData.size = [w, d]; return g; };

  // ---------- floor, walls, ceiling ----------
  const fShape = new THREE.Shape(FLOOR.map(([x, y]) => new THREE.Vector2(WX(x), -WZ(y))));
  const floor = new THREE.Mesh(new THREE.ShapeGeometry(fShape), M.floor);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor); out.floor = floor;

  // structural slab following the apartment's L-shaped footprint (no overhang into the west recess)
  const slabMat = new THREE.MeshStandardMaterial({ color: 0xd9d6d0, roughness: 0.9 });
  for (const [a, b, c, d] of [[262, 1526, 156, 850], [655, 1526, 850, 1960]]) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry((b - a) / 100, 0.34, (d - c) / 100), slabMat);
    slab.position.set(WX((a + b) / 2), -0.245, WZ((c + d) / 2)); slab.receiveShadow = true; scene.add(slab);
  }

  for (const [ext, holes] of WALLS) {
    const s = new THREE.Shape(ext.map(([x, y]) => new THREE.Vector2(WX(x), -WZ(y))));
    for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(WX(x), -WZ(y)))));
    const geo = new THREE.ExtrudeGeometry(s, { depth: H, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    out.shell.add(shadow(new THREE.Mesh(geo, [capMat, M.wall])));
  }
  for (const f of FILLERS) boxCm(out.shell, f[0], f[1], f[2], f[3], 0, H, M.wall);

  // Facade glazing: sills, headers, glass and black mullions
  for (const o of OPENINGS) {
    const [x0, y0, x1, y1] = o.r, alongX = (x1 - x0) > (y1 - y0);
    if (o.sill > 0) boxCm(out.shell, x0, y0, x1, y1, 0, o.sill, M.wall);
    boxCm(out.shell, x0, y0, x1, y1, o.head, H, M.wall);
    const mid = alongX ? (y0 + y1) / 2 : (x0 + x1) / 2, len = alongX ? x1 - x0 : y1 - y0, a0 = alongX ? x0 : y0;
    const n = Math.max(1, Math.round(len / 130));
    const seg = (s0, s1, h0, h1, mat, t = 2) => alongX ? boxCm(out.shell, s0, mid - t / 2, s1, mid + t / 2, h0, h1, mat, false) : boxCm(out.shell, mid - t / 2, s0, mid + t / 2, s1, h0, h1, mat, false);
    for (let i = 0; i < n; i++) {
      const s0 = a0 + len * i / n, s1 = a0 + len * (i + 1) / n;
      const isOpen = o.open && s0 >= o.open[0] - 1 && s1 <= o.open[1] + 60;
      if (!isOpen) seg(s0, s1, o.sill, o.head, o.frosted ? frosted : glass, 1.2);
      seg(s0 - 2.5, s0 + 2.5, o.sill, o.head, frame, 6);
    }
    seg(a0 + len - 2.5, a0 + len + 2.5, o.sill, o.head, frame, 6);
    seg(a0, a0 + len, o.head - 0.05, o.head, frame, 6);
    seg(a0, a0 + len, o.sill, o.sill + 0.04, frame, 6);
    if (o.open) {
      // a slid-open panel parked in front of its neighbour, and a free gap for walking onto the terrace
      seg(o.open[0] - 130, o.open[0], o.sill, o.head, glass, 1.2).position.z += 0.06;
      out.blockers.push(...(alongX ? [[x0, y0 - 4, o.open[0], y1 + 4], [o.open[1], y0 - 4, x1, y1 + 4]] : []));
    } else out.blockers.push([x0 - 4, y0 - 4, x1 + 4, y1 + 4]);
  }
  // Front door (closed)
  boxCm(out.shell, 1393, 1262, 1405, 1422, 0, 2.4, M.cabDark);
  cyl(out.shell, M.metal, 0.012, 0.9, WX(1390), 0.6, WZ(1290), 8);
  boxCm(out.shell, 1385, 1262, 1420, 1422, 2.4, H, M.wall);
  out.blockers.push([1385, 1255, 1420, 1430]);

  // Ceiling (casts shadow so the sun only enters through windows)
  const ceil = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(FLOOR.map(([x, y]) => new THREE.Vector2(WX(x), WZ(y))))), M.ceiling);
  ceil.geometry.rotateX(Math.PI / 2); ceil.position.y = H; ceil.castShadow = true; ceil.receiveShadow = true;
  out.ceiling.add(ceil);
  const roofCaster = new THREE.Mesh(new THREE.BoxGeometry(13, 0.2, 18.5), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  roofCaster.position.set(WX(890), H + 0.4, WZ(1050)); roofCaster.castShadow = true; out.ceiling.add(roofCaster);

  // Linear light slots + spots
  const slots = [[1000, 1500, 1000, 1910], [1345, 1460, 1345, 1910], [760, 1250, 1080, 1250], [990, 650, 1250, 650], [330, 240, 330, 600], [610, 640, 610, 820], [1150, 760, 1150, 1040], [720, 880, 1030, 880]];
  for (const [ax, ay, bx2, by] of slots) {
    const horiz = ay === by, w = horiz ? bx2 - ax : 4, d = horiz ? 4 : by - ay;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w / 100, 0.01, d / 100), led);
    m.position.set(WX((ax + bx2) / 2), H - 0.006, WZ((ay + by) / 2)); out.ceiling.add(m);
  }
  const spotPos = [[1150, 1520], [1150, 1890], [760, 1600], [760, 1850], [1270, 1300], [1330, 1380], [480, 520], [800, 300], [800, 560], [1100, 300], [1100, 520], [1380, 350], [1380, 600], [870, 980], [420, 720], [1290, 1100], [1240, 790], [1340, 790]];
  const spotGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.09, 16);
  const spotMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f3, roughness: 0.4 });
  for (const [x, y] of spotPos) {
    const s = new THREE.Mesh(spotGeo, spotMat); s.position.set(WX(x), H - 0.045, WZ(y)); out.ceiling.add(s);
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.03, 16), bulb); l.rotation.x = Math.PI / 2; l.position.set(WX(x), H - 0.091, WZ(y)); out.ceiling.add(l);
  }

  // Room night lights (warm)
  const lightAt = [['living', 1170, 1700], ['dining', 830, 1720], ['kitchen', 960, 1330], ['family', 1230, 900], ['master', 600, 420], ['bed2', 1100, 420], ['work', 860, 990], ['entry', 1270, 1330], ['dressing', 760, 720], ['bath', 1380, 500]];
  for (const [id, x, y] of lightAt) {
    const l = new THREE.PointLight(0xffc98c, 0, 6.5, 1.6); l.position.set(WX(x), H - 0.35, WZ(y)); l.userData.room = id;
    scene.add(l); out.roomLights.push(l);
  }

  // Bathroom floors and wall tiles
  const wetFloor = (x0, y0, x1, y1) => boxCm(out.shell, x0, y0, x1, y1, 0, 0.004, M.bathFloor, false);
  const tileWall = (x0, y0, x1, y1, mat = M.bathWall2, h = 2.45) => boxCm(out.shell, x0, y0, x1, y1, 0.004, h, mat, false);
  wetFloor(302, 625, 565, 830); wetFloor(1294, 290, 1475, 722); wetFloor(1202, 1058, 1383, 1150);

  // ---------- generic builders (local metres, front = +z) ----------
  const B = {
    sofa(w, d, fab = M.fabric, pillow = M.fabric2) {
      const g = grp(w, d);
      bx(g, plinth, w - 0.1, 0.06, d - 0.1, 0, 0, 0, false);
      rb(g, fab, w, 0.24, d, 0, 0.05, 0, 0.06);
      const n = w > 2.2 ? 3 : 2, cw = (w - 0.36) / n;
      for (let i = 0; i < n; i++) rb(g, fab, cw - 0.01, 0.17, d - 0.3, -w / 2 + 0.18 + cw * (i + 0.5), 0.27, 0.12, 0.07);
      rb(g, fab, w - 0.04, 0.44, 0.3, 0, 0.27, -d / 2 + 0.16, 0.12);
      for (const s of [-1, 1]) rb(g, fab, 0.18, 0.34, d, s * (w / 2 - 0.09), 0.27, 0, 0.08);
      for (const s of [-1, 1]) { const p = rb(g, pillow, 0.45, 0.42, 0.14, s * (w / 2 - 0.5), 0.42, -d / 2 + 0.38, 0.07); p.rotation.x = -0.25; p.rotation.z = s * 0.08; }
      return g;
    },
    tub(r = 0.42, fab = M.fabric2) {
      const g = grp(r * 2, r * 2);
      cyl(g, plinth, r * 0.8, 0.08, 0, 0, 0, 32);
      cyl(g, fab, r * 0.92, 0.36, 0, 0.06, 0.03, 32);
      const s = new THREE.Shape();
      const a0 = Math.PI * 0.05, a1 = Math.PI * 0.95;
      s.absarc(0, 0, r, a0, a1, false); s.absarc(0, 0, r - 0.17, a1, a0, true);
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.36, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 4, curveSegments: 32 });
      geo.rotateX(-Math.PI / 2);
      const m = shadow(new THREE.Mesh(geo, fab)); m.position.y = 0.38; g.add(m);
      return g;
    },
    glassSide(r = 0.25, h = 0.5) {
      const g = grp(r * 2, r * 2);
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.95, 0.06, h - 0.02, 28, 6, true), new THREE.MeshStandardMaterial({ color: 0xd8d8d8, metalness: 1, roughness: 0.25, wireframe: true }));
      wire.position.y = (h - 0.02) / 2; g.add(wire);
      cyl(g, glass, r, 0.012, 0, h - 0.012, 0, 32);
      return g;
    },
    rug(w, d, round = false, mat = M.rug) {
      const g = grp(0, 0); g.userData.size = null;
      const m = round ? cyl(g, mat, w / 2, 0.012, 0, 0.004, 0, 48) : bx(g, mat, w, 0.012, d, 0, 0.004, 0, false);
      m.castShadow = false; return g;
    },
    bed(w, l) {
      const g = grp(w + 0.1, l + 0.1);
      bx(g, plinth, w - 0.1, 0.1, l - 0.1, 0, 0, 0.02);
      rb(g, M.fabric, w, 0.26, l, 0, 0.08, 0, 0.03);
      rb(g, M.linen, w - 0.04, 0.22, l - 0.06, 0, 0.32, 0.02, 0.06);
      const duvet = rb(g, M.linen, w + 0.06, 0.08, l * 0.68, 0, 0.5, l * 0.15, 0.04); duvet.rotation.x = 0.01;
      bx(g, M.linen, w + 0.07, 0.36, 0.03, 0, 0.2, l * 0.15 + l * 0.34, false);
      for (const s of [-1, 1]) { const p = rb(g, M.linen, w * 0.42, 0.18, 0.5, s * w * 0.24, 0.52, -l / 2 + 0.35, 0.08); p.rotation.x = -0.4; }
      rb(g, M.fabric, w + 0.1, 1.15, 0.12, 0, 0.0, -l / 2 - 0.02, 0.04);
      return g;
    },
    nightstand(w = 0.6, d = 0.42, h = 0.48) {
      const g = grp(w, d);
      bx(g, M.cab, w, h, d, 0, 0.12);
      bx(g, M.flute, w - 0.02, h * 0.45, 0.012, 0, 0.12 + h * 0.5, d / 2 + 0.006, false);
      bx(g, M.metal, 0.012, 0.12, 0.012, -w / 2 + 0.06, 0, d / 2 - 0.05); bx(g, M.metal, 0.012, 0.12, 0.012, w / 2 - 0.06, 0, d / 2 - 0.05);
      return g;
    },
    wardrobe(w, d, h = H - 0.05, doors = 0, mat = M.cab) {
      const g = grp(w, d);
      bx(g, mat, w, h, d, 0, 0);
      const n = doors || Math.max(1, Math.round(w / 0.5));
      for (let i = 1; i < n; i++) bx(g, plinth, 0.004, h - 0.02, 0.004, -w / 2 + w * i / n, 0.01, d / 2 + 0.001, false);
      for (let i = 0; i < n; i++) bx(g, M.dark, 0.012, 0.35, 0.01, -w / 2 + w * (i + (i % 2 ? 0.08 : 0.92)) / n, h * 0.42, d / 2 + 0.006, false);
      return g;
    },
    shelves(w, h, d, rows, cols, opts = {}) {
      const g = grp(w, d), t = 0.025, mat = opts.mat || M.cab;
      bx(g, mat, w, t, d, 0, 0); bx(g, mat, w, t, d, 0, h - t);
      bx(g, mat, t, h, d, -w / 2 + t / 2, 0); bx(g, mat, t, h, d, w / 2 - t / 2, 0);
      bx(g, M.cabDark, w - 0.02, h - 0.02, 0.01, 0, 0.01, -d / 2 + 0.005, false);
      const rh = (h - t) / rows;
      for (let j = 0; j < rows; j++) {
        const y = t + j * rh; if (j) bx(g, mat, w, t, d, 0, y - t);
        const cw = (w - t) / cols;
        for (let i = 0; i < cols; i++) {
          const off = opts.stagger ? (j % 2 ? 0.25 : -0.25) * cw : 0;
          if (i && cols > 1) bx(g, mat, t, rh - t, d, -w / 2 + t / 2 + cw * i + off, y);
          if (opts.led !== false) bx(g, led, cw * 0.8, 0.006, 0.01, -w / 2 + cw * (i + 0.5), y + rh - t - 0.012, d / 2 - 0.03, false);
          const kind = R();
          const cx = -w / 2 + cw * (i + 0.5);
          if (kind < 0.55) B.books(g, cx - cw * 0.2, y, d, Math.min(cw * 0.55, 0.32), rh * 0.75);
          else if (kind < 0.9) g.add(B.vase(0.06 + R() * 0.05, Math.min(rh * 0.7, 0.18 + R() * 0.2), cx + cw * 0.12, y, 0));
        }
      }
      return g;
    },
    books(g, x, y, d, w, maxH) {
      let cx = x - w / 2;
      const cols = [0xe9e5df, 0xd8d0c4, 0x9a8f83, 0x5d5650, 0xc9bba7, 0xf2efe9, 0x3a3a3a];
      while (cx < x + w / 2) {
        const bw = 0.02 + R() * 0.03, bh = maxH * (0.6 + R() * 0.4);
        const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, d * 0.7), new THREE.MeshStandardMaterial({ color: cols[Math.floor(R() * cols.length)], roughness: 0.8 }));
        m.position.set(cx + bw / 2, y + bh / 2, 0); m.castShadow = true; g.add(m); cx += bw + 0.002;
      }
    },
    vase(r, h, x = 0, y = 0, z = 0, mat = M.vase) {
      const pts = [];
      const k = R();
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const rr = k < 0.5 ? r * (0.55 + 0.6 * Math.sin(Math.PI * (0.15 + t * 0.75))) : r * (0.7 + 0.4 * Math.sin(Math.PI * t) - (t > 0.85 ? 0.35 : 0));
        pts.push(new THREE.Vector2(Math.max(0.01, rr), t * h));
      }
      const m = shadow(new THREE.Mesh(new THREE.LatheGeometry(pts, 24), mat)); m.position.set(x, y, z); return m;
    },
    plant(h = 1.6, potR = 0.22) {
      const g = grp(potR * 2.4, potR * 2.4);
      g.add(B.vase(potR, potR * 1.8, 0, 0, 0, M.vase));
      const stems = 3 + Math.floor(R() * 3);
      for (let s = 0; s < stems; s++) {
        const sh = h * (0.55 + R() * 0.45), ang = R() * Math.PI * 2, lean = 0.08 + R() * 0.15;
        const top = new THREE.Vector3(Math.cos(ang) * lean * sh, sh, Math.sin(ang) * lean * sh);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, sh, 6), bark);
        stem.position.copy(top).multiplyScalar(0.5); stem.lookAt(top); stem.rotateX(Math.PI / 2); g.add(stem);
        for (let l = 0; l < 14; l++) {
          const lg = new THREE.PlaneGeometry(0.035, 0.42); lg.translate(0, 0.21, 0);
          const lm = new THREE.Mesh(lg, l % 3 ? leaf : leaf2);
          lm.position.copy(top); lm.rotation.set((R() - 0.5) * 2.4, R() * Math.PI * 2, (R() - 0.5) * 2.4); lm.castShadow = true; g.add(lm);
        }
      }
      return g;
    },
    tree(h = 2.2) {
      const g = grp(0.9, 0.9);
      cyl(g, M.vase, 0.38, 0.55, 0, 0, 0, 24, 0.3);
      cyl(g, bark, 0.04, h * 0.6, 0, 0.5, 0, 8, 0.06);
      for (let i = 0; i < 6; i++) {
        const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28 + R() * 0.2, 1), leaf2);
        s.position.set((R() - 0.5) * 0.7, h * 0.75 + R() * h * 0.35, (R() - 0.5) * 0.7); s.scale.y = 0.7; s.castShadow = true; g.add(s);
      }
      return g;
    },
    pendant(drop, kind = 'cyl') {
      const g = new THREE.Group();
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, drop, 6), frame); cord.position.y = H - drop / 2; g.add(cord);
      const y = H - drop;
      if (kind === 'cyl') {
        const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.26, 24, 1, true), lampGlass); shade.position.y = y - 0.13; g.add(shade);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 12), M.metal); cap.position.y = y; g.add(cap);
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 8), bulb); b.position.y = y - 0.12; g.add(b);
      } else {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), bulb); b.position.y = y - 0.08; g.add(b);
        const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 16, 1, true), lampGlass); sh.position.y = y - 0.15; g.add(sh);
      }
      return g;
    },
    chandelier(len = 1.4) {
      const g = new THREE.Group(), y = 2.05;
      for (const s of [-0.35, 0.35]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, H - y, 6), frame); c.position.set(0, (H + y) / 2, s * len); g.add(c); }
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, len, 8), M.metal); rod.rotation.x = Math.PI / 2; rod.position.y = y; g.add(rod);
      for (let i = 0; i < 13; i++) {
        const t = (i / 12 - 0.5) * len, a = R() * Math.PI * 2, rr = 0.15 + R() * 0.25;
        const p = new THREE.Vector3(Math.cos(a) * rr, y + (R() - 0.6) * 0.25, t + Math.sin(a) * 0.12);
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 6), M.metal);
        const from = new THREE.Vector3(0, y, t); arm.scale.y = from.distanceTo(p); arm.position.copy(from).lerp(p, 0.5); arm.lookAt(p); arm.rotateX(Math.PI / 2); g.add(arm);
        const sph = new THREE.Mesh(new THREE.SphereGeometry(0.07 + R() * 0.03, 20, 14), lampGlass); sph.position.copy(p); g.add(sph);
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), bulb); core.position.copy(p); g.add(core);
      }
      return g;
    },
    tv(w = 1.65) {
      const g = grp(w, 0.05), h = w * 0.5625;
      bx(g, screen, w, h, 0.035, 0, 0, 0, true);
      const s = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.02, h - 0.02), new THREE.MeshStandardMaterial({ color: 0x0b0e12, roughness: 0.05, metalness: 0.6, emissive: 0x0a1420, emissiveIntensity: 0.4 }));
      s.position.set(0, h / 2, 0.019); g.add(s); g.userData.screen = s;
      return g;
    },
    curtain(w, h = H - 0.08) {
      const geo = new THREE.PlaneGeometry(w, h, Math.max(8, Math.round(w * 30)), 6);
      const base = geo.attributes.position.array.slice();
      const m = new THREE.Mesh(geo, curtainMat); m.castShadow = false;
      m.userData = { base, w, phase: R() * 6 };
      out.curtains.push(m); return m;
    },
  };
  out.B = B;
  const addCurtain = (x, y, w, face) => {
    const g = new THREE.Group(); const c = B.curtain(w); c.position.y = (H - 0.08) / 2; g.add(c);
    put(g, x, y, face, false, out.furniture);
  };

  // ================= LIVING =================
  // TV wall: sculpted feature panel across the wall, floating console, shelving + fireplace + vitrine
  {
    const fw = (1773 - 1426) / 100;
    const feat = new THREE.Mesh(worldUV(new THREE.BoxGeometry(fw, H - 0.02, 0.02), fw, H, 0.02), M.feature);
    feat.rotation.y = -Math.PI / 2; feat.position.set(WX(1383), H / 2, WZ((1426 + 1773) / 2)); feat.receiveShadow = true; out.shell.add(feat);
    const tv = B.tv(1.7); tv.position.y = 1.0; put(tv, 1380, 1605, 'W', false);
    const greige = new THREE.MeshStandardMaterial({ color: 0xcfc9c0, roughness: 0.55 }); out.extraMats.push(greige);
    const con = new THREE.Group(); con.userData.size = [3.15, 0.45];
    bx(con, greige, 2.45, 0.3, 0.45, 0.35, 0.32);
    for (let i = 1; i < 3; i++) bx(con, plinth, 0.004, 0.28, 0.004, 0.35 - 1.225 + 2.45 * i / 3, 0.33, 0.226, false);
    // open log niche
    const nx = -1.25; bx(con, M.cabDark, 0.7, 0.02, 0.45, nx, 0.32); bx(con, M.cabDark, 0.7, 0.02, 0.45, nx, 0.6); bx(con, M.cabDark, 0.02, 0.3, 0.45, nx - 0.34, 0.32);
    for (let i = 0; i < 9; i++) { const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.4, 8), M.wood); lg.rotation.x = Math.PI / 2; lg.position.set(nx - 0.25 + (i % 4) * 0.12 + (Math.floor(i / 4) % 2) * 0.06, 0.39 + Math.floor(i / 4) * 0.08, 0); lg.castShadow = true; con.add(lg); }
    bx(con, led, 2.3, 0.008, 0.01, 0.35, 0.312, 0.2, false);
    put(con, 1361, 1612, 'W', false);
    out.blockers.push([1335, 1440, 1385, 1775]);
    con.children.forEach((c) => {});
    // shelving above fireplace
    const sh = B.shelves(1.08, H - 0.66, 0.36, 4, 2, { stagger: true }); sh.position.y = 0.64; put(sh, 1346, 1828, 'W', false);
    // fireplace
    const fp = new THREE.Group(); fp.userData.size = [1.55, 0.38];
    bx(fp, greige, 1.55, 0.64, 0.38, 0, 0);
    bx(fp, M.dark, 1.3, 0.28, 0.02, 0, 0.26, 0.17, false);
    const fbx = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.27, 0.05), new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.9 })); fbx.position.set(0, 0.395, 0.18); fp.add(fbx);
    const ftex = GEN.flame();
    const flames = new THREE.Group();
    for (let i = 0; i < 9; i++) {
      const fm = new THREE.MeshBasicMaterial({ map: ftex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0xffffff });
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.2), fm); f.geometry.translate(0, 0.1, 0);
      f.position.set(-0.56 + i * 0.14, 0.28, 0.21); f.userData.ph = R() * 10; flames.add(f);
    }
    const ember = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.02, 0.02), new THREE.MeshBasicMaterial({ color: 0xff5a1a })); ember.position.set(0, 0.275, 0.205); flames.add(ember);
    fp.add(flames);
    const glassF = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.27), glass); glassF.position.set(0, 0.395, 0.215); fp.add(glassF);
    put(fp, 1346, 1852, 'W', false);
    out.blockers.push([1326, 1775, 1385, 1932]);
    const fl = new THREE.PointLight(0xff8a3a, 0, 4, 1.8); fl.position.set(WX(1300), 0.5, WZ(1850)); scene.add(fl);
    out.fire = { flames, light: fl };
    // glass vitrine (tall, lit)
    const vit = new THREE.Group(); vit.userData.size = [0.5, 0.36];
    bx(vit, M.cabDark, 0.5, H - 0.7, 0.36, 0, 0.64);
    bx(vit, M.dark, 0.46, H - 0.76, 0.3, 0, 0.67, -0.02);
    for (let i = 0; i < 5; i++) {
      const y = 0.9 + i * 0.36; bx(vit, glass, 0.44, 0.008, 0.28, 0, y, -0.02, false);
      for (let k = 0; k < 3; k++) { const wg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.012, 0.16, 12, 1, true), lampGlass); wg.position.set(-0.12 + k * 0.12, y + 0.09, -0.03); vit.add(wg); }
    }
    bx(vit, led, 0.008, H - 0.85, 0.008, -0.215, 0.7, 0.15, false); bx(vit, led, 0.008, H - 0.85, 0.008, 0.215, 0.7, 0.15, false);
    bx(vit, glass, 0.48, H - 0.74, 0.006, 0, 0.67, 0.18, false);
    put(vit, 1346, 1660 + 250, 'W', false);
  }
  put(B.sofa(2.5, 0.98), 1155, 1592, 'S');
  put(B.sofa(2.5, 0.98), 1155, 1820, 'N');
  {
    const ct = new THREE.Group(); ct.userData.size = [1.25, 0.65];
    const top = cyl(ct, M.cab, 0.5, 0.06, 0, 0.32, 0, 48); top.scale.set(1.25, 1, 0.7);
    const base = cyl(ct, M.cab, 0.36, 0.32, 0, 0, 0, 48); base.scale.set(1.15, 1, 0.55);
    ct.add(B.vase(0.09, 0.22, 0.25, 0.38, 0)); put(ct, 1155, 1706, 'S');
    const st = new THREE.Group(); st.userData.size = [0.36, 0.36];
    const stool = cyl(st, M.cabDark, 0.18, 0.42, 0, 0, 0, 32, 0.15); stool.scale.set(1, 1, 1);
    put(st, 1330, 1706, 'S');
    put(B.rug(3.6, 2.9), 1155, 1706, 'S', false);
  }
  addCurtain(1300, 1922, 1.1, 'N'); addCurtain(790, 1922, 0.9, 'N');

  // ================= DINING =================
  {
    const t = new THREE.Group(); t.userData.size = [1.0, 2.4];
    bx(t, glass, 1.0, 0.025, 2.4, 0, 0.73, 0, false);
    bx(t, frame, 1.0, 0.004, 2.4, 0, 0.726, 0, false).material = new THREE.MeshStandardMaterial({ color: 0x9fb6b4, transparent: true, opacity: 0.5 });
    for (const z of [-0.65, 0.65]) rb(t, M.stone, 0.42, 0.72, 0.42, 0, 0, z, 0.2);
    t.add(B.vase(0.12, 0.25, 0, 0.755, 0));
    put(t, 865, 1722, 'S');
    const chairM = new THREE.MeshStandardMaterial({ color: 0xc9bcab, roughness: 0.6 }); out.extraMats.push(chairM);
    const chair = () => {
      const g = grp(0.52, 0.52);
      for (const s of [-1, 1]) { bx(g, chairM, 0.06, 0.74, 0.06, s * 0.22, 0, -0.2); bx(g, chairM, 0.06, 0.45, 0.06, s * 0.22, 0, 0.2); bx(g, chairM, 0.06, 0.06, 0.44, s * 0.22, 0.3, 0); }
      rb(g, M.linen, 0.5, 0.08, 0.48, 0, 0.44, 0.01, 0.03);
      rb(g, chairM, 0.52, 0.2, 0.08, 0, 0.6, -0.2, 0.04);
      return g;
    };
    for (const y of [1617, 1687, 1757, 1827]) { put(chair(), 788, y, 'E'); put(chair(), 942, y, 'W'); }
    const ch = B.chandelier(1.5); ch.position.set(WX(865), 0, WZ(1722)); out.ceiling.add(ch);
    // drinks vitrine on the facade wall (designer render): champagne frame, two lit glass columns,
    // onyx-backed bottle niche in the middle, glassware on glass shelves
    const v = grp(1.04, 0.46), VH = H - 0.02;
    const N0 = 1.0, N1 = 1.55;                                       // bottle niche between wine fridge and glass cabinet
    const warm = new THREE.MeshStandardMaterial({ color: 0xcdbfa6, roughness: 0.55, emissive: 0x3a2e1c, emissiveIntensity: 0.35 }); out.extraMats.push(warm);
    // open carcass: back, sides, top (front left open for the glass doors)
    bx(v, M.metal, 1.04, VH, 0.03, 0, 0, -0.215); bx(v, M.metal, 0.04, VH, 0.46, -0.5, 0); bx(v, M.metal, 0.04, VH, 0.46, 0.5, 0);
    bx(v, M.metal, 1.04, 0.05, 0.46, 0, VH - 0.05);
    bx(v, warm, 0.96, VH - 0.15, 0.01, 0, 0.1, -0.195, false);      // lit champagne back
    for (const s2 of [-1, 1]) bx(v, warm, 0.01, VH - 0.15, 0.4, s2 * 0.475, 0.1, 0, false);
    bx(v, M.cab, 1.0, 0.1, 0.44, 0, 0);                              // plinth
    // wine fridge in the lower part
    const WF1 = N0 - 0.03;
    bx(v, M.dark, 0.96, WF1 - 0.1, 0.4, 0, 0.1, -0.02);
    const cold = new THREE.MeshStandardMaterial({ color: 0x0c0f12, roughness: 0.4, emissive: 0x9fc7ff, emissiveIntensity: 0.0 });
    for (let r = 0; r < 5; r++) for (let k = 0; k < 7; k++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 10), new THREE.MeshStandardMaterial({ color: [0x1d3322, 0x2b1210, 0x14161a][(r + k) % 3], roughness: 0.25 }));
      b.rotation.x = Math.PI / 2; b.position.set(-0.39 + k * 0.13, 0.2 + r * 0.15, 0.0); v.add(b);
    }
    for (let r = 0; r < 5; r++) bx(v, steel, 0.94, 0.01, 0.36, 0, 0.155 + r * 0.15, 0.0, false);
    bx(v, led, 0.9, 0.006, 0.01, 0, WF1 - 0.03, 0.16, false);
    bx(v, steel, 0.96, WF1 - 0.1, 0.02, 0, 0.1, 0.205); // stainless door frame
    const tint = new THREE.MeshStandardMaterial({ color: 0x223038, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.38 });
    const dg = new THREE.Mesh(new THREE.BoxGeometry(0.88, WF1 - 0.18, 0.012), tint); dg.position.set(0, 0.1 + (WF1 - 0.1) / 2, 0.218); v.add(dg);
    bx(v, M.dark, 0.88, WF1 - 0.18, 0.01, 0, 0.14, 0.205, false).visible = false;
    bx(v, steel, 0.5, 0.02, 0.03, 0, WF1 - 0.08, 0.235);           // handle
    bx(v, M.metal, 1.0, 0.03, 0.44, 0, N0 - 0.03); bx(v, M.metal, 1.0, 0.03, 0.44, 0, N1);
    bx(v, M.stone, 0.96, N1 - N0, 0.02, 0, N0, -0.2);               // onyx/marble back
    bx(v, M.stone, 0.96, 0.03, 0.4, 0, N0, -0.01);                  // stone shelf
    bx(v, led, 0.94, 0.006, 0.01, 0, N1 - 0.012, 0.15, false);
    for (let k = 0; k < 3; k++) { const b = cyl(v, new THREE.MeshStandardMaterial({ color: [0x16301c, 0x2a1810, 0x111111][k], roughness: 0.15 }), 0.036, 0.32, -0.38 + k * 0.1, N0 + 0.03, -0.06, 12); b.castShadow = true; }
    cyl(v, glass, 0.06, 0.14, -0.08, N0 + 0.03, -0.02, 16);
    const shelvesAt = [N1 + 0.03, N1 + 0.3, N1 + 0.57, N1 + 0.84];
    for (const y of shelvesAt) {
      bx(v, glass, 0.94, 0.008, 0.38, 0, y, -0.02, false);
      for (let k = 0; k < 6; k++) {
        const x = -0.4 + k * 0.16 + (k > 2 ? 0.02 : 0);
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.012, 0.1, 12, 1, true), lampGlass); bowl.position.set(x, y + 0.15, -0.05); v.add(bowl);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.1, 6), lampGlass); stem.position.set(x, y + 0.058, -0.05); v.add(stem);
      }
    }
    bx(v, M.metal, 0.02, VH - N1 - 0.08, 0.02, 0, N1 + 0.03, 0.22);  // centre mullion between the two glass doors
    for (const s2 of [-1, 1]) { bx(v, led, 0.008, VH - N1 - 0.1, 0.008, s2 * 0.465, N1 + 0.03, 0.17, false); bx(v, glass, 0.48, VH - N1 - 0.08, 0.006, s2 * 0.25, N1 + 0.03, 0.225, false); }
    put(v, 714, 1595, 'E');
    // two ceiling spots over the vitrine
    for (const yy of [1570, 1620]) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 16), M.cab); sp.position.set(WX(735), H - 0.05, WZ(yy)); out.ceiling.add(sp); }
    put(B.plant(1.9, 0.24), 725, 1900, 'S');
  }
  addCurtain(696, 1675, 0.6, 'E'); addCurtain(696, 1865, 0.6, 'E');

  // ================= KITCHEN =================
  {
    // left counter along the window
    const lc = new THREE.Group(); lc.userData.size = [2.75, 0.64];
    bx(lc, M.cab, 2.75, 0.84, 0.6, 0, 0.06, -0.02); bx(lc, plinth, 2.7, 0.06, 0.55, 0, 0, -0.04, false);
    bx(lc, M.stone, 2.75, 0.04, 0.64, 0, 0.9);
    for (let i = 1; i < 5; i++) bx(lc, plinth, 0.004, 0.82, 0.004, -1.375 + 2.75 * i / 5, 0.07, 0.282, false);
    bx(lc, plinth, 2.7, 0.004, 0.004, 0, 0.5, 0.282, false);
    const sink = bx(lc, M.dark, 0.55, 0.012, 0.4, -0.8, 0.936, 0, false);
    const fct = new THREE.Group(); fct.position.set(-0.8, 0.94, -0.24); lc.add(fct);
    cyl(fct, M.metal, 0.018, 0.42, 0, 0, 0, 12);
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.014, 8, 24, Math.PI), M.metal); arc.position.set(0, 0.42, 0.12); arc.rotation.y = Math.PI / 2; fct.add(arc);
    bx(lc, new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 0.1, metalness: 0.3 }), 0.6, 0.008, 0.5, 0.45, 0.94, 0, false);
    put(lc, 721, 1385, 'E');
    // tall wall: glass upper + ovens + fridge + pantry
    const tw = new THREE.Group(); tw.userData.size = [3.73, 0.66];
    const X = (cm) => (cm - 901.5) / 100;
    bx(tw, M.cab, 0.85, 0.84, 0.6, X(757), 0.06); bx(tw, M.stone, 0.85, 0.04, 0.64, X(757), 0.9, 0.02);
    bx(tw, M.stone, 0.85, 0.55, 0.02, X(757), 0.94, -0.3);
    bx(tw, M.metal, 0.85, 1.0, 0.38, X(757), 1.55, -0.12); bx(tw, M.cab, 0.81, 0.96, 0.36, X(757), 1.57, -0.13); bx(tw, glass, 0.82, 0.96, 0.006, X(757), 1.57, 0.075, false); bx(tw, M.metal, 0.012, 0.96, 0.012, X(757), 1.57, 0.075, false);
    for (let i = 0; i < 2; i++) { bx(tw, glass, 0.8, 0.008, 0.33, X(757), 1.85 + i * 0.32, -0.12, false); for (let k = 0; k < 5; k++) { const wg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.12, 10, 1, true), lampGlass); wg.position.set(X(725) + k * 0.15, 1.6 + i * 0.32 + 0.07, -0.12); tw.add(wg); } }
    bx(tw, led, 0.008, 0.95, 0.008, X(718), 1.57, 0.03, false);
    const tall = (x0, x1, kind) => {
      const w = (x1 - x0) / 100, cx = X((x0 + x1) / 2);
      bx(tw, M.cab, w - 0.004, H - 0.08, 0.66, cx, 0.03);
      if (kind === 'oven') {
        bx(tw, new THREE.MeshStandardMaterial({ color: 0x0d0d0e, roughness: 0.08, metalness: 0.5 }), w - 0.06, 0.6, 0.02, cx, 0.82, 0.335);
        bx(tw, steel, w - 0.12, 0.015, 0.03, cx, 1.36, 0.35);
      }
      if (kind === 'fridge') {
        bx(tw, ceramic, w - 0.03, 1.9, 0.02, cx, 0.06, 0.335);
        bx(tw, plinth, 0.004, 1.9, 0.024, cx, 0.06, 0.336, false);
        bx(tw, plinth, w - 0.03, 0.004, 0.024, cx, 1.96, 0.336, false);
        for (const s of [-1, 1]) bx(tw, steel, 0.018, 1.0, 0.04, cx + s * 0.045, 0.85, 0.36);
        bx(tw, M.dark, 0.12, 0.2, 0.012, cx + 0.2, 1.05, 0.347, false); // water dispenser
      }
      if (kind === 'pantry') bx(tw, M.dark, 0.012, 0.4, 0.01, cx - w / 2 + 0.06, 1.0, 0.335, false);
    };
    tall(800, 865, 'oven'); tall(865, 930, 'oven'); tall(930, 1020, 'fridge'); tall(1020, 1088, 'pantry');
    put(tw, 901.5, 1206, 'S');
    // island with waterfall end and floating LED
    // island 2.7 m (850–1120): closed cabinets on the seating side at the west end, three stools to the east,
    // special quartzite top + waterfall end (perimeter counters are classic marble)
    const IW = 2.7, CW = 1.05, isl = grp(IW, 1.0);
    bx(isl, M.cab, IW - 0.05, 0.86, 0.72, -0.025, 0.02, -0.12);
    bx(isl, M.kstone, IW, 0.05, 1.0, 0, 0.88);
    bx(isl, M.kstone, 0.05, 0.88, 1.0, IW / 2 - 0.025, 0);
    bx(isl, M.cab, CW, 0.86, 0.26, -IW / 2 + CW / 2, 0.02, 0.37);                       // seating-side cabinets
    bx(isl, plinth, 0.004, 0.84, 0.004, -IW / 2 + CW / 2, 0.03, 0.501, false);
    bx(isl, plinth, 0.004, 0.84, 0.004, -IW / 2 + CW, 0.03, 0.501, false);
    bx(isl, M.cab, IW - 0.05 - CW, 0.84, 0.03, -IW / 2 + CW + (IW - 0.05 - CW) / 2, 0.02, 0.245); // recessed knee panel
    bx(isl, led, IW - 0.1, 0.008, 0.01, 0, 0.865, 0.45, false);
    for (let i = 1; i < 5; i++) bx(isl, plinth, 0.004, 0.82, 0.004, -IW / 2 + IW * i / 5, 0.03, -0.481, false);
    put(isl, 985, 1415, 'S');
    const stool = () => {
      const g = grp(0.45, 0.45);
      for (const s of [-1, 1]) {
        bx(g, M.metal, 0.02, 0.98, 0.02, s * 0.18, 0, -0.14); bx(g, M.metal, 0.02, 0.66, 0.02, s * 0.18, 0, 0.16);
        bx(g, M.metal, 0.02, 0.02, 0.32, s * 0.18, 0.25, 0.01); bx(g, M.metal, 0.12, 0.01, 0.04, s * 0.18, 0, 0.16);
      }
      rb(g, M.fabric, 0.44, 0.06, 0.4, 0, 0.66, 0, 0.03);
      rb(g, M.fabric, 0.44, 0.2, 0.05, 0, 0.8, -0.17, 0.025);
      return g;
    };
    for (const x of [978, 1032, 1086]) put(stool(), x, 1500, 'N');
    for (const x of [905, 985, 1065]) at(out.ceiling, B.pendant(0.85), WX(x), WZ(1415));
  }

  // ================= ENTRY =================
  {
    const cl = grp(1.8, 0.66), D = 0.66, NX0 = -0.45, NX1 = 0.3, NT = 2.02;
    bx(cl, M.cab, NX0 + 0.9, H - 0.05, D, (-0.9 + NX0) / 2, 0);
    bx(cl, M.cab, 0.9 - NX1, H - 0.05, D, (NX1 + 0.9) / 2, 0);
    bx(cl, M.cab, NX1 - NX0, H - 0.05 - NT, D, (NX0 + NX1) / 2, NT);
    bx(cl, M.cab, NX1 - NX0, 0.02, D, (NX0 + NX1) / 2, 0);
    for (const x of [-0.675, 0.6]) bx(cl, plinth, 0.004, H - 0.07, 0.004, x, 0.01, D / 2 + 0.001, false);
    bx(cl, plinth, NX1 - NX0, 0.004, 0.004, (NX0 + NX1) / 2, NT + 0.33, D / 2 + 0.001, false);
    bx(cl, M.cab, NX1 - NX0, NT, 0.02, (NX0 + NX1) / 2, 0, -D / 2 + 0.01);
    const em = new THREE.Mesh(new THREE.BoxGeometry(NX1 - NX0 - 0.08, 1.0, 0.01), mirror); em.position.set((NX0 + NX1) / 2, 1.5, -D / 2 + 0.03); cl.add(em);
    bx(cl, M.kstone, NX1 - NX0 + 0.3, 0.07, 0.5, (NX0 + NX1) / 2 + 0.15, 0.45, -D / 2 + 0.25);
    bx(cl, led, NX1 - NX0 - 0.04, 0.008, 0.01, (NX0 + NX1) / 2, NT - 0.01, 0.2, false);
    bx(cl, led, NX1 - NX0 + 0.25, 0.008, 0.01, (NX0 + NX1) / 2 + 0.15, 0.445, -0.05, false);
    for (const [x, z] of [[-0.3, -0.05], [-0.2, -0.08], [0.05, -0.02], [0.13, -0.05]]) rb(cl, M.dark, 0.08, 0.09, 0.24, x, 0.02, z, 0.03);
    put(cl, 1293, 1212, 'S');
    const pl = B.plant(1.3, 0.18); put(pl, 1360, 1460, 'S');
  }

  // ================= FAMILY CORNER =================
  {
    const left = B.shelves(0.9, H - 0.06, 0.34, 6, 1, { stagger: false }); put(left, 1367, 790, 'W');
    const right = B.shelves(0.45, H - 0.06, 0.34, 6, 1); put(right, 1367, 1022, 'W');
    const up = B.shelves(1.55, 1.1, 0.34, 2, 3, { stagger: true }); up.position.y = H - 1.16; put(up, 1367, 922, 'W', false);
    bx(up, led, 1.5, 0.008, 0.01, 0, -0.012, 0.15, false);
    put(B.sofa(1.95, 0.88, M.fabric, M.linen), 1306, 922, 'W');
    const pouf = new THREE.Group(); pouf.userData.size = [0.7, 0.55]; rb(pouf, M.fabric, 0.7, 0.4, 0.55, 0, 0, 0, 0.15); put(pouf, 1170, 800, 'S');
    put(B.plant(1.4, 0.2), 1115, 770, 'S');
    put(B.rug(2.0, 2.4), 1210, 925, 'W', false);
    // TV unit with fluted base on the opposite wall
    const tvu = new THREE.Group(); tvu.userData.size = [2.0, 0.38];
    bx(tvu, M.flute, 2.0, 0.5, 0.38, 0, 0);
    bx(tvu, M.cab, 2.0, 0.04, 0.38, 0, 0.5);
    bx(tvu, M.cab, 0.06, 1.4, 0.38, -0.97, 0.5); bx(tvu, M.cab, 0.06, 1.4, 0.38, 0.97, 0.5);
    bx(tvu, M.cab, 2.0, 0.04, 0.38, 0, 1.9); bx(tvu, M.cab, 2.0, 0.04, 0.38, 0, 2.3);
    bx(tvu, M.cab, 2.0, 0.04, 0.38, 0, H - 0.08);
    bx(tvu, led, 1.85, 0.008, 0.01, 0, 1.885, 0.16, false);
    B.books(tvu, -0.6, 1.94, 0.3, 0.45, 0.3); B.books(tvu, 0.4, 1.94, 0.3, 0.35, 0.28); B.books(tvu, -0.2, 2.34, 0.3, 0.5, 0.3);
    tvu.add(B.vase(0.08, 0.2, 0.75, 1.94, 0)); tvu.add(B.vase(0.1, 0.16, -0.75, 2.34, 0));
    const t2 = B.tv(1.4); t2.position.set(0, 0.85, -0.17); tvu.add(t2);
    put(tvu, 1080, 940, 'E');
    at(out.ceiling, B.pendant(0.55, 'globe'), WX(1210), WZ(925));
  }

  // ================= STUDY / GUEST =================
  {
    put(B.bed(1.4, 2.0), 800, 925, 'E');
    const desk = new THREE.Group(); desk.userData.size = [2.0, 0.55];
    bx(desk, M.wood, 2.0, 0.04, 0.55, 0, 0.72); bx(desk, M.cab, 0.45, 0.72, 0.52, -0.77, 0); bx(desk, M.cab, 0.04, 0.72, 0.5, 0.97, 0);
    desk.add(B.vase(0.06, 0.18, 0.6, 0.76, -0.1));
    const mon = new THREE.Group(); bx(mon, screen, 0.62, 0.36, 0.02, 0, 0.9, -0.15); bx(mon, M.metal, 0.05, 0.15, 0.03, 0, 0.76, -0.17); desk.add(mon);
    put(desk, 815, 1128, 'N');
    const ch = new THREE.Group(); ch.userData.size = [0.55, 0.55];
    cyl(ch, M.dark, 0.28, 0.04, 0, 0.03, 0, 5); cyl(ch, M.dark, 0.025, 0.42, 0, 0.03, 0, 8);
    rb(ch, M.fabric2, 0.5, 0.08, 0.48, 0, 0.45, 0, 0.03); rb(ch, M.fabric2, 0.48, 0.45, 0.07, 0, 0.55, 0.22, 0.03);
    put(ch, 860, 1060, 'S', false);
    put(B.wardrobe(2.0, 0.55), 1018, 950, 'W');
    put(B.plant(1.2, 0.18), 712, 1045, 'S');
    put(B.rug(1.6, 2.2), 860, 940, 'E', false);
  }

  // ================= MASTER SUITE =================
  {
    put(B.bed(1.9, 2.1), 478, 357, 'S');
    put(B.nightstand(), 346, 272, 'S'); put(B.nightstand(), 612, 272, 'S');
    for (const x of [346, 612]) at(out.ceiling, B.pendant(1.35), WX(x), WZ(272));
    const ns1 = new THREE.Group(); ns1.add(B.vase(0.05, 0.26, 0, 0.6, 0)); ns1.add(B.vase(0.04, 0.18, 0.1, 0.6, 0.05)); put(ns1, 330, 272, 'S', false);
    put(B.rug(2.0, 2.0, true), 728, 395, 'S', false);
    put(B.tub(0.44), 680, 350, 'S'); put(B.tub(0.44), 790, 440, 'W');
    put(B.glassSide(0.24, 0.5), 720, 430, 'S');
    // wardrobe + lit bag niche + vanity
    put(B.wardrobe(1.85, 0.45, H - 0.05, 3), 909, 338, 'W');
    const niche = B.shelves(0.3, H - 0.05, 0.45, 8, 1, { stagger: false }); put(niche, 909, 445, 'W');
    const van = new THREE.Group(); van.userData.size = [1.45, 0.6];
    bx(van, M.cab, 1.45, 0.06, 0.6, 0, 0.72);
    bx(van, M.flute, 1.45, 0.12, 0.012, 0, 0.62, 0.3, false);
    bx(van, M.cab, 0.6, 0.62, 0.58, 0.42, 0.0);
    for (let i = 1; i < 3; i++) bx(van, plinth, 0.58, 0.004, 0.004, 0.42, i * 0.2, 0.292, false);
    van.add(B.vase(0.11, 0.35, 0.45, 0.78, 0.0)); van.add(B.vase(0.1, 0.42, 0.62, 0.78, 0.08, M.metal));
    const grass = new THREE.Group(); for (let i = 0; i < 40; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.02, 0.4), new THREE.MeshStandardMaterial({ color: 0xa48b6c, side: THREE.DoubleSide })); p.position.set(0.62, 1.35, 0.08); p.rotation.set((R() - 0.5) * 1.4, R() * 3, (R() - 0.5) * 1.4); grass.add(p); } van.add(grass);
    put(van, 902, 535, 'W');
    const mir = new THREE.Mesh(new RoundedBoxGeometry(1.35, 0.68, 0.015, 4, 0.12), mirror); mir.position.set(WX(930.5), 1.5, WZ(535)); mir.rotation.y = -Math.PI / 2; out.furniture.add(mir);
    const vchair = B.tub(0.27, M.fabric2); vchair.scale.set(1, 0.95, 1); put(vchair, 838, 525, 'E', false);
    // TV wall with fluted cladding
    const cl = new THREE.Group(); cl.userData.size = [2.4, 0.06];
    bx(cl, M.cab, 2.4, H - 0.02, 0.03, 0, 0.0); bx(cl, M.flute, 2.4, 0.45, 0.05, 0, 0.0); bx(cl, led, 2.3, 0.008, 0.01, 0, 0.452, 0.02, false);
    const t = B.tv(1.3); t.position.set(0, 1.0, 0.03); cl.add(t);
    put(cl, 450, 609, 'N');
    addCurtain(520, 240, 1.2, 'S'); addCurtain(820, 240, 1.0, 'S'); addCurtain(310, 480, 0.6, 'E');
  }
  // dressing
  put(B.wardrobe(2.0, 0.6), 612, 727, 'E');
  put(B.wardrobe(2.65, 0.6), 795, 800, 'N');
  // en-suite
  {
    // walk-in shower along the east wall, onyx on its three walls
    boxCm(out.shell, 480, 628, 553, 827, 0.004, 0.008, M.bathWall, false); // onyx shower floor
    tileWall(553, 628, 556, 827, M.bathWall); tileWall(480, 625, 556, 628, M.bathWall); tileWall(480, 827, 556, 830, M.bathWall);
    tileWall(302, 625, 480, 628); tileWall(302, 827, 480, 830); tileWall(302, 628, 305, 827);
    boxCm(out.shell, 478, 628, 480, 770, 0, 2.1, glass, false); out.blockers.push([474, 625, 560, 772]);
    boxCm(out.shell, 482, 628, 553, 632, 0.004, 0.05, M.dark, false);
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.01, 24), steel); sh.position.set(WX(517), H - 0.05, WZ(700)); out.ceiling.add(sh);
    boxCm(out.shell, 520, 640, 548, 652, 1.1, 1.35, M.dark, false); // niche
    const vt = new THREE.Group(); vt.userData.size = [0.85, 0.48];
    bx(vt, M.wood, 0.85, 0.4, 0.48, 0, 0.45); bx(vt, M.stone, 0.87, 0.03, 0.5, 0, 0.85);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.12, 32), ceramic); basin.position.set(0, 0.94, 0.02); basin.scale.z = 0.8; vt.add(basin);
    const mr = new THREE.Mesh(new RoundedBoxGeometry(0.75, 0.8, 0.02, 4, 0.1), mirror); mr.position.set(0, 1.6, -0.24); vt.add(mr);
    bx(vt, led, 0.75, 0.006, 0.01, 0, 1.19, -0.22, false);
    put(vt, 435, 805, 'N');
    const wc = new THREE.Group(); wc.userData.size = [0.38, 0.55]; rb(wc, ceramic, 0.37, 0.3, 0.53, 0, 0.32, 0.02, 0.15); put(wc, 333, 752, 'E');
  }
  // bedroom 2
  {
    put(B.bed(1.4, 2.0), 1078, 380, 'E');
    put(B.nightstand(0.45, 0.38, 0.45), 990, 278, 'E');
    put(B.wardrobe(1.63, 0.6), 1045, 563, 'N');
    put(B.rug(1.5, 1.2), 1180, 395, 'S', false);
    const d = new THREE.Group(); d.userData.size = [1.0, 0.5]; bx(d, M.wood, 1.0, 0.04, 0.5, 0, 0.72); bx(d, M.cab, 0.04, 0.72, 0.48, -0.48, 0); bx(d, M.cab, 0.04, 0.72, 0.48, 0.48, 0); put(d, 1200, 290, 'S');
    addCurtain(1124, 252, 1.0, 'S');
  }
  // corridor wardrobe
  put(B.wardrobe(1.15, 0.62), 1003, 799, 'N');
  // main bathroom
  {
    tileWall(1294, 290, 1475, 293); tileWall(1472, 293, 1475, 648); tileWall(1294, 293, 1297, 553);
    // shower across the far (south) end: onyx on three sides, glass screen with an open end
    tileWall(1294, 719, 1475, 722, M.bathWall); tileWall(1472, 648, 1475, 719, M.bathWall); tileWall(1294, 648, 1297, 719, M.bathWall);
    boxCm(out.shell, 1297, 646, 1420, 648, 0, 2.1, glass, false); out.blockers.push([1290, 642, 1480, 725]);
    boxCm(out.shell, 1297, 700, 1472, 719, 0.004, 0.42, M.bathFloor, false); // bench step
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.01, 24), steel); sh.position.set(WX(1385), H - 0.05, WZ(680)); out.ceiling.add(sh);
    // east wall, north->south (local x grows southwards): washer/dryer stack behind fluted bi-fold doors,
    // cleaning column, 125 cm fluted vanity with integrated sink + tall arched mirror, wall-hung WC
    const bw = grp(3.53, 0.62), Y = (cm) => (cm - 471.5) / 100;
    const machine = (y) => {
      bx(bw, ceramic, 0.6, 0.86, 0.56, Y(327.5), y, -0.02);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 10, 32), steel); ring.position.set(Y(327.5), y + 0.4, 0.265); bw.add(ring);
      const win = new THREE.Mesh(new THREE.CircleGeometry(0.15, 32), new THREE.MeshStandardMaterial({ color: 0x1b2328, roughness: 0.1, metalness: 0.3 })); win.position.set(Y(327.5), y + 0.4, 0.262); bw.add(win);
      bx(bw, M.dark, 0.2, 0.05, 0.01, Y(312), y + 0.76, 0.262, false);
    };
    bx(bw, M.cab, 0.65, 0.02, 0.6, Y(327.5), 0); bx(bw, M.cab, 0.02, 2.3, 0.6, Y(296), 0); bx(bw, M.cab, 0.02, 2.3, 0.6, Y(359), 0);
    machine(0.02); bx(bw, M.cab, 0.63, 0.05, 0.6, Y(327.5), 0.9); machine(0.95);
    bx(bw, M.flute, 0.03, 0.04, 0.5, Y(327.5), 0.9, 0.0);
    bx(bw, M.cab, 0.65, 0.45, 0.6, Y(327.5), 1.85); bx(bw, M.flute, 0.64, 0.43, 0.012, Y(327.5), 1.86, 0.306, false);
    for (const k of [0, 1]) { // folded bi-fold doors, open against the north wall
      const d = new THREE.Mesh(worldUV(new THREE.BoxGeometry(0.31, 1.8, 0.02), 0.31, 1.8, 0.02), M.flute);
      d.position.set(Y(297) + 0.03 + k * 0.05, 0.95, 0.31 + 0.15 - k * 0.02); d.rotation.y = k ? -1.35 : -1.2; d.castShadow = true; bw.add(d);
    }
    bx(bw, M.cab, 0.29, 2.3, 0.6, Y(376.5), 0); bx(bw, M.flute, 0.28, 2.28, 0.012, Y(376.5), 0.01, 0.306, false);
    bx(bw, M.metal, 0.012, 0.3, 0.02, Y(389), 1.0, 0.315);
    // vanity
    const vx = Y(455.5);
    bx(bw, M.cab, 1.25, 0.58, 0.5, vx, 0.27, -0.06);
    for (const [a, w] of [[-0.415, 0.41], [0, 0.4], [0.415, 0.4]]) bx(bw, M.flute, w - 0.01, 0.56, 0.012, vx + a, 0.28, 0.196, false);
    bx(bw, led, 1.2, 0.008, 0.01, vx, 0.262, 0.15, false);
    bx(bw, M.stone, 1.27, 0.04, 0.52, vx, 0.85, -0.05);
    bx(bw, M.dark, 0.32, 0.006, 0.3, vx + 0.4, 0.887, -0.05, false); // integrated sink
    const sp = new THREE.Group(); sp.position.set(vx + 0.4, 1.05, -0.27); bw.add(sp);
    bx(sp, M.metal, 0.012, 0.012, 0.18, 0, 0, 0.09); bx(sp, M.metal, 0.05, 0.05, 0.01, 0.07, -0.02, 0.005);
    const amir = new THREE.Mesh(new RoundedBoxGeometry(0.45, 1.4, 0.02, 6, 0.2), mirror); amir.position.set(vx + 0.4, 1.75, -0.265); bw.add(amir);
    bx(bw, led, 0.008, 1.3, 0.008, vx + 0.4 - 0.235, 1.1, -0.262, false);
    // wall-hung WC with concealed cistern, flush plate and a small cabinet above
    const wx = Y(584);
    bx(bw, M.bathWall2, 1.0, 1.15, 0.2, wx, 0, -0.21);
    bx(bw, M.stone, 1.0, 0.03, 0.22, wx, 1.15, -0.2);
    bx(bw, ceramic, 0.2, 0.13, 0.012, wx, 0.92, -0.105);
    rb(bw, ceramic, 0.37, 0.3, 0.53, wx, 0.32, 0.12, 0.15);
    bx(bw, M.cab, 0.7, 0.55, 0.25, wx, 1.65, -0.18); bx(bw, plinth, 0.7, 0.004, 0.004, wx, 1.93, -0.05, false);
    put(bw, 1444, 471.5, 'W');
  }
  // guest WC
  {
    tileWall(1202, 1058, 1383, 1061); tileWall(1380, 1058, 1383, 1150);
    const wc = new THREE.Group(); wc.userData.size = [0.38, 0.55]; rb(wc, ceramic, 0.37, 0.3, 0.53, 0, 0.32, 0.02, 0.15); put(wc, 1330, 1087, 'S');
    const s = new THREE.Group(); s.userData.size = [0.5, 0.3]; bx(s, M.stone, 0.5, 0.12, 0.3, 0, 0.75); put(s, 1240, 1080, 'S');
  }

  // ================= TERRACES & BALCONIES =================
  {
    const texMat = (t, rep, opts = {}) => { t.map.repeat.set(1 / rep, 1 / rep); return new THREE.MeshStandardMaterial({ map: t.map, roughness: 0.8, ...opts }); };
    const terrTile = texMat(GEN.tiles('#dcdad5', '#c9c7c2', '#bdbab4', 8, 2, 2, false), 1.2, { roughness: 0.75 });
    const stoneClad = texMat(GEN.tiles('#ecebe7', '#c9d0d3', '#d2c2a8', 12, 2, 4, true), 1.2, { roughness: 0.6 });
    const composite = texMat(GEN.planks('#8a8a86', '#a3a39e', 19, 8), 1.6, { roughness: 0.85 });
    const poolTile = texMat(GEN.tiles('#2b7fb0', '#2b7fb0', '#a9cfe0', 13, 8, 8, false), 0.4, { roughness: 0.3, emissive: 0x1c6f9a, emissiveIntensity: 0 });
    const water = new THREE.MeshPhysicalMaterial({ color: 0x5cc9dc, transparent: true, opacity: 0.6, roughness: 0.03, envMapIntensity: 1.8, depthWrite: false, emissive: 0x2aa6c8, emissiveIntensity: 0 });
    const concrete = new THREE.MeshStandardMaterial({ color: 0x7d7a75, roughness: 0.95 });
    const black = new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.6, metalness: 0.3 });
    out.extraMats.push(terrTile, stoneClad, composite, poolTile, water, concrete, black);
    out.glow = [poolTile, water];
    const O = out.outdoor;
    const glassRail = (x0, y0, x1, y1, h0 = 0, block = true) => {
      boxCm(O, x0, y0, x1, y1, h0 + 0.05, h0 + 1.1, glass, false);
      boxCm(O, x0 - 1, y0 - 1, x1 + 1, y1 + 1, h0, h0 + 0.05, black, false);
      boxCm(O, x0 - 1, y0 - 1, x1 + 1, y1 + 1, h0 + 1.08, h0 + 1.12, black, false);
      if (block) out.blockers.push([x0 - 4, y0 - 4, x1 + 4, y1 + 4]);
    };
    const [dx0, dy0, dx1, dy1] = DECK.r, [px0, py0, px1, py1] = DECK.pool, [sx0, sy0, sx1, sy1] = DECK.stair, DH = DECK.h;

    // --- main terrace: large light-grey tiles, glass railing west & south
    boxCm(O, 690, 1950, dx0, 2462, -0.06, -0.002, terrTile, false).receiveShadow = true;
    boxCm(O, 662, 1950, 690, 2480, -0.06, 0.12, stoneClad, false); boxCm(O, 662, 2462, dx1 + 20, 2480, -0.06, 0.12, stoneClad, false);
    glassRail(675, 1952, 679, 2468, 0.12); glassRail(679, 2468, dx0, 2472, 0.12);
    // stone cladding on the facade above the sliding doors + roof parapet
    boxCm(O, 669, 1953, 1420, 1956, 2.5, H + 0.55, stoneClad, false);

    // --- raised pool deck: stone-clad body with a pool cut into it
    for (const [a, b2, c, d] of [[dx0, dy0, px0, dy1], [px0, py1, dx1, dy1], [px0, dy0, dx1, py0], [px1, py0, dx1, py1]]) {
      boxCm(O, a, b2, c, d, -0.06, DH - 0.04, stoneClad);
      boxCm(O, a, b2, c, d, DH - 0.04, DH, composite).receiveShadow = true;
    }
    // coping around the pool
    boxCm(O, px0 - 6, py0 - 6, px1 + 6, py0, DH - 0.03, DH + 0.01, M.stone, false); boxCm(O, px0 - 6, py1, px1 + 6, py1 + 6, DH - 0.03, DH + 0.01, M.stone, false);
    boxCm(O, px0 - 6, py0, px0, py1, DH - 0.03, DH + 0.01, M.stone, false); boxCm(O, px1, py0, px1 + 6, py1, DH - 0.03, DH + 0.01, M.stone, false);
    // pool lining, steps + bench (as in the site photo), water
    boxCm(O, px0, py0, px1, py1, -0.06, 0.0, poolTile, false);
    boxCm(O, px0, py0, px0 + 1, py1, 0, DH - 0.03, poolTile, false); boxCm(O, px1 - 1, py0, px1, py1, 0, DH - 0.03, poolTile, false);
    boxCm(O, px0, py0, px1, py0 + 1, 0, DH - 0.03, poolTile, false); boxCm(O, px0, py1 - 1, px1, py1, 0, DH - 0.03, poolTile, false);
    for (let i = 0; i < 3; i++) boxCm(O, px0, py0 + 1, px0 + 35 * (3 - i), py0 + 95, 0, 0.24 * (i + 1), poolTile);
    boxCm(O, px0 + 105, py0 + 1, px1 - 1, py0 + 42, 0, 0.48, poolTile);
    const wat = boxCm(O, px0 + 1, py0 + 1, px1 - 1, py1 - 1, DH - 0.13, DH - 0.12, water, false); wat.castShadow = false; out.water = wat;
    out.blockers.push([px0, py0, px1, py1]);
    const poolL = new THREE.PointLight(0x58d2ff, 0, 5, 1.6); poolL.position.set(WX((px0 + px1) / 2), 0.4, WZ((py0 + py1) / 2)); poolL.userData.room = 'terrace'; scene.add(poolL); out.roomLights.push(poolL);
    // glass railing on top of the deck (west edge above the grill wall, south edge)
    glassRail(dx0 + 2, dy0, dx0 + 6, sy0 - 4, DH); glassRail(dx0, dy1 - 4, dx1, dy1, DH, false);
    out.blockers.push([dx0 - 12, dy0, dx0 + 8, sy0 - 2]);
    // tall stone walls enclosing the deck (east and north) — as in the photos
    boxCm(O, dx1, 1900, dx1 + 22, 2480, -0.06, DH + 3.1, stoneClad); boxCm(O, 1420, 1930, dx1, dy0, -0.06, DH + 3.1, stoneClad);
    out.blockers.push([dx1 - 4, 1900, dx1 + 30, 2480], [1420, 1925, dx1 + 30, dy0 + 4]);
    // round black wall lights on the stone (photos)
    for (const [x, y, f] of [[dx0 - 1, 2005, 'W'], [1390, dy0 + 1, 'S']]) {
      const lg = new THREE.Group(); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 8, 24), black); lg.add(ring);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), bulb); lg.add(disc);
      lg.position.set(WX(x), f === 'W' ? 0.62 : DH + 1.9, WZ(y)); lg.rotation.y = FACE[f]; O.add(lg);
    }
    // living green wall: climbing plants over the pool on the east wall only
    {
      const leafShape = new THREE.Shape(); leafShape.moveTo(0, 0); leafShape.quadraticCurveTo(0.045, 0.05, 0, 0.12); leafShape.quadraticCurveTo(-0.045, 0.05, 0, 0);
      const leafGeo = new THREE.ShapeGeometry(leafShape, 3); leafGeo.translate(0, -0.02, 0);
      const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, side: THREE.DoubleSide });
      const backing = new THREE.MeshStandardMaterial({ color: 0x2e4a26, roughness: 1 });
      const flowerMat = new THREE.MeshStandardMaterial({ color: 0xfbf8f0, roughness: 0.6, emissive: 0x000000 });
      out.extraMats.push(leafMat, backing, flowerMat);
      // panels: [x0, y0, x1, y1, normal axis, normal sign]; wall faces at x = dx1 and y = dy0
      const panels = [[dx1 - 1, py0 - 8, dx1, py1 + 40, 'x', -1]];
      const h0 = DH + 0.08, h1 = DH + 3.0;
      let total = 0; const per = [];
      for (const p of panels) { const len = p[4] === 'x' ? p[3] - p[1] : p[2] - p[0]; const n = Math.round(len / 100 * (h1 - h0) * 260); per.push(n); total += n; }
      const leaves = new THREE.InstancedMesh(leafGeo, leafMat, total); leaves.castShadow = true; leaves.receiveShadow = true;
      const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.018, 0), flowerMat, Math.round(total / 30));
      const RR = rng(4242), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
      const greens = [0x3f7a30, 0x4f8a36, 0x63a040, 0x3a6e2c, 0x74ad48, 0x4a8236];
      let li = 0, fi = 0;
      panels.forEach((p, pi) => {
        const [x0, y0, x1, y1, ax, sg] = p;
        // dark backing so gaps read as depth, not stone
        if (ax === 'x') boxCm(O, x0 - 2, y0, x1 - 1, y1, h0, h1 - 0.1, backing, false); else boxCm(O, x0, y0 + 1, x1, y1 + 2, h0, h1 - 0.1, backing, false);
        for (let i = 0; i < per[pi]; i++) {
          const s = RR(), t = RR();
          // denser at the bottom, ragged top edge, a few trailing vines below
          const hh = h0 + Math.pow(t, 1.25) * (h1 - h0) * (0.82 + 0.18 * Math.sin(s * 19 + pi));
          const off = (0.02 + RR() * 0.14) * sg;
          const pos = ax === 'x' ? new THREE.Vector3(WX(x0) + off, hh, WZ(y0 + s * (y1 - y0))) : new THREE.Vector3(WX(x0 + s * (x1 - x0)), hh, WZ(y0) + off);
          const yaw = ax === 'x' ? (sg > 0 ? Math.PI / 2 : -Math.PI / 2) : 0;
          e.set((RR() - 0.5) * 1.4 - 0.3, yaw + (RR() - 0.5) * 1.6, RR() * Math.PI * 2); q.setFromEuler(e);
          const sc = 0.7 + RR() * 0.9;
          m4.compose(pos, q, new THREE.Vector3(sc, sc, sc)); leaves.setMatrixAt(li, m4);
          col.setHex(greens[Math.floor(RR() * greens.length)]).offsetHSL(0, 0, (RR() - 0.5) * 0.08); leaves.setColorAt(li, col); li++;
          if (fi < fl.count && RR() < 1 / 30) { m4.compose(pos.clone().add(new THREE.Vector3(ax === 'x' ? 0.02 * sg : 0, 0.02, ax === 'y' ? 0.02 * sg : 0)), q, new THREE.Vector3(1, 1, 1)); fl.setMatrixAt(fi++, m4); }
        }
      });
      fl.count = fi; O.add(leaves, fl); out.greenWall = leaves;
      // warm up-lights at the foot of the green wall
      for (const [x, y] of [[dx1 - 12, 2050], [dx1 - 12, 2250]]) {
        const u = new THREE.Mesh(new THREE.CircleGeometry(0.035, 16), bulb); u.rotation.x = -Math.PI / 2; u.position.set(WX(x), DH + 0.012, WZ(y)); O.add(u);
      }
      const gl = new THREE.PointLight(0xffe2b0, 0, 4.5, 1.6); gl.position.set(WX(dx1 - 40), DH + 0.4, WZ(2120)); gl.userData.room = 'terrace'; scene.add(gl); out.roomLights.push(gl);
    }
    // stair climbing east onto the deck, black railing on its north side
    const n = DECK.steps, sw = (sx1 - sx0) / n;
    for (let i = 0; i < n; i++) {
      boxCm(O, sx0 + i * sw, sy0, sx1, sy1 - 8, -0.06, (i + 1) * DH / n - 0.03, stoneClad);
      boxCm(O, sx0 + i * sw, sy0, sx0 + (i + 1) * sw + 1, sy1 - 8, (i + 1) * DH / n - 0.03, (i + 1) * DH / n, composite);
    }
    for (let x = sx0 + 6; x <= sx1; x += 14) { const hh = Math.min(DH, Math.ceil((x - sx0) / sw) * DH / n); boxCm(O, x, sy0 + 1, x + 1.6, sy0 + 3, hh, hh + 0.92, black, false); }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot((sx1 - sx0) / 100, DH), 0.04, 0.04), black);
    rail.position.set(WX((sx0 + sx1) / 2), DH / 2 + 0.95, WZ(sy0 + 2)); rail.rotation.z = Math.atan2(DH, (sx1 - sx0) / 100); O.add(rail);
    out.blockers.push([sx0, sy0 - 8, sx1, sy0 + 4]);

    // pergola: black steel beams over the pool deck
    boxCm(O, dx0, dy0, dx0 + 16, 2370, DH + 2.35, DH + 2.7, black); boxCm(O, dx0, 2355, dx1, 2370, DH + 2.35, DH + 2.7, black);
    boxCm(O, dx0 + 2, 2357, dx0 + 14, 2368, DH, DH + 2.35, black);
    for (let y = dy0 + 60; y < 2330; y += 120) boxCm(O, dx0 + 16, y, dx1, y + 8, DH + 2.45, DH + 2.7, black);
    // and three deep beams from the facade over the main terrace
    for (const x of [860, 1060, 1260]) boxCm(O, x, 1956, x + 14, 2200, H + 0.1, H + 0.5, black);
    boxCm(O, 840, 2190, 1290, 2205, H + 0.1, H + 0.5, black);

    // --- outdoor kitchen against the deck wall: 2.7 m from the stair, ~1.1 m clear of the living-room glazing
    {
      const L = 2.7, D = 0.7, HC = 0.9;
      const k = new THREE.Group(); k.userData.size = [L, D];
      const granite = new THREE.MeshStandardMaterial({ color: 0x2a2a2b, roughness: 0.25, metalness: 0.1 });
      const ss = new THREE.MeshStandardMaterial({ color: 0xc3c6c8, roughness: 0.22, metalness: 0.92 });
      const grate = new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.5, metalness: 0.7 });
      out.extraMats.push(granite, ss, grate);
      bx(k, concrete, L, 0.1, D - 0.06, 0, 0, -0.03);                       // recessed plinth
      bx(k, stoneClad, L, HC - 0.16, D - 0.02, 0, 0.1, -0.01);               // stone-clad body
      bx(k, granite, L + 0.04, 0.06, D + 0.03, 0, HC - 0.06, 0.005);         // thick dark top
      // stainless fronts: drawers | grill cabinet | fridge
      const front = D / 2 + 0.001;
      const panel = (x, w, y, h) => { bx(k, ss, w, h, 0.02, x, y, front, false); bx(k, grate, w * 0.5, 0.018, 0.02, x, y + h - 0.07, front + 0.015, false); };
      panel(-1.05, 0.5, 0.14, 0.32); panel(-1.05, 0.5, 0.48, 0.3);         // drawers under the sink
      panel(-0.25, 0.92, 0.14, 0.62);                                        // grill cabinet doors
      bx(k, grate, 0.004, 0.62, 0.025, -0.25, 0.14, front + 0.012, false);
      bx(k, ss, 0.56, 0.62, 0.02, 0.78, 0.14, front, false);                 // under-counter fridge
      bx(k, smoke, 0.44, 0.48, 0.022, 0.78, 0.2, front + 0.004, false);
      bx(k, grate, 0.02, 0.4, 0.03, 0.55, 0.24, front + 0.02, false);
      // built-in gas grill with a domed hood and control knobs
      bx(k, ss, 0.92, 0.1, 0.56, -0.25, HC, -0.02);
      bx(k, grate, 0.84, 0.012, 0.46, -0.25, HC + 0.1, -0.03, false);
      const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.92, 24, 1, false, 0, Math.PI), ss);
      hood.rotation.z = Math.PI / 2; hood.rotation.y = Math.PI / 2; hood.scale.set(1, 1, 0.75);
      hood.position.set(-0.25, HC + 0.1, -0.03); hood.rotation.set(0, 0, Math.PI / 2); hood.castShadow = true; k.add(hood);
      bx(k, ss, 0.7, 0.025, 0.025, -0.25, HC + 0.29, 0.21, false);
      for (let i = 0; i < 5; i++) { const kn = cyl(k, grate, 0.022, 0.03, -0.6 + i * 0.175, HC + 0.03, 0.26, 12); kn.rotation.x = Math.PI / 2; }
      // side burner with a wok ring
      bx(k, ss, 0.42, 0.02, 0.44, 0.5, HC, -0.02);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 24), grate); ring.rotation.x = Math.PI / 2; ring.position.set(0.5, HC + 0.035, -0.02); k.add(ring);
      // sink with a tall pull-down faucet
      bx(k, ss, 0.46, 0.012, 0.38, -1.05, HC + 0.001, -0.04, false);
      bx(k, grate, 0.4, 0.004, 0.32, -1.05, HC + 0.012, -0.04, false);
      cyl(k, ss, 0.016, 0.42, -1.05, HC, -0.27, 10);
      const spout = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.014, 8, 16, Math.PI), ss); spout.position.set(-1.05, HC + 0.42, -0.18); spout.rotation.y = Math.PI / 2; k.add(spout);
      // prep zone extras: board, oil bottles, herb pots
      bx(k, M.wood, 0.4, 0.025, 0.28, 1.05, HC, 0.02);
      for (let i = 0; i < 2; i++) cyl(k, smoke, 0.03, 0.24, 1.2 + i * 0.07, HC, -0.25, 10);
      for (let i = 0; i < 3; i++) { cyl(k, concrete, 0.07, 0.12, 0.85 + i * 0.17, HC, -0.27, 14); const h = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 0), leaf2); h.position.set(0.85 + i * 0.17, HC + 0.16, -0.27); k.add(h); }
      // utensil rail on the wall behind
      bx(k, ss, 0.9, 0.012, 0.012, -0.25, HC + 0.08, -D / 2 - 0.0, false);
      put(k, dx0 - D * 50 - 1, 2330 - L * 50, 'W');
      // linear LED under the top lip, warm at night
      bx(k, led, L - 0.1, 0.006, 0.01, 0, HC - 0.075, D / 2 + 0.02, false);
    }
    // --- outdoor dining in front of the grill
    {
      const t = new THREE.Group(); t.userData.size = [2.0, 0.95];
      rb(t, M.wood, 2.0, 0.05, 0.95, 0, 0.72, 0, 0.02); bx(t, black, 0.08, 0.72, 0.8, -0.85, 0); bx(t, black, 0.08, 0.72, 0.8, 0.85, 0);
      put(t, 1110, 2085, 'E');
      const chair = () => { const c = new THREE.Group(); c.userData.size = [0.5, 0.5]; rb(c, M.fabric2, 0.48, 0.07, 0.46, 0, 0.42, 0, 0.03); rb(c, M.fabric2, 0.48, 0.42, 0.06, 0, 0.45, -0.22, 0.03); bx(c, black, 0.44, 0.42, 0.4, 0, 0, 0); return c; };
      for (const y of [1990, 2085, 2180]) { put(chair(), 1050, y, 'E'); put(chair(), 1170, y, 'W'); }
      const lan = new THREE.Group(); cyl(lan, black, 0.09, 0.3, 0, 0, 0, 6); const lglass = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 12), bulb); lglass.position.y = 0.15; lan.add(lglass); lan.position.y = 0.77; put(lan, 1110, 2085, 'S', false);
    }
    // --- lounge around a fire pit
    {
      const fx = 905, fy = 2265;
      const pit = new THREE.Group(); pit.userData.size = [1.1, 1.1];
      cyl(pit, concrete, 0.55, 0.36, 0, 0, 0, 40); cyl(pit, M.dark, 0.44, 0.02, 0, 0.36, 0, 40);
      const rocks = new THREE.Mesh(new THREE.DodecahedronGeometry(0.06), black);
      const ftex = GEN.flame(), flames = new THREE.Group();
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2, r = 0.18 + (i % 3) * 0.06;
        const rk = rocks.clone(); rk.position.set(Math.cos(a) * 0.3, 0.38, Math.sin(a) * 0.3); rk.rotation.set(a, a * 2, 0); pit.add(rk);
        const f = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.42), new THREE.MeshBasicMaterial({ map: ftex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        f.geometry.translate(0, 0.21, 0); f.position.set(Math.cos(a * 1.7) * r * 0.7, 0.37, Math.sin(a * 1.7) * r * 0.7); f.rotation.y = a; f.userData.ph = R() * 10; flames.add(f);
      }
      const coal = new THREE.Mesh(new THREE.CircleGeometry(0.32, 24), new THREE.MeshBasicMaterial({ color: 0xff6a20 })); coal.rotation.x = -Math.PI / 2; coal.position.y = 0.375; flames.add(coal);
      pit.add(flames);
      put(pit, fx, fy, 'S');
      const pl = new THREE.PointLight(0xff8a3a, 0, 6, 1.6); pl.position.set(WX(fx), 0.9, WZ(fy)); scene.add(pl);
      out.pit = { flames, light: pl };
      put(B.rug(3.4, 2.6, false), fx - 10, fy + 10, 'S', false);
      const s1 = B.sofa(3.0, 0.9, M.fabric, M.fabric2); put(s1, fx + 10, 2410, 'N');
      const s2 = B.sofa(2.3, 0.9, M.fabric, M.fabric2); put(s2, 738, fy - 35, 'E');
      put(B.tub(0.4, M.fabric2), 1075, 2200, 'W'); put(B.tub(0.4, M.fabric2), 1075, 2350, 'W');
      const side = new THREE.Group(); side.userData.size = [0.45, 0.45]; cyl(side, M.wood, 0.22, 0.45, 0, 0, 0, 24); put(side, 745, 2410, 'S');
      put(B.tree(2.3), 728, 1995, 'S'); put(B.tree(1.9), 1180, 2420, 'S'); put(B.plant(1.3, 0.24), 728, 2120, 'S');
    }
    // --- loungers on the pool deck
    for (const y of [2050, 2245]) {
      const l = new THREE.Group(); l.userData.size = [0.7, 1.9];
      bx(l, black, 0.7, 0.28, 1.9, 0, 0.0); const back = rb(l, M.fabric, 0.66, 0.08, 0.7, 0, 0.3, -0.55, 0.03); back.rotation.x = 0.5; back.position.y = 0.53;
      rb(l, M.fabric, 0.66, 0.08, 1.15, 0, 0.28, 0.35, 0.03);
      l.position.y = DH; put(l, 1414, y, 'S');
    }
    { const p = B.plant(1.2, 0.22); p.position.y = DH; put(p, 1740, 2410, 'S'); }

    // north balcony (visual only)
    boxCm(O, 440, 80, 880, 205, -0.06, -0.005, terrTile, false);
    glassRail(440, 76, 880, 80, 0, false); glassRail(436, 76, 440, 205, 0, false); glassRail(880, 76, 884, 205, 0, false);

    // string lights zig-zagging between the pergola beams and the railing
    const pts = []; for (let i = 0; i <= 30; i++) { const t = i / 30; pts.push(new THREE.Vector3(WX(700 + t * 500), 2.55 - Math.sin(t * Math.PI) * 0.3, WZ(2450 - Math.sin(t * Math.PI * 3) * 40))); }
    for (let i = 0; i < pts.length; i += 2) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), bulb); b.position.copy(pts[i]); O.add(b); }
    O.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.004, 4), frame));
    for (const x of [700, 1200]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.55, 6), frame); p.position.set(WX(x), 1.27, WZ(2455)); O.add(p); }
    const tl = new THREE.PointLight(0xffc27a, 0, 9, 1.6); tl.position.set(WX(1000), 2.3, WZ(2250)); tl.userData.room = 'terrace'; scene.add(tl); out.roomLights.push(tl);
  }
  return out;
}

// ---------- Surroundings: sea, city, ground, stars ----------
export function buildSurroundings(scene) {
  const env = {};
  const FLOOR_Y = -78;
  // ---- the tower itself, after the site photos: blue-grey stone, slate-framed windows,
  // a corner stack of white balcony slabs with black edges and glass rails, white fins, dark glass strips, black louvers
  const facS = GEN.facade(7, 'stone'), facB = GEN.facade(8, 'balc');
  const towerMats = [];
  const faceMat = (src, w, h, ox = 0) => {
    const map = src.map.clone(), em = src.emissive.clone(); map.needsUpdate = em.needsUpdate = true;
    for (const t of [map, em]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 12, h / 12.4); t.offset.set(ox, 0); }
    const mt = new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.78 });
    towerMats.push(mt); return mt;
  };
  const white = new THREE.MeshStandardMaterial({ color: 0xeeeae2, roughness: 0.65 });
  const blackM = new THREE.MeshStandardMaterial({ color: 0x1d2024, roughness: 0.5, metalness: 0.3 });
  const slabDark = new THREE.MeshStandardMaterial({ color: 0x33373c, roughness: 0.7 });
  const baseStone = new THREE.MeshStandardMaterial({ color: 0x8d969a, roughness: 0.85 });
  const darkGlass = new THREE.MeshStandardMaterial({ color: 0x1f3550, roughness: 0.08, metalness: 0.6, envMapIntensity: 1.4 });
  const railGlass = new THREE.MeshPhysicalMaterial({ color: 0xcfe3ea, transparent: true, opacity: 0.35, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide });
  const slabTop = new THREE.MeshStandardMaterial({ color: 0x8e8a83, roughness: 0.95 });
  const box = (g, m, x0, x1, y0, y1, z0, z1) => { const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.add(b); return b; };
  const FH = 3.1;
  function makeTower(cx, cz, W, D, top, crown, notch) {
    const g = new THREE.Group(); scene.add(g);
    const x0 = cx - W / 2, x1 = cx + W / 2, z0 = cz - D / 2, z1 = cz + D / 2, Ht = top - FLOOR_Y;
    const nF = Math.floor((Ht - 6) / FH);
    // core with stone facades (order: +x, -x, +y, -y, +z, -z)
    const coreBox = (a, b, c, d) => {
      const cw = b - a, cd = d - c, cr = new THREE.Mesh(new THREE.BoxGeometry(cw, Ht, cd), [faceMat(facS, cd, Ht), faceMat(facS, cd, Ht, 0.3), slabTop, slabTop, faceMat(facS, cw, Ht, 0.6), faceMat(facS, cw, Ht, 0.1)]);
      cr.position.set((a + b) / 2, FLOOR_Y + Ht / 2, (c + d) / 2); g.add(cr);
    };
    if (notch) { coreBox(x0, x1, z0, notch.z); coreBox(notch.x, x1 - (notch.x - x0), notch.z, z1); } else coreBox(x0, x1, z0, z1);
    // glazed lobby band (double height) with white stone piers
    box(g, baseStone, x0 - 0.04, x1 + 0.04, FLOOR_Y, FLOOR_Y + 5.6, z0 - 0.04, (notch ? notch.z : z1) + 0.0);
    box(g, darkGlass, x0 + 3, x0 + 6, FLOOR_Y, FLOOR_Y + 4.2, z0 - 0.08, z0); box(g, darkGlass, x1 - 7, x1 - 4, FLOOR_Y, FLOOR_Y + 4.2, z0 - 0.08, z0);
    for (let x = x0; x <= x1 + 0.01; x += W / 5) { box(g, white, x - 0.35, x + 0.35, FLOOR_Y, FLOOR_Y + 6, z1 - 0.2, z1 + 0.25); }
    box(g, white, x0 - 0.3, x1 + 0.3, FLOOR_Y + 5.6, FLOOR_Y + 6.2, z0 - 0.3, z1 + 0.3);
    if (notch) {
      const g0 = g; { const g = new THREE.Group(); g0.add(g);
      // recessed balcony stack in the south-west notch: glazed inner walls, white slabs, black edges, glass rails
      const nx = notch.x, nz = notch.z, hh = Ht - 6, yc = FLOOR_Y + 6 + hh / 2;
      const pN = new THREE.Mesh(new THREE.PlaneGeometry(nx - x0, hh), faceMat(facB, nx - x0, Ht)); pN.position.set((x0 + nx) / 2, yc, nz + 0.03); g.add(pN);
      const pE = new THREE.Mesh(new THREE.PlaneGeometry(z1 - nz, hh), faceMat(facB, z1 - nz, Ht)); pE.rotation.y = -Math.PI / 2; pE.position.set(nx - 0.03, yc, (nz + z1) / 2); g.add(pE);
      const unit = new THREE.BoxGeometry(1, 1, 1), nF2 = nF;
      const slabs = new THREE.InstancedMesh(unit, white, nF2), edges = new THREE.InstancedMesh(unit, white, nF2 * 2), rails = new THREE.InstancedMesh(unit, railGlass, nF2 * 2);
      const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), V = (a, b, c) => new THREE.Vector3(a, b, c);
      for (let i = 0; i < nF2; i++) {
        const y = FLOOR_Y + 6 + i * FH + 0.15;
        m4.compose(V((x0 + nx) / 2, y, (nz + z1) / 2), q0, V(nx - x0, 0.24, z1 - nz)); slabs.setMatrixAt(i, m4);
        m4.compose(V((x0 + nx) / 2, y - 0.02, z1 - 0.05), q0, V(nx - x0 + 0.1, 0.42, 0.1)); edges.setMatrixAt(i * 2, m4);
        m4.compose(V(x0 + 0.05, y - 0.02, (nz + z1) / 2), q0, V(0.1, 0.42, z1 - nz)); edges.setMatrixAt(i * 2 + 1, m4);
        m4.compose(V((x0 + nx) / 2, y + 0.65, z1 - 0.08), q0, V(nx - x0, 1.0, 0.02)); rails.setMatrixAt(i * 2, m4);
        m4.compose(V(x0 + 0.08, y + 0.65, (nz + z1) / 2), q0, V(0.02, 1.0, z1 - nz)); rails.setMatrixAt(i * 2 + 1, m4);
      }
      g.add(slabs, edges, rails);
      // and the balcony band continues along the south face, cantilevered 2.1 m like the photos
      const sw = notch.sEnd - nx, P = 2.1;
      const s2 = new THREE.InstancedMesh(unit, slabDark, nF2), e2 = new THREE.InstancedMesh(unit, blackM, nF2 * 2), r2 = new THREE.InstancedMesh(unit, railGlass, nF2 * 2);
      const pS2 = new THREE.Mesh(new THREE.PlaneGeometry(sw, hh), faceMat(facB, sw, Ht)); pS2.position.set(nx + sw / 2, yc, z1 + 0.03); g.add(pS2);
      for (let i = 0; i < nF2; i++) {
        const y = FLOOR_Y + 6 + i * FH + 0.15;
        m4.compose(V(nx + sw / 2 - 0.5, y, z1 + P / 2), q0, V(sw + 1, 0.24, P)); s2.setMatrixAt(i, m4);
        m4.compose(V(nx + sw / 2 - 0.5, y - 0.1, z1 + P), q0, V(sw + 1, 0.6, 0.16)); e2.setMatrixAt(i * 2, m4);
        m4.compose(V(nx - 0.95, y - 0.1, z1 + P / 2), q0, V(0.16, 0.6, P)); e2.setMatrixAt(i * 2 + 1, m4);
        m4.compose(V(nx + sw / 2 - 0.5, y + 0.65, z1 + P - 0.03), q0, V(sw + 1, 1.0, 0.02)); r2.setMatrixAt(i * 2, m4);
        m4.compose(V(nx + sw, y + 0.65, z1 + P / 2), q0, V(0.02, 1.0, P)); r2.setMatrixAt(i * 2 + 1, m4);
      }
      g.add(s2, e2, r2);
      box(g, white, nx + sw, nx + sw + 0.6, FLOOR_Y, top - 0.4, z1, z1 + P + 0.15);
      // black vertical louvres beside the white blade, then a slim dark slate strip
      for (let k = 0; k < 9; k++) { const x = nx + sw + 0.75 + k * 0.16; box(g, blackM, x, x + 0.05, FLOOR_Y + 6, top - 1, z1, z1 + 0.4); }
      box(g, darkGlass, nx + sw + 2.3, nx + sw + 3.1, FLOOR_Y + 6, top - 0.4, z1 - 0.02, z1 + 0.08);
      // the same wing + balcony stack mirrored on the east (neighbour's) side
      const gm = g.clone(); gm.scale.x = -1; gm.position.x = 2 * cx; g0.add(gm); }
    } else {
      // corner balcony stack (south-west): glazed wall behind, L-shaped slabs per floor
      const bw = Math.min(8, W * 0.36), bd = Math.min(9, D * 0.3), P = 2.1;
      const gw = faceMat(facB, bw, Ht), gd = faceMat(facB, bd, Ht);
      const pS = new THREE.Mesh(new THREE.PlaneGeometry(bw, Ht - 6), gw); pS.position.set(x0 + bw / 2, FLOOR_Y + 6 + (Ht - 6) / 2, z1 + 0.03); g.add(pS);
      const pW = new THREE.Mesh(new THREE.PlaneGeometry(bd, Ht - 6), gd); pW.rotation.y = -Math.PI / 2; pW.position.set(x0 - 0.03, FLOOR_Y + 6 + (Ht - 6) / 2, z1 - bd / 2); g.add(pW);
      const unit = new THREE.BoxGeometry(1, 1, 1);
      const slabs = new THREE.InstancedMesh(unit, white, nF * 2), edges = new THREE.InstancedMesh(unit, blackM, nF * 2), rails = new THREE.InstancedMesh(unit, railGlass, nF * 2);
      const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), V = (a, b, c) => new THREE.Vector3(a, b, c);
      for (let i = 0; i < nF; i++) {
        const y = FLOOR_Y + 6 + i * FH + 0.15;
        m4.compose(V(x0 - P / 2 + (bw + P) / 2 - P / 2, y, z1 + P / 2), q0, V(bw + P, 0.24, P)); slabs.setMatrixAt(i * 2, m4);
        m4.compose(V(x0 - P / 2, y, z1 - bd / 2), q0, V(P, 0.24, bd)); slabs.setMatrixAt(i * 2 + 1, m4);
        m4.compose(V(x0 - P / 2 + (bw + P) / 2 - P / 2, y - 0.02, z1 + P), q0, V(bw + P, 0.42, 0.1)); edges.setMatrixAt(i * 2, m4);
        m4.compose(V(x0 - P, y - 0.02, z1 - bd / 2 + P / 2), q0, V(0.1, 0.42, bd + P)); edges.setMatrixAt(i * 2 + 1, m4);
        m4.compose(V(x0 - P / 2 + (bw + P) / 2 - P / 2, y + 0.65, z1 + P - 0.03), q0, V(bw + P, 1.0, 0.02)); rails.setMatrixAt(i * 2, m4);
        m4.compose(V(x0 - P + 0.03, y + 0.65, z1 - bd / 2 + P / 2), q0, V(0.02, 1.0, bd + P)); rails.setMatrixAt(i * 2 + 1, m4);
      }
      g.add(slabs, edges, rails);
      // white fins closing the balcony stack + a white corner blade rising past the roof
      box(g, white, x0 + bw, x0 + bw + 0.5, FLOOR_Y + 6, top + (crown ? 4 : 0), z1, z1 + P + 0.1);
      box(g, white, x0 - P - 0.1, x0, FLOOR_Y + 6, top + (crown ? 4 : 0), z1 - bd - 0.5, z1 - bd);
    }
    // dark glass strips (north + east) and black louvers (east)
    const gy0 = FLOOR_Y + Ht * 0.42;
    box(g, darkGlass, cx - 1.9, cx + 1.9, gy0, top, z0 - 0.18, z0 + 0.01);
    box(g, darkGlass, x1 - 0.01, x1 + 0.18, gy0, top, cz + D * 0.18, cz + D * 0.18 + 3.4);
    for (let y = gy0 + FH; y < top; y += FH) { box(g, blackM, cx - 1.9, cx + 1.9, y, y + 0.08, z0 - 0.22, z0 - 0.16); box(g, blackM, x1 + 0.16, x1 + 0.22, y, y + 0.08, cz + D * 0.18, cz + D * 0.18 + 3.4); }
    for (const x of [cx - 0.63, cx + 0.63]) box(g, blackM, x - 0.03, x + 0.03, gy0, top, z0 - 0.22, z0 - 0.16);
    for (let k = 0; k < 18; k++) { const z = cz - D * 0.2 + k * 0.17; box(g, blackM, x1, x1 + 0.35, FLOOR_Y + 6, top - 1, z, z + 0.05); }
    // roof: white crown frame (twin tower) or nothing (our tower carries the penthouse)
    if (crown) {
      box(g, white, x0 - 0.4, x1 + 0.4, top + 3.2, top + 4, z0 - 0.4, z0 + 0.6); box(g, white, x0 - 0.4, x1 + 0.4, top + 3.2, top + 4, z1 - 0.6, z1 + 0.4);
      box(g, white, x0 - 0.4, x0 + 0.6, top, top + 4, z0 - 0.4, z1 + 0.4); box(g, white, x1 - 0.6, x1 + 0.4, top, top + 4, z0 - 0.4, z1 + 0.4);
    }
    return g;
  }
  // our penthouse sits on the west (left) half of the top floor, flush with the tower's west and north faces;
  // the neighbour's penthouse fills the east half (massing only)
  const TX0 = WX(262), TX1 = TX0 + 32, TZ0 = WZ(70), TZ1 = WZ(2462);
  makeTower((TX0 + TX1) / 2, (TZ0 + TZ1) / 2, TX1 - TX0, TZ1 - TZ0, -0.36, false, { x: WX(662), z: WZ(856), sEnd: WX(662) + 6.2 });
  makeTower(TX1 + 29, -2, 26, 26, -6.5, true, { x: TX1 + 20, z: 0, sEnd: TX1 + 26 });
  {
    const g = new THREE.Group(); scene.add(g);
    const nb = [[WX(1520), TX1, TZ0, WZ(856)], [WX(1520), TX1 - (WX(662) - TX0), WZ(856), WZ(1950)], [WX(1812), TX1 - (WX(662) - TX0), WZ(1950), TZ1]];
    for (const [a, b, c, d] of nb) {
      box(g, darkGlass, a + 0.3, b - 0.3, -0.36, H - 0.2, c + 0.3, d - 0.3);
      box(g, white, a, b, H - 0.2, H + 0.35, c, d);
      for (let x = a + 3; x < b - 1; x += 3.2) { box(g, white, x - 0.18, x + 0.18, -0.36, H - 0.2, d - 0.35, d - 0.05); box(g, white, x - 0.18, x + 0.18, -0.36, H - 0.2, c + 0.05, c + 0.35); }
    }
    // white crown frame over the neighbour's half, as on the real towers
    const cx0 = WX(1812) + 0.4, cz0 = TZ0 - 0.3, cz1 = TZ1 + 0.3;
    const cx1 = TX1 - (WX(662) - TX0); box(g, white, cx0, cx1, H + 3.3, H + 4.0, cz0, cz0 + 0.9); box(g, white, cx0, cx1, H + 3.3, H + 4.0, cz1 - 0.9, cz1);
    for (const x of [cx0, TX1 - (WX(662) - TX0) - 0.9]) box(g, white, x, x + 0.9, -0.36, H + 4.0, cz0, cz1);
    // the neighbour's own roof terrace edge on the east: white parapet
    box(g, white, TX1 - 0.25, TX1, -0.36, 1.1, TZ0, WZ(856));
  }
  env.towerMat = { set emissiveIntensity(v) { for (const m of towerMats) m.emissiveIntensity = v; } };

  // ---- ground: courtyard paving, lawns, planting, the stone-column pergola between the towers, young trees
  {
    const G0 = FLOOR_Y + 0.03;
    const pav = GEN.tiles('#cfc8ba', '#cfc8ba', '#a9a294', 31, 4, 4, false);
    pav.map.repeat.set(30, 30);
    const paving = new THREE.Mesh(new THREE.PlaneGeometry(140, 110), new THREE.MeshStandardMaterial({ map: pav.map, roughness: 0.95 }));
    paving.rotation.x = -Math.PI / 2; paving.position.set(TX1, G0, 0); scene.add(paving);
    const lawnM = new THREE.MeshStandardMaterial({ color: 0x6f9a3e, roughness: 1 });
    for (const [x0, x1, z0, z1] of [[-22, -10, -30, 34], [-10, 86, 17, 30], [TX1 + 3.5, TX1 + 14, -30, -12], [TX1 + 3.5, TX1 + 14, 12, 17], [TX1 + 43, TX1 + 53, -30, 17], [-10, 86, -36, -16]]) {
      const l = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), lawnM); l.rotation.x = -Math.PI / 2; l.position.set((x0 + x1) / 2, G0 + 0.02, (z0 + z1) / 2); scene.add(l);
    }
    // pergola columns: beige stone with horizontal grey bands, like the courtyard in the photos
    const bandC = document.createElement('canvas'); bandC.width = 8; bandC.height = 64; const bctx = bandC.getContext('2d');
    bctx.fillStyle = '#dccfb6'; bctx.fillRect(0, 0, 8, 64); bctx.fillStyle = '#8f8a80'; for (let y = 0; y < 64; y += 16) bctx.fillRect(0, y, 8, 7);
    const bandT = new THREE.CanvasTexture(bandC); bandT.colorSpace = THREE.SRGBColorSpace; bandT.wrapS = bandT.wrapT = THREE.RepeatWrapping; bandT.repeat.set(1, 7);
    const stone = new THREE.MeshStandardMaterial({ map: bandT, roughness: 0.9 });
    const g = new THREE.Group(); scene.add(g);
    // pergola: two rows of stone columns with a flat black canopy, running between the towers
    for (let z = -10; z <= 10; z += 4) for (const x of [TX1 + 5.5, TX1 + 13.5]) box(g, stone, x - 0.4, x + 0.4, FLOOR_Y, FLOOR_Y + 4.4, z - 0.4, z + 0.4);
    box(g, blackM, TX1 + 4.6, TX1 + 14.4, FLOOR_Y + 4.4, FLOOR_Y + 4.75, -10.8, 10.8);
    // planting beds: lavender greys and greens
    const shrubGeo = new THREE.IcosahedronGeometry(1, 1), shrubM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });
    const NS = 520, sh = new THREE.InstancedMesh(shrubGeo, shrubM, NS), R = rng(55), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
    const beds = [[-9, TX1 - 1, 15, 17], [-9, TX1 - 1, -13, -11.2], [TX1 + 1, TX1 + 3, -16, 16], [-9, -7.2, -10, 14]];
    for (let i = 0; i < NS; i++) {
      const b = beds[i % beds.length], s = 0.35 + R() * 0.45;
      m4.compose(new THREE.Vector3(b[0] + R() * (b[1] - b[0]), G0 + s * 0.5, b[2] + R() * (b[3] - b[2])), q, new THREE.Vector3(s, s * 0.8, s));
      sh.setMatrixAt(i, m4); col.setHex([0x8a9a8c, 0x6f8a52, 0x9aa69a, 0x5d7d3c, 0xb7a35a][Math.floor(R() * 5)]); sh.setColorAt(i, col);
    }
    g.add(sh);
    // young trees on stakes
    const trunkM = new THREE.MeshStandardMaterial({ color: 0x6a5a48, roughness: 1 }), leafM = new THREE.MeshStandardMaterial({ color: 0x4d7a2e, roughness: 1 });
    const spots = [[-13, 24], [-13, 10], [-13, -6], [-13, -20], [4, 22], [14, 22], [TX1 + 9, 24], [TX1 + 47, 22], [TX1 + 9, -22], [TX1 + 47, -24], [-2, -20], [10, -20], [TX1 + 3, 14], [TX1 + 13, 14], [TX1 + 3, -14], [TX1 + 13, -14]];
    for (const [x, z] of spots) {
      const h = 3.5 + R() * 2.5;
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, h, 6), trunkM); t.position.set(x, FLOOR_Y + h / 2, z); g.add(t);
      for (let k = 0; k < 14; k++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28 + R() * 0.3, 1), leafM); c.position.set(x + (R() - 0.5) * 1.6, FLOOR_Y + h - 0.6 + R() * 1.8, z + (R() - 0.5) * 1.6); g.add(c); }
      for (const a of [0, 2.1, 4.2]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 4), new THREE.MeshStandardMaterial({ color: 0xc9a77a })); st.position.set(x + Math.cos(a) * 0.4, FLOOR_Y + 1.1, z + Math.sin(a) * 0.4); st.rotation.z = Math.cos(a) * 0.15; st.rotation.x = -Math.sin(a) * 0.15; g.add(st); }
    }
  }

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshStandardMaterial({ color: 0x8d8a80, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(4500 - 330, FLOOR_Y, 0); scene.add(ground); env.ground = ground;
  const beach = new THREE.Mesh(new THREE.PlaneGeometry(70, 9000), new THREE.MeshStandardMaterial({ color: 0xd9c9a6, roughness: 1 }));
  beach.rotation.x = -Math.PI / 2; beach.position.set(-330 + 35, FLOOR_Y + 0.05, 0); scene.add(beach);

  // sea shader
  const seaU = {
    uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color(1, 0.9, 0.7) },
    uSky: { value: new THREE.Color(0.3, 0.5, 0.8) }, uHorizon: { value: new THREE.Color(0.7, 0.8, 0.9) }, uDeep: { value: new THREE.Color(0.02, 0.12, 0.18) },
  };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(12000, 12000, 1, 1), new THREE.ShaderMaterial({
    uniforms: seaU,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `
      uniform float uTime; uniform vec3 uSunDir, uSunColor, uSky, uHorizon, uDeep; varying vec3 vW;
      void main(){
        vec2 p = vW.xz; float t = uTime; float dd = length(cameraPosition.xz - vW.xz); float hf = 1.0 - smoothstep(120.0, 900.0, dd);
        float nx = 0.09*cos(p.x*0.045+t*0.55)+0.06*cos(p.x*0.12+p.y*0.07+t*0.9)+0.035*cos(p.x*0.37-p.y*0.21+t*1.6)+hf*(0.02*cos(p.x*1.05+p.y*0.63+t*2.4)+0.012*cos(p.x*2.7-p.y*1.9+t*3.6));
        float nz = 0.07*cos(p.y*0.05+t*0.45)+0.05*cos(p.y*0.16-p.x*0.05+t*1.05)+0.03*cos(p.y*0.44+p.x*0.31+t*1.8)+hf*(0.02*cos(p.y*1.3-p.x*0.7+t*2.6)+0.012*cos(p.y*3.1+p.x*2.2+t*3.9));
        vec3 n = normalize(vec3(nx, 1.0, nz));
        vec3 V = normalize(cameraPosition - vW);
        float fres = 0.02 + 0.98*pow(1.0 - max(dot(n, V), 0.0), 5.0);
        vec3 R = reflect(-V, n);
        vec3 sky = mix(uHorizon, uSky, clamp(R.y*2.5, 0.0, 1.0));
        vec3 col = mix(uDeep, sky, fres);
        float sd = max(dot(R, normalize(uSunDir)), 0.0);
        col += uSunColor * (pow(sd, 600.0)*8.0 + pow(sd, 40.0)*0.35) * smoothstep(-0.05, 0.05, uSunDir.y);
        float d = length(cameraPosition.xz - vW.xz);
        col = mix(col, uHorizon, smoothstep(600.0, 5500.0, d));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(-330 - 6000, FLOOR_Y - 0.4, 0); scene.add(sea);
  env.seaU = seaU;

  // city blocks (instanced)
  const cw = GEN.windows('#cfc9bf', '#4d5d68', 202); cw.map.repeat.set(2, 5); cw.emissive.repeat.set(2, 5);
  const cityMat = new THREE.MeshStandardMaterial({ map: cw.map, emissiveMap: cw.emissive, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.75 });
  const N = 420, geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
  const city = new THREE.InstancedMesh(geo, cityMat, N);
  const r = rng(77), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  let k = 0;
  while (k < N) {
    const x = -300 + r() * 2600, z = (r() - 0.5) * 3200;
    if (Math.hypot(x - 3, z) < 190 || (x < -150 && Math.abs(z) < 400)) continue;
    const near = Math.hypot(x, z) < 700;
    const h = (near ? 25 + r() * 140 : 15 + r() * 90) * (r() < 0.12 ? 1.6 : 1);
    const w = 18 + r() * 30, d = 18 + r() * 30;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (r() - 0.5) * 0.3);
    m4.compose(new THREE.Vector3(x, FLOOR_Y, z), q, new THREE.Vector3(w, h, d));
    city.setMatrixAt(k++, m4);
  }
  scene.add(city); env.cityMat = cityMat;

  // stars
  const sp = [], sr = rng(9);
  for (let i = 0; i < 1600; i++) { const a = sr() * Math.PI * 2, e = Math.asin(0.05 + sr() * 0.95); sp.push(Math.cos(a) * Math.cos(e) * 4500, Math.sin(e) * 4500, Math.sin(a) * Math.cos(e) * 4500); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  scene.add(stars); env.stars = stars;
  return env;
}

export { ROOMS, TERRACES, FLOOR, WALLS, H, DECK, floorAt };
