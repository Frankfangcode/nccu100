/**
 * 舊地圖：拉年份比較以前和今天，再指出東西大概在哪一區。只有一個年份時就是單純的找地點。
 *
 * activities 的一筆：
 *   底圖擇一    不寫：這張紙畫的山下校園（years 用 1974、1988、now，兩張描圖紙疊在今天的地圖上）
 *               photo：整張用一張 3D 照片，例如俯瞰「場景#top」；years 每一筆也可以各自寫 photo，拉過去就換
 *   years       可省略。1 到 4 個 { id, label 短字, say 拉到那裡說什麼, after 找到之後改說什麼, photo?, pop? 找到之後立起來的照片 }，由早到晚
 *   zones       問號 { id, name, at: [左, 上]（百分比，問號的中心）, say 點錯時依那一區給的理由, found?, pop?, sign? }；360 寬的手機上彼此至少離 16%
 *   answer      正確的那一區；要找好幾個就寫陣列
 *   sign        找到之後插的牌子上的字；askHint 問號出現之後的說明；done、doneHint 是找到之後的話，年份還可以繼續拉
 * 有好幾個年份時，先拉到最早那一年，問號才會出現。點錯只說理由，可以一直試。
 */
import { button, el, picture, sfx } from './shell.js';
import { MAP_SIZE, ZONES, mapNow, mapOld, mapStraight } from './desk-art.js';
import { arrows, hook, openDesk, pause, sketch, sparkle } from './desk.js';
import { photo } from './photo.js';

const SHEETS = { 1974: mapOld, 1988: mapStraight };

export function openMapPin(spec) {
  const years = spec.years?.length ? spec.years : [{ id: 'now', label: '今天' }], top = years.length - 1, drawn = !spec.photo && !years.some(y => y.photo), need = new Set([spec.answer].flat());
  const sheet = openDesk(spec, 'desk-map side'), map = el('div', `mp-map${drawn ? '' : ' shot'}`), time = el('div', 'mp-time'), range = el('input'), next = hook(button(need.size > 1 ? `還有 ${need.size} 個` : '還沒找到', () => sheet.finish({})), 'next');
  const put = (node, [x, y]) => { node.style.left = `${x}%`; node.style.top = `${y}%`; return node; }, at = zone => zone.at || ZONES[zone.id].map((v, i) => v / MAP_SIZE[i] * 100);
  let stop = top, solved = false; const pins = [], cards = [];

  /* 底圖：今天在最下面，越早的疊在越上面 */
  const layers = years.map((y, i) => {
    if (drawn) return SHEETS[y.id] ? picture(SHEETS[y.id](), 'mp-sheet') : null;
    const n = photo(y.photo || spec.photo, { label: `${y.label}的樣子`, note: i === top }); n.classList.add('mp-sheet'); return n;
  });
  if (drawn) map.append(picture(mapNow())); map.append(...layers.slice().reverse().filter(Boolean));
  const marks = spec.zones.map((zone, i) => {
    const b = put(hook(el('button', 'mp-mark', '？'), 'pick', zone.id), at(zone)); b.type = 'button'; b.hidden = top > 0; b.style.setProperty('--i', i); b.setAttribute('aria-label', zone.name);
    b.addEventListener('click', () => {
      if (need.has(zone.id)) { found(zone, b); return; }
      b.textContent = '×'; b.classList.add('no'); sheet.say(zone.say || '不在這裡。再看一次。', 'no'); sfx('flee');
    });
    return b;
  });
  map.append(...marks); if (drawn) map.append(sketch()); arrows(map);

  /* 年份：0 是最早，100 是最後一個。中間就是兩張疊在一起的樣子 */
  const step = top ? 100 / top : 100;
  range.type = 'range'; range.min = 0; range.max = 100; range.step = 1; range.setAttribute('aria-label', '年份');
  const stops = el('div', 'mp-stops'), tabs = years.map((year, i) => { const b = hook(el('button', 'mp-stop', year.label), 'year', year.id); b.type = 'button'; b.addEventListener('click', () => go(i)); stops.append(b); return b; });
  time.append(range, stops); time.hidden = !top;
  let shown = 100;
  function show(v) {
    shown = v; range.value = v; range.style.setProperty('--v', `${v}%`); const near = top ? v / step : 0, i = Math.round(near);
    layers.forEach((n, k) => { if (n) n.style.opacity = drawn ? Math.max(0, 1 - Math.abs(near - k)) : Math.max(0, Math.min(1, 1 - (near - k))); });   // 描圖紙兩張都半透明；照片是一張蓋著一張
    range.setAttribute('aria-valuetext', years[i].label); tabs.forEach((b, n) => { b.classList.toggle('on', n === i); b.setAttribute('aria-pressed', n === i); });
    if (top && v <= step * .24 && marks[0].hidden && !solved) { marks.forEach(b => { b.hidden = false; }); if (spec.askHint) sheet.setHint(spec.askHint); time.classList.remove('nudge'); sfx('water'); }
    if (i !== stop) { stop = i; tell(); } pins.forEach(turn => turn(i));
  }
  function tell() { const y = years[stop]; if (solved ? y.after : y.say) sheet.say(solved ? y.after : `${y.label}${/^\d{4}$/.test(y.label) ? ' 年' : ''}：${y.say}`); }
  function go(i) { map.classList.add('ease'); show(i * step); sfx('select'); }
  let finger = false;   // 正在用手指或滑鼠拖
  range.addEventListener('pointerdown', () => { finger = true; }); range.addEventListener('keydown', () => { finger = false; });
  range.addEventListener('input', () => {
    const v = +range.value, by = v - shown;
    if (finger) { map.classList.remove('ease'); show(v); return; }
    // 鍵盤與報讀軟體一次只動一小格，改成一次跳一年
    go(Math.max(0, Math.min(top, Math.abs(by) > step * .28 ? Math.round(v / step) : stop + Math.sign(by))));
  });
  // 放開時靠近哪一年就停在哪一年，紙才看得清楚
  range.addEventListener('change', () => { const near = Math.round(range.value / step) * step; if (Math.abs(near - range.value) <= step * .28) { map.classList.add('ease'); show(near); } });

  /** 找到了：插一根旗子，旁邊立起一張照片；照片跟著年份換 */
  function found(zone, mark) {
    need.delete(zone.id); mark.hidden = true; const [x, y] = at(zone), n = put(el('div', 'mp-pin'), [x, y]), refs = years.map(year => zone.pop || year.pop || spec.pop), card = el('div', 'mp-pop');
    const pics = new Map([...new Set(refs.filter(Boolean))].map(ref => { const f = photo(ref, { label: zone.name }); card.append(f); return [ref, f]; }));
    n.append(el('i', 'mp-flag'), el('b', 'mp-sign', zone.sign || spec.sign || zone.name)); map.append(n);
    /** 照片放在旗子上面或下面，看哪邊比較空；不超出地圖 */
    const fit = () => {
      const W = map.clientWidth, H = map.clientHeight, px = x / 100 * W, py = y / 100 * H, up = py - 22, down = H - py - 50, low = down > up && up < 118, w = Math.max(84, Math.min(184, W * .5, (Math.max(low ? down : up, 60) - 14) * 4 / 3 + 12)), left = Math.max(5, Math.min(W - w - 5, px - w / 2));
      n.classList.toggle('low', low); card.style.width = `${w}px`; card.style.left = `${left - px}px`; card.style.setProperty('--a', `${Math.max(12, Math.min(88, (px - left) / w * 100))}%`);
    };
    if (pics.size) { fit(); n.append(card); addEventListener('resize', fit); sheet.onClose(() => removeEventListener('resize', fit)); cards.forEach(c => c.classList.add('gone')); cards.push(card); }
    pins.push(i => { for (const [ref, f] of pics) f.classList.toggle('now', ref === refs[i]); if (cards.at(-1) === card) card.classList.toggle('gone', !refs[i]); }); pins.at(-1)(stop); sparkle(n.querySelector('.mp-flag'), 8);
    if (need.size) { sheet.say(zone.found || `找到了。還有 ${need.size} 個。`, 'ok'); sfx('chime'); next.textContent = `還有 ${need.size} 個`; pause(sheet, 2600).then(() => { if (need.size) card.classList.add('gone'); }); return; }   // 還有要找的：照片過一會兒自己收起來，不擋住問號
    solved = true; marks.forEach(b => { b.hidden = true; }); if (top) { map.classList.add('ease'); show(0); }
    sheet.setHint(spec.doneHint || ''); sheet.say(spec.done, 'ok'); sfx('gem');
    next.textContent = spec.doneLabel; next.className = 'cu-btn gold'; next.disabled = false; next.focus({ preventScroll: true });
  }
  next.disabled = true; if (top) time.classList.add('nudge'); show(100);
  sheet.main.append(map, time); sheet.foot.append(next);
  return sheet.result;
}
