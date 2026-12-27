/**
 * 選一個：每個都對，選的會記住。
 *
 * activities 的一筆：
 *   options   2 到 4 個 { id, title, text?, photo?, paper?, after 選了之後說的話 }。id 不要有底線，它會變成旗標 culture_pick_<玩法 id>_<選項 id>
 *   go        可省略，確定的按鈕（預設「就選這個」）；stamp 可省略，選好蓋的章（四個字）
 * 回傳 { pick: { id: 玩法 id, option: 選項 id } }。ctx.saved.pick[玩法 id] 是上次選的。
 */
import './choose.css';
import { button, calm, el, sfx, stamp } from './shell.js';
import { arrows, face, glide, hook, openDesk, pause, phrase, sparkle } from './desk.js';

export function openChoose(spec, ctx = {}) {
  const sheet = openDesk(spec, 'desk-ch'), grid = el('div', `ch-grid n${spec.options.length}`), next = hook(button(spec.go || '就選這個', go), 'next'), old = ctx.saved?.pick?.[spec.id];
  let on = null, sent = false; grid.style.setProperty('--n', spec.options.length);
  const cards = spec.options.map((o, i) => {
    const b = hook(el('button', 'ch-card'), 'pick', o.id), pic = face(o), words = el('span', 'ch-words'); b.type = 'button'; b.style.setProperty('--tilt', `${[-1.6, 1.3, -1, 1.7][i % 4]}deg`);
    words.append(phrase(el('b'), o.title)); if (o.text) words.append(phrase(el('small'), o.text)); if (pic) { b.append(pic); b.classList.add('pic'); } b.append(words); if (o.id === old) b.append(el('em', '', '上次選的'));
    b.addEventListener('click', () => { if (sent) return; on = o; sfx('blip'); mark(); }); grid.append(b); return b;
  });
  function mark() { cards.forEach((b, i) => { const me = spec.options[i] === on; b.classList.toggle('on', me); b.setAttribute('aria-pressed', me); }); next.disabled = !on; }
  async function go() {
    if (sent) { sheet.finish({ pick: { id: spec.id, option: on.id } }); return; }
    sent = true; next.disabled = true; sheet.setHint(''); const b = cards[spec.options.indexOf(on)]; sfx('select');
    glide([b], () => { cards.forEach(c => { if (c !== b) c.hidden = true; }); b.querySelector('em')?.remove(); grid.classList.add('one'); }, 420, 'cubic-bezier(.3,1.3,.5,1)'); await pause(sheet, 460);
    if (spec.stamp) { stamp(b, spec.stamp); await pause(sheet, 360); } else sfx('gem'); sparkle(b, 12);
    sheet.say(on.after || spec.done, 'ok'); next.textContent = spec.doneLabel; next.className = 'cu-btn gold'; next.disabled = false; next.focus({ preventScroll: true });
  }
  mark(); arrows(grid); sheet.main.append(grid); sheet.foot.append(next);
  if (!calm()) cards.forEach((b, i) => b.animate([{ opacity: 0, translate: '0 22px' }, { opacity: 1, translate: '0 0' }], { duration: 320, delay: i * 70, easing: 'cubic-bezier(.2,1.4,.4,1)', fill: 'backwards' }));
  return sheet.result;
}
