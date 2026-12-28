/**
 * 任務線：主線和每一條支線各自一包，用到才下載。
 *
 * 一條線一個資料夾 lines/<代號>/：
 *   meta.json   跟主程式一起下載，所以只放幾個字：代號、排序、名稱、手帳上的傳聞、從哪裡開始、旗標的開頭；also 是起點以外、走近也要載的地方
 *   index.js    其他全部（台詞、人物、地點、玩法、道具、以前的場景），見 README.md
 *
 * 什麼時候下載：主線一開始就載；支線要玩家走到起點附近、已經開始過，或在手帳按「去看看」。
 * 沒下載到就隔一陣子再試（愈隔愈久，最多一分鐘）；玩家自己按的馬上試。
 * 有些瀏覽器會記住失敗的 import()，再試幾次都一樣，所以失敗兩次以上就算 stuck，手帳會改請玩家重新整理。
 * 下載到了、但是接不起來（內容有錯），再試一次還是不行就不再自己試。
 */
const packs = import.meta.glob('./lines/*/index.js');
export const LINES = Object.values(import.meta.glob('./lines/*/meta.json', { eager: true, import: 'default' })).sort((a, b) => a.order - b.order);

const NEAR = 90, WAIT = 4000, LONGEST = 60000;
const jobs = new Map(), waits = new Map(), begun = new Set();   // 代號 → 下載中或載好的 Promise；代號 → { until, ms, times } 失敗後等到什麼時候、失敗幾次；旗標說已經開始的線
export const isStuck = id => (waits.get(id)?.times || 0) >= 2;

async function fetchLine(id, get, install) {
  let pack = null;
  try { pack = await get(); await install(id, pack); waits.delete(id); return true; } catch (error) {
    const old = waits.get(id), times = (old?.times || 0) + 1, ms = pack && times >= 2 ? Infinity : Math.min(LONGEST, (old?.ms || WAIT / 2) * 2);
    jobs.delete(id); waits.set(id, { ms, times, until: performance.now() + ms }); console.warn('[culture] 任務線', id, error); return false;
  }
}
/** 下載一條線，install 收到內容後把它接上。重複叫會等同一次下載；載好了回傳 true，沒載到回傳 false（之後再叫會再試） */
export function loadLine(id, install) {
  const get = packs[`./lines/${id}/index.js`]; if (!get) return Promise.resolve(false);
  if (!jobs.has(id)) jobs.set(id, fetchLine(id, get, install));
  return jobs.get(id);
}
let size = -1;
/** 每半秒看一次有沒有該下載的線。flags 的總數沒變就不重看旗標；near 是 false 時只載主線和開始過的 */
export function wantLines({ flags, room, x, z, near = true }, install) {
  if (jobs.size === LINES.length) return;
  if (flags.size !== size) { size = flags.size; for (const f of flags) if (f.startsWith('culture_')) for (const line of LINES) if (f.startsWith(line.prefix)) begun.add(line.id); }
  for (const line of LINES) {
    if (jobs.has(line.id) || performance.now() < (waits.get(line.id)?.until || 0)) continue;
    // also：起點以外，走近也要載的地方 [房間, x, z]（先遇到支線裡的東西，也能從那裡知道有這件事）
    const s = line.start, by = (r, a, b) => (r || null) === room && Math.hypot(a - x, b - z) < NEAR, close = near && s && (by(s.room, s.x, s.z) || line.also?.some(p => by(...p)));
    if (line.main || close || begun.has(line.id)) loadLine(line.id, install);
  }
}
