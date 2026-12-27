/** 端到端測試用：自己寫的玩法怎麼按（scripts/culture-lines-smoke.mjs 會讀）。不會打包進遊戲 */
import { tap } from '../../../../../scripts/culture-play.mjs';
const ROOT = '#culture-sheet.on', NEXT = `${ROOT} [data-cu="next"]:not(:disabled)`;
export const plays = {
  /** 公車：先亂按一次看它怎麼說，再按「幫我等」 */
  async bus(g, spec, look) {
    const phase = () => g.page.evaluate(s => document.querySelector(s)?.dataset.phase || '', ROOT), until = (fn, arg) => g.page.waitForFunction(fn, arg, { timeout: 60000 });
    await until(s => document.querySelector(s)?.dataset.phase === 'aim' && document.querySelector(`${s} [data-cu="next"]`), ROOT); await until(s => document.querySelector(s)?.dataset.ready === '0', ROOT);
    await tap(g, NEXT); await g.page.waitForTimeout(150); if (await phase() === 'aim') await look('按錯時機');
    if (await phase() === 'aim') { await until(s => document.querySelector(s)?.dataset.ready === '1' || document.querySelector(s)?.dataset.phase !== 'aim', ROOT); await look('只剩屁股'); await tap(g, `${ROOT} [data-cu="aim"]`); }
    await until(s => document.querySelector(s)?.dataset.phase === 'done', ROOT); await look('done'); await tap(g, NEXT);
  },
};
