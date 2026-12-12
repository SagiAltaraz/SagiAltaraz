// Procedural textures (canvas). Everything is generated in the browser, no image downloads.
import * as THREE from 'three';

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function Noise(seed) {
  const r = rng(seed), N = 256, v = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) v[i] = r();
  const n = (x, y, p) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), w = yf * yf * (3 - 2 * yf);
    const x0 = ((xi % p) + p) % p, x1 = (x0 + 1) % p, y0 = ((yi % p) + p) % p, y1 = (y0 + 1) % p;
    const a = v[y0 * N + x0], b = v[y0 * N + x1], c = v[y1 * N + x0], d = v[y1 * N + x1];
    return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
  };
  const fbm = (x, y, p, oct = 5) => {
    let s = 0, amp = 0.5, f = 1, norm = 0;
    for (let o = 0; o < oct; o++) { s += amp * n(x * f, y * f, p * f); norm += amp; amp *= 0.5; f *= 2; }
    return s / norm;
  };
  return { n, fbm };
}

const C = (hex) => new THREE.Color(hex);
function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function pixels(w, h, fn) {
  const c = canvas(w, h), ctx = c.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4, col = fn(x, y);
    d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0); return c;
}
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
function rgbMix(c1, c2, t) { return [mix(c1.r, c2.r, t) * 255, mix(c1.g, c2.g, t) * 255, mix(c1.b, c2.b, t) * 255]; }

function tex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---------- generators: each returns { map, bump? } ----------
export const GEN = {
  plaster(base, seed = 3) {
    const N = Noise(seed), b = C(base), d = b.clone().multiplyScalar(0.93);
    return { map: tex(pixels(256, 256, (x, y) => rgbMix(d, b, 0.55 + 0.45 * N.fbm(x / 256 * 6, y / 256 * 6, 6, 4)))) };
  },
  terrazzo(base, chips, seed = 7) {
    const S = 512, N = Noise(seed), b = C(base), r = rng(seed);
    const c = pixels(S, S, (x, y) => rgbMix(b.clone().multiplyScalar(0.95), b, 0.5 + 0.5 * N.fbm(x / S * 4, y / S * 4, 4, 4)));
    const ctx = c.getContext('2d');
    for (let i = 0; i < 2600; i++) {
      const col = chips[Math.floor(r() * chips.length)], s = 0.6 + r() * r() * 4.2, x = r() * S, y = r() * S;
      ctx.fillStyle = col; ctx.globalAlpha = 0.55 + r() * 0.45;
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        if (Math.abs(x + ox - S / 2) > S / 2 + 6 || Math.abs(y + oy - S / 2) > S / 2 + 6) continue;
        ctx.beginPath(); const k = 3 + Math.floor(r() * 3);
        for (let j = 0; j < k; j++) { const a = j / k * Math.PI * 2 + r(), rr = s * (0.6 + r() * 0.6); ctx.lineTo(x + ox + Math.cos(a) * rr, y + oy + Math.sin(a) * rr); }
        ctx.fill();
      }
    }
    return { map: tex(c) };
  },
  planks(c1, c2, seed = 11, count = 6) {
    const S = 1024, N = Noise(seed), r = rng(seed), a = C(c1), b = C(c2);
    const tones = Array.from({ length: count * 4 }, () => r());
    const pw = S / count;
    const map = pixels(S, S, (x, y) => {
      const pi = Math.floor(x / pw), row = Math.floor((y + (pi % 2) * S * 0.37) / (S / 2)) % 2;
      const tone = tones[(pi * 2 + row) % tones.length];
      const g = N.fbm(x / S * 24, y / S * 1.5, 24, 4);
      const grain = 0.5 + 0.5 * Math.sin((x / S * 60 + g * 9) * Math.PI);
      let t = clamp(tone * 0.55 + grain * 0.3 + N.fbm(x / S * 8, y / S * 8, 8, 3) * 0.2);
      let col = rgbMix(a, b, t);
      const ex = x % pw; if (ex < 1.6 || ex > pw - 1.6) col = col.map((v) => v * 0.72);
      return col;
    });
    const bump = pixels(256, 256, (x, y) => { const ex = (x * 4) % pw; const v = ex < 3 || ex > pw - 3 ? 40 : 200; return [v, v, v]; });
    return { map: tex(map), bump: tex(bump, false) };
  },
  marble(base, vein, seed = 21, opts = {}) {
    const S = 1024, N = Noise(seed), b = C(base), v = C(vein), b2 = C(opts.base2 || base);
    const freq = opts.freq || 3, turb = opts.turb || 7, sharp = opts.sharp || 18, amt = opts.amt ?? 0.85;
    const spots = opts.spots ? C(opts.spots) : null;
    const map = pixels(S, S, (x, y) => {
      const u = x / S, w = y / S;
      const f = N.fbm(u * 4, w * 4, 4, 6);
      const cloud = N.fbm(u * 2 + 9, w * 2, 2, 4);
      let col = rgbMix(b, b2, clamp(cloud * 1.6 - 0.3));
      const s = Math.sin((u * freq + w * freq * 0.6) * Math.PI * 2 + f * turb);
      const vv = Math.pow(1 - Math.abs(s), sharp) * amt;
      const s2 = Math.sin((u * freq * 2.3 - w * freq) * Math.PI * 2 + f * turb * 1.3);
      const vv2 = Math.pow(1 - Math.abs(s2), sharp * 2) * amt * 0.5;
      col = col.map((c, i) => mix(c, [v.r, v.g, v.b][i] * 255, clamp(vv + vv2)));
      if (spots) { const sp = clamp((N.fbm(u * 8 + 3, w * 8, 8, 4) - 0.62) * 6); col = col.map((c, i) => mix(c, [spots.r, spots.g, spots.b][i] * 255, sp * 0.8)); }
      return col;
    });
    return { map: tex(map) };
  },
  // Large-format tiles with grout lines (tw x th tiles per texture)
  tiles(base, vein, grout, seed = 5, tw = 1, th = 2, veins = true) {
    const m = veins ? GEN.marble(base, vein, seed, { freq: 2, sharp: 26, amt: 0.6 }).map.image : pixels(512, 512, () => { const b = C(base); return [b.r * 255, b.g * 255, b.b * 255]; });
    const S = m.width, c = canvas(S, S), ctx = c.getContext('2d');
    ctx.drawImage(m, 0, 0); ctx.strokeStyle = grout; ctx.lineWidth = 3;
    for (let i = 0; i <= tw; i++) { ctx.beginPath(); ctx.moveTo(i * S / tw, 0); ctx.lineTo(i * S / tw, S); ctx.stroke(); }
    for (let j = 0; j <= th; j++) { ctx.beginPath(); ctx.moveTo(0, j * S / th); ctx.lineTo(S, j * S / th); ctx.stroke(); }
    return { map: tex(c) };
  },
  zellige(base, seed = 9, n = 8) {
    const S = 512, r = rng(seed), b = C(base), N = Noise(seed);
    const tones = Array.from({ length: n * n }, () => 0.82 + r() * 0.3);
    const ts = S / n;
    const map = pixels(S, S, (x, y) => {
      const i = Math.floor(x / ts), j = Math.floor(y / ts), ex = x % ts, ey = y % ts;
      if (ex < 2 || ey < 2) return [235, 230, 220];
      const k = tones[j * n + i] * (0.92 + 0.12 * N.fbm(x / S * 16, y / S * 16, 16, 3));
      return [b.r * 255 * k, b.g * 255 * k, b.b * 255 * k];
    });
    const bump = pixels(S / 2, S / 2, (x, y) => { const ex = (x * 2) % ts, ey = (y * 2) % ts; const v = ex < 4 || ey < 4 ? 30 : 160 + 60 * N.n(x / 8, y / 8, 32); return [v, v, v]; });
    return { map: tex(map), bump: tex(bump, false) };
  },
  // Flowing sculpted wave relief (the designer's living-room wall)
  wave(base, seed = 31, n = 9) {
    const S = 1024, N = Noise(seed), b = C(base);
    const H = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, w = y / S;
      const warp = N.fbm(u * 2, w * 3, 2, 5) * 2.6 + N.fbm(u * 1 + 5, w * 1.5, 1, 3) * 1.5;
      const s = (u * n + warp) * Math.PI * 2;
      const ridge = Math.sin(s);
      const fine = Math.sin(s * 5) * 0.18;
      H[y * S + x] = 0.5 + 0.5 * (Math.sign(ridge) * Math.pow(Math.abs(ridge), 0.6) * 0.82 + fine);
    }
    const map = pixels(S, S, (x, y) => {
      const h = H[y * S + x], hx = H[y * S + ((x + 2) % S)] - H[y * S + ((x - 2 + S) % S)];
      const k = 0.86 + h * 0.12 - hx * 0.55;
      return [clamp(b.r * k) * 255, clamp(b.g * k) * 255, clamp(b.b * k) * 255];
    });
    const bump = pixels(S, S, (x, y) => { const v = H[y * S + x] * 255; return [v, v, v]; });
    return { map: tex(map), bump: tex(bump, false) };
  },
  flute(base, n = 10) {
    const S = 256, b = C(base);
    const prof = (x) => { const t = (x / S * n) % 1; return Math.sin(t * Math.PI); };
    const map = pixels(S, 16, (x) => { const k = 0.8 + 0.22 * prof(x); return [clamp(b.r * k) * 255, clamp(b.g * k) * 255, clamp(b.b * k) * 255]; });
    const bump = pixels(S, 16, (x) => { const v = prof(x) * 255; return [v, v, v]; });
    return { map: tex(map), bump: tex(bump, false) };
  },
  boucle(base, seed = 41) {
    const S = 256, N = Noise(seed), r = rng(seed), b = C(base);
    const map = pixels(S, S, (x, y) => { const k = 0.86 + 0.2 * N.fbm(x / S * 32, y / S * 32, 32, 3) + (r() - 0.5) * 0.08; return [clamp(b.r * k) * 255, clamp(b.g * k) * 255, clamp(b.b * k) * 255]; });
    const bump = pixels(S, S, (x, y) => { const v = 255 * N.fbm(x / S * 48, y / S * 48, 48, 2); return [v, v, v]; });
    return { map: tex(map), bump: tex(bump, false) };
  },
  weave(base, c2, seed = 43) {
    const S = 256, N = Noise(seed), a = C(base), b = C(c2);
    const map = pixels(S, S, (x, y) => { const t = ((Math.floor(x / 3) + Math.floor(y / 3)) % 2) * 0.35 + N.fbm(x / S * 24, y / S * 24, 24, 3) * 0.65; return rgbMix(a, b, t); });
    return { map: tex(map) };
  },
  rug(base, accent, seed = 51, round = false) {
    const S = 512, N = Noise(seed), b = C(base), a = C(accent), r = rng(seed);
    const map = pixels(S, S, (x, y) => {
      const u = x / S - 0.5, w = y / S - 0.5;
      let t = N.fbm(x / S * 40, y / S * 40, 40, 3) * 0.7 + (r() - 0.5) * 0.25;
      const edge = round ? Math.hypot(u, w) * 2 : Math.max(Math.abs(u), Math.abs(w)) * 2;
      if (edge > 0.86 && edge < 0.9) t += 0.6;
      return rgbMix(b, a, clamp(t));
    });
    return { map: tex(map) };
  },
  windows(facade, glass, seed = 61) {
    const S = 256, r = rng(seed), f = C(facade), g = C(glass);
    const map = canvas(S, S), em = canvas(S, S), m = map.getContext('2d'), e = em.getContext('2d');
    m.fillStyle = '#' + f.getHexString(); m.fillRect(0, 0, S, S); e.fillStyle = '#000'; e.fillRect(0, 0, S, S);
    const cols = 8, rows = 16, cw = S / cols, rh = S / rows;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      m.fillStyle = '#' + g.clone().multiplyScalar(0.7 + r() * 0.5).getHexString();
      m.fillRect(i * cw + 3, j * rh + 3, cw - 6, rh - 5);
      if (r() < 0.38) { const w = r(); e.fillStyle = w < 0.7 ? '#ffcf8a' : (w < 0.9 ? '#fff1d6' : '#bfe3ff'); e.globalAlpha = 0.5 + r() * 0.5; e.fillRect(i * cw + 3, j * rh + 3, cw - 6, rh - 5); }
    }
    return { map: tex(map), emissive: tex(em) };
  },
  blueprint(polys, bounds) {
    const S = 2048, c = canvas(S, S), ctx = c.getContext('2d');
    const [x0, y0, x1, y1] = bounds, sc = S / Math.max(x1 - x0, y1 - y0);
    ctx.fillStyle = 'rgba(0,0,0,0)'; ctx.clearRect(0, 0, S, S);
    ctx.strokeStyle = 'rgba(160,220,255,0.18)'; ctx.lineWidth = 1;
    for (let g = 0; g < S; g += 50 * sc) { ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, S); ctx.moveTo(0, g); ctx.lineTo(S, g); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(140,215,255,1)'; ctx.lineWidth = 3; ctx.fillStyle = 'rgba(120,200,255,0.25)';
    for (const [ext, holes] of polys) {
      ctx.beginPath();
      for (const ring of [ext, ...holes]) { ring.forEach(([x, y], i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, (x - x0) * sc, (y - y0) * sc)); ctx.closePath(); }
      ctx.fill('evenodd'); ctx.stroke();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  },
  flame() {
    const c = canvas(64, 128), ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 110, 4, 32, 80, 60);
    g.addColorStop(0, 'rgba(255,250,220,1)'); g.addColorStop(0.25, 'rgba(255,190,80,0.95)'); g.addColorStop(0.6, 'rgba(255,90,20,0.6)'); g.addColorStop(1, 'rgba(120,20,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(32, 0); ctx.bezierCurveTo(60, 50, 64, 100, 32, 128); ctx.bezierCurveTo(0, 100, 4, 50, 32, 0); ctx.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  },
};

const cache = new Map();
export function getTex(key, fn) { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); }
