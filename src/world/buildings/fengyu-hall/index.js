/**
 * 風雩樓（福利社，四維堂後方）。
 * 位置沿用原本的預定地 (0, -117)；量體縮成 24 × 15 公尺，和四維堂背面之間留約 4 公尺走道。
 * 正面朝四維堂（+z）。外觀參考 OpenNCCU 3D 模型：2 層樓的方正平頂建築、淺米白牆，
 * 正面一道青綠色雨遮，靠四維堂東側車道那一邊有一排綠色屋頂的有頂走廊。
 */
import { block, flat } from '../../../render/kit.js';
import { boxC, circC } from '../../../core/collision.js';
import { defineBuilding } from '../../registry.js';
import { FK, acUnit, detail, downpipe, ironGrille, roof, wall } from '../../facade-kit.js';
import { nameSign, windowBlock } from '../../building-kit.js';

const X = 0, Z = -118.5, W = 24, D = 15;
const X0 = X - W / 2, X1 = X + W / 2, ZB = Z - D / 2, ZF = Z + D / 2;   // ZF 正面（+z，四維堂側）
const GF = 3.6, TOP = GF + 3.4;
const C = { wall: '#efece5', base: '#d6d1c6', band: '#c9c4b8', glass: '#8fb0bf', teal: '#5fae9f', green: '#5e9a62', post: '#8a8f86' };

function build() {
  windowBlock(X0, X1, 0, GF, ZB, ZF, { style: 'band', wall: C.base, glass: C.glass, frame: '#e9e6de', sill: C.band }, 4, 1, 0.05, { skip: (c, r, f) => f === '+z' && c >= 1 && c <= 4 });
  windowBlock(X0, X1, GF, TOP, ZB, ZF, { style: 'grid', wall: C.wall, glass: C.glass, frame: '#f4f4ee', sill: C.band }, 4, 1, 0.05, { ac: 0.15, skip: (c, r, f) => f === '+z' && (c === 2 || c === 3) });
  block(X, TOP + 0.35, Z, W + 0.3, 0.7, D + 0.3, C.band, 0.04);                 // 女兒牆
  block(X + 5, TOP + 1.0, Z - 3, 3, 1.4, 3, '#d6d1c6', 0.03);                    // 屋頂機房
  /* 正面：玻璃門、青綠色長雨遮、招牌 */
  [-4, 4].forEach(dx => block(X + dx, 1.25, ZF + 0.04, 2.8, 2.5, 0.08, '#4f6370', 0.01));
  block(X, 3.0, ZF + 0.85, 14, 0.18, 1.7, C.teal, 0.03);
  [-6.8, -2.2, 2.2, 6.8].forEach(dx => { block(X + dx, 1.45, ZF + 1.55, 0.16, 2.9, 0.16, C.post, 0.015); circC(X + dx, ZF + 1.55, 0.15); });
  block(X, GF + 1.76, ZF + 0.05, 6.9, 1.96, 0.12, C.band, 0.02);   // 樓名底板
  nameSign('風雩樓', X, GF + 1.7, ZF + 0.14, '+z', { w: 3.4, h: 1.0, color: '#4a3f33' });
  nameSign('福利社', X, 2.55, ZF + 1.72, '+z', { w: 2.4, h: 0.55, color: '#ffffff', font: '"Noto Sans TC",sans-serif', plate: '#2f6f4f' });
  flat(14, 2.2, '#cfc8bb', X, 0.03, ZF + 1.1);
  /* 東側車道那一邊的綠色屋頂有頂走廊 */
  const cx = X0 - 0.8;
  block(cx, 2.9, Z, 1.8, 0.16, D - 1, C.green, 0.03);
  for (let z = ZB + 1; z <= ZF - 1; z += 3.25) { block(cx - 0.6, 1.4, z, 0.16, 2.8, 0.16, C.post, 0.015); circC(cx - 0.6, z, 0.15); }
  flat(1.8, D - 1, '#c8c2b6', cx, 0.03, Z);
  details();
  /* 碰撞 */
  boxC(X0, X1, ZB, ZF);
}

/** 外觀細節：福利社的屋頂排煙管與冷氣、門口販賣機、後場鐵窗 */
function details() {
  const hut = [X + 3.5, X + 6.5, Z - 4.5, Z - 1.5];
  roof({ x0: X0 - 0.15, x1: X1 + 0.15, z0: ZB - 0.15, z1: ZF + 0.15, y: TOP + 0.7, parapet: 0.4, coat: FK.coat, items: ['tank', 'tank', 'acs', 'acs', 'skylight', 'skylight', 'pipes', 'pipes', 'vent', 'vent', 'vent'], avoid: [hut] });
  const H = wall(X + 5, Z - 1.5, 3, TOP + 0.7, TOP + 1.7, '+z');
  detail(() => { H.box(-0.6, TOP + 1.15, 0.03, 0.7, 0.9, 0.06, FK.door); H.box(0.6, TOP + 1.3, 0.03, 0.8, 0.45, 0.06, FK.dark); }, { on: TOP + 0.7 });
  const F = wall(X, ZF, W, 0, TOP, '+z'), B = wall(X, ZB, W, 0, TOP, '-z'), R = wall(X1, Z, D, 0, TOP, '+x');
  [-11.8, 11.8].forEach(u => { downpipe(F, u, 0.1, TOP); downpipe(B, u, 0.1, TOP); });
  [-6, 2].forEach(u => ironGrille(B, u, 1.88, 3, 1.5));
  [-10, -2, 6, 10].forEach(u => acUnit(B, u, 0.55));
  [-3.5, 3.5].forEach(u => acUnit(R, u, 0.55));
  detail(() => {
    [-4, 4].forEach(u => {   // 玻璃門框與門把
      [-1.46, 0, 1.46].forEach(du => F.box(u + du, 1.26, 0.11, 0.1, 2.52, 0.08, FK.frame));
      F.box(u, 2.55, 0.11, 3.02, 0.1, 0.08, FK.frame);
      [-0.18, 0.18].forEach(du => F.box(u + du, 1.15, 0.17, 0.07, 0.55, 0.05, FK.steel));
    });
    [[-9.6, '#d8433f'], [-8.25, '#2d4f9e'], [9, '#2f6f4f']].forEach(([u, col]) => {   // 販賣機
      F.box(u, 1.0, 0.3, 1.15, 2.0, 0.56, col, true, 0.02);
      F.box(u - 0.15, 1.25, 0.59, 0.7, 1.1, 0.02, '#a9d3e0');
      [0.95, 1.3, 1.65].forEach(y => F.box(u - 0.15, y, 0.61, 0.66, 0.05, 0.02, FK.frame));
      F.box(u + 0.38, 1.25, 0.59, 0.2, 0.5, 0.02, FK.dark); F.box(u - 0.15, 0.4, 0.59, 0.7, 0.22, 0.02, FK.dark);
    });
    // 後場排煙管：貼著背牆上到屋頂
    B.box(-11, (TOP + 2) / 2 + 0.6, 0.28, 0.5, TOP - 0.2, 0.5, FK.steel, true, 0.015);
    [2, 4.2, 6.4].forEach(y => B.box(-11, y, 0.28, 0.58, 0.1, 0.58, FK.metal));
  });
}

export default defineBuilding({
  id: 'fengyu-hall',
  name: '風雩樓（福利社）',
  build,
  zones: [{ priority: 86, test: p => (Math.abs(p.x - X) < W / 2 + 1.6 && p.z > ZB && p.z < ZF + 2) ? '風雩樓（福利社）' : null }],
  map: [{ x: X, z: Z, w: W, d: D, color: '#efece5', label: '風雩樓' }],
});
