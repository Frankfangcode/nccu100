/**
 * 大智樓（側門內、指南路與校內道路之間）。
 * 位置與大小沿用原本的預定地 (150, 7)，26 × 7 公尺；正面朝校內道路（-z）。
 * 外觀參考 OpenNCCU 3D 模型：4 層樓的長條量體、灰白牆、每層一條水平帶窗；
 * 中央入口是紅磚色門框，屋頂兩端各有一個樓梯間小屋。
 */
import { block, flat } from '../../../render/kit.js';
import { boxC, circC } from '../../../core/collision.js';
import { defineBuilding } from '../../registry.js';
import { FK, acUnit, detail, downpipe, roof, wall, windows } from '../../facade-kit.js';
import { faceBox, nameSign, windowBlock, windowWall } from '../../building-kit.js';

const X = 150, Z = 7, W = 26, D = 7;
const X0 = X - W / 2, X1 = X + W / 2, ZF = Z - D / 2, ZB = Z + D / 2;
const GF = 3.6, FL = 3.2, TOP = GF + FL * 3;
const C = { wall: '#e4e2dc', band: '#cfccc4', glass: '#88a7b8', red: '#d07a6e', redDark: '#b46357' };
const BAND = { style: 'band', wall: C.wall, glass: C.glass, frame: '#d9d6cf', sill: C.band };

function build() {
  /* 主量體：一樓加二到四樓 */
  // 水平帶窗配深一點的遮陽板，門口和樓名板的格子讓出來
  windowBlock(X0, X1, 0, GF, ZF, ZB, { ...BAND, wall: '#d6d2c8' }, 3.6, 1, 0.05, { skip: (c, r, f) => f === '-z' && c >= 2 && c <= 4 });
  windowBlock(X0, X1, GF, TOP, ZF, ZB, BAND, 3.6, 3, 0.05, { shade: 0.55, skip: (c, r, f) => f === '-z' && r === 0 && c === 3 });
  block(X, TOP + 0.35, Z, W + 0.3, 0.7, D + 0.3, C.band, 0.04);                // 女兒牆
  /* 兩端樓梯間：正面一條直窗，突出屋頂 */
  const stair = windowWall({ style: 'strip', wall: '#ece9e2', glass: C.glass, frame: '#d9d6cf', sill: C.band }, 1, 4);
  [X0 + 1.6, X1 - 1.6].forEach(x => {
    faceBox(x - 1.6, x + 1.6, 0, TOP + 0.4, ZF - 0.5, ZF + 0.2, '#ece9e2', { nz: stair }, 0.04);
    block(x, TOP + 1.3, ZF + 1.8, 3.2, 2.6, 3.2, '#d6d2c8', 0.04);             // 屋頂樓梯間小屋
  });
  /* 中央入口：紅磚色門框、雨遮、招牌 */
  faceBox(X - 2.6, X + 2.6, 0, GF + 0.4, ZF - 0.6, ZF, C.red, null, 0.03);
  block(X, 1.3, ZF - 0.63, 3.4, 2.6, 0.06, '#4f6370', 0.01);
  block(X, 1.3, ZF - 0.67, 0.08, 2.6, 0.04, '#e4e2dc', 0);
  block(X, GF + 0.55, ZF - 1.3, 6, 0.2, 1.6, C.redDark, 0.03);
  block(X, GF + 1.68, ZF - 0.06, 3.9, 1.8, 0.14, C.band, 0.02);   // 樓名底板
  nameSign('大智樓', X, GF + 1.6, ZF - 0.15, '-z', { w: 3.2, h: 0.9, color: '#4a3f33' });
  flat(6, 2.2, '#cfc8bb', X, 0.03, ZF - 1.4);
  [-1.5, 1.5].forEach(dx => { block(X + dx, 0.25, ZF - 2.4, 0.5, 0.5, 0.5, '#bdb3a3', 0.02); circC(X + dx, ZF - 2.4, 0.3); });
  details();
  /* 碰撞 */
  boxC(X0, X1, ZF, ZB);
  [X0 + 1.6, X1 - 1.6].forEach(x => boxC(x - 1.6, x + 1.6, ZF - 0.5, ZF));
  boxC(X - 2.6, X + 2.6, ZF - 0.6, ZF);
}

/** 外觀細節：屋頂太陽能板、樓梯間直窗、垂直壁柱旁的落水管、腳踏車架 */
function details() {
  const huts = [X0 + 1.6, X1 - 1.6];
  roof({ x0: X0 - 0.15, x1: X1 + 0.15, z0: ZF - 0.15, z1: ZB + 0.15, y: TOP + 0.7, parapet: 0.4, coat: FK.coatGray, items: ['solar', 'solar', 'solar', 'acs', 'tank', 'pipes', 'vent'], avoid: huts.map(x => [x - 1.7, x + 1.7, ZF - 0.5, ZF + 3.5]) });
  huts.forEach((x, i) => {
    roof({ x0: x - 1.6, x1: x + 1.6, z0: ZF + 0.2, z1: ZF + 3.4, y: TOP + 2.6, parapet: 0.25, t: 0.16, coat: FK.coatGray, items: [i ? 'antenna' : 'vent'] });
    windows(wall(x, ZF - 0.5, 3.2, 0, TOP + 0.4, '-z'), { cols: 1, rows: 4, win: [[22 / 128, 20 / 128, 24 / 128, 86 / 128], [82 / 128, 20 / 128, 24 / 128, 86 / 128]], mull: 0, shade: 0.25, frame: '#d9d6cf' });
    const H = wall(x, ZF + 3.4, 3.2, TOP + 0.7, TOP + 2.6, '+z');   // 屋頂小屋的門
    detail(() => { H.box(0, TOP + 1.6, 0.03, 0.95, 1.8, 0.06, FK.door); H.box(0.28, TOP + 1.55, 0.08, 0.08, 0.18, 0.04, FK.steel); }, { on: TOP + 0.7 });
  });
  const F = wall(X, ZF, W, 0, TOP, '-z'), L = wall(X0, Z, D, 0, TOP, '-x'), R = wall(X1, Z, D, 0, TOP, '+x');
  [-9.55, 9.55].forEach(u => downpipe(F, u, 0.1, TOP));
  downpipe(L, 0, 0.1); downpipe(R, 0, 0.1);
  [-1.7, 1.7].forEach(u => { acUnit(L, u, 0.55); acUnit(R, u, 0.55); });
  const P = wall(X, ZF - 0.6, 5.2, 0, GF, '-z');
  detail(() => {
    [-1.77, 1.77].forEach(u => P.box(u, 1.35, 0.09, 0.14, 2.7, 0.14, FK.frame));
    P.box(0, 2.68, 0.09, 3.68, 0.14, 0.14, FK.frame);
    [-0.22, 0.22].forEach(u => P.box(u, 1.2, 0.11, 0.07, 0.6, 0.06, FK.steel));
    // 貼牆的腳踏車架
    [-6.4, 6.4].forEach(u => {
      F.box(u, 0.12, 0.5, 4.2, 0.06, 0.08, FK.metal);
      for (let du = -1.8; du <= 1.81; du += 0.6) { [0.15, 0.62].forEach(o => F.box(u + du, 0.36, o, 0.05, 0.66, 0.05, FK.metal)); F.box(u + du, 0.69, 0.385, 0.05, 0.05, 0.52, FK.metal); }
    });
  });
}

export default defineBuilding({
  id: 'dazhi-hall',
  name: '大智樓',
  build,
  zones: [{ priority: 78, test: p => (Math.abs(p.x - X) < W / 2 && p.z > ZF - 2.6 && p.z < ZB) ? '大智樓' : null }],
  map: [{ x: X, z: Z, w: W, d: D, color: '#e4e2dc', label: '大智樓' }],
});
