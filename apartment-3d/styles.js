// Design styles: each role (floor, joinery, fabric...) gets a colour + procedural texture per style.
import * as THREE from 'three';
import { GEN, getTex } from './textures.js';

const TERRAZZO_CHIPS = ['#b9b2a8', '#8d877f', '#d8d2c9', '#a59a8e', '#6f6a64', '#c9b7a1', '#e9e6e1'];

export const STYLES = [
  {
    id: 'designer', name: 'שקט חמים', sub: 'לפי הדמיות המעצבת', swatch: ['#e7e3dd', '#cdc6bc', '#b4693f', '#2e7a78'],
    roles: {
      floor:   { g: ['terrazzo', '#e8e4de', TERRAZZO_CHIPS, 7], tile: 1.1, r: 0.36 },
      wall:    { g: ['plaster', '#f3f0eb'], tile: 2.5, r: 0.92 },
      ceiling: { c: '#f6f5f2', r: 0.95 },
      feature: { g: ['wave', '#ece6dc', 31, 9], tile: 3.2, r: 0.85, bs: 6 },
      cab:     { c: '#e9e6e1', r: 0.5 },
      cabDark: { c: '#8c7e70', r: 0.5 },
      flute:   { g: ['flute', '#ccc5bb', 12], tile: 0.3, r: 0.6, bs: 2 },
      stone:   { g: ['marble', '#efece7', '#8e9ea6', 21, { base2: '#d4dde0', freq: 2.2, sharp: 14 }], tile: 1.6, r: 0.18 },
      kstone:  { g: ['quartzite', '#f4f5f6', '#5f8892', '#a2babf', '#c0642e', '#3a4a50', 91], tile: 2.6, r: 0.12 },
      fabric:  { g: ['boucle', '#efebe4'], tile: 0.25, r: 0.95, bs: 3, sheen: 0.6 },
      fabric2: { g: ['boucle', '#9b8f82', 42], tile: 0.25, r: 0.95, bs: 3, sheen: 0.5 },
      linen:   { c: '#ebe3d8', r: 0.9, sheen: 0.4 },
      wood:    { g: ['planks', '#a88f76', '#c4ad94', 13, 3], tile: 1.2, r: 0.55 },
      metal:   { c: '#8a7c66', r: 0.34, m: 0.85 },
      dark:    { c: '#2a2826', r: 0.4, m: 0.3 },
      // blue-green onyx from the site photos: cloudy grey-mint veins, rust-gold flecks, 60x120 slabs, thin grout
      bathWall:{ g: ['tiles', '#466b6c', '#c9d8d3', '#2a4446', 77, 1, 2, { base2: '#5f8582', freq: 1.2, turb: 11, sharp: 6, amt: 0.6, smoke: 0.55, spots: '#9c7a4a', spotAmt: 0.55, spotsNearVein: true, grout: 2 }], tile: 1.2, r: 0.08 },
      bathFloor:{ g: ['tiles', '#e9e7e3', '#b9b9b9', '#cfcac4', 5, 1, 1], tile: 1.2, r: 0.25 },
      bathWall2:{ g: ['tiles', '#e6e0d6', '#cfc6b8', '#d4ccbf', 6, 1, 2, false], tile: 1.2, r: 0.3 },
      rug:     { g: ['rug', '#e4ddd2', '#cbbfae'], tile: 3, r: 1 },
      deck:    { g: ['planks', '#8f7660', '#b9a184', 17, 8], tile: 1.6, r: 0.8 },
      vase:    { c: '#eee7dc', r: 0.6 },
    },
  },
];

// Variations on the designer's palette: same light materials, with bursts of blue and light blue.
const variant = (id, name, sub, swatch, over) => ({ id, name, sub, swatch, roles: { ...STYLES[0].roles, ...over } });
STYLES.push(
  variant('azure', 'כחול ותכלת', 'בהיר, עם כריות, שטיח ואביזרים בכחול ותכלת', ['#e7e3dd', '#3f6f9a', '#8fc6d8', '#b4693f'], {
    fabric2: { g: ['boucle', '#3f6f9a', 46], tile: 0.25, r: 0.95, bs: 3, sheen: 0.5 },
    linen:   { c: '#dbe9ef', r: 0.9, sheen: 0.4 },
    rug:     { g: ['rug', '#e9e4dc', '#7fb3c9', 55], tile: 3, r: 1 },
    vase:    { c: '#8fc6d8', r: 0.35 },
  }),
  variant('coast', 'חוף תכלת', 'בהיר ואוורירי, נגיעות תכלת ים', ['#f1eee8', '#a9d6e5', '#cfc8be', '#6fb3c8'], {
    fabric2: { g: ['boucle', '#9ccfe0', 47], tile: 0.25, r: 0.95, bs: 3, sheen: 0.5 },
    cabDark: { c: '#8fb9c8', r: 0.5 },
    linen:   { c: '#e3f0f4', r: 0.9, sheen: 0.4 },
    rug:     { g: ['rug', '#eef0ee', '#a9d3e0', 56], tile: 3, r: 1 },
    vase:    { c: '#a9d6e5', r: 0.4 },
    feature: { g: ['wave', '#eef0ee', 31, 9], tile: 3.2, r: 0.85, bs: 6 },
  }),
  variant('navy', 'כחול ים עמוק', 'בהיר, עם כחול כהה ונחושת', ['#ece8e2', '#24496f', '#b4693f', '#9fc5d6'], {
    fabric2: { g: ['boucle', '#2a4f78', 48], tile: 0.25, r: 0.95, bs: 3, sheen: 0.55 },
    cabDark: { c: '#2d4c6c', r: 0.45 },
    linen:   { c: '#e8ecef', r: 0.9, sheen: 0.4 },
    rug:     { g: ['rug', '#e6e1d8', '#2f5a85', 57], tile: 3, r: 1 },
    vase:    { c: '#2a4f78', r: 0.3, m: 0.1 },
  }),
);

export const ROLE_NAMES = Object.keys(STYLES[0].roles);

// One shared material per role; styles mutate them.
export function createMaterials() {
  const M = {};
  for (const r of ROLE_NAMES) {
    const fabricLike = r.startsWith('fabric') || r === 'linen';
    M[r] = fabricLike ? new THREE.MeshPhysicalMaterial({ color: 0xffffff, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.8 })
                      : new THREE.MeshStandardMaterial({ color: 0xffffff });
    M[r].name = r;
  }
  M.feature.side = THREE.FrontSide;
  return M;
}

function texFor(styleId, role, spec) {
  return getTex(styleId + ':' + role, () => {
    const [name, ...args] = spec.g;
    const t = GEN[name](...args);
    for (const k of ['map', 'bump']) if (t[k]) t[k].repeat.set(1 / spec.tile, 1 / spec.tile);
    return t;
  });
}

export function applyStyle(M, style) {
  for (const [role, spec] of Object.entries(style.roles)) {
    const m = M[role];
    const t = spec.g ? texFor(style.id, role, spec) : null;
    const hadMap = !!m.map, hadBump = !!m.bumpMap;
    m.map = t ? t.map : null;
    m.bumpMap = t && t.bump ? t.bump : null;
    m.bumpScale = spec.bs || 1;
    m.color.set(t ? '#ffffff' : spec.c);
    m.roughness = spec.r ?? 0.6;
    m.metalness = spec.m ?? 0;
    if ('sheen' in m) m.sheen = spec.sheen ?? 0;
    if (hadMap !== !!m.map || hadBump !== !!m.bumpMap) m.needsUpdate = true;
  }
}
