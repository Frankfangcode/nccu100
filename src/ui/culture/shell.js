/**
 * 玩法介面共用的外殼：手帳風格的紙卡、標題、操作提示、一句話回饋、按鈕列，還有輸入鎖與焦點。
 *
 *   const sheet = openSheet({ name: 'garden-evidence', kicker: '第一章', title: '哪兩張能當證據', hint: '點開看仔細，再挑兩張' });
 *   sheet.main.append(…);  sheet.foot.append(button('確認', check));
 *   sheet.say('這張只能證明有人記得。', 'no');   // 回饋：info、ok、no
 *   return sheet.result;                          // Promise：finish(值) 的值；玩家自己關掉是 null
 *
 * 兩種模式：
 *   一般（預設）  用 state.busy 鎖住遊戲。3D 被蓋住時 core/loop.js 會停止重畫，手機比較順也比較省電。
 *   see: true     看得到後面的 3D（時光相機用）。用 state.bzBoothBrowsing 鎖輸入，3D 照常畫。
 *
 * 這裡不 import 引擎與場景，介面可以單獨開在測試頁上看。
 */
import './culture.css';
import { state } from '../../core/state.js';
import { late } from '../../core/late.js';
import { AU } from '../../systems/audio.js';

export const sfx = name => AU.sfx(name);
const still = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
/** 玩家設定了減少動態：動畫直接跳到結果 */
export const calm = () => still.matches;
/** 等一段時間；減少動態時幾乎不等 */
export const wait = ms => new Promise(done => setTimeout(done, calm() ? Math.min(ms, 60) : ms));

export function el(tag, className = '', text = '') {
  const n = document.createElement(tag); if (className) n.className = className; if (text) n.textContent = text; return n;
}
/** 按鈕；kind：main 主要（藍）、plain 次要（白）、gold 完成 */
export function button(text, fn, kind = 'main') {
  const b = el('button', `cu-btn ${kind}`, text); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b;
}
/** 放入這個專案自己畫的 SVG 字串（desk-art.js），不要拿來放別的內容 */
export function picture(svg, className = '') { const n = el('div', `cu-pic ${className}`.trim()); n.innerHTML = svg; return n; }

/** 紅色印章：四到六個字，蓋下去的動畫與聲音。回傳印章元素 */
export function stamp(parent, text, { sound = 'hit', className = '' } = {}) {
  const n = el('i', `cu-stamp ${className}`.trim()), half = [...text].length >> 1; n.setAttribute('aria-label', `印章：${text}`);
  for (const row of [[...text].slice(0, half), [...text].slice(half)]) n.append(el('span', '', row.join('')));   // 橫的兩排，由左讀到右
  parent.append(n); if (sound) sfx(sound); return n;
}

let opened = null;
/** 目前開著的介面（測試與防呆用） */
export const currentSheet = () => opened;

export function openSheet({ name = '', kicker = '', title = '', hint = '', className = '', see = false, closeLabel = '關閉' } = {}) {
  opened?.close();
  const root = el('div', `cu-root ${see ? 'see' : ''} ${className}`.trim()); root.id = 'culture-sheet'; root.dataset.name = name;
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', 'culture-title'); root.tabIndex = -1;
  const card = el('section', 'cu-card'), head = el('header', 'cu-head'), words = el('div', 'cu-words');
  const heading = el('h2', '', title); heading.id = 'culture-title';
  if (kicker) words.append(el('small', '', kicker)); words.append(heading);
  const x = el('button', 'cu-close', '×'); x.type = 'button'; x.setAttribute('aria-label', closeLabel); x.addEventListener('click', () => { sfx('select'); close(); });
  head.append(words, x);
  const hintLine = el('p', 'cu-hint', hint); hintLine.hidden = !hint;
  const main = el('div', 'cu-main'), said = el('p', 'cu-said'), foot = el('footer', 'cu-foot'); said.setAttribute('role', 'status'); said.setAttribute('aria-live', 'polite');
  card.append(head, hintLine, main, said, foot); root.append(card);

  /* 輸入鎖：關閉時一定還原成打開前的樣子 */
  const lock = see ? 'bzBoothBrowsing' : 'busy', prior = state[lock], before = document.activeElement;
  state[lock] = true; late.resetHeldInput?.();
  const quiet = [...document.body.children].filter(n => !n.inert && !/^(SCRIPT|STYLE|LINK)$/.test(n.tagName)); quiet.forEach(n => { n.inert = true; });
  document.body.append(root); requestAnimationFrame(() => root.classList.add('on')); root.focus({ preventScroll: true });
  sfx('open');

  let settle; const result = new Promise(done => { settle = done; }), cleanups = [];
  let live = true;
  function close(value = null) {
    if (!live) return; live = false; if (opened === sheet) opened = null;
    cleanups.splice(0).forEach(fn => { try { fn(); } catch (error) { console.warn('[culture] 收拾介面', error); } });
    quiet.forEach(n => { n.inert = false; }); state[lock] = prior; late.resetHeldInput?.();
    root.classList.remove('on'); root.inert = true; setTimeout(() => root.remove(), calm() ? 0 : 200);
    if (before?.isConnected && before !== document.body) before.focus?.({ preventScroll: true });
    settle(value);
  }
  // 按鍵留在介面裡，不讓遊戲同時跳躍、互動；Esc 關閉；Tab 在介面裡循環
  for (const type of ['keydown', 'keyup']) root.addEventListener(type, e => {
    e.stopPropagation(); if (type === 'keyup') return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    const list = [...root.querySelectorAll('button,a[href],input,select,[tabindex="0"]')].filter(n => !n.disabled && !n.closest('[inert],[hidden]') && n.getClientRects().length);
    if (!list.length) { e.preventDefault(); return; }
    const first = list[0], last = list.at(-1), at = document.activeElement;
    if (e.shiftKey ? at === first || at === root : at === last) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
  });

  // 按鈕停用或被換掉時，瀏覽器會把焦點丟回 body：先把按鍵攔下來、撿回焦點，不然 Esc 關不掉，按鍵也會跑進遊戲
  const rescue = e => {
    if (root.contains(e.target) || e.target.closest?.('[role="alert"]')) return;   // 3D 中斷時的「重新載入」要按得到
    e.stopPropagation(); root.focus({ preventScroll: true });
    if (e.key === 'Escape') { e.preventDefault(); close(); }
  };
  document.addEventListener('keydown', rescue, true); cleanups.push(() => document.removeEventListener('keydown', rescue, true));

  const sheet = {
    root, card, head, main, foot, result,
    get live() { return live; },
    /** 完成：關閉並把值交出去（物件，可以是空的） */
    finish: (value = {}) => close(value),
    /** 玩家不玩了 */
    close: () => close(null),
    /** 關閉時要一起做的事（還原鏡頭、停止計時） */
    onClose: fn => { if (live) cleanups.push(fn); else fn(); },
    setTitle: text => { heading.textContent = text; },
    setHint: text => { hintLine.textContent = text; hintLine.hidden = !text; },
    say(text, tone = 'info') { said.textContent = text; said.dataset.tone = tone; said.classList.remove('pop'); void said.offsetWidth; if (text) said.classList.add('pop'); },
  };
  opened = sheet;
  return sheet;
}
