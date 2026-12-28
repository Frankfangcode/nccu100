/**
 * 地上的足跡（任務是金色，玩家自己插的旗是紅色加白邊）：像有人走在前面帶路。沿著路線，在玩家前方約 3 到 16 公尺一步一步冒出來，走近就淡掉。
 *
 * 腳印踩在地上就不動，路線重新拉直時只補前面的，不會滑來滑去；遠的畫大一點，手機上才看得清楚。
 * 全部腳印在同一個網格裡，一次畫完；純色材質，沒有光源、不投影、沒有貼圖。每一幀只改數字，不配置新物件。
 */
import * as THREE from 'three';
import { basic } from '../../../render/kit.js';

const COUNT = 12, FROM = 3, TO = 16, STRIDE = 1.45, SIDE = 0.24, LIFT = 0.055;
const GOLD = '#ffc428', EDGE = '#7d4c12', RED = '#ee3f31', WHITE = '#ffffff';   // 紅的配白邊：配深色邊的話，在四維道的紅磚上看不清楚

/* ---------- 一個腳印的形狀：前掌加腳跟，外圍一圈深色，淺色地磚和草地上都看得到 ---------- */
const shape = [], faces = [];
/** 一片橢圓（扇形）。mid 是中心偏多少，左腳右腳只差這個方向；形狀本身不翻面，單面材質就看得到 */
function oval(mid, z, rx, rz, n, y, color) {
  const first = shape.length; shape.push({ mid, x: 0, z, y, color });
  for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; shape.push({ mid, x: Math.sin(a) * rx, z: z + Math.cos(a) * rz, y, color }); faces.push(first, first + 1 + k, first + 1 + (k + 1) % n); }
}
for (const [grow, y, color] of [[0.045, 0, EDGE], [0, 0.005, GOLD]]) { oval(0.015, 0.1, 0.135 + grow, 0.205 + grow, 14, y, color); oval(0, -0.235, 0.1 + grow, 0.105 + grow, 10, y, color); }

const size = shape.length, geometry = new THREE.BufferGeometry();
const position = new THREE.BufferAttribute(new Float32Array(COUNT * size * 3), 3), color = new THREE.BufferAttribute(new Float32Array(COUNT * size * 4), 4);
position.setUsage(THREE.DynamicDrawUsage); color.setUsage(THREE.DynamicDrawUsage);
geometry.setAttribute('position', position); geometry.setAttribute('color', color);
geometry.setIndex(Array.from({ length: COUNT }, (_, k) => faces.map(f => f + k * size)).flat());
shape.forEach((p, v) => { const c = new THREE.Color(p.color); for (let k = 0; k < COUNT; k++) color.setXYZW(k * size + v, c.r, c.g, c.b, 0); });

/** 換顏色；一樣就不動 */
let own = false;
export function tint(mine) {
  if (own === !!mine) return; own = !!mine;
  const [fill, edge] = (own ? [RED, WHITE] : [GOLD, EDGE]).map(c => new THREE.Color(c));
  shape.forEach((p, v) => { const c = p.color === GOLD ? fill : edge; for (let k = 0; k < COUNT; k++) color.setXYZ(k * size + v, c.r, c.g, c.b); }); color.needsUpdate = true;
}
export const trail = new THREE.Mesh(geometry, basic({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
trail.name = 'culture-trail'; trail.userData.noOcc = true; trail.frustumCulled = false; trail.visible = false;

/* ---------- 踩下去、收起來 ---------- */
/**
 * 每個腳印：x、z 在路線上；cx、cz、y 是腳印中心，tilt、lean 是跟著地面的斜度，side 是左腳或右腳；
 * along 是離玩家的沿路距離，wait 是還要等幾秒才冒出來，alpha、big 是現在的透明度與大小；on 是還在路線上。
 */
const prints = Array.from({ length: COUNT }, () => ({ x: 0, z: 0, cx: 0, cz: 0, y: 0, tilt: 0, lean: 0, sin: 0, cos: 1, side: 1, along: 0, wait: 0, alpha: 0, big: 0, on: false }));
const spot = { x: 0, z: 0 };
let foot = 1;

/** 量好腳印底下的地面。斜坡跟著斜，樓梯就平放在最高那一階；前後高低差太大（坎、平臺邊）就不踩 */
function plant(p, turn, ground) {
  const sin = p.sin = Math.sin(turn), cos = p.cos = Math.cos(turn); p.side = foot; p.cx = p.x + cos * SIDE * foot; p.cz = p.z - sin * SIDE * foot;
  const y = ground(p.cx, p.cz), toe = ground(p.cx + sin * 0.3, p.cz + cos * 0.3), heel = ground(p.cx - sin * 0.3, p.cz - cos * 0.3), step = Math.abs(toe + heel - 2 * y) > 0.06;
  p.y = step ? Math.max(y, toe, heel) : y; p.tilt = step ? 0 : (toe - heel) / 0.6;
  p.lean = step ? 0 : (ground(p.cx + cos * 0.15, p.cz - sin * 0.15) - ground(p.cx - cos * 0.15, p.cz + sin * 0.15)) / 0.3;
  return Math.abs(toe - heel) < 0.7;
}
function resize(k, p, big) {
  p.big = big;
  for (let v = 0, i = k * size; v < size; v++, i++) {
    const s = shape[v], a = (s.x + s.mid * p.side) * big, b = s.z * big;
    position.setXYZ(i, p.cx + a * p.cos + b * p.sin, p.y + b * p.tilt + a * p.lean + s.y + LIFT, p.cz - a * p.sin + b * p.cos);
  }
  position.needsUpdate = true;
}

/** 路線更新了：離開路線的收起來，中間空掉的、前面不夠的補上。path 是 path.js 的路線，calm 是減少動態 */
export function lay(path, ground, calm) {
  for (const p of prints) if (p.on) { p.along = path.offset(p.x, p.z, TO + 4); if (p.along < 0) p.on = false; }
  for (let at = FROM, wait = 0; at <= TO && at < path.length - 1.5; at += STRIDE) {
    const old = prints.find(p => p.on && Math.abs(p.along - at) < STRIDE * 0.6); if (old) { at = old.along; continue; }
    const p = prints.find(q => !q.on && q.alpha <= 0); if (!p) return;
    const turn = path.along(at, spot); p.x = spot.x; p.z = spot.z; foot = -foot;
    if (!plant(p, turn, ground)) continue;
    p.along = at; p.big = 0; p.on = true; p.wait = calm ? 0 : wait; wait += 0.1;
  }
}

/** 每一幀：該亮的亮起來，走近的、離開路線的淡掉。全部都看不見就不畫 */
export function glow(dt, time, x, z, calm) {
  let any = false;
  for (let k = 0; k < COUNT; k++) {
    const p = prints[k]; if (!p.on && p.alpha <= 0) continue;
    const d = Math.hypot(p.x - x, p.z - z), near = Math.min(1, Math.max(0, (d - 1.5) / 1.5)); any = true;
    if (p.wait > 0) p.wait -= dt;
    if (d < 1.5) p.on = false;
    const wave = calm ? 0.95 : 0.8 + 0.2 * Math.sin(time * 4 - p.along * 0.7);   // 一道光往前跑
    const want = p.on && p.wait <= 0 ? near * wave : 0, alpha = p.alpha + Math.max(-dt * 3, Math.min(dt * 4, want - p.alpha));
    const big = 1 + Math.min(1, Math.max(0, (d - 4) / 12)) * 0.75; if (Math.abs(big - p.big) > 0.015) resize(k, p, big);
    if (Math.abs(alpha - p.alpha) < 0.004 && alpha > 0) continue;
    p.alpha = alpha; for (let i = k * size * 4 + 3, end = i + size * 4; i < end; i += 4) color.array[i] = alpha;
    color.needsUpdate = true;
  }
  trail.visible = any;
}

/** 立刻全部收掉 */
export function clear() {
  for (const p of prints) { p.on = false; p.alpha = 0; }
  if (!trail.visible) return;
  for (let i = 3; i < color.array.length; i += 4) color.array[i] = 0;
  color.needsUpdate = true; trail.visible = false;
}
