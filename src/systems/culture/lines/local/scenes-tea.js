/**
 * 3D 場景 local-tea：一包茶怎麼走到城裡，四個取景。四個角落蓋在同一個位置，look(取景名) 一次只留一個，影子和遠山才都對。
 *   farm 梯田茶園與採茶的人；path 挑茶下山的山路，路邊有一桶給人喝的茶；market 老街上賣茶的攤子；card 一壺鐵觀音、茶罐、茶葉的特寫
 * 都是照一般的茶園、山路、老街想像的示意，不是特定的店或路。
 */
import { C, bamboo, banana, bundle, farmhouse, field, grove, hedge, hills, label, patches, piece, pot, rock, shop, shrub, teaRow, terraces, tin, tufts, woods } from '../../../../world/past/bits.js';
import { birds, hen, ox, person, steam, troupe } from '../../../../world/past/people.js';

const INDIGO = '#4f6f8c', SAND = '#b9a27a', DARK = '#4b4640', ROSE = '#a86a6a', folk = { sleeve: 'long', bare: true, pants: DARK };
/** 一片一片的山坡地面：at(x, z) → 高度 */
const slope = (h, x0, x1, z0, z1, nx, nz, at, cols) => h.ground(() => { const X = i => x0 + (x1 - x0) * i / nx, Z = j => z0 + (z1 - z0) * j / nz, P = (i, j) => [X(i), at(X(i), Z(j)), Z(j)]; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) h.quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), cols[(i * 2 + j * 3) % cols.length]); });
/** 裝滿茶葉的竹簍，放在地上 */
const creel = (h, x, y, z, s = 1) => { h.lathe(x, y, z, [[0, 0], [0.18 * s, 0], [0.26 * s, 0.42 * s], [0, 0.42 * s]], C.woodPale, 0.014, 11); for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.055 * Math.sqrt(i) * s; h.bud(x + Math.sin(a) * r, y + (0.47 - r * 0.25) * s, z + Math.cos(a) * r, 0.095 * s, i % 2 ? '#8fb352' : '#a8c95e'); } };

/* ---------- 茶園 ---------- */
const STEP = 2.5, RISE = 0.75;
function farm(k) {
  piece(k, 0, 0, 0, 0, h => { for (let i = 1; i < 6; i++) { h.box(0, i * RISE / 2 - 0.4, -1.4 - i * STEP - 7, 46, i * RISE + 0.8, 14 + 0.01 * i, ['#7f9a4c', '#88a052'][i % 2], 0.02); for (let j = 0; j < 40; j++) for (const q of [0, 1]) h.face(-11.6 + j * 0.62 + ((i + q) % 2) * 0.3, (i - 0.75 + q * 0.48) * RISE, -1.4 - i * STEP + 0.03, 0.56, RISE * 0.42, ['#968f7c', '#a59d88', '#857f6e'][(j + q) % 3]); }
    hedge(h, [-15, -3.0], [1.6, -3.0], { buds: 3, seed: 4 }); hedge(h, [3.6, -3.0], [15, -3.0], { buds: 3, seed: 5 }); for (let i = 1; i < 6; i++) { const z = -3 - i * STEP, g = i % 2 ? -3 : 2.6; hedge(h, [-19, z], [g - 1, z], { y: i * RISE, buds: i < 3 ? 2 : 0, seed: 7 + i, gap: i < 3 ? 0.75 : 1.3 }); hedge(h, [g + 1, z], [19, z], { y: i * RISE, buds: i < 3 ? 2 : 0, seed: 17 + i, gap: i < 3 ? 0.75 : 1.3 }); }
    creel(h, 1.75, 0, 0.75, 1.15); creel(h, 2.45, 0, 0.2); });
  teaRow(k, [-7, -0.2], [0.4, -0.2]); teaRow(k, [3.8, -0.2], [7.4, -0.2]); piece(k, 0, 0, 0, 0, h => hedge(h, [-14, 2.5], [-0.9, 2.5], { buds: 5, seed: 3, w: 1.15, t: 0.84 }));
  person(k, -1.35, -1.55, { ...folk, turn: 0.15, y: 0, style: 'hat', top: ROSE, creel: true, pose: 'reach' }); person(k, 1.6, -1.6, { ...folk, turn: -0.5, style: 'hat', top: INDIGO, creel: true, pose: 'hold' }); person(k, 4.6, -1.7, { ...folk, far: true, turn: 0.4, style: 'hat', top: SAND, creel: true, pose: 'reach' });
  for (const [x, i, t, c, s] of [[-5.6, 1, 0.5, '#6d7f92', 1], [-0.6, 2, -0.3, '#c98a6a', 1], [6.4, 1, -0.6, ROSE, 1], [3.4, 3, 0.4, INDIGO, 1], [-7.4, 3, 0.2, SAND, 1]]) person(k, x, -1.75 - i * STEP, { ...folk, far: true, turn: t, y: i * RISE, style: 'hat', top: c, creel: true, pose: 'reach', s });
  terraces(k, -24, -44, { r: 26, steps: 6, rise: 2, a0: -0.9, a1: 1.5, seg: 16 }); terraces(k, 27, -50, { r: 30, steps: 7, rise: 2.1, a0: -1.5, a1: 0.8, seg: 18 }); farmhouse(k, 3, -27, 0.15, { y: 3.7, wings: 2, w: 7 }); piece(k, 3, 1.8, -29, 0, h => h.box(0, 0, 0, 40, 3.7, 16, '#7f9a4c', 0.02));
  bamboo(k, -6, -30, 1.35, 3.6); bamboo(k, 11, -31, 1.4, 3.6); bamboo(k, 13.6, -29, 1.2, 3.6); grove(k, [[-13, -1.2, 1.3], [12.6, -4.6, 1.25, 0.7]], { cast: true });
  woods(k, Array.from({ length: 34 }, (_, i) => [-92 + i * 5.6, -78 - (i * 7 % 15), 4 + (i % 3)]));
}
/* ---------- 山路 ---------- */
const bend = z => 1.5 * Math.sin((z + 3) * 0.17) - 0.3, up = z => Math.max(0, 1.5 - z) * 0.3;
const land = (x, z) => up(z) + Math.min(3.4, Math.max(0, Math.abs(x - bend(z)) - 2) * 0.42) + (Math.abs(x - bend(z)) < 2.2 ? -0.14 : Math.sin(x * 0.7 + z * 0.5) * 0.09);
function path(k) {
  piece(k, 0, 0, 0, 0, h => { slope(h, -22, 22, -30, 8, 40, 26, land, ['#6b8241', '#728944', '#7f954b', '#647c3e']); for (let i = 0; i < 38; i++) { const z = 4.4 - i * 0.86, t = Math.cos((z + 3) * 0.17) * 0.25; h.box(bend(z), up(z) - 0.02, z, 2.2 - (i * 7 % 3) * 0.12, 0.24, 0.72, i % 3 ? C.stone2 : C.stone, i < 20 ? 0.018 : 0, t); } });
  terraces(k, 17, -38, { y: 6.4, r: 17, steps: 6, rise: 1.6, a0: -1.7, a1: 0.7, seg: 16 }); terraces(k, -21, -44, { y: 7, r: 18, steps: 5, rise: 1.6, a0: -0.8, a1: 1.6, seg: 14 });
  for (const [x, z, s] of [[-4.2, -3.5, 1.05], [-5.6, -6.4, 1.2], [4.4, -7.6, 1.15], [-4.6, -11, 1.2], [6.2, -4.4, 1.2]]) bamboo(k, x, z, s, land(x, z) - 0.1); for (const [x, z, s] of [[5.4, -13, 1.2], [-6.8, -15, 1.3], [7, -17, 1.3]]) bamboo(k, x, z, s, land(x, z) - 0.1, true); banana(k, 4.2, 0.6, 1.1, land(4.2, 0.6) - 0.05); grove(k, [[-8, 0.6, 1.25, land(-8, 0.6)], [10, -9, 1.3, land(10, -9)], [-11, -9, 1.4, land(-11, -9)]], { cast: true });
  for (const [x, z, s, c] of [[-2.5, 1.8, 0.8, ['#eeece4', '#f2c84b']], [2.6, -2.2, 0.8, ['#d98aa8', '#eeece4']], [-2.7, -6.6, 0.9, null], [3, -10, 0.9, ['#f2c84b']]]) shrub(k, x, z, s, { y: land(x, z) - 0.05, cols: c }); for (const [x, z, s] of [[-2.1, 3.6, 0.7], [2.3, 0.6, 0.6], [-2.3, -3.4, 0.9]]) rock(k, x, z, s, { y: land(x, z) - 0.06 });
  tufts(k, 130, R => { const x = -9 + R() * 18, z = 5 - R() * 18; return Math.abs(x - bend(z)) < 1.35 ? null : [x, z, land(x, z)]; }, { h: 0.42 });
  /* 路邊給人喝的茶：木桶、竹杯、小板凳 */
  k.group(2.35, land(2.35, 2.2) - 0.06, 2.0, -0.62, () => { piece(k, 0, 0, 0, 0, h => { h.box(0, 0.42, 0, 0.95, 0.08, 0.55, C.woodPale, 0.016); for (const s of [-1, 1]) h.box(s * 0.36, 0.2, 0, 0.09, 0.42, 0.46, C.wood, 0.012); h.lathe(-0.1, 0.46, 0, [[0, 0], [0.22, 0], [0.25, 0.26], [0.22, 0.52], [0, 0.52]], '#b07c50', 0.016, 14, true); for (const v of [0.1, 0.42]) h.lathe(-0.1, 0.46 + v, 0, [[0.248, -0.02], [0.252, 0.02]], '#5b4334', 0, 14); h.cyl(-0.1, 1.0, 0, 0.23, 0.23, 0.05, C.woodPale, 0.012, 14); h.cyl(0.3, 0.53, 0.05, 0.055, 0.06, 0.14, C.bamboo, 0.01, 9); h.cyl(0.32, 0.53, -0.14, 0.055, 0.06, 0.14, C.bamboo, 0.01, 9); }); const s = label(k, '奉茶', -0.1, 0.72, 0.262, 0.32, 0.17, { font: '"Noto Serif TC","Songti TC",serif', back: '#c9503f', ink: '#fbf3dc' }); k.group(0, 0, 0, 0, () => {}).add(s); });
}
function porters(k, act) {
  const way = [[bend(-22), -22], [bend(-17), -17], [bend(-12), -12], [bend(-7), -7], [bend(-2), -2], [bend(2), 2], [bend(7), 7]], y = (x, z) => up(z) + 0.1;
  [[INDIGO, 'basket', 17.6, 'hat'], [SAND, 'sack', 13.6, 'hat'], [ROSE, 'basket', 9.2, 'hat'], ['#6d7f92', 'sack', 4.6, 'hat']].forEach(([top, load, start, style], i) => act.walk(person(k, 0, 0, { act, ...folk, far: i > 1, top, load, style }), way, { start, speed: 0.55, y }));
}
/* ---------- 市集 ---------- */
function market(k) {
  piece(k, 0, 0, 0, 0, h => { h.flat(0, 0.004, 2, 60, 16, '#b7a583'); h.ground(() => { for (let i = 0; i < 90; i++) { const x = -15 + (i * 7.31) % 30, z = -4.4 + (i * 3.17) % 12; h.flat(x, 0.008, z, 0.9, 0.5, i % 2 ? '#c2b190' : '#a99772'); } }); });
  shop(k, -9.2, -8.2, 0, { wall: '#c9b48a', shut: '#7a5a43' }); shop(k, -4.6, -8.2, 0, {}); shop(k, 0, -8.2, 0, { wall: '#d3c5a4', shut: '#5f7f8c' }); shop(k, 4.6, -8.2, 0, { shut: '#7a5a43' }); shop(k, 9.2, -8.2, 0, { wall: '#c9b48a' }); shop(k, 14.6, -3.2, -Math.PI / 2, {}); shop(k, -14.6, -3.2, Math.PI / 2, { wall: '#d3c5a4' });
  /* 賣茶的攤子 */
  piece(k, 0, 0, 0, 0, h => { h.box(0, 0.72, 0, 3.3, 0.1, 1.15, C.woodPale, 0.02); h.box(0, 0.4, 0.52, 3.2, 0.62, 0.05, '#4f6f8c', 0.012); for (let i = 0; i < 7; i++) h.face(-1.35 + i * 0.45, 0.4, 0.55, 0.05, 0.6, '#e0d2b2'); for (const a of [-1, 1]) for (const b of [-0.45, 0.4]) h.box(a * 1.5, 0.35, b, 0.1, 0.72, 0.1, C.wood, 0.014); for (const a of [-1, 1]) h.rod([a * 1.72, 0, -0.62], [a * 1.72, 2.5, -0.62], 0.045, C.bamboo, 0.014, 7); for (const a of [-1, 1]) h.rod([a * 1.72, 0, 0.72], [a * 1.72, 2.15, 0.72], 0.045, C.bamboo, 0.014, 7);
    for (let i = 0; i < 8; i++) { const u = -1.92 + i * 0.48, c = i % 2 ? '#d3c5a4' : '#a86a4f', q = [[u, 2.5, -0.85], [u, 2.1, 1.05], [u + 0.48, 2.1, 1.05], [u + 0.48, 2.5, -0.85]]; h.quad(...q, c); h.quad(...q.slice().reverse(), c); const v = [[u, 2.1, 1.05], [u + 0.24, 1.92, 1.06], [u + 0.48, 2.1, 1.05]]; h.tri(...v, c); h.tri(v[2], v[1], v[0], c); }
    [['#4f7a5a', -1.4], ['#a8453a', -1.13], ['#3f5a78', -0.86], ['#c99a3c', -1.27], ['#4f7a5a', -1.0]].forEach(([c, x], i) => tin(h, x, 0.77 + (i > 2 ? 0.33 : 0), -0.2, { col: c, r: 0.12, t: 0.27 })); pot(h, 0.02, 0.77, 0.12, { s: 1.25 }); for (const x of [0.42, 0.6]) h.lathe(x, 0.77, 0.24, [[0, 0], [0.035, 0], [0.06, 0.07], [0, 0.07]], C.white, 0.008, 10); for (const [x, z] of [[0.98, 0.1], [1.36, 0.1]]) { h.lathe(x, 0.77, z, [[0, 0], [0.17, 0], [0.19, 0.05], [0, 0.05]], C.woodPale, 0.012, 14); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.036 * Math.sqrt(i); h.bud(x + Math.sin(a) * r, 0.86 - r * 0.2, z + Math.cos(a) * r, 0.036, i % 3 ? '#4a5a34' : '#5f6f3e'); } }
    for (const [x, z, s] of [[-2.35, 0.3, 1], [-2.75, -0.2, 0.9], [2.4, 0.5, 1]]) { h.lathe(x, 0, z, [[0, 0], [0.26 * s, 0], [0.33 * s, 0.24], [0.26 * s, 0.5], [0, 0.5]], '#d8c69a', 0.018, 12, true); h.lathe(x, 0.46, z, [[0.27 * s, 0], [0.3 * s, 0.05], [0.24 * s, 0.07], [0, 0.03]], '#c9b484', 0.012, 12); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.07 * Math.sqrt(i) * s; h.bud(x + Math.sin(a) * r, 0.55, z + Math.cos(a) * r, 0.07, i % 2 ? '#4a5a34' : '#5f6f3e'); } }
    h.rod([1.95, 0, 0.95], [1.95, 3.1, 0.95], 0.045, C.bamboo, 0.014, 7); h.rod([1.95, 2.95, 0.95], [2.75, 2.95, 0.95], 0.03, C.bamboo, 0.012, 6); h.box(-3.6, 0.3, -1.5, 0.8, 0.6, 0.6, '#a57a4f', 0.018); h.box(-3.45, 0.85, -1.5, 0.66, 0.5, 0.52, '#b98552', 0.018, 0.2); });
  person(k, -0.35, -0.95, { ...folk, style: 'bun', top: ROSE, apron: '#e0d2b2', pose: 'hold' }); person(k, 0.95, -1.05, { ...folk, far: true, turn: -0.35, style: 'side', top: INDIGO, pose: 'point' }); person(k, -1.75, 1.5, { ...folk, turn: Math.PI - 0.75, style: 'hat', top: SAND }); person(k, 1.62, 1.55, { ...folk, turn: Math.PI + 0.75, style: 'braid', top: '#7fa08e', basket: true }); person(k, 2.3, 1.9, { ...folk, turn: Math.PI + 0.9, s: 0.8, style: 'bob', top: '#c98a6a' });
  person(k, -3.7, 1.2, { ...folk, far: true, turn: 1.0, style: 'hat', top: '#6d7f92', load: 'sack' }); for (const [x, z, t, o] of [[-6.4, -2.4, 1.2, { style: 'hat', top: SAND, basket: true }], [6.4, -2.8, -1.4, { style: 'side', top: '#6d7f92' }], [7.2, -2.4, -1.8, { style: 'bun', top: '#c98a6a' }], [-8.6, -3.6, 0.6, { style: 'short', top: ROSE }]]) person(k, x, z, { ...folk, far: true, turn: t, ...o });
  ox(k, 6.6, 1.1, -1.25, { s: 1.05 }); piece(k, 8.8, 0, 1.85, -1.25, h => { h.box(0, 0.78, 0, 1.3, 0.12, 2, '#9c6c40', 0.02); for (const s of [-1, 1]) { h.box(s * 0.66, 1.02, 0, 0.07, 0.42, 2, '#b98552', 0.016); h.lathe(s * 0.82, 0.55, 0, [[0, -0.06], [0.55, -0.06], [0.55, 0.06], [0, 0.06]], '#7a5636', 0.02, 16, false, 0, Math.PI / 2); h.lathe(s * 0.9, 0.55, 0, [[0, -0.03], [0.14, -0.03], [0.14, 0.03], [0, 0.03]], '#4f3a2a', 0.01, 10, false, 0, Math.PI / 2); h.rod([s * 0.5, 0.8, 1], [s * 0.34, 0.95, 2.7], 0.04, C.wood, 0.014, 6); } for (const [x, z] of [[-0.25, -0.5], [0.3, -0.3], [-0.1, 0.35]]) h.ball(x, 1.06, z, [0.36, 0.3, 0.38], '#d8c69a', 0.016, 9); });
  k.group(0, 0, 0, 0, () => {}).add(label(k, '茶', 2.36, 2.36, 0.975, 0.68, 1.0, { back: '#a8453a', ink: '#fbf3dc', font: '"Noto Serif TC","Songti TC",serif' })); k.group(0, 0, 0, 0, () => {}).add(label(k, '茶', -2.36, 2.36, -0.925, 0.68, 1.0, { back: '#a8453a', ink: '#fbf3dc', font: '"Noto Serif TC","Songti TC",serif' })).rotation.y = Math.PI;
  woods(k, Array.from({ length: 22 }, (_, i) => [-50 + i * 4.8, -30 - (i * 5 % 9), 4 + (i % 3)]));
}
/* ---------- 一壺茶 ---------- */
function table(k) {
  piece(k, 0, 0, 0, 0, h => { h.box(0, 0.7, 0, 5.4, 0.16, 2.9, '#a57a4f', 0.02); for (let i = -2; i < 3; i++) h.face(i * 0.01, 0.7 + i * 0.03, 1.452, 5.38, 0.008, '#7a5636'); for (let i = -3; i < 4; i++) h.flat(i * 0.75, 0.782, 0, 0.014, 2.9, '#8a6340'); for (const s of [-1, 1]) h.box(s * 2.4, 0.3, 0, 0.22, 0.7, 2.4, C.wood, 0.02);
    /* 茶盤：竹編圓盤，上面一壺兩杯 */
    h.lathe(0.12, 0.78, 0.1, [[0, 0], [0.92, 0], [0.98, 0.075], [0.92, 0.085], [0.88, 0.035], [0, 0.035]], '#c9a06a', 0.012, 30); for (let i = 1; i < 6; i++) h.lathe(0.12, 0.817, 0.1, [[i * 0.15 + 0.012, 0], [i * 0.15, 0.001]], '#a57a4f', 0, 30); pot(h, 0.02, 0.815, -0.02, { s: 2.5, turn: 0.35 });
    for (const [x, z] of [[0.5, 0.56], [0.86, 0.3]]) { h.lathe(x, 0.815, z, [[0, 0], [0.075, 0], [0.13, 0.14], [0.118, 0.145], [0.1, 0.1], [0, 0.1]], '#eeece4', 0.009, 18); h.lathe(x, 0.918, z, [[0.112, 0], [0, 0.002]], '#c9862f', 0, 18); }
    /* 茶罐與捲成一粒一粒的茶葉 */
    tin(h, -1.18, 0.78, -0.3, { r: 0.33, t: 0.78, col: '#3f6a55', band: '#d8b454', seg: 24 }); tin(h, -1.72, 0.78, 0.12, { r: 0.22, t: 0.44, col: '#a8453a', band: '#d8b454', seg: 20 }); h.lathe(-0.62, 0.78, 0.86, [[0, 0], [0.3, 0], [0.42, 0.05], [0.4, 0.075], [0.29, 0.03], [0, 0.03]], '#b98552', 0.01, 20); for (let i = 0; i < 64; i++) { const a = i * 2.4, r = 0.042 * Math.sqrt(i); h.lump(-0.62 + Math.sin(a) * r, 0.86 - r * 0.1 + (i % 3) * 0.012, 0.86 + Math.cos(a) * r, [0.034, 0.03, 0.04], ['#4a5a34', '#5b6b3a', '#3f4f30', '#6b7a42'][i % 4], i); }
    /* 一枝剛採的嫩葉：一心兩葉 */
    const leaf = (x, z, turn, l, col, tilt = 0.12) => h.ball(x + Math.cos(turn) * l * 0.46, 0.815 + l * tilt * 0.5, z - Math.sin(turn) * l * 0.46, [l * 0.5, 0.016, l * 0.2], col, 0.008, 10, turn, tilt); h.rod([0.4, 0.8, 1.2], [0.88, 0.83, 1.02], 0.016, '#7da653', 0.007, 6); leaf(0.86, 1.02, 0.42, 0.3, '#c3da7c', 0.5); leaf(0.84, 1.03, 0.95, 0.4, '#a8c95e', 0.2); leaf(0.8, 1.04, -0.35, 0.42, '#8fb352', 0.1); leaf(0.64, 1.11, 1.4, 0.36, '#7da653', 0.12); leaf(0.58, 1.14, -0.85, 0.34, '#6b9a48', 0.06); });
  k.group(-1.18, 0, -0.3, 0.12, () => {}).add(label(k, '鐵觀音', 0, 1.17, 0.337, 0.24, 0.5, { down: true, back: '#f1e6c8', font: '"Noto Serif TC","Songti TC",serif' }));
  terraces(k, -20, -40, { y: -1, r: 26, steps: 6, rise: 1.7, a0: -0.9, a1: 1.5, seg: 14 }); terraces(k, 24, -44, { y: -1, r: 28, steps: 7, rise: 1.7, a0: -1.5, a1: 0.7, seg: 14 }); grove(k, [[-8, -13, 1.2], [9.4, -15, 1.3]]); woods(k, Array.from({ length: 24 }, (_, i) => [-80 + i * 7, -74 - (i * 7 % 13), 4 + (i % 3)]));
}

export default {
  title: '一包茶的路', bounds: 15, center: [0, -2],
  build(k) {
    hills(k); field(k); patches(k, [[-7, 6, 2.6], [8, 4, 3]]); const live = {}, make = {}, corner = (name, still, moving) => { make[name] = () => { const home = bundle(k, name, () => still(k)), act = troupe(k, home); moving(act); return { home, ...act.done() }; }; };
    corner('farm', farm, act => { birds(k, act, [-6, 11, -24], { r: 9, s: 1.1, n: 4 }); act.walk(person(k, 0, 0, { act, ...folk, far: true, style: 'hat', top: SAND, load: 'basket' }), [[-12, 1.1], [12, 1.1]], { start: 5, speed: 0.6 }); }); corner('path', path, act => { porters(k, act); birds(k, act, [2, 13, -26], { r: 8, n: 3 }); });
    corner('market', market, act => { steam(k, act, 0.36, 1.05, 0.12, { s: 0.8 }); hen(k, -1.9, 2.4, 1.1, { act }); hen(k, -2.6, 2.9, -0.4, { act, col: '#e3d6bb', start: 2 }); act.walk(person(k, 0, 0, { act, ...folk, far: true, style: 'hat', top: INDIGO, load: 'basket' }), [[-13, -2.6], [13, -2.2]], { start: 15, speed: 0.6 }); }); corner('card', table, act => steam(k, act, 0.63, 1.36, -0.24, { s: 0.62, n: 7, high: 0.62, speed: 0.22, col: '!#cfd3d0' }));
    let now = ''; const look = name => { now = make[name] ? name : 'farm'; live[now] ||= make[now](); for (const n in live) live[n].home.visible = n === now; };   // 要拍哪一角才蓋哪一角
    return { look, update: (t, dt) => { if (!now) look('farm'); live[now].update(t, dt); }, dispose: () => { for (const n in live) live[n].dispose(); } };
  },
  views: { farm: [2.6, 3.7, 7.4, -0.2, 1.95, -4, 50], path: [0.5, 1.75, 6.6, 0.1, 2.35, -6, 48], market: [0.5, 2.45, 6.7, 0.05, 1.45, -1, 46], card: [0.15, 1.78, 3.55, -0.12, 1.06, 0, 36] },
};
