/**
 * 百年主線《失落的百年記憶》與六條支線：任務人物、互動點、步驟、標記、帶路。
 *
 * 不在主程式裡：index.js 在開場之後才下載這一包。別的系統要用，一律從 index.js 匯入。
 * 這裡照著內容跑，不認得特定章節。內容一條線一包，在 lines/<代號>/，用到才下載（lines.js；說明：README.md）。
 * 玩法介面（ui/culture）和支線自己的布景（sets.js）也是第一次用到才下載。
 * 進度是劇情旗標（culture_ 開頭），跟著原本的存檔走；要看進度一律問 progress.js 推算的結果。
 *
 * 包種茶節進行中（bz26_active）新任務暫停。
 */
import { state } from '../../core/state.js';
import { $ } from '../../core/dom.js';
import { camera } from '../../core/engine.js';
import { groundH, pos, spots } from '../../core/gameplay.js';
import { world } from '../../world/registry.js';
import { AU } from '../audio.js';
import { NPCS } from '../../actors/npc.js';
import { setFlag } from '../../content/index.js';
import { toast } from '../../ui/dialog.js';
import { crystals } from '../stories.js';
import { safe } from './safe.js';
import { festivalStoriesPaused } from '../festival-story-pause.js';
import { giveMap } from '../items.js';
import { registerScenes } from '../../world/past/registry.js';
import { LINES, isStuck, loadLine, wantLines } from './lines.js';
import { PRINCIPAL_PLACE, createProgress, lines, normalizeContent } from './progress.js';
import { choiceFlags, readChoices } from './choices.js';
import { guideLine, nextStop } from './guide.js';
import { guideTick, hold, navDebug, questWay, setQuest } from '../guide/index.js';
import { callUi, choose, exclusive, isRunning, loadUi, say, watch } from './runner.js';
import { attend, buildNpcs, clearView, level, npcAt, relabel, removeNpcs, sendHome } from './npcs.js';
import { drawHints, hintInfo, markInfo, setHints, setMark, updateMark } from './world-marks.js';

/* ---------- 內容 ---------- */
const packs = new Map(), ready = new Set(), people = [], places = {}, routes = {}, activities = {};
let chapterDefs = [], extraDefs = [], derive = null, sets = null;   // sets：支線的道具與房間（sets.js），有支線用到才下載
/** 把目前有的任務線合成一份內容，照固定的順序排，跟下載的先後無關 */
function compile() {
  const all = LINES.filter(l => packs.has(l.id)).map(l => ({ ...packs.get(l.id).content, line: l.id })), join = key => all.flatMap(c => (c[key] || []).map(x => ({ ...x, line: c.line })));
  const content = { quests: { chapters: join('chapters'), extras: join('extras'), rumor: all.find(c => c.rumor)?.rumor }, cards: join('cards') };
  ({ chapters: chapterDefs, extras: extraDefs } = normalizeContent(content)); derive = createProgress(content);
}
/** 接上一條剛下載好的任務線。中途出錯就全部拿掉，等於沒裝過，之後可以重新裝 */
async function install(id, pack) {
  const c = pack?.content; if (!c?.chapters?.length) throw new Error('這一包沒有內容');
  if (pack.props || pack.rooms) sets ??= await import('./sets.js');
  if (ready.has(id)) return;
  const old = { places: { ...places }, routes: { ...routes } };
  try {
    packs.set(id, pack); people.push(...c.npcs || []); Object.assign(places, c.places); Object.assign(routes, c.routes);
    for (const [key, spec] of Object.entries(c.activities || {})) activities[key] = { spec, plays: pack.plays };
    registerScenes(pack.scenes); pack.rooms?.forEach(sets.installRoom); if (pack.props) sets.addProps(pack.props);
    compile(); buildSpots(); buildNpcs(state.room || null, people, places, visit, chat); refresh(true); ready.add(id);
  } catch (error) { uninstall(id, pack, old); throw error; }
}
function uninstall(id, pack, old) {
  const c = pack.content; packs.delete(id); removeNpcs(c.npcs || []); for (const n of c.npcs || []) { const i = people.indexOf(n); if (i >= 0) people.splice(i, 1); }
  for (let i = lookSpots.length - 1; i >= 0; i--) if (c.places?.[lookSpots[i][0]] && !old.places[lookSpots[i][0]]) { const [[, spot]] = lookSpots.splice(i, 1); spots.splice(spots.indexOf(spot), 1); }
  for (const [now, was] of [[places, old.places], [routes, old.routes]]) { for (const k of Object.keys(now)) if (!(k in was)) delete now[k]; Object.assign(now, was); }
  for (const key of Object.keys(c.activities || {})) delete activities[key];
  sets?.removeSets(pack.props, pack.rooms); compile(); drawn = null; safe('收拾', refresh)(true);
}
compile();
/** 手帳要列出每一條支線時用：id、名稱、傳聞、起點，以及下載好了沒 */
export const cultureLines = () => LINES.map(l => ({ ...l, ready: ready.has(l.id), stuck: isStuck(l.id), chapters: (ready.has(l.id) ? packs.get(l.id).content.chapters : []).map(c => c.id) }));
/** 先把某一條線下載好（手帳按「去看看」時）。載好了回傳 true，沒載到回傳 false */
export const openLine = id => loadLine(id, install);
const principal = NPCS.find(n => n.id === 'principal');
if (principal) places[PRINCIPAL_PLACE] ??= { room: principal.room || null, x: principal.home.x, z: principal.home.z, r: 2.4, name: '校長那裡' };
const stepDef = (chapterId, stepId) => { const chapter = chapterDefs.find(c => c.id === chapterId); return { chapter, step: chapter?.steps.find(s => s.id === stepId) }; };

/* ---------- 現在的進度 ---------- */
// focus：兩章同時能做時，帶路給最近碰的那一章，只在記憶體。version：旗標總數沒變、內容換了（展覽重選）時加一
const input = { flags: state.flags, stories: crystals, haveMap: false, haveLetter: false, isEagle: false, festival: false, focus: null, version: 0 };
function read() {
  input.haveMap = !!state.haveMap; input.haveLetter = !!state.haveLetter; input.isEagle = !!(state.hasEagle || state.isEagle); input.festival = festivalStoriesPaused(state);
  return derive(input);
}
let now = null;
/** 目前的進度（給手帳與目標卡用），沒有改變時是同一個物件 */
export function cultureProgress() { refresh(); return now; }
/** 改成幫玩家帶路到這一章 */
export function focusChapter(id) { input.focus = id; refresh(); }
/** 目標卡現在顯示的是不是百年記憶；切回百年秘寶時足跡跟著收起來，人物頭上的「！」留著 */
export function followCulture(on) { if (on !== following) { following = on; refresh(true); } }

/** 這個地點現在能做什麼：主要步驟、備援地點、撿過水晶而跳過的觀察點（想玩還是可以玩） */
function offerAt(placeId) {
  const thing = o => o.items?.find(it => it.place === placeId);
  const main = now.offers.find(o => (o.items ? thing(o) : o.placeId === placeId));
  if (main) return main.items ? { ...main, placeId, item: thing(main).id } : main;
  const backup = now.offers.find(o => o.fallback === placeId);
  if (backup) return { ...backup, away: true };
  if (now.paused || npcAt(placeId)) return null;
  for (const c of now.chapters) if (c.status === 'active' || c.status === 'done') {
    const s = c.steps.find(x => x.kind === 'activity' && x.place === placeId && x.done && !state.flags.has(x.flag));
    if (s) return { chapterId: c.id, stepId: s.id, placeId, kind: s.kind, replay: true };
  }
  return null;
}

/* ---------- 記錄進度 ---------- */
async function record(...flags) {
  flags.forEach(f => { if (f) setFlag(f); });
  refresh();
  // 立刻存一次，關掉網頁也不會不見（存檔模組在這之後才載入，所以用動態 import）
  try { (await import('../save.js')).saveGame(); } catch (error) { console.warn('[culture] 存檔', error); }
}
/** 展覽、寄語的選擇：重選時先把舊的拿掉 */
function applyChoices(data) {
  const { clear, set } = choiceFlags(data, state.flags);
  clear.forEach(f => { state.flags.delete(f); state[f] = false; });
  set.forEach(f => setFlag(f));
  input.version++;
}

/* ---------- 跑一個步驟 ---------- */
const speaker = (step, placeId, npc) => step.speaker || npc?.title || places[placeId]?.name || '校園';
const cap = s => s[0].toUpperCase() + s.slice(1);

async function runStep(offer, placeId, npc) {
  const { chapter, step } = stepDef(offer.chapterId, offer.stepId), title = speaker(step, placeId, npc);
  // 步驟可以寫 look，沒有人物的地點也可以寫，說話時鏡頭照那個拍；步驟寫了 outroLook，結尾那一段再換一個鏡頭
  const look = step.look || (npc ? null : places[placeId]?.look), end = step.outroLook || look;
  // 備援地點（fallbackIntro…）、靠水晶跳過前一步（skipLines…）可以有自己的說法，沒寫就用原本的
  const variant = offer.away ? 'fallback' : offer.skipped ? 'skip' : '';
  const words = key => { const own = variant && step[variant + cap(key)]; return lines(own).length ? own : step[key]; };
  if (step.kind === 'map') {
    await say(title, lines(step.lines).length ? step.lines : ['百年秘寶地圖我這裡還有一張，你拿去用。'], npc);
    if (!state.haveMap) giveMap();
    await record(); return;
  }
  // 第一次接下：主線只提示一次，支線每條各提示一次
  const taken = chapter.side ? (now.chapters.find(c => c.id === chapter.id).status === 'open' ? chapter.title : '') : now.accepted ? '' : '失落的百年記憶';
  const { spec, plays } = activities[step.activity] || {};   // 支線的玩法設定跟著任務線下載；主線的在玩法介面那一包
  // 趁玩家看對話，先把等一下要用的那一種玩法下載好；沒下載到，真的打開時會再試並提示
  if (step.kind === 'activity' || step.closing) loadUi().then(ui => ui.warm(step.activity, step.closing, spec, plays), () => {});
  if (step.kind === 'find') {
    const found = await runFind(offer, step, title, npc); if (!found) return;
    if (found === 'some') { if (taken) toast(`接下任務：${taken}`); return; }
  } else if (step.kind === 'activity') {
    await say(title, words('intro'), npc, look);
    // 在備援地點先問一聲，想走去原本地方的人才不會被直接帶進玩法
    if (offer.away && await choose(['在這裡完成', `我想去${places[offer.placeId]?.name || '原本的地方'}`]) !== 0) return;
    hideGuide();
    const result = await callUi('runActivity', step.activity, { spec, plays, place: places[placeId], haveCards: now.haveCards, saved: readChoices(state.flags) });
    if (!result?.done) return;
    applyChoices(result.data);
    await finish(offer, step); await say(title, words('outro'), npc, end);
  } else {
    await say(title, words('lines'), npc, look);
    const options = lines(step.choices?.options);
    if (options.length) {
      const accept = Number.isInteger(step.choices.accept) ? step.choices.accept : 0;
      if (await choose(options) !== accept) { await say(title, step.choices.decline, npc, look); return; }
    }
    await finish(offer, step); await say(title, step.after, npc, end);
  }
  if (taken) toast(`接下任務：${taken}`);
  // 旗標已經先存好；卷宗沒打開也不影響進度，之後可以從手帳再看
  if (step.closing && !offer.replay) await callUi('showCaseFile', chapter).catch(error => { if (!error.slow) throw error; toast('卷宗還在下載，等一下從手帳看。'); });
  if (step.achieve && !offer.replay) (await import('../../ui/achievement.js')).achieve(step.achieve);   // 做完這一步拿到的成就
}
/** 找東西：找到一樣記一樣，夠了就算這一步完成。item 可以是幾句話，也可以是一個小玩法。沒找成回傳空字串，還沒找齊是 some，找齊了是 all */
async function runFind(offer, step, title, npc) {
  const item = step.items.find(it => it.id === offer.item), a = activities[item.activity], who = item.speaker || title, look = item.look || (npc ? null : places[item.place]?.look);
  if (a) loadUi().then(ui => ui.warm(item.activity, false, a.spec, a.plays), () => {});
  await say(who, item.lines, npc, look);
  if (a) {
    hideGuide(); const result = await callUi('runActivity', item.activity, { spec: a.spec, plays: a.plays, place: places[item.place], haveCards: now.haveCards, saved: readChoices(state.flags) });
    if (!result?.done) return '';
    applyChoices(result.data);
  }
  input.focus = offer.chapterId; AU.sfx('gem');
  // 先算好是不是最後一樣：跟整步的旗標一起記，中途關掉網頁也不會停在「都找到了、步驟卻還沒完成」
  const count = step.items.filter(it => it.id === item.id || state.flags.has(it.flag)).length, all = count >= step.need;
  await record(item.flag, all && step.flag); if (all) AU.sfx('chime');
  await say(who, item.after, npc, look);
  if (all) await say(title, step.after, npc, step.outroLook || look); else toast(`${step.found || '找到了'}　${count + (step.plus || 0)}／${step.need + (step.plus || 0)}`);
  return all ? 'all' : 'some';
}
async function finish(offer, step) {
  if (!offer.replay) input.focus = offer.chapterId;
  if (!state.flags.has(step.flag)) AU.sfx('chime');
  await record(step.flag);
}

/** 額外的小事：說完就記下來，只有一次 */
async function runExtra({ id, placeId }) {
  const extra = extraDefs.find(e => e.id === id);
  await say(extra.speaker || places[placeId]?.name || '校園', extra.lines, null, places[placeId]?.look);
  AU.sfx('gem');
  if (extra.lead) input.focus = extra.chapter;   // lead：看到這件小事，就帶路去這條線開始的地方
  await record(extra.flag);
  if (extra.lead) toast(`跟著箭頭走，去${places[now.tracked?.placeId]?.name || '看看'}`);
}

/** 沒有事要做時說什麼：步驟在別的地方就提醒一聲，不然就閒聊 */
function smallTalk(placeId, npc) {
  for (const c of now.chapters) if (c.status === 'active' && !now.paused && (npc.questChapters.includes(c.id) || c.steps.some(s => s.place === placeId))) {
    const { step } = stepDef(c.id, c.current); if (lines(step?.remind).length) return step.remind;
  }
  const mine = now.chapters.filter(c => npc.questChapters.includes(c.id));
  return npc.nextIdle(mine.length > 0 && mine.every(c => c.status === 'done'));
}
/** 走到人物或觀察點按下互動：重新看一次進度再決定，連點也只會跑一件事 */
const visit = safe('互動', (placeId, npc) => {
  if (isRunning()) return;
  refresh();
  // 結束後把相機玩法收起來的標記放回去；沒收過就不重擺，足跡不會閃一下
  const offer = offerAt(placeId), extra = !offer && now.extras.find(e => e.placeId === placeId), after = () => { refresh(!stop); dress(); };
  if (offer) exclusive(() => runStep(offer, placeId, npc)).then(after);
  else if (extra) exclusive(() => runExtra(extra)).then(after);
  else if (npc) exclusive(() => say(npc.title, smallTalk(placeId, npc), npc));
});

/** 借來的人物改說別的話（npcs.js 的 instead） */
const chat = (list, npc) => exclusive(() => say(npc.title, list, npc));

/* ---------- 互動點：沒有人物的觀察點 ---------- */
const lookSpots = [];
/** 每接上一條線叫一次，只補還沒有的 */
function buildSpots() {
  const taken = new Set([...people.map(n => n.place), ...lookSpots.map(([id]) => id)]), ids = new Set(extraDefs.map(e => e.place));
  chapterDefs.forEach(c => c.steps.forEach(s => { if (s.kind !== 'map') (s.items ? s.items.map(it => it.place) : [s.place, s.fallback]).forEach(id => id && ids.add(id)); }));
  for (const id of ids) {
    const p = places[id]; if (taken.has(id) || !p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) continue;
    const room = p.room || null, spot = { id: 'culture-' + id, room, x: p.x, z: p.z, r: p.r || 2.2, label: '看一看', on: false,
      ok: safe(`互動點 ${id}`, () => spot.on && !isRunning() && !state.driving && !state.holdPang && level(p.y ?? groundH(p.x, p.z, room)), false), fn: () => visit(id, null) };
    spots.push(spot); lookSpots.push([id, spot]);
  }
}

/* ---------- 進度變了才更新：互動點的字、標記、帶路 ---------- */
let drawn = null, stop = null, aim = '', guide = null, following = true;
/** 換目標，跟帶路的總機（systems/guide）說一聲。玩家自己插了旗的時候，任務只是等著，足跡先不動 */
function headTo(next) { stop = next; guide = null; setQuest(stop, places[aim]); }
/** 重新看一次進度，沒有改變就立刻回來。換場景、剛按開始、玩法剛收起來時用 refresh(true) 全部重擺一次 */
function refresh(force) {
  now = read();
  if (now.todo.length) { now.todo.forEach(setFlag); now = read(); }
  if (now === drawn && force !== true) return;
  drawn = now;
  for (const [id, spot] of lookSpots) {
    const offer = offerAt(id), extra = !offer && now.extras.find(e => e.placeId === id);
    spot.on = !!(offer || extra);
    if (offer) { const { step } = stepDef(offer.chapterId, offer.stepId); spot.label = (offer.item ? step.items.find(it => it.id === offer.item) : step).label || '看一看'; } else if (extra) spot.label = extra.label;
  }
  const room = state.room || null, t = state.started && following && now.tracked;   // 開始畫面的環繞鏡頭不放標記
  aim = t ? nearest(t, room) : ''; hold(false); headTo(t ? nextStop({ placeId: aim, room, places, routes, interiors: world.interiors }) : null);
  if (stop?.final && t.area) stop.area = true;
  dress(); relabel(offerAt, ask);
  setMark(state.started ? pickMark(room) : null); setHints(state.started ? pickHints(room) : []);
}
/** 好幾樣東西可以找時，先帶去這張地圖上離玩家最近的 */
function nearest(t, room) {
  const far = id => { const p = places[id]; return !p ? Infinity : (p.room || null) === room ? Math.hypot(p.x - pos.x, p.z - pos.z) : 1e4; };
  return t.places ? t.places.reduce((a, b) => (far(b) < far(a) ? b : a)) : t.placeId;
}
/** 給道具的 when() 問進度用 */
const ask = {
  has: flag => state.flags.has(flag),
  step: id => { const c = now.chapters.find(x => x.id === id); return !c || c.status === 'locked' || c.status === 'open' ? '' : c.status === 'done' ? 'done' : c.current; },
  got: (flag, item) => state.flags.has(`${flag}_${item}`) || state.flags.has(flag),
  pick: play => readChoices(state.flags).pick?.[play] || '',
};
/** 道具與人物照現在的情況出現或收起來。說話、玩玩法的時候先不換（寫了 now 的道具例外），結束後再換 */
function dress() { const busy = isRunning(); sets?.showProps(state.room || null, ask, places, now.paused, busy); if (!busy) attend(ask); }
/** 時光相機的畫面裡不要有標記和足跡 */
function hideGuide() { headTo(null); hold(true); setMark(null); setHints([]); }
const chapterOf = id => now.chapters.find(c => c.id === id), inRoom = (id, room) => !!places[id] && (places[id].room || null) === room;
/** 金色一次只標一個東西，跟目標卡、足跡指的是同一個：人物、觀察點，或該先去的門口、橋頭、站牌。沒有在帶路時，標這張地圖上主線有事要說的人 */
function pickMark(room) {
  if (stop && !stop.final) return { id: 'way', room, x: stop.x, z: stop.z };
  if (stop?.area) return null;   // 東西藏在這一帶，要自己找
  const id = stop ? aim : now.offers.find(o => !chapterOf(o.chapterId).side && inRoom(o.placeId, room))?.placeId;
  if (!id) return null;
  const p = places[id], npc = npcAt(id) || (id === PRINCIPAL_PLACE && principal);
  return npc ? { npc, room } : { id, room, x: p.x, z: p.z, y: p.y, r: p.r };
}
/** 藍色的小「！」：路過會想看一眼的其他事，也就是還沒接的線從哪裡開始、沒在追蹤的線有誰在等。一條線最多一個，金色標了的不重複 */
function pickHints(room) {
  const gold = stop ? aim : now.offers.find(o => !chapterOf(o.chapterId).side && inRoom(o.placeId, room))?.placeId, seen = new Set([gold]);
  return now.offers.flatMap(o => {
    const id = o.placeId, npc = npcAt(id), open = chapterOf(o.chapterId).status === 'open'; if (seen.has(id) || !inRoom(id, room) || (!open && (o.items || !npc))) return [];
    seen.add(id); const p = places[id]; return [npc ? { npc, room } : { id, room, x: p.x, z: p.z, y: p.y, r: p.r }];
  });
}

/* ---------- 給手帳與目標卡 ---------- */
/** 帶路的文字；目標不在這張地圖時，hint 是怎麼過去。字沒變就回同一個物件，沒有正在帶路的事就回 null */
export function cultureGuide() {
  if (!stop) return null;
  const line = guideLine(stop, pos, state.yaw, questWay());
  return guide?.line === line ? guide : (guide = { line, hint: stop.hint });
}
/** 某個地點在哪張地圖的哪裡 */
export function culturePlace(placeId) { const p = places[placeId]; return p ? { name: p.name || '', room: p.room || null, x: p.x, z: p.z, y: p.y } : null; }
/**
 * 校園地圖上要標的（四張地圖都有）：goal 是目標卡指的那一個，hints 是還沒接的支線從哪裡開始、沒在追蹤的線有誰在等。
 * 規則跟場景裡的金色與藍色標記一樣；還沒下載的線只有起點和傳聞。活動中、關掉任務時都是空的。
 */
export function cultureMarks() {
  refresh(); const goal = stop && places[aim] ? { ...places[aim], room: places[aim].room || null, title: now.tracked?.goal || '' } : null, room = state.room || null; if (now.paused) return { goal, hints: [] };
  const known = new Set(now.chapters.map(c => c.id)), about = id => LINES.find(l => l.id === id)?.rumor || '', seen = new Set();
  const hints = now.offers.flatMap(o => {
    const p = places[o.placeId], c = chapterOf(o.chapterId), open = c.status === 'open'; if (!p || o.placeId === aim && stop || seen.has(o.chapterId) || !(open || inRoom(o.placeId, room) && !o.items && npcAt(o.placeId))) return [];
    seen.add(o.chapterId); return [{ id: o.chapterId, room: p.room || null, x: p.x, z: p.z, y: p.y, name: p.name || '', rumor: open && c.side ? about(c.id) : open && !now.accepted ? now.rumor : c.title }];
  });
  for (const l of LINES) if (l.start && !known.has(l.id) && !seen.has(l.id)) hints.push({ id: l.id, room: l.start.room || null, x: l.start.x, z: l.start.z, name: l.start.name, rumor: l.rumor });
  return { goal, hints };
}
export const openCaseFile = chapterId => exclusive(async () => { const { chapter } = stepDef(chapterId); if (chapter) await callUi('showCaseFile', chapter); });
/** 重看百年展。在裡面重新布置的話會回傳新的選擇，照樣存起來 */
export const openExhibit = () => exclusive(async () => {
  const data = await callUi('openExhibitView', readChoices(state.flags), { haveCards: cultureProgress().haveCards });
  if (Array.isArray(data?.cards)) { applyChoices(data); await record(); }
});
/** 圖鑑卡片的照片：一個可以直接放進畫面的元素，每次都是新的。沒下載到就回 null，由手帳用預設圖示 */
export const cardPic = card => loadUi().then(ui => ui.cardPic(card)).catch(() => null);

/* ---------- 開始運作 ---------- */
let scene, last = 0, odd = false;
const enter = () => { scene = state.room || null; buildNpcs(scene, people, places, visit, chat); refresh(true); };
// 每一幀只搬標記、推進帶路，不建立新物件；沒有目標時幾乎什麼都不做
const everyFrame = safe('每一幀', t => {
  const dt = Math.min(0.1, (t - last) / 1000); last = t;
  if ((state.room || null) !== scene) enter();
  if (stop) guideTick(dt);
  if (sets) { sets.buildProps(); sets.tickProps(scene, t / 1000, dt); }
  updateMark(t / 1000);
  // 這兩件事隔一幀輪流做，看不出差別，也不讓每一幀變重
  if ((odd = !odd)) clearView(camera.position); else drawHints(t / 1000);
});
const frame = t => { requestAnimationFrame(frame); everyFrame(t); };
const want = () => wantLines({ flags: state.flags, room: state.room || null, x: pos.x, z: pos.z, near: state.started && !festivalStoriesPaused(state) }, install);
safe('開場', () => { buildSpots(); enter(); })();
requestAnimationFrame(frame);
want();   // 主線先載；存檔讀進來、走到起點附近之後，再補其他的。活動中不下載新的
// 各包一層：前面的出錯，後面的（例如解開輸入鎖的 watch）照樣要做
const halfSecond = [safe('檢查畫面', watch), safe('下載', () => state.started && want()), safe('走回原位', () => state.started && sendHome()), safe('進度', () => { if (state.started) { refresh(); dress(); } })];
setInterval(() => halfSecond.forEach(fn => fn()), 500);
$('go').addEventListener('click', () => setTimeout(safe('開始', () => refresh(true)), 0));

if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug'))
  window.__culture = { progress: read, refresh: () => { input.version++; refresh(true); }, places, routes, lines: cultureLines, openLine, offerAt: id => { refresh(); return offerAt(id); }, npcAt, markInfo, hintInfo, prop: id => sets?.propNode(id) || null, building: () => sets?.building() ?? 0, missing: () => sets?.missing(state.room || null) ?? [], guide: cultureGuide, isRunning, record,
    nav: navDebug };
