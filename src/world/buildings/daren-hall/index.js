/**
 * 大仁樓。依兩張正立面照片建立簡化遊戲版，保留原預定地 (150, -13)。入口朝南。
 */
import { scene } from '../../../core/engine.js';
import { toon } from '../../../render/kit.js';
import { boxC } from '../../../core/collision.js';
import { defineBuilding } from '../../registry.js';
import { FK, acUnit, detail, downpipe, ironGrille, roof, wall, windows } from '../../facade-kit.js';
import { createDarenHall } from './model.js';
import { DAREN, localHeightAt } from './layout.js';

// 入口朝南（四維道那一側）。模型本身是入口朝 +z 建的，所以整棟轉 180 度，
// 碰撞和階梯高度也用同一個轉換：世界 = 中心 − 區域座標。
const toLocal = (x, z) => [DAREN.x - x, DAREN.z - z];
/** 用區域座標登記一塊方形碰撞（轉 180 度後 x、z 範圍都要反過來） */
const box = (lx0, lx1, lz0, lz1) => boxC(DAREN.x - lx1, DAREN.x - lx0, DAREN.z - lz1, DAREN.z - lz0);

function build() {
  const model = createDarenHall({ materialFactory: toon });
  model.position.set(DAREN.x, 0, DAREN.z);
  model.rotation.y = Math.PI;
  scene.add(model);
  details();
  const { width, depth } = DAREN;
  // 入口可爬上平台並靠近門，室內暫不開放。
  box(-width / 2, width / 2, -depth / 2, 2.64);
  box(-width / 2, -2.9, 2.64, depth / 2 + .33);
  box(2.9, width / 2, 2.64, depth / 2 + .33);
  [-1, 1].forEach(s => box(s * 3.14 - .17, s * 3.14 + .17, 3.50, DAREN.stairStart));
  // 平台入口方柱也要阻擋角色，避免靠牆時穿入柱體。
  [-1, 1].forEach(s => box(s * 2.55 - .23, s * 2.55 + .23, 2.92, 3.64));
}

/** 外觀細節（正面維持原本的簡潔造型，只加屋頂、側面與背面） */
function details() {
  const T = { x: DAREN.x, z: DAREN.z, th: Math.PI };
  roof({ x0: -13.35, x1: 13.35, z0: -3.82, z1: 3.82, y: 13.89, T, parapet: 0.35, color: '#efefea', coat: FK.coat, items: ['hut', 'tank', 'tank', 'acs', 'pipes', 'vent', 'vent', 'antenna'] });
  const L = wall(-13.02, 0, 7, 0, 12.6, '-x', T), R = wall(13.02, 0, 7, 0, 12.6, '+x', T), B = wall(0, -3.52, 26, 0, 12.6, '-z', T), F = wall(0, 3.52, 26, 0, 12.6, '+z', T);
  // 側面、背面的窗對齊 model.js 畫的位置
  const sash = { rows: 4, mull: 0, shade: 0.3, frame: '#efefea' };
  [L, R].forEach(S => windows(S, { ...sash, cols: 2, win: [0.203, 0.248, 0.594, 0.578], ac: 0.2 }));
  windows(B, { ...sash, cols: 8, win: [0.162, 0.248, 0.676, 0.578], ac: 0.12 });
  [-9.75, -3.25, 3.25, 9.75].forEach(u => ironGrille(B, u - 1.625, 1.46, 2.2, 1.75));
  downpipe(L, 0, 0.3, 12.9); downpipe(R, 0, 0.3, 12.9); downpipe(B, -6.5, 0.3, 12.9); downpipe(B, 6.5, 0.3, 12.9);
  [-9.75, 3.25].forEach(u => acUnit(B, u, 0.45, { h: 0.5 }));
  // 正面牆腳的矮花台
  detail(() => [-8, 8].forEach(u => {
    F.box(u, 0.28, 0.17, 9, 0.28, 0.3, FK.concrete);
    for (let du = -4; du <= 4.01; du += 1) F.box(u + du, 0.5, 0.17, 0.7, 0.2, 0.24, FK.plant);
  }));
}

export default defineBuilding({
  id: 'daren-hall',
  name: '大仁樓',
  build,
  heightAt(x, z) { return localHeightAt(...toLocal(x, z)); },
  zones: [{ priority: 95, test: p => Math.abs(p.x - DAREN.x) < 14.0 && p.z < DAREN.z + 4.0 && p.z > DAREN.z - 10.8 ? '大仁樓前' : null }],
  map: [{ x: DAREN.x, z: DAREN.z, w: DAREN.width, d: DAREN.depth, color: '#aeb4aa', label: '大仁樓' }],
});
