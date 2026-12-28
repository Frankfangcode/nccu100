/** 端到端測試用：自己寫的玩法怎麼按（scripts/culture-lines-smoke.mjs 會讀）。不會打包進遊戲 */
import { tap } from '../../../../../scripts/culture-play.mjs';
const ROOT = '#culture-sheet.on', FOOT = `${ROOT} .cu-foot [data-cu="next"]:not(:disabled)`;
const phase = (g, want) => g.page.waitForFunction(([s, want]) => want.includes(document.querySelector(s)?.dataset.phase), [ROOT, want], { timeout: 60000 }), now = g => g.page.evaluate(s => document.querySelector(s)?.dataset.phase || '', ROOT);
export const plays = {
  /** 證件照：沒對準先按一次（不會過）、按「幫我對準」、等牠看鏡頭再拍；拍壞了就再拍 */
  async 'roll-photo'(g, spec, look) {
    await phase(g, ['aim']); await look('aim'); await tap(g, `${ROOT} [data-cu="aim"]`);
    for (let i = 0; i < 12 && await now(g) !== 'card'; i++) { await g.page.waitForFunction(s => document.querySelector(s)?.dataset.ready === '1', ROOT, { timeout: 60000 }); if (!i) await look('對準'); await tap(g, `${ROOT} [data-cu="next"]:not(:disabled)`); await phase(g, ['bad', 'card']); if (await now(g) === 'bad') { await look('拍壞'); await tap(g, FOOT); await phase(g, ['aim']); } }
    await look('學生證'); await tap(g, FOOT); await phase(g, ['story']); await look('說故事');
    await g.page.waitForFunction(s => { const n = document.querySelector(`${s} .idp-talk`), b = n?.getBoundingClientRect(); return b?.height > 60 && b.bottom <= innerHeight && n.querySelector('p').textContent.length > 4; }, ROOT, { timeout: 10000 }).catch(() => { throw Error('說故事的時候沒有看到對話框'); });
    for (let i = 0; i < 20 && await now(g) === 'story'; i++) { await tap(g, FOOT); await g.page.waitForTimeout(60); }
    await phase(g, ['intro']); await look('介紹'); await tap(g, FOOT); await phase(g, ['book']); await look('名冊'); await tap(g, FOOT);
  },
  async 'roll-class'(g, spec, look) { await phase(g, ['aim']); await look('aim'); await tap(g, FOOT); await phase(g, ['done']); await look('done'); await tap(g, FOOT); },
};
