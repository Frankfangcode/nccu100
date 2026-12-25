/**
 * 樂活小舖（樂活館東邊、八德道南側，靠側門）。
 * 依 OpenNCCU 3D 模型：樂活館東邊一棟 2 層樓的長條建築，屋頂有綠化，正面朝八德道（-z），一樓前面一道深色雨遮。
 * 範圍 x 60.5～84.2、z -7.6～5.4；東邊緊鄰既有的校園小舖店面（back-road.js），不重疊。
 */
import { block, flat, toon } from '../../../render/kit.js';
import { boxC, circC } from '../../../core/collision.js';
import { defineBuilding } from '../../registry.js';
import { nameSign, windowBlock } from '../../building-kit.js';
import { FK, acUnit, detail, downpipe, roof, wall } from '../../facade-kit.js';

const X0 = 60.5, X1 = 84.2, ZF = -7.6, ZB = 5.4;
const X = (X0 + X1) / 2, Z = (ZF + ZB) / 2;
const GF = 3.6, TOP = GF + 3.4;
const C = { wall: '#f2efe4', glass: '#8fa9b9', frame: '#e2ddd3', band: '#d6d2c8', green: '#7fb35c', canopy: '#4f5b5b', post: '#6b7373' };
const TREE_X = 72;   // 八德道南側既有行道樹（bade-road.js），雨遮在這裡斷開

function build() {
  windowBlock(X0, X1, 0, GF, ZF, ZB, { style: 'band', wall: '#dcd8cc', glass: C.glass, frame: C.frame, sill: C.band }, 3.4, 1);
  windowBlock(X0, X1, GF, TOP, ZF, ZB, { style: 'grid', wall: C.wall, glass: C.glass, frame: '#fbf8f0', sill: C.band }, 3.4, 1, 0.05,
    { ac: 0.18, skip: (c, r, f) => f === '-z' && c >= 2 && c <= 4 });   // 中間三格讓給店名板
  // 屋頂綠化：女兒牆內一層草皮與幾叢灌木
  block(X, TOP + 0.3, Z, X1 - X0 + 0.3, 0.6, ZB - ZF + 0.3, C.band, 0.04);
  block(X, TOP + 0.45, Z, X1 - X0 - 0.8, 0.2, ZB - ZF - 0.8, C.green, 0);
  [X0 + 4, X0 + 9, X1 - 9, X1 - 4].forEach((x, i) => block(x, TOP + 0.8, Z + (i % 2 ? 2 : -2), 1.6, 0.6, 1.4, '#5cb150', 0.02));
  /* 一樓正面：玻璃門與兩段深色雨遮 */
  [X0 + 5, X1 - 6].forEach(x => block(x, 1.25, ZF - 0.04, 2.8, 2.5, 0.08, '#4f6370', 0.01));
  [[X0 + 0.5, TREE_X - 2], [TREE_X + 2, X1 - 0.5]].forEach(([a, b]) => {
    block((a + b) / 2, 3.1, ZF - 0.6, b - a, 0.14, 1.2, C.canopy, 0.03);
    [a + 0.4, b - 0.4].forEach(x => { block(x, 1.5, ZF - 1.1, 0.12, 3, 0.12, C.post, 0.015); circC(x, ZF - 1.1, 0.12); });
  });
  block(X, GF + 1.7, ZF - 0.03, 5, 1.3, 0.04, C.wall, 0.02);   // 店名底板
  nameSign('樂活小舖', X, GF + 1.7, ZF - 0.07, '-z', { w: 4.4, h: 1.0, color: '#2f6f4f', font: '"Noto Sans TC",sans-serif' });
  flat(X1 - X0, 1.4, '#cfc8bb', X, 0.031, ZF - 0.7);
  buildDetails();
  boxC(X0, X1, ZF, ZB);
}

/** 外觀細節：屋頂設備、店門框與門邊盆栽、落水管、背面冷氣 */
function buildDetails() {
  roof({ x0: X0 - 0.1, x1: X1 + 0.1, z0: ZF - 0.1, z1: ZB + 0.1, y: TOP + 0.56, parapet: 0.35, color: C.band, coat: null,
    items: ['hut', 'acs', 'acs', 'tank', 'pipes', 'vent', 'vent', 'garden', 'garden'],
    avoid: [X0 + 4, X0 + 9, X1 - 9, X1 - 4].map((x, i) => { const z = Z + (i % 2 ? 2 : -2); return [x - 1, x + 1, z - 0.9, z + 0.9]; }) });
  const F = wall(X, ZF, X1 - X0, 0, TOP, '-z'), B = wall(X, ZB, X1 - X0, 0, TOP, '+z'), W = wall(X0, Z, ZB - ZF, 0, TOP, '-x');
  detail(() => {
    [X0 + 5, X1 - 6].forEach(x => { const u = X - x;   // 朝 -z 的牆，u 往西（-x）為正
      [-1.4, 0, 1.4].forEach(d => F.box(u + d, 1.25, 0.11, 0.09, 2.5, 0.06, FK.frame));
      F.box(u, 2.56, 0.1, 2.95, 0.12, 0.1, FK.frame);
      [-0.18, 0.18].forEach(d => F.box(u + d, 1.2, 0.16, 0.06, 0.5, 0.06, FK.steel));
      [-1.9, 1.9].forEach(d => { F.box(u + d, 0.22, 0.3, 0.45, 0.44, 0.45, FK.rust, true, 0.02); F.box(u + d, 0.64, 0.3, 0.55, 0.44, 0.5, FK.plant, true); });
    });
    F.box(0, GF + 0.05, 0.07, X1 - X0, 0.14, 0.14, C.band);
  });
  [-11.6, -3.4, 3.4, 11.6].forEach(u => downpipe(B, u)); downpipe(F, -11.6); downpipe(F, 11.6);
  [-8, -1, 6].forEach(u => acUnit(B, u, 2.9)); [-3, 3].forEach(u => acUnit(W, u, 2.9));
}

export default defineBuilding({
  id: 'lohas-shop',
  name: '樂活小舖',
  build,
  zones: [{ priority: 74, test: p => (p.x > X0 && p.x < X1 && p.z > ZF - 1.4 && p.z < ZB) ? '樂活小舖' : null }],
  map: [{ x: X, z: Z, w: X1 - X0, d: ZB - ZF, color: '#e8eadf', label: '樂活小舖' }],
});
