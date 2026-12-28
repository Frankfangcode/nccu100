/**
 * 對話運鏡：開口之前先把鏡頭移到兩個人旁邊，讓玩家看得到對方的臉。
 *
 * 對話一打開，3D 就停止重畫（core/loop.js），畫面會停在打開前的最後一幀。所以先花三分之一秒把鏡頭移好、
 * 兩個人轉向對方（貼太近的話主角退一步）、畫過一次，再打開對話框。整段互動結束（runner.js 的 exclusive）才把鏡頭還回去。
 * 只用現成的 state.viewCam，不改原本的鏡頭；找不到看得清楚的角度（framing.js 回傳 null）就照原本的樣子講話。
 * 沒有人物的地點可以自己寫 look（[相機 x,y,z, 看向 x,y,z]）：開口前鏡頭先移過去，看得到台詞在講的那樣東西。
 */
import * as THREE from 'three';
import { state } from '../../core/state.js';
import { rayCameraCollider } from '../camera-colliders.js';
import { camera } from '../../core/engine.js';
import { colliders, isPositionClear } from '../../core/collision.js';
import { groundH, pos, vel } from '../../core/gameplay.js';
import { rooms } from '../../core/rooms.js';
import { NPCS } from '../../actors/npc.js';
import { player, shadowBlob } from '../../actors/player.js';
import { frameTalk } from './framing.js';

const TIME = 340, LONGEST = 1500;   // 移動花幾毫秒；畫面卡住時最多等多久，不讓對話打不開
const ROOM = 1.25;                   // 兩個人至少隔幾公尺；再近，主角的頭會擋住對方的臉
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const ray = new THREE.Raycaster(), a = new THREE.Vector3(), b = new THREE.Vector3(), probe = { x: 0, y: 0, z: 0 };
const TALL = 1.35;                   // 直式手機左右很窄，自己寫的鏡頭退後三成多，東西才放得進畫面
let shot = null;   // { what, cam, prior, hid }：正在拍誰（或哪個 look）、寫進 state.viewCam 的陣列、原本的鏡頭、先藏起來的東西（擋到鏡頭的主角、路人）

/** 從兩個人中間到鏡頭，有沒有牆、樹、其他人擋著 */
function open(n, look, cam) {
  const list = state.room ? rooms[state.room].colliders : colliders, rule = { colliders: list, validate: () => true };
  a.set(...look); b.set(...cam); const far = a.distanceTo(b), steps = Math.ceil(far / 0.3); a.y += 0.35;
  for (let i = 2; i <= steps; i++) { const k = i / steps; probe.x = a.x + (b.x - a.x) * k; probe.y = a.y + (b.y - a.y) * k; probe.z = a.z + (b.z - a.z) * k; if (!isPositionClear(probe, 0.2, rule)) return false; }
  const dir = b.clone().sub(a).normalize();
  if (rayCameraCollider(a.x, a.y, a.z, dir.x, dir.y, dir.z, far, state.OCC, ray) < far) return false;
  return NPCS.every(o => {
    if (o === n || !o.g.visible || (o.room || null) !== (state.room || null)) return true;
    const p = o.g.position, dx = b.x - a.x, dz = b.z - a.z, k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(p.x - a.x - dx * k, p.z - a.z - dz * k) > 0.7;
  });
}
/** 貼得太近時主角該退到哪裡：先順著原方向，再試左右；後面都是牆或坎就待在原地 */
function stepBack(you, yaw) {
  const dx = pos.x - you.x, dz = pos.z - you.z, gap = Math.hypot(dx, dz), way = gap > 0.05 ? Math.atan2(dx, dz) : yaw;
  if (gap < ROOM) for (const by of [0, 0.5, -0.5, 1, -1]) {
    const p = { x: you.x + Math.sin(way + by) * ROOM, y: pos.y, z: you.z + Math.cos(way + by) * ROOM };
    if (Math.abs(groundH(p.x, p.z) - pos.y) < 0.3 && isPositionClear(p, 0.36)) return p;
  }
  return { x: pos.x, y: pos.y, z: pos.z };
}
const turn = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
const frame = () => new Promise(done => requestAnimationFrame(done));

/** 把鏡頭移到主角和這位人物旁邊。同一段互動裡已經移好了就不再動 */
export async function stage(n) {
  if (staged(n)) return;
  const you = n.g.position, me = stepBack(you, n.g.rotation.y), to = frameTalk({ me, you, from: camera.position, fov: camera.fov, aspect: camera.aspect, open: (look, cam) => open(n, look, cam), ground: groundH });
  if (!to) return;
  const mine = player.rotation.y, yours = n.g.rotation.y, face = Math.atan2(you.x - me.x, you.z - me.z), x = pos.x, z = pos.z;
  // 輸入鎖住時，主迴圈不會搬動主角的模型（core/loop.js），退開那一步要自己把模型和腳下的影子帶過去
  await glide(n, to, e => { pos.x = x + (me.x - x) * e; pos.z = z + (me.z - z) * e; player.position.copy(pos); shadowBlob.position.x = pos.x; shadowBlob.position.z = pos.z; player.rotation.y = turn(mine, face, e); n.g.rotation.y = turn(yours, face + Math.PI, e); });
}
/** 把鏡頭移到內容自己寫的位置；n 是正在說話的人，兩個人轉向對方。主角或路人擋在鏡頭和那樣東西（或正在說話的人）中間、或離鏡頭太近，就先藏起來 */
export async function gaze(look, n) {
  if (!Array.isArray(look) || look.length !== 6 || !look.every(Number.isFinite) || staged(look)) return;
  const [x, y, z, u, v, w] = look, far = camera.aspect < 0.8 ? TALL : 1, to = [u + (x - u) * far, v + (y - v) * far, w + (z - w) * far, u, v, w];
  // 從鏡頭到 (tx, tz) 的線上，p 離多近。要在目標前面至少 room 公尺才算擋住：站在目標那裡的，可能就是要拍的人
  const near = (p, tx, tz, room = 0) => { const dx = tx - to[0], dz = tz - to[2], l = Math.hypot(dx, dz) || 1, k = ((p.x - to[0]) * dx + (p.z - to[2]) * dz) / (l * l), c = Math.max(0, Math.min(1, k)); return (1 - k) * l < room ? Infinity : Math.hypot(p.x - to[0] - dx * c, p.z - to[2] - dz * c); };
  const inWay = [near(pos, u, w) < 0.8 && player, near(pos, u, w) < 0.8 && shadowBlob, ...NPCS.map(o => { const p = o.g.position; return o !== n && (o.room || null) === (state.room || null) && Math.min(near(p, u, w, 0.9), n ? near(p, n.g.position.x, n.g.position.z, 0.9) : Infinity) < 0.6 && o.g; })].filter(o => o && o.visible);
  const mine = player.rotation.y, yours = n?.g.rotation.y, face = n && Math.atan2(n.g.position.x - pos.x, n.g.position.z - pos.z);
  await glide(look, to, e => { if (n) { player.rotation.y = turn(mine, face, e); n.g.rotation.y = turn(yours, face + Math.PI, e); } if (e > 0.5 && shot?.what === look && !shot.hid.length) for (const o of inWay) { o.visible = false; shot.hid.push(o); } });
}
const staged = what => shot?.what === what && state.viewCam === shot.cam;
/** 鏡頭從現在的位置移到 to；move(0 到 1) 是跟著一起動的東西 */
async function glide(what, to, move) {
  // 從現在的鏡頭出發，看向同樣遠的地方，移動時才不會甩頭
  camera.getWorldDirection(a); const far = Math.hypot(to[0] - to[3], to[1] - to[4], to[2] - to[5]), c = camera.position;
  const from = [c.x, c.y, c.z, c.x + a.x * far, c.y + a.y * far, c.z + a.z * far], cam = [...from], again = shot && state.viewCam === shot.cam, prior = again ? shot.prior : state.viewCam ?? null, lock = !!state.bzBoothBrowsing;
  show(); shot = { what, cam, prior, hid: [] }; state.viewCam = cam; state.bzBoothBrowsing = true; vel.set(0, 0, 0);   // 鎖住輸入，但 3D 照常畫
  try {
    const began = performance.now(); let k = calm.matches ? 1 : 0;
    const put = () => { const e = k * k * (3 - 2 * k); for (let i = 0; i < 6; i++) cam[i] = from[i] + (to[i] - from[i]) * e; move(e); };
    while (k < 1 && state.viewCam === cam) { await Promise.race([frame(), new Promise(done => setTimeout(done, LONGEST))]); k = Math.min(1, (performance.now() - began) / TIME); put(); }
    put();
    // 等最後的位置真的畫過一次，再打開對話
    for (let i = 0; i < 2; i++) await Promise.race([frame(), new Promise(done => setTimeout(done, LONGEST))]);
  } finally { state.bzBoothBrowsing = lock; }
}
/** 把鏡頭還回去。鏡頭已經被別人拿走（換場景、時光相機）就不管 */
export function unstage() { if (shot && state.viewCam === shot.cam) state.viewCam = shot.prior; show(); shot = null; }
/** 只還原自己藏的 */
function show() { for (const o of shot?.hid || []) o.visible = true; if (shot) shot.hid = []; }
