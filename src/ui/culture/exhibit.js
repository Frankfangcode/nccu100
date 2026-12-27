/**
 * 百年展：整條主線的終點。挑三張卡、一張封面、一句結語，掛上牆、扶正、開燈。
 *
 *   openExhibit(spec, ctx)     布置展覽；完成回傳 { cards: [卡片 id…], cover: n, note: n }，玩家關掉回傳 null
 *   viewExhibit(saved, spec, { haveCards })   從手帳重看，直接是開好燈的展板。給了 haveCards 就能「重新布置」，
 *                              回傳新的選擇；只是看看就關掉回傳 null，舊的展覽不變
 *
 * 內容在 src/content/culture-play-exhibit.json 的 activities.exhibit：
 *   covers 封面（art 排法、photos 用到的 3D 照片「場景#取景」、name、line 一句話、wall 牆的顏色）、notes 結語、talk 映書布展時說的話、
 *   stamp 章上的字、default 還沒布置過就重看時用的選擇。玩家選的寄語從 culture-play-desk.json 的 message 讀。
 * 照片都是 3D 場景拍的（photo.js），海報只是排版。動畫都是 transform、opacity，玩家設定減少動態時直接到結果。
 */
import './exhibit.css';
import CARDS from '../../content/culture-cards.json';
import DESK from '../../content/culture-play-desk.json';
import PLAY from '../../content/culture-play-exhibit.json';
import { button, calm, el, openSheet, sfx, stamp } from './shell.js';
import { photo, photoUrl } from './photo.js';

/* ---------- 海報（3：4）：底色、3D 照片、大字。排法在 exhibit.css 的 .ex-art ---------- */
/**
 * look    抬頭：站在亭心往上看，八角形的窗；最下面那一面留給看的人
 * hundred 一百：校牌是 1，亭子和溪是兩個 0，三個窗口排成 100
 * hold    接住：校牌回到學校的那一刻，整張滿版
 */
function placard({ art, photos = [], name }) {
  const n = el('div', `ex-art ${art}`), words = el('div', 'ex-head'), small = el('span'), tall = art === 'hold'; words.append(el('b', '', name)); small.append('失落的', el('br'), '百年記憶'); words.append(small);
  n.append(...photos.map((ref, i) => { const w = el('i', `ex-win w${i}`); w.append(photo(ref, { label: name, ...(tall || (art === 'hundred' && !i) ? { w: 3, h: 4 } : {}), note: false })); return w; }));
  if (art === 'look') n.append(el('i', 'ex-you', '你')); n.append(words, el('small', 'ex-note-tag', '示意')); return n;
}

/* ---------- 看展的人與映書（world/past/scenes/people.js，去背的 3D 照片） ---------- */
/** 一路上遇到的五個人都來看展：阿頁、阿楠、林伯、若竹、映書。同一張照片切成五條，才能一個一個跳進來；[左, 寬] 是百分比 */
const FANS = [[10.5, 14.5], [25, 15], [48, 14], [62, 14], [76, 14]];
function crowd() {
  const n = el('div', 'ex-crowd'); n.setAttribute('role', 'img'); n.setAttribute('aria-label', '阿頁、阿楠、林伯、若竹和映書都來看展');
  FANS.forEach(([x, w], i) => { const f = el('i', 'ex-fan'); f.style.cssText = `--i:${i};--w:${w};--x:${(x / (100 - w) * 100).toFixed(2)}%`; n.append(f); });
  photoUrl('people#crowd', { clear: true, w: 900, h: 200 }).then(url => n.style.setProperty('--crowd', `url("${url}")`), () => { /* 拍不出來就少了觀眾，展覽照樣開 */ }); return n;
}
/** 映書：布展的志工，全部掛正才會笑 */
function yingshu(className) { const n = el('div', `ex-ying ${className}`); for (const face of ['yingshu', 'yingshu-smile']) { const p = photo(`people#${face}`, { clear: true, w: 1, h: 1, label: '映書' }); p.classList.add(face); if (face !== 'yingshu') p.setAttribute('aria-hidden', 'true'); n.append(p); } return n; }

/* ---------- 內容 ---------- */
const cardPhoto = card => photo(card.photo || PLAY.cardPhotos[card.id] || '', { label: card.title });
const cardOf = id => CARDS.cards.find(c => c.id === id);
/** 存檔裡的編號超出範圍就當作沒選 */
const pickOf = (n, list) => (Number.isInteger(n) && list[n] !== undefined ? n : null);
/** 玩家在精神堡壘選的寄語；沒選過就是空字串 */
const messageOf = n => DESK.activities.message?.options?.[n]?.text || '';
/** 照標點切開，瀏覽器會在標點後面斷行，不會最後一行只剩一個字 */
const phrases = (node, text) => { node.append(...text.match(/[^，。？！：]+[，。？！：]*/g).map(t => el('span', 'ph', t))); return node; };

/** 蓋章；s 加字數，排法在 exhibit.css（卷宗另外寫一份，這裡不用為了它多下載） */
const seal = (parent, word, sound = null) => stamp(parent, word, { sound, className: `s${[...word].length}` });

/* ---------- 展板 ---------- */
/** 可以點的東西；data 是測試用的掛勾 */
function tap(className, data = {}) { const b = el('button', className); b.type = 'button'; Object.assign(b.dataset, data); return b; }
const paint = (root, cover) => { root.classList.add('painted'); root.style.setProperty('--wall', cover.wall); };

/** 一面牆：封面、三張卡、結語、寄語。live 是正在布置，封面和卡片可以點 */
function buildWall(spec, plan, live) {
  const piece = (id, className, ...nodes) => { const n = live ? tap(`ex-piece ${className}`, { cu: 'pick', id }) : el('div', `ex-piece ${className}`); n.append(...nodes); return n; };
  const wall = el('div', 'ex-wall'), lamps = [0, 1, 2].map(i => el('i', `ex-lamp l${i}`));
  const spot = el('div', 'ex-spot'), poster = piece('cover', 'ex-poster', placard(spec.covers[plan.cover])); spot.append(poster);
  const row = el('div', 'ex-row'), frames = plan.cards.map(id => piece(id, 'ex-frame', cardPhoto(cardOf(id)), el('span', '', cardOf(id).title))); row.append(...frames);
  const note = el('div', 'ex-note'), words = el('div'), corner = el('div', 'ex-seal'); words.append(phrases(el('p'), spec.notes[plan.note]), el('small', '', '策展人：你')); note.append(words, corner);
  const floor = el('div', 'ex-floor'); floor.append(crowd(), el('small', '', '圖都是示意'));
  wall.append(...lamps, spot, row, note, floor);
  const msg = messageOf(plan.msg); wall.classList.toggle('alone', !msg);
  if (msg) { const mail = el('div', 'ex-mail'); mail.append(el('small', '', '寫給下一屆'), el('p', '', msg)); spot.after(mail); }
  return { wall, lamps, poster, frames, corner, floor };
}

/** 從手帳重看：開好燈的展板 */
export async function viewExhibit(saved, spec, { haveCards = [] } = {}) {
  const usual = spec.default, chosen = (saved?.cards || []).filter(cardOf).slice(0, 3);
  const plan = { cards: chosen.length ? chosen : usual.cards, cover: pickOf(saved?.cover, spec.covers) ?? usual.cover, note: pickOf(saved?.note, spec.notes) ?? usual.note, msg: saved?.msg };
  const sheet = openSheet({ name: 'exhibit-view', kicker: '政大百年展', title: spec.title, className: 'ex hanging done' }), { foot } = sheet;
  const { wall, corner } = buildWall(spec, plan); wall.classList.add('open', 'still'); seal(corner, spec.stamp); paint(sheet.root, spec.covers[plan.cover]); sheet.main.append(wall);
  const shut = button('關閉', sheet.close, 'gold'), again = button('重新布置', () => sheet.finish({ again: true }), 'plain ex-back'); shut.dataset.cu = 'next'; again.dataset.cu = 'again';
  if (haveCards.length) foot.append(again);
  foot.append(shut);
  return (await sheet.result)?.again ? openExhibit(spec, { haveCards, saved: { ...plan } }) : null;
}

/* ---------- 布置展覽 ---------- */
let draft = null;   // 布置到一半關掉，下次接著做；只在記憶體

export function openExhibit(spec, { haveCards = [], saved = {} }) {
  const have = haveCards.filter(cardOf), need = Math.min(3, have.length), before = { ...saved, ...draft };
  const plan = { cards: (before.cards || []).filter(id => have.includes(id)).slice(0, 3), cover: pickOf(before.cover, spec.covers) ?? 0, note: pickOf(before.note, spec.notes), msg: saved.msg };
  const sheet = openSheet({ name: spec.id, kicker: '政大百年展', title: spec.title, className: 'ex' }), { root, main } = sheet, step = sheet.head.querySelector('small');
  const back = button('', null, 'plain ex-back'), all = button('全部扶正', null, 'plain ex-back'), next = button('', null, 'gold');
  back.dataset.cu = 'back'; all.dataset.cu = 'level'; next.dataset.cu = 'next'; sheet.foot.append(yingshu('ex-guide'), back, all, next);

  const timers = new Set(), later = (fn, ms) => timers.add(setTimeout(fn, calm() ? 0 : ms)), pause = ms => new Promise(done => later(done, ms));
  sheet.onClose(() => { timers.forEach(clearTimeout); draft = { cards: plan.cards, cover: plan.cover, note: plan.note }; });
  /** 動畫只動 transform 與 opacity；減少動態時不播 */
  const move = (node, frames, duration, easing = 'cubic-bezier(.2,1.25,.4,1)') => (calm() ? null : node.animate?.(frames, { duration, easing, fill: 'backwards' }));
  const rise = (node, y, ms) => move(node, [{ transform: `translateY(${y}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], ms, 'ease-out');

  /** 換到某一步：n 是第幾步，hint 由映書說，first 是鍵盤焦點要落在哪裡 */
  function stage(n, title, hint, node, first) {
    step.textContent = `政大百年展　${n}／4`; sheet.setTitle(title); sheet.say(hint);
    root.classList.toggle('picking', n === 1); root.classList.toggle('hanging', n === 4); root.classList.remove('done');
    main.replaceChildren(node); main.scrollTop = 0; first.focus({ preventScroll: true }); rise(node, 10, 220); hold();
  }
  /** 頁尾：右邊往下走，左邊回上一步 */
  let usable = false, holding = 0;
  function foot(text, go, { ready = true, prev = null, prevText = '上一步' } = {}) {
    usable = ready; next.textContent = text; next.onclick = go;
    back.textContent = prevText; back.hidden = !prev; back.onclick = prev; all.hidden = true; enable();
  }
  function enable() {
    next.disabled = !usable || !!holding; back.disabled = !!holding;
    next.classList.toggle('fresh', usable && !!holding); back.classList.toggle('fresh', !!holding);
  }
  /** 剛換好的按鈕等 0.4 秒才收點擊：它跟上一顆在同一個位置，手快點兩下會跳過整個畫面。then 等到能按了才做 */
  function hold(then) {
    clearTimeout(holding); holding = setTimeout(() => { holding = 0; enable(); then?.(); }, 400); timers.add(holding); enable();
  }

  /* 一、挑卡：點下面的卡，飛到牆上的空位；點牆上的卡就拿下來 */
  function pickCards() {
    root.classList.remove('painted');
    const box = el('div', 'ex-pick'), rack = el('div', 'ex-rack'), tray = el('div', 'ex-tray'); box.append(rack, tray);
    const slots = Array.from({ length: need }, (_, i) => { const b = tap('ex-slot'); b.onclick = () => drop(plan.cards[i], true); rack.append(b); return b; });
    const cards = have.map(id => {
      const b = tap('ex-card', { cu: 'pick', id }); b.append(cardPhoto(cardOf(id)), el('span', '', cardOf(id).title));
      b.onclick = () => (plan.cards.includes(id) ? drop(id) : add(id, b)); tray.append(b); return b;
    });
    function show() {
      slots.forEach((b, i) => {
        const id = plan.cards[i] || ''; b.disabled = !id; b.classList.toggle('on', !!id);
        if (b.dataset.card === id) return;
        b.dataset.card = id; b.setAttribute('aria-label', id ? `拿下「${cardOf(id).title}」` : `第 ${i + 1} 個空位`);
        b.replaceChildren(id ? cardPhoto(cardOf(id)) : el('b', '', String(i + 1)));
      });
      cards.forEach(b => { const at = plan.cards.indexOf(b.dataset.id); b.setAttribute('aria-pressed', String(at >= 0)); b.dataset.at = at + 1; });
      const left = need - plan.cards.length; foot(left ? `還差 ${left} 張` : '選封面', pickCover, { ready: !left });
    }
    function add(id, from) {
      if (plan.cards.length >= need) { sfx('select'); sheet.say('牆上滿了。先點一張拿下來，再換這張。', 'no'); move(rack, [0, -5, 5, 0].map(x => ({ transform: `translateX(${x}px)` })), 240, 'ease-in-out'); return; }
      plan.cards.push(id); show(); sfx('land'); sheet.say(`${cardOf(id).title}：${cardOf(id).found[0]}`);
      const pic = slots[plan.cards.length - 1].firstChild, a = from.getBoundingClientRect(), b = pic.getBoundingClientRect();
      move(pic, [{ transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${(a.width / b.width).toFixed(2)})`, zIndex: 2 }, { transform: 'none', zIndex: 2 }], 340);
    }
    function drop(id, fromWall) {
      plan.cards = plan.cards.filter(c => c !== id); sfx('select'); show(); sheet.say(`拿下「${cardOf(id).title}」了。`);
      if (fromWall) cards.find(b => b.dataset.id === id).focus({ preventScroll: true });
    }
    show();
    if (need < 3) stage(1, '把卡片掛上牆', '找到的卡片都掛上去吧。', box, cards[0]); else stage(1, '挑三張掛上牆', '挑你會停下來看的。再點一次可以拿下來。', box, cards[0]);
  }

  /* 二、封面：三張海報，挑中的站到前面，牆的新顏色從上面刷下來 */
  function pickCover() {
    const box = el('div', 'ex-covers'), words = el('p', 'ex-words'), n = spec.covers.length;
    const posters = spec.covers.map((c, i) => { const b = tap('ex-poster', { cu: 'pick', id: i }); b.append(placard(c)); b.setAttribute('aria-label', `封面「${c.name}」。${c.line}`); b.onclick = () => { if (performance.now() - slid < 300) return; sfx('select'); choose(i); }; return b; });
    // 海報排得像可以滑，就真的可以滑
    let from = null, slid = -1e9;
    box.addEventListener('pointerdown', e => { from = e.clientX; }); box.addEventListener('pointercancel', () => { from = null; });
    box.addEventListener('pointerup', e => { const by = from === null ? 0 : e.clientX - from; from = null; if (Math.abs(by) < 36) return; slid = performance.now(); sfx('select'); choose((plan.cover + (by < 0 ? 1 : n - 1)) % n); });
    function choose(i) {
      const cover = spec.covers[plan.cover = i], old = root.classList.contains('painted') ? root.style.getPropertyValue('--wall') : 'var(--j-paper)'; paint(root, cover);
      if (old !== cover.wall) { const coat = el('i', 'ex-coat'); coat.style.background = old; sheet.card.prepend(coat); const wipe = move(coat, [{ transform: 'none' }, { transform: 'scaleY(0)' }], 340, 'ease-in-out'); if (wipe) wipe.onfinish = () => coat.remove(); else coat.remove(); }
      posters.forEach((b, k) => { b.dataset.at = (k - i + n) % n; b.setAttribute('aria-pressed', String(k === i)); });
      words.replaceChildren(el('b', '', cover.name), phrases(el('span'), cover.line));
    }
    box.append(...posters, words); choose(plan.cover);
    stage(2, '挑一張封面', '封面是什麼顏色，牆就漆成什麼顏色。', box, posters[plan.cover]); foot('就這張', pickNote, { prev: need ? pickCards : null });
  }

  /* 三、結語 */
  function pickNote() {
    const box = el('div', 'ex-slips'), slips = spec.notes.map((text, i) => { const b = phrases(tap('ex-slip', { cu: 'pick', id: i }), text); b.onclick = () => { sfx('select'); choose(i); }; return b; });
    function choose(i) { plan.note = i; slips.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); foot(i === null ? '先挑一句' : '掛上牆', hang, { ready: i !== null, prev: pickCover }); }
    box.append(...slips); choose(plan.note); stage(3, '挑一句結語', '放在出口，給看完展的人。', box, slips[plan.note ?? 0]);
  }

  /* 四、掛上牆：點歪掉的那張，水平儀放上去，氣泡回到中間；全部正了才能開燈 */
  function hang() {
    const { wall, lamps, poster, frames, corner, floor } = buildWall(spec, plan, true), { talk } = spec, pieces = [poster, ...frames];
    const level = el('div', 'ex-level'), tube = el('i'), bubble = el('b'); tube.append(bubble); level.append(tube); wall.append(level);
    const desk = el('div', 'ex-desk'), said = el('p'); said.setAttribute('role', 'status'); said.setAttribute('aria-live', 'polite'); desk.append(yingshu('ex-yingshu'), said); floor.append(desk);
    const say = text => { said.textContent = text; rise(said, 5, 200); };

    // 還歪著的：[畫框, 角度]。封面只歪一點點，留到最後才發現
    const tilts = new Map([[poster, 1.6], ...frames.map((p, i) => [p, [-6, 5, -4][i]])]);
    const nameOf = p => (p === poster ? '封面海報' : `展品「${p.textContent}」`), turn = (node, deg) => node.style.setProperty('--tilt', `${deg}deg`);
    const slide = deg => bubble.style.setProperty('--x', `${Math.max(-15, Math.min(15, -deg * 5))}px`);
    let target = null, fixed = 0, locked = false, settled = false;
    const straighten = p => { turn(p, 0); tilts.delete(p); p.removeAttribute('data-crooked'); p.setAttribute('aria-label', nameOf(p)); };
    /** 水平儀回到映書手上 */
    const rest = () => { target = null; level.style.removeProperty('--go'); turn(level, 0); slide(0); };
    /** 沒有旋轉時的位置（offsetLeft 不受 transform 影響） */
    const at = node => { let x = 0, y = 0; for (let n = node; n && n !== wall; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; } return [x, y]; };

    function check() {
      if (settled || tilts.size > 1 || (tilts.size && !tilts.has(poster))) return;
      if (tilts.size) { say(talk.late); poster.classList.add('look'); return; }
      settled = true; desk.classList.add('happy'); sfx('chime'); say(talk.all); foot('開燈', light); hold(() => next.focus({ preventScroll: true }));
    }
    function measure(p) {
      if (locked || ('crooked' in p.dataset && !tilts.has(p))) return;   // 正在扶正的那張，手快多點一下不算
      const deg = tilts.get(p) || 0, [x, y] = at(p), [a, b] = at(level); target = p; poster.classList.remove('look'); sfx('select');
      level.style.setProperty('--go', `translate(${x + (p.offsetWidth - level.offsetWidth) / 2 - a}px,${Math.max(3, y - level.offsetHeight + 4) - b}px)`); turn(level, deg); slide(deg);
      if (!deg) { say(talk.straight); return; }
      tilts.delete(p);
      later(() => { straighten(p); sfx('land'); if (target === p) { turn(level, 0); slide(0); } say(tilts.size ? talk.fixed[fixed++ % talk.fixed.length] : ''); later(check, tilts.size ? 900 : 450); }, 300);
    }
    all.onclick = () => {
      locked = true; all.hidden = true; root.focus({ preventScroll: true }); rest(); say(talk.level);
      [...tilts.keys()].forEach((p, i) => later(() => { straighten(p); sfx('land'); }, i * 130)); later(() => { locked = false; check(); }, 1100);
    };
    pieces.forEach((p, i) => {
      const deg = tilts.get(p), ms = 520 + i * 130; turn(p, deg); p.dataset.crooked = ''; p.setAttribute('aria-label', `${nameOf(p)}，歪了`); p.onclick = () => measure(p);
      move(p, [{ transform: 'translateY(-26px)', opacity: 0 }, { transform: `rotate(${deg * -1.6}deg)`, opacity: 1, offset: .6 }, { transform: `rotate(${deg}deg)`, opacity: 1 }], ms, 'ease-out'); later(() => sfx('land'), ms - 200);
    });
    addEventListener('resize', rest); sheet.onClose(() => removeEventListener('resize', rest));   // 轉向之後位置變了，先收回來
    stage(4, '把它掛正', '', wall, frames[0] || poster); foot('先把框扶正', null, { ready: false }); all.hidden = false; say(frames.length ? talk.hang : talk.late);

    /* 開燈：先暗下來，三盞燈一盞一盞亮，蓋章，大家走進來 */
    async function light() {
      locked = true; foot('開燈', null, { ready: false }); root.focus({ preventScroll: true }); rest(); say(''); root.classList.add('dim'); sfx('select');
      await pause(420); wall.classList.add('open');
      for (const lamp of lamps) { lamp.classList.add('on'); sfx('land'); await pause(190); }
      root.classList.remove('dim'); root.classList.add('done'); step.textContent = '政大百年展'; sheet.setTitle(spec.title); sfx('chime');
      await pause(420); seal(corner, spec.stamp, 'hit');
      await pause(480); wall.classList.add('party'); floor.append(el('p', 'ex-clap', talk.open)); sfx('holy');
      await pause(650); pieces.forEach(p => { p.disabled = true; });
      foot('完成展覽', () => sheet.finish({ cards: [...plan.cards], cover: plan.cover, note: plan.note }), { prev: need ? pickCards : pickCover, prevText: '再改一下' }); hold(() => next.focus({ preventScroll: true }));
    }
  }

  if (need) pickCards(); else pickCover();
  return sheet.result;
}
