/**
 * 任務人物：第一次走進那個場景時才建立，外觀用既有的 addNPC()。
 * 達賢 2 樓這種「一個房間好幾層樓」的地方，NPC 的高度固定在地點表寫的 y，玩家在別層樓時收起來
 * （不然 npcUpdate 每一幀會拿玩家的高度去問地面，人物會跟著玩家換樓層）。
 */
import { NPCS, addNPC } from '../../actors/npc.js';
import { pos, spots } from '../../core/gameplay.js';
import { hasFloors, sameFloor } from './guide.js';
import { lines } from './progress.js';
import { isRunning } from './runner.js';

/** 玩家的腳跟對方差不多高才能互動：雄鷹飛在上面、站在屋頂、在別層樓都不算；原地跳起來（約 1.2 公尺）還算 */
export const level = y => Math.abs(pos.y - y) < 1.6;

const built = new Map();   // 地點 id → NPC
/** 某個地點站著的任務人物（還沒走進那個場景就是 undefined） */
export const npcAt = placeId => built.get(placeId);

/** 一條線裝到一半失敗時，把它的人物拿掉；借來的人還給原本的對話 */
export function removeNpcs(defs) {
  for (const def of defs) {
    const n = built.get(def.place); if (!n || n.id !== def.id) continue; built.delete(def.place); timed.delete(n);
    if (def.adopt) { const mine = borrowed.get(n); if (mine) mine.jobs = mine.jobs.filter(j => j.place !== def.place); continue; }
    n.g.parent?.remove(n.g); for (const [all, x] of [[NPCS, n], [spots, n.spot]]) { const i = all.indexOf(x); if (i >= 0) all.splice(i, 1); }
  }
}
/** 建立某個場景裡還沒出現的任務人物 */
export function buildNpcs(room, defs, places, onTalk, onSay) {
  for (const def of defs) {
    const place = places[def.place];
    if (!place || (place.room || null) !== room || built.has(def.place)) continue;
    if (def.adopt) { adopt(def, onTalk, onSay); continue; }
    if (NPCS.some(n => n.id === def.id)) continue;
    const sets = v => (Array.isArray(v) ? v : []).map(lines).filter(l => l.length);
    const idle = sets(def.idle), doneIdle = sets(def.doneIdle);
    const n = addNPC({
      id: def.id, title: def.title || def.name, tag: def.tag || def.name, look: def.look || {}, room,
      home: { x: place.x, z: place.z }, face: Number.isFinite(place.face) ? place.face : 0,
      shout: lines(def.shout).length ? lines(def.shout) : undefined,
      dialog: [{ lines: idle[0] || ['你好。'] }],
    });
    built.set(def.place, n);
    let turn = 0;
    /** 閒聊輪流說；done 是這位人物的章節都完成之後的另一組 */
    n.nextIdle = done => { const list = done && doneIdle.length ? doneIdle : idle; return list.length ? list[turn++ % list.length] : ['你好。']; };
    n.questChapters = Array.isArray(def.chapters) ? def.chapters : [];
    const free = n.spot.ok;
    n.spot.id = def.id;
    n.spot.r = place.r || 2.4;
    n.spot.ok = () => !n.away && !isRunning() && free() && level(n.g.position.y);
    n.spot.fn = () => onTalk(def.place, n);
    if (hasFloors(place)) {
      const settle = () => { n.g.position.y = place.y ?? place.minY; n.g.visible = !n.away && sameFloor(place, pos.y); };
      n.after = settle; settle();
    }
    if (typeof def.when === 'function') timed.set(n, { when: def.when, always: !n.after });
  }
}

/**
 * 借用原本就在遊戲裡的人物（adopt: true，id 寫他原本的代號）：這條線有事找他時先說這條線的，沒有就照他原本的對話，原本的劇情不變。
 * 原本的對話、按鈕的字、名牌、會不會走動都不碰；同一個人可以被好幾條線借用，先問先借的那一條。
 * instead(ask) 可省略：沒有事要找他、但原本的對話已經說不通時（雄鷹都找回來了還在說沒消息），回傳一組台詞改說那組；回傳空的就照原本的。
 */
const borrowed = new Map();   // NPC → { usual 原本的對話, word 原本按鈕上的字, jobs: [{ place, label }] }
let offerOf = () => null, query = null;     // index.js 給的：這個地點現在有沒有事；問進度用的 ask
function adopt(def, onTalk, onSay) {
  const n = NPCS.find(x => x.id === def.id); if (!n) return;
  built.set(def.place, n);
  if (!borrowed.has(n)) {
    const mine = { usual: n.spot.fn, word: n.spot.label, jobs: [] }; borrowed.set(n, mine);
    n.title ||= def.title || def.tag; n.questChapters = []; n.nextIdle = () => ['你好。'];
    n.spot.fn = () => {
      if (isRunning()) return; const job = mine.jobs.find(j => offerOf(j.place)); if (job) { onTalk(job.place, n); return; }
      let other = null; try { other = mine.jobs.map(j => query && j.instead?.(query)).find(l => lines(l).length); } catch (error) { console.warn('[culture] 人物', n.id, error); }
      if (other) onSay(other, n); else mine.usual();
    };
  }
  clearWay(n);
  borrowed.get(n).jobs.push({ place: def.place, label: def.label || '交談', instead: def.instead }); n.questChapters.push(...def.chapters || []);
}
/**
 * 球場這種人多的地方，路人剛好站得比較近，互動鍵會一直是他的。有任務要找借來的人、玩家也走到他旁邊時，同一個場景的其他人先讓開；
 * 沒有任務要找他，或玩家不在他旁邊，就跟原本一樣。
 */
const polite = new WeakSet();
function clearWay(n) {
  for (const o of NPCS) if (o !== n && !polite.has(o) && (o.room || null) === (n.room || null)) {
    polite.add(o); const free = o.spot.ok; o.spot.ok = () => free() && (o.asked || !waited(o.room || null));
  }
}
function waited(room) {
  for (const n of borrowed.keys()) if (n.asked && (n.room || null) === room && Math.hypot(pos.x - n.g.position.x, pos.z - n.g.position.z) < (n.spot.r || 2.4)) return true;
  return false;
}
const timed = new Map();   // 寫了 when(ask) 的人物：不成立就收起來。同一個人前後站在兩個地方，就寫兩筆
/** 該在場的人物出來、不該在的收起來。沒變就不動 */
export function attend(ask) {
  for (const [n, t] of timed) {
    let away = n.away; try { away = !t.when(ask); } catch (error) { timed.delete(n); console.warn('[culture] 人物', n.id, error); }
    if (away !== n.away) { n.away = away; if (t.always) n.g.visible = !away; else n.after(); }
  }
}
/** 進度變了：借來的人物，按鈕上的字跟著換 */
export function relabel(offerAt, ask) {
  offerOf = offerAt; query = ask; for (const [n, { word, jobs }] of borrowed) { const job = jobs.find(j => offerAt(j.place)); n.asked = !!job; n.spot.label = job ? job.label : word; }
}

/** 名牌和喊話的泡泡離鏡頭太近，會蓋住整個畫面，先收起來。每一幀叫一次，只算距離 */
const CLOSE = 3.6;
export function clearView(eye) {
  for (const n of built.values()) {
    const p = n.g.position, near = (n.asked ?? true) && Math.hypot(eye.x - p.x, eye.z - p.z) < CLOSE;   // 借來的人物，有事找他時才收
    if (near === !!n.tooClose) continue;
    n.tooClose = near; for (const s of [n.sp, n.tag]) if (s) { s.userData.full ??= s.scale.clone(); s.scale.copy(s.userData.full).multiplyScalar(near ? 1e-4 : 1); }
  }
}

/** 被車嚇跑的人物，等車走遠、玩家也不在旁邊時走回原位，任務才找得到人 */
export function sendHome() {
  for (const n of built.values()) if (!borrowed.has(n)) {
    const p = n.g.position;
    if (n.state === 'idle' && n.fear <= 0 && Math.hypot(p.x - n.home.x, p.z - n.home.z) > 1.2 && Math.hypot(pos.x - p.x, pos.z - p.z) > 5) n.state = 'return';
  }
}
