/**
 * 玫苑（側門內、大智樓西邊，靠指南路）。
 * 位置與大小沿用原本的預定地 (112, 7)，12 × 7 公尺；正面朝校內道路（-z）。
 * OpenNCCU 3D 模型沒有這棟，手邊也還沒有照片，先做成兩層樓的小建築：
 * 米白牆、玫瑰色飾帶與雨遮、門前兩個玫瑰花台。之後拿到實景照片再照特徵修正。
 */
import { SPH, block, flat, mk, toon } from '../../../render/kit.js';
import { boxC } from '../../../core/collision.js';
import { defineBuilding } from '../../registry.js';
import { FK, acUnit, detail, downpipe, roof, wall } from '../../facade-kit.js';
import { nameSign, windowBlock } from '../../building-kit.js';
import { asPrefab } from '../../prefabs/index.js';

const X = 112, Z = 7, W = 12, D = 7;
const X0 = X - W / 2, X1 = X + W / 2, ZF = Z - D / 2, ZB = Z + D / 2;
const GF = 3.6, TOP = GF + 3.2;
const C = { wall: '#f1e9dc', rose: '#d9707e', roseDark: '#b9566a', band: '#e2d6c4', glass: '#97b0bd' };

function build() {
  windowBlock(X0, X1, 0, GF, ZF, ZB, { style: 'grid', wall: C.wall, glass: C.glass, frame: '#fbf6ee', sill: C.band }, 3, 1, 0.05, { grille: 0.45, shade: 0.3, skip: (c, r, f) => f === '-z' && c === 2 });
  windowBlock(X0, X1, GF, TOP, ZF, ZB, { style: 'grid', wall: C.wall, glass: C.glass, frame: '#fbf6ee', sill: C.rose }, 3, 1, 0.05, { shade: 0.3, shadeColor: C.rose, ac: 0.2, skip: (c, r, f) => f === '-z' && (c === 1 || c === 2) });
  block(X, GF, ZF - 0.05, W + 0.2, 0.3, 0.14, C.rose, 0);                       // 一二樓之間的玫瑰色飾帶
  block(X, TOP + 0.3, Z, W + 0.3, 0.6, D + 0.3, C.rose, 0.04);                   // 女兒牆
  block(X + 3, TOP + 1.0, Z + 1, 2.4, 1.4, 2.4, '#e2d6c4', 0.03);                // 屋頂小屋
  /* 入口：木門、斜雨遮、招牌 */
  const DX = X - 1;   // 門偏西一點，讓開門前那根既有路燈 (114.5, 2.9)
  block(DX, 1.2, ZF - 0.04, 2, 2.4, 0.08, '#8a6a42', 0.01);
  const a = block(DX, 2.85, ZF - 0.55, 3, 0.12, 1.2, C.rose, 0.02); a.rotation.x = -0.35;   // 斜雨遮
  block(DX, 2.62, ZF - 1.1, 3, 0.22, 0.06, C.roseDark, 0);
  block(X, GF + 1.66, ZF - 0.05, 5.4, 1.9, 0.12, C.band, 0.02);   // 樓名底板
  nameSign('玫苑', X, GF + 1.6, ZF - 0.14, '-z', { w: 2.2, h: 0.9, color: '#8a3346' });
  flat(3.2, 1.6, '#d8cbb4', DX, 0.03, ZF - 0.8);
  /* 門前兩個玫瑰花台（東邊那個在路燈外側） */
  [X - 4.2, X + 4.6].forEach(x => {
    block(x, 0.3, ZF - 0.7, 3.2, 0.6, 1.1, '#c9b79c', 0.03);
    asPrefab(() => {
      [-1.1, 0, 1.1].forEach((dx, i) => {
        mk(SPH, toon('#5cb150'), x + dx, 0.8, ZF - 0.7, { out: 0.02 }).scale.set(0.5, 0.35, 0.45);
        mk(SPH, toon(i % 2 ? '#e8463c' : '#f08aa0'), x + dx + 0.15, 1.05, ZF - 0.85, {}).scale.setScalar(0.16);
      });
    });
    boxC(x - 1.6, x + 1.6, ZF - 1.25, ZF - 0.15);
  });
  details();
  boxC(X0, X1, ZF, ZB);
}

/** 外觀細節：屋頂小花園、側面花架窗台、門框與壁燈 */
function details() {
  const hut = [X + 1.6, X + 4.4, Z - 0.4, Z + 2.4];
  roof({ x0: X0 - 0.15, x1: X1 + 0.15, z0: ZF - 0.15, z1: ZB + 0.15, y: TOP + 0.6, parapet: 0.35, color: C.rose, coat: FK.coatGray, items: ['garden', 'garden', 'tank', 'vent'], avoid: [hut] });
  const H = wall(X + 3, Z - 0.2, 2.4, TOP + 0.6, TOP + 1.7, '-z');
  detail(() => { H.box(0, TOP + 1.12, 0.03, 0.75, 1.0, 0.06, FK.door); H.box(0, TOP + 1.76, -0.1, 2.7, 0.12, 0.5, C.roseDark); }, { on: TOP + 0.6 });
  const F = wall(X, ZF, W, 0, TOP, '-z'), L = wall(X0, Z, D, 0, TOP, '-x'), R = wall(X1, Z, D, 0, TOP, '+x'), B = wall(X, ZB, W, 0, TOP, '+z');
  downpipe(F, -5.8, 0.1, TOP); downpipe(F, 5.8, 0.1, TOP); downpipe(L, 0, 0.1); downpipe(R, 0, 0.1);
  [-4.5, 1.5].forEach(u => acUnit(B, u, 0.5));
  detail(() => {
    // 側面二樓的花架
    [L, R].forEach(S => [-1.75, 1.75].forEach(u => {
      S.box(u, GF + 0.4, 0.34, 2.2, 0.26, 0.3, '#8a6a42');
      [-0.7, 0, 0.7].forEach((du, i) => { S.box(u + du, GF + 0.62, 0.34, 0.5, 0.2, 0.28, FK.plant); S.box(u + du + 0.1, GF + 0.74, 0.4, 0.14, 0.12, 0.14, i % 2 ? '#e8463c' : '#f08aa0'); });
    }));
    // 木門的框、門把、壁燈（F 的 u 與世界 x 反向，門在 x = X - 1）
    [-0.08, 2.08].forEach(u => F.box(u, 1.22, 0.07, 0.14, 2.44, 0.14, FK.frame));
    F.box(1, 2.45, 0.07, 2.3, 0.12, 0.14, FK.frame);
    F.box(1, 1.2, 0.09, 0.05, 2.4, 0.03, '#6b4f30');
    [0.82, 1.18].forEach(u => F.box(u, 1.15, 0.12, 0.07, 0.3, 0.06, '#c69b3c'));
    F.box(2.5, 2.0, 0.1, 0.22, 0.34, 0.2, '#fff6dc', false, 0.015); F.box(2.5, 2.2, 0.11, 0.3, 0.07, 0.24, C.roseDark);
  });
}

export default defineBuilding({
  id: 'meiyuan',
  name: '玫苑',
  build,
  zones: [{ priority: 85, test: p => (Math.abs(p.x - X) < W / 2 && p.z > ZF - 2.4 && p.z < ZB) ? '玫苑' : null }],
  map: [{ x: X, z: Z, w: W, d: D, color: '#f1e9dc', label: '玫苑' }],
});
