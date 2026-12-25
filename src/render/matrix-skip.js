/**
 * 省下「看不到的東西」每一幀的矩陣更新。
 *
 * three 每畫一幀，都會把場景裡每一個物件的世界矩陣重算一次，連藏起來（visible = false）的也算。
 * 校園場景有一半以上的物件平常是藏起來的：包種茶節的帳篷與攤位角色（沒開節慶時整組隱藏）、
 * 角色沒穿上的服裝零件、手機上遠處的路人……這些每一幀都白算。
 *
 * 這裡只改「校園這個場景」每一幀自動更新的走法：
 *   - 藏起來的物件整棵子樹跳過；同時標記「之後要補算」，重新顯示的那一幀就會連同底下全部補算一次，位置不會錯。
 *   - 靜態烘焙合併的大網格、工具箱的批次（都固定在世界原點，不會動）不再每一幀重算。
 *   - 相機、骨架網格這類自己有額外步驟的物件，照 three 原本的做法處理。
 * 室內房間是各自獨立的場景，不受影響。明確要求全部重算（scene.updateMatrixWorld(true)）時，仍照 three 原本的做法連藏起來的一起算。
 *
 * 注意：藏起來的物件在藏著的期間，matrixWorld 不保證是最新的。要讀藏起來的物件的世界位置，
 * 請用 getWorldPosition() 或先呼叫它的 updateWorldMatrix(true, false)。
 */
import * as THREE from 'three';
import { scene } from '../core/engine.js';

const stock = THREE.Object3D.prototype.updateMatrixWorld;

function walk(o, force) {
  // 藏起來：整棵跳過；matrixWorldNeedsUpdate 留著，重新顯示時 three 原本的規則就會把它和底下全部補算
  if (o.visible === false) { o.matrixWorldNeedsUpdate = true; return; }
  if (o.updateMatrixWorld !== stock) { o.updateMatrixWorld(force); return; }
  if (o.matrixAutoUpdate) o.updateMatrix();
  if (o.matrixWorldNeedsUpdate || force) {
    if (o.parent === null) o.matrixWorld.copy(o.matrix); else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix);
    o.matrixWorldNeedsUpdate = false; force = true;
  }
  const ch = o.children;
  for (let i = 0, l = ch.length; i < l; i++) { const c = ch[i]; if (c.matrixWorldAutoUpdate === true || force === true) walk(c, force); }
}

let frozen = 0;
/** 靜態烘焙的大網格與工具箱批次：固定不動，算好一次就不再重算。可重複呼叫（之後才出現的也會處理）。 */
export function freezeStaticBatches() {
  for (const c of scene.children) {
    if (!(c.userData.baked || c.userData.prefab) || !c.matrixWorldAutoUpdate) continue;
    c.updateMatrix(); c.matrixWorld.copy(c.matrix);
    c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false; c.matrixWorldNeedsUpdate = false;
    frozen++;
  }
}

// 場景本身永遠在原點、不會動
scene.updateMatrix();
scene.matrixWorld.copy(scene.matrix);
scene.matrixAutoUpdate = false;
scene.matrixWorldNeedsUpdate = false;
scene.updateMatrixWorld = function (force) {
  if (force === true) { stock.call(this, true); return; }
  const ch = this.children;
  for (let i = 0, l = ch.length; i < l; i++) { const c = ch[i]; if (c.matrixWorldAutoUpdate === true) walk(c, false); }
};
freezeStaticBatches();

/** 統計（給 ?perf 看）：目前會被跳過的隱藏子樹節點數，以及固定不重算的批次數 */
export function matrixSkipStats() {
  let hidden = 0, total = 0;
  const count = o => { let n = 1; for (const c of o.children) n += count(c); return n; };
  const scan = o => { total++; if (o.visible === false) { hidden += count(o); total += count(o) - 1; return; } o.children.forEach(scan); };
  scene.children.forEach(scan);
  return { total, hidden, frozen };
}
