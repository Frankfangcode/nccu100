/**
 * 配對：左邊一張、右邊一張，合得起來就喀一聲卡在一起。
 *
 * activities 的一筆：
 *   left、right  各 2 到 5 張 { id, title, text?, photo?, paper? }。right 可以多一兩張用不到的，最後會收走
 *   answer       { 左id: 右id }，一張對一張
 *   wrong        { 左id: 放錯時的提示 }；沒寫就用 again（預設「這兩張合不起來。」）
 * 操作：點左邊再點右邊（反過來也行），或直接拖過去。鍵盤用方向鍵走、Enter 拿起來。
 * 放錯不扣分，彈回來給提示；同一張錯兩次，對的那一張會自己動一動。
 */
import './pair.css';
import { button, calm, el, sfx } from './shell.js';
import { facing } from './desk-order.js';
import { arrows, face, glide, grab, hintFor, hook, openDesk, pause, phrase, replay, sparkle } from './desk.js';

export function openPair(spec) {
  const sheet = openDesk(spec, 'desk-pr'), board = el('div', 'pr-board'), next = hook(button('', () => sheet.finish({})), 'next');
  const left = spec.left.map(c => c.id), nodes = { left: new Map(), right: new Map() }, joined = new Map(), missed = new Map();
  let right = facing(left, spec.right.map(c => c.id), spec.answer), held = null, busy = false;
  board.style.setProperty('--n', Math.max(left.length, right.length)); board.classList.toggle('text', ![...spec.left, ...spec.right].some(c => c.photo || c.paper));

  for (const side of ['left', 'right']) for (const card of spec[side]) {
    const b = hook(el('button', `pr-card ${side}`), 'pick', card.id), pic = face(card), words = el('span', 'pr-words'); b.type = 'button';
    words.append(phrase(el('b'), card.title)); if (card.text) words.append(phrase(el('small'), card.text));
    if (pic) { b.append(pic); b.classList.add('pic'); } b.append(words, el('i', 'pr-knob')); nodes[side].set(card.id, b); board.append(b);
    const me = { side, id: card.id };
    grab(b, {
      can: () => !busy && !done(me), tap: () => tap(me), start: () => { hold(me); sfx('blip'); },
      targets: () => open(other(side)).map(id => nodes[other(side)].get(id)), over: (t, live) => { for (const n of nodes[other(side)].values()) n.classList.toggle('over', n === t); if (t && live) sfx('blip'); },
      drop: t => { attempt(me, { side: other(side), id: t.dataset.id }); return joined.size && done(me); },
    });
  }
  const other = side => (side === 'left' ? 'right' : 'left'), done = c => (c.side === 'left' ? joined.has(c.id) : [...joined.values()].includes(c.id));
  const open = side => [...nodes[side].keys()].filter(id => !done({ side, id }));
  function place() { left.forEach((id, i) => nodes.left.get(id).style.setProperty('--at', i + 1)); right.forEach((id, i) => nodes.right.get(id).style.setProperty('--at', i + 1)); }
  function status() { const to = left.length - joined.size; next.disabled = true; next.textContent = to ? `還有 ${to} 對` : spec.doneLabel; }
  function hold(c) {
    held = c; for (const side of ['left', 'right']) for (const [id, n] of nodes[side]) { const me = !!c && c.side === side && c.id === id; n.classList.toggle('held', me); n.classList.toggle('wait', !!c && c.side !== side && !done({ side, id })); if (!done({ side, id })) n.setAttribute('aria-pressed', me); }
  }
  function tap(c) {
    if (!held || held.side === c.side) { const same = held?.id === c.id; hold(same ? null : c); sfx(same ? 'select' : 'blip'); return; }
    attempt(held, c);
  }
  function attempt(a, b) {
    const l = a.side === 'left' ? a.id : b.id, r = a.side === 'left' ? b.id : a.id; hold(null);
    if (spec.answer[l] !== r) {
      const n = (missed.get(l) || 0) + 1; missed.set(l, n); sfx('flee'); [nodes.left.get(l), nodes.right.get(r)].forEach(x => replay(x, 'bump'));
      sheet.say(spec.wrong?.[l] || spec.again || '這兩張合不起來。', 'no'); if (n > 1) replay(nodes.right.get(spec.answer[l]), 'psst'); return;
    }
    // 合起來：右邊那一張換到同一排，中間的縫不見，凸起來的地方卡進去
    joined.set(l, r); const x = nodes.left.get(l), y = nodes.right.get(r), from = right.indexOf(r), to = left.indexOf(l), swap = nodes.right.get(right[to]);
    busy = true; glide([...new Set([x, y, swap])], () => { x.style.translate = y.style.translate = ''; [right[from], right[to]] = [right[to], right[from]]; place(); x.classList.add('in'); y.classList.add('in'); }, 300, 'cubic-bezier(.3,1.35,.5,1)');
    [x, y].forEach(n => { n.setAttribute('aria-pressed', 'true'); n.setAttribute('aria-disabled', 'true'); }); x.setAttribute('aria-label', `${x.textContent}，配上${y.textContent}`); sfx('select'); status();
    pause(sheet, 190).then(() => { sfx(joined.size === left.length ? 'gem' : 'chime'); replay(x, 'click'); replay(y, 'click'); sparkle(x.querySelector('.pr-knob'), 7); busy = false; if (joined.size === left.length) finish(); });
    if (joined.size < left.length) { const say = spec.right.find(c => c.id === r).after || spec.left.find(c => c.id === l).after; sheet.say(say || '喀，合起來了。', 'ok'); }
  }
  async function finish() {
    busy = true; board.classList.add('done'); sheet.setHint(''); sheet.say(spec.done, 'ok'); open('right').forEach(id => nodes.right.get(id).classList.add('gone'));
    await pause(sheet, 380); next.disabled = false; next.className = 'cu-btn gold'; next.focus({ preventScroll: true });
  }
  // 寬的畫面改成上下兩排，說明裡的左右也跟著改
  const wide = matchMedia('(min-width:700px)'), tell = () => { if (joined.size < left.length) sheet.setHint(wide.matches ? hintFor(spec).replaceAll('左邊', '上面').replaceAll('右邊', '下面') : hintFor(spec)); };
  wide.addEventListener('change', tell); sheet.onClose(() => wide.removeEventListener('change', tell)); tell();
  place(); status(); hold(null); arrows(board); sheet.main.append(board); sheet.foot.append(next);
  if (!calm()) [...board.children].forEach((n, i) => n.animate([{ opacity: 0, translate: `0 14px` }, { opacity: 1, translate: '0 0' }], { duration: 260, delay: i * 40, easing: 'cubic-bezier(.2,1.4,.4,1)', fill: 'backwards' }));
  return sheet.result;
}
