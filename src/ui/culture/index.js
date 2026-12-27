/**
 * 百年主線的玩法介面入口。任務系統（systems/culture）第一次用到時才下載，不影響開場速度。
 *
 *   runActivity(id, ctx)           跑一個玩法；ctx 有 place（地點）、haveCards（已找到的卡片）、saved（上次的選擇）；
 *                                  支線另外帶 spec（這一關的設定）、plays（那條線自己的玩法）
 *                                  回傳 { done, data }，玩家自己關掉是 { done: false }
 *   warm(id, closing)              趁玩家看對話先下載等一下要用的那一種；closing 是說完會打開卷宗。回傳 Promise，下載好（或失敗）就 resolve
 *   showCaseFile(chapter)          結案卷宗
 *   openExhibitView(saved, ctx)    重看自己布置的百年展，在裡面重新布置會回傳新的選擇
 *   cardPic(card)                  圖鑑卡的 3D 照片（元素，寬 100%、4:3，先是空白相紙）。card.photo 是「場景#取景」；主線七張寫在 culture-play-exhibit.json 的 cardPhotos
 *
 * 主線玩法的內容在 src/content/culture-play-*.json，一個 id 對一份設定，type 決定用哪一種玩法；欄位說明在各玩法檔案的開頭，一覽在 README.md。
 * 要新增關卡：在 JSON 加一筆就好；要新增玩法：寫一支模組，登記在下面的 PLAY。
 * 每一種玩法各自一包，用到才下載：第一次打開只抓那一種，不用等全部。
 */
import CAMERA from '../../content/culture-play-camera.json';
import DESK from '../../content/culture-play-desk.json';
import EXHIBIT from '../../content/culture-play-exhibit.json';

/** 玩法：type → [下載, 開啟的函式]。函式收 (設定, ctx)，完成回傳物件（可以是空的），關掉回傳 null */
const PLAY = {
  frame: [() => import('./camera.js'), 'openCamera'],
  evidence: [() => import('./evidence.js'), 'openEvidence'],
  timeline: [() => import('./timeline.js'), 'openTimeline'],
  mappin: [() => import('./mappin.js'), 'openMapPin'],
  message: [() => import('./message.js'), 'openMessage'],
  exhibit: [() => import('./exhibit.js'), 'openExhibit'],
  pair: [() => import('./pair.js'), 'openPair'],
  assemble: [() => import('./assemble.js'), 'openAssemble'],
  bins: [() => import('./bins.js'), 'openBins'],
  choose: [() => import('./choose.js'), 'openChoose'],
};
const caseFile = () => import('./casefile.js');
export const activities = { ...CAMERA.activities, ...DESK.activities, ...EXHIBIT.activities };

/** 下載好就 resolve；沒下載到也一樣，真的打開時會再試一次 */
export function warm(id, closing = false, spec = activities[id], plays = {}) {
  const get = (PLAY[spec?.type] || plays[spec?.type])?.[0];
  return Promise.all([get?.().catch(() => {}), closing && caseFile().catch(() => {})]);
}
export async function runActivity(id, ctx = {}) {
  const spec = ctx.spec || activities[id], play = PLAY[spec?.type] || ctx.plays?.[spec?.type];
  if (!play) throw new Error(`沒有這個玩法：${id}`);
  const data = await (await play[0]())[play[1]]({ id, ...spec }, { haveCards: [], saved: {}, ...ctx });
  return data ? { done: true, data } : { done: false };
}
export const showCaseFile = async chapter => (await caseFile()).openCaseFile(chapter);
export const openExhibitView = async (saved, ctx) => (await PLAY.exhibit[0]()).viewExhibit(saved, { id: 'exhibit', ...EXHIBIT.activities.exhibit }, ctx);
export const cardPic = async card => (await import('./photo.js')).photo(card.photo || EXHIBIT.cardPhotos[card.id] || '', { label: card.title });
