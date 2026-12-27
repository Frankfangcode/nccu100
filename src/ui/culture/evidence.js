/**
 * 證據板：先把每一張點開，自己找到關鍵的小地方，再挑出能當證據的那幾張。
 *
 * activities 的一筆：
 *   claim   要證明的事（一句話，或陣列，每一項是不要拆開的一段）
 *   items   2 到 5 張 { id, name, ask 要找什麼, spots, note 看懂之後寫在卡片上的話, miss 點空了說什麼, after 答對之後改寫的話 }
 *           圖擇一：photo「場景#取景」、paper 紙（格式見 desk.js），或 doc 這裡畫好的文件（desk-art.js）；語音不用圖，spots 寫 text
 *   spots   點得到的地方 { id, find: true 就是要找的, tag 名字, say 說明, look 給螢幕報讀的外形, at: [左, 上, 寬, 高]（百分比，可以是好幾塊的陣列） }
 *           有 text 的是語音裡的詞，照順序唸出來
 *   answer  正確的 1 到 3 張；wrong 用卡片 id 查「為什麼還不夠」；pickHint 看完之後的說明；stamp 蓋的章（四個字）
 * 選錯不扣分：說明原因，把那一張放下來，再選一次。
 */
import { button, calm, el, picture, sfx, stamp } from './shell.js';
import { docArt, docPhoto, voiceArt } from './desk-art.js';
import { arrows, face, glide, hook, openDesk, pause, phrase, sketch } from './desk.js';
import { photo } from './photo.js';

const LENS = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><circle cx="10" cy="10" r="6"/><path d="M15 15L21 21"/></g></svg>';
const isVoice = item => !!item.spots[0]?.text;
/** 這一張長什麼樣子；big 是點開看的時候 */
function look(item, big) {
  if (item.doc) { const n = el('div', 'ev-paper'), hole = docPhoto(item.doc); n.append(picture(docArt(item.doc))); if (hole) { const p = photo(hole.photo, { label: item.name, tone: 'old', note: false }); p.style.cssText = `position:absolute;left:${hole.at[0]}%;top:${hole.at[1]}%;width:${hole.at[2]}%;height:${hole.at[3]}%;aspect-ratio:auto`; n.append(p); } if (big) n.append(sketch()); return n; }
  return isVoice(item) ? picture(voiceArt()) : face({ ...item, title: item.name }) || picture(voiceArt());
}

export function openEvidence(spec) {
  const sheet = openDesk(spec, 'desk-ev');
  const seen = new Set(), picked = new Set(), tiles = new Map(), need = spec.answer.length, ready = () => seen.size === spec.items.length;
  const board = el('div', `ev-board n${spec.items.length}`), zoom = el('div', 'ev-zoom'), claim = el('div', 'ev-claim'), next = hook(button('', check), 'next');
  let won = false; board.style.setProperty('--n', spec.items.length + 1);

  claim.append(el('i', 'ev-pin'), el('small', '', '要證明'), phrase(el('b'), spec.claim));
  spec.items.forEach((item, i) => {
    const tile = el('div', 'ev-tile'), card = hook(el('button', 'ev-card'), 'pick', item.id), note = el('small', '', '點開看仔細'), again = hook(el('button', 'ev-look'), 'look', item.id), pic = el('div', 'ev-thumb');
    card.type = again.type = 'button'; again.innerHTML = LENS; again.setAttribute('aria-label', `再看一次：${item.name}`);
    pic.append(look(item)); card.append(el('i', 'ev-pin'), pic, el('b', '', item.name), note);
    card.addEventListener('click', () => { if (won) return; if (ready()) toggle(item.id); else open(item); });
    again.addEventListener('click', () => open(item));
    tile.append(card, again); if (!i && spec.items.length % 2 === 0) board.append(claim); board.append(tile); if (!i && spec.items.length % 2) board.append(claim);   // 直的畫面兩張一排：雙數時要證明的事自己占一排
    tiles.set(item.id, { tile, card, note, look: again });
  });
  zoom.hidden = true; zoom.tabIndex = -1; sheet.main.append(board, zoom); sheet.foot.append(next); arrows(board); arrows(zoom); refresh();

  function refresh() {
    const left = need - picked.size;
    for (const [id, t] of tiles) {
      t.tile.classList.toggle('seen', seen.has(id)); t.tile.classList.toggle('on', picked.has(id)); t.look.hidden = !ready() || won;
      if (ready()) t.card.setAttribute('aria-pressed', picked.has(id));
    }
    next.disabled = !ready() || left > 0;
    next.textContent = !ready() ? `還有 ${spec.items.length - seen.size} 張沒看` : left === need ? `挑 ${need} 張` : left ? `再挑 ${left} 張` : `就這 ${need} 張`;
  }
  function toggle(id) {
    if (picked.has(id)) picked.delete(id);
    else if (picked.size === need) { if (need > 1) { sheet.say(`只能挑 ${need} 張。先點一張放下來。`); return; } picked.clear(); picked.add(id); }
    else picked.add(id);
    sfx('select'); sheet.say(''); refresh();
  }

  /* ---------- 點開看仔細 ---------- */
  function open(item) {
    const left = new Set(item.spots.filter(s => s.find).map(s => s.id)), total = left.size, from = tiles.get(item.id).card.getBoundingClientRect();
    const ask = () => sheet.setHint(item.ask + (total > 1 ? `　${total - left.size}\u2060／\u2060${total}` : ''));
    function touch(spot, node) {
      const hit = left.delete(spot.id); node.classList.add(spot.find ? 'found' : 'known');
      sheet.say(spot.say, spot.find ? 'ok' : 'info'); sfx(hit ? 'chime' : 'blip'); ask();
      if (hit && !left.size) { seen.add(item.id); sheet.foot.replaceChildren(hook(button('看懂了', () => close(item)), 'next')); }
    }
    zoom.replaceChildren(isVoice(item) ? talk(item, touch) : sheetOf(item, touch));
    board.hidden = true; zoom.hidden = false; sheet.root.classList.add('side'); sheet.foot.replaceChildren(hook(button('先放回去', () => close(item), 'plain'), 'back')); sheet.say(''); ask(); sfx('open');
    // 從桌上那張卡放大過來
    const to = zoom.getBoundingClientRect();
    if (!calm()) zoom.animate([{ transform: `translate(${from.left + from.width / 2 - to.left - to.width / 2}px,${from.top + from.height / 2 - to.top - to.height / 2}px) scale(${from.width / to.width})`, opacity: .3 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.2,.9,.3,1)' });
    zoom.focus({ preventScroll: true });
  }
  function close(item) {
    const t = tiles.get(item.id); zoom.hidden = true; board.hidden = false; zoom.replaceChildren(); sheet.root.classList.remove('side');
    if (seen.has(item.id) && item.note) phrase(t.note, item.note);
    sheet.foot.replaceChildren(next); sheet.say(''); sheet.setHint(ready() ? spec.pickHint || `挑 ${need} 張能當證據的。` : spec.hint); refresh(); sfx('select');
    t.card.focus({ preventScroll: true });
  }
  /** 一張圖，上面有幾個點得到的地方。由上往下排，用 Tab 走的順序才自然 */
  function sheetOf(item, touch) {
    const box = el('div', 'ev-doc'); box.append(look(item, true));
    const areas = item.spots.flatMap(spot => (Array.isArray(spot.at[0]) ? spot.at : [spot.at]).map(area => ({ spot, area }))).sort((a, b) => a.area[1] - b.area[1]);
    for (const { spot, area: [x, y, w, h] } of areas) {
      const b = hook(el('button', 'ev-spot'), 'pick', spot.id); b.type = 'button'; b.setAttribute('aria-label', spot.look || '這裡');
      b.style.cssText = `left:${x + w / 2}%;top:${y + h / 2}%;width:${w}%;height:${h}%`; b.append(el('span', '', spot.tag)); b.classList.toggle('up', y + h > 92);
      b.addEventListener('click', e => { e.stopPropagation(); b.setAttribute('aria-label', spot.tag); touch(spot, b); }); box.append(b);
    }
    box.addEventListener('click', () => { sheet.say(item.miss || '這裡沒有。再找找看。'); sfx('blip'); });
    return box;
  }
  /** 一段語音：一打開就播，字一個一個出來；還沒說到的詞不能點。再聽一次時字都留著 */
  function talk(item, touch) {
    const box = el('div', 'ev-chat'), bubble = el('div', 'ev-bubble'), play = hook(el('button', 'ev-play'), 'play'), wave = el('span', 'ev-wave'), words = el('p', 'ev-words'), who = el('span', 'ev-face', item.face || '友');
    play.type = 'button'; play.setAttribute('aria-label', '再聽一次'); play.append(el('span')); who.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 22; i++) { const bar = el('i'); bar.style.cssText = `--h:${(.25 + .75 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * .6))).toFixed(2)};--i:${i}`; wave.append(bar); }
    const list = item.spots.map(spot => { const b = hook(el('button', 'ev-word', spot.text), 'pick', spot.id); b.type = 'button'; b.addEventListener('click', () => touch(spot, b)); words.append(b); return b; });
    list.forEach(b => { b.disabled = true; });
    async function speak() {
      bubble.classList.remove('on'); void bubble.offsetWidth; bubble.classList.add('on');
      for (const b of list) { await pause(sheet, 360); if (!b.isConnected) return; b.disabled = false; b.classList.add('in'); sfx('blip'); }
    }
    play.addEventListener('click', speak); bubble.append(play, wave, el('small', '', '0:04')); box.append(who, bubble, words); speak();
    return box;
  }

  /* ---------- 交出答案 ---------- */
  async function check() {
    if (won) { sheet.finish({}); return; }
    const bad = [...picked].find(id => !spec.answer.includes(id));
    if (bad) {
      const { tile, card } = tiles.get(bad); picked.delete(bad); refresh(); sheet.say(spec.wrong?.[bad] || '這一張還不夠。', 'no'); sfx('flee');
      tile.classList.remove('drop'); void tile.offsetWidth; tile.classList.add('drop'); card.focus({ preventScroll: true }); return;
    }
    won = true; refresh(); next.disabled = true; sheet.setHint(''); board.classList.add('won');
    // 證據靠到一起，中間拉一條紅線，再替要證明的事蓋章
    const proof = spec.answer.map(id => tiles.get(id).tile), rest = [...board.children].filter(n => !proof.includes(n)), pins = (proof.length > 1 ? proof : [proof[0], claim]).map(n => n.querySelector('.ev-pin')), threads = pins.slice(1).map(() => el('i', 'ev-thread'));
    for (const item of spec.items) if (!item.after && !spec.answer.includes(item.id)) tiles.get(item.id).tile.classList.add('rest');
    glide([...proof, ...rest], () => { board.append(...proof, ...rest); }, 460); sfx('select'); await pause(sheet, 480);
    const tie = () => {
      const o = board.getBoundingClientRect(), at = pins.map(p => { const r = p.getBoundingClientRect(); return [r.left + r.width / 2 - o.left - board.clientLeft, r.top + r.height / 2 - o.top - board.clientTop]; });
      threads.forEach((thread, i) => { const [[x, y], [u, v]] = [at[i], at[i + 1]]; thread.style.cssText = `left:${x}px;top:${y}px;width:${Math.hypot(u - x, v - y)}px;--r:${Math.atan2(v - y, u - x)}rad`; });
    };
    board.append(...threads); tie(); addEventListener('resize', tie); sheet.onClose(() => removeEventListener('resize', tie)); sfx('grab'); await pause(sheet, 460);
    stamp(claim, spec.stamp || '證據成立'); await pause(sheet, 420);
    for (const item of spec.items) if (item.after) { const t = tiles.get(item.id); phrase(t.note, item.after); t.tile.classList.add('proved'); }
    sheet.say(spec.done, 'ok'); sfx('gem'); next.textContent = spec.doneLabel; next.className = 'cu-btn gold'; next.disabled = false; next.focus({ preventScroll: true });
  }
  return sheet.result;
}
