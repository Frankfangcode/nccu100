/**
 * 學思樓（商學院旁，八德道與指南路之間）。
 * 位置與大小沿用原本的預定地 (-62, -2)，14 × 12 公尺；入口朝八德道（-z）。
 * 外觀參考 OpenNCCU 3D 模型：4 層樓、暖灰褐色牆、平屋頂；二樓以上是 ㄇ 字形，
 * 中間朝指南路那一側凹進去，一樓屋頂是小小的屋頂花園；入口有淺色雨遮。
 */
import { basic, block, canvasTex, flat, plane } from '../../../render/kit.js';
import { boxC, circC } from '../../../core/collision.js';
import { defineBuilding } from '../../registry.js';
import { ROOFTOP, faceBox, nameSign, windowBlock } from '../../building-kit.js';
import { asPrefab } from '../../prefabs/index.js';
import { tree } from '../../vegetation.js';

const X = -62, Z = -2, W = 14, D = 12;
const X0 = X - W / 2, X1 = X + W / 2, ZF = Z - D / 2, ZB = Z + D / 2;   // ZF 正面（八德道側）、ZB 背面（指南路側）
const GF = 3.6, FL = 3.2, TOP = GF + FL * 3;                            // 一樓、二到四樓、屋頂高度
const C = { wall: '#d3c8bb', band: '#e9e4dc', glass: '#93abb8', base: '#a99d90', garden: '#7fb35c' };
const WALL = { style: 'grid', wall: C.wall, glass: C.glass, frame: C.band, sill: '#c2b6a8' };
const WING = 4.2, COURT_D = 6;                                          // ㄇ 字兩翼寬、中庭深

// 八德道立面，窗洞尺寸沿用 windowWall 的四個開間。
const BAYS = 4, BAY = W / BAYS;
const STEEL = '#516a76', TRIM = '#d8d5c9';

function entryGlass() {
  // 以平塗色塊表現氣窗、天空和遠樹，兩扇門共用一張貼圖。
  const map = canvasTex(256, 192, (g, w, h) => {
    g.fillStyle = '#7396a7';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#93b7c2';
    g.fillRect(0, 58, w, 36);
    g.fillStyle = '#587681';
    g.fillRect(0, 94, w, h);
    g.fillStyle = '#415c69';
    g.beginPath();
    g.moveTo(0, h);
    for (let i = 0; i <= 16; i++) {
      g.lineTo(i * 16, 102 + 12 * Math.sin(i * 1.45) + 9 * Math.cos(i * 2.7));
    }
    g.lineTo(w, h);
    g.fill();
    g.fillStyle = '#c0d2d5';
    g.fillRect(0, 115, w, 4);
    g.fillStyle = '#dbe5e6';
    for (let x = 6; x < w; x += 12) g.fillRect(x, 123, 6, 3);
  });
  return basic({ map });
}

function frontDetails() {
  const door = entryGlass();
  plane(3.08, 2.54, door, X, 1.33, ZF - 0.118, 0, Math.PI);
  // 入口、門楣與雨遮分層，招牌朝車道，從雨遮下也能辨識。
  block(X, 1.33, ZF - 0.028, 3.25, 2.66, 0.05, STEEL, 0.01);
  block(X, 2.91, ZF - 2.7, 3.24, 0.55, 0.15, STEEL, 0.014);
  nameSign('學思樓', X, 2.91, ZF - 2.795, '-z', { w: 1.86, h: 0.5, color: '#fff1ce' });
  asPrefab(() => {
    for (const dx of [-1.55, 0, 1.55]) block(X + dx, 1.33, ZF - 0.192, 0.075, 2.59, 0.11, TRIM);
    for (const y of [0.14, 2.23, 2.61]) block(X, y, ZF - 0.192, 3.18, 0.085, 0.11, TRIM);
    for (const side of [-1, 1]) {
      block(X + side * 0.13, 1.1, ZF - 0.275, 0.046, 0.54, 0.055, '#e3ba72');
      block(X + side * 1.71, 1.53, ZF - 0.13, 0.22, 3.06, 0.3, C.band, 0.018);
      block(X + side * 2.88, 3.06, ZF - 1.4, 0.19, 0.16, 2.6, TRIM);
    }
    block(X, 3.38, ZF - 1.42, 6.48, 0.07, 2.86, STEEL);
    // 窗框平面仍用原有的共用貼圖，窗楣、窗台實際向外伸出。
    for (let floor = 0; floor < 3; floor++) {
      const y = GF + FL * (floor + 0.5);
      for (let bay = 0; bay < BAYS; bay++) {
        const x = X0 + BAY * (bay + 0.5);
        block(x, y - 0.87, ZF - 0.135, 2.68, 0.115, 0.31, TRIM);
        block(x, y + 0.95, ZF - 0.21, 2.8, 0.12, 0.46, C.band);
        block(x, y + 0.87, ZF - 0.28, 2.66, 0.045, 0.1, STEEL);
        block(x, y + 0.07, ZF - 0.055, 0.068, 1.68, 0.115, TRIM);
      }
    }
  });
}

function build() {
  /* 一樓：完整量體，正面是玻璃入口 */
  windowBlock(X0, X1, 0, GF, ZF, ZB, { ...WALL, style: 'band', wall: C.base }, 3.5, 1);
  /* 二到四樓：ㄇ 字形（兩翼加正面橫棟），中庭朝指南路 */
  windowBlock(X0, X1, GF, TOP, ZF, ZB - COURT_D, WALL, 3.5, 3);
  windowBlock(X0, X0 + WING, GF, TOP, ZB - COURT_D, ZB, WALL, 3.5, 3);
  windowBlock(X1 - WING, X1, GF, TOP, ZB - COURT_D, ZB, WALL, 3.5, 3);
  // 每層樓之間的淺色飾帶與屋頂女兒牆
  for (let k = 1; k <= 3; k++) block(X, GF + FL * k - 0.1, ZF - 0.05, W + 0.1, 0.2, 0.12, C.band, 0);
  [[X, ZF + 0.15, W + 0.3, 0.3], [X0 + 0.15, Z, 0.3, D + 0.3], [X1 - 0.15, Z, 0.3, D + 0.3]].forEach(([x, z, w, d]) => block(x, TOP + 0.4, z, w, 0.8, d, C.band, 0.03));
  [X0 + WING - 0.15, X1 - WING + 0.15].forEach(x => block(x, TOP + 0.4, ZB - COURT_D / 2, 0.3, 0.8, COURT_D, C.band, 0.03));
  block(X, TOP + 0.4, ZB - COURT_D - 0.15, W - 2 * WING, 0.8, 0.3, C.band, 0.03);
  // 屋頂設備：水塔與兩個小機房
  block(X0 + 2.5, TOP + 1.1, ZF + 2.2, 2.4, 2.2, 2.4, '#c9c3ba', 0.04);
  block(X1 - 2.4, TOP + 0.8, ZF + 2.4, 2.2, 1.6, 1.6, '#c9c3ba', 0.03);
  /* 一樓屋頂花園（中庭） */
  faceBox(X0 + WING, X1 - WING, GF, GF + 0.35, ZB - COURT_D, ZB, ROOFTOP, null, 0.02);
  block(X, GF + 0.45, ZB - COURT_D / 2, W - 2 * WING - 0.8, 0.2, COURT_D - 0.8, C.garden, 0);
  [-1.6, 0, 1.6].forEach(dx => block(X + dx, GF + 0.75, ZB - 1.2, 0.9, 0.5, 0.9, '#5cb150', 0.02));
  block(X, GF + 0.95, ZB - 0.1, W - 2 * WING, 0.9, 0.12, '#dfe6e8', 0.01);   // 中庭欄杆
  /* 入口：雨遮、門、招牌 */
  block(X, GF - 0.35, ZF - 1.4, 6.4, 0.25, 2.8, C.band, 0.04);
  [-2.9, 2.9].forEach(dx => { block(X + dx, (GF - 0.5) / 2, ZF - 2.6, 0.25, GF - 0.5, 0.25, '#d9d6cf', 0.02); circC(X + dx, ZF - 2.6, 0.2); });
  frontDetails();
  // 入口前的石磚地與兩側花台
  flat(6.4, 3, '#c8c2b6', X, 0.03, ZF - 1.5);
  [-4.6, 4.6].forEach(dx => { block(X + dx, 0.3, ZF - 0.9, 2.6, 0.6, 1.2, '#bdb3a3', 0.03); block(X + dx, 0.7, ZF - 0.9, 2.3, 0.3, 0.9, '#5cb150', 0.02); });
  tree(X0 - 2, ZB - 1, 0.9); tree(X1 + 2, ZB - 1.5, 0.85);
  /* 碰撞 */
  boxC(X0, X1, ZF, ZB);
  [-4.6, 4.6].forEach(dx => boxC(X + dx - 1.3, X + dx + 1.3, ZF - 1.5, ZF));
}

export default defineBuilding({
  id: 'xuesi-hall',
  name: '學思樓',
  build,
  zones: [{ priority: 76, test: p => (Math.abs(p.x - X) < W / 2 + 2 && p.z > ZF - 2.6 && p.z < ZB + 2) ? '學思樓' : null }],
  map: [{ x: X, z: Z, w: W, d: D, color: '#d3c8bb', label: '學思樓' }],
});
