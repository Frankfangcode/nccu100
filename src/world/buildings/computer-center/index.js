/**
 * 電算中心與資訊大樓（地圖 A14、B14），兩棟連在一起，當成一個建築群。
 *
 * 外觀重點（對照 photos/）：
 *   電算中心塔樓（西側，約 8 層）
 *     - 正面朝南，一樓退縮有柱子和玻璃門，前面有台階
 *     - 二樓一圈帶狀窗，中段白色磁磚實牆，中間灰色石框，框內四扇窗與兩個菱形
 *     - 頂部兩層往內退，有格柵窗；最上方中央凸起的帽頂，帽頂下有通風格柵
 *     - 東側一根半圓柱，上方有扇形窗
 *   連接翼（四層，正面是一層層的開放走廊）
 *   資訊大樓（東北端，頂上「資訊大樓」四個字，屋頂一個圓形水塔）
 *
 * 座標：各部位的區域座標 lx 往西為正，lz 往北為正；正面（南）是 -lz。
 */
import * as THREE from 'three';
import { scene } from '../../../core/engine.js';
import { GRAD, SPH, basic, block, canvasTex, hText, mk, plane, toon } from '../../../render/kit.js';
import { boxC, obbC } from '../../../core/collision.js';
import { tree } from '../../vegetation.js';
import { defineBuilding } from '../../registry.js';
import { BD_TH, alongBd, bdLocal } from '../../layout.js';
import { FK, acUnit, awning, detail, downpipe, roof, wall, windows } from '../../facade-kit.js';

// 三個部位的中心（世界座標）與尺寸
// 八德道依模型拉直後（原本往指南路斜），後棟跟著往北，塔樓、連接翼、資訊大樓一起往北收，正面廣場位置不變
const TOWER = { x: 70, z: -30.8, w: 18, d: 14 };
const WING = { x: 54, z: -28.3, w: 14, d: 9, h: 13 };
const INFO = { x: 40, z: -26.8, w: 14, d: 12, h: 15.5 };   // 往南退，讓出八德道邊的後棟和人行道
const STEPS = { w: 12, depth: 3.6 };   // 塔樓正面台階
// 背面（西側，面向電算中心後面的校內道路）：沿人行道的一長條後棟，前面一排白磁磚方柱撐著深色石材橫樑
const BACK = { x0: 80, x1: 87.4, z0: -39.5, z1: -19, h: 11.4 };
const PILLAR_X = 88.0;                        // 方柱中心線（在人行道邊上）
const DOOR = { z0: -31.3, z1: -27.7, x0: 85.6 };   // 後門：往裡退，前面五階台階
const BACK_STEP = 0.48, BACK_RISE = 0.16;
// 北面（面向八德道）：跟背面一樣的方柱框架後棟，沿著八德道排。x 是八德道中心線上的位置，v 是往南的偏移
const NORTH = { x0: 33, x1: 85.8, pillarV: 6.0, wallV: 7.0, backV: 11.0, bays: 13 };
const NDOOR = { bay: 7, doorV: 9.4, landV: 7.9 };   // 後門那一格
const nStep = (NORTH.x1 - NORTH.x0 - 0.6) / NORTH.bays;
const nPillarX = i => NORTH.x0 + 0.3 + i * nStep;

const C = { tile: '#e9eae7', trim: '#a9a8a2', dark: '#3a3d42', glass: '#9eb6c0', shadow: '#d9d8d2' };

/** 白色馬賽克磁磚（很淡的格紋，讓大片白牆不會太空） */
function tileMat(rx, ry) {
  const t = canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = C.tile; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(150,150,140,.12)';
    for (let i = 0; i < w; i += 8) { g.fillRect(i, 0, 1, h); g.fillRect(0, i, w, 1); }
  }, [rx, ry]);
  return new THREE.MeshToonMaterial({ map: t, gradientMap: GRAD });
}

/** 一排窗戶（白牆上的深色窗框），一格 = 3 公尺寬、3 公尺高 */
function windowRowMat(rx, ry) {
  const t = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = C.tile; g.fillRect(0, 0, w, h);
    g.fillStyle = C.dark; g.fillRect(14, 40, 100, 56);
    g.fillStyle = C.glass; g.fillRect(20, 46, 42, 44); g.fillRect(66, 46, 42, 44);
    g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(20, 46, 88, 10);
  }, [rx, ry]);
  return new THREE.MeshToonMaterial({ map: t, gradientMap: GRAD });
}

/** 連接翼正面：一層層的開放走廊（白色樓板＋深色走廊＋藍色欄杆） */
function corridorMat(rx, ry) {
  const t = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#4b4f55'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#7d8a94'; g.fillRect(0, 30, w, 44);
    g.fillStyle = '#5c86b8'; g.fillRect(0, 74, w, 8);
    g.fillStyle = '#e9e8e3'; g.fillRect(0, 82, w, 46);
    g.fillStyle = '#cfcfca'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 6, 82);
  }, [rx, ry]);
  return new THREE.MeshToonMaterial({ map: t, gradientMap: GRAD });
}

/** 菱形裝飾（轉 45 度的小方塊） */
function diamond(parent, x, y, z) {
  const m = block(x, y, z, 1.1, 1.1, 0.25, C.trim, 0.02, parent);
  m.rotation.z = Math.PI / 4;
}

function buildTower() {
  const G = new THREE.Group(); G.position.set(TOWER.x, 0, TOWER.z); scene.add(G);
  const { w: W, d: D } = TOWER, F = -D / 2;   // F = 正面的 lz
  const TILE = tileMat(W / 2, 8), TRIM = toon(C.trim);

  /* 一樓：退縮的玻璃門廳、柱子、石材基座 */
  block(0, 2.1, 1, W - 3, 4.2, D - 3, toon('#5d6168'), 0.03, G);
  block(0, 1.8, F + 1.56, 8, 3, 0.1, basic({ color: C.glass }), 0, G);
  block(-6, 1.8, F + 1.56, 2.6, 3, 0.1, basic({ color: '#7fa7b5' }), 0, G);
  [-W / 2 + 0.6, -3.4, 3.4, W / 2 - 0.6].forEach(lx => block(lx, 2.1, F + 0.6, 1.1, 4.2, 1.1, TILE, 0.03, G));
  block(0, 0.4, F + 1.2, W, 0.8, 0.5, toon('#8d8c86'), 0.02, G);
  /* 二樓：帶狀窗，上面一道灰色石材線板 */
  block(0, 5.9, 0, W, 3.4, D, windowRowMat(W / 3, 1), 0.04, G);
  block(0, 7.75, 0, W + 0.6, 0.3, D + 0.6, TRIM, 0.02, G);
  /* 中段：白色實牆，正面灰色石框、四扇窗、兩個菱形 */
  block(0, 13.3, 0, W, 11, D, TILE, 0.05, G);
  const fz = F - 0.05;
  [[-3.3, 0.4], [3.3, 0.4]].forEach(([lx]) => block(lx, 13.3, fz, 0.6, 8.6, 0.25, TRIM, 0.02, G));
  [8.7, 17.9].forEach(y => block(0, y, fz, 7.2, 0.6, 0.25, TRIM, 0.02, G));
  block(0, 13.3, fz, 0.15, 8, 0.15, toon(C.shadow), 0, G);
  const win = basic({ color: '#7f9aa6' });
  [[-1.6, 16], [1.6, 16], [-1.6, 10.8], [1.6, 10.8]].forEach(([lx, y]) => {
    block(lx, y, fz - 0.02, 2.2, 2.2, 0.12, toon(C.dark), 0, G);
    block(lx, y + 0.1, fz - 0.06, 1.9, 1.7, 0.06, win, 0, G);
  });
  diamond(G, -1.6, 13.4, fz - 0.1); diamond(G, 1.6, 13.4, fz - 0.1);
  block(0, 18.95, 0, W + 0.6, 0.3, D + 0.6, TRIM, 0.02, G);
  /* 頂部兩層：往內退。左右兩格是白框窗，中間兩根高柱一路伸到帽頂 */
  block(0, 22.3, 1.2, W, 6.4, D - 2.4, windowRowMat(W / 3, 2), 0.04, G);
  [-W / 2 + 0.6, W / 2 - 0.6].forEach(lx => block(lx, 22.3, F + 0.6, 1.2, 6.4, 1.2, TILE, 0.03, G));
  [-1, 1].forEach(sx => {
    const bx = sx * 6.1;   // 左右兩格的中心
    block(bx, 20.1, F + 0.8, 4.6, 0.5, 1, TILE, 0.02, G);
    block(bx, 22.6, F + 0.9, 4.6, 0.25, 0.6, TILE, 0, G);
    block(bx, 22.3, F + 0.9, 0.25, 4.8, 0.6, TILE, 0, G);
  });
  // 中央：疊兩層的線腳托住上面
  block(0, 19.4, F - 0.15, 8.6, 0.5, 0.9, TILE, 0.02, G);
  block(0, 19.85, F + 0.05, 7.8, 0.4, 0.7, TILE, 0.02, G);
  block(0, 21.6, F + 0.7, 7.2, 0.9, 1.3, TILE, 0.02, G);
  for (let lx = -2.2; lx <= 2.2; lx += 2.2) block(lx, 23.6, F + 1.2, 0.35, 3.4, 0.35, TILE, 0, G);
  [-3.6, 3.6].forEach(lx => block(lx, 24.1, F + 0.6, 1.3, 10, 1.3, TILE, 0.03, G));
  block(0, 25.65, 0, W + 0.04, 0.7, D + 0.04, TILE, 0.04, G);
  /* 帽頂：兩根高柱之間的凸起量體，下緣通風格柵，上緣挑出的蓋板 */
  block(0, 27.3, 0.4, 7.2, 2.6, D - 3.2, TILE, 0.04, G);
  block(0, 26.6, F + 1.12, 6.2, 0.7, 0.1, toon('#55585d'), 0, G);
  for (let lx = -2.8; lx <= 2.8; lx += 0.4) block(lx, 26.6, F + 1.08, 0.1, 0.6, 0.06, TILE, 0, G);
  block(0, 29.15, 0.4, 9, 0.6, D - 2, TILE, 0.04, G);
  /* 東南角的圓柱：整棟高，頂端扇形窗，下面一個圓形裝飾 */
  const CX = -W / 2 - 0.6, CZ = F + 2.4, CR = 2.2;
  mk(new THREE.CylinderGeometry(CR, CR, 27.4, 24), TILE, CX, 13.7, CZ, { parent: G, out: 0.04 });
  block(CX, 27.5, CZ, CR * 2 + 0.3, 0.3, CR * 2 + 0.3, TRIM, 0.02, G);
  const fan = canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = '#8a8983';
    g.beginPath(); g.moveTo(w / 2, h - 6); g.arc(w / 2, h - 6, 120, Math.PI * 1.22, Math.PI * 1.78); g.closePath(); g.fill();
    g.fillStyle = '#3f5560'; g.beginPath(); g.moveTo(w / 2, h - 14); g.arc(w / 2, h - 14, 104, Math.PI * 1.25, Math.PI * 1.75); g.closePath(); g.fill();
  });
  const fp = plane(2.6, 2.6, basic({ map: fan, transparent: true }), 0, 0, 0, 0, Math.PI);
  scene.remove(fp); fp.position.set(CX, 23.6, CZ - CR - 0.02); G.add(fp);
  mk(new THREE.TorusGeometry(0.42, 0.12, 8, 20), TRIM, CX, 21.6, CZ - CR - 0.05, { parent: G });
  /* 西側：較低的階梯量體 */
  block(W / 2 + 2.5, 8.5, 2, 5, 17, D - 4, windowRowMat(4, 5), 0.04, G);
  /* 正面台階 */
  for (let i = 0; i < 3; i++) block(0, 0.1 * (i + 1), F - (STEPS.depth - i * 1.2) / 2, STEPS.w, 0.2 * (i + 1), STEPS.depth - i * 1.2, toon('#b9b7b0'), 0.01, G);
  /* 「電子計算機中心」石牌 */
  block(-8.5, 0.9, F - 5.5, 4.4, 1.6, 0.4, toon('#d5d4cf'), 0.02, G);
  const sign = plane(4, 0.9, basic({ map: hText('電子計算機中心', '#2f4f7a', '900 72px "Noto Sans TC", sans-serif', 720, 130, 50), transparent: true }), 0, 0, 0, 0, Math.PI);
  scene.remove(sign); sign.position.set(-8.5, 1, F - 5.72); G.add(sign);
}

function buildWing() {
  const G = new THREE.Group(); G.position.set(WING.x, 0, WING.z); scene.add(G);
  const { w, d, h } = WING;
  const front = corridorMat(w / 3, h / 3.2), side = windowRowMat(d / 3, h / 3.2), roof = toon('#d7d6d0');
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, roof, roof, side, front]);
  m.position.y = h / 2; m.castShadow = m.receiveShadow = true; G.add(m);
  block(0, h + 0.3, 0, w + 0.4, 0.6, d + 0.4, tileMat(w / 2, 1), 0.03, G);
}

function buildInfo() {
  const G = new THREE.Group(); G.position.set(INFO.x, 0, INFO.z); scene.add(G);
  const { w, d, h } = INFO;
  // 寬多 6 公分：西面和沿路後棟的西端原本同平面，會閃爍
  block(0, (h - 4) / 2, 0, w + 0.06, h - 4, d, windowRowMat(w / 3, (h - 4) / 3), 0.05, G);
  // 頂上的實牆帶，正面寫「資訊大樓」
  block(0, h - 2, 0, w + 0.06, 4, d, tileMat(w / 2, 2), 0.05, G);
  block(0, h + 0.15, 0, w + 0.4, 0.3, d + 0.4, toon(C.trim), 0.02, G);
  const word = plane(9.5, 2.2, basic({ map: hText('資訊大樓', '#3e4248', '900 150px "Noto Serif TC", "Noto Sans TC", serif', 900, 210, 90), transparent: true }), 0, 0, 0, 0, Math.PI);
  scene.remove(word); word.position.set(0, h - 1.9, -d / 2 - 0.05); G.add(word);
  // 屋頂的圓形水塔
  mk(new THREE.CylinderGeometry(2.4, 2.4, 1.6, 24), tileMat(4, 1), w / 2 - 3, h + 1.1, -1, { parent: G, out: 0.04 });
  mk(new THREE.CylinderGeometry(0.9, 0.9, 1.2, 12), toon('#c9c8c2'), w / 2 - 3, h + 0.6, -1, { parent: G });
  // 一樓入口
  block(-2, 1.5, -d / 2 - 0.05, 4, 3, 0.1, basic({ color: C.glass }), 0, G);
}

/** 背面後棟（照片：白色馬賽克磁磚、兩層樓高的方柱框架、深色石材橫樑、柱間種竹子的花台、圓形壁燈） */
function buildBack() {
  const { x0, x1, z0, z1, h } = BACK, GRANITE = toon('#5b5955'), CAP = toon('#8d8b85');
  // 背面的馬賽克磁磚格線比正面明顯（照片近看），一格約 30 公分
  const mosaic = (rx, ry) => new THREE.MeshToonMaterial({ gradientMap: GRAD, map: canvasTex(64, 64, (g, w, hh) => {
    g.fillStyle = C.tile; g.fillRect(0, 0, w, hh);
    g.fillStyle = 'rgba(120,122,125,.45)'; for (let i = 0; i < w; i += 8) { g.fillRect(i, 0, 1, hh); g.fillRect(0, i, w, 1); }
  }, [rx, ry]) });
  const TILE = mosaic(6, 3), PILLAR = mosaic(1, 8);
  const win = windowRowMat((z1 - z0) / 3, 2);
  // 主體：一、二樓是整排窗，三樓以上白牆加帶窗；後門那一格往裡退
  const body = (za, zb, xe) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(xe - x0, 7.6, zb - za), [windowRowMat((zb - za) / 3, 2), TILE, TILE, TILE, TILE, TILE]);
    m.position.set((x0 + xe) / 2, 3.8, (za + zb) / 2); m.castShadow = m.receiveShadow = true; scene.add(m);
    boxC(x0, xe, za, zb);
  };
  body(z0, DOOR.z0, x1); body(DOOR.z1, z1, x1); body(DOOR.z0, DOOR.z1, DOOR.x0);
  block(DOOR.x0 + 0.03, 1.5, (DOOR.z0 + DOOR.z1) / 2, 0.06, 2.6, 2.4, basic({ color: '#8fa3ab' }), 0);
  block(DOOR.x0 + 0.05, 1.5, (DOOR.z0 + DOOR.z1) / 2, 0.06, 2.6, 0.08, C.dark, 0);
  // 一樓窗上的深色石材線板
  block(x1 + 0.08, 3.7, (DOOR.z1 + z1) / 2, 0.25, 0.3, z1 - DOOR.z1, GRANITE, 0.01);
  block(x1 + 0.08, 3.7, (z0 + DOOR.z0) / 2, 0.25, 0.3, DOOR.z0 - z0, GRANITE, 0.01);
  // 三樓以上
  const top = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h - 7.6, z1 - z0), [win, TILE, TILE, TILE, TILE, TILE]);
  top.position.set((x0 + x1) / 2, (7.6 + h) / 2, (z0 + z1) / 2); top.castShadow = top.receiveShadow = true; scene.add(top);
  block((x0 + x1) / 2, h + 0.2, (z0 + z1) / 2, x1 - x0 + 0.4, 0.4, z1 - z0 + 0.4, toon(C.trim), 0.03);

  // 方柱框架：柱子落在人行道邊，柱頂一道連續的石材橫樑，每根柱子再一根短樑接回牆面
  const n = 8, step = (z1 - z0 - 0.6) / (n - 1), bayMid = [];
  for (let i = 0; i < n; i++) {
    const z = z0 + 0.3 + i * step;
    block(PILLAR_X, 3.7, z, 0.9, 7.4, 0.9, PILLAR, 0.03);
    block((x1 + PILLAR_X) / 2, 7.2, z, PILLAR_X - x1 + 0.4, 0.55, 0.5, GRANITE, 0.02);
    // 圓形壁燈（面向道路）
    const l = mk(SPH, toon('#4a4d52'), PILLAR_X + 0.47, 3.6, z); l.scale.set(0.08, 0.2, 0.2);
    mk(SPH, toon('#f4efe0', { emissive: '#ffe6a8', emissiveIntensity: 0.4 }), PILLAR_X + 0.52, 3.6, z).scale.set(0.05, 0.14, 0.14);
    boxC(PILLAR_X - 0.45, PILLAR_X + 0.45, z - 0.45, z + 0.45);
    if (i) bayMid.push(z - step / 2);
  }
  block(PILLAR_X, 7.75, (z0 + z1) / 2, 1.0, 0.6, z1 - z0, GRANITE, 0.03);

  // 柱間的花台：白磁磚矮牆、石材壓頂、裡面是竹子
  const BAMBOO = ['#4c7a3a', '#5a8a44', '#43703a'];
  bayMid.forEach(zc => {
    if (zc > DOOR.z0 && zc < DOOR.z1) return;
    const len = step - 0.95;
    block((x1 + PILLAR_X + 0.45) / 2, 0.42, zc, PILLAR_X + 0.45 - x1, 0.84, len, TILE, 0.02);
    block((x1 + PILLAR_X + 0.45) / 2 + 0.05, 0.9, zc, PILLAR_X + 0.5 - x1, 0.12, len + 0.1, CAP, 0.01);
    for (let k = 0; k < 4; k++) { const s = mk(SPH, toon(BAMBOO[k % 3]), x1 + 0.45, 1.35 + (k % 2) * 0.3, zc - len / 2 + 0.4 + k * (len - 0.8) / 3, { out: 0.03 }); s.scale.set(0.38, 0.75, 0.55); }
    boxC(x1, PILLAR_X + 0.45, zc - len / 2, zc + len / 2);
  });

  // 後門台階
  for (let k = 0; k < 5; k++) {
    const xa = 88.4 - (k + 1) * BACK_STEP;
    block((xa + 88.4) / 2, BACK_RISE * (k + 1) / 2, (DOOR.z0 + DOOR.z1) / 2, 88.4 - xa, BACK_RISE * (k + 1), DOOR.z1 - DOOR.z0, toon('#c9c7c0'), 0.01);
  }
  block((DOOR.x0 + 86) / 2, 0.4, (DOOR.z0 + DOOR.z1) / 2, 86 - DOOR.x0, 0.8, DOOR.z1 - DOOR.z0, toon('#c9c7c0'), 0.01);
  // 「往電算中心」指示牌（貼在門邊的柱子上，箭頭指向南邊的塔樓正門）
  const sign = canvasTex(160, 128, (g, w, h2) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h2); g.strokeStyle = '#777'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h2 - 4);
    g.fillStyle = '#222'; g.font = '700 30px "Noto Sans TC",sans-serif'; g.textAlign = 'center'; g.fillText('往電算中心', w / 2, 44);
    g.fillStyle = '#d33a35'; g.fillRect(40, 72, 70, 16); g.beginPath(); g.moveTo(110, 60); g.lineTo(140, 80); g.lineTo(110, 100); g.closePath(); g.fill();
  });
  plane(0.5, 0.4, basic({ map: sign }), PILLAR_X + 0.46, 1.6, DOOR.z1 + 0.85, 0, Math.PI / 2);
}

/** 北面後棟：沿八德道的方柱框架（照片：八德道上那一長排白磁磚方柱、竹子花台、圓形壁燈、中間一個後門） */
function buildNorth() {
  const { x0, x1, pillarV, wallV, backV, bays } = NORTH, COS = Math.cos(BD_TH), TH = -BD_TH;
  const GRANITE = toon('#5b5955'), CAP = toon('#8d8b85');
  const mosaic = (rx, ry) => new THREE.MeshToonMaterial({ gradientMap: GRAD, map: canvasTex(64, 64, (g, w, hh) => {
    g.fillStyle = C.tile; g.fillRect(0, 0, w, hh);
    g.fillStyle = 'rgba(120,122,125,.45)'; for (let i = 0; i < w; i += 8) { g.fillRect(i, 0, 1, hh); g.fillRect(0, i, w, 1); }
  }, [rx, ry]) });
  const TILE = mosaic(6, 3), PILLAR = mosaic(1, 8);
  /** 沿路的方塊：中心線位置 xa～xb、偏移 va～vb（往南）、高度 y0～y1 */
  const seg = (xa, xb, va, vb, y0, y1, mats, collide) => {
    const [wx, wz] = alongBd((xa + xb) / 2, (va + vb) / 2), len = (xb - xa) / COS;
    const m = new THREE.Mesh(new THREE.BoxGeometry(len, y1 - y0, vb - va), mats);
    m.position.set(wx, (y0 + y1) / 2, wz); m.rotation.y = TH; m.castShadow = m.receiveShadow = true; scene.add(m);
    if (collide) obbC(wx, wz, len / 2, (vb - va) / 2, TH);
    return m;
  };
  // 方塊的 +z 面朝八德道（局部 +z = 往北）
  const front = (mat, rest) => [rest, rest, rest, rest, mat, rest];
  const dA = nPillarX(NDOOR.bay) + 0.45, dB = nPillarX(NDOOR.bay + 1) - 0.45;
  // 主體：一、二樓整排窗，後門那一格往裡退
  seg(x0, dA, wallV, backV, 0, 7.6, front(windowRowMat((dA - x0) / 3, 2), TILE), true);
  seg(dB, x1, wallV, backV, 0, 7.6, front(windowRowMat((x1 - dB) / 3, 2), TILE), true);
  seg(dA, dB, NDOOR.doorV, backV, 0, 7.6, TILE, true);
  seg(dA, dB, wallV, NDOOR.doorV, 3.4, 7.6, TILE, false);   // 門上方的牆
  seg(dA + 0.3, dB - 0.3, NDOOR.doorV - 0.05, NDOOR.doorV, 0.8, 3.2, basic({ color: '#8fa3ab' }), false);
  seg(x0, dA, wallV - 0.25, wallV, 3.55, 3.85, GRANITE, false);
  seg(dB, x1, wallV - 0.25, wallV, 3.55, 3.85, GRANITE, false);
  seg(x0, x1, wallV, backV, 7.6, 11.4, front(windowRowMat((x1 - x0) / 3, 1), TILE), true);
  seg(x0 - 0.2, x1 + 0.2, wallV - 0.2, backV + 0.2, 11.4, 11.8, toon(C.trim), false);
  // 方柱、短樑、圓形壁燈
  for (let i = 0; i <= bays; i++) {
    const x = nPillarX(i);
    seg(x - 0.45 * COS, x + 0.45 * COS, pillarV - 0.45, pillarV + 0.45, 0, 7.4, PILLAR, true);
    seg(x - 0.25, x + 0.25, pillarV, wallV + 0.1, 6.95, 7.5, GRANITE, false);
    const [lx, lz] = alongBd(x, pillarV - 0.47);
    mk(SPH, toon('#4a4d52'), lx, 3.6, lz).scale.set(0.2, 0.2, 0.08);
    mk(SPH, toon('#f4efe0', { emissive: '#ffe6a8', emissiveIntensity: 0.4 }), lx, 3.6, lz + 0.05).scale.set(0.14, 0.14, 0.05);
  }
  seg(x0, x1, pillarV - 0.5, pillarV + 0.5, 7.45, 8.05, GRANITE, false);
  // 柱間花台（竹子）
  const BAMBOO = ['#4c7a3a', '#5a8a44', '#43703a'];
  for (let i = 0; i < bays; i++) {
    if (i === NDOOR.bay) continue;
    const xa = nPillarX(i) + 0.48, xb = nPillarX(i + 1) - 0.48;
    seg(xa, xb, pillarV - 0.45, wallV, 0, 0.84, TILE, true);
    seg(xa - 0.05, xb + 0.05, pillarV - 0.5, wallV, 0.84, 0.96, CAP, false);
    for (let k = 0; k < 4; k++) {
      const [bx, bz] = alongBd(xa + 0.4 + k * (xb - xa - 0.8) / 3, wallV - 0.45);
      mk(SPH, toon(BAMBOO[k % 3]), bx, 1.35 + (k % 2) * 0.3, bz, { out: 0.03 }).scale.set(0.55, 0.75, 0.38);
    }
  }
  // 後門台階與平台
  for (let k = 0; k < 5; k++) seg(dA, dB, pillarV - 0.5 + k * BACK_STEP, NDOOR.landV, 0, BACK_RISE * (k + 1), toon('#c9c7c0'), false);
  seg(dA, dB, NDOOR.landV, NDOOR.doorV, 0, 0.8, toon('#c9c7c0'), false);
}

/** 外觀細節：立體窗、走廊樓板與欄杆、入口門框、屋頂設備。窗的比例照各貼圖的像素 ÷ 128。 */
function buildDetails() {
  const P = v => v / 128, TR = '#e9eae7';
  const O = { win: [P(14), P(40), P(100), P(56)], shade: 0.32, sill: 0.18, jamb: 0.08, mull: 1, frame: FK.frame, shadeColor: TR, sillColor: C.trim };
  /* 塔樓：二樓帶狀窗、頂部退縮兩層、西側量體 */
  const { x: tx, z: tz, w: TW, d: TD } = TOWER, F = tz - TD / 2;
  [[tx, F, TW, '-z'], [tx, tz + TD / 2, TW, '+z'], [tx - TW / 2, tz, TD, '-x'], [tx + TW / 2, tz, TD, '+x']].forEach(([x, z, w, face]) =>
    windows(wall(x, z, w, 4.2, 7.6, face), { ...O, cols: 6, rows: 1 }));
  [-1, 1].forEach(s => windows(wall(tx + s * TW / 2, tz + 1.2, TD - 2.4, 19.1, 25.5, s > 0 ? '+x' : '-x'), { ...O, cols: 6, rows: 2 }));
  windows(wall(tx, tz + TD / 2, TW, 19.1, 25.5, '+z'), { ...O, cols: 6, rows: 2 });
  { const W = wall(84, -28.8, 10, 0, 17, '+x'); windows(W, { ...O, cols: 4, rows: 5, shade: 0.28, skip: (c, r) => r < 3 });
    windows(wall(81.5, -33.8, 5, 0, 17, '-z'), { ...O, cols: 4, rows: 5, mull: 0 }); }
  { const N = wall(tx, tz + TD / 2, TW, 7.9, 18.8, '+z'); [-7.5, 7.5].forEach(u => downpipe(N, u, 0, 18.8)); }
  /* 一樓入口：門框、門把、雨遮、台階扶手 */
  detail(() => {
    const G = wall(tx, F + 1.51, 8, 0.3, 3.3, '-z');
    for (let u = -4; u <= 4.01; u += 1.6) G.box(u, 1.8, 0.06, 0.1, 3, 0.1, FK.frame);
    [2.7, 3.3].forEach(y => G.box(0, y, 0.06, 8, 0.1, 0.1, FK.frame));
    [-0.55, 0.55, 1].forEach(u => G.box(u, 1.5, 0.14, 0.06, 0.55, 0.06, FK.metal));
    const R = wall(tx, F, 12, 0, 1.6, '-z');
    [-5.85, 5.85].forEach(u => { [[0.4, 0.2], [1.6, 0.4], [2.8, 0.6]].forEach(([d, h]) => R.box(u, h + 0.45, 3.4 - d, 0.07, 0.9, 0.07, FK.metal)); R.box(u, 1.5, 1.8, 0.09, 0.09, 3.4, FK.steel); });
  });
  awning(wall(tx, F + 1.5, 8, 0, 4.2, '-z'), 0, 3.6, 8.6, 1.5, C.trim);
  /* 連接翼：每層樓板邊、藍色欄杆、柱子 */
  { const W = wall(WING.x, WING.z - WING.d / 2, WING.w, 0, WING.h, '-z');
    detail(() => {
      for (let k = 0; k < 4; k++) { const y = k * 3.2;
        W.box(0, y + 1.0, 0.16, 14, 0.24, 0.32, TR, true);
        W.box(0, y + 2.05, 0.34, 14, 0.07, 0.07, '#5c86b8');
        for (let u = -6.75; u <= 6.8; u += 0.75) W.box(u, y + 1.6, 0.34, 0.05, 0.9, 0.05, '#5c86b8');
      }
      [-6.8, -3.4, 0, 3.4, 6.8].forEach(u => W.box(u, 6.5, 0.22, 0.34, 13, 0.44, TR, true));
    });
    windows(wall(WING.x, WING.z + WING.d / 2, WING.w, 0, 12.8, '+z'), { ...O, cols: 3, rows: 4 }); }
  /* 資訊大樓：貼圖橫向不是整數格，只對齊整格的部分 */
  { const { x, z, w, d } = INFO, y1 = 12;
    const I = wall(x + 1, z - d / 2, 12, 0, y1, '-z');
    windows(I, { ...O, cols: 4, rows: 4, ac: 0.14, skip: (c, r) => r === 0 && (c === 2 || c === 3) });
    windows(wall(x - w / 2, z, d, 0, y1, '-x'), { ...O, cols: 4, rows: 4, ac: 0.15 });
    detail(() => {
      [-2, 0, 2].forEach(u => I.box(u + 3, 1.5, 0.11, 0.1, 3, 0.08, FK.frame));
      I.box(3, 3.04, 0.12, 4.2, 0.12, 0.1, FK.frame);
      [-0.2, 0.2].forEach(u => I.box(u + 3, 1.4, 0.16, 0.06, 0.55, 0.06, FK.metal));
    });
    awning(I, 3, 3.45, 4.6, 1.2, C.trim); downpipe(I, -5.6, 0, 11.5); }
  /* 沿路兩排後棟：方柱後面的窗 */
  const S = { ...O, shade: 0.24, sill: 0.14, jamb: 0, mull: 1 };
  [[BACK.z0, DOOR.z0], [DOOR.z1, BACK.z1]].forEach(([za, zb]) => {
    const len = zb - za, cols = Math.floor(len / 3), w = cols * 3;
    windows(wall(BACK.x1, zb - w / 2, w, 0, 7.6, '+x'), { ...S, cols, rows: 2 });
  });
  { const len = BACK.z1 - BACK.z0, W = wall(BACK.x1, BACK.z1 - Math.floor(len / 3) * 1.5, Math.floor(len / 3) * 3, 7.6, BACK.h, '+x');
    windows(W, { ...S, cols: Math.floor(len / 3), rows: 2 }); }
  const COS = Math.cos(BD_TH), cw = 3 / COS;
  const north = (xa, xb, y0, y1, rows) => {   // 沿八德道那一面：貼圖從西端（局部 -x）開始排
    const cols = Math.floor((xb - xa) / 3), [wx, wz] = alongBd(xa + cols * 1.5, NORTH.wallV);
    windows(wall(0, 0, cols * cw, y0, y1, '+z', { x: wx, z: wz, th: -BD_TH }), { ...S, cols, rows });
  };
  north(NORTH.x0, nPillarX(NDOOR.bay) + 0.45, 0, 7.6, 2);
  north(nPillarX(NDOOR.bay + 1) - 0.45, NORTH.x1, 0, 7.6, 2);
  north(NORTH.x0, NORTH.x1, 7.6, 11.4, 1);
  /* 屋頂 */
  const RF = { color: TR, cap: C.trim, parapet: 0.55 };
  roof({ ...RF, x0: tx - TW / 2, x1: tx + TW / 2, z0: F, z1: tz + TD / 2, y: 26, coat: FK.coatGray, items: ['tank', 'acs', 'vent', 'vent', 'pipes', 'vent'],
    avoid: [[tx - 4.6, tx + 4.6, F, tz + 6.5]] });
  roof({ x0: tx - 4.5, x1: tx + 4.5, z0: tz - 5.6, z1: tz + 6.4, y: 29.45, parapet: 0.25, color: TR, coat: FK.coatGray, items: ['antenna', 'vent', 'vent', 'acs'] });
  roof({ ...RF, x0: WING.x - 7.2, x1: WING.x + 7.2, z0: WING.z - 4.7, z1: WING.z + 4.7, y: 13.6, coat: FK.coat, items: ['solar', 'solar', 'acs', 'vent', 'pipes'] });
  roof({ ...RF, x0: INFO.x - 7.2, x1: INFO.x + 7.2, z0: INFO.z - 6.2, z1: INFO.z + 6.2, y: 15.8, coat: FK.coat, items: ['hut', 'acs', 'acs', 'vent', 'vent', 'pipes'],
    avoid: [[INFO.x + 1.4, INFO.x + 6.6, INFO.z - 3.6, INFO.z + 1.6]] });
  roof({ ...RF, x0: BACK.x0, x1: BACK.x1 + 0.2, z0: BACK.z0 - 0.2, z1: BACK.z1 + 0.2, y: 11.8, coat: FK.coatGray, items: ['tank', 'acs', 'acs', 'pipes', 'vent', 'vent'],
    avoid: [[79, 84.2, -34, -23.6]] });
  { const [wx, wz] = alongBd((NORTH.x0 + NORTH.x1) / 2, (NORTH.wallV + NORTH.backV) / 2), hl = (NORTH.x1 - NORTH.x0 + 0.4) / COS / 2;
    roof({ ...RF, x0: -hl, x1: hl, z0: -2.2, z1: 2.2, y: 11.83, T: { x: wx, z: wz, th: -BD_TH }, coat: FK.coat,
      items: ['tank', 'tank', 'acs', 'acs', 'acs', 'pipes', 'pipes', 'vent', 'vent', 'vent', 'garden'] }); }
}

function build() {
  buildTower(); buildWing(); buildInfo(); buildBack(); buildNorth(); buildDetails();
  /* 前面廣場：樹和矮花台 */
  const fz = TOWER.z - TOWER.d / 2;
  [[WING.x - 4, WING.z - WING.d / 2 - 4], [WING.x + 2, WING.z - WING.d / 2 - 5.5], [INFO.x - 3, INFO.z - INFO.d / 2 - 4]].forEach(([x, z]) => tree(x, z, 0.85));
  [[TOWER.x - 11, fz - 2.5, 4, 2.2], [WING.x, WING.z - WING.d / 2 - 1.4, WING.w - 2, 1.4]].forEach(([x, z, w, d]) => {
    block(x, 0.35, z, w, 0.7, d, toon('#b9b7b0'), 0.02);
    block(x, 0.75, z, w - 0.4, 0.3, d - 0.4, toon('#5aa04e'), 0);
    boxC(x - w / 2, x + w / 2, z - d / 2, z + d / 2);
  });
  const box = (o, pad) => boxC(o.x - o.w / 2 - pad, o.x + o.w / 2 + pad, o.z - o.d / 2 - pad, o.z + o.d / 2 + pad);
  box(TOWER, 0.3); box(WING, 0.2); box(INFO, 0.2);
  boxC(TOWER.x + TOWER.w / 2, TOWER.x + TOWER.w / 2 + 5, TOWER.z - TOWER.d / 2 + 2, TOWER.z + TOWER.d / 2);   // 西側階梯量體
  boxC(TOWER.x - TOWER.w / 2 - 3, TOWER.x - TOWER.w / 2, TOWER.z - TOWER.d / 2 + 0.2, TOWER.z - TOWER.d / 2 + 4.6); // 東南角圓柱
  boxC(TOWER.x - 8.5 - 2.3, TOWER.x - 8.5 + 2.3, TOWER.z - TOWER.d / 2 - 5.8, TOWER.z - TOWER.d / 2 - 5.2);     // 石牌
}

export default defineBuilding({
  id: 'computer-center',
  name: '電算中心與資訊大樓',
  build,
  // 塔樓正面三階台階
  heightAt(x, z) {
    // 北面（八德道）後門的台階和平台
    { const b = bdLocal(x, z), dA = nPillarX(NDOOR.bay) + 0.45, dB = nPillarX(NDOOR.bay + 1) - 0.45, v0 = NORTH.pillarV - 0.5;
      if (b.x > dA && b.x < dB && b.v > v0 && b.v < NDOOR.doorV) return b.v >= NDOOR.landV ? 0.8 : BACK_RISE * Math.min(5, Math.floor((b.v - v0) / BACK_STEP) + 1); }
    // 背面後門的台階和平台
    if (z > DOOR.z0 && z < DOOR.z1 && x > DOOR.x0 && x < 88.4) return x < 86 ? 0.8 : BACK_RISE * Math.min(5, Math.floor((88.4 - x) / BACK_STEP) + 1);
    const lx = x - TOWER.x, lz = z - TOWER.z, F = -TOWER.d / 2;
    if (Math.abs(lx) > STEPS.w / 2 || lz > F || lz < F - STEPS.depth) return null;
    const k = Math.floor((lz - (F - STEPS.depth)) / 1.2);   // 0, 1, 2
    return 0.2 + Math.min(2, Math.max(0, k)) * 0.2;
  },
  zones: [
    { priority: 72, test: p => { const b = bdLocal(p.x, p.z); return (b.x > NORTH.x0 && b.x < NORTH.x1 && b.v > NORTH.pillarV - 0.5 && b.v < NORTH.backV) ? (b.x < 47 ? '資訊大樓' : '電算中心') : null; } },
    { priority: 72, test: p => (p.x > BACK.x0 && p.x < PILLAR_X + 0.5 && p.z > BACK.z0 && p.z < BACK.z1) ? '電算中心' : null },
    { priority: 72, test: p => (Math.abs(p.x - TOWER.x) < TOWER.w / 2 + 4 && p.z > TOWER.z - TOWER.d / 2 - 5 && p.z < TOWER.z + TOWER.d / 2 + 2) ? '電算中心' : null },
    { priority: 73, test: p => (p.x > INFO.x - INFO.w / 2 - 2 && p.x < WING.x + WING.w / 2 && p.z > TOWER.z - 4 && p.z < INFO.z + INFO.d / 2 + 1) ? '資訊大樓' : null },
  ],
  map: [
    { x: TOWER.x, z: TOWER.z, w: TOWER.w, d: TOWER.d, color: '#ecebe6', label: '電算中心' },
    { x: WING.x, z: WING.z, w: WING.w, d: WING.d, color: '#ecebe6' },
    { x: (BACK.x0 + BACK.x1) / 2, z: (BACK.z0 + BACK.z1) / 2, w: BACK.x1 - BACK.x0, d: BACK.z1 - BACK.z0, color: '#ecebe6' },
    { x: INFO.x, z: INFO.z, w: INFO.w, d: INFO.d, color: '#ecebe6', label: '資訊大樓' },
    // 沿八德道的北面後棟（八德道若再改斜也跟著走），自己畫
    { draw(g, mx, my) {
      const pts = [[NORTH.x0, NORTH.pillarV - 0.5], [NORTH.x1, NORTH.pillarV - 0.5], [NORTH.x1, NORTH.backV], [NORTH.x0, NORTH.backV]].map(([x, v]) => alongBd(x, v));
      g.fillStyle = '#ecebe6'; g.strokeStyle = '#6b4a2a'; g.lineWidth = 3; g.beginPath();
      pts.forEach(([x, z], i) => i ? g.lineTo(mx(x), my(z)) : g.moveTo(mx(x), my(z))); g.closePath(); g.fill(); g.stroke(); } },
  ],
});
