/**
 * 屋頂與牆：雄鷹在天上、或站在屋頂上時用的移動規則。
 *
 * 走在地面上的人完全不經過這裡：地面照舊用 core/collision.js 的平面碰撞和各地圖登記的高度，
 * 所以從雨遮、天橋、風雨走廊底下走過去，不會被頂蓋吸上去，走路的行為也跟以前一模一樣。
 *
 * 飛起來之後改看真正的模型（roof-index.js 的三角形）：
 *   腳下：不高於腳底加一階（STEP）的最高面。屋頂、雨遮、天橋都能站，走出邊緣就往下飄
 *   身體：半徑 R 的圓柱，碰到牆就貼著滑；圓心永遠不會穿過任何一面，所以進不到牆裡
 *   頭上：往上飛會被頂住。頂到窄屋簷時自己往外滑出去；在騎樓、雨遮、走廊底下按著往上，會自己繞到最近的開口
 * 降到地面的那一刻交回原本的規則。
 *
 * 查詢表在變成雄鷹之後才開始建，每一幀只做一小段（BUDGET），離玩家近的先做；沒變雄鷹的人沒有任何成本。
 * 一次只留目前這張地圖的表。
 */
import { Box3 } from 'three';
import { state } from './state.js';
import { late } from './late.js';
import { scene } from './engine.js';
import { rooms } from './rooms.js';
import { groundH, pos } from './gameplay.js';
import { insideScene, resolve } from './collision.js';
import { RoofIndex } from './roof-index.js';
import { RoofScan } from './roof-scan.js';
import { findWayOut } from './roof-escape.js';

const R = 0.4, STEP = 0.4, TALL = 1.45;   // 身體半徑（跟走路的碰撞一樣）、一步能跨上的高度、身高
const LOW = 1;                 // 比地面高不到一公尺的東西（長椅、矮花台）不當屋頂，維持原本的規則
const STRIDE = 0.2;            // 一小步最多移動多少；比 R 小，才不會一步跨過薄牆
const EAVE = [0.6, 1.2, 1.8];  // 屋簷凸出這麼多以內，頂到時會自己滑出去
const BUDGET = { calm: 1.5, up: 3, near: 12 };   // 每幀最多幾毫秒：平常、飛行中、旁邊還有沒收完的牆（或正在轉場，畫面是黑的）
/** 有屋頂的地圖（null 是山下）與查詢表要多收多寬。室內房間不在這裡，行為不變 */
const MAPS = { '': { x0: -265, x1: 212, z0: -242, z1: 80, low: 0.9 }, 'uphill-teaching': {}, 'uphill-campus': {}, 'dah-hsian': {} };
const MARGIN = 40;

let index = null, scan = null, home = null, on = false, up = false, stroll = false, touchRoof = false, nextPass = 0, tidy = false, tilt = 0, shown = null;
const slip = { x: 0, z: 0, t: 0 }, way = { path: null, search: null, k: 0, y: 0, wait: 0, ghost: false, at: 0, tries: 0, fails: 0 }, BODY = { r: R, step: STEP, tall: TALL };
let sx = 0, sz = 0;

function open(id) {
  const map = MAPS[id], b = map.x0 === undefined ? rooms[id].def.bounds : map;
  index = new RoofIndex({ x0: b.x0 - MARGIN, x1: b.x1 + MARGIN, z0: b.z0 - MARGIN, z1: b.z1 + MARGIN });
  scan = new RoofScan(id ? rooms[id].scene : scene, index, { low: map.low }); home = id; tidy = false; nextPass = state.time + 2; shown = null;
}
/**
 * 有些屋頂在鏡頭移到上方時會先藏起來，讓走在裡面的人看得見室內（例如九舍大廳）。
 * 人在屋頂上面的時候要留著，不然會看起來站在半空中、一眼望進房間。
 */
function keepRoofs(id) {
  shown = scan.hides.map(o => ({ o, y: new Box3().setFromObject(o).min.y })); if (!shown.length) return;
  const s = id ? rooms[id].scene : scene, list = shown, previous = s.onBeforeRender;
  s.onBeforeRender = function (...args) { previous?.apply(this, args); if (up && list === shown) for (const r of list) if (pos.y > r.y) r.o.visible = true; };
}
/**
 * 每一幀移動之前叫一次，回傳這一幀用哪一套規則：
 *   'roof' 屋頂規則：雄鷹在天上，或還站在屋頂上
 *   'walk' 走路的規則：雄鷹走下坡、下階梯時腳會離地一點點，不算飛，牆照地面的擋
 *   false  照舊。沒變雄鷹的人在第一行就離開
 */
export function roofBegin(flying) {
  if (!state.isEagle && !on) return false;
  const id = state.room || '';
  if (!MAPS[id]) { late.resetRoof(); return false; }
  if (home !== id || !index) { late.resetRoof(); open(id); }
  if (!flying) stroll = !on; else if (stroll && (state.vy > 0 || pos.y - groundH(pos.x, pos.z) > 0.7)) stroll = false;
  const was = up; up = flying && !stroll || on;
  if (up && scan.idle && (!was || state.time > nextPass)) { scan.restart(); nextPass = state.time + 1.5; }   // 剛起飛、以及飛行中每隔一陣子：看看有沒有新搭的帳篷
  if (!scan.idle) { scan.work(state.busy ? BUDGET.near : !up ? BUDGET.calm : scan.pending(pos.x, pos.z) < 6 ? BUDGET.near : BUDGET.up, pos.x, pos.z); tidy = false; }
  else if (!shown) keepRoofs(id);
  else if (!tidy && !up) { index.trim(); tidy = true; }
  return up ? 'roof' : flying ? 'walk' : false;
}

/** 走一小步，碰到牆就貼著滑。走不通就停在原地，絕不讓圓心穿過任何一面 */
function slide(dx, dz, lo, hi, low) {
  let x = sx + dx, z = sz + dz, clear = false, met = false; const hit = index.hit;
  for (let k = 0; k < 6; k++) { if (!index.touch(x, z, R, lo, hi, low)) { clear = true; break; } met = true; x += hit.x * hit.d; z += hit.z * hit.d; }
  if (clear && !met) { sx = x; sz = z; return; }
  if (clear ? !index.crosses(sx, sz, x, z, lo, hi, low) : index.touch(sx, sz, R, lo, hi, low) && !index.crosses(sx, sz, x = sx + dx, z = sz + dz, lo, hi, low)) { sx = x; sz = z; }   // 後半：本來就卡在縫裡（例如從樹叢起飛），放他走出來
}
/** 頂到屋簷：找最近、頭上沒東西又站得下的方向。同一個高度滑了三次還是上不去，就換成找路（bump） */
function findEave(y, low) {
  if (Math.abs(y - way.at) > 0.3) { way.at = y; way.tries = way.fails = 0; } if (way.tries > 2) return;
  for (const d of EAVE) for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, ux = Math.cos(a), uz = Math.sin(a), x = sx + ux * d, z = sz + uz * d;
    if (index.ceiling(x, z, y + TALL - 0.3, y + TALL + 1.5) === Infinity && !index.touch(x, z, R * 0.9, y + STEP, y + TALL + 0.5, low) && !index.crosses(sx, sz, x, z, y + STEP, y + TALL - 0.3, low)) { slip.x = ux; slip.z = uz; slip.t = d / 4 + 0.15; way.tries++; return; }
  }
}
/** 腳下的面。兩側都有屋頂、只有中間一條縫的地方（伸縮縫、水溝）當成沒有縫 */
function floorAt(x, z, cap) {
  let f = index.floor(x, z, cap);
  const a = Math.min(index.floor(x + 0.2, z, cap), index.floor(x - 0.2, z, cap)), b = Math.min(index.floor(x, z + 0.2, cap), index.floor(x, z - 0.2, cap));
  if (Math.max(a, b) > f + 0.5) f = Math.max(a, b);
  return f;
}
/**
 * 頂著天花板還按著往上、又沒有在控制方向：繞到最近的開口（roof-escape.js）。
 * 四面都沒有路，表示人卡在看得到的模型底下（例如走進畫出來比較高的山坡裡），這時候直接往上穿出去，不讓玩家困住。
 * 回傳 true 表示這一幀由它帶著走。
 */
function lead(p, prev, dt, lift, steer) {
  if (!lift || steer) { forget(); return false; }
  if (way.ghost) {
    p.x = prev.x; p.z = prev.z; p.y = prev.y + 4 * dt; state.vy = 0.01;
    if (index.ceiling(p.x, p.z, p.y - 0.3, p.y + TALL + 0.3) === Infinity && !index.touch(p.x, p.z, R, p.y, p.y + TALL)) way.ghost = false;
    return true;
  }
  if (way.search) {   // 還在找路：停在原地
    const r = way.search.next(); p.x = prev.x; p.z = prev.z; p.y = prev.y; state.vy = 0.01; if (!r.done) return true;
    way.search = null; way.path = r.value; way.k = 0; if (r.value && way.fails < 3) way.y = r.value.y; else { way.path = null; way.ghost = true; } return true;
  }
  if (!way.path) return false;
  const { points } = way.path, h = Math.max(way.y, groundH(prev.x, prev.z) + 0.1); state.vy = 0.01;   // 沿路地面會高起來，離地一點點走，才不會踩到地就停下來
  if (prev.y > h + 0.05) { p.x = prev.x; p.z = prev.z; p.y = Math.max(h, prev.y - 4 * dt); return true; }
  const dx = points[way.k] - prev.x, dz = points[way.k + 1] - prev.z, d = Math.hypot(dx, dz), go = Math.min(d, 4.5 * dt); p.y = Math.max(h, prev.y);
  sx = prev.x; sz = prev.z; if (d > 1e-4) slide(dx / d * go, dz / d * go, prev.y + STEP, prev.y + TALL, groundH(prev.x, prev.z) + LOW);
  way.wait = Math.hypot(sx - prev.x, sz - prev.z) < go * 0.3 && d > 0.15 ? way.wait + dt : 0;
  if (d < 0.15) { way.k += 2; if (way.k >= points.length) way.path = null; } else if (way.wait > 0.5) { way.path = null; way.fails++; }   // 走不動就放掉，下次頂到再重找
  p.x = sx; p.z = sz; return true;
}
/** 頭頂到東西的那一刻 */
function bump(p, dt, lift, steer, low, g) {
  if (!lift || slip.t > 0) return; findEave(p.y, low); if (slip.t > 0 || steer) return;
  way.wait += dt; if (way.wait < 0.25) return;   // 只是擦到一下的不算
  way.wait = 0; way.search = findWayOut(index, p.x, p.y, p.z, g, BODY);
}
function forget() { way.path = way.search = null; way.ghost = false; way.wait = 0; }
/**
 * 這一幀的位移（loop.js 已經加到 p 上）改成照模型走，回傳腳下的高度。
 * prev 是這一幀開始的位置；lift 表示玩家正按著往上飛；steer 表示玩家正在控制方向。
 */
export function roofStep(p, prev, dt, lift, steer = false) {
  let mx = p.x - prev.x, mz = p.z - prev.z; const g0 = groundH(prev.x, prev.z), low = g0 + LOW, led = lead(p, prev, dt, lift, steer);
  if (!led) {
    if (slip.t > 0) { slip.t -= dt; mx = slip.x * 4 * dt; mz = slip.z * 4 * dt; }
    const len = Math.hypot(mx, mz), lo = prev.y + STEP, hi = prev.y + TALL; sx = prev.x; sz = prev.z;
    if (len < 3) for (let i = 0, n = Math.max(1, Math.ceil(len / STRIDE)); i < n; i++) slide(mx / n, mz / n, lo, hi, low); else { sx = p.x; sz = p.z; }
    p.x = sx; p.z = sz;
  }
  let g = groundH(p.x, p.z);
  if (g > prev.y + 0.9 && g0 <= prev.y + 0.9) { p.x = prev.x; p.z = prev.z; g = g0; }   // 撞上陡坡或登記過高度的屋頂側面：當成牆，不把人吸上去
  if (way.ghost) { touchRoof = false; return Math.min(g, p.y - 0.01); }
  if (p.y > prev.y) {
    const c = index.ceiling(p.x, p.z, prev.y + TALL - 0.3, p.y + TALL);
    if (c < Infinity) { p.y = Math.max(g, Math.min(prev.y, c - TALL)); state.vy = 0; if (!led) bump(p, dt, lift, steer, low, g); }
  }
  let f = floorAt(p.x, p.z, Math.max(prev.y, p.y) + STEP); touchRoof = f >= g + LOW; if (!touchRoof) f = g;
  if (state.vy > 0 || lift) { if (p.y <= f) p.y = f + 0.002; }            // 正在往上（或頂著矮簷還按著）：不算著地，不然會在飛和站之間跳來跳去
  else if (on && state.grounded && p.y > f && p.y - f < STEP + 0.05) p.y = f;   // 站著往下坡走：貼著屋頂，不會一直彈起來
  return f;
}
/** 著地判斷之後叫。回傳 true 表示已經踩回地面，之後照原本的走路規則 */
export function roofSettle(p, prev) {
  if (!state.grounded || touchRoof) { on = true; return false; }
  // 落在建築圍起來的天井、或不能走的山坡上：原本的規則會把人推到別的地方（瞬間移動），所以先留在這裡用模型的牆擋。
  // 走到離可以走的地方不到 60 公分才交回去。飛出地圖外才落地的，照舊拉回邊界
  const b = home && rooms[home].def.bounds;
  if (b ? p.x >= b.x0 && p.x <= b.x1 && p.z >= b.z0 && p.z <= b.z1 : insideScene(p)) { const q = { x: p.x, y: p.y, z: p.z }; resolve(q, undefined, prev); if (Math.hypot(q.x - p.x, q.z - p.z) > 0.6) { on = true; return false; } }
  on = false; forget(); return true;
}

/** 從 from 沿 dir 看出去，鏡頭可以退多遠（左右各讓 30 公分，畫面邊緣才不會切進牆裡） */
function sight(from, dx, dy, dz, want) {
  const l = Math.hypot(dx, dz) || 1, ox = dz / l * 0.3, oz = -dx / l * 0.3, far = want + 0.4;
  const d = Math.min(index.ray(from.x, from.y, from.z, dx, dy, dz, far), index.ray(from.x + ox, from.y, from.z + oz, dx, dy, dz, far), index.ray(from.x - ox, from.y, from.z - oz, dx, dy, dz, far));
  return d < far ? Math.max(0.2, d - 0.4) : want;
}
/** 飛行時的鏡頭：不鑽進建築。背後就是牆、退不開的時候，把鏡頭往上抬。會改 dir，回傳距離 */
export function roofCamera(from, dir, want, dt) {
  if (!index) return want;
  const flat = Math.hypot(dir.x, dir.z) || 1e-6, a = Math.atan2(dir.y, flat), ux = dir.x / flat, uz = dir.z / flat; let to = 0;
  if (sight(from, dir.x, dir.y, dir.z, want) < 2) for (let k = 1; k <= 3; k++) { to = Math.min(1.45 - a, k * 0.4); if (to <= 0) { to = 0; break; } const c = Math.cos(a + to); if (sight(from, ux * c, Math.sin(a + to), uz * c, want) > 2.4) break; }
  tilt += (to - tilt) * (1 - Math.exp(-dt * (to > tilt ? 14 : 4))); if (tilt < 0.01) { tilt = 0; return sight(from, dir.x, dir.y, dir.z, want); }
  const c = Math.cos(a + tilt); dir.set(ux * c, Math.sin(a + tilt), uz * c); return sight(from, dir.x, dir.y, dir.z, want);
}

/** 被直接放到別的位置（讀檔、脫困、進出場景）：從地面規則重新開始 */
late.resetRoof = () => { on = up = stroll = false; slip.t = 0; forget(); };

/** 除錯與測試：__game.roof() */
export const roofStats = () => ({ on, up, way, slip, home, index, scan, triangles: index?.count ?? 0, links: index?.links ?? 0, bytes: index?.bytes ?? 0, meshes: scan?.records.size ?? 0, idle: !!scan?.idle });
