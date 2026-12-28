/**
 * 動物同學的學生證：正面是照片、姓名、學號、系所；背面是本尊介紹。拍照玩法和手帳的收藏頁共用。
 *
 *   studentCard('heron', { photo })   →  元素，寬度跟著外面走（比例跟真的卡片一樣），按一下翻面；flip(true) 翻到背面
 *   album.get('heron') / album.set    →  玩家拍的照片（存在這台裝置，跟遊戲存檔分開；存不進去就只留在這次）
 *
 * 版面照政大學生證，但這是遊戲裡的動物同學：條碼換成腳印，右上角寫「遊戲用」，沒有任何真人的資料。
 */
import './card.css';
import facts from './facts.json';
import { SCHOOL } from './school.js';

export const FACTS = facts, ORDER = facts.order;
const el = (tag, className = '', text = '') => { const n = document.createElement(tag); if (className) n.className = className; if (text) n.textContent = text; return n; };
const art = (html, className) => { const n = el('span', className); n.innerHTML = html; n.setAttribute('aria-hidden', 'true'); return n; };

/* ---------- 相片 ---------- */
const KEY = 'nccu100-rollcall', kept = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
export const album = {
  get: id => (typeof kept[id] === 'string' && kept[id].startsWith('data:image/jpeg') ? kept[id] : ''),
  set(id, url) { kept[id] = url; try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* 存滿或不給存：這次還看得到 */ } },
};

/* ---------- 圖 ---------- */
const HILLS = `<svg viewBox="0 0 400 180" preserveAspectRatio="xMaxYMax slice"><g fill="#dfe1e4"><path d="M120 96l52-34 30 18 44-30 60 46z"/><path d="M230 92l62-26 58 26z" opacity=".7"/></g><g fill="#c9ccd2"><path d="M60 134l44-26 26 14 38-24 62 36z"/></g><g fill="#b7bbc4"><path d="M196 164l44-34 22 16 44-36 70 54z"/></g><path d="M176 126c10-14 42-14 52 0-9-4-17-4-26-3-9-1-17-1-26 3z" fill="#2a2c33"/><path d="M201 122h3v20h-3z" fill="#2a2c33"/></svg>`;
/** 腳印：一種動物一種。bird 三根趾頭、paw 肉球、hoof 兩瓣、frog 有吸盤 */
const PRINT = {
  bird: '<path d="M10 22V9M10 15L4 6M10 15l6-9M10 22v4" stroke="#1c1e2e" stroke-width="2.6" stroke-linecap="round" fill="none"/>',
  paw: '<g fill="#1c1e2e"><ellipse cx="10" cy="20" rx="5" ry="4.4"/><circle cx="3.6" cy="13.4" r="2"/><circle cx="7.6" cy="9.6" r="2.1"/><circle cx="12.4" cy="9.6" r="2.1"/><circle cx="16.4" cy="13.4" r="2"/></g>',
  hoof: '<g fill="#1c1e2e"><path d="M9 6c-5 4-6 12-4.6 18 3 1 4.6-1 4.6-3z"/><path d="M11 6c5 4 6 12 4.6 18-3 1-4.6-1-4.6-3z"/></g>',
  frog: '<g stroke="#1c1e2e" stroke-width="2" stroke-linecap="round"><path d="M10 24V8M10 20L4 11M10 20l6-9M10 23l-7-3M10 23l7-3" fill="none"/></g><g fill="#1c1e2e"><circle cx="10" cy="7" r="2.2"/><circle cx="3.6" cy="10.4" r="2.2"/><circle cx="16.4" cy="10.4" r="2.2"/></g>',
};
const track = kind => `<svg viewBox="0 0 190 32">${Array.from({ length: 8 }, (_, i) => `<g transform="translate(${4 + i * 23} ${i % 2 ? 5 : 0}) rotate(${i % 2 ? 9 : -7} 10 15)">${PRINT[kind]}</g>`).join('')}</svg>`;
/** 還沒拍到的：問號相框 */
const BLANK = '<svg viewBox="0 0 60 80"><rect width="60" height="80" fill="#dfe2e8"/><circle cx="30" cy="31" r="13" fill="#c3c8d2"/><path d="M8 80c0-20 10-30 22-30s22 10 22 30z" fill="#c3c8d2"/><text x="30" y="39" text-anchor="middle" font-size="20" font-weight="900" fill="#fff" font-family="sans-serif">？</text></svg>';
export function portrait(id, url = album.get(id), known = false) {   // known：拍過、但照片不在這台裝置上，放名字的第一個字
  const n = el('span', 'sc-photo'); if (!url) { n.innerHTML = known ? BLANK.replace('？', facts[id].name[0]) : BLANK; return n; }
  const i = new Image(); i.src = url; i.alt = `${facts[id].name}的證件照`; i.draggable = false; n.append(i); return n;
}

/* ---------- 卡片 ---------- */
export function studentCard(id, { photo = album.get(id), onFlip } = {}) {
  const f = facts[id], card = el('button', 'sc'), inner = el('span', 'sc-in'), front = el('span', 'sc-face sc-front'), back = el('span', 'sc-face sc-back'); card.type = 'button'; card.dataset.id = id;
  const head = el('span', 'sc-head'); head.append(art('<svg viewBox="0 0 150 14"><text y="11" font-size="13" font-weight="700" letter-spacing="1" fill="#7c8290">STUDENT ID CARD</text></svg>', 'sc-tiny'), el('b', '', '學 生 證'));
  const words = el('span', 'sc-words'); words.append(el('b', '', f.name), el('small', '', '學號 / ID NUMBER'), el('i', '', f.no), el('small', '', '系所 / DEPARTMENT'), el('i', '', f.dept));
  front.append(art(HILLS, 'sc-hills'), head, portrait(id, photo, true), words, art(SCHOOL, 'sc-school'), art('<svg viewBox="0 0 14 250"><text transform="translate(3 0) rotate(90)" font-size="13" font-weight="700" letter-spacing="1.2" fill="#8a8f9c">National Chengchi University</text></svg>', 'sc-en'), el('span', 'sc-state', '學籍　復學'), art(track(f.print), 'sc-code'), el('span', 'sc-game', '動物同學．遊戲用'));
  const top = el('span', 'sc-backtop'); top.append(el('b', '', f.name), el('small', '', '本尊介紹'));
  const list = el('span', 'sc-list'); for (const [k, v] of f.back) { const row = el('span', 'sc-row'); const say = el('i'); for (const bit of v.match(/[^，]+，?/g)) say.append(el('span', '', bit)); row.append(el('b', '', k), say); list.append(row); }
  back.append(top, list, art(track(f.print), 'sc-code')); inner.append(front, back); card.append(inner);
  let on = false; card.flip = to => { on = to; card.classList.toggle('flip', on); front.setAttribute('aria-hidden', String(on)); back.setAttribute('aria-hidden', String(!on)); card.setAttribute('aria-label', `${f.name}的學生證，${on ? '背面' : '正面'}，按一下翻面`); onFlip?.(on); };
  card.addEventListener('click', () => card.flip(!on)); card.flip(false); return card;
}

/** 哪幾位已經拍過 */
export const enrolled = flags => ORDER.filter(id => flags.has(id === 'heron' ? 'culture_rollcall_heron' : `culture_rollcall_five_${id}`) || (id !== 'heron' && flags.has('culture_rollcall_five')));

/** 名冊：六格，拍到的有照片，還沒的只有線索 */
export function rollBook(done, { fresh = '', onPick } = {}) {
  const n = el('div', 'rb'), got = ORDER.filter(id => done.includes(id)).length, head = el('div', 'rb-head'); head.append(el('b', '', '名冊'), el('span', '', `${got}／${ORDER.length}`)); n.append(head);
  const list = el('div', 'rb-list'); n.append(list);
  for (const id of ORDER) {
    const has = done.includes(id), row = el(has && onPick ? 'button' : 'div', `rb-row${has ? ' got' : ''}${id === fresh ? ' fresh' : ''}`), words = el('span', 'rb-words'); if (row.tagName === 'BUTTON') { row.type = 'button'; row.addEventListener('click', () => onPick(id)); }
    words.append(el('b', '', has ? facts[id].name : '？？？'), el('small', '', has ? `${facts[id].dept}　${facts[id].no}` : facts[id].clue)); row.append(portrait(id, has ? album.get(id) : '', has), words); if (has) row.append(el('i', 'rb-seal', '已到')); list.append(row);
  }
  return n;
}
