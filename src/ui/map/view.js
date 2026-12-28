/**
 * 校園地圖。整個遊戲只有這一張，按 M（#mapw）和手帳的「校園地圖」頁共用同一個，打開時才搬過去。
 *
 * 底圖是遊戲裡的校園從天上拍下來的（scripts/map-shots.mjs），一張圖一個 <img>，拖曳和縮放只改 transform；
 * 地名是 HTML 按鈕（鍵盤按得到、字永遠清楚）；路線、圖釘、主角畫在同一張 canvas 上。
 * 點一個地方就插旗、畫出沿路怎麼走；按「帶我去」才交給 systems/guide 帶路。這裡不保存進度，也不決定誰在帶路。
 */
import { state } from '../../core/state.js';
import { groundH, pos, spots } from '../../core/gameplay.js';
import { rooms } from '../../core/rooms.js';
import { entranceRoom, exitDestination } from '../../core/room-navigation.js';
import { player } from '../../actors/player.js';
import { crystals } from '../../systems/stories.js';
import { cultureMarks } from '../../systems/culture/index.js';
import { samePlace } from '../../systems/guide/arbiter.js';
import { goalNow, guideLead, onGuide, ownPlace, plant, planner, questLeads, release, stopFor } from '../../systems/guide/index.js';
import SHOTS from './shots.json';
import PLACES from './places.json';
import { mapFile } from './mini.js';
import { nameSpots, placeLabels, turned } from './labels.js';
import { drawPlain } from './plain.js';
import { toAngle, toWorld, toX, toY } from './project.js';
import { BLUE, GOLD, INK, RED, bang, dots, face, flag, frog, prints, story, straight, treasure } from './draw.js';

const ZOOM = 3.2, TREASURE = { x: -30, z: -185 };   // 最多放大幾倍；百年寶藏的問號
const calm = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(pointer: coarse)');
const IDS = Object.keys(SHOTS), mapOf = room => IDS.find(id => SHOTS[id].room === (room || null));

const el = (tag, cls, text, more) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; for (const [k, v] of Object.entries(more || {})) n.setAttribute(k, v); return n; };
const button = (cls, text, fn, label) => { const b = el('button', cls, text, label && { 'aria-label': label }); b.type = 'button'; b.addEventListener('click', fn); return b; };

/* ---------- 畫面 ---------- */
export const root = el('div', 'cm');
const stage = el('div', 'cm-stage', '', { tabindex: '-1', role: 'group', 'aria-label': '校園地圖，方向鍵移動，加號和減號縮放' }), plain = el('canvas', 'cm-plain'), photo = el('img', 'cm-photo', '', { alt: '', draggable: 'false' }), names = el('div', 'cm-names'), over = el('canvas', 'cm-over'), g = over.getContext('2d');
stage.append(plain, photo, over, names);
const goal = el('section', 'cm-card cm-goal', '', { 'aria-live': 'polite' }), goalTag = el('span', 'cm-tag'), goalName = el('b'), goalFar = el('span', 'cm-far'), wait = el('div', 'cm-wait'), waitName = el('span'), back = button('cm-link', '改回任務', () => { release(); pick = null; replan(); });
wait.append(el('small', '', '任務先等你'), waitName, back); goal.append(goalTag, goalName, goalFar, wait);
const find = el('select', 'cm-btn cm-find', '', { id: 'map-place', 'aria-label': '找一個地點' });
const zoom = el('div', 'cm-card cm-zoom'), north = el('span', 'cm-north', 'N', { 'aria-hidden': 'true' }), locate = button('', '', () => { show(me.map); glide(X0(me), Y0(me)); }, '回到我的位置');
locate.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>';
zoom.append(north, button('', '＋', () => zoomBy(1.5), '放大'), button('', '－', () => zoomBy(1 / 1.5), '縮小'), locate);
const card = el('div', 'cm-card cm-pick'), cardText = el('div', '', '', { role: 'status' }), cardName = el('b'), cardNote = el('span'), cardBtns = el('div', 'cm-acts'), off = button('cm-btn', '收旗', drop), go = button('cm-btn cm-go', '帶我去', start);
cardText.append(cardName, cardNote); cardBtns.append(off, go); card.append(cardText, cardBtns);
const tabs = el('div', 'cm-card cm-tabs', '', { role: 'tablist', 'aria-label': '切換地圖' });
for (const id of IDS) { const b = button('', SHOTS[id].name, () => show(id)); b.setAttribute('role', 'tab'); b.dataset.map = id; tabs.append(b); }
const low = el('div', 'cm-low'), say = el('div', 'cm-card cm-say', '', { role: 'status' }); low.append(card, tabs); root.append(stage, goal, find, zoom, low, say);

/* ---------- 現在的樣子 ---------- */
let map = 'campus', shot = SHOTS.campus, me = { map: 'campus', x: 0, z: 0, y: 0, dir: 0, inside: '' };
let W = 0, H = 0, s = 1, min = 1, tx = 0, ty = 0, fly = null, dirty = true, frame = 0, last = 0, grown = 0, onGo = null;
let pick = null, hot = null, goalMark = null, hints = [], things = [], mine = null, waits = null;   // pick：正在選的；mine、waits：兩條路線（要走的、先等著的）

const X0 = p => toX(shot, p.x), Y0 = p => toY(shot, p.z, p.y || 0), X = p => X0(p) * s + tx, Y = p => Y0(p) * s + ty;
/** 某張地圖上某一點的地面高度；山上才有差 */
const heightOf = id => { const { room } = SHOTS[id]; return !room ? null : room === (state.room || null) ? (x, z) => groundH(x, z) : rooms[room]?.def?.heightAt || null; };
const lift = (id, p) => Number.isFinite(p.y) ? p.y : heightOf(id)?.(p.x, p.z) || 0;

/** 主角在哪張地圖的哪裡。在室內就算在門口，inside 是那棟的名字 */
function whereAmI() {
  let room = state.room || null, at = { x: pos.x, z: pos.z }, inside = '';
  for (let k = 0; k < 4 && !mapOf(room); k++) { const def = rooms[room]?.def; if (!def) break; inside ||= def.name || '室內'; const out = exitDestination(def); room = out.room ?? entranceRoom(def); at = out.spawn || def.entrance || at; }
  const id = mapOf(room) || 'campus'; me = { map: id, room: SHOTS[id].room, x: at.x, z: at.z, y: lift(id, at), dir: state.driving ? state.carYaw : player.rotation.y, inside };
}
/** 圖上要標的東西。還沒拿到秘寶地圖時，校園故事和寶藏一個都不放 */
function collect() {
  const marks = cultureMarks(), spot = goalNow(); hints = (marks?.hints || []).map(h => ({ ...h, kind: 'hint', map: mapOf(h.room) })).filter(h => h.map);
  // 金色只有一個，跟目標卡是同一個：正在追蹤的任務，或百年秘寶那一條指的建築
  const aim = marks?.goal || (spot && Number.isFinite(spot.x) ? spot : null); goalMark = aim && mapOf(outside(aim).room) ? { ...outside(aim), title: spot?.title || aim.title, kind: 'goal', map: mapOf(outside(aim).room) } : null;
  things = [];
  if (state.haveMap) {
    for (const c of crystals) things.push({ kind: 'story', map: 'campus', x: c.mapAt.x, z: c.mapAt.z, got: c.got, name: c.got ? c.name.replace(/^校園故事．/, '') : '校園故事', note: c.got ? '已經收集' : '還沒找到，發光的水晶就在這附近' });
    things.push({ kind: 'treasure', map: 'campus', ...TREASURE, name: '百年寶藏', note: '收集校園故事，寶藏就會現身' });
  }
  const toad = spots.find(p => p.id === 'naiwa'); if (toad && !state.holdNaiwa) things.push({ kind: 'frog', map: 'campus', x: toad.x, z: toad.z, name: '奶蛙', note: '牠會自己換地方' });
  for (const p of [goalMark, ...hints, ...things]) if (p) p.y = lift(p.map, p);
}
/** 任務的地點在室內時，圖上標在那棟的門口 */
function outside(p) { let at = { ...p, room: p.room || null }; for (let k = 0; k < 4 && at.room && !mapOf(at.room); k++) { const e = rooms[at.room]?.def?.entrance; if (!e) break; at = { ...at, room: e.room || null, x: e.x, z: e.z, y: undefined, inside: true }; } return at; }

/* ---------- 路線 ---------- */
let plan = null;   // nav 的 navPlan；沒下載到就只有直線
planner().then(fn => { plan = fn; replan(); });
/** 從主角到 place 的一段：在別張地圖就先到橋頭或公車站（via） */
function leg(place) {
  const stop = stopFor(place, me.room); if (!stop) return null;
  const from = { x: me.x, z: me.z }, to = { x: stop.x, z: stop.z }, way = plan?.(me.room, from, to) || { done: true, straight: true, meters: Math.max(1, Math.round(Math.hypot(to.x - from.x, to.z - from.z))), pts: [[from.x, from.z], [to.x, to.z]], at: to, step: () => true };
  return { way, to, via: stop.final ? '' : stop.leave ? stop.say || `先離開${stop.name}` : `先到${stop.name}` };
}
/** 帶路的是旗子、或正在選地方，任務的路線就變成小點 */
const flagged = () => pick || (ownPlace() && { ...ownPlace(), kind: ownPlace().kind, map: mapOf(ownPlace().room) });
function replan() { const target = flagged(); mine = target && target.kind !== 'goal' ? leg(target) : null; waits = goalMark && (questLeads() || pick?.kind === 'goal') ? leg(goalMark) : null; ui(); }
const far = l => (!l ? '' : !l.way.done ? '找路中' : l.way.none ? '這裡走不到' : `${me.inside ? `先離開${me.inside}，` : ''}${l.via ? `${l.via}，` : ''}${l.way.straight ? '直線' : '沿路'} ${l.way.meters} 公尺`);

/* ---------- 右上、左上、下面的卡片 ---------- */
function ui() {
  const own = ownPlace(), spot = goalNow(), leading = guideLead(), flagOn = !!own;
  goal.classList.toggle('flag', flagOn); goal.hidden = !flagOn && !spot?.title; goalTag.textContent = flagOn ? (own.kind === 'booth' ? '攤位帶路中' : '紅旗帶路中') : leading === 'quest' ? '任務帶路中' : '目前目標';
  goalName.textContent = flagOn ? `前往${own.name}` : spot?.title || ''; goalFar.textContent = flagOn ? (pick ? '' : far(mine)) : far(waits); goalFar.hidden = !goalFar.textContent;
  const same = flagOn && goalMark && samePlace(own, goalMark); wait.hidden = !flagOn || !spot?.title || same; waitName.textContent = spot?.title || '';
  const p = pick, l = p?.kind === 'goal' ? waits : mine; go.classList.toggle('gold', p?.kind === 'goal');
  if (p) { cardName.textContent = p.kind === 'goal' ? p.title : p.name; cardNote.textContent = [p.note, far(l)].filter(Boolean).join('　'); go.hidden = !!l?.way.none; off.hidden = false; off.textContent = '取消'; }
  else if (flagOn) { cardName.textContent = own.name; cardNote.textContent = own.kind === 'flag' ? '走到就會自動收旗' : '活動地圖選的攤位'; go.hidden = true; off.hidden = false; off.textContent = own.kind === 'flag' ? '收旗' : '清除'; }
  else { cardName.textContent = me.inside ? `你在${me.inside}裡面` : '點一棟樓，就會插旗'; cardNote.textContent = map === me.map ? '空地也可以點' : `你現在在${SHOTS[me.map].name}`; go.hidden = off.hidden = true; }
  cardBtns.hidden = go.hidden && off.hidden; layoutNames(); dirty = true;
}
let bell = 0; function tell(text) { say.textContent = text; say.classList.add('on'); clearTimeout(bell); bell = setTimeout(() => say.classList.remove('on'), 1700); }

/* ---------- 選地方、出發 ---------- */
function choose(p) {
  if (p.map === me.map && !me.inside && Math.hypot(p.x - me.x, p.z - me.z) < 3) { tell('你就在這裡'); return; }
  pick = p; grown = 0; hot = null; replan(); if (p.map === map) frameUp(p);
}
/** 目的地和主角盡量一起看得到；太遠就讓目的地留在畫面裡，往主角那一側靠 */
function frameUp(p, z = s) {
  const ax = X0(p), ay = Y0(p), dx = me.map === map ? X0(me) - ax : 0, dy = me.map === map ? Y0(me) - ay : 0, fit = (d, most) => Math.sign(d) * Math.min(Math.abs(d) / 2, Math.max(0, most) / z);
  const side = W < 600 ? 120 : 80, cx = ax + fit(dx, W / 2 - side), cy = ay + fit(dy, (H - inset()) / 2 - 100), x = X(p), y = Y(p), seen = q => q[0] > 50 && q[0] < W - side + 10 && q[1] > 90 && q[1] < H - inset(); if (z === s && seen([x, y]) && (me.map !== map || seen([X(me), Y(me)]))) return;
  glide(cx, cy, z);
}
const placeOf = (id, p) => ({ kind: 'place', id: p.id, map: id, room: SHOTS[id].room, name: p.n, x: p.d[0], z: p.d[1], y: p.y, box: p.box });
/** 取消選擇；沒有在選的時候，把插著的旗收掉 */
function drop() { if (pick) pick = null; else release(); replan(); }
function start() {
  const p = pick; if (!p) return; pick = null;
  // 任務的地點：任務本來就會帶路，把旗子收掉就好；百年秘寶那一條沒有足跡，才真的插一支旗
  if (p.kind === 'goal' && questLeads()) release(); else plant({ name: p.kind === 'goal' ? p.name || '目的地' : p.goto || p.name, room: SHOTS[p.map].room, x: mine && !mine.via ? mine.way.at.x : p.x, z: mine && !mine.via ? mine.way.at.z : p.z });
  onGo?.();
}

/* ---------- 地名 ---------- */
let tags = [];
function buildNames() {
  names.replaceChildren();
  tags = nameSpots(PLACES[map]).map(t => { if (t.kind) return { ...t, n: el('span', `cm-nm ${t.kind}`, t.n) }; const to = placeOf(map, t.place), b = button(`cm-nm r${t.r}`, t.n, () => choose(to)); b.dataset.place = to.id; return { ...t, n: b, to }; });
  names.append(...tags.map(t => t.n)); tags.forEach(t => { t.w = 0; });
}
/** 哪些名字放得下。只有縮放、換圖、選了別的地方才重算；拖曳時整層一起移動 */
function layoutNames() {
  if (!W || !tags.length) return;
  for (const t of tags) if (!t.w) { t.bw = t.n.offsetWidth; t.bh = t.n.offsetHeight; [t.w, t.h] = turned(t.bw, t.bh, t.deg); }
  const at = p => { const x = X0(p) * s, y = Y0(p) * s; return p.kind ? [x - 13, y - 32, x + 13, y + 4] : [x - 17, y - 17, x + 17, y + 17]; };
  const chosen = pick?.id || (!pick && ownPlace()?.name), taken = [...(me.map === map ? [me] : []), ...[goalMark, ...hints, ...things].filter(p => p?.map === map)].map(at);
  const put = placeLabels(tags.map(t => ({ x: t.x, y: t.y, w: t.w, h: t.h, r: t.r, tall: t.tall, keep: !!t.to && (t.to.id === chosen || t.to.name === chosen) })), { s, min, taken });
  tags.forEach((t, i) => { const on = t.on = put[i] !== null; t.dy = put[i] || 0; t.n.classList.toggle('on', on); t.n.classList.toggle('sel', !!t.to && (t.to.id === chosen || t.to.name === chosen)); if (t.to) t.n.tabIndex = on ? 0 : -1; t.n.style.transform = `translate(${(t.x * s - t.bw / 2).toFixed(1)}px,${(t.y * s - t.bh / 2 + t.dy).toFixed(1)}px)${t.deg ? ` rotate(${t.deg}deg)` : ''}`; });
}

/* ---------- 鏡頭 ---------- */
const inset = () => (H < 460 && W >= 560 ? 66 : W >= 900 ? 100 : Math.min(150, H * 0.24));   // 下面被卡片蓋住多少，讓最南邊也拉得上來
function keep() { s = Math.max(min, Math.min(min * ZOOM, s)); tx = Math.min(0, Math.max(W - shot.W * s, tx)); ty = Math.min(0, Math.max(H - inset() - shot.H * s, ty)); dirty = true; }
function measure() {
  const w = root.clientWidth, h = root.clientHeight; if (!w || !h) return; const d = Math.min(2, devicePixelRatio || 1), was = min; W = w; H = h;
  root.classList.toggle('narrow', w < 600); root.classList.toggle('short', h < 460 && w >= 560); root.classList.toggle('small', w < 600 && h < 620);
  over.width = Math.round(W * d); over.height = Math.round(H * d); g.setTransform(d, 0, 0, d, 0, 0);
  min = Math.max(W / shot.W, H / shot.H); s = was && s > was * 1.001 ? s : min; keep(); layoutNames();
}
function zoomAt(k, x, y) { const n = Math.max(min, Math.min(min * ZOOM, s * k)); tx = x - (x - tx) * n / s; ty = y - (y - ty) * n / s; s = n; keep(); layoutNames(); }
/** 滑過去，讓圖上的 (px, py) 到畫面中間 */
function glide(px, py, z = s) {
  z = Math.max(min, Math.min(min * ZOOM, z)); const mid = (H - inset()) / 2 + 20;
  if (calm.matches) { s = z; tx = W / 2 - px * s; ty = mid - py * s; keep(); layoutNames(); return; }
  fly = { mid, t: 0, from: [s, (W / 2 - tx) / s, (mid - ty) / s], to: [z, px, py] };
}
const zoomBy = k => { const mid = (H - inset()) / 2 + 20; glide((W / 2 - tx) / s, (mid - ty) / s, s * k); };

/** 換一張地圖。圖用到才下載；還沒好的時候先看得到簡圖 */
function show(id, force = false) {
  if (map === id && !force) return; map = id; shot = SHOTS[id]; hot = null; fly = null;
  plain.width = Math.round(shot.W / 4); plain.height = Math.round(shot.H / 4); const p = plain.getContext('2d'); p.scale(0.25, 0.25); drawPlain(p, shot, PLACES[id].places); for (const n of [plain, photo]) { n.style.width = `${shot.W}px`; n.style.height = `${shot.H}px`; }
  photo.classList.remove('on'); photo.onload = () => { photo.classList.add('on'); }; photo.onerror = () => { photo.removeAttribute('src'); tell('空拍圖沒有下載成功，先看簡圖'); }; photo.src = mapFile(shot.file); if (photo.complete && photo.naturalWidth) photo.classList.add('on');
  root.style.background = shot.edge || ''; stage.setAttribute('aria-label', `${shot.name}的地圖，方向鍵移動，加號和減號縮放`); north.hidden = !!shot.unsure;
  for (const b of tabs.children) { const on = b.dataset.map === id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on) b.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); }
  buildNames(); fillFind(); min = 0; s = 0; measure(); const at = pick?.map === id ? pick : me.map === id ? me : null; tx = W / 2 - (at ? X0(at) : shot.W / 2) * s; ty = (H - inset()) / 2 + 20 - (at ? Y0(at) : shot.H / 2) * s; keep(); ui();
}
function fillFind() {
  const list = id => PLACES[id].places.map(p => new Option(p.aka || p.n, id === map ? p.id : `${id}/${p.id}`)).sort((a, b) => a.text.localeCompare(b.text, 'zh-Hant'));
  find.replaceChildren(new Option('找地點', ''), ...[map, ...IDS.filter(id => id !== map)].map(id => { const o = document.createElement('optgroup'); o.label = SHOTS[id].name; o.append(...list(id)); return o; }));
}
find.addEventListener('change', () => {
  const [id, key] = find.value.includes('/') ? find.value.split('/') : [map, find.value], p = PLACES[id].places.find(q => q.id === key); find.value = ''; if (!p) return;
  const to = placeOf(id, p); if (id !== map) { pick = to; show(id); } choose(to);
});

/* ---------- 手指、滑鼠、鍵盤 ---------- */
const fingers = new Map(); let moved = 0, pinch = 0;
const at = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
/** 點到什麼：先看圖釘，再看名字、房子（小的優先），都不是就是空地。名字的按鈕只給鍵盤和報讀用，手指一律由這裡判斷，從名字上開始拖也拖得動 */
function hit(px, py) {
  const pins = [goalMark, ...hints, ...things].filter(p => p?.map === map); let best = null, near = touch.matches ? 26 : 20;
  for (const p of pins) { const d = Math.hypot(X(p) - px, Y(p) - (p.kind === 'goal' || p.kind === 'hint' ? 16 : 0) - py); if (d < near) { near = d; best = p; } }
  if (best) return best.kind === 'hint' ? { ...best, name: '校園傳聞', goto: best.name, note: best.rumor } : best;
  for (const t of tags) if (t.to && t.on && Math.abs(px - tx - t.x * s) < t.w / 2 + 8 && Math.abs(py - ty - t.y * s - t.dy) < t.h / 2 + 10) return t.to;
  const x = (px - tx) / s, y = (py - ty) / s, small = 22 / s; let size = Infinity;
  for (const p of PLACES[map].places) { const [a, b, c, d] = p.box, area = (c - a) * (d - b); if (x > a && x < c && y > b && y < d && area < size) { best = p; size = area; } }
  if (!best) for (const p of PLACES[map].places) { const [a, b, c, d] = p.box, away = Math.max(Math.abs(x - (a + c) / 2), Math.abs(y - (b + d) / 2)); if (away < small && away < size) { best = p; size = away; } }   // 圖上很小的東西，點在旁邊也算
  return best && placeOf(map, best);
}
function tap(px, py) {
  const p = hit(px, py); if (p) { choose(p); return; }
  if (map !== me.map) { tell(`到了${shot.name}，才能點空地`); return; }
  const height = heightOf(map), w = toWorld(shot, (px - tx) / s, (py - ty) / s, height); choose({ kind: 'spot', map, room: shot.room, name: '你選的位置', ...w, y: height?.(w.x, w.z) || 0 });
}
stage.addEventListener('pointerdown', e => {
  if (e.button > 0) return; stage.setPointerCapture?.(e.pointerId); fingers.set(e.pointerId, at(e)); if (fingers.size === 1) moved = 0; fly = null;
  const t = [...fingers.values()]; pinch = t.length === 2 ? Math.hypot(t[0][0] - t[1][0], t[0][1] - t[1][1]) : 0;
});
stage.addEventListener('pointermove', e => {
  const was = fingers.get(e.pointerId), now = at(e);
  if (!was) { if (e.pointerType === 'mouse') { const p = hit(...now); stage.classList.toggle('hand', !!p); const box = p?.box ? p : null; if (box?.id !== hot?.id) { hot = box; dirty = true; } } return; }
  const dx = now[0] - was[0], dy = now[1] - was[1]; fingers.set(e.pointerId, now); moved += Math.abs(dx) + Math.abs(dy);
  if (fingers.size === 1) { if (moved > 7) { stage.classList.add('drag'); tx += dx; ty += dy; keep(); } return; }
  const t = [...fingers.values()], d = Math.hypot(t[0][0] - t[1][0], t[0][1] - t[1][1]); moved = 99; tx += dx / 2; ty += dy / 2; if (pinch) zoomAt(d / pinch, (t[0][0] + t[1][0]) / 2, (t[0][1] + t[1][1]) / 2); pinch = d;
});
const lifted = e => { if (!fingers.delete(e.pointerId)) return; stage.classList.remove('drag'); if (e.type === 'pointerup' && !fingers.size && moved <= 7) tap(...at(e)); };
stage.addEventListener('pointerup', lifted); stage.addEventListener('pointercancel', lifted); stage.addEventListener('pointerleave', () => { if (hot) { hot = null; dirty = true; } });
stage.addEventListener('wheel', e => { e.preventDefault(); fly = null; zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), ...at(e)); }, { passive: false });
// 用 Tab 走到畫面外的地名：地圖滑過去，不讓瀏覽器自己捲動這一格
names.addEventListener('focusin', e => { const t = tags.find(q => q.n === e.target); if (!t) return; const x = t.x * s + tx, y = t.y * s + ty; if (x < 60 || x > W - 80 || y < 80 || y > H - inset() - 20) glide(t.x, t.y); });
stage.addEventListener('scroll', () => { stage.scrollLeft = stage.scrollTop = 0; });
/** 地圖打開時的按鍵；處理掉了就回傳 true。選單、按鈕自己會用的鍵不搶 */
export function mapKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target?.tagName === 'SELECT') return false;
  const pan = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  if (pan && e.target?.getAttribute?.('role') === 'tab') { const n = IDS[(IDS.indexOf(map) + (pan[0] + pan[1] < 0 ? 1 : -1) + IDS.length) % IDS.length]; show(n); tabs.querySelector(`[data-map="${n}"]`).focus(); return true; }
  if (pan) { fly = null; tx += pan[0] * 70; ty += pan[1] * 70; keep(); return true; }
  if (e.key === '+' || e.key === '=') { zoomBy(1.4); return true; } if (e.key === '-' || e.key === '_') { zoomBy(1 / 1.4); return true; }
  if (e.key === '0' || e.key === 'Home') { locate.click(); return true; }
  return false;
}

/* ---------- 畫 ---------- */
/** 路線在圖上的樣子。山坡上切細一點，才會跟著路面起伏；算一次就記住 */
function lineOf(l) {
  if (!l.line) {
    const y = shot.room ? heightOf(map) : null; l.line = [];
    l.way.pts.forEach(([x, z], i, all) => { const [a, b] = all[i - 1] || [x, z], n = y ? Math.max(1, Math.ceil(Math.hypot(x - a, z - b) / 4)) : 1; for (let k = i ? 1 : n; k <= n; k++) { const u = a + (x - a) * k / n, v = b + (z - b) * k / n; l.line.push([toX(shot, u), toY(shot, v, y?.(u, v) || 0)]); } });
  }
  return l.line.map(([x, y]) => [x * s + tx, y * s + ty]);
}
function outline(p, color, w) { const [a, b, c, d] = p.box; g.beginPath(); const x = a * s + tx - 3, y = b * s + ty - 3, ww = (c - a) * s + 6, hh = (d - b) * s + 6; if (g.roundRect) g.roundRect(x, y, ww, hh, 7); else g.rect(x, y, ww, hh); g.lineWidth = w; g.strokeStyle = color; g.stroke(); g.lineWidth = 1.6; g.strokeStyle = INK; g.stroke(); }
function route(l, own, t) { const line = lineOf(l), [fill, edge] = own ? ['#ee3f31', '#ffffff'] : ['#ffc428', '#7d4c12']; if (l.way.straight) straight(g, line, fill, edge); else prints(g, line, fill, edge, t, calm.matches); }
function paint(t) {
  const move = `translate(${tx.toFixed(2)}px,${ty.toFixed(2)}px)`; plain.style.transform = photo.style.transform = `${move} scale(${s})`; names.style.transform = move; g.clearRect(0, 0, W, H);
  const target = flagged(), here = map === me.map;
  if (hot && hot.id !== target?.id) outline(hot, '#fff', 6); if (target?.box && target.map === map) outline(target, RED, 6);
  if (here && target && target.kind !== 'goal') { if (waits?.way.done && !waits.way.none) dots(g, lineOf(waits), '#ffd666'); if (mine?.way.done && !mine.way.none) route(mine, true, t); } else if (here && waits?.way.done && !waits.way.none) route(waits, false, t);
  for (const p of things) if (p.map === map) { if (p.kind === 'story') story(g, X(p), Y(p), p.got); else if (p.kind === 'treasure') treasure(g, X(p), Y(p)); else frog(g, X(p), Y(p)); }
  for (const p of hints) if (p.map === map) bang(g, X(p), Y(p), 0.84, BLUE);
  if (goalMark?.map === map) bang(g, X(goalMark), Y(goalMark), 1.25, GOLD, !!target && target.kind !== 'goal');
  if (target && target.kind !== 'goal') {
    const spot = target.map === map ? { ...target, ...(mine?.way.done && !mine.via ? mine.way.at : null), y: target.y ?? lift(map, target) } : here && mine?.via ? { ...mine.to, y: lift(map, mine.to) } : null, sway = calm.matches ? 0 : Math.sin(t * 4) * 2;
    if (spot) flag(g, X(spot), Y(spot), calm.matches ? 1 : Math.min(1, grown), sway, target.map === map ? 1 : 0.72);   // 目的地在別張圖：小一點的旗插在橋頭或站牌
  }
  if (here) face(g, X(me), Y(me), toAngle(shot, Math.sin(me.dir), Math.cos(me.dir)), !!state.isEagle);
}
/** 每一幀：繼續算路、滑動鏡頭，有東西在動才重畫；足跡閃爍一秒畫二十次就夠 */
let blink = 0;
function tick(ms) {
  frame = requestAnimationFrame(tick); const t = ms / 1000, dt = Math.min(0.05, t - last); last = t;
  for (const l of [mine, waits]) if (l && !l.way.done && l.way.step(8)) { if (l.way.none && l === mine && pick) { tell('這裡走不到'); pick = null; replan(); } else ui(); break; }
  if (grown < 1) { grown += dt * 3.6; dirty = true; }
  if (fly) { fly.t = Math.min(1, fly.t + dt * 2.8); const k = 1 - (1 - fly.t) ** 3, [a, b, c] = fly.from.map((v, i) => v + (fly.to[i] - v) * k), zoomed = a !== s; s = a; tx = W / 2 - b * s; ty = fly.mid - c * s; keep(); if (zoomed) layoutNames(); if (fly.t === 1) fly = null; }
  if (!calm.matches && (mine || waits) && t - blink > 0.05) dirty = true;
  if (dirty) { dirty = false; blink = t; paint(t); }
}

/* ---------- 打開、收起來 ---------- */
const watch = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null; watch?.observe(root);
document.fonts?.addEventListener?.('loadingdone', () => { tags.forEach(t => { t.w = 0; }); layoutNames(); dirty = true; });
/** 搬到 host 裡打開。go 是按了「帶我去」之後要做的事（關掉外面那一層）；focus 是一開始就選好的地方 */
export function openMap(host, { go: done, focus = null } = {}) {
  if (root.parentNode !== host) host.append(root); onGo = done; pick = null; mine = waits = null; fingers.clear(); fly = null; whereAmI(); collect();
  if (focus) { const f = outside(focus), id = mapOf(f.room); if (id) pick = samePlace(f, goalMark) ? goalMark : { kind: 'spot', name: focus.name, ...f, map: id, y: lift(id, f) }; }
  show(pick?.map || me.map, true); replan(); cancelAnimationFrame(frame); last = performance.now() / 1000; grown = 1; frame = requestAnimationFrame(tick);
  if (!plan) planner().then(fn => { if (fn && !plan) { plan = fn; replan(); } });
}
/** 停下來，不再每一幀畫。圖留在記憶體，下次打開馬上看得到 */
export function closeMap() { cancelAnimationFrame(frame); frame = 0; pick = null; mine = waits = null; clearTimeout(bell); say.classList.remove('on'); }
/** 開著的時候任務才載好、換了一步、換誰帶路：重新標一次，圖留在原位 */
onGuide(() => { if (!frame) return; whereAmI(); collect(); if (pick?.kind === 'goal') pick = goalMark; replan(); });
export const focusStage = () => stage.focus({ preventScroll: true });
/** 給測試看 */
export const mapState = () => ({ map, me: { ...me }, s, min, W, H, tx, ty, pick: pick && { name: pick.name, kind: pick.kind, id: pick.id }, goal: goalMark && { x: goalMark.x, z: goalMark.z, map: goalMark.map, title: goalMark.title }, hints: hints.map(h => h.id), things: things.map(p => p.kind), photo: photo.classList.contains('on'),
  mine: mine && { done: mine.way.done, none: !!mine.way.none, straight: !!mine.way.straight, meters: mine.way.meters, via: mine.via, pts: mine.way.pts.length }, waits: waits && { done: waits.way.done, meters: waits.way.meters },
  at: (x, z) => { const y = heightOf(map)?.(x, z) || 0; return [toX(shot, x) * s + tx, toY(shot, z, y) * s + ty]; } });
