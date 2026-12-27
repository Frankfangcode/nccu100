/**
 * 分類：一次一張，丟進對的籃子。
 *
 * activities 的一筆：
 *   bins   2 到 3 個 { id, name }，名字最多 6 個字
 *   cards  { id, title, text?, photo?, paper?, bin 該進哪個籃子, nudge 丟錯時的提示, after? 丟對時說的話 }
 * 操作：把卡片拖（或輕輕甩）進籃子，也可以直接點籃子。鍵盤：左右鍵選籃子、Enter 丟；或按 1、2、3。
 * 丟錯會從籃子裡彈出來，說明原因，再丟一次就好。
 */
import './bins.css';
import { button, calm, el, picture, sfx } from './shell.js';
import { arrows, face, grab, hook, openDesk, pause, phrase, replay, sparkle } from './desk.js';

const INK = '#2A2C4A', COLORS = [['#E9A15B', '#C97F3D'], ['#6FA8D8', '#4C84B8'], ['#7DBB6B', '#5A9A4C']];
/** 籃子分前後兩片，卡片從中間掉進去 */
const back = ([light, dark]) => `<svg viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true"><ellipse cx="100" cy="32" rx="96" ry="24" fill="${light}" stroke="${INK}" stroke-width="3" vector-effect="non-scaling-stroke"/><ellipse cx="100" cy="33" rx="84" ry="16" fill="${dark}" stroke="${INK}" stroke-width="2" vector-effect="non-scaling-stroke"/><path d="M22 30Q60 22 100 22T178 30Q150 40 100 40T22 30Z" fill="${INK}" opacity=".28"/></svg>`;
const front = ([light, dark]) => `<svg viewBox="0 0 200 120" preserveAspectRatio="none" aria-hidden="true"><path d="M8 6Q100 40 192 6L172 106Q170 116 158 116H42Q30 116 28 106Z" fill="${light}" stroke="${INK}" stroke-width="3" vector-effect="non-scaling-stroke"/><path d="M14 40Q100 68 186 40M20 70Q100 96 180 70M58 26L66 112M142 26L134 112M100 32V112" stroke="${dark}" stroke-width="4" fill="none"/><path d="M4 0Q100 34 196 0V13Q100 49 4 13Z" fill="${light}" stroke="${INK}" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;

export function openBins(spec) {
  const sheet = openDesk(spec, 'desk-bn'), table = el('div', 'bn-table'), row = el('div', 'bn-row'), pile = el('div', 'bn-pile'), count = el('b', 'bn-count'), next = hook(button(spec.doneLabel, () => sheet.finish({}), 'gold'), 'next');
  const got = new Map(spec.bins.map(b => [b.id, []])), total = spec.cards.length; let n = 0, live = null, busy = false;
  row.style.setProperty('--n', spec.bins.length); table.append(pile, count);
  const bins = spec.bins.map((bin, i) => {
    const b = hook(el('button', 'bn-bin'), 'bin', bin.id), slot = el('span', 'bn-in'), tag = el('span', 'bn-tag', bin.name); b.type = 'button';
    b.append(picture(back(COLORS[i]), 'bn-back'), slot, picture(front(COLORS[i]), 'bn-front'), tag); b.addEventListener('click', () => { if (!busy) toss(bin.id); }); row.append(b); return b;
  });
  const binOf = id => bins[spec.bins.findIndex(b => b.id === id)];
  sheet.root.addEventListener('keydown', e => { const i = +e.key - 1; if (bins[i] && !busy && live) { e.preventDefault(); bins[i].focus({ preventScroll: true }); toss(spec.bins[i].id); } });

  /** 發下一張 */
  function deal() {
    const card = spec.cards[n]; count.textContent = `${n + 1}\u2060／\u2060${total}`; pile.dataset.left = Math.min(3, total - n - 1);
    const b = hook(el('div', 'bn-card'), 'card', card.id), pic = face(card), words = el('div', 'bn-words'); words.append(phrase(el('b'), card.title)); if (card.text) words.append(phrase(el('p'), card.text)); if (pic) { b.append(pic); b.classList.add('pic'); } b.append(words);
    grab(b, { can: () => !busy, targets: () => bins, over: t => bins.forEach(x => x.classList.toggle('over', x === t)), drop: t => { toss(t.dataset.id); return true; } });
    live = b; table.append(b); replay(b, 'deal'); sfx('select');
    bins.forEach((x, i) => x.setAttribute('aria-label', `放進「${spec.bins[i].name}」，已經有 ${got.get(spec.bins[i].id).length} 張`)); b.setAttribute('role', 'group'); b.setAttribute('aria-label', `第 ${n + 1} 張：${card.title}。${card.text || ''}`);
  }
  /** 卡片飛進籃子；丟錯就彈出來回到桌上 */
  async function toss(id) {
    const card = spec.cards[n], b = live, bin = binOf(id), ok = card.bin === id; busy = true; bins.forEach(x => x.classList.remove('over')); b.classList.remove('deal', 'plop');
    const [x0, y0 = 0] = (b.style.translate || '0 0').split(' ').map(parseFloat), a = b.getBoundingClientRect(), t = bin.getBoundingClientRect();
    const x = t.left + t.width / 2 - a.left - a.width / 2 + x0, y = t.top + t.height * .42 - a.top - a.height / 2 + y0, s = Math.min(.42, t.width * .62 / a.width), lean = x > x0 ? 1 : -1;
    b.style.translate = ''; b.classList.add('fly');
    const fly = calm() ? null : b.animate([{ transform: `translate(${x0}px,${y0}px)`, easing: 'cubic-bezier(.2,.6,.5,1)' }, { transform: `translate(${x0 + (x - x0) * .7}px,${Math.min(y0, y) - 40}px) rotate(${lean * 7}deg) scale(${(1 + s) / 2})`, offset: .5, easing: 'cubic-bezier(.5,0,.8,.5)' }, { transform: `translate(${x}px,${y}px) rotate(${lean * 14}deg) scale(${s})` }], { duration: 380, fill: 'forwards' });
    await pause(sheet, 380); replay(bin, 'hop');
    if (!ok) {
      sfx('flee'); sheet.say(card.nudge || '好像不是這一籃。', 'no');
      if (!calm()) b.animate([{ transform: `translate(${x}px,${y}px) rotate(${lean * 14}deg) scale(${s})`, easing: 'cubic-bezier(.2,.6,.5,1)' }, { transform: `translate(${x / 2}px,${Math.min(0, y) - 60}px) rotate(${lean * -160}deg) scale(.8)`, offset: .55, easing: 'cubic-bezier(.4,0,.7,.6)' }, { transform: `rotate(${lean * -360}deg)` }], { duration: 520 }); fly?.cancel();
      await pause(sheet, 520); b.classList.remove('fly'); sfx('land'); replay(b, 'plop'); busy = false; return;
    }
    fly?.cancel(); b.remove(); live = null; got.get(id).push(card); const slip = el('i', 'bn-slip'); slip.style.setProperty('--k', got.get(id).length); bin.querySelector('.bn-in').append(slip);
    sfx(n + 1 === total ? 'gem' : 'chime'); sparkle(bin, 7); sheet.say(card.after || '放對了。', 'ok'); n++; await pause(sheet, 260); if (n < total) { deal(); busy = false; } else finish();
  }
  /** 全部放完：打開來看看每一籃裡面有什麼 */
  async function finish() {
    await pause(sheet, 260); const list = el('div', 'bn-list'); list.style.setProperty('--n', spec.bins.length);
    spec.bins.forEach((b, i) => { const c = el('div', 'bn-col'); c.style.setProperty('--c', COLORS[i][0]); c.append(el('h3', '', b.name), ...got.get(b.id).map(x => el('span', '', x.title))); list.append(c); });
    sheet.setHint(''); sheet.main.replaceChildren(list); sheet.say(spec.done, 'ok'); sheet.foot.replaceChildren(next); sfx('heal'); next.focus({ preventScroll: true });
    if (!calm()) list.querySelectorAll('span,h3').forEach((c, i) => c.animate([{ opacity: 0, translate: '0 -16px' }, { opacity: 1, translate: '0 0' }], { duration: 260, delay: i * 50, easing: 'cubic-bezier(.2,1.5,.4,1)', fill: 'backwards' }));
  }
  sheet.main.append(table, row); arrows(row); deal(); bins[0].focus({ preventScroll: true });
  return sheet.result;
}
