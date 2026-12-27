/**
 * 拼圖：一張撕開的照片，一塊一塊拼回去。
 *
 * activities 的一筆：
 *   photo       要拼的畫面，「場景#取景」
 *   cols、rows  2×2 到 3×3；turn: true 有幾塊是歪的，要轉正
 *   ghost       可省略。寫 true 一開始就看得到淡淡的底圖（給比較難的圖）；不寫的話放錯兩次才出現
 * 操作：拖過去，或點一塊再點空格。會轉的：點一下拿起來，再點一下轉一次；放到對的格子還是歪的，就在格子裡點到轉正為止。
 * 鍵盤：方向鍵走、Enter 拿起來和放下、R 轉。放錯的會彈回桌上。
 */
import './assemble.css';
import { button, calm, el, sfx } from './shell.js';
import { dice, scattered, tornPieces } from './desk-order.js';
import { arrows, glide, grab, hook, openDesk, pause, replay, sparkle } from './desk.js';
import { photo, photoUrl } from './photo.js';

const PAD = .1, RES = 220;   // 每塊的畫布比格子大一圈（撕邊會凸出去）；RES 是一格寬幾個像素
const TURN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2.5-5.4M17 2v5h-5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export function openAssemble(spec) {
  const { cols = 2, rows = 2, turn = false } = spec, total = cols * rows, sheet = openDesk(spec, 'desk-as'), box = el('div', 'as-box'), frame = el('div', 'as-frame'), tray = el('div', 'as-tray');
  const spin = hook(button('轉一下', () => held !== null && rotate(held), 'plain'), 'turn'), next = hook(button('', () => sheet.finish({})), 'next'), roll = dice(spec.id + spec.photo);
  const shapes = tornPieces(cols, rows, spec.photo), order = scattered([...Array(total).keys()], spec.id + spec.photo), ids = order.map((_, i) => i);
  const angle = ids.map(i => (turn && (order.indexOf(i) % 3 !== 2 || total < 4) ? [1, 3, 2][Math.floor(roll() * 3)] : 0)), fixed = new Set();
  let held = null, missed = 0, busy = false;
  box.style.setProperty('--c', cols); box.style.setProperty('--r', rows); spin.hidden = !turn;

  /* ---------- 格子與碎片 ---------- */
  const slots = ids.map(i => { const b = hook(el('button', 'as-slot'), 'slot', i); b.type = 'button'; b.setAttribute('aria-label', `第 ${Math.floor(i / cols) + 1} 排第 ${i % cols + 1} 格`); b.addEventListener('click', () => { if (held !== null && !busy) put(held, i); else if (!busy) sheet.say('先拿一塊碎片。'); }); return b; });
  const cells = slots.map(b => { const n = el('div', 'as-cell'); n.append(b); frame.append(n); return n; });
  const homes = order.map(() => { const n = el('div', 'as-home'); tray.append(n); return n; });
  const parts = ids.map(i => {
    const b = hook(el('button', 'as-part'), 'pick', i), c = document.createElement('canvas'), chip = el('span', 'as-chip'); b.type = 'button'; c.width = RES * (1 + PAD * 2); c.height = RES * .75 * (1 + PAD * 2); chip.innerHTML = TURN; b.append(c, chip);
    grab(b, {
      can: () => !busy && !fixed.has(i), tap: () => tap(i), start: () => { hold(i); sfx('blip'); },
      targets: () => slots.filter((s, k) => at(k) < 0 || at(k) === i), over: t => slots.forEach(s => s.classList.toggle('over', s === t)), drop: t => put(i, +t.dataset.id),
    });
    b.addEventListener('keydown', e => { if (turn && /^r$/i.test(e.key)) { e.preventDefault(); rotate(i); } });
    return b;
  });
  const at = k => parts.findIndex(p => p.parentNode === cells[k]), where = i => cells.indexOf(parts[i].parentNode);
  order.forEach((i, k) => { homes[k].append(parts[i]); parts[i].style.setProperty('--tilt', `${((roll() - .5) * 9).toFixed(1)}deg`); });
  const name = i => parts[i].setAttribute('aria-label', fixed.has(i) ? '拼好的一塊' : `碎片 ${order.indexOf(i) + 1}${angle[i] % 4 ? '，歪的' : ''}`);
  const twist = i => { parts[i].style.setProperty('--turn', `${angle[i] * 90}deg`); parts[i].classList.toggle('askew', !!(angle[i] % 4)); parts[i].classList.toggle('upright', angle[i] % 2 === 1); name(i); };
  ids.forEach(twist);

  /** 把照片畫進每一塊：照撕邊剪下來，外面留一圈白紙邊 */
  function print(img) {
    const w = RES, h = RES * .75, px = w * PAD, py = h * PAD;
    ids.forEach(i => {
      const g = parts[i].firstChild.getContext('2d'), x0 = i % cols, y0 = Math.floor(i / cols), path = new Path2D(); shapes[i].forEach(([x, y], k) => path[k ? 'lineTo' : 'moveTo'](px + (x - x0) * w, py + (y - y0) * h)); path.closePath();
      g.clearRect(0, 0, 999, 999); g.save(); g.clip(path); g.fillStyle = '#F6F1E4'; g.fillRect(0, 0, 999, 999);
      if (img) g.drawImage(img, px - x0 * w, py - y0 * h, w * cols, h * rows); else { g.fillStyle = '#A9A28F'; g.font = `900 ${h * .5}px sans-serif`; g.textAlign = 'center'; g.fillText(i + 1, px + w / 2, py + h * .68); }
      g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.lineWidth = 9; g.stroke(path); g.restore(); g.strokeStyle = '#2A2C4A'; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke(path);
    });
  }
  print(null); let ready = false;
  photoUrl(spec.photo, { w: 960, h: 720 }).then(async url => { const img = new Image(); img.src = url; await img.decode(); if (!sheet.live) return; ready = true; print(img); parts.forEach(p => p.classList.add('dev')); }).catch(() => { /* 照片畫不出來：碎片上有號碼，照順序排一樣拼得完 */ });
  const ghost = photo(spec.photo, { label: spec.title }); ghost.classList.add('as-ghost'); frame.prepend(ghost); ghost.setAttribute('aria-hidden', 'true'); if (spec.ghost) box.classList.add('peek');

  /* ---------- 拿起來、放下去 ---------- */
  function hold(i) { held = i; parts.forEach((p, k) => { p.classList.toggle('held', k === i); if (!fixed.has(k)) p.setAttribute('aria-pressed', k === i); }); box.classList.toggle('carry', i !== null); spin.disabled = i === null; }
  function tap(i) {
    if (where(i) >= 0) { rotate(i); return; }   // 已經在格子裡、只差轉正
    if (held === i) { if (turn) rotate(i); else { hold(null); sfx('select'); } return; }
    hold(i); sfx('blip'); sheet.say(turn && angle[i] % 4 ? '再點一下就會轉。' : '');
  }
  function rotate(i) { if (busy || fixed.has(i)) return; angle[i]++; twist(i); sfx('select'); if (where(i) === i && !(angle[i] % 4)) lock(i); }
  /** 放到第 k 格。位置對了才留下來 */
  function put(i, k) {
    if (busy || (at(k) >= 0 && at(k) !== i)) return false; const p = parts[i];
    if (k !== i) {
      hold(null); sfx('flee'); replay(p, 'bump'); replay(slots[k], 'nope'); sheet.say(spec.again || '邊邊對不起來，換一格。', 'no');
      if (++missed === 2 && !spec.ghost) { box.classList.add('peek'); sheet.say('底下有淡淡的影子，照著放。'); } return false;
    }
    hold(null); glide([p], () => { p.style.translate = ''; cells[k].append(p); }, 260, 'cubic-bezier(.3,1.3,.5,1)'); slots[k].hidden = true; p.focus({ preventScroll: true });
    if (angle[i] % 4) { sfx('land'); sheet.say('位置對了！點它，轉正。', 'ok'); name(i); } else lock(i);
    return true;
  }
  function lock(i) {
    fixed.add(i); const p = parts[i]; p.classList.add('in'); p.classList.remove('askew'); p.setAttribute('aria-disabled', 'true'); name(i); sfx(fixed.size === total ? 'gem' : 'chime'); sheet.say(fixed.size < total ? spec.click || '喀，卡進去了。' : '', 'ok'); status();
    pause(sheet, 200).then(() => { replay(p, 'click'); sparkle(p, 6); if (fixed.size === total) finish(); });
  }
  function status() { const to = total - fixed.size; next.disabled = true; next.textContent = to ? `還有 ${to} 塊` : spec.doneLabel; }
  async function finish() {
    if (busy) return; busy = true; spin.hidden = true; sheet.setHint(''); if (ready) ghost.classList.add('top'); await pause(sheet, 320); box.classList.add('done'); sfx('heal'); await pause(sheet, 520);
    ghost.removeAttribute('aria-hidden'); sheet.say(spec.done, 'ok'); next.disabled = false; next.className = 'cu-btn gold'; next.focus({ preventScroll: true });
  }
  hold(null); status(); box.append(frame, tray); arrows(box); sheet.main.append(box); sheet.foot.append(spin, next);
  if (!calm()) parts.forEach((p, k) => p.animate([{ opacity: 0, translate: '0 26px', scale: .8 }, { opacity: 1, translate: '0 0', scale: 1 }], { duration: 300, delay: 120 + order.indexOf(k) * 45, easing: 'cubic-bezier(.2,1.4,.4,1)', fill: 'backwards' }));
  return sheet.result;
}
