// 旅拍大富翁 · 纸雕版 — the paper world: board, photo cards, districts, tokens, houses, camera.
// Built on the papercraft kit (xikhar/papercraft, MIT): harness.js and lib/ are the kit's, unchanged.
import * as THREE from 'three';
import * as P2 from './lib/paperkit-2d.js';
import { boxFold, prismFold, makeCard, crossCard, hinge, paperMaterial } from './lib/paperkit-3d.js';
import { createLife } from './lib/paper-life.js';
import { createHarness, MOODS } from './harness.js';
import { TILES, GROUPS } from './data.js';

// ---- palette (derived from the photos: warm film, Leica red, chalk, sea teal, Chongqing mustard) ----------------
export const C = {
  ground: '#d4cebd', wash: ['#cbc6af', '#dbd5c3', '#c5c9b0', '#d2c9b2'], ink: '#3a2a20', cream: '#efe5cf', core: '#f8f0df',
  red: '#b8402f', teal: '#4f8f96', mustard: '#d3a03a', sage: '#8f9d62', kraft: '#b99467',
  leaf: ['#7f9461', '#93a46a', '#6f8c5c', '#a3a964'], trunk: '#6e4a32', blossom: ['#d98ea0', '#e6aeb9', '#c67088'], pine: ['#4f6e58', '#5c7b5a'],
  chalk: '#eee8d8', turf: '#8fa067', sea: '#6aa2a4', seaDeep: '#43818a', river: '#5f9a83', brick: '#a9533a', slate: '#5d6670',
  wall: '#efe3c9', stone: '#c2b59b', concrete: '#d3c4a6', lavender: '#8f7cb4', navy: '#2f4a78', jade: '#3f7d66',
};
const SERIF = "'Noto Serif SC', 'Noto Serif CJK SC', 'Songti SC', 'STSong', Georgia, serif";

// ---- board geometry ------------------------------------------------------------------------------------------
export const TW = 6.4, TD = 10, HALF = TW * 4.5 + TD, HP = HALF - TD / 2, INNER = HALF - TD;
const SIDES = [
  { along: [-1, 0], out: [0, 1], start: [HP, HP] },
  { along: [0, -1], out: [-1, 0], start: [-HP, HP] },
  { along: [1, 0], out: [0, -1], start: [-HP, -HP] },
  { along: [0, 1], out: [1, 0], start: [HP, -HP] },
];
export function tileGeo(i) {
  const s = Math.floor(i / 10) % 4, k = i % 10, S = SIDES[s];
  if (k === 0) {
    const P = SIDES[(s + 3) % 4], o = [S.out[0] + P.out[0], S.out[1] + P.out[1]], n = Math.hypot(...o);
    return { i, s, corner: true, c: S.start, out: [o[0] / n, o[1] / n], along: [(S.along[0] + P.along[0]) / n, (S.along[1] + P.along[1]) / n], yaw: -90 * s + 45 };
  }
  const d = TD / 2 + (k - 0.5) * TW;
  return { i, s, corner: false, c: [S.start[0] + S.along[0] * d, S.start[1] + S.along[1] * d], out: S.out, along: S.along, yaw: -90 * s };
}
const at = (G, a, o) => [G.c[0] + G.along[0] * a + G.out[0] * o, G.c[1] + G.along[1] * a + G.out[1] * o];
const DEG = Math.PI / 180;

// ---- small helpers -----------------------------------------------------------------------------------------------
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
function drawCover(g, img, x0, y0, x1, y1) {        // an image into a y-up box, cover-fit
  if (!img || !img.complete || !img.naturalWidth) { g.fillRect(x0, y0, x1 - x0, y1 - y0); return; }   // photo missing: a plain print
  const w = x1 - x0, h = y1 - y0, iw = img.naturalWidth, ih = img.naturalHeight, k = Math.max(w / iw, h / ih);
  const sw = w / k, sh = h / k, sx = (iw - sw) / 2, sy = (ih - sh) / 2;
  g.save(); g.translate(x0, y1); g.scale(1, -1); g.drawImage(img, sx, sy, sw, sh, 0, 0, w, h); g.restore();
}
const fitText = (s, max) => (s.length > max ? s.slice(0, max - 1) + '…' : s);

// ---- the photo card print: five frames (shop items), each a layered collage around the photo -----------------------
export function tileBand(t) {
  return t.type === 'prop' ? GROUPS[t.g].color : t.type === 'rail' ? '#3a3430' : t.type === 'util' ? '#8e6c48' : t.type === 'chance' ? C.red : t.type === 'chest' ? C.teal : t.type === 'tax' ? '#a7792a' : C.ink;
}
function perforated(w, h, r = 0.15, step = 0.5) {   // a stamp's edge: bites along the sides and top, the fold base left straight
  const pts = [[-w / 2, 0], [w / 2, 0]];
  const edges = [[[w / 2, 0], [w / 2, h]], [[w / 2, h], [-w / 2, h]], [[-w / 2, h], [-w / 2, 0]]];
  for (const [[ax, ay], [bx, by]] of edges) {
    const L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / step)), ux = (bx - ax) / L, uy = (by - ay) / L, nx = -uy, ny = ux;
    for (let k = 0; k < n; k++) {
      const s0 = k * L / n, mid = s0 + L / n / 2;
      if (k) pts.push([ax + ux * s0, ay + uy * s0]);
      for (let j = 0; j <= 6; j++) { const a = Math.PI * j / 6, t = mid - Math.cos(a) * r, d = Math.sin(a) * r; pts.push([ax + ux * t + nx * d, ay + uy * t + ny * d]); }
    }
  }
  return pts;
}
export function cardOutline(frame, w, h, seed) {
  if (frame === 'f.stamp') return perforated(w, h);
  return P2.roughen(P2.shape.roundedRect(w, h, frame === 'f.film' ? 0.12 : 0.25), P2.rng(seed + 3), { amp: frame === 'f.kraft' ? 0.03 : 0.015 });
}
function photoPaint(img, { band, title, sub, foot = '', frame = 'f.cream' }) {
  return (P) => {
    const { box } = P, w = box.w, h = box.h, cx = (box.x0 + box.x1) / 2, m = w * 0.075;
    const ts = (top) => Math.min(h * 0.075, (w - 2 * m) / Math.max(4, title.length) * 0.92);
    if (frame === 'f.polaroid') {   // white border, wide foot, a strip of washi tape on top
      P.gradient('#f6f2e8', '#e9e2d3', 0.3);
      P.marks('dot', { color: '#bdb29c', alpha: 0.18, size: 0.02, density: 0.5 });
      const top = h - m * 1.1, bot = h * 0.27;
      P.layer((g) => drawCover(g, img, box.x0 + m, bot, box.x1 - m, top), '#000', { depth: 0.7, lip: 0.4, shade: 0.4 });
      P.layer((g) => { g.save(); g.translate(cx, h - m * 0.35); g.rotate(-0.06); g.fillRect(-w * 0.2, -m * 0.55, w * 0.4, m * 1.1); g.restore(); }, P2.rgba(band, 0.82), { depth: 0.4, lip: 0.3 });
      P.text(title, cx, bot * 0.62, { size: ts() * 0.95, color: P2.rgba(C.ink, 0.88), weight: 700, font: SERIF });
      if (foot) P.text(foot, box.x1 - m, bot * 0.25, { size: h * 0.04, color: P2.rgba(C.ink, 0.6), italic: true, align: 'right', font: SERIF });
      P.innerShade('#3a2010', { alpha: 0.18, blurPx: 10 }); return;
    }
    if (frame === 'f.s1') {   // S1 airmail postcard: red-blue diagonal border, lake-blue band, a round Windermere postmark
      P.gradient('#f6efde', '#e9dfc6', 0.3);
      P.layer((g) => {
        const s = m * 0.9; g.save(); g.beginPath(); g.rect(box.x0, 0, w, h); g.rect(box.x0 + m * 0.75, m * 0.75, w - m * 1.5, h - m * 1.5); g.clip('evenodd');
        for (let k = -h; k < w + h; k += s * 2) { g.fillStyle = (Math.round(k / (s * 2)) % 2) ? '#b8402f' : '#2f5f8a'; g.beginPath(); g.moveTo(box.x0 + k, 0); g.lineTo(box.x0 + k + s, 0); g.lineTo(box.x0 + k + s - h, h); g.lineTo(box.x0 + k - h, h); g.fill(); }
        g.restore();
      }, '#2f5f8a', { depth: 0.4, lip: 0.2 });
      const top = h - h * 0.21, bot = h * 0.14;
      P.layer((g) => drawCover(g, img, box.x0 + m * 1.2, bot, box.x1 - m * 1.2, top), '#000', { depth: 0.8, lip: 0.5, shade: 0.4 });
      P.layer(rect(box.x0 + m * 1.1, top + m * 0.4, box.x1 - m * 1.1, h - m * 1.1), '#2f5f8a', { depth: 0.9 });
      P.text(title, cx, top + (h - m * 1.1 - top) * 0.5 + m * 0.2, { size: ts() * 0.92, color: '#f6efde', weight: 700, font: SERIF, layer: true, depth: 0.4 });
      const pr = w * 0.15, px = box.x1 - m * 1.2 - pr * 0.9, py = bot + pr * 1.05;
      P.layer((g) => { g.save(); g.lineWidth = pr * 0.09; g.strokeStyle = '#000'; g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(px, py, pr * 0.7, 0, Math.PI * 2); g.stroke();
        for (let k = 0; k < 3; k++) { g.beginPath(); for (let x = 0; x <= pr * 2.2; x += pr * 0.1) g.lineTo(px - pr * 2.6 + x, py - pr * 0.35 + k * pr * 0.35 + Math.sin(x / pr * 5) * pr * 0.08); g.stroke(); } g.restore(); }, 'rgba(36,73,107,0.75)', { depth: 0.2 });
      P.text('S1', px, py - pr * 0.12, { size: pr * 0.55, color: 'rgba(36,73,107,0.85)', weight: 900, font: SERIF });
      if (foot) P.text(foot, box.x0 + m * 1.3, bot * 0.55, { size: h * 0.04, color: 'rgba(36,73,107,0.85)', weight: 700, italic: true, align: 'left', font: SERIF });
      P.innerShade('#3a2010', { alpha: 0.18, blurPx: 10 }); return;
    }
    if (frame === 'f.film') {   // black film base, sprocket holes down both sides, the colour as a thin stripe
      P.gradient('#2e2a27', '#1f1c1a', 0.1);
      const sx = m * 0.55;
      P.layer((g) => { for (let y = m; y < h - m * 0.5; y += m * 1.25) { g.fillRect(box.x0 + sx * 0.4, y, sx * 0.9, m * 0.7); g.fillRect(box.x1 - sx * 1.3, y, sx * 0.9, m * 0.7); } }, '#e9dfc8', { depth: 0.4, lip: 0.2, shade: 0.3 });
      const top = h - m * 2.1, bot = h * 0.16;
      P.layer((g) => drawCover(g, img, box.x0 + m * 1.6, bot, box.x1 - m * 1.6, top), '#000', { depth: 0.6, lip: 0.3, shade: 0.4 });
      P.layer(rect(box.x0 + m * 1.6, top + m * 0.35, box.x1 - m * 1.6, top + m * 0.7), band, { depth: 0.4 });
      P.text(title, cx, h - m * 0.9, { size: ts() * 0.85, color: '#efe2c4', weight: 700, font: SERIF });
      P.text((sub || '') + (foot ? ' · ' + foot : ''), cx, bot * 0.5, { size: h * 0.04, color: 'rgba(239,226,196,0.75)', weight: 600, font: SERIF });
      return;
    }
    const base = frame === 'f.kraft' ? '#b9966a' : frame === 'f.stamp' ? '#f1e9d6' : C.cream;
    P.gradient(P2.shade(base, 0.05), P2.shade(base, -0.08), 0.3);
    P.marks(frame === 'f.kraft' ? 'hatch' : 'dot', { color: P2.shade(base, -0.35), alpha: frame === 'f.kraft' ? 0.12 : 0.18, size: 0.02, density: 0.5, angle: 0.4 });
    if (frame === 'f.kraft') P.marks('dot', { color: '#5a3e22', alpha: 0.25, size: 0.015, density: 0.6 });
    const top = h - h * 0.2, bot = h * 0.13;
    if (frame === 'f.stamp') P.layer(rect(box.x0 + m * 0.45, m * 0.45, box.x1 - m * 0.45, h - m * 0.45), P2.rgba(band, 0.22), { depth: 0.3, lip: 0.2 });
    P.layer(rect(box.x0 + m * 0.7, bot - m * 0.3, box.x1 - m * 0.7, top + m * 0.3), P2.shade(base, frame === 'f.kraft' ? -0.3 : -0.18), { depth: 0.6 });
    P.layer((g) => drawCover(g, img, box.x0 + m, bot, box.x1 - m, top), '#000', { depth: 0.8, lip: 0.5, shade: 0.4 });
    P.layer(rect(box.x0 + m * 0.6, top + m * 0.55, box.x1 - m * 0.6, box.y1 - m * 0.5), band, { depth: 1 });
    P.marks('scallop', { color: P2.shade(band, 0.3), alpha: 0.35, size: 0.04, region: { x0: box.x0 + m, x1: box.x1 - m, y0: box.y1 - m * 1.1, y1: box.y1 - m * 0.6 } });
    P.text(title, cx, top + (box.y1 - top) * 0.5 + m * 0.02, { size: ts(), color: C.core, weight: 700, font: SERIF, layer: true, depth: 0.4, lip: 0.2, shade: 0.3 });
    const ink = frame === 'f.kraft' ? '#2e1e10' : C.ink;
    if (sub) P.text(sub, cx, bot * 0.62, { size: h * 0.045, color: P2.rgba(ink, 0.85), weight: 600, font: SERIF });
    if (foot) P.text(foot, box.x1 - m * 0.4, bot * 0.62, { size: h * 0.04, color: P2.rgba(ink, 0.7), weight: 600, italic: true, align: 'right', font: SERIF });
    if (frame === 'f.stamp' && foot) P.text(foot.replace('¥', ''), box.x0 + m * 1.6, top - m * 0.8, { size: h * 0.06, color: C.core, weight: 900, font: SERIF, layer: true, depth: 0.3 });
    P.innerShade('#3a2010', { alpha: 0.22, blurPx: 10 });
  };
}
const BOARD_THEMES = {
  'b.oat': { sheet: '#e7e0cd', tiles: ['#ebe4d2', '#f2ecdd'], ink: '#3a2a20', quads: ['#c9cc9f', '#cfd3c0', '#bfc5a0', '#cdc4ac'], fields: ['#d6c27a', '#b5bd7d', '#cfd08c', '#a9b878'], sea: '#6aa2a4', seaDeep: '#43818a', river: '#5f9a83', plaza: '#d8cdb4', lane: '#ece2c9', edge: '#cbb995' },
  'b.blossom': { sheet: '#efdedb', tiles: ['#f1e2df', '#f7ece9'], ink: '#4a2a2c', quads: ['#dcc6c4', '#d3d7c9', '#cdd0b3', '#ddd0c2'], fields: ['#e3c3c8', '#d9b0b8', '#cfd08c', '#e6d3a6'], sea: '#86b0b2', seaDeep: '#6a9a9f', river: '#7fae9c', plaza: '#e6d6cf', lane: '#f3e2e0', edge: '#c9a3a2' },
  'b.cyan': { sheet: '#c9d9df', tiles: ['#d9e5ea', '#e5eef1'], ink: '#1f3a4f', quads: ['#a9c3cd', '#b9cdd5', '#9fb9c3', '#b3c7cf'], fields: ['#8fb1c0', '#a6c2cf', '#7ea3b4', '#b9d0da'], sea: '#4f7f98', seaDeep: '#3a6884', river: '#467a90', plaza: '#c3d4db', lane: '#dbe7ec', edge: '#7f9fae' },
  // the S1 season board: lake water, fell greens, blue ink
  'b.lake': { cur: '湖光', sheet: '#a9c6d3', tiles: ['#c6dbe3', '#d6e6ec'], ink: '#1b3550', quads: ['#8fb4c4', '#a3c2a6', '#86adbf', '#9dbfb0'], fields: ['#7fa98a', '#98bb8c', '#6f9f92', '#a9c79a'], sea: '#2f6f9a', seaDeep: '#1f4c72', river: '#2f6f9a', plaza: '#b7cfd8', lane: '#d2e3ea', edge: '#4f7c95' },
  'b.night': { sheet: '#2f3548', tiles: ['#363c50', '#3e455b'], ink: '#efe5cf', quads: ['#3b4a52', '#34465a', '#40495a', '#463f52'], fields: ['#4d5a4a', '#55604c', '#4a5650', '#5a5c48'], sea: '#2f5a6a', seaDeep: '#244a5a', river: '#2f5e56', plaza: '#4a4a58', lane: '#4a5068', edge: '#1f2433' },
};

// ---- prints for the districts (this world's pieces; nothing from the kit's countryside example) -------------------
let rnd = P2.rng(17);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const between = (a, b) => a + rnd() * (b - a);
const leafPaint = (col, accent) => (P) => {
  const { box } = P;
  P.gradient(P2.shade(col, 0.12), P2.shade(col, -0.2), 0.25);
  P.layer((g) => { g.fillStyle = C.trunk; g.fillRect(-box.w * 0.06, 0, box.w * 0.12, box.h * 0.34); }, C.trunk, { depth: 0.7 });
  P.marks('leaf', { color: P2.shade(col, -0.3), alpha: 0.55, size: 0.12, density: 0.9 });
  P.marks('leaf', { color: accent, alpha: 0.7, size: 0.1, density: 0.35 });
  P.marks('dab', { color: P2.shade(col, 0.35), alpha: 0.45, size: 0.07, density: 0.3 });
  P.innerShade('#2a2010', { alpha: 0.4, blurPx: 9 });
};
const SHAPES = {
  tree: (h) => P2.roughen(P2.shape.radial(rnd, { cx: 0, cy: h * 0.62, rx: h * 0.36, ry: h * 0.38, lobes: 7, depth: 0.16, stalk: { w: h * 0.12, base: 0 } }), rnd),
  pine: (h) => { const w = h * 0.5, p = [[w * 0.12, 0]]; const tiers = 4; for (let t = 0; t < tiers; t++) { const y0 = h * (0.18 + t * 0.2), ww = w * (1 - t * 0.2); p.push([ww / 2, y0], [ww * 0.18, y0 + h * 0.17]); } p.push([0, h]); for (let t = tiers - 1; t >= 0; t--) { const y0 = h * (0.18 + t * 0.2), ww = w * (1 - t * 0.2); p.push([-ww * 0.18, y0 + h * 0.17], [-ww / 2, y0]); } p.push([-w * 0.12, 0]); return p; },
  mound: (w, h, l = 6, d = 0.2) => P2.roughen(P2.shape.mound(rnd, { w, h, lobes: l, depth: d }), rnd),
  peak: (w, h, lean = 0.1) => { const p = [[w / 2, 0]]; for (let i = 1; i < 26; i++) { const t = i / 26, x = w / 2 - t * w, k = Math.min(1, Math.abs(x / (w / 2) - lean)); p.push([x, h * (1 - Math.pow(k, 1.6)) * (0.95 + 0.05 * Math.sin(t * 13))]); } p.push([-w / 2, 0]); return p; },
};
const pinePaint = (col) => (P) => {
  const { box } = P;
  P.gradient(P2.shade(col, 0.1), P2.shade(col, -0.25), 0.2);
  for (let t = 0; t < 4; t++) P.layer(rect(box.x0, box.h * (0.18 + t * 0.2), box.x1, box.h * (0.3 + t * 0.2)), P2.shade(col, 0.06 + t * 0.05), { depth: 0.6, shade: 0.5 });
  P.marks('scallop', { color: P2.shade(col, 0.35), alpha: 0.4, size: 0.08 });
  P.layer(rect(-box.w * 0.06, 0, box.w * 0.06, box.h * 0.2), C.trunk, { depth: 0.5 });
  P.innerShade('#1e2418', { alpha: 0.4, blurPx: 8 });
};
const bushPaint = (col, flowers) => (P) => {
  P.gradient(P2.shade(col, 0.1), P2.shade(col, -0.22), 0.2);
  P.marks('leaf', { color: P2.shade(col, -0.32), alpha: 0.5, size: 0.16 });
  P.marks('dab', { color: P2.shade(col, 0.3), alpha: 0.45, size: 0.12, density: 0.5 });
  if (flowers) P.parts((g, ink) => { for (let i = 0; i < 14; i++) { g.fillStyle = ink(pick(flowers)); g.beginPath(); g.arc(between(P.box.x0 * 0.8, P.box.x1 * 0.8), between(0.15, P.box.h * 0.8), P.box.h * 0.08, 0, 7); g.fill(); } }, { depth: 0.5 });
  P.innerShade('#2a2010', { alpha: 0.35, blurPx: 8 });
};
const wallPaint = (base, { win = null, brick = false, door = false, lit = 0.25, cols = 3, rows = 2, band = null } = {}) => (P) => {
  const { box } = P;
  P.gradient(P2.shade(base, 0.08), P2.shade(base, -0.12), 0.2);
  if (brick) P.marks('brick', { color: P2.shade(base, -0.35), alpha: 0.4, size: 0.05 });
  else P.marks('dot', { color: P2.shade(base, -0.3), alpha: 0.2, size: 0.03, density: 0.4 });
  if (band) P.layer(rect(box.x0, box.h * 0.86, box.x1, box.h * 0.94), band, { depth: 0.5 });
  if (win) {
    const gw = box.w / cols, gh = (box.h * (door ? 0.62 : 0.8)) / rows, y0 = door ? box.h * 0.32 : box.h * 0.12;
    P.layer((g) => { for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) g.fillRect(box.x0 + gw * (c + 0.28), y0 + gh * (r + 0.18), gw * 0.44, gh * 0.56); }, P2.shade(base, -0.45), { depth: 0.5 });
    P.glow((g) => { for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) if (rnd() < lit) { g.fillStyle = win; g.fillRect(box.x0 + gw * (c + 0.32), y0 + gh * (r + 0.24), gw * 0.36, gh * 0.44); } });
  }
  if (door) P.layer(rect(-box.w * 0.1, 0, box.w * 0.1, box.h * 0.42), C.red, { depth: 0.6 });
  P.innerShade('#3a2010', { alpha: 0.3, blurPx: 8 });
};
const roofPaint = (col) => (P) => { P.gradient(P2.shade(col, 0.1), P2.shade(col, -0.15), 0); P.marks('scallop', { color: P2.shade(col, -0.35), alpha: 0.5, size: 0.07 }); P.innerShade('#2a1608', { alpha: 0.3, blurPx: 6 }); };
const plainPaint = (col, mark = 'dot') => (P) => { P.gradient(P2.shade(col, 0.1), P2.shade(col, -0.15), 0.2); P.marks(mark, { color: P2.shade(col, -0.3), alpha: 0.35, size: 0.05 }); P.innerShade('#2a1608', { alpha: 0.3, blurPx: 8 }); };

// drawn props (cut + printed from one drawing, every fill a cut layer)
const D = P2.draw2;
const PROPS = {
  sheep: () => P2.drawnPiece((g, ink) => { g.fillStyle = ink('#2d2622'); D.rect(g, -0.55, 0, 0.16, 0.5); D.rect(g, 0.4, 0, 0.16, 0.5); g.fillStyle = ink('#f1e8d6'); D.ell(g, 0, 0.75, 0.85, 0.45); g.fillStyle = ink('#2d2622'); D.ell(g, 0.82, 0.9, 0.26, 0.2, -0.4); g.fillStyle = ink('#fbf5e8'); for (let i = 0; i < 5; i++) D.ell(g, -0.5 + i * 0.25, 1.05 + (i % 2) * 0.06, 0.2, 0.16); }, { w: 2.3, h: 1.4, name: 'sheep' }),
  umbrella: () => P2.drawnPiece((g, ink) => { g.fillStyle = ink('#5a4030'); D.rect(g, -0.05, 0, 0.1, 2.2); g.fillStyle = ink(C.mustard); D.poly(g, [[-1.3, 1.9], [0, 2.7], [1.3, 1.9]]); g.fillStyle = ink(P2.shade(C.mustard, 0.25)); D.poly(g, [[-0.5, 1.98], [0, 2.7], [0.5, 1.98]]); g.fillStyle = ink('#6b4a32'); D.rect(g, -0.6, 0.62, 1.2, 0.1); D.rect(g, -0.5, 0, 0.08, 0.66); D.rect(g, 0.42, 0, 0.08, 0.66); }, { w: 2.7, h: 2.75, name: 'umbrella' }),
  lamp: () => P2.drawnPiece((g, ink) => { g.fillStyle = ink('#2c2a2a'); D.rect(g, -0.07, 0, 0.14, 2.6); D.rect(g, -0.22, 0, 0.44, 0.18); D.poly(g, [[-0.3, 2.5], [0, 2.8], [0.3, 2.5]]); g.fillStyle = ink('#ffd27a'); D.rect(g, -0.2, 2.1, 0.4, 0.42); }, { w: 0.7, h: 2.85, name: 'lamp' }),
  boat: () => P2.drawnPiece((g, ink) => { g.fillStyle = ink(C.red); D.poly(g, [[-1, 0.35], [1, 0.35], [0.7, 0], [-0.7, 0]]); g.fillStyle = ink('#5a4030'); D.rect(g, -0.04, 0.3, 0.08, 1.6); g.fillStyle = ink(C.core); D.poly(g, [[0.04, 0.45], [0.04, 1.85], [0.85, 0.5]]); D.poly(g, [[-0.04, 0.6], [-0.04, 1.6], [-0.6, 0.62]]); }, { w: 2.1, h: 1.9, name: 'boat' }),
  bus: () => P2.drawnPiece((g, ink) => { g.fillStyle = ink('#2a2422'); D.ell(g, -0.9, 0.3, 0.3, 0.3); D.ell(g, 0.9, 0.3, 0.3, 0.3); g.fillStyle = ink(C.red); D.rect(g, -1.4, 0.3, 2.8, 2.1, 0.15); g.fillStyle = ink('#f1e4c8'); D.rect(g, -1.4, 1.28, 2.8, 0.12); g.fillStyle = ink('#34474c'); for (let i = 0; i < 4; i++) { D.rect(g, -1.25 + i * 0.66, 1.55, 0.5, 0.55); D.rect(g, -1.25 + i * 0.66, 0.65, 0.5, 0.5); } }, { w: 3, h: 2.5, name: 'bus' }),
  booth: () => P2.drawnPiece((g, ink) => { g.fillStyle = ink(C.red); D.rect(g, -0.5, 0, 1, 2.4, 0.06); D.ell(g, 0, 2.4, 0.5, 0.16); g.fillStyle = ink('#3a3f40'); for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) D.rect(g, -0.36 + c * 0.38, 0.6 + r * 0.38, 0.32, 0.3); g.fillStyle = ink('#f1e4c8'); D.rect(g, -0.4, 2.1, 0.8, 0.14); }, { w: 1.1, h: 2.6, name: 'booth' }),
  fence: () => P2.drawnPiece((g, ink) => { g.fillStyle = ink('#c8b08a'); for (let i = 0; i < 6; i++) D.rect(g, -1.5 + i * 0.58, 0, 0.16, 1.0); D.rect(g, -1.6, 0.6, 3.2, 0.14); D.rect(g, -1.6, 0.25, 3.2, 0.12); }, { w: 3.3, h: 1.05, name: 'fence' }),
  tent: () => P2.drawnPiece((g, ink) => { g.fillStyle = ink('#d98a3a'); D.poly(g, [[-1.3, 0], [0, 2.0], [1.3, 0]]); g.fillStyle = ink('#f0dcb0'); D.poly(g, [[-0.45, 0], [0, 1.1], [0.45, 0]]); g.fillStyle = ink(P2.shade('#d98a3a', -0.2)); D.poly(g, [[-0.08, 1.85], [0, 2.0], [1.3, 0], [1.05, 0]]); }, { w: 2.7, h: 2.05, name: 'tent' }),
  train: () => P2.drawnPiece((g, ink) => { g.fillStyle = ink('#8a7f70'); D.rect(g, -0.5, 0, 0.6, 2.2); D.rect(g, 3.4, 0, 0.6, 2.2); g.fillStyle = ink('#b8ab92'); D.rect(g, -2.6, 2.1, 8.6, 0.42); g.fillStyle = ink('#e9e2d2'); D.rect(g, -2.4, 2.5, 7.6, 1.15, 0.25); g.fillStyle = ink(C.teal); D.rect(g, -2.4, 2.55, 7.6, 0.28); g.fillStyle = ink('#3a4448'); for (let i = 0; i < 9; i++) D.rect(g, -2.1 + i * 0.8, 3.0, 0.55, 0.42); }, { w: 12.4, h: 3.9, name: 'monorail' }),
  wheel: () => P2.drawnPiece((g, ink) => { g.fillStyle = ink('#e9e2d2'); D.poly(g, [[-1.6, 0], [0, 3.4], [1.6, 0], [1.3, 0], [0, 2.9], [-1.3, 0]]); g.strokeStyle = ink('#e9e2d2'); g.lineWidth = 0.14; g.beginPath(); g.arc(0, 3.4, 2.7, 0, 7); g.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.beginPath(); g.moveTo(0, 3.4); g.lineTo(Math.cos(a) * 2.7, 3.4 + Math.sin(a) * 2.7); g.stroke(); g.fillStyle = ink(i % 3 ? C.teal : C.red); D.ell(g, Math.cos(a) * 2.75, 3.4 + Math.sin(a) * 2.75, 0.22, 0.22); } g.fillStyle = ink('#e9e2d2'); D.ell(g, 0, 3.4, 0.3, 0.3); }, { w: 6.0, h: 6.4, res: 50, name: 'wheel' }),
  flowers: (col) => [SHAPES.mound(between(3, 4.2), between(1.1, 1.5), 9, 0.25), bushPaint('#6f8c5c', col)],
};

const WHEEL_HOLES = Array.from({ length: 12 }, (_, i) => { const a0 = i / 12 * Math.PI * 2 + 0.09, a1 = (i + 1) / 12 * Math.PI * 2 - 0.09, p = []; for (let k = 0; k <= 6; k++) { const a = a0 + (a1 - a0) * k / 6; p.push([Math.cos(a) * 2.5, 3.4 + Math.sin(a) * 2.5]); } for (let k = 6; k >= 0; k--) { const a = a0 + (a1 - a0) * k / 6; p.push([Math.cos(a) * 0.5, 3.4 + Math.sin(a) * 0.5]); } return p; });

// ---- tokens: small drawn figures on a round tab in the player's colour --------------------------------------------
const PREVIEW = {};
const TOKEN_ART = {
  camera: () => P2.drawnPiece((g, ink) => { g.fillStyle = ink('#3a2a20'); D.rect(g, -0.22, 0, 0.44, 0.55); D.rect(g, -0.6, 0, 1.2, 0.14); g.fillStyle = ink('#2c2826'); D.rect(g, -1.15, 0.5, 2.3, 1.35, 0.14); g.fillStyle = ink('#d9d2c2'); D.rect(g, -1.05, 1.6, 2.1, 0.42, 0.08); D.rect(g, 0.45, 1.95, 0.4, 0.18); g.fillStyle = ink('#bfb6a4'); D.ell(g, 0, 1.15, 0.58, 0.58); g.fillStyle = ink('#2c2826'); D.ell(g, 0, 1.15, 0.44, 0.44); g.fillStyle = ink('#4f8f96'); D.ell(g, 0, 1.15, 0.26, 0.26); g.fillStyle = ink(C.red); D.ell(g, -0.7, 1.75, 0.09, 0.09); g.fillStyle = ink('#a4c6c8', 'print'); D.ell(g, 0.07, 1.22, 0.08, 0.08); }, { w: 2.4, h: 2.2, name: 'token-camera' }),
  bus: () => P2.drawnPiece((g, ink) => { g.fillStyle = ink('#2a2422'); D.rect(g, -1.0, 0, 2.0, 0.3); D.ell(g, -0.65, 0.3, 0.26, 0.26); D.ell(g, 0.65, 0.3, 0.26, 0.26); g.fillStyle = ink(C.red); D.rect(g, -1.15, 0.3, 2.3, 1.95, 0.16); g.fillStyle = ink('#f1e4c8'); D.rect(g, -1.15, 1.2, 2.3, 0.12); g.fillStyle = ink('#34474c'); for (let i = 0; i < 3; i++) { D.rect(g, -0.98 + i * 0.68, 1.45, 0.52, 0.5); D.rect(g, -0.98 + i * 0.68, 0.6, 0.52, 0.45); } }, { w: 2.4, h: 2.3, name: 'token-bus' }),
  dog: () => P2.drawnPiece((g, ink) => { g.fillStyle = ink('#c9782f'); D.ell(g, -0.1, 0.62, 0.72, 0.62); D.rect(g, -0.7, 0, 0.3, 0.6); D.rect(g, 0.25, 0, 0.3, 0.6); D.ell(g, -0.85, 1.0, 0.24, 0.3, 0.6); D.ell(g, 0.55, 1.55, 0.5, 0.45); D.poly(g, [[0.2, 1.8], [0.28, 2.3], [0.55, 1.9]]); D.poly(g, [[0.6, 1.9], [0.85, 2.3], [0.95, 1.8]]); g.fillStyle = ink('#f3e4c8'); D.ell(g, 0.75, 1.42, 0.32, 0.24); D.ell(g, 0.25, 0.7, 0.3, 0.36); g.fillStyle = ink(C.red); D.rect(g, 0.15, 1.1, 0.75, 0.12); g.fillStyle = ink('#2a1e18', 'print'); D.ell(g, 0.68, 1.65, 0.06, 0.06); D.ell(g, 1.02, 1.48, 0.07, 0.06); }, { w: 2.2, h: 2.4, name: 'token-dog' }),
  // the S1 steam locomotive: lake-blue boiler, red buffer beam, tall chimney with two cotton puffs of steam
  steam: () => P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#2a2422'); D.rect(g, -1.75, 0.25, 3.5, 0.22);
    g.fillStyle = ink('#24496b'); D.rect(g, -1.45, 0.45, 2.1, 0.95, 0.42); D.rect(g, 0.55, 0.45, 1.2, 1.55, 0.06);
    g.fillStyle = ink('#3d7aa6'); D.rect(g, -1.4, 0.95, 2.0, 0.16);
    g.fillStyle = ink('#e9dcc2'); D.rect(g, 0.75, 1.42, 0.8, 0.42, 0.05);
    g.fillStyle = ink('#2a2422'); D.rect(g, 0.45, 1.98, 1.4, 0.16); D.rect(g, -1.15, 1.32, 0.38, 0.55); D.rect(g, -1.27, 1.82, 0.62, 0.14);
    g.fillStyle = ink('#c99532'); D.ell(g, -0.25, 1.43, 0.17, 0.12);
    g.fillStyle = ink('#b8402f'); D.rect(g, -1.85, 0.3, 0.22, 0.5);
    g.fillStyle = ink('#2a2422'); for (const x of [-0.95, -0.2]) D.ell(g, x, 0.28, 0.3, 0.3); D.ell(g, 1.15, 0.36, 0.38, 0.38);
    g.fillStyle = ink('#c99532', 'print'); for (const x of [-0.95, -0.2]) D.ell(g, x, 0.28, 0.08, 0.08); D.ell(g, 1.15, 0.36, 0.1, 0.1);
    g.fillStyle = ink('#f6f1e4'); D.ell(g, -0.85, 2.25, 0.36, 0.26); D.ell(g, -0.35, 2.62, 0.3, 0.22); D.ell(g, 0.1, 2.82, 0.22, 0.17);
  }, { w: 4.0, h: 3.1, name: 'token-steam' }),
  cup: () => P2.drawnPiece((g, ink) => { g.fillStyle = ink('#e9dcc2'); D.ell(g, 0, 0.12, 1.15, 0.2); D.rect(g, -1.0, 0, 2.0, 0.14); g.fillStyle = ink('#f3eadb'); D.poly(g, [[-0.8, 1.35], [0.8, 1.35], [0.55, 0.2], [-0.55, 0.2]]); D.ell(g, 0.92, 0.85, 0.3, 0.32); g.fillStyle = ink(C.lavender); D.poly(g, [[-0.74, 1.08], [0.74, 1.08], [0.69, 0.86], [-0.69, 0.86]]); g.fillStyle = ink('#e6d9bf'); D.ell(g, -0.15, 1.75, 0.18, 0.28); D.ell(g, 0.2, 2.1, 0.16, 0.26); D.rect(g, -0.25, 1.3, 0.2, 0.4); D.rect(g, 0.05, 1.3, 0.2, 0.8); }, { w: 2.6, h: 2.5, name: 'token-cup' }),
  sheep: () => P2.drawnPiece((g, ink) => { g.fillStyle = ink('#2d2622'); D.rect(g, -0.6, 0, 0.2, 0.6); D.rect(g, 0.4, 0, 0.2, 0.6); g.fillStyle = ink('#f1e8d6'); D.ell(g, -0.05, 1.0, 0.95, 0.6); g.fillStyle = ink('#fbf5e8'); for (let i = 0; i < 5; i++) D.ell(g, -0.6 + i * 0.28, 1.45 + (i % 2) * 0.08, 0.24, 0.2); g.fillStyle = ink('#2d2622'); D.ell(g, 0.92, 1.2, 0.32, 0.26, -0.4); D.ell(g, 0.82, 1.45, 0.14, 0.08, 0.6); g.fillStyle = ink('#f3e4c8', 'print'); D.ell(g, 1.02, 1.25, 0.05, 0.05); }, { w: 2.6, h: 1.9, name: 'token-sheep' }),
  boat: () => P2.drawnPiece((g, ink) => { g.fillStyle = ink(C.red); D.poly(g, [[-1.05, 0.45], [1.05, 0.45], [0.75, 0], [-0.75, 0]]); g.fillStyle = ink('#f1e4c8'); D.rect(g, -0.9, 0.36, 1.8, 0.09); g.fillStyle = ink('#5a4030'); D.rect(g, -0.05, 0.4, 0.1, 1.9); g.fillStyle = ink('#f6efe0'); D.poly(g, [[0.05, 0.6], [0.05, 2.25], [0.95, 0.65]]); g.fillStyle = ink(C.teal); D.poly(g, [[-0.05, 0.75], [-0.05, 1.9], [-0.7, 0.78]]); g.fillStyle = ink(C.mustard); D.poly(g, [[0.05, 2.25], [0.45, 2.15], [0.05, 2.05]]); }, { w: 2.3, h: 2.35, name: 'token-boat' }),
  tent: () => P2.drawnPiece((g, ink) => { g.fillStyle = ink('#d98a3a'); D.poly(g, [[-1.2, 0], [0, 1.95], [1.2, 0]]); g.fillStyle = ink(P2.shade('#d98a3a', -0.22)); D.poly(g, [[0, 1.95], [1.2, 0], [0.9, 0]]); g.fillStyle = ink('#f0dcb0'); D.poly(g, [[-0.42, 0], [0, 1.0], [0.42, 0]]); g.fillStyle = ink('#5a4030'); D.rect(g, -0.04, 1.85, 0.08, 0.4); g.fillStyle = ink(C.red); D.poly(g, [[0.04, 2.25], [0.5, 2.12], [0.04, 2.0]]); }, { w: 2.6, h: 2.3, name: 'token-tent' }),
  booth: () => P2.drawnPiece((g, ink) => { g.fillStyle = ink(C.red); D.rect(g, -0.62, 0, 1.24, 2.15, 0.06); D.ell(g, 0, 2.15, 0.62, 0.2); g.fillStyle = ink('#3a3f40'); for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) D.rect(g, -0.48 + c * 0.33, 0.5 + r * 0.34, 0.27, 0.26); g.fillStyle = ink('#f1e4c8'); D.rect(g, -0.5, 1.88, 1.0, 0.14); g.fillStyle = ink('#ffd27a', 'print'); D.rect(g, -0.15, 0.84, 0.27, 0.26); }, { w: 1.4, h: 2.4, name: 'token-booth' }),
  lighthouse: () => P2.drawnPiece((g, ink) => { g.fillStyle = ink('#bfb39b'); D.rect(g, -0.8, 0, 1.6, 0.3); g.fillStyle = ink('#f2ebdd'); D.poly(g, [[-0.55, 0.3], [0.55, 0.3], [0.4, 1.8], [-0.4, 1.8]]); g.fillStyle = ink(C.red); D.poly(g, [[-0.5, 0.75], [0.5, 0.75], [0.46, 1.1], [-0.46, 1.1]]); g.fillStyle = ink('#3a3430'); D.rect(g, -0.45, 1.8, 0.9, 0.1); g.fillStyle = ink('#ffd27a'); D.rect(g, -0.3, 1.9, 0.6, 0.4); g.fillStyle = ink(C.red); D.poly(g, [[-0.4, 2.3], [0, 2.65], [0.4, 2.3]]); }, { w: 1.8, h: 2.7, name: 'token-lighthouse' }),
  umbrella: () => P2.drawnPiece((g, ink) => { g.fillStyle = ink('#5a4030'); D.rect(g, -0.06, 0, 0.12, 2.0); D.rect(g, -0.55, 0, 1.1, 0.12); g.fillStyle = ink(C.mustard); D.poly(g, [[-1.25, 1.7], [0, 2.45], [1.25, 1.7]]); g.fillStyle = ink(P2.shade(C.mustard, 0.25)); D.poly(g, [[-0.45, 1.78], [0, 2.45], [0.45, 1.78]]); g.fillStyle = ink('#6b4a32'); D.rect(g, -0.75, 0.62, 1.5, 0.12); D.rect(g, -0.65, 0, 0.1, 0.66); D.rect(g, 0.55, 0, 0.1, 0.66); }, { w: 2.6, h: 2.5, name: 'token-umbrella' }),
  train: () => P2.drawnPiece((g, ink) => { g.fillStyle = ink('#2a2422'); D.rect(g, -1.15, 0, 2.3, 0.25); for (const x of [-0.75, 0, 0.75]) D.ell(g, x, 0.3, 0.27, 0.27); g.fillStyle = ink('#8a2a24'); D.rect(g, -1.2, 0.35, 2.4, 1.0, 0.08); g.fillStyle = ink('#e9dcc2'); D.rect(g, -1.2, 1.3, 2.4, 0.6, 0.08); g.fillStyle = ink('#34474c'); for (let i = 0; i < 4; i++) D.rect(g, -1.05 + i * 0.55, 1.4, 0.4, 0.38); g.fillStyle = ink('#3a3430'); D.rect(g, -1.25, 1.88, 2.5, 0.14); g.fillStyle = ink(C.mustard, 'print'); D.rect(g, -1.2, 0.8, 2.4, 0.06); }, { w: 2.6, h: 2.1, name: 'token-train' }),
  balloon: () => P2.drawnPiece((g, ink) => { g.fillStyle = ink('#6b4a32'); D.rect(g, -0.05, 0, 0.1, 0.5); D.rect(g, -0.45, 0, 0.9, 0.1); g.fillStyle = ink('#a9845a'); D.rect(g, -0.28, 0.45, 0.56, 0.42, 0.05); g.fillStyle = ink('#5a4030'); D.poly(g, [[-0.28, 0.85], [-0.55, 1.35], [-0.47, 1.37], [-0.2, 0.87]]); D.poly(g, [[0.28, 0.85], [0.55, 1.35], [0.47, 1.37], [0.2, 0.87]]); g.fillStyle = ink(C.red); D.ell(g, 0, 2.05, 0.95, 0.95); D.poly(g, [[-0.82, 1.6], [0.82, 1.6], [0.5, 1.25], [-0.5, 1.25]]); g.fillStyle = ink('#f1e4c8'); D.ell(g, 0, 2.05, 0.42, 0.95); g.fillStyle = ink(C.teal); D.ell(g, 0, 2.05, 0.14, 0.95); }, { w: 2.2, h: 3.05, name: 'token-balloon' }),
};
const LANDMARK_ART = {
  'l.balloon': () => P2.drawnPiece((g, ink) => { g.fillStyle = ink('#6b4a32'); D.rect(g, -0.06, 0, 0.12, 2.6); D.rect(g, -0.6, 0, 1.2, 0.15); g.fillStyle = ink('#a9845a'); D.rect(g, -0.55, 2.5, 1.1, 0.8, 0.08); g.fillStyle = ink('#5a4030'); D.poly(g, [[-0.5, 3.25], [-1.25, 4.45], [-1.1, 4.5], [-0.38, 3.28]]); D.poly(g, [[0.5, 3.25], [1.25, 4.45], [1.1, 4.5], [0.38, 3.28]]); g.fillStyle = ink(C.red); D.ell(g, 0, 6.3, 2.2, 2.35); D.poly(g, [[-1.95, 5.3], [1.95, 5.3], [1.1, 4.3], [-1.1, 4.3]]); g.fillStyle = ink('#f1e4c8'); D.ell(g, 0, 6.3, 1.25, 2.35); g.fillStyle = ink(C.mustard); D.ell(g, 0, 6.3, 0.45, 2.35); g.fillStyle = ink(C.teal); D.rect(g, -1.15, 4.3, 2.3, 0.28); }, { w: 4.8, h: 8.8, name: 'landmark-balloon' }),
  'l.bridge': () => P2.drawnPiece((g, ink) => { g.fillStyle = ink('#8a7f70'); D.rect(g, -6.2, 1.5, 12.4, 0.5); g.fillStyle = ink('#4f8fb6'); D.poly(g, [[-6.2, 2.0], [-3.2, 5.2], [-2.9, 5.0], [-5.8, 2.0]]); D.poly(g, [[6.2, 2.0], [3.2, 5.2], [2.9, 5.0], [5.8, 2.0]]); g.fillStyle = ink('#d9c9a4'); for (const x of [-2.6, 2.6]) { D.rect(g, x - 0.75, 0, 1.5, 6.0); D.poly(g, [[x - 0.85, 6.0], [x, 7.4], [x + 0.85, 6.0]]); } g.fillStyle = ink('#4f8fb6'); D.rect(g, -1.85, 4.9, 3.7, 0.4); D.rect(g, -1.85, 5.6, 3.7, 0.3); g.fillStyle = ink('#5d6670'); for (const x of [-2.6, 2.6]) D.poly(g, [[x - 0.6, 6.0], [x, 7.2], [x + 0.6, 6.0]]); g.fillStyle = ink('#3a3430', 'print'); for (const x of [-2.6, 2.6]) { D.rect(g, x - 0.35, 2.6, 0.7, 1.4); D.rect(g, x - 0.2, 4.4, 0.4, 0.8); } }, { w: 12.8, h: 7.6, name: 'landmark-bridge' }),
  'l.monorail': () => P2.drawnPiece((g, ink) => { g.fillStyle = ink('#8a7f70'); D.rect(g, -4.0, 0, 0.5, 3.1); D.rect(g, 3.5, 0, 0.5, 3.1); g.fillStyle = ink('#d9c6a2'); D.rect(g, -2.3, 0, 4.6, 8.6); g.fillStyle = ink('#c4ad85'); D.rect(g, -2.3, 8.3, 4.6, 0.3); g.fillStyle = ink('#3a3430', 'print'); for (let r = 0; r < 6; r++) if (r !== 2) for (let c = 0; c < 4; c++) D.rect(g, -1.9 + c * 1.05, 0.8 + r * 1.25, 0.6, 0.7); g.fillStyle = ink('#2a2422'); D.rect(g, -2.3, 2.9, 4.6, 1.75); g.fillStyle = ink('#b8ab92'); D.rect(g, -4.6, 2.9, 9.2, 0.3); g.fillStyle = ink('#e9e2d2'); D.rect(g, -4.4, 3.2, 8.8, 1.2, 0.3); g.fillStyle = ink(C.teal); D.rect(g, -4.4, 3.25, 8.8, 0.3); g.fillStyle = ink('#3a4448'); for (let i = 0; i < 9; i++) D.rect(g, -4.0 + i * 0.92, 3.7, 0.6, 0.45); }, { w: 9.4, h: 8.8, name: 'landmark-monorail' }),
};
const LANDMARK_AT = { 'l.balloon': { x: 0, z: 0, yaw: 0, cross: true, scale: 1.15 }, 'l.bridge': { x: 17, z: 15, yaw: 90 * Math.PI / 180, scale: 0.95 }, 'l.monorail': { x: 7, z: -8, yaw: Math.PI, scale: 1 } };

// ================================================================================================================
export async function buildWorld({ photos, equip = {}, onProgress = () => {} }) {
  const H = createHarness({
    ground: C.ground, stock: '#f5f0e4', bounds: { x0: -100, x1: 100, z0: -100, z1: 100 },
    view: { pitch: 47, dist: 66, fov: 26, target: [HP - 4, 1.5, HP + 1] }, autoOpen: false, roam: true, crossTurn: 40,
    light: { shadowExtent: 64, distance: 120, leak: '#9a5a30', keyDir: [-0.8, 0.95, 0.55] },
    lens: { haze: '#d8cfbd', hazeStart: 40, hazeEnd: 130, hazeAmount: 0.2, greenDesat: 0.15, tint: [1.0, 0.99, 0.985], saturation: 1.0, exposure: 0.84 },
    moods: {
      ...MOODS,
      dusk: { ...MOODS.dusk, post: { ...MOODS.dusk.post, haze: '#b48a8e' } },
      night: { ...MOODS.night, post: { ...MOODS.night.post, hazeStart: 30, hazeEnd: 110, hazeAmount: 0.6 } },
    },
  });
  const { THREE: T } = H;
  const tick = async (k, label) => { onProgress(k, label); await new Promise((r) => setTimeout(r, 0)); };

  // ---- 1. printed ground: oat washes + the districts' own floors (fields, sea, river, plaza) ----------------------
  await tick(0.05, '铺纸');
  H.printGround(({ g, ppu, X, Z, rnd: r, washes, torn, drifts }) => {
    washes(C.wash);
    // the sea outside the coast side, and the sea in the coast district
    torn([[-HALF - 5, 120], [-HALF - 5.2, -2], [-HALF - 5.5, -30], [-HALF - 6, -120], [-130, -120], [-130, 120]], C.sea);
    torn([[-HALF - 1.2, 120], [-HALF - 1.2, -120], [-HALF - 5.5, -120], [-HALF - 5, 0], [-HALF - 5.5, 120]], '#e2d5b4');
    torn([[-HALF - 4, 110], [-HALF - 4, 2], [-HALF - 9, -30], [-HALF - 12, -110], [-130, -110], [-130, 110]], P2.rgba(C.seaDeep, 0.5), 'rgba(0,0,0,0)');
    // the river past the Chongqing / London side
    const riv = []; for (let z = -120; z <= 120; z += 2) riv.push([HALF + 16 + Math.sin(z * 0.05) * 5, z]);
    torn([...riv.map(([x, z]) => [x - 5, z]), ...riv.slice().reverse().map(([x, z]) => [x + 5, z])], C.river);
    drifts((x, y) => { g.fillStyle = r() < 0.6 ? P2.rgba('#7f8f58', 0.55) : P2.rgba(pick(['#e6aeb9', '#f3e6c8', '#c8a24a']), 0.8); g.beginPath(); g.arc(x, y, 1.4 + r() * 1.2, 0, 7); g.fill(); }, { n: 7000 });
    for (let k = 0; k < 900; k++) {   // ripples on the water
      const z = -110 + r() * 220, sea = r() < 0.55, x = sea ? -HALF - 8 - r() * 80 : HALF + 16 + Math.sin(z * 0.05) * 5 + (r() - 0.5) * 8;
      g.strokeStyle = P2.rgba('#f3ecd8', 0.6); g.lineWidth = 0.1 * ppu; const l = (0.6 + r()) * ppu;
      g.beginPath(); g.moveTo(X(x) - l / 2, Z(z)); g.quadraticCurveTo(X(x), Z(z) - 0.1 * ppu, X(x) + l / 2, Z(z)); g.stroke();
    }
  }, { ppu: 9 });

  // ---- 2. the board: one printed sheet of torn squares laid on the page (its paper is a shop item) ------------------
  await tick(0.12, '印棋盘');
  const B = HALF + 2, PPU = 22, N = Math.round(2 * B * PPU);
  const bc = document.createElement('canvas'); bc.width = bc.height = N;
  const g = bc.getContext('2d');
  const X = (x) => (x + B) * PPU, Z = (z) => (z + B) * PPU;
  let r = P2.rng(5);
  const tornRect = (x0, y0, x1, y1, fill, fringe = 'rgba(255,248,230,0.75)', j = 0.1) => {
    const pts = []; const edge = (ax, ay, bx, by) => { const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 0.25); for (let k = 0; k < n; k++) { const t = k / n; pts.push([ax + (bx - ax) * t + (r() - 0.5) * j, ay + (by - ay) * t + (r() - 0.5) * j]); } };
    edge(x0, y0, x1, y0); edge(x1, y0, x1, y1); edge(x1, y1, x0, y1); edge(x0, y1, x0, y0);
    g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill();
    if (fringe) { g.strokeStyle = fringe; g.lineWidth = 0.12; g.stroke(); }
  };
  function paintBoard(themeId) {
    const th = BOARD_THEMES[themeId] || BOARD_THEMES['b.oat'];
    r = P2.rng(5); const pk = (a) => a[Math.floor(r() * a.length)];
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, N, N);
    g.save(); g.translate(X(0), Z(0)); g.scale(PPU, PPU);
    const quad = (s2, fill) => { const R = INNER; const c = [[R, R], [-R, R], [-R, -R], [R, -R]]; const a2 = c[s2], b2 = c[(s2 + 1) % 4]; g.beginPath(); g.moveTo(0, 0); g.lineTo(a2[0], a2[1]); g.lineTo(b2[0], b2[1]); g.closePath(); g.fillStyle = fill; g.fill(); };
    tornRect(-HALF - 0.6, -HALF - 0.6, HALF + 0.6, HALF + 0.6, th.sheet);
    th.quads.forEach((q, k) => quad(k, q));
    for (let k = 0; k < 7; k++) { const x = -18 + k * 6 + (r() - 0.5) * 2, z = 12 + (r() - 0.5) * 8; g.save(); g.translate(x, z); g.rotate((r() - 0.5) * 0.4); tornRect(-2.6, -3.5, 2.6, 3.5, pk(th.fields)); g.strokeStyle = 'rgba(90,80,40,0.25)'; g.lineWidth = 0.12; for (let y = -3; y < 3.4; y += 0.6) { g.beginPath(); g.moveTo(-2.3, y); g.lineTo(2.3, y + 0.15); g.stroke(); } g.restore(); }
    g.beginPath(); for (let k = 0; k <= 24; k++) { const t = k / 24, z = 22 - t * 20, x = -26 + Math.sin(t * 3.1) * 4 - 6 * Math.sin(t * Math.PI); k ? g.lineTo(x, z) : g.moveTo(x, z); } g.lineTo(-29, 2); g.lineTo(-29, 22); g.closePath(); g.fillStyle = th.sea; g.fill();
    tornRect(-27, -20, -17, -6, th.seaDeep); tornRect(-26, -19, -18, -7, th.sea, null);
    g.beginPath(); for (let k = 0; k <= 20; k++) { const z = -26 + k * 1.3; k ? g.lineTo(20 + Math.sin(z * 0.2) * 2, z) : g.moveTo(20, z); } for (let k = 20; k >= 0; k--) { const z = -26 + k * 1.3; g.lineTo(26 + Math.sin(z * 0.2) * 2, z); } g.closePath(); g.fillStyle = th.river; g.fill();
    tornRect(8, 6, 22, 20, th.plaza);
    g.strokeStyle = 'rgba(120,100,70,0.22)'; g.lineWidth = 0.08; for (let x = 8.5; x < 22; x += 1.2) { g.beginPath(); g.moveTo(x, 6.3); g.lineTo(x, 19.7); g.stroke(); }
    g.lineWidth = 3.4; g.strokeStyle = th.lane; g.strokeRect(-INNER + 2.4, -INNER + 2.4, 2 * (INNER - 2.4), 2 * (INNER - 2.4));
    g.setLineDash([0.6, 0.5]); g.lineWidth = 0.1; g.strokeStyle = P2.rgba(th.ink, 0.35); g.strokeRect(-INNER + 2.4, -INNER + 2.4, 2 * (INNER - 2.4), 2 * (INNER - 2.4)); g.setLineDash([]);
    for (let i = 0; i < 40; i++) {
      const G = tileGeo(i), t = TILES[i];
      g.save(); g.translate(G.c[0], G.c[1]); g.rotate(-G.yaw * DEG);
      const w = G.corner ? TD : TW, d = TD;
      tornRect(-w / 2 + 0.12, -d / 2 + 0.12, w / 2 - 0.12, d / 2 - 0.12, th.tiles[i % 2]);
      const band = tileBand(t);
      if (t.type !== 'go' && !G.corner) {
        tornRect(-w / 2 + 0.35, d / 2 - 2.0, w / 2 - 0.35, d / 2 - 0.35, band, 'rgba(255,246,226,0.6)', 0.08);
        g.fillStyle = P2.rgba('#fff6e2', 0.35); for (let k = 0; k < 9; k++) { g.beginPath(); g.arc(-w / 2 + 0.9 + k * (w - 1.8) / 8, d / 2 - 1.75, 0.09, 0, 7); g.fill(); }
        g.fillStyle = P2.rgba(th.ink, 0.8); g.font = `600 0.62px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
        const lab = t.price ? (th.cur || '¥') + t.price : t.amount ? '付 ' + t.amount : '';
        if (lab) g.fillText(lab, 0, d / 2 - 2.6);
      }
      if (G.corner) {
        g.fillStyle = P2.rgba(th.ink, 0.78); g.font = `700 0.95px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(t.name, 0, 3.6);
        if (i === 0) { g.strokeStyle = P2.rgba(C.red, 0.85); g.lineWidth = 0.32; g.beginPath(); g.moveTo(2.6, 2.4); g.lineTo(-2.6, 2.4); g.stroke(); g.fillStyle = P2.rgba(C.red, 0.9); g.beginPath(); g.moveTo(-3.2, 2.4); g.lineTo(-2.3, 1.85); g.lineTo(-2.3, 2.95); g.fill(); }
        if (i === 10) { g.strokeStyle = P2.rgba(th.ink, 0.6); g.lineWidth = 0.14; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(-3.6 + k * 0.6, -4.3); g.lineTo(-3.6 + k * 0.6, -1.1); g.stroke(); } }
      }
      g.restore();
    }
    g.restore();
    g.globalCompositeOperation = 'multiply'; g.fillStyle = g.createPattern(H.paper.sheet, 'repeat'); g.fillRect(0, 0, N, N); g.globalCompositeOperation = 'source-over';
  }
  let boardTheme = equip.board || 'b.oat';
  paintBoard(boardTheme);
  const btex = new T.CanvasTexture(bc); btex.colorSpace = T.SRGBColorSpace; btex.anisotropy = H.renderer.capabilities.getMaxAnisotropy();
  const bmat = paperMaterial({ map: btex, normalMap: H.paper.normalMap.clone(), normalScale: 0.8 });
  bmat.normalMap.repeat.set(2 * B / 5, 2 * B / 5); bmat.normalMap.needsUpdate = true;
  const boardMesh = new T.Mesh(new T.PlaneGeometry(2 * B, 2 * B), bmat);
  boardMesh.rotation.x = -Math.PI / 2; boardMesh.position.y = 0.006; boardMesh.receiveShadow = true; H.scene.add(boardMesh);
  const edgeMat = paperMaterial({ color: (BOARD_THEMES[boardTheme] || BOARD_THEMES['b.oat']).edge });
  const edge = new T.Mesh(new T.BoxGeometry(2 * HALF + 1.4, 0.05, 2 * HALF + 1.4), edgeMat);
  edge.position.y = -0.02; edge.receiveShadow = true; H.scene.add(edge);

  // ---- 3. the photo cards, one per square (the frame is a shop item) ------------------------------------------------
  await tick(0.2, '冲印照片卡');
  const cards = [], cardMeshes = [], CARD_RES = 2;
  let frameId = equip.frame || 'f.cream';
  // per-match overrides from the players' cards: { photo, name, gem: rarity colour, label: 'SR', by: seat colour }
  let over = [];
  const keyOf = (i) => JSON.stringify(over[i] || null);
  const printed = [];
  const cardSpec = (i, frame) => {
    const t = TILES[i], G = tileGeo(i), w = G.corner ? 7.0 : 5.2, h = G.corner ? 8.2 : 6.6, o = over[i];
    const img = (o && photos[o.photo]) || photos[t.photo];
    const base = photoPaint(img, { band: tileBand(t), title: fitText(o?.name || t.name, 8), sub: t.sub, foot: t.price ? (BOARD_THEMES[boardTheme]?.cur || '¥') + t.price : '', frame });
    const paint = !o || (!o.gem && !o.by) ? base : (P) => {
      base(P);
      const { box } = P, r = box.w * 0.11, x = box.x0 + r * 1.35, y = box.h * 0.2 + r * 0.9;
      if (o.by) P.layer((g) => { g.beginPath(); g.moveTo(box.x1 - r * 2.6, box.y1); g.lineTo(box.x1, box.y1); g.lineTo(box.x1, box.y1 - r * 2.6); g.closePath(); g.fill(); }, o.by, { depth: 0.6, lip: 0.3 });
      if (o.gem) {
        P.layer((g) => { g.beginPath(); g.moveTo(x, y + r); g.lineTo(x + r * 0.9, y); g.lineTo(x, y - r); g.lineTo(x - r * 0.9, y); g.closePath(); g.fill(); }, o.gem, { depth: 0.9, lip: 0.4, shade: 0.3 });
        P.text(o.label || '', x + r * 1.15, y - r * 0.38, { size: r * 1.05, color: P2.shade(o.gem, -0.35), weight: 900, align: 'left', font: SERIF });
      }
    };
    return { pts: cardOutline(frame, w, h, i), paint };
  };
  for (let i = 0; i < 40; i++) {
    const G = tileGeo(i), { pts, paint } = cardSpec(i, frameId);
    const [x, z] = G.corner ? at(G, 0, -1.6) : at(G, 0, -TD / 2 + 1.5);
    const h0 = H.popup(pts, paint, { x, z, yaw: G.yaw * DEG, res: CARD_RES, edge: 0.07 });
    h0.tile = i; h0.group.userData.tile = i; cards[i] = h0; printed[i] = keyOf(i);
    h0.group.traverse((o) => { if (o.isMesh) { o.userData.tile = i; cardMeshes.push(o); } });
    if (i % 5 === 4) await tick(0.2 + 0.25 * i / 40, '冲印照片卡');
  }
  function reprintOne(i) {
    const h0 = cards[i], old = h0.pivot.children[0], { pts, paint } = cardSpec(i, frameId);
    const card = makeCard(pts, { paint, paper: H.paper, seed: 900 + i, thickness: 0.08, edgeWidth: 0.07, pxPerUnit: 40 * CARD_RES, effects: 1 });
    for (let k = cardMeshes.length - 1; k >= 0; k--) if (cardMeshes[k].userData.tile === i) cardMeshes.splice(k, 1);
    card.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.tile = i; cardMeshes.push(o); } });
    h0.pivot.remove(old); h0.pivot.add(card); printed[i] = keyOf(i);
    old.traverse((o) => { if (o.isMesh) { o.geometry?.dispose(); [].concat(o.material).forEach((m) => { m.map?.dispose(); m.dispose?.(); }); } });
  }
  async function reprintCards(frame) {
    if (frame === frameId) return; frameId = frame;
    for (let i = 0; i < 40; i++) { reprintOne(i); if (i % 4 === 3) await new Promise((res) => setTimeout(res, 0)); }
  }
  async function setBoard(list = [], frame = null) {   // only the squares whose print changed are reprinted (all, on a new frame)
    over = list; let n = 0; const all = !!frame && frame !== frameId; if (frame) frameId = frame;
    for (let i = 0; i < 40; i++) if (all || printed[i] !== keyOf(i)) { reprintOne(i); if (++n % 3 === 0) await new Promise((res) => setTimeout(res, 0)); }
    return n;
  }

  // ---- 4. the districts behind each side ----------------------------------------------------------------------------
  await tick(0.47, '搭街区');
  rnd = P2.rng(41);
  const res = 0.7;
  const pop = (pts, paint, o) => H.popup(pts, paint, { res, ...o });
  const stamp = (pts, paint, o = {}) => H.printed(pts, paint, { res: 0.8, ...o });
  // stamped prints shared by many cards (forest of few prints, varied in scale and turn)
  const treePrints = [0, 1, 2, 3, 4].map((k) => { const h = 7 + k * 0.5, pts = SHAPES.tree(h); return { pts, m: stamp(pts, leafPaint(C.leaf[k % 4], k % 2 ? '#c9a24a' : '#b96a4a'), { cross: true }) }; });
  const blossomPrints = [0, 1, 2].map((k) => { const h = 6.5 + k * 0.6, pts = SHAPES.tree(h); return { pts, m: stamp(pts, leafPaint(C.blossom[k], '#f6e6e6'), { cross: true }) }; });
  const pinePrints = [0, 1, 2].map((k) => { const h = 8 + k, pts = SHAPES.pine(h); return { pts, m: stamp(pts, pinePaint(C.pine[k % 2]), { cross: true }) }; });
  const bushPrints = [0, 1, 2, 3].map((k) => { const pts = SHAPES.mound(4 + k * 0.4, 1.8 + k * 0.2); return { pts, m: stamp(pts, bushPaint(pick(['#6f8c5c', '#7f9461', '#5f7c58', '#8a9a5e']), k % 2 ? ['#e6aeb9', '#f3e6c8'] : null)) }; });
  const lavPrints = [0, 1].map((k) => { const pts = SHAPES.mound(4, 1.3, 9, 0.25); return { pts, m: stamp(pts, bushPaint('#6f8c5c', [C.lavender, '#a896cc', '#f3e6c8'])) }; });
  const propPrint = (name, ...a) => { const [pts, paint] = PROPS[name](...a); return { pts, m: stamp(pts, paint, { cross: name === 'umbrella' || name === 'tent' }) }; };
  const P_ = { sheep: propPrint('sheep'), umbrella: propPrint('umbrella'), lamp: propPrint('lamp'), boat: propPrint('boat'), bus: propPrint('bus'), booth: propPrint('booth'), fence: propPrint('fence'), tent: propPrint('tent') };
  const put = (pr, x, z, o = {}) => pop(pr.pts, null, { materials: pr.m, x, z, ...o });
  const tree = (x, z, s = 1) => put(pick(treePrints), x, z, { cross: true, scale: s * between(0.85, 1.1), sway: 0.5 });
  const blossom = (x, z, s = 1) => put(pick(blossomPrints), x, z, { cross: true, scale: s * between(0.85, 1.1), sway: 0.5 });
  const pine = (x, z, s = 1) => put(pick(pinePrints), x, z, { cross: true, scale: s * between(0.8, 1.15), sway: 0.4 });
  const bush = (x, z, yaw, s = 1) => put(pick(bushPrints), x, z, { yaw, scale: s * between(0.8, 1.1), sway: 0.3 });
  const facing = (x, z) => { const s = Math.abs(x) > Math.abs(z) ? (x > 0 ? 3 : 1) : (z > 0 ? 0 : 2); return -90 * s * DEG; };
  const pal = (x, z) => facing(x, z) + (rnd() - 0.5) * 0.4;
  const cottage = (x, z, yaw, roof = C.slate, wall = C.wall) => H.popup(null, null, { node: boxFold({ w: 3.6, d: 2.8, wallH: 2.4, roofH: 1.7, paper: H.paper, seed: Math.floor(rnd() * 999), paints: { front: wallPaint(wall, { win: '#ffd27a', door: true, cols: 2, rows: 1 }), gable: wallPaint(wall, { win: '#ffd27a', cols: 1, rows: 1 }), roof: roofPaint(roof) }, print: H.cardOpts(x, z, 1, null, res) }), x, z, yaw, height: 4.1, level: true });
  const block = (x, z, yaw, { w = 3.2, d = 3.2, h = 10, wall = C.concrete, roof = 'flat', roofH = 1.5, brick = false, band = null, cols = 3, rows = 6, roofCol = C.slate } = {}) => {
    const node = prismFold([[-w / 2, 0], [w / 2, 0], [w / 2, -d], [-w / 2, -d]], { h, roof, roofH, paper: H.paper, seed: Math.floor(rnd() * 999), paints: { wall: wallPaint(wall, { win: '#ffd27a', brick, band, cols, rows }), roof: plainPaint(roofCol, 'scallop') }, print: H.cardOpts(x, z, 1, null, res) });
    const hh = H.popup(null, null, { node, x, z, yaw, height: h, level: true }); H.glowing(hh.group); return hh;
  };
  const stackHills = (x, z, yaw, col, n = 3, w = 9, h = 4.5) => { for (let k = 0; k < n; k++) pop(P2.roughen(SHAPES.peak(w * (1 - k * 0.12), h * (1 - k * 0.2), (k % 2 ? 0.1 : -0.08)), rnd), plainPaint(P2.shade(col, -0.12 + k * 0.1), 'leaf'), { x: x + Math.sin(yaw) * k * 0.7, z: z + Math.cos(yaw) * k * 0.7, yaw, sway: 0 }); };

  const occ = [], pop0 = H.popup;
  H.popup = (pts, paint, o = {}) => { const bb = pts ? P2.bbox(pts) : { w: 3 }; occ.push([o.x ?? 0, o.z ?? 0, Math.max(1.4, bb.w * (o.scale ?? 1) * 0.42)]); return pop0(pts, paint, o); };
  const free = (x, z, r) => occ.every(([ox, oz, or]) => Math.hypot(x - ox, z - oz) > r + or);
  // side 0: country roads and spring villages (z > 0)
  for (const [x, z] of [[-12, 20], [-4, 21], [6, 19], [-18, 14]]) cottage(x, z, pal(x, z), pick([C.slate, C.red, '#7a5a48']));
  for (const [x, z] of [[-16, 21], [-8, 17], [1, 21], [10, 22], [-20, 18], [14, 16], [-2, 15]]) blossom(x, z);
  for (const [x, z] of [[18, 20], [12, 13], [4, 13], [-11, 12], [20, 13], [-6, 9]]) tree(x, z);
  for (const [x, z] of [[8, 16], [-6, 18.5], [2, 17.5], [16, 17]]) bush(x, z, pal(x, z));
  for (const [x, z] of [[-1, 11], [6, 11], [9, 9.5]]) put(P_.sheep, x, z, { yaw: pal(x, z) + 0.4 });
  for (const [x, z] of [[-14, 9], [15, 9]]) put(P_.fence, x, z, { yaw: pal(x, z) });
  stackHills(0, 6, 0, '#9aa56c', 3, 12, 4);
  // side 1: the chalk coast (south) and Liverpool's docks (north) (x < 0)
  for (let k = 0; k < 4; k++) pop(P2.roughen(SHAPES.peak(10 - k, 5.6 - k * 0.9, 0.25), rnd), (P) => { const { box } = P; P.gradient(P2.shade(C.chalk, 0.04), P2.shade(C.chalk, -0.12), 0.15); P.marks('hatch', { color: P2.shade(C.chalk, -0.3), alpha: 0.3, size: 0.04, angle: 1.3 }); P.layer((g) => { g.save(); P2.tracePath(g, P.pts); g.clip(); g.fillRect(box.x0, box.h * 0.8, box.w, box.h); g.restore(); }, C.turf, { depth: 0.7 }); P.innerShade('#4a4030', { alpha: 0.3, blurPx: 9 }); }, { x: -20 + k * 0.8, z: 17 - k * 3.2, yaw: -90 * DEG + 0.25, sway: 0 });
  { const lx = -16, lz = 9, node = prismFold(P2.shape.ngon(10, 1.25), { h: 7, roof: 'pyramid', roofH: 1.8, center: true, paper: H.paper, seed: 77, paints: { wall: wallPaint('#f2ebdd', { band: C.red, win: '#ffd27a', cols: 2, rows: 1 }), roof: plainPaint(C.red) }, print: H.cardOpts(lx, lz, 1, null, res) }); const hh = H.popup(null, null, { node, x: lx, z: lz, yaw: -90 * DEG, height: 8.8, level: true }); H.glowing(hh.group); H.lamp(lx, 7.6, lz, 1.2, 14); }
  for (const [x, z] of [[-22, 6], [-21, 14], [-12, 4]]) put(P_.boat, x, z, { yaw: -90 * DEG + (rnd() - 0.5) * 0.5 });
  for (const [x, z] of [[-12, 13], [-10, 18], [-14, 20]]) bush(x, z, pal(x, z));
  for (const [x, z, h] of [[-15, -5, 5], [-13, -10.5, 5.5], [-15, -16, 4.6]]) block(x, z, -90 * DEG, { w: 4.6, d: 3.4, h, wall: C.brick, brick: true, cols: 4, rows: 2, roof: 'flat' });
  { const [pts, paint] = PROPS.wheel(); pop(pts, paint, { x: -19, z: -24, yaw: -90 * DEG + 0.35, res: 0.8, holes: WHEEL_HOLES }); }
  for (const [x, z] of [[-17, -1], [-17, -8], [-17, -13.5], [-16, -20]]) put(P_.lamp, x, z, { yaw: -90 * DEG });
  put(P_.bus, -10, -2, { yaw: -90 * DEG + 0.2 });
  for (const [x, z] of [[-9, -12], [-8, -20], [-10, -6.5]]) tree(x, z, 0.9);
  // side 2: the valley path (west) and Chongqing's monorail towers (east) (z < 0)
  for (const [x, z] of [[-20, -21], [-14, -22], [-8, -21], [-17, -15], [-4, -18], [-11, -14], [-22, -11]]) pine(x, z);
  for (const [x, z] of [[-12, -18], [-6, -13]]) put(P_.tent, x, z, { cross: 'quarter', angle: 110 });
  for (const [x, z] of [[-16, -12], [-2, -14], [-8, -9]]) put(pick(lavPrints), x, z, { yaw: pal(x, z) });
  { const px = -3, pz = -22, node = prismFold(P2.shape.ngon(8, 1.9), { h: 2.4, roof: 'pyramid', roofH: 2.2, center: true, paper: H.paper, seed: 91, paints: { wall: wallPaint('#efe6d0', { cols: 2, rows: 1, win: '#ffd27a' }), roof: plainPaint('#5f8f8a', 'scallop') }, print: H.cardOpts(px, pz, 1, null, res) }); H.popup(null, null, { node, x: px, z: pz, yaw: 180 * DEG, height: 4.6, level: true }); }
  for (const [x, z, h, wall] of [[6, -22, 13, '#dccaa4'], [11, -21, 15, '#e4d6b8'], [16, -22, 12, '#cbb594'], [21, -18, 10, '#d9c6a2'], [8, -15, 9, '#e8dcc0'], [18, -12, 8, '#d3c09c']]) block(x, z, 180 * DEG + (rnd() - 0.5) * 0.2, { h, wall, w: 3.4, d: 3, cols: 3, rows: Math.round(h / 1.6), band: rnd() < 0.5 ? C.mustard : null });
  { const [pts, paint] = PROPS.train(); pop(pts, paint, { x: 13, z: -16, yaw: 180 * DEG, res: 0.8 }); }
  for (const [x, z] of [[3, -12], [23, -24], [4, -18]]) tree(x, z, 0.9);
  stackHills(-10, -25, 180 * DEG, '#7f9461', 3, 14, 5.5);
  // side 3: the Jialing river front (north) and London (south) (x > 0)
  for (const [x, z] of [[17, -8], [15, -4], [18, -1]]) put(P_.umbrella, x, z, { cross: true });
  for (const [x, z, h] of [[24, -12, 11], [23, -6, 9]]) block(x, z, 90 * DEG, { h, wall: '#e2d2b2', cols: 3, rows: Math.round(h / 1.6) });
  { const cx = 15, cz = 12, node = prismFold([[-1.4, 0], [1.4, 0], [1.4, -2.8], [-1.4, -2.8]], { h: 12, roof: 'pyramid', roofH: 3.2, paper: H.paper, seed: 55, paints: { wall: (P) => { const { box } = P; wallPaint('#d9c79f', { cols: 2, rows: 5, win: '#ffd27a' })(P); P.layer((g) => { g.beginPath(); g.arc(0, box.h * 0.83, box.w * 0.34, 0, 7); g.fill(); }, '#f4ead2', { depth: 0.8 }); P.draw((g) => { g.strokeStyle = C.ink; g.lineWidth = box.w * 0.04; g.beginPath(); g.moveTo(0, box.h * 0.83); g.lineTo(0, box.h * 0.83 + box.w * 0.24); g.moveTo(0, box.h * 0.83); g.lineTo(box.w * 0.17, box.h * 0.83); g.stroke(); }); }, roof: plainPaint('#3e5a5a', 'scallop') }, print: H.cardOpts(cx, cz, 1, null, res) }); const hh = H.popup(null, null, { node, x: cx, z: cz, yaw: 90 * DEG, height: 15, level: true }); H.glowing(hh.group); }
  { const [pts, paint] = PROPS.wheel(); pop(pts, paint, { x: 22, z: 20, yaw: 90 * DEG - 0.3, res: 0.8, holes: WHEEL_HOLES }); }
  for (const [x, z] of [[12, 5], [11, 17]]) put(P_.booth, x, z, { yaw: 90 * DEG });
  put(P_.bus, 13, 8.5, { yaw: 90 * DEG - 0.15 });
  for (const [x, z] of [[19, 7], [9, 20], [20, 2]]) tree(x, z, 0.95);
  for (const [x, z] of [[12, -10], [10, -3]]) bush(x, z, pal(x, z));

  for (const L of Object.values(LANDMARK_AT)) occ.push([L.x, L.z, 4.2]);
  // fill: groups of different small pieces in every gap of the districts (each side its own kinds)
  for (let gx = -21; gx <= 21; gx += 3.4) for (let gz = -21; gz <= 21; gz += 3.4) {
    const x = gx + (rnd() - 0.5) * 2, z = gz + (rnd() - 0.5) * 2;
    if (Math.max(Math.abs(x), Math.abs(z)) > 22 || !free(x, z, 1.3) || rnd() < 0.2) continue;
    const s = Math.abs(x) > Math.abs(z) ? (x > 0 ? 3 : 1) : (z > 0 ? 0 : 2), yaw = -90 * s * DEG + (rnd() - 0.5) * 0.4, q = rnd();
    if (s === 1 && x < -17 && z > 0) continue;                       // the bay
    if (s === 3 && x > 18 && z < -2) continue;                        // the river
    if (s === 0) { if (q < 0.3) blossom(x, z, 0.8); else if (q < 0.55) bush(x, z, yaw); else if (q < 0.7) put(P_.sheep, x, z, { yaw }); else if (q < 0.85) put(pick(bushPrints), x, z, { yaw, scale: 0.75 }); else tree(x, z, 0.8); }
    else if (s === 1) { if (z > 0) { if (q < 0.45) bush(x, z, yaw, 0.8); else if (q < 0.7) tree(x, z, 0.75); else put(P_.fence, x, z, { yaw }); } else { if (q < 0.35) put(P_.lamp, x, z, { yaw }); else if (q < 0.6) bush(x, z, yaw, 0.8); else if (q < 0.8) tree(x, z, 0.8); else block(x, z, yaw, { w: 3, d: 2.6, h: 3.5, wall: C.brick, brick: true, cols: 3, rows: 2 }); } }
    else if (s === 2) { if (x < 0) { if (q < 0.45) pine(x, z, 0.75); else if (q < 0.7) put(pick(lavPrints), x, z, { yaw }); else if (q < 0.85) bush(x, z, yaw, 0.8); else put(P_.tent, x, z, { cross: 'quarter', angle: 110, scale: 0.9 }); } else { if (q < 0.5) block(x, z, yaw + (rnd() - 0.5) * 0.3, { h: between(6, 11), wall: pick(['#dccaa4', '#e4d6b8', '#cbb594', '#d9c6a2']), w: 2.8, d: 2.6, cols: 2, rows: 5, band: rnd() < 0.4 ? C.mustard : null }); else if (q < 0.75) tree(x, z, 0.75); else put(P_.umbrella, x, z, { cross: true, scale: 0.9 }); } }
    else { if (z < 0) { if (q < 0.4) put(P_.umbrella, x, z, { cross: true, scale: 0.9 }); else if (q < 0.7) tree(x, z, 0.8); else bush(x, z, yaw, 0.8); } else { if (q < 0.3) put(P_.booth, x, z, { yaw }); else if (q < 0.65) tree(x, z, 0.8); else if (q < 0.85) put(P_.lamp, x, z, { yaw }); else bush(x, z, yaw, 0.8); } }
  }
  H.popup = pop0;

  // ---- 5. the foreground ring outside the track (blurred by the lens; low near the board, trees further out) -------
  await tick(0.62, '种花草');
  const RING = [];
  for (let s = 0; s < 4; s++) for (let k = 0; k < 14; k++) {
    const t = -HALF - 6 + k * (2 * HALF + 12) / 13 + (rnd() - 0.5) * 3, d = HALF + between(2.5, 5);
    const S = SIDES[s], x = S.out[0] * d + S.out[1] * 0 + (S.out[0] ? 0 : t), z = S.out[1] * d + (S.out[1] ? 0 : t);
    RING.push([x, z, s, 'low']);
    if (k % 2 === 0) { const d2 = HALF + between(8, 12); RING.push([S.out[0] ? S.out[0] * d2 : t + 2, S.out[1] ? S.out[1] * d2 : t + 2, s, 'tall']); }
  }
  for (const [x, z, s, kind] of RING) {
    if (s === 1) { if (kind === 'tall') put(P_.boat, x - 4 - rnd() * 6, z, { yaw: -90 * DEG + (rnd() - 0.5), scale: between(1, 1.4) }); else if (rnd() < 0.6) pop(SHAPES.mound(between(2, 3.4), between(1, 1.6), 4, 0.12), plainPaint(pick(['#9c968a', '#b2aa98', '#8d8a80']), 'hatch'), { x: x - 1.5, z, yaw: -90 * DEG + (rnd() - 0.5) * 0.5 }); else put(P_.boat, x - 5, z + 2, { yaw: -90 * DEG + (rnd() - 0.5) }); continue; }   // the coast side looks out over the sea
    const yaw = -90 * s * DEG + (rnd() - 0.5) * 0.4;
    if (kind === 'tall') (s === 2 ? pine : s === 0 ? blossom : tree)(x, z, 1.1);
    else if (rnd() < 0.55) bush(x, z, yaw, 0.9); else if (rnd() < 0.5) put(s === 2 ? pick(lavPrints) : pick(bushPrints), x, z, { yaw, scale: 0.8 }); else put(P_.fence, x, z, { yaw });
  }

  // ---- 6. life: the weather is a shop item (petals, snow, leaves, fireflies); gulls fly over every one --------------
  const lifeBox = { w: 60, d: 50, h: 9 }, WEATHER = {};
  const mkLife = (id, seed, fn) => { const L = createLife({ scene: H.scene, camera: H.camera, heroHeight: 3.6, seed, box: lifeBox }); fn(L); L.group.visible = false; WEATHER[id] = L; };
  mkLife('w.petals', 9, (L) => L.fallers({ count: 46, cut: 'petal', colors: ['#e6aeb9', '#f3e2e2', '#d98ea0'], size: [0.12, 0.2] }));
  mkLife('w.snow', 11, (L) => L.fallers({ count: 110, cut: 'flake', colors: ['#f7f4ee', '#eef1f6', '#e6ebf2'], size: [0.1, 0.17], fall: [0.45, 0.8] }));
  mkLife('w.leaves', 13, (L) => L.fallers({ count: 46, cut: 'leaf', colors: ['#d9822b', '#c8552a', '#d9a03a', '#a8642e'], size: [0.16, 0.26] }));
  mkLife('w.fireflies', 15, (L) => L.motes({ count: 60, colors: ['#ffd27a', '#ffe9a8'], glow: 1, size: [0.05, 0.08], height: [0.3, 2.8], near: 16 }));
  const gulls = createLife({ scene: H.scene, camera: H.camera, heroHeight: 3.6, seed: 21, box: lifeBox }); gulls.flock({ size: 5, every: 24, colors: ['#f4ecdc', '#e9e2d4'] });
  let weather = WEATHER[equip.weather] ? equip.weather : 'w.petals'; WEATHER[weather].group.visible = true;
  H.onStep((t, dt) => { WEATHER[weather].update(dt, H.target); gulls.update(dt, H.target); });
  H.onRestart(() => { WEATHER[weather].reset(H.target); gulls.reset(H.target); });
  function setWeather(id) { if (!WEATHER[id] || id === weather) return; WEATHER[weather].group.visible = false; weather = id; WEATHER[id].reset(H.target); WEATHER[id].group.visible = true; }
  // landmarks: pop-up pieces placed on spots kept free in the districts
  const marks = {};
  const later0 = (sec, fn) => { let left = sec; const hook = (t, dt) => { left -= dt; if (left <= 0) { H.stepHooks.splice(H.stepHooks.indexOf(hook), 1); fn(); } }; H.onStep(hook); };
  function setLandmarks(ids = [], animate = true) {
    for (const id of Object.keys(LANDMARK_ART)) {
      const want2 = ids.includes(id);
      if (want2 && !marks[id]) {
        const [pts, paint] = LANDMARK_ART[id](), L = LANDMARK_AT[id];
        const h = H.popup(pts, paint, { x: L.x, z: L.z, yaw: L.yaw, cross: L.cross || false, scale: L.scale, res: 0.9, sway: id === 'l.balloon' ? 0.8 : 0 });
        if (animate && started) H.fold(h, true, 0.15); else if (started) h.reset(1);
        marks[id] = h;
      } else if (!want2 && marks[id]) {
        const h = marks[id]; marks[id] = null; h.set(0, 0); later0(1.4, () => { H.scene.remove(h.group); H.hinges.splice(H.hinges.indexOf(h), 1); });
      }
    }
  }
  let started = false;
  setLandmarks(equip.landmarks || []);

  // ---- 7. tokens, houses, pennants (made at run time) ---------------------------------------------------------------
  await tick(0.8, '做棋子');
  const tokens = [], TRAIN_SLOT = 6;
  const tokenSpot = (tile, slot) => {
    if (slot === TRAIN_SLOT) { const G = tileGeo(tile); if (G.corner) return at(G, 0, -0.6); return at(G, 0, -1.25); }   // the train rides the outer rim
    const G = tileGeo(tile), a = [-1.35, 1.35, -1.35, 1.35][slot], o = [0.4, 0.4, 2.2, 2.2][slot];
    if (G.corner) { const p = [[-1.6, 1.2], [1.6, 1.2], [-1.6, 3.2], [1.6, 3.2]][slot]; const pa = [-G.out[1], G.out[0]]; return [G.c[0] + pa[0] * p[0] + G.out[0] * p[1], G.c[1] + pa[1] * p[0] + G.out[1] * p[1]]; }
    return at(G, a, o);
  };
  function addToken(slot, kind, color) {
    const [pts, paint] = TOKEN_ART[kind]();
    const fig = crossCard(pts, { paint, paper: H.paper, seed: 500 + slot * 7, thickness: 0.08, edgeWidth: 0.06, pxPerUnit: 70, effects: 1, angle: 90 });
    fig.scale.setScalar(slot === TRAIN_SLOT ? 1.35 : 1.05);
    const fh = hinge(fig, { open: 0, size: 0.25 }); fh.set(1, 0.4 + slot * 0.25);
    const grp = new T.Group();
    const tab = makeCard(P2.shape.ngon(18, 1.05), { paint: (P) => { P.fill(color); P.layer(P2.shape.ngon(18, 0.72), P2.shade(color, 0.22), { depth: 0.5 }); P.innerShade('#2a1608', { alpha: 0.3 }); }, paper: H.paper, thickness: 0.07, pxPerUnit: 60, seed: 300 + slot });
    tab.rotation.x = -Math.PI / 2; tab.position.y = 0.03; tab.castShadow = true;
    const pivot = new T.Group(); pivot.add(fh.group); fh.group.position.set(0, 0.08, 0);
    grp.add(tab, pivot); H.scene.add(grp);
    const tk = { slot, grp, pivot, fig, fh, tile: 0, yaw: 0, hop: null, queue: [], lean: 0 };
    const [x, z] = tokenSpot(0, slot); grp.position.set(x, 0, z); grp.rotation.y = tileGeo(0).yaw * DEG + 0.5;
    tokens[slot] = tk; return tk;
  }
  function moveToken(slot, path, { speed = 1, glide = false } = {}) {   // path: tile indices to hop through, in order
    const tk = tokens[slot];
    return new Promise((resolve) => { tk.queue.push(...path.map((tile) => ({ tile, speed, glide }))); tk.done = resolve; if (!path.length) resolve(); });
  }
  // ---- the S1 steam train: a neutral token that glides along the rim, puffing
  function addTrain(tile) { addToken(TRAIN_SLOT, 'steam', '#24496b'); placeToken(TRAIN_SLOT, tile); }
  const moveTrain = (path) => (tokens[TRAIN_SLOT] ? moveToken(TRAIN_SLOT, path, { speed: 2.2, glide: true }) : Promise.resolve());
  const placeTrain = (tile) => (tokens[TRAIN_SLOT] ? placeToken(TRAIN_SLOT, tile) : Promise.resolve());
  const hasTrain = () => !!tokens[TRAIN_SLOT];
  function placeToken(slot, tile) { const tk = tokens[slot], [x, z] = tokenSpot(tile, slot); tk.grp.position.set(x, 0, z); tk.tile = tile; tk.grp.rotation.y = tileGeo(tile).yaw * DEG + 0.5; tk.yawTo = null; return Promise.resolve(); }
  function jumpToken(slot, tile) {                        // straight there in one long hop (go to darkroom, cards)
    const tk = tokens[slot];
    return new Promise((resolve) => { tk.queue.push({ tile, long: true }); tk.done = resolve; });
  }
  H.onStep((t, dt) => {
    for (const tk of tokens) {
      if (!tk) continue;
      tk.fh.update(dt);
      if (!tk.hop && tk.queue.length) {
        const q = tk.queue.shift(), [x, z] = tokenSpot(q.tile, tk.slot);
        tk.hop = { from: tk.grp.position.clone(), to: new T.Vector3(x, 0, z), t: 0, dur: (q.long ? 0.9 : 0.24) / (q.speed || 1), hgt: q.long ? 6 : q.glide ? 0.12 : 1.3, tile: q.tile };
        const dx = x - tk.grp.position.x, dz = z - tk.grp.position.z; if (Math.hypot(dx, dz) > 0.1) tk.yawTo = Math.atan2(dx, dz);
      }
      if (tk.hop) {
        const hp = tk.hop; hp.t = Math.min(1, hp.t + dt / hp.dur); const e = hp.t * hp.t * (3 - 2 * hp.t);
        tk.grp.position.lerpVectors(hp.from, hp.to, e); tk.grp.position.y = Math.sin(Math.PI * hp.t) * hp.hgt;
        tk.pivot.rotation.x = Math.sin(Math.PI * hp.t) * 0.18;
        if (hp.t >= 1) { tk.tile = hp.tile; tk.hop = null; tk.land = 0; H.recordFlap({ size: 0.08, up: false, pan: 0, distance: 0 }); if (!tk.queue.length) { const G = tileGeo(tk.tile); tk.yawTo = G.yaw * DEG + 0.5; tk.done?.(); tk.done = null; } }
      }
      if (tk.yawTo != null) { let d = tk.yawTo - tk.grp.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); tk.grp.rotation.y += d * (1 - Math.exp(-dt * 14)); }
      if (tk.land != null) { tk.land += dt; tk.pivot.rotation.x = Math.exp(-tk.land * 7) * Math.sin(tk.land * 26) * 0.09; if (tk.land > 1) tk.land = null; }
    }
  });

  const later = (sec, fn) => { let left = sec; const hook = (t, dt) => { left -= dt; if (left <= 0) { H.stepHooks.splice(H.stepHooks.indexOf(hook), 1); fn(); } }; H.onStep(hook); };
  const houses = Array.from({ length: 40 }, () => []), pennants = [];
  function setHouses(tile, n) {   // 0-4 houses, 5 = a hotel
    const G = tileGeo(tile), list = houses[tile], col = TILES[tile].g ? GROUPS[TILES[tile].g].color : C.red;
    for (const h of list) h.set(0, 0);
    const old = list.splice(0); later(1.5, () => old.forEach((h) => { H.scene.remove(h.group); H.hinges.splice(H.hinges.indexOf(h), 1); }));
    const mk = (a, w, d, wallH, roofH, roof, seed) => {
      const [x, z] = at(G, a, TD / 2 - 1.15);
      const node = boxFold({ w, d, wallH, roofH, paper: H.paper, seed, paints: { front: wallPaint(C.wall, { door: true, win: '#ffd27a', cols: 2, rows: 1 }), gable: wallPaint(C.wall, { win: '#ffd27a', cols: 1, rows: 1 }), roof: roofPaint(roof) }, print: H.cardOpts(x, z, 1, null, 1.3) });
      const h = H.popup(null, null, { node, x, z, yaw: G.yaw * DEG, height: wallH + roofH, level: true }); H.glowing(h.group); H.fold(h, true, 0.1 + list.length * 0.18); list.push(h);
    };
    if (n >= 5) mk(0, 3.4, 1.5, 1.6, 0.95, C.red, 900 + tile);
    else for (let k = 0; k < n; k++) mk(-2.1 + k * 1.4, 1.2, 1.2, 1.0, 0.7, col, 700 + tile * 5 + k);
  }
  function setOwner(tile, color, animate = true) {
    if (pennants[tile]) { const p = pennants[tile]; p.set(0, 0); later(1.4, () => { H.scene.remove(p.group); H.hinges.splice(H.hinges.indexOf(p), 1); }); pennants[tile] = null; }
    if (!color) return;
    const G = tileGeo(tile), [x, z] = G.corner ? at(G, 3, 2) : at(G, 2.75, -1.6);
    const [pts, paint] = P2.drawnPiece((g, ink) => { g.fillStyle = ink('#5a4030'); D.rect(g, -0.06, 0, 0.12, 2.6); D.rect(g, -0.25, 0, 0.5, 0.12); g.fillStyle = ink(color); D.poly(g, [[0.04, 2.55], [1.25, 2.2], [0.04, 1.8]]); g.fillStyle = ink(P2.shade(color, 0.3)); D.poly(g, [[0.04, 2.38], [0.6, 2.2], [0.04, 2.02]]); }, { w: 2.8, h: 2.7, name: 'pennant' });
    const h = H.popup(pts, paint, { x, z, yaw: G.yaw * DEG, res: 1.4, sway: 0.6 }); H.fold(h, true, 0.35); pennants[tile] = h;
    if (animate) { const c = cards[tile]; H.fold(c, false, 0); later(0.6, () => H.fold(c, true, 0)); }   // the card folds and rises again under its new owner
  }
  function setMortgaged(tile, on) { if (cards[tile]._m === !!on) return; cards[tile]._m = !!on; H.fold(cards[tile], !on, 0); }
  function outToken(slot) { const tk = tokens[slot]; if (tk) tk.fh.set(0, 0); }
  function resetBoard() {
    for (let i = 0; i < 40; i++) { if (pennants[i]) setOwner(i, null); if (houses[i].length) setHouses(i, 0); if (cards[i]._m) setMortgaged(i, false); }
    for (const tk of tokens) if (tk) H.scene.remove(tk.grp);
    tokens.length = 0;
  }

  // ---- 8. camera: follow the active token round the track; overview; drag to look, wheel to zoom ---------------------
  const g0 = at(tileGeo(0), 0, 0), cam = { yaw: tileGeo(0).yaw, pitch: 47, dist: 66, tgt: new T.Vector3(g0[0], 1.5, g0[1]) };
  const want = { yaw: cam.yaw, pitch: 47, dist: 66, tgt: cam.tgt.clone(), overview: false, lobby: false };
  const user = { yaw: 0, pitch: 0, zoom: 1 };
  let followSlot = 0, lastTileYaw = cam.yaw;
  const nearestYaw = (target, from) => { let d = target - from; d = ((d + 180) % 360 + 360) % 360 - 180; return from + d; };
  const lightBase = { key: new T.Vector3(-0.8, 0.95, 0.55).normalize(), fill: new T.Vector3(0.45, 0.5, 1.0).normalize() }, _ld = new T.Vector3(), YAX = new T.Vector3(0, 1, 0);
  H.setCameraController((time, dt, ctx) => {
    const tk = tokens[followSlot];
    if (want.lobby) { want.tgt.set(0, 0, 6); want.dist = 150; want.pitch = 50; want.yaw += dt * 4; lastTileYaw = want.yaw; }
    else if (want.overview) { want.tgt.set(0, 0, 9); want.dist = 182; want.pitch = 55; }
    else if (tk) {
      const p = tk.grp.position, G = tileGeo(tk.hop ? tk.hop.tile : tk.tile);
      want.tgt.set(p.x - G.out[0] * 1.5, 1.6, p.z - G.out[1] * 1.5); want.dist = 66; want.pitch = 47;
      lastTileYaw = nearestYaw(G.yaw, lastTileYaw); want.yaw = lastTileYaw;
    }
    const k = 1 - Math.exp(-dt * 3.2), ky = 1 - Math.exp(-dt * 2.2);
    cam.tgt.lerp(want.tgt, k); cam.dist += (want.dist * user.zoom - cam.dist) * k; cam.pitch += (want.pitch + user.pitch - cam.pitch) * k;
    cam.yaw += (want.yaw + user.yaw - cam.yaw) * ky;
    const yaw = cam.yaw * DEG, pit = cam.pitch * DEG;
    ctx.camera.position.set(cam.tgt.x + Math.sin(yaw) * Math.cos(pit) * cam.dist, cam.tgt.y + Math.sin(pit) * cam.dist, cam.tgt.z + Math.cos(yaw) * Math.cos(pit) * cam.dist);
    ctx.camera.lookAt(cam.tgt); ctx.target.copy(cam.tgt);
    const ov = THREE.MathUtils.clamp((cam.dist - 66) / 90, 0, 1);
    ctx.post.o.focusBand = 0.3 + ov * 0.5; ctx.post.o.maxBlur = 18 - ov * 10;
    ctx.setFocus(cam.tgt.x, cam.tgt.y, cam.tgt.z);
    // the key keeps its place relative to the view (from the left, a little toward the camera), so every side's cards are lit
    for (const [L, b] of [[ctx.lights.key, lightBase.key], [ctx.lights.fill, lightBase.fill]]) { const dist = L.position.distanceTo(L.target.position); _ld.copy(b).applyAxisAngle(YAX, cam.yaw * DEG); L.position.copy(L.target.position).addScaledVector(_ld, dist); }
    if (ctx.target.distanceTo(ctx.shadowAt) > 3) { ctx.shadowAt.copy(want.overview || want.lobby ? new T.Vector3(0, 0, 0) : ctx.target); ctx.fitShadow(ctx.lights, ctx.shadowAt); }
  });
  // input
  const el = H.renderer.domElement; let drag = null;
  const ray = new T.Raycaster(); let clickFn = null;
  el.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, m: 0 }; el.setPointerCapture?.(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.m += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; user.yaw = THREE.MathUtils.clamp(user.yaw - dx * 0.2, -40, 40); user.pitch = THREE.MathUtils.clamp(user.pitch + dy * 0.1, -6, 8); });
  el.addEventListener('pointerup', (e) => {
    if (drag && drag.m < 6 && clickFn) {
      const r = el.getBoundingClientRect(); ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }, H.camera);
      const hit = ray.intersectObjects(cardMeshes, false)[0]; if (hit) clickFn(hit.object.userData.tile);
    }
    drag = null;
  });
  el.addEventListener('wheel', (e) => { e.preventDefault(); user.zoom = THREE.MathUtils.clamp(user.zoom * Math.exp(e.deltaY * 0.001), 0.6, 2.6); }, { passive: false });

  await tick(0.92, '展开');
  H.start(); started = true;
  for (const h of Object.values(marks)) if (h) h.reset(0);
  // the opening: every card rises from flat, nearest the camera first, sweeping round the track
  const p0 = new T.Vector3(...cam.tgt.toArray());
  H.cue(0.2, () => { for (const h of H.hinges) { const dx = h.group.position.x - p0.x, dz = h.group.position.z - p0.z; H.fold(h, true, 0.05 + Math.hypot(dx, dz) * 0.022 + (h.jit || 0)); } });
  await tick(1, '好了');

  return {
    H, tokens, addToken, moveToken, jumpToken, placeToken, addTrain, moveTrain, placeTrain, hasTrain, setHouses, setOwner, setMortgaged, tileGeo, outToken, resetBoard,
    reprintCards, setBoard, setWeather, setLandmarks,
    restyleBoard(id) { if (id === boardTheme) return; boardTheme = id; paintBoard(id); btex.needsUpdate = true; edgeMat.color.set((BOARD_THEMES[id] || BOARD_THEMES['b.oat']).edge); },
    lobby(on) { want.lobby = on; if (on) want.overview = false; user.yaw = 0; user.pitch = 0; user.zoom = 1; },
    preview(kind, id, opts = {}) {   // a printed piece as an image, for the shop and the room
      const key = kind + id + (opts.color || ''); if (PREVIEW[key]) return PREVIEW[key];
      let pts, paint;
      if (kind === 'token') [pts, paint] = TOKEN_ART[id]();
      else if (kind === 'landmark') [pts, paint] = LANDMARK_ART[id]();
      else if (kind === 'frame') ({ pts, paint } = cardSpec(18, id));
      else return '';
      const bb = P2.bbox(pts), ppu = Math.min(120, 260 / Math.max(bb.w, bb.h));
      const out = P2.printCard(pts, { pxPerUnit: ppu, sheet: H.paper.sheet, seed: 77, paint: (P) => { paint(P); P.rim(); } });
      return (PREVIEW[key] = out.canvas.toDataURL('image/png'));
    },
    follow(slot) { followSlot = slot; user.yaw = 0; user.pitch = 0; },
    overview(on) { want.overview = on; if (on) { want.yaw = lastTileYaw + 0; } user.yaw = 0; user.pitch = 0; user.zoom = 1; },
    get isOverview() { return want.overview; },
    resetView() { user.yaw = 0; user.pitch = 0; user.zoom = 1; },
    onCardClick(fn) { clickFn = fn; },
    mood(name) { const from = H._mood || 'day'; H._mood = name; const md = (H._moods || MOODS)[name]; lightBase.key.set(...(md?.dir || [-0.8, 0.95, 0.55])).normalize(); let t0 = null; const fn = (t) => { if (t0 == null) t0 = t; const k = Math.min(1, (t - t0) / 1.6); H.mixMood(from, name, k * k * (3 - 2 * k)); if (k >= 1) H.stepHooks.splice(H.stepHooks.indexOf(fn), 1); }; H.onStep(fn); },
  };
}
