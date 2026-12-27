/** 端到端測試用：自己寫的玩法怎麼按（scripts/culture-lines-smoke.mjs 會讀）。不會打包進遊戲 */
import { tap } from '../../../../../scripts/culture-play.mjs';
const ROOT = '#culture-sheet.on', NEXT = `${ROOT} [data-cu="next"]:not(:disabled)`, STOP = `${ROOT} [data-cu="stop"]:not(:disabled)`;
const phase = (g, ...names) => g.page.waitForFunction(([s, n]) => n.includes(document.querySelector(s)?.dataset.phase), [ROOT, names], { timeout: 90000 });
/** 用鍵盤按一下大按鈕：按住的步驟一次加一點 */
const press = async g => { await g.page.locator(NEXT).first().focus(); await g.page.keyboard.press('Enter'); await g.page.waitForTimeout(260); };
async function hands(g, spec, look) {
  for (const s of spec.stages) {
    await g.page.waitForFunction(([r, id]) => { const n = document.querySelector(r); return n?.dataset.stage === id && ['do', 'done'].includes(n.dataset.phase); }, [ROOT, s.id], { timeout: 60000 }); await g.page.waitForTimeout(700); await look(`${s.id} 開始`);
    for (let i = 0; i < 24 && await g.page.evaluate(r => document.querySelector(r)?.dataset.phase === 'do', ROOT); i++) { if (s.stop && i === 5) { await look(`${s.id} 一半`); await tap(g, STOP); } else await press(g); }
    await phase(g, 'after', 'done'); await g.page.waitForTimeout(500); await look(`${s.id} 做完`); if (s !== spec.stages.at(-1)) await tap(g, NEXT);
  }
  await phase(g, 'done'); await tap(g, NEXT);
}
export const plays = {
  'local-hands': hands,
  async 'local-carry'(g, spec, look) {
    await phase(g, 'ready'); await look('出發前'); await tap(g, NEXT); await phase(g, 'walk'); const t0 = Date.now(); let n = 0;
    while (Date.now() - t0 < 150000 && await g.page.evaluate(r => document.querySelector(r)?.dataset.phase === 'walk', ROOT)) { await g.page.waitForTimeout(700); const want = await g.page.evaluate(r => document.querySelector(`${r} .lc-push.now`)?.dataset.id, ROOT); if (want && n % 2) await g.page.keyboard.press(want === 'left' ? 'ArrowLeft' : 'ArrowRight'); if (n === 6 || n === 20 || n === 32) await look(`走到第 ${n} 拍`); n++; }
    await phase(g, 'done'); await g.page.waitForTimeout(600); await look('送到了'); await tap(g, NEXT);
  },
};
