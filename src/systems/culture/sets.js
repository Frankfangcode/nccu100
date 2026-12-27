/**
 * 任務線自己帶來的布景：放在既有場景裡的道具（props），和獨立的小房間（rooms）。跟著任務線下載，不在主程式裡。
 *
 * 道具：{ id, room 地圖（山下寫 null）, place 地點代號或直接給 x、y、z, face 面向, solid 半徑或 [半寬, 半深],
 *         when(ask) 什麼時候看得到（不寫就一直在）, build(kit) 回傳 Object3D（用 block()、mk() 蓋的不回傳也行）, tick(物件, 秒, 這一幀幾秒) 會動才寫 }
 * when 每半秒重看一次，所以也可以看主角走到哪裡。說話、玩玩法的時候先不換，講完才換，東西不會在眼前憑空變；
 *   想在結尾那一段的鏡頭裡就看到它出現，寫 now: true，進度一變馬上換。
 * when 的 ask：has(旗標)、step(章節) 現在做到哪一步（沒開始是 ''，做完是 'done'）、got(步驟旗標, 東西) 找到了沒、pick(玩法) 選了哪一個。
 * 東西一次蓋一點：每一幀最多花 BUDGET 毫秒，離主角近的先蓋，山下太遠的等走近再蓋。碰撞跟著那一件一起出現。
 *   直接用世界座標蓋、原點寫 (0, 0) 的，不知道東西實際在哪裡，所以不看距離（排在最後蓋，tick 也一直叫）。
 *   步驟和互動點不等道具，還沒蓋好也照樣能做。寫了 now 的、玩法用 propNode() 要的，馬上蓋。
 * tick 只在 40 公尺內叫；玩家設定減少動態時不叫，所以靜止不動也要看得懂。包種茶節搭帳篷時，山下的道具先收起來。
 * 房間：格式跟 docs/interiors.md 的 interior 一樣，entrance 多一個 when(ask)：什麼時候可以進去。入口不在山下的，entrance.room 和 returnRoom 都要寫。
 */
import * as THREE from 'three';
import { state } from '../../core/state.js';
import { scene } from '../../core/engine.js';
import { colliders } from '../../core/collision.js';
import { enterRoom, exitRoom, groundH, pos, spots } from '../../core/gameplay.js';
import { registerRoom, rooms } from '../../core/rooms.js';
import { entranceRoom } from '../../core/room-navigation.js';
import { world } from '../../world/registry.js';
import * as kit from '../../render/kit.js';
import { safe } from './safe.js';

const BUDGET = 6, FAR = 90;   // 一幀最多蓋幾毫秒；山下超過幾公尺先不蓋
const list = [];   // { def, node, on 現在看得到, want 應該看得到, wall, room, broken }
let queue = [];    // 應該看得到、還沒蓋的，近的在前面
const listOf = room => (room ? rooms[room]?.colliders : colliders), homeOf = room => (room ? rooms[room]?.scene : scene);

const allowed = def => safe(`房間 ${def.id}`, () => !!def.entrance.when(query), false)();   // 遊戲主迴圈會問，丟錯會停住整個遊戲
/** 任務線的房間先記著，第一次可以進去的時候（entrance.when 成立）才登記，沒接任務的人遊戲裡就沒有這個房間 */
const waiting = [];
export const installRoom = def => { if (!world.interiors[def.id] && !waiting.includes(def)) waiting.push(def); };
const openRooms = () => { for (let i = waiting.length - 1; i >= 0; i--) if (!waiting[i].entrance?.when || allowed(waiting[i])) register(...waiting.splice(i, 1)); };
/** 登記一個房間：入口、出口跟建築自己登記的一樣。已經有同名的就不動 */
function register(def) {
  if (world.interiors[def.id]) return; world.interiors[def.id] = def; registerRoom(def);
  const { entrance: a, exit: b } = def;
  if (a) spots.push({ id: `${def.id}-enter`, x: a.x, z: a.z, r: a.r || 2.8, label: a.label || `進入${def.name}`, room: entranceRoom(def), auto: !!a.auto, ok: () => !state.driving && !state.holdPang && (!a.when || allowed(def)), fn: () => enterRoom(def.id) });
  if (b) spots.push({ id: `${def.id}-exit`, x: b.x, z: b.z, r: b.r || 2.6, label: b.label || `離開${def.name}`, room: def.id, auto: !!b.auto, ok: () => true, fn: exitRoom });
}
export const addProps = defs => defs.forEach(def => { if (!list.some(p => p.def.id === def.id)) list.push({ def, node: null, on: false, want: false, wall: null, broken: false }); });
/** 一條線裝到一半失敗時，把它的道具和房間拿掉，之後可以重新裝 */
export function removeSets(props = [], roomDefs = []) {
  for (const def of props) { const i = list.findIndex(p => p.def === def); if (i < 0) continue; const [p] = list.splice(i, 1); toggle(p, p.wall && listOf(p.room), false); p.node?.parent?.remove(p.node); }
  queue = queue.filter(p => list.includes(p));
  for (const def of roomDefs) if (waiting.includes(def)) waiting.splice(waiting.indexOf(def), 1); else if (world.interiors[def.id] === def) { delete world.interiors[def.id]; for (let i = spots.length - 1; i >= 0; i--) if ([`${def.id}-enter`, `${def.id}-exit`].includes(spots[i].id)) spots.splice(i, 1); }
}

/** 某一個道具壞掉（when、build、tick 出錯）只少那一個，不影響任務 */
function guard(p, fn) { try { fn(); } catch (error) { p.broken = true; console.warn('[culture] 道具', p.def.id, error); try { toggle(p, p.wall && listOf(p.room), false); } catch { /* 收不掉就算了 */ } } }
function toggle(p, walls, on) {
  p.on = on; if (p.node) p.node.visible = on;
  const i = walls ? walls.indexOf(p.wall) : -1; if (walls && on && i < 0) walls.push(p.wall); else if (i >= 0 && !on) walls.splice(i, 1);
}
let query = null;
/** 進度變了、換場景、還有每半秒叫一次：該出現的蓋出來，不該出現的收起來，沒變就不動。busy：正在說話或玩玩法，只換寫了 now 的。paused：包種茶節在四維道搭帳篷，山下的先收起來 */
export function showProps(room, ask, places, paused = false, busy = false) {
  query = ask; openRooms(); for (const p of list) if (!p.broken && (!busy || p.def.now)) guard(p, () => show(p, room, ask, places, paused && !room));
  queue = list.filter(p => { p.far = away(p); return waits(p, room); });
  queue.sort((a, b) => a.far - b.far);
}
function show(p, room, ask, places, paused) {
  const { def } = p, at = def.place ? { ...places[def.place], ...def } : def; if ((at.room ?? null) !== room) return;
  p.want = !paused && (!def.when || !!def.when(ask)); p.at = at; p.room = room; if (p.want === p.on) return;
  if (p.node || def.now || !p.want) raise(p);
}
/** 道具離主角多遠；原點寫 (0, 0) 的看不出來，當作剛好在範圍裡 */
const away = p => (p.at?.x === 0 && p.at.z === 0 ? FAR - 1 : Math.hypot((p.at?.x ?? 0) - pos.x, (p.at?.z ?? 0) - pos.z));
const waits = (p, room) => p.want && !p.on && !p.broken && p.room === room && (!!room || p.far < FAR);
/** 讓道具變成應該有的樣子；第一次出現的現在蓋 */
function raise(p) {
  const { def, at, room } = p;
  if (!p.node && p.want) {
    const face = at.face || 0, s = def.solid; p.node = built(def); p.node.name = `culture-prop-${def.id}`; p.node.userData.noOcc = true;
    p.node.position.set(at.x, Number.isFinite(at.y) ? at.y : groundH(at.x, at.z, room), at.z); p.node.rotation.y = face; homeOf(room).add(p.node);
    p.wall = !s ? null : Array.isArray(s) ? { owner: 'culture', obb: true, cx: at.x, cz: at.z, hx: s[0], hz: s[1], cs: Math.cos(face), sn: Math.sin(face) } : { owner: 'culture', c: true, x: at.x, z: at.z, r: s };   // owner：別的系統數碰撞體時認得出是任務道具
  }
  toggle(p, p.wall && listOf(room), p.want);
}
/** 每一幀叫一次：把排隊的蓋一點。一幀至少蓋一件，不然一件就超過時間的永遠輪不到 */
export function buildProps() {
  if (!queue.length) return;
  const until = performance.now() + BUDGET;
  do { const p = queue.shift(); if (p.want && !p.on && !p.broken) guard(p, () => raise(p)); } while (queue.length && performance.now() < until);
}
/** 還有幾件在排隊（給測試看） */
export const building = () => queue.length;
/** 在這張地圖上應該看得到、卻沒有的道具，壞掉的也算（給測試看） */
export const missing = room => list.filter(p => p.room === room && p.want && (p.broken || waits({ ...p, far: away(p) }, room))).map(p => p.def.id);
/** 工具箱的 block()、mk() 沒寫 parent 就會加進校園（render/kit.js），這裡把 build 期間多出來的收進同一個群組 */
function built(def) {
  const before = scene.children.length, made = def.build({ THREE, ...kit }), loose = scene.children.slice(before).filter(o => o !== made); if (made?.isObject3D && !loose.length) return made;
  const g = made?.isGroup ? made : new THREE.Group(); if (made?.isObject3D && made !== g) g.add(made); loose.forEach(o => g.add(o)); return g;
}
const calm = matchMedia('(prefers-reduced-motion: reduce)');
/** 每一幀：只動這個場景裡、附近看得到、會動的 */
export function tickProps(room, t, dt) {
  if (calm.matches) return;
  for (const p of list) if (p.on && p.def.tick && !p.broken && p.room === room && (away(p) < 40 || away(p) === FAR - 1)) guard(p, () => p.def.tick(p.node, t, dt));
}
/** 玩法要用場景裡的那一件；還在排隊的現在就蓋 */
export function propNode(id) { const p = list.find(x => x.def.id === id); if (p?.want && !p.node && !p.broken) guard(p, () => raise(p)); return p?.node || null; }
