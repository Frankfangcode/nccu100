/** 端到端測試用：自己寫的玩法怎麼按（scripts/culture-lines-smoke.mjs 會讀）。不會打包進遊戲 */
import { tap } from '../../../../../scripts/culture-play.mjs';
const ROOT = '#culture-sheet.on', NEXT = `${ROOT} [data-cu="next"]:not(:disabled)`;
export const plays = {
  async 'eco-model'(g, spec, look) {
    const phase = name => g.page.waitForFunction(([s, n]) => document.querySelector(s)?.dataset.phase === n, [ROOT, name], { timeout: 60000 });
    await phase('set'); await look('小山'); await tap(g, NEXT); await phase('seen'); await look('路斷了');
    for (const o of spec.options) { await tap(g, `${ROOT} [data-cu="pick"][data-id="${o.id}"]`); await phase('set'); await tap(g, NEXT); await phase('dark'); await g.page.waitForTimeout(2600); await look(`${o.id} 走到一半`); await phase('seen'); await look(`${o.id} 走過去了`); }
    await tap(g, `${ROOT} [data-cu="choose"]`); await phase('done'); await look('選好了'); await tap(g, NEXT);
  },
};
