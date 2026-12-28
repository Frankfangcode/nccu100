/**
 * 帶路的總機。任務（systems/culture）、校園地圖插的紅旗（ui/map）、包種茶節的活動地圖都跟這裡登記要去哪裡，
 * 由 arbiter.js 決定現在聽誰的，再請 systems/culture/nav 算路、鋪足跡。一次只有一條。
 *
 * 跟主程式一起下載的只有這幾個小檔；算路程式和 3D 的旗子，第一次有目標才下載，不靠任務系統（?culture=0 也能用）。
 * 目標在別張地圖時，跟任務一樣用 nextStop() 和 routes.json 先帶到橋頭或公車站，換了地圖再接著帶。
 * 旗子只在記憶體，重新整理就沒了。
 */
import { state } from '../../core/state.js';
import { groundH, pos } from '../../core/gameplay.js';
import { world } from '../../world/registry.js';
import { AU } from '../audio.js';
import { toast } from '../../ui/dialog.js';
import { guideLine, nextStop } from '../culture/guide.js';
import { createArbiter } from './arbiter.js';
import ROUTES from './routes.json' with { type: 'json' };

const REACH = 3, HIGH = 4;   // 走到幾公尺內算到了；離地太高（飛過去、在屋頂上）不算
const arbiter = createArbiter(), listeners = new Set();
let questStop = null, ownStop = null, goal = null, room;   // questStop、ownStop：在玩家這張地圖上現在該去的地方
let nav = null, post = null, asked = false, looping = false, last = 0, view = null, from;   // from：剛離開的那張地圖，看是不是走進旗子旁邊的門

const here = () => state.room || null;
/** 算路程式和旗子的模型，第一次有目標才下載；沒下載到，下次換目標再試，這段時間用直線 */
function load() {
  if (asked) return; asked = true;
  import('../culture/nav/index.js').then(m => { nav = m; aim(); }, () => { asked = false; });
}
/** 把現在帶路的目標交給算路程式 */
function aim() {
  const lead = arbiter.lead, stop = lead === 'quest' ? questStop : lead ? ownStop : null;
  if (stop) load();
  nav?.navTo(stop);
  plantPost(); listeners.forEach(fn => fn());
}
/** 3D 的紅旗：足跡在最後十二公尺會收起來，要有東西看得到。先去橋頭或公車站時，旗子就插在那裡 */
function plantPost() {
  const show = arbiter.lead === 'flag' && ownStop && !ownStop.leave;
  if (!post && show) { import('./flag.js').then(m => { post = m; plantPost(); }, () => {}); return; }
  post?.setFlag(show ? { x: ownStop.x, z: ownStop.z, room: here() } : null);
}
/** 山上兩張圖之間有直達的公車，不用先下山再上來（教學區的兩個站牌，uphill-teaching/index.js） */
const DIRECT = { from: 'uphill-teaching', to: 'uphill-campus', stops: [{ x: -36.4, z: 28.6 }, { x: 171, z: -97.4 }], name: '公車站', hint: '在站牌旁邊搭公車去宿舍區。' };
/** 自己選的地方在別張地圖時，現在該先去哪裡 */
function route(place, room = here()) {
  if (room === DIRECT.from && place.room === DIRECT.to) { const far = p => Math.hypot(p.x - pos.x, p.z - pos.z), at = DIRECT.stops.reduce((a, b) => (far(b) < far(a) ? b : a)); return { ...at, name: DIRECT.name, hint: DIRECT.hint, final: false }; }
  return nextStop({ placeId: 'own', room, places: { own: place }, routes: ROUTES, interiors: world.interiors });
}
function resolve() { room = here(); const own = arbiter.own; ownStop = own && { ...route(own), own: true }; if (ownStop && !Number.isFinite(ownStop.x)) ownStop = null; }
/** 任務和自己選的誰在帶路變了：重算 */
function change() { resolve(); if (arbiter.own && !looping) { looping = true; last = 0; from = undefined; requestAnimationFrame(frame); } aim(); }

/* ---------- 給任務系統 ---------- */
/** 任務換目標：stop 是這張地圖上現在該去的地方，goal 是最後的目的地（判斷旗子是不是同一個地方）。沒有就給 null */
export function setQuest(stop, goal = stop) {
  questStop = stop; arbiter.setQuest(stop && goal ? { room: goal.room || null, x: goal.x, z: goal.z, name: goal.name || '' } : null);
  if (!arbiter.own) aim(); else listeners.forEach(fn => fn());
}
/** 任務這一段的箭頭與公尺數；不是任務在帶路時是 null，任務那一行改用直線 */
export const questWay = () => (arbiter.lead === 'quest' ? nav?.navWay() ?? null : null);
/** 相機玩法之類的整個接管畫面時，全部先收起來 */
export function hold(on) { if (arbiter.held === !!on) return; arbiter.hold(on); if (arbiter.own) aim(); }
/** 任務系統每一幀叫一次。旗子在帶路時由這裡自己的迴圈推進，不重複算 */
export function guideTick(dt) { if (!looping) nav?.navTick(dt); }
/** 自己選的那一段現在有沒有算好的路（沒有就是直線） */
export const ownOnFoot = () => !!arbiter.own && arbiter.lead === arbiter.own.kind && !!nav?.navWay().ready;
export const navDebug = () => nav?.navDebug() ?? { ready: false, meters: 0, pts: [] };

/* ---------- 給玩家：插旗、攤位、改回任務 ---------- */
/** 插旗。place：{ name, room, x, z }。回傳現在是誰帶路（flag，或剛好是任務地點就是 quest） */
export function plant(place) { const lead = arbiter.plant({ ...place, room: place.room || null, r: REACH }); change(); return lead; }
/** 活動地圖選了攤位；null 是清除 */
export function visitBooth(place) { if (place) arbiter.visit({ ...place, room: null, r: REACH }); else if (!arbiter.release('booth')) return; change(); }
/** 收旗，還給任務 */
export function release() { if (!arbiter.release()) return false; change(); return true; }
/** 換誰帶路時通知一聲（手帳的目標卡、活動地圖） */
export function onGuide(fn) { listeners.add(fn); return () => listeners.delete(fn); }

/* ---------- 給畫面看 ---------- */
export const guideLead = () => arbiter.lead;
/** 玩家自己選的地方（flag 或 booth），沒有就是 null */
export const ownPlace = () => arbiter.own;
/** 自己選的那一段：{ kind, name, line, hint }。字沒變就回同一個物件，不用重畫 */
export function ownGuide() {
  const own = arbiter.own; if (!own || !ownStop) return null;
  const line = guideLine(ownStop, pos, state.yaw, arbiter.lead === own.kind ? nav?.navWay() : null);
  return view?.line === line && view.name === own.name ? view : (view = { kind: own.kind, name: own.name, line, hint: ownStop.hint || '' });
}
/** 目標卡上寫的是什麼：{ title, name, room, x, z }，手帳更新目標卡時告訴這裡。百年秘寶那一條沒有足跡，只有位置，或連位置都沒有 */
export function setGoal(next) { const same = goal?.title === next?.title && goal?.x === next?.x && goal?.z === next?.z; goal = next; if (!same) listeners.forEach(fn => fn()); }
export const goalNow = () => goal;
/** 任務有沒有足跡可以跟（不管現在輪到誰） */
export const questLeads = () => !!questStop;
/** 小地圖要標的：任務和自己選的地方，在玩家這張地圖上的位置 */
export const questSpot = () => questStop || (goal && Number.isFinite(goal.x) && (goal.room || null) === here() ? goal : null);
export const ownSpot = () => ownStop;
/** 從這裡去某個地方，這張地圖上先走到哪裡（地圖上畫路線用） */
export const stopFor = (place, room = here()) => route({ ...place, room: place.room || null }, room);
/** 給地圖畫路線的算路程式；沒下載到就是 null */
export async function planner() { load(); for (let k = 0; !nav && asked && k < 100; k++) await new Promise(done => setTimeout(done, 100)); return nav?.navPlan ?? null; }

/* ---------- 自己選的在帶路時，每一幀 ---------- */
function frame(t) {
  if (!arbiter.own) { looping = false; return; }
  requestAnimationFrame(frame);
  const dt = last ? Math.min(0.1, (t - last) / 1000) : 0.016; last = t;
  if (here() !== room) { from = room; resolve(); aim(); }
  nav?.navTick(dt); post?.waveFlag(t / 1000);
  if (state.busy) return;   // 轉場、玩法、選單開著的時候先不收
  if (arbiter.own.kind === 'flag' && arrived()) arrive(); from = undefined;
}
/** 走到了：在旗子旁邊，或是從旗子旁邊的門走進那棟建築 */
function arrived() {
  const own = arbiter.own;
  if (own.room === here()) return Math.hypot(own.x - pos.x, own.z - pos.z) < own.r && Math.abs(pos.y - groundH(own.x, own.z)) < HIGH;
  const door = from !== undefined && from === own.room && world.interiors[here()]?.entrance;
  return !!door && (door.room || null) === own.room && Math.hypot(door.x - own.x, door.z - own.z) < 8;
}
function arrive() {
  const { name } = arbiter.release(); AU.sfx('chime'); change();
  toast(arbiter.lead === 'quest' ? `到了${name}，任務接著帶路` : `到了${name}`);
}

if (import.meta.env?.DEV || new URLSearchParams(globalThis.location?.search || '').has('debug')) globalThis.__guide = { nav: navDebug, planner, lead: guideLead, own: ownPlace, view: ownGuide, plant, release, spots: () => ({ quest: questSpot(), own: ownSpot() }), post: () => post?.flagInfo() ?? null };
