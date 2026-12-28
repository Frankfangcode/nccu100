/**
 * 誰在帶路：地上同一時間只有一條足跡，這裡決定是誰的。
 *
 *   任務   systems/culture 的目標，沒有別人在帶路時就是它
 *   自己選 玩家在校園地圖插的紅旗（flag），或包種茶節活動地圖選的攤位（booth）。只有一個，後選的換掉先選的
 *
 * 規則
 * 1. 玩家最後一次按的算數：選了自己的，任務只是等著，不會取消。
 * 2. 任務往前走、換一條、支線自動接上，都不會搶走玩家自己選的。
 * 3. 只有玩家按「改回任務」、在手帳按追蹤，或是走到了，才還給任務。
 * 4. 選的地方剛好是任務要去的地方，就當成任務，不另外插旗。
 * 5. 相機玩法這種整個畫面被接管的時候（hold），先全部收起來，結束再照原樣放回來。
 *
 * 純狀態，沒有 DOM 也沒有 three，可以在 Node 測試（scripts/guide.test.mjs）。
 */
const NEAR = 4;   // 幾公尺內算同一個地方
/** 兩個地方是不是同一個：同一張地圖、離得很近 */
export const samePlace = (a, b) => !!a && !!b && (a.room || null) === (b.room || null) && Math.hypot(a.x - b.x, a.z - b.z) <= NEAR;

export function createArbiter() {
  let quest = null, own = null, held = false;
  return {
    /** 現在帶路的是誰：quest、flag、booth，沒有就是空字串 */
    get lead() { return held ? '' : own ? own.kind : quest ? 'quest' : ''; },
    get quest() { return quest; }, get own() { return own; }, get held() { return held; },
    /** 任務現在要去哪裡（最後的目的地）；沒有在帶路的任務就給 null */
    setQuest(goal) { quest = goal || null; },
    /** 插旗。回傳現在是誰帶路：剛好是任務的地點就是 quest */
    plant(place) { if (samePlace(place, quest)) { own = null; return 'quest'; } own = { ...place, kind: 'flag' }; return 'flag'; },
    /** 活動地圖選了攤位 */
    visit(place) { own = { ...place, kind: 'booth' }; return 'booth'; },
    /** 收掉自己選的，還給任務。給 kind 就只收那一種。真的有收才回傳它 */
    release(kind) { const was = own && (!kind || own.kind === kind) ? own : null; if (was) own = null; return was; },
    hold(on) { held = !!on; },
  };
}
