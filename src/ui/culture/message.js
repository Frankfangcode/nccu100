/**
 * 寄語：幾張明信片選一張寄出去。選好、翻面、貼郵票、貼到牆上。
 *
 * activities 的一筆：
 *   options  2 到 4 張 { photo「場景#取景」, text 一句話, id? }
 *   to       寫給誰；address 可省略；from 可省略，寫在一句話底下
 *   steps    可省略。四個步驟的 { say 說明, go 按鈕 }；最後一顆沒寫就用 doneLabel。桌上那張郵票也可以直接點
 * 回傳：主線的 message 是 { msg: n }，n 是索引（百年展也會讀 text，順序不要改）；其他的跟 choose 一樣是 { pick: { id, option } }，option 是 id 或索引。
 * 以前寄過的（ctx.saved）一打開就是選好的。
 */
import { button, calm, el, picture, sfx } from './shell.js';
import { postmarkArt, stampFrame, wallArt } from './desk-art.js';
import { arrows, glide, hook, openDesk, pause, phrase } from './desk.js';
import { photo } from './photo.js';

const STEPS = [{ go: '就寄這張' }, { say: '翻過來了。還差一張郵票。', go: '貼上郵票' }, { say: '蓋好郵戳了。貼到牆上去吧。', go: '貼到牆上' }, { say: '貼好了。' }];

export function openMessage(spec, ctx = {}) {
  const sheet = openDesk(spec, 'desk-ms'), main = spec.id === 'message', steps = STEPS.map((s, i) => ({ go: spec.doneLabel || '好了', ...s, ...spec.steps?.[i] })), keyOf = i => String(spec.options[i].id ?? i), wrote = ctx.saved?.pick?.[spec.id];
  const old = main ? ctx.saved?.msg : spec.options.findIndex((_, i) => keyOf(i) === String(wrote));
  const grid = el('div', `ms-grid n${spec.options.length}`), next = hook(button(steps[0].go, go), 'next');
  let n = spec.options[old] ? old : -1, step = 0, stage, post, slot, tray, stamp;
  const cards = spec.options.map((o, i) => {
    const b = hook(el('button', 'ms-card'), 'pick', i); b.type = 'button'; b.append(photo(o.photo, { label: o.text }), phrase(el('span', 'ms-line'), o.text));
    if (i === old) b.append(el('em', '', '上次寄的')); b.addEventListener('click', () => { n = i; mark(); sfx('select'); }); grid.append(b); return b;
  });
  function mark() { cards.forEach((b, i) => { b.classList.toggle('on', i === n); b.setAttribute('aria-pressed', i === n); }); next.disabled = n < 0; }
  mark(); arrows(grid); sheet.main.append(grid); sheet.foot.append(next);

  /** 明信片：正面是圖，背面是一句話、地址和貼郵票的格子。郵票先放在旁邊 */
  function build() {
    const o = spec.options[n], front = el('div', 'ms-face'), back = el('div', 'ms-face ms-back'), right = el('div', 'ms-to'), flip = el('div', 'ms-flip'), text = phrase(el('p', 'ms-text'), o.text); slot = el('span', 'ms-slot'); tray = el('div', 'ms-tray');
    if (spec.from) text.append(el('small', '', spec.from)); front.append(photo(o.photo, { label: o.text })); right.append(slot, el('b', '', spec.to || '給你')); if (spec.address) right.append(el('small', '', spec.address)); back.append(text, right); flip.append(front, back);
    stamp = picture(stampFrame(), 'ms-stamp'); stamp.append(photo(spec.stampPhoto || 'pavilion#card', { label: '百年郵票', note: false })); stamp.addEventListener('click', () => { if (step === 1 && !next.disabled) go(); }); tray.append(stamp);
    stage = el('div', 'ms-stage'); post = el('div', 'ms-post'); post.append(flip, el('i', 'ms-tape')); stage.append(picture(wallArt(), 'ms-wall'), post, tray);
  }
  const DO = [
    async () => { build(); sheet.main.replaceChildren(stage); sfx('open'); await pause(sheet, 450); post.classList.add('turn'); await pause(sheet, 560); tray.classList.add('on'); },
    async () => { glide([stamp], () => slot.append(stamp), 420); sfx('select'); await pause(sheet, 460); tray.classList.remove('on'); slot.append(picture(postmarkArt(), 'ms-mark')); sfx('land'); await pause(sheet, 420); },
    async () => {
      const x = post.offsetLeft, y = post.offsetTop, on = 'scale(.68) rotate(-3deg)'; stage.classList.add('up'); post.style.transform = on; sfx('select');   // 郵票盤收走，明信片從原來的位置縮到牆上
      if (!calm()) post.animate([{ transform: `translate(${x - post.offsetLeft}px,${y - post.offsetTop}px)` }, { transform: on }], { duration: 600, easing: 'cubic-bezier(.3,.9,.3,1)' });
      await pause(sheet, 620); post.classList.add('taped'); sfx('chime'); await pause(sheet, 300);
    },
  ];
  async function go() {
    if (step === DO.length) { sheet.finish(main ? { msg: n } : { pick: { id: spec.id, option: keyOf(n) } }); return; }
    next.disabled = true; sheet.setHint(''); await DO[step++](); const now = steps[step], last = step === DO.length;
    sheet.say(last && spec.done ? spec.done : now.say); next.textContent = now.go; next.className = `cu-btn ${last ? 'gold' : 'main'}`; next.disabled = false; next.focus({ preventScroll: true });
  }
  return sheet.result;
}
