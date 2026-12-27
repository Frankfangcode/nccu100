/** 端到端測試用：自己寫的玩法怎麼按（scripts/culture-lines-smoke.mjs 會讀）。不會打包進遊戲 */
import { tap } from '../../../../../scripts/culture-play.mjs';
const ROOT = '#culture-sheet.on', phase = (g, list) => g.page.waitForFunction(([s, l]) => l.includes(document.querySelector(s)?.dataset.phase), [ROOT, list], { timeout: 60000 });
export const plays = {
  async 'academy-lab'(g, spec, look) {
    await look('岔路口'); await tap(g, `${ROOT} [data-cu="next"]`); await g.page.waitForTimeout(4200); await look('數人');
    for (const [i, id] of ['cover', 'rain', 'lead'].entries()) {
      await phase(g, ['choose', 'done']); if (!i) await look('改一樣'); await tap(g, `${ROOT} [data-cu="pick"][data-id="${id}"]`); await phase(g, ['guess']); if (!i) await look('猜猜看');
      await tap(g, `${ROOT} [data-cu="pick"][data-id="${i === 2 ? 'more' : 'less'}"]`); await phase(g, ['run']); await g.page.waitForTimeout(3600); await look(spec.tests[i].name); await tap(g, `${ROOT} [data-cu="speed"]`).catch(() => {});
    }
    await phase(g, ['done']); await look('三樣都試過'); await tap(g, `${ROOT} [data-cu="next"]`);
  },
};
