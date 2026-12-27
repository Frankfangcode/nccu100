/**
 * 桌上玩法共用的小工具：開桌面、配圖、拖曳、方向鍵、星星。樣式在 desk.css，插圖在 desk-art.js。
 */
import './desk.css';
import { calm, el, openSheet } from './shell.js';
import { paper } from './paper.js';
import { photo } from './photo.js';

/** 打開一張桌面：標題與說明照內容檔，說明與回饋都照小句斷行 */
export function openDesk(spec, className) {
  const sheet = openSheet({ name: spec.id, kicker: spec.kicker, title: spec.title, className: `desk ${className}` });
  const { say, setHint } = sheet, said = sheet.root.querySelector('.cu-said'), hint = sheet.root.querySelector('.cu-hint');
  sheet.say = (text, tone) => { say(text, tone); if (text) phrase(said, text); }; sheet.setHint = text => { setHint(text); if (text) phrase(hint, text); };
  sheet.setHint(hintFor(spec));
  return sheet;
}
/** 等一下再往下做。介面關掉就停在這裡，不會留下計時器；減少動態時不等 */
export const pause = (sheet, ms) => new Promise(done => { const t = setTimeout(done, calm() ? 0 : ms); sheet.onClose(() => clearTimeout(t)); });

/** 換位置時滑過去：先記下舊位置，搬完再從舊位置滑到新位置（只動 transform） */
export function glide(nodes, change, ms = 240, easing = 'cubic-bezier(.2,.9,.3,1)') {
  const from = nodes.map(n => n.getBoundingClientRect()); change();
  if (!calm()) nodes.forEach((n, i) => {
    const to = n.getBoundingClientRect(), x = from[i].left - to.left, y = from[i].top - to.top;
    if (x || y) n.animate([{ translate: `${x}px ${y}px` }, { translate: '0 0' }], { duration: ms, easing });
  });
}
/** 用滑鼠鍵盤的人多看到一句操作說明 */
export const hintFor = spec => (spec.hintKeys && typeof matchMedia === 'function' && matchMedia('(pointer:fine)').matches ? spec.hintKeys : spec.hint);
/** 卡片上的短句：一小句一塊，斷行時不會把詞切開；給陣列就照陣列分 */
export function phrase(node, text) { node.replaceChildren(...(Array.isArray(text) ? text : text.match(/[^，。！？]+[，。！？]*[」』）]*/g) || [text]).map(t => el('span', 'desk-bit', t))); return node; }
/** 測試用的掛勾：主要按鈕 next、可以選的東西 pick＋id */
export function hook(node, kind, id) { node.dataset.cu = kind; if (id !== undefined) node.dataset.id = id; return node; }
/** 自己畫的圖一定要看得到「示意圖」 */
export const sketch = () => el('span', 'desk-sketch', '示意圖');

/** 卡片的圖：photo 是 3D 場景的小照片，paper 是紙；都沒寫就沒有圖（回傳 null） */
export const face = item => (item.photo ? photo(item.photo, { label: item.title || item.name }) : item.paper ? paper(item.paper) : null);

/** 重新播一次 CSS 動畫 */
export function replay(node, name) { node.classList.remove(name); void node.offsetWidth; node.classList.add(name); }
/** 從一個東西的正中間噴出幾顆小星星 */
export function sparkle(node, n = 9) {
  if (calm()) return; const host = node.closest('.cu-root'), r = node.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const s = el('i', 'desk-star'), a = i / n * Math.PI * 2 + .3, d = Math.max(r.width, r.height) * .5 + 14 + i % 3 * 10; s.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;--c:${['#FFD779', '#D95F45', '#59A8D8'][i % 3]}`; host.append(s);
    s.animate([{ transform: 'translate(-50%,-50%) scale(.3)' }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px),calc(-50% + ${Math.sin(a) * d}px)) rotate(120deg) scale(1.1)`, opacity: 1, offset: .55 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d * 1.2}px),calc(-50% + ${Math.sin(a) * d * 1.2 + 16}px)) rotate(200deg) scale(.4)`, opacity: 0 }], { duration: 620, easing: 'cubic-bezier(.1,.7,.3,1)' }).onfinish = () => s.remove();
  }
}
/** 方向鍵走到旁邊那一個：在 root 裡面找那個方向最近的按鈕。root 裡的東西自己處理過的按鍵不管 */
export function arrows(root) {
  root.addEventListener('keydown', e => {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!way || e.defaultPrevented) return;
    const mid = n => { const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, at = root.contains(document.activeElement) ? mid(document.activeElement) : null, list = [...root.querySelectorAll('button')].filter(n => !n.disabled && n !== document.activeElement && !n.closest('[inert],[hidden]') && n.getClientRects().length);
    if (!list.length) return; e.preventDefault(); if (!at) { list[0].focus(); return; }
    let best = null, score = Infinity;
    for (const n of list) { const [x, y] = mid(n), dx = x - at[0], dy = y - at[1], along = dx * way[0] + dy * way[1], side = Math.abs(dx * way[1]) + Math.abs(dy * way[0]), s = along + side * 2.4; if (along > 4 && s < score) { best = n; score = s; } }
    best?.focus();
  });
}
/** 按下去就鎖住這根手指或滑鼠：滑鼠甩得快時，第一步就離開小卡片了，沒鎖住會收不到 */
export function hang(node, id) { try { node.setPointerCapture(id); } catch { /* 剛按下就放開了 */ } }
/**
 * 拿起來：放開時幾乎沒動就是點一下（tap），動超過 8 px 就跟著手指走。
 *   can()          現在能不能拿
 *   targets()      可以放的地方（元素）；over(元素或 null, 是不是還在拖) 在換到另一個上面時呼叫
 *   drop(元素)     放在某個地方上面。回傳 true 表示自己處理好了，不然就彈回原位
 * 鍵盤、報讀軟體按 Enter 也算點一下。拖的時候只改 translate，不會蓋掉卡片自己的歪斜。
 */
export function grab(node, { can = () => true, tap = () => {}, start = () => {}, targets = () => [], over = () => {}, drop = () => false }) {
  let from = null, moved = false, touched = -1e9, on = null, id = 0;
  const under = e => { let best = null, near = 26; for (const t of targets()) { const r = t.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom)); if (d < near) { best = t; near = d; } } return best; };
  const home = () => { const at = node.style.translate; node.style.translate = ''; if (at && !calm()) node.animate([{ translate: at }, { translate: '0 0' }], { duration: 320, easing: 'cubic-bezier(.2,1.5,.4,1)' }); };
  node.addEventListener('click', e => { if ((!e.detail || performance.now() - touched > 600) && can()) tap(); });
  node.addEventListener('pointerdown', e => { if (e.button || from || !can()) return; from = [e.clientX, e.clientY]; id = e.pointerId; moved = false; hang(node, id); });
  node.addEventListener('pointermove', e => {
    if (!from || e.pointerId !== id) return; if (!e.buttons) { end(e, false); return; }
    const x = e.clientX - from[0], y = e.clientY - from[1];
    if (!moved) { if (Math.hypot(x, y) < 8) return; moved = true; node.classList.add('drag'); start(); }
    node.style.translate = `${x}px ${y}px`; const t = under(e); if (t !== on) { on = t; over(t, true); }
  });
  function end(e, ok) {
    if (!from || e.pointerId !== id) return; from = null; touched = performance.now();
    if (!moved) { if (ok) tap(); return; }
    const t = ok ? on : null; on = null; node.classList.remove('drag'); over(null, false); if (!t || !drop(t)) home();
  }
  node.addEventListener('pointerup', e => end(e, true)); node.addEventListener('pointercancel', e => end(e, false));
}
