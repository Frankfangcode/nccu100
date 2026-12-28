/**
 * 百年主線與支線的入口。跟主程式一起下載的只有這幾行，任務系統（engine.js）和內容在開場之後才下載，不拖慢第一次打開。
 * 手帳要的東西都從這裡拿；還沒下載好的時候，就當作還沒有任務。
 * 任務系統裡面出錯，這裡一律回傳安全值：手帳照常更新，原本的百年秘寶不受影響（safe.js）。
 *
 * 網址加 ?culture=0 可以整個關掉：什麼都不下載，旗標留在存檔裡。
 */
import { state } from '../../core/state.js';
import { toast } from '../../ui/dialog.js';
import { safe, safeAsync } from './safe.js';

let engine = null, pause = 2000, failed = 0, told = false;
export const cultureEnabled = new URLSearchParams(location.search).get('culture') !== '0';
/** 沒下載到就隔一陣子再試，愈隔愈久，最多一分鐘。有些瀏覽器會記住失敗的結果，再試也沒用，所以失敗兩次就請玩家重新整理，只說一次 */
function start() {
  import('./engine.js').then(m => { engine = m; }, error => {
    console.warn('[culture] 任務系統', error);
    if (++failed >= 2 && state.started && !told) { told = true; toast('校園任務沒有載入。網路好像斷了，重新整理網頁再試一次。'); }
    setTimeout(start, pause); pause = Math.min(60000, pause * 2);
  });
}
if (cultureEnabled) start();

const ask = (name, otherwise) => safe(name, (...args) => engine?.[name](...args), otherwise), later = (name, otherwise) => safeAsync(name, (...args) => engine?.[name](...args), otherwise);
/** 目前的進度，沒有改變時是同一個物件；還沒載好或關閉時是 null */
export const cultureProgress = ask('cultureProgress', null);
/** 任務線的清單：代號、名稱、傳聞、起點、下載好了沒（ready）、是不是失敗過兩次以上（stuck） */
export const cultureLines = ask('cultureLines', []);
/** 目標卡那一行方向與距離；沒有在帶路就是 null */
export const cultureGuide = ask('cultureGuide', null);
export const culturePlace = ask('culturePlace', null);
/** 校園地圖上的金色與藍色標記 { goal, hints }；還沒載好或關閉時是 null */
export const cultureMarks = ask('cultureMarks', null);
export const focusChapter = ask('focusChapter');
export const followCulture = ask('followCulture');
/** 先把某一條線下載好，回傳成功了沒 */
export const openLine = later('openLine', false);
export const cardPic = later('cardPic', null);
export const openCaseFile = later('openCaseFile');
export const openExhibit = later('openExhibit');
