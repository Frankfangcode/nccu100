/**
 * 年代軸：把卡片從最早排到最晚。卡片上不寫年份，只寫看得出先後的線索，排對了才翻出年份。
 *
 * culture-play-desk.json 的一筆：
 *   answer  正確順序；start 一開始的順序（固定，每次都一樣；不寫就自己打散）
 *   cards   每張 { title, clue 線索, year, day?, nudge 放錯時給的一句提示, photo?, paper? }
 *           year 是排對之後翻出來的字，不一定是年份，任何短字都行，最多 6 個字（例如「第 1 步」）
 *           photo 是「場景#取景」，paper 是平面的紙（格式見 desk.js）；都沒寫就只有字
 *   wrong   可省略，放錯時先說的一句（預設「再想一下。」）
 *   hintKeys 用滑鼠鍵盤時換成這句說明
 *   tone    "quiet" 是安靜的關卡：沒有搖晃與逗趣音效，語氣平實
 *   gap     可選。最後一張離得很遠：排對之後要自己走過那段空白的年份，才翻得開
 * 操作：點兩張會交換；拖曳會插進去；鍵盤用方向鍵移動目前這一張。
 * 回饋：在對的格子就打勾，其他的框起來，再給一句線索，說的是最早放錯的那一格。
 */
import { button, calm, el, sfx, stamp } from './shell.js';
import { movedTo, placed, scattered, swapped, wanted } from './desk-order.js';
import { face, glide, hang, hintFor, hook, openDesk, pause, phrase } from './desk.js';
import { photo, photoUrl } from './photo.js';

/** 抱著校牌走路的人：四格輪播，頭髮白的那一組慢慢蓋上來（world/past/scenes/people.js）。先叫一次，走的時候才不用等 */
function walker() {
  const n = el('div', 'tl-man');
  for (const age of ['', 'old-']) { const set = el('div', `tl-age ${age && 'old'}`.trim()); for (let i = 1; i < 5; i++) { const img = el('img', `f${i}`); img.alt = ''; photoUrl(`people#walk-${age}${i}`, { clear: true, w: 500, h: 600 }).then(url => { img.src = url; }, () => {}); set.append(img); } n.append(set); }
  return n;
}

export function openTimeline(spec) {
  const quiet = spec.tone === 'quiet', play = name => { if (!quiet) sfx(name); };
  const sheet = openDesk(spec, `desk-tl${quiet ? ' quiet' : ''}`);
  const list = el('ol', `tl-list n${spec.answer.length}`), cards = new Map(), next = hook(button('排好了', check), 'next');
  let order = [...(spec.start || scattered(spec.answer, spec.id))], held = null, locked = false, touched = -1e9, tries = 0;

  const slots = order.map(() => { const li = el('li', 'tl-slot'), year = el('span', 'tl-year', '？'); year.setAttribute('aria-hidden', 'true'); li.append(year); list.append(li); return { li, year }; });
  for (const id of order) {
    const c = spec.cards[id], b = hook(el('button', 'tl-card'), 'pick', id), words = el('span', 'tl-words'); b.type = 'button';
    const pic = face(c); words.append(el('b', '', c.title), ...((c.clue || c.text || '').match(/[^。！？]+[。！？]*/g) || []).map(line => phrase(el('span'), line))); if (pic) b.append(pic); else b.classList.add('plain'); b.append(words);
    b.addEventListener('click', e => { if (!e.detail || performance.now() - touched > 600) tap(id); });   // 鍵盤與報讀軟體；手指和滑鼠在 drag() 放開時就處理了
    b.addEventListener('keydown', e => { const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key]; if (!step || locked) return; e.preventDefault(); shift(movedTo(order, id, order.indexOf(id) + step), id); });
    drag(b, id); cards.set(id, b);
  }
  place(); sheet.main.append(list); sheet.foot.append(next);
  // 畫面太矮、要捲動才看得完的時候，手指上下滑留給捲動，換位置用點的
  const roomy = () => list.classList.toggle('scroll', list.isConnected && sheet.main.scrollHeight > sheet.main.clientHeight + 2);
  roomy(); addEventListener('resize', roomy); sheet.onClose(() => removeEventListener('resize', roomy));

  const boxes = () => order.map(id => cards.get(id));
  function place() { order.forEach((id, i) => { const b = cards.get(id); if (b.parentNode !== slots[i].li) { slots[i].li.append(b); tick(i, false); } b.setAttribute('aria-label', `第 ${i + 1} 張，${spec.cards[id].title}。${slots[i].ok ? '放對了。' : ''}${spec.cards[id].clue || spec.cards[id].text || ''}`); }); }
  /** 這一格打勾；換了別張進來就變回問號 */
  function tick(i, ok) { const s = slots[i]; s.ok = ok; s.li.classList.toggle('right', ok); s.year.textContent = ok ? '✓' : '？'; }
  /** 換成新的順序。搬動 DOM 會丟掉焦點，所以搬完再還給剛剛那一張 */
  function shift(to, id) {
    if (to.join() === order.join()) return;
    for (const x of [id, held]) cards.get(x)?.classList.remove('think');
    const back = document.activeElement; glide(boxes(), () => { order.forEach(x => { cards.get(x).style.transform = ''; }); order = to; place(); }); if (back?.closest?.('.tl-card')) back.focus({ preventScroll: true });
    hold(null); play('select');
  }
  function hold(id) { if (held) cards.get(held).classList.remove('held'); held = id; if (id) cards.get(id).classList.add('held'); for (const [x, b] of cards) b.setAttribute('aria-pressed', x === id); }
  function tap(id) {
    if (locked) return;
    if (!held) { hold(id); play('blip'); } else if (held === id) hold(null);
    else shift(swapped(order, held, id), id);
  }
  /** 手指與滑鼠：放開時沒動就是點選；動超過 8 px 是拖曳，其他卡片先讓出位置，放開才真的換 */
  function drag(b, id) {
    let start = null, moved = false, at = [], from = 0, to = 0;
    b.addEventListener('pointerdown', e => { if (locked || e.button) return; start = [e.clientX, e.clientY]; moved = false; hang(b, e.pointerId); from = to = order.indexOf(id); at = order.map(x => { const r = cards.get(x).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); });
    b.addEventListener('pointermove', e => {
      if (!start) return; if (!e.buttons) { drop(false); return; }   // 在卡片外面放開的，卡片收不到，補收一次
      const x = e.clientX - start[0], y = e.clientY - start[1];
      if (!moved) { if (Math.hypot(x, y) < 8) return; moved = true; hold(null); b.classList.add('drag'); }
      b.style.transform = `translate(${x}px,${y}px)`;
      const gap = i => Math.hypot(at[i][0] - at[from][0] - x, at[i][1] - at[from][1] - y); to = at.reduce((best, _, i) => (gap(i) < gap(best) ? i : best), from);
      order.forEach((o, i) => { if (o === id) return; const n = from < i && i <= to ? i - 1 : to <= i && i < from ? i + 1 : i; cards.get(o).style.transform = n === i ? '' : `translate(${at[n][0] - at[i][0]}px,${at[n][1] - at[i][1]}px)`; });
    });
    const drop = done => { if (!start) return; start = null; touched = performance.now(); if (!moved) { if (done) tap(id); return; } b.classList.remove('drag'); if (!done || to === from) glide(boxes(), () => order.forEach(x => { cards.get(x).style.transform = ''; })); else shift(movedTo(order, id, to), id); };
    b.addEventListener('pointerup', () => drop(true)); b.addEventListener('pointercancel', () => drop(false));
  }

  /* ---------- 檢查：放對的打勾，其他的再想 ---------- */
  function check() {
    hold(null); const right = placed(order, spec.answer).length; if (right === order.length) { reveal(); return; }
    order.forEach((id, i) => { const ok = id === spec.answer[i], b = cards.get(id); tick(i, ok); b.classList.remove('think'); void b.offsetWidth; b.classList.toggle('think', !ok); }); place();
    // 安靜的關卡第一次只說「再想一下」，之後才多給一句線索
    const clue = quiet && !tries++ ? '' : spec.cards[wanted(order, spec.answer)].nudge;
    sheet.say(`${right ? `${right} 張放對了。` : ''}${right && clue ? '' : spec.wrong || '再想一下。'}${clue || ''}`, quiet ? 'info' : 'no'); play('flee');
  }
  /** 一張一張翻出年份；有空白年份的話，最後一張先不翻 */
  async function reveal() {
    if (spec.gap) walker();
    locked = true; next.disabled = true; sheet.setHint(''); sheet.say(''); list.classList.add('done'); order.forEach((id, i) => { cards.get(id).classList.remove('think'); tick(i, false); });
    const last = spec.gap ? order.length - 1 : order.length;
    for (let i = 0; i < last; i++) {
      const c = spec.cards[order[i]], { li, year } = slots[i]; await pause(sheet, quiet ? 700 : 420);
      year.textContent = c.year; if (c.day) year.append(el('small', '', c.day)); year.removeAttribute('aria-hidden'); li.classList.add('open'); play('chime');
    }
    await pause(sheet, quiet ? 700 : 420);
    if (spec.gap) { slots[last].li.classList.add('far'); sheet.say(spec.gap.ready); ready(spec.gap.go, walk, 'main'); return; }
    sheet.say(spec.done, 'ok'); ready(spec.doneLabel, () => sheet.finish({}), 'gold');
  }
  function ready(label, fn, kind, wait = false) { const b = hook(button(label, fn, kind), 'next'); b.disabled = wait; sheet.foot.replaceChildren(b); if (!wait) b.focus({ preventScroll: true }); return b; }

  /* ---------- 走過空白的年份 ---------- */
  function walk() {
    const g = spec.gap, span = g.to - g.from, STEP = 34, SPEED = 7.5;   // 一年 34 px，一秒走七年半
    const stage = el('div', 'tl-walk'), strip = el('div', 'tl-strip'), year = el('b', 'tl-count'), word = el('p', 'tl-word'), man = walker(), go = hook(button(g.walk, tapWalk), 'walk');
    strip.style.width = `${span * STEP}px`; g.marks.forEach(m => { const n = el('span', 'tl-mark', m.text); n.style.left = `${(m.at - g.from) * STEP}px`; strip.append(n); });
    stage.append(year, word, strip, man); sheet.main.replaceChildren(stage); sheet.foot.replaceChildren(go); sheet.setHint(hintFor(g)); sheet.say(''); sfx('open'); go.focus({ preventScroll: true });
    let at = 0, goal = 0, going = false, raf = 0, before = 0, foot = 0;
    const show = () => {
      strip.style.transform = `translateX(${-at * STEP}px)`; year.textContent = Math.floor(g.from + at); man.style.setProperty('--old', at / span);
      const says = g.lines.filter(l => l.at <= g.from + at).at(-1).text; if (word.textContent !== says) { word.textContent = says; word.classList.remove('in'); void word.offsetWidth; word.classList.add('in'); }
    };
    const step = now => {
      const dt = Math.max(0, Math.min(.12, (now - before) / 1000));   // 第一幀的時間可能比按下去還早
      before = now; at = Math.min(span, going ? at + SPEED * dt : Math.max(at, Math.min(goal, at + SPEED * dt))); show();   // 只往前，不會退回去
      if (at - foot > 2.4) { foot = at; sfx('step'); }
      if (at >= span) { raf = 0; stop(); home(); return; }
      if (going || at < goal) raf = requestAnimationFrame(step); else { raf = 0; stage.classList.remove('go'); }
    };
    const start = () => { if (raf || at >= span) return; before = performance.now(); stage.classList.add('go'); raf = requestAnimationFrame(step); };
    const stop = () => { going = false; };
    /** 點一下走五年；減少動態時直接跳一段 */
    function tapWalk() { if (at >= span) return; if (calm()) { at = Math.min(span, at + 12); show(); if (at >= span) home(); return; } goal = Math.min(span, at + 5); start(); }
    if (!calm()) {
      go.addEventListener('pointerdown', () => { going = true; start(); }); for (const type of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) go.addEventListener(type, stop);
      go.addEventListener('contextmenu', e => e.preventDefault());
      sheet.root.addEventListener('keydown', e => { if (['ArrowRight', 'ArrowUp', ' ', 'Enter'].includes(e.key) && !e.target.closest('.cu-close') && go.isConnected) { e.preventDefault(); if (!e.repeat) goal = Math.min(span, at + 5); going = true; start(); } });
      sheet.root.addEventListener('keyup', stop);
    }
    sheet.onClose(() => cancelAnimationFrame(raf)); show();
  }
  /** 到了 2024 年 */
  async function home() {
    const c = spec.cards[order.at(-1)], box = el('div', 'tl-home'), art = el('div', 'cu-pic'), words = el('div', 'tl-end'), done = ready(spec.doneLabel, null, 'gold', true);
    // 一直按著走到底的人，新按鈕就出現在手指下面：放手那一下、還按著的鍵，都不算按了它
    let fresh = false, lifted = -1e9; const lift = () => { lifted = performance.now(); };
    addEventListener('pointerup', lift, true); sheet.onClose(() => removeEventListener('pointerup', lift, true));
    done.addEventListener('pointerdown', () => { fresh = true; }); done.addEventListener('keydown', e => { if (e.repeat) e.preventDefault(); });
    done.addEventListener('click', () => { if (fresh || performance.now() - lifted > 500) sheet.finish({}); });
    words.append(el('b', '', c.year), el('p', '', spec.gap.arrive)); art.append(photo(c.photo, { label: c.title })); box.append(art, words); sheet.setHint(''); sfx('heal'); sheet.main.replaceChildren(box);
    await pause(sheet, 700); if (spec.stamp) stamp(art, spec.stamp);
    await pause(sheet, 400); sheet.say(spec.done, 'ok'); done.disabled = false; done.focus({ preventScroll: true });
  }
  return sheet.result;
}
