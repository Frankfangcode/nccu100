/**
 * 結案卷宗：每章結束打開一次，之後可以從手帳重看。主線和支線都用這一份。
 *
 *   openCaseFile(chapter)   用到 id、kicker、title 與 closing：
 *     stamp    蓋的章，四到六個字
 *     facts    史實，一條一句；fiction 遊戲編的；sources 來源
 *     photos   可省略，陣列，跟 facts 一條對一條：「場景#取景」、「doc:名字」（desk-art.js 的文件）、紙 { head, lines, foot }、
 *              一次放四張的陣列，或 null（這一條不配圖）
 *     photo    可省略，夾在最上面的那一張；沒寫就用 photos 的第一張，都沒有就不夾
 *     tone     可省略：quiet 安靜、grand 隆重
 *
 * 年份與長度標粗，掃一眼就知道重點。主線的配圖寫在 culture-play-exhibit.json 的 casefile：pictures 由上往下比對史實的文字，第一個對上的就配那張圖。
 */
import './casefile.css';
import CONTENT from '../../content/culture-play-exhibit.json';
import QUESTS from '../../content/culture-quests.json';
import { button, calm, el, openSheet, picture, sfx, stamp } from './shell.js';
import { docArt, docPhoto } from './desk-art.js';
import { paper } from './paper.js';
import { photo as shot } from './photo.js';

const { tone, photo, pictures } = CONTENT.casefile;
/** 配圖：3D 照片、文件、紙，或四張拼成一張。認不得就回傳 null */
export function image(ref, label = '') {
  if (!ref) return null;
  if (Array.isArray(ref)) { const n = el('div', 'cu-pic case-four'); n.append(...ref.map(r => image(r, label)).filter(Boolean)); return n; }
  if (typeof ref === 'object') { const n = el('div', 'cu-pic'); n.append(paper(ref)); return n; }
  if (!ref.startsWith('doc:')) return ref.includes('#') || ref.includes('@') ? shot(ref, { label }) : null;
  const name = ref.slice(4), svg = docArt(name), hole = docPhoto(name); if (!svg) return null; const n = picture(svg);
  if (hole) { const p = shot(hole.photo, { label, tone: 'old', note: false }), [x, y, w, h] = hole.at; p.style.cssText = `position:absolute;left:${x}%;top:${y}%;width:${w}%;height:${h}%;aspect-ratio:auto;border:0;border-radius:0;box-shadow:none`; n.append(p); }
  return n;
}
/** 蓋章；s4、s5、s6 是字數，排法在 casefile.css */
const seal = (parent, word, sound = null) => stamp(parent, word, { sound, className: `s${[...word].length}` });
const RULES = pictures.map(([text, name]) => [new RegExp(text), name]);
/** 年份、日期、長度標粗 */
const KEY = /(\d{4} 年[代初]?(?: \d+ 月)?(?: \d+ 日)?|\d+ 月 \d+ 日|\d+ 年|\d+(?:\.\d+)? 公[尺分])/;
const marked = text => { const p = el('p'); text.split(KEY).forEach((t, i) => t && p.append(i % 2 ? el('b', '', t) : t)); return p; };
const section = (title, className, ...nodes) => { const s = el('section', `case-part ${className}`), h = el('h3', '', title); s.append(h, ...nodes); return s; };

export function openCaseFile(chapter) {
  const { stamp: word = '', facts = [], fiction = '', sources = [], photos = [], photo: first, tone: own } = chapter.closing || {}, mood = own || tone[chapter.id] || '';
  const sheet = openSheet({ name: chapter.id, kicker: chapter.kicker, title: chapter.title, className: `case ${mood}${chapter.side ? ` side ${chapter.id}` : ''}` }), { main } = sheet;
  const file = el('div', 'case-paper'), top = el('div', 'case-top'), spot = el('div', 'case-spot'), cover = image(first || photo[chapter.id] || photos.find(Boolean), chapter.title);
  if (cover) { const n = el('div', 'case-photo'); n.append(cover); top.append(n); }
  top.append(spot); file.append(top);
  // 終章：前面每一章的章都在這裡
  if (mood === 'grand' && !chapter.side) { const set = el('div', 'case-set'); QUESTS.chapters.filter(c => !c.side && c.closing?.stamp).forEach(c => seal(set, c.closing.stamp)); file.append(set, el('p', '', '五個章，都蓋好了。')); }

  const list = el('ul', 'case-facts');
  for (const [i, text] of facts.entries()) {
    const li = el('li'), pic = image(chapter.side ? photos[i] : photos[i] || RULES.find(([re]) => re.test(text))?.[1], text.slice(0, 16)), words = marked(text);
    if (pic) li.append(pic);
    if (/傳聞|據說/.test(text)) words.prepend(el('i', '', '傳聞'));   // 還沒有查到紀錄的，要看得出來
    li.append(words); list.append(li);
  }
  file.append(section('真的發生過', 'real', list, ...(list.querySelector('.cu-pic,.cu-photo') ? [el('small', '', '圖是照資料做的示意，不是當年拍的照片。')] : [])));
  if (fiction) file.append(section('遊戲編的', 'made', el('p', '', fiction)));
  const links = sources.filter(s => /^https:\/\//.test(s?.url || '')).map(s => {
    const a = el('a', 'case-link'), words = el('span'); a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
    words.append(el('b', '', s.title), el('small', '', [s.publisher, s.date?.replaceAll('-', '.')].filter(Boolean).join('　'))); a.append(words, el('i', '', '↗')); return a;
  });
  if (links.length) file.append(section('去看看', 'more', el('small', '', '用新分頁打開，遊戲會留在這一頁。'), ...links));
  main.append(file); main.tabIndex = 0;

  const done = button('收進手帳', () => sheet.finish({}), mood === 'grand' ? 'gold' : 'main'); done.dataset.cu = 'next'; sheet.foot.append(done);

  // 史實捲到才出現
  const parts = [...list.children, ...file.querySelectorAll('.made,.more')];
  if (calm() || typeof IntersectionObserver !== 'function') parts.forEach(n => n.classList.add('in'));
  else {
    const seen = new IntersectionObserver(all => all.filter(e => e.isIntersecting).forEach((e, i) => { e.target.style.setProperty('--wait', `${i * 110}ms`); e.target.classList.add('in'); seen.unobserve(e.target); }), { root: main, rootMargin: '0px 0px -12px' });
    parts.forEach(n => seen.observe(n)); sheet.onClose(() => seen.disconnect());
  }
  // 蓋章：第三章只是輕輕按上去，沒有聲音。章蓋好之前先不收手指的點擊，免得剛剛看對話點太快，直接把卷宗關掉
  sheet.foot.style.pointerEvents = 'none';
  const timer = setTimeout(() => {
    sheet.foot.style.pointerEvents = '';
    if (word) seal(spot, word, mood === 'quiet' ? null : 'hit');
    if (mood !== 'grand') return;
    sfx('holy'); if (!calm()) for (let i = 0; i < 14; i++) { const bit = el('i', 'case-bit'); bit.style.setProperty('--a', `${i * 26}deg`); bit.style.setProperty('--c', ['#C69B3C', '#1F3C8F', '#D95F45'][i % 3]); spot.append(bit); }
  }, calm() ? 0 : 420);
  sheet.onClose(() => clearTimeout(timer));
  return sheet.result;
}
