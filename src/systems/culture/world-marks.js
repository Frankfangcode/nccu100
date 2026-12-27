/**
 * 任務標記：目前步驟的人物頭上有金色「！」，觀察點地上有金色光圈；其他路過可以看看的事（還沒接的支線從哪裡開始）是藍色的小「！」。
 *
 * 「！」固定在名牌正上方，差不多跟鏡頭一樣高，遠近都落在地平線附近，不會被上方的目標卡蓋住；離得遠就放大一點。
 * 它和人物的喊話泡泡不同時出現：玩家還遠的時候，標記中的人物先不喊話。
 * 整個遊戲只有這一組模型，換目標時搬過去用，不會越建越多；沒有光源、不投影。
 * 「！」連描邊是一個網格，光圈的兩圈是同一個網格的兩個實例，所以不管標哪一種都只畫一次。藍色的不管幾個，也是同一個網格的實例，合起來畫一次。
 * 每一幀只改位置與大小，不建立新物件。玩家設定減少動態時就停在原地不動。
 */
import * as THREE from 'three';
import { camera, scene } from '../../core/engine.js';
import { SUN } from '../../world/environment/sky.js';
import { rooms } from '../../core/rooms.js';
import { basic } from '../../render/kit.js';
import { groundH, pos } from '../../core/gameplay.js';

/* ---------- 「！」：上粗下細的柱子加一個圓點，亮面、暗面、描邊的顏色直接寫在頂點上 ---------- */
function exclamation([lit, shade, top]) {
  const at = [], tint = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), size = new THREE.Vector3();
  const SIDES = 16;   // 一圈幾面；同一面的上下兩個三角形要同一個深淺，明暗交界才是直的
  const LIT = new THREE.Color(lit), SHADE = new THREE.Color(shade), TOP = new THREE.Color(top), LINE = new THREE.Color('#2a2c4a');
  const add = (part, y, line) => {
    const p = part.toNonIndexed().attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      n.subVectors(b, a).cross(size.subVectors(c, a)).normalize();
      const side = (Math.floor(Math.atan2(a.x + b.x + c.x, a.z + b.z + c.z) / Math.PI / 2 * SIDES) + 0.5) / SIDES * Math.PI * 2;
      const color = line || (n.y > 0.8 ? TOP : Math.sin(side) * SUN.x + Math.cos(side) * SUN.z > 0.1 ? LIT : SHADE);
      for (const v of line ? [a, c, b] : [a, b, c]) { at.push(v.x, v.y + y, v.z); tint.push(color.r, color.g, color.b); }   // 描邊是外擴一圈、面朝裡的殼
    }
  };
  for (const [part, y] of [[new THREE.CylinderGeometry(0.13, 0.06, 0.42, SIDES), 0.36], [new THREE.SphereGeometry(0.085, SIDES, 10), 0.02]]) {
    add(part, y); part.computeBoundingBox(); part.boundingBox.getSize(size);
    const grow = 0.07; add(part.scale(1 + grow / size.x, 1 + grow / size.y, 1 + grow / size.z), y, LINE);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
}
/* ---------- 光圈：外圈不動，裡面一圈往中心收 ---------- */
function rings() {
  const gold = new THREE.Color('#f7bd38'), pale = new THREE.Color('#fbdc8a'), shape = new THREE.TorusGeometry(1, 0.045, 6, 40).rotateX(Math.PI / 2);
  shape.setAttribute('color', new THREE.InstancedBufferAttribute(new Float32Array([gold.r, gold.g, gold.b, 1, pale.r, pale.g, pale.b, 0.6]), 4));   // 每一圈一個顏色，第四個數字是透明度
  const mesh = new THREE.InstancedMesh(shape, basic({ vertexColors: true, transparent: true, depthWrite: false }), 2);
  mesh.setMatrixAt(0, wave); mesh.setMatrixAt(1, wave); return mesh;
}
const wave = new THREE.Matrix4();
const root = new THREE.Group(); root.name = 'culture-mark'; root.visible = false; root.userData.noOcc = true;
const bang = new THREE.Mesh(exclamation(['#ffc83a', '#d8952a', '#ffe48c']), basic({ vertexColors: true })), circle = rings();
root.add(bang, circle);
const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

const HEIGHT = 2.3, QUIET = 7.5;   // 「！」離地幾公尺；玩家在幾公尺外時，標記中的人物先不喊話
let target = null; const hushed = new Map();   // 人物 → 原本喊的話
/** 讓有標記的人物先不喊話；on 是 false 就把原本的話還給他 */
function hush(npc, on) {
  if (on === hushed.has(npc)) return;
  if (on) { hushed.set(npc, npc.shout); npc.shout = undefined; npc.sp?.say(''); } else { npc.shout = hushed.get(npc); hushed.delete(npc); }
}
const speakUp = () => { for (const npc of [...hushed.keys()]) hush(npc, false); };
/** 玩家還遠就先不喊；走近到 7 公尺內才開口。剛好站在界線上不要一直切換 */
const quiet = (npc, d) => hush(npc, d > (hushed.has(npc) ? QUIET - 0.5 : QUIET));
/**
 * 指定要標記的東西；null 就收起來。
 * @param {{npc?:object, x?:number, z?:number, y?:number, r?:number, room:string|null}|null} next
 */
export function setMark(next) {
  target = next;
  root.visible = !!next;
  speakUp();
  if (!next) return;
  const home = next.room ? rooms[next.room]?.scene : scene;
  if (!home) { root.visible = false; target = null; return; }
  if (root.parent !== home) home.add(root);
  bang.visible = !!next.npc; circle.visible = !next.npc;
  if (!next.npc) {
    root.position.set(next.x, (Number.isFinite(next.y) ? next.y : groundH(next.x, next.z, next.room)) + 0.07, next.z);
    circle.scale.setScalar((next.r || 2.2) * 0.45);
  }
}

/** 每一幀：跟著人物走，輕輕上下浮；t 是秒 */
export function updateMark(t) {
  if (!target) return;
  const move = calm.matches ? 0 : 1;
  if (target.npc) {
    const n = target.npc, p = n.g.position, d = Math.hypot(pos.x - p.x, pos.z - p.z);
    root.visible = n.g.visible;
    quiet(n, d);
    // 走到旁邊會出現互動提示，正在喊話時有泡泡，「！」都先收起來，不要疊在一起
    bang.visible = d > (n.spot.r || 2.4) && !n.sp?.visible;
    root.position.set(p.x, p.y + HEIGHT + Math.sin(t * 3) * 0.05 * move, p.z);
    bang.scale.setScalar(Math.max(1, Math.min(2.6, camera.position.distanceTo(root.position) / 16)));   // 遠的畫大一點，42 公尺內在手機直式上都有約 28 像素高
  } else {
    const k = move ? (t * 0.6) % 1 : 0.35, s = 1 - k * 0.75;
    circle.setMatrixAt(1, wave.makeScale(s, 1, s)); circle.instanceMatrix.needsUpdate = true;
  }
}

/* ---------- 藍色的小「！」：最多 MANY 個，第一次要用才建立 ---------- */
const MANY = 8, SIGHT = 90, place = new THREE.Matrix4();   // SIGHT：幾公尺內才看得到，遠方不會冒出一排
let hints = [], blue = null;
/** @param {{npc?:object, x?:number, z?:number, y?:number, r?:number, room:string|null}[]} list 都在同一張地圖上；空的就收起來 */
export function setHints(list) {
  speakUp(); hints = list.slice(0, MANY); const home = hints.length && (hints[0].room ? rooms[hints[0].room]?.scene : scene);
  if (!home) { hints = []; if (blue) blue.visible = false; return; }
  if (!blue) { blue = new THREE.InstancedMesh(exclamation(['#5aa2ff', '#3a72cf', '#a9d0ff']), basic({ vertexColors: true }), MANY); blue.name = 'culture-hints'; blue.userData.noOcc = true; blue.frustumCulled = false; }
  if (blue.parent !== home) home.add(blue);
  for (const h of hints) h.base = h.npc ? 0 : Number.isFinite(h.y) ? h.y : groundH(h.x, h.z, h.room);
  drawHints(0);
}
/** 藍色的跟著人物走、輕輕浮動；沒有要標的就立刻回來 */
export function drawHints(t) {
  if (!hints.length) return;
  let n = 0;
  for (const h of hints) {
    const p = h.npc ? h.npc.g.position : h, x = p.x, z = p.z, d = Math.hypot(pos.x - x, pos.z - z);
    if (d > SIGHT) continue;
    if (h.npc && h.npc.asked === undefined) quiet(h.npc, d);   // 借用的人物（asked）照原本的喊，不插手
    // 走到旁邊有互動提示、正在喊話有泡泡，都先收起來，跟金色的一樣
    if (d <= ((h.npc ? h.npc.spot.r : h.r) || 2.4) || (h.npc && (!h.npc.g.visible || h.npc.sp?.visible))) continue;
    const y = (h.npc ? p.y : h.base) + HEIGHT - 0.1 + (calm.matches ? 0 : Math.sin(t * 2.4 + x) * 0.05), c = camera.position, k = 0.8 * Math.max(1, Math.min(2.6, Math.hypot(c.x - x, c.y - y, c.z - z) / 16));
    blue.setMatrixAt(n++, place.makeScale(k, k, k).setPosition(x, y, z));
  }
  blue.count = n; blue.visible = n > 0; if (n) blue.instanceMatrix.needsUpdate = true;
}
/** 給測試看：現在看得到幾個藍色的，標在哪裡 */
export const hintInfo = () => ({ shown: blue?.visible ? blue.count : 0, list: hints.map(h => ({ id: h.npc?.id || h.id, room: h.room || null })) });

/** 給測試看：目前標記的位置與種類 */
export const markInfo = () => (target && root.visible ? { kind: target.npc ? 'npc' : 'spot', id: target.npc?.id || target.id, x: root.position.x, y: root.position.y, z: root.position.z, room: target.room || null } : null);
