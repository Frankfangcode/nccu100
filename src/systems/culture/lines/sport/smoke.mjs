/** 端到端測試用：自己寫的玩法怎麼按（scripts/culture-lines-smoke.mjs 會讀）。不會打包進遊戲 */
import { tap } from '../../../../../scripts/culture-play.mjs';
const ROOT = '#culture-sheet.on', BIG = `${ROOT} [data-cu="next"]:not(:disabled)`;
export const plays = {
  async flap(g, spec, look) {
    const phase = () => g.page.evaluate(s => document.querySelector(s)?.dataset.phase || '', ROOT), good = () => g.page.locator(`${ROOT} .fl-pips i.on`).count();
    await look('拍翅膀'); let shown = false;
    for (const end = Date.now() + 90000; Date.now() < end && await phase() === 'beat';) {
      const n = await good(); if (n >= spec.beats) { await g.page.waitForTimeout(200); continue; }
      await g.page.waitForFunction(s => document.querySelector(s)?.dataset.ready === '1' || document.querySelector(s)?.dataset.phase !== 'beat', ROOT, { timeout: 20000 });
      if (await phase() === 'beat') await tap(g, BIG, { timeout: 4000 }).catch(() => {}); await g.page.waitForTimeout(300); if (!shown && await good() === 3) { shown = true; await look('拍到第三下'); }
    }
    for (const name of ['jump', 'land', 'done']) { await g.page.waitForFunction(([s, name]) => document.querySelector(s)?.dataset.phase === name, [ROOT, name], { timeout: 60000 }); await look(name); await tap(g, BIG); if (name === 'jump') { await g.page.waitForTimeout(900); await look('飛下來'); } }
  },
};
