/**
 * 遠看版什麼時候載、什麼時候換上去、什麼時候放掉（只有流程，不碰畫面，可以在 Node 測試）。
 *
 * createFarView({ needs, fetchMap, make, refill, release, warn })
 *   needs[看的人]     要哪幾張地圖的檔案
 *   fetchMap(地圖)    下載並解壓，回傳 Promise
 *   make(看的人, 檔案, 現在是不是正在看)  蓋出網格、換掉假背景，回傳之後要留著的東西。丟例外就當作沒換
 *   refill(東西)、release(東西)           回到這張地圖、離開這張地圖
 * 一定要等全部的檔案都到齊才會叫 make，所以下載到一半失敗時，原本的背景完全沒有動過。
 */
export function createFarView({ needs, fetchMap, make, refill, release, warn = () => {} }) {
  const files = {}, ready = {}, busy = {}; let here = null;
  /** 同一個檔案只下載一次；失敗的不記住，下次再試 */
  const load = map => (files[map] ||= Promise.resolve().then(() => fetchMap(map)).catch(e => { delete files[map]; throw e; }));
  async function show(viewer) {
    if (ready[viewer]) return true;
    try { return await (busy[viewer] ||= (async () => { const list = await Promise.all(needs[viewer].map(load)); ready[viewer] = make(viewer, Object.fromEntries(needs[viewer].map((k, i) => [k, list[i]])), here === viewer) || {}; if (here !== viewer) release(viewer, ready[viewer]); return true; })()); }
    catch (e) { warn(viewer, e); return false; } finally { delete busy[viewer]; }
  }
  return {
    show, load,
    /** 走進某張地圖（不是戶外地圖就給 null）。wait：先不要下載 */
    enter(viewer, { wait = false } = {}) { if (viewer === here) return; const old = here; here = viewer; if (old && ready[old]) release(old, ready[old]); if (!viewer) return; if (ready[viewer]) refill(viewer, ready[viewer]); else if (!wait) show(viewer); },
    get here() { return here; }, stats: () => ({ files: Object.keys(files), ready: Object.keys(ready) }),
  };
}
