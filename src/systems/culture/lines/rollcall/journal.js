/**
 * 手帳「收藏」頁的動物學生證：名冊六格，點一位就看牠的學生證（再按一下翻到背面）；六位到齊之後多一張全班大合照，可以存下來。
 * 手帳打開那一頁才下載這一支（ui/journal/index.js）。
 */
import { ORDER, album, enrolled, rollBook, studentCard } from './card.js';
import './journal.css';

const el = (tag, className = '', text = '') => { const n = document.createElement(tag); if (className) n.className = className; if (text) n.textContent = text; return n; };
let picked = '';
export function drawRoll(host, flags) {
  const done = enrolled(flags), big = el('div', 'jr-big'), all = done.length === ORDER.length && flags.has('culture_rollcall_class');
  const pick = id => { picked = id; big.replaceChildren(studentCard(id), el('p', 'j-note', '按一下卡片，看牠的本尊介紹')); }, book = rollBook(done, { onPick: id => { pick(id); big.scrollIntoView({ block: 'nearest' }); } });
  if (done.length) pick(done.includes(picked) ? picked : done.at(-1)); host.replaceChildren(...(done.length ? [big] : []), book);
  if (all && album.get('class')) {
    const fig = el('figure', 'jr-class'), img = new Image(); img.src = album.get('class'); img.alt = '全班大合照'; const save = el('a', 'j-btn', '存大合照'); save.href = img.src; save.download = '政大的動物學生大盤點_全班大合照.jpg'; fig.append(img, save); host.append(fig);
  }
  return `${done.length}／${ORDER.length}`;
}
