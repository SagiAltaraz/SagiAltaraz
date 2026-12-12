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
      cab:     { c: '#cfc8be', r: 0.55 },
      cabDark: { c: '#8c7e70', r: 0.5 },
      flute:   { g: ['flute', '#ccc5bb', 12], tile: 0.3, r: 0.6, bs: 2 },
      stone:   { g: ['marble', '#efece7', '#8e9ea6', 21, { base2: '#d4dde0', freq: 2.2, sharp: 14 }], tile: 1.6, r: 0.18 },
      fabric:  { g: ['boucle', '#efebe4'], tile: 0.25, r: 0.95, bs: 3, sheen: 0.6 },
      fabric2: { g: ['boucle', '#9b8f82', 42], tile: 0.25, r: 0.95, bs: 3, sheen: 0.5 },
      linen:   { c: '#ebe3d8', r: 0.9, sheen: 0.4 },
      wood:    { g: ['planks', '#a88f76', '#c4ad94', 13, 3], tile: 1.2, r: 0.55 },
      metal:   { c: '#b4693f', r: 0.32, m: 0.9 },
      dark:    { c: '#2a2826', r: 0.4, m: 0.3 },
      bathWall:{ g: ['marble', '#1d5658', '#dff2ec', 77, { base2: '#3a8a86', freq: 1.4, turb: 9, sharp: 10, spots: '#b26a33' }], tile: 1.2, r: 0.12 },
      bathFloor:{ g: ['tiles', '#e9e7e3', '#b9b9b9', '#cfcac4', 5, 1, 1], tile: 1.2, r: 0.25 },
      bathWall2:{ g: ['tiles', '#e6e0d6', '#cfc6b8', '#d4ccbf', 6, 1, 2, false], tile: 1.2, r: 0.3 },
      rug:     { g: ['rug', '#e4ddd2', '#cbbfae'], tile: 3, r: 1 },
      deck:    { g: ['planks', '#8f7660', '#b9a184', 17, 8], tile: 1.6, r: 0.8 },
      vase:    { c: '#eee7dc', r: 0.6 },
    },
  },
  {
    id: 'nordic', name: 'סקנדינבי', sub: 'אלון בהיר ומרווה', swatch: ['#d9b88f', '#f1eee8', '#7c8f7a', '#1d1d1d'],
    roles: {
      floor:   { g: ['planks', '#c39a6c', '#e2c49d', 11, 6], tile: 2.2, r: 0.5, bs: 1 },
      wall:    { g: ['plaster', '#f8f6f1'], tile: 2.5, r: 0.95 },
      ceiling: { c: '#fbfaf7', r: 0.95 },
      feature: { g: ['flute', '#cfae84', 7], tile: 0.35, r: 0.6, bs: 4 },
      cab:     { c: '#f1eee8', r: 0.5 },
      cabDark: { c: '#7c8f7a', r: 0.6 },
      flute:   { g: ['flute', '#d8bd98', 10], tile: 0.3, r: 0.55, bs: 2 },
      stone:   { g: ['marble', '#f5f3ef', '#cfc9c0', 25, { freq: 1.5, sharp: 30, amt: 0.5 }], tile: 1.6, r: 0.25 },
      fabric:  { g: ['boucle', '#c4cbbb', 44], tile: 0.25, r: 0.95, bs: 3, sheen: 0.6 },
      fabric2: { g: ['boucle', '#d9c6a8', 45], tile: 0.25, r: 0.95, bs: 3, sheen: 0.5 },
      linen:   { c: '#f3efe7', r: 0.9, sheen: 0.4 },
      wood:    { g: ['planks', '#b98d5f', '#d8b386', 14, 3], tile: 1.2, r: 0.5 },
      metal:   { c: '#1d1d1d', r: 0.45, m: 0.6 },
      dark:    { c: '#222222', r: 0.45, m: 0.2 },
      bathWall:{ g: ['zellige', '#eeeae0', 9, 8], tile: 0.8, r: 0.2, bs: 1.5 },
      bathFloor:{ g: ['tiles', '#d8d3cb', '#aaa', '#c4beb4', 8, 4, 4, false], tile: 1.2, r: 0.4 },
      bathWall2:{ g: ['tiles', '#f6f4ef', '#ddd', '#e2ded6', 6, 2, 4, false], tile: 1.2, r: 0.3 },
      rug:     { g: ['rug', '#efe9df', '#cfc4b2', 52], tile: 3, r: 1 },
      deck:    { g: ['planks', '#a07c58', '#c8a27a', 18, 8], tile: 1.6, r: 0.8 },
      vase:    { c: '#e9e4da', r: 0.6 },
    },
  },
  {
    id: 'noir', name: 'יוקרה לילית', sub: 'שיש שחור, אגוז ופליז', swatch: ['#2d2b2a', '#5a3d2a', '#c9a35b', '#3f4f4c'],
    roles: {
      floor:   { g: ['tiles', '#2f2d2c', '#8d8681', '#1b1a19', 23, 1, 1], tile: 1.2, r: 0.18 },
      wall:    { g: ['plaster', '#57514b'], tile: 2.5, r: 0.9 },
      ceiling: { c: '#3a3633', r: 0.95 },
      feature: { g: ['wave', '#655c54', 33, 9], tile: 3.2, r: 0.7, bs: 6 },
      cab:     { g: ['planks', '#3f2a1f', '#6a4630', 19, 2], tile: 1.0, r: 0.45 },
      cabDark: { c: '#161515', r: 0.35, m: 0.2 },
      flute:   { g: ['flute', '#5b4535', 12], tile: 0.3, r: 0.5, bs: 2 },
      stone:   { g: ['marble', '#161617', '#e8e4de', 27, { base2: '#262628', freq: 2.4, sharp: 22, amt: 0.9 }], tile: 1.6, r: 0.12 },
      fabric:  { g: ['weave', '#33423f', '#40524e'], tile: 0.3, r: 0.75, sheen: 1 },
      fabric2: { g: ['weave', '#7d4a2b', '#93603b'], tile: 0.3, r: 0.55, sheen: 0.3 },
      linen:   { c: '#d8d0c4', r: 0.85, sheen: 0.5 },
      wood:    { g: ['planks', '#4a3123', '#6f4b33', 15, 3], tile: 1.2, r: 0.4 },
      metal:   { c: '#c9a35b', r: 0.25, m: 1 },
      dark:    { c: '#121212', r: 0.35, m: 0.3 },
      bathWall:{ g: ['marble', '#141414', '#ded8cf', 79, { freq: 1.6, sharp: 16 }], tile: 1.2, r: 0.1 },
      bathFloor:{ g: ['tiles', '#2f2d2c', '#8d8681', '#1b1a19', 24, 1, 1], tile: 1.2, r: 0.2 },
      bathWall2:{ g: ['tiles', '#3d3936', '#6a625c', '#2a2826', 6, 1, 2, false], tile: 1.2, r: 0.3 },
      rug:     { g: ['rug', '#3a3633', '#5c554f', 53], tile: 3, r: 1 },
      deck:    { g: ['planks', '#3b2c22', '#5a4334', 18, 8], tile: 1.6, r: 0.7 },
      vase:    { c: '#6b5b4b', r: 0.5, m: 0.2 },
    },
  },
  {
    id: 'med', name: 'ים תיכוני', sub: 'אבן גיר, טיק ותכלת', swatch: ['#e2d6c3', '#3d6684', '#a8754a', '#fbf8f1'],
    roles: {
      floor:   { g: ['tiles', '#e2d6c3', '#cdbfa8', '#cbbfab', 29, 2, 2], tile: 1.2, r: 0.55 },
      wall:    { g: ['plaster', '#fbf7ef', 5], tile: 1.6, r: 0.95 },
      ceiling: { c: '#fbf8f2', r: 0.95 },
      feature: { g: ['zellige', '#356b8c', 12, 10], tile: 0.9, r: 0.15, bs: 2 },
      cab:     { c: '#e9dfcf', r: 0.6 },
      cabDark: { c: '#3d6684', r: 0.5 },
      flute:   { g: ['weave', '#c9a777', '#a88356'], tile: 0.15, r: 0.8 },
      stone:   { g: ['marble', '#eadfce', '#c5ae8f', 31, { base2: '#dccab0', freq: 4, turb: 3, sharp: 6, amt: 0.4 }], tile: 1.6, r: 0.45 },
      fabric:  { g: ['weave', '#f0e9dc', '#e2d8c6'], tile: 0.3, r: 0.95, sheen: 0.5 },
      fabric2: { g: ['weave', '#3d6684', '#2f5470'], tile: 0.3, r: 0.85, sheen: 0.5 },
      linen:   { c: '#f4efe6', r: 0.9, sheen: 0.4 },
      wood:    { g: ['planks', '#93623b', '#b98455', 16, 3], tile: 1.2, r: 0.55 },
      metal:   { c: '#b8955a', r: 0.3, m: 0.95 },
      dark:    { c: '#2b2b2b', r: 0.45, m: 0.2 },
      bathWall:{ g: ['zellige', '#2f6b8f', 10, 8], tile: 0.8, r: 0.12, bs: 1.5 },
      bathFloor:{ g: ['tiles', '#d6b49a', '#b98e70', '#f1e7da', 30, 4, 4, false], tile: 1.2, r: 0.5 },
      bathWall2:{ g: ['tiles', '#f4efe6', '#ddd2bf', '#e6dccb', 6, 1, 2, false], tile: 1.2, r: 0.35 },
      rug:     { g: ['rug', '#ebe2d2', '#3d6684', 54], tile: 3, r: 1 },
      deck:    { g: ['planks', '#a7815d', '#cfac86', 18, 8], tile: 1.6, r: 0.8 },
      vase:    { c: '#f2ebdd', r: 0.7 },
    },
  },
];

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
