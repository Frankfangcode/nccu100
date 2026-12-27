/**
 * 動手做茶、泡茶：一步一個手勢，同一把茶葉從頭做到尾。沒有失敗，只有茶變得比較有個性。
 *
 * activities 的一筆（type: "local-hands"），stages 照順序做，id 決定手勢：
 *   sun 撥開（來回滑）、shake 搖（左右滑）、fire 炒（往上滑，自己決定什麼時候起鍋）、roll 揉（畫圈）、ball 包（一下一下按）、
 *   bake 烘（按住，自己決定什麼時候停）、pour 倒茶（按住，到線放開）、drink 請人喝
 *   每一步：name 牌子上的一個字、title 正式的名字、hint 怎麼做、verb 按鈕、say 開始說的、after 做完說的；
 *   fire、bake 另有 stop 按鈕和 early、right、late 三種結果；pour 有 few、right、over；drink 的 taste 看你做的茶是哪一種
 *   names { early, right, late }  做好的茶叫什麼（後面接「鐵觀音」）
 * 每個手勢都可以改用大按鈕，鍵盤也一樣（空白鍵、Enter）；fire、bake、pour 沒有時間限制。
 * 做茶回傳 { pick: { id: 玩法 id, option: early｜right｜late } }，泡茶時從 ctx.saved.pick 讀回來。
 * 測試掛勾：data-cu="next" 主要按鈕，"stop" 起鍋、可以了。根元素 data-phase：load、do、after、done；data-stage 現在哪一步。
 */
import { button, calm, el, sfx, stamp } from '../../../../ui/culture/shell.js';
import { sparkle } from '../../../../ui/culture/desk.js';
import { clamp, hook, openBox } from './stage3d.js';

const GESTURE = { sun: 'wipe', shake: 'swing', fire: 'flick', roll: 'circle', ball: 'press', bake: 'hold', pour: 'hold' }, HOLD = { bake: 7, pour: 4.2 }, GOOD = { fire: [0.42, 0.68], bake: [0.42, 0.7], pour: [0.74, 1.001] }, KIND = ['early', 'right', 'late'];
const HAND = '<svg viewBox="0 0 48 56" aria-hidden="true"><path d="M17 31V10a5 5 0 0 1 10 0v14l11 3a6 6 0 0 1 4 7l-3 12a8 8 0 0 1-8 6H21a8 8 0 0 1-7-4L6 36a4.5 4.5 0 0 1 7-5z" fill="#fff" stroke="#2A2C4A" stroke-width="3.5" stroke-linejoin="round"/></svg>';
/** -1 太早、0 剛好、1 太晚 */
const judge = (id, u) => (u < GOOD[id][0] ? -1 : u > GOOD[id][1] ? 1 : 0);

export function openHands(spec, ctx = {}) {
  const box = openBox(spec, spec.scene, 'lc-hands'), { sheet, root, frame, extra, touch } = box, make = spec.stages.length > 2, taste = ctx.saved?.pick?.['local-make'] || 'right';
  const row = el('ol', 'lc-steps'), chips = spec.stages.map(s => { const li = el('li', '', s.name); li.setAttribute('aria-label', s.title); row.append(li); return li; }), name = el('div', 'lc-name'), bar = el('div', 'lc-bar'), fill = el('i'), zone = el('b'), ghost = el('div', 'lc-ghost'); ghost.innerHTML = HAND; bar.setAttribute('aria-hidden', 'true'); bar.append(fill, zone); frame.append(name, bar, ghost); if (make) extra.append(row);
  let at = -1, now = null, u = 0, down = false, held = false, busy = true, finger = [0, 0], prev = null, turned = 0, way = 0, reach = 0, lean = 0, leanTo = 0, hard = false, sip = -1; const got = { fire: 0, bake: 0 };
  const verb = hook(button('', null), 'next'), stop = hook(button('', () => settle(), 'gold'), 'stop');

  /* ---------- 一步一步 ---------- */
  function go() {
    at++; now = spec.stages[at]; u = 0; held = down = busy = hard = false; turned = way = reach = lean = leanTo = 0; finger = [0, 0]; root.dataset.stage = now.id; const { stage } = box;
    stage.set(now.id); if (now.id === 'pour') stage.baked(KIND.indexOf(taste) - 1); chips.forEach((c, i) => { c.className = i < at ? 'ok' : i === at ? 'on' : ''; if (i === at) c.setAttribute('aria-current', 'step'); else c.removeAttribute('aria-current'); });
    name.textContent = now.title; ghost.className = `lc-ghost ${GESTURE[now.id] || ''}`; ghost.hidden = !GESTURE[now.id]; verb.textContent = now.verb; bar.hidden = now.id === 'drink'; zone.hidden = !GOOD[now.id]; if (GOOD[now.id]) { const [a, b] = GOOD[now.id]; zone.style.left = `${a * 100}%`; zone.style.right = `${100 - Math.min(1, b) * 100}%`; }
    if (now.stop) { stop.textContent = now.stop; stop.disabled = true; box.phase('do', now.hint, now.say, 'info', verb, stop); } else box.phase('do', now.hint, now.say, 'info', verb);
    box.shoot(eye()); verb.focus({ preventScroll: true });
  }
  const eye = () => { const points = box.stage.corners(now?.id || spec.stages[0].id), tea = now ? now.id === 'pour' || now.id === 'drink' : !make; return tea ? { at: [0.1, 2.75, 3.6], points, into: [16, 26, 384, 352], quick: 3 } : { at: [0, 3.5, 3.5], points, into: [16, 40, 384, 344], quick: 3 }; };
  function add(d) { if (busy) return; u = clamp(u + d, 0, now.id === 'pour' ? 1.12 : 1); ghost.hidden = true; if (now.stop) stop.disabled = u < 0.12; if (!now.stop && now.id !== 'pour' && u >= 1) settle(); if (now.id === 'pour' && u >= 1.1) settle(); }
  /** 這一步做完了 */
  function settle() {
    if (busy) return; busy = true; down = held = false; leanTo = 0; const { stage } = box, id = now.id; let text = now.after, tone = 'ok';
    if (id === 'fire' || id === 'bake') { const k = judge(id, u); got[id] = k; text = now[KIND[k + 1]]; if (id === 'fire') stage.fired(k); else stage.baked(k); } else if (id === 'pour') { const k = judge(id, u); text = k > 0 ? now.over : now.right; } else if (id === 'shake' && hard) text = now.hard;
    if (!GOOD[id]) u = 1; stage.run(u); stage.hand(0, 0, 0); ghost.hidden = true; chips[at].className = 'ok'; sfx('chime'); sparkle(bar, 7); next(text, tone);
  }
  function next(text, tone) { if (at < spec.stages.length - 1) { const b = hook(button(make ? '下一步' : '好了', go), 'next'); box.phase('after', '\u00a0', text, tone, b); b.focus({ preventScroll: true }); } else end(text); }
  function end(text) {
    root.dataset.phase = 'done'; chips.forEach(c => { c.className = 'ok'; }); let data = {}, line = text, hint = spec.done;
    if (make) { const k = clamp(got.fire + got.bake, -1, 1), kind = KIND[k + 1]; data = { pick: { id: spec.id, option: kind } }; hint = text; line = `你做的是「${spec.names[kind]}鐵觀音」。`; }
    sfx('win'); stamp(frame, make ? '我的手藝' : '謝謝你喔'); const b = hook(button(spec.doneLabel, () => sheet.finish(data), 'gold'), 'next'); box.phase('done', hint, line, 'ok', b); b.focus({ preventScroll: true });
  }
  /** 把杯子推過去：她捧起來、聞一下、喝掉 */
  function serve() { if (busy) return; busy = true; sip = 0; sfx('select'); const hush = button('她在喝……'); hush.disabled = true; box.phase('drink', '\u00a0', now.say, 'info', hush); }

  /* ---------- 手勢 ---------- */
  touch.addEventListener('pointerdown', e => {
    if (busy || !now) return; try { touch.setPointerCapture(e.pointerId); } catch { /* 手指已經離開 */ } down = true; finger = box.point(e); prev = [e.clientX, e.clientY]; reach = way = 0; if (now.id === 'ball') pressBall(); if (now.id === 'drink') serve();
  });
  touch.addEventListener('pointermove', e => {
    if (!down || busy || !prev) return; const dx = e.clientX - prev[0], dy = e.clientY - prev[1], d = Math.hypot(dx, dy), old = finger; finger = box.point(e); prev = [e.clientX, e.clientY];
    if (now.id === 'sun') add(d / 1300);
    if (now.id === 'shake') { leanTo = finger[0]; if (d > 90) hard = true; const s = Math.sign(dx); if (s && s !== way) { if (Math.abs(reach) > 36) rock(); way = s; reach = 0; } reach += dx; }
    if (now.id === 'fire') { reach = dy < 0 ? reach - dy : Math.max(0, reach - dy * 0.5); if (reach > 46) { reach = -30; toss(); } }
    if (now.id === 'roll') { const a = Math.atan2(old[1], old[0]), b = Math.atan2(finger[1], finger[0]); if (Math.hypot(...finger) > 0.08) { const k = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))); if (k < 1.2) add(k / (Math.PI * 2 * 5)); } }
  });
  for (const t of ['pointerup', 'pointercancel']) touch.addEventListener(t, () => { if (now?.id === 'pour' && down) release(); down = false; if (now?.id === 'shake') leanTo = 0; });
  const rock = () => { sfx('step'); add(1 / 7 + 1e-6); }, toss = () => { box.stage.kick(); sfx('jump'); add(1 / 9); talk(); }, pressBall = () => { box.stage.kick(); sfx('clop'); add(1 / 7 + 1e-6); };
  /** 炒和烘的時候，用說的提示現在大概到哪裡，不只靠顏色 */
  let said = ''; function talk() { if (busy) return; const [a, b] = GOOD[now.id], t = u < a * 0.6 ? '還早還早。' : u < a ? '開始香了。' : u <= b ? '好香！就是現在？' : u < 0.9 ? '顏色變深了喔。' : '……你確定還要？'; if (t !== said) { said = t; sheet.say(t, 'info'); } }
  function release() { if (busy) return; const k = judge('pour', u); if (k < 0) sheet.say(now.few, 'info'); else settle(); }
  /* 大按鈕：按住的步驟按著就做，其他的一下做一點 */
  const HELD = id => id === 'bake' || id === 'pour';
  verb.addEventListener('pointerdown', e => { if (!busy && now && HELD(now.id)) { held = true; try { verb.setPointerCapture(e.pointerId); } catch { /* 手指已經離開 */ } } });
  for (const t of ['pointerup', 'pointercancel']) verb.addEventListener(t, () => { if (held && now?.id === 'pour') { held = false; release(); } held = false; });
  verb.addEventListener('contextmenu', e => e.preventDefault());
  verb.addEventListener('click', e => {
    if (busy || !now) return; const { id } = now; if (id === 'drink') { serve(); return; } if (HELD(id)) { if (!e.detail) { add(id === 'pour' ? 0.2 : 0.12); if (id === 'pour') release(); else talk(); } return; }
    if (id === 'sun') { finger = [Math.sin(u * 20) * 0.6, Math.cos(u * 20) * 0.5]; sfx('step'); add(1 / 6 + 1e-6); } else if (id === 'shake') { leanTo = leanTo > 0 ? -0.8 : 0.8; rock(); } else if (id === 'fire') toss(); else if (id === 'roll') { sfx('step'); turned += 1; add(1 / 6 + 1e-6); } else pressBall();
  });
  let was = '', frames = 0;
  box.each(dt => {
    const { stage } = box; if (!now) return; if (frames++ % 6 === 0 && !calm()) stage.sun.shadow.needsUpdate = true; const on = (down || held) && !busy;
    if (on && HELD(now.id)) { add(dt / HOLD[now.id]); if (now.id === 'bake') talk(); }
    if (now.id === 'roll' && !down) { const a = turned * 6.283, b = Math.atan2(finger[1], finger[0]); finger = [Math.cos(b + (busy ? 0 : dt * (turned ? 3 : 0))) * 0.5, Math.sin(b + (busy ? 0 : dt * (turned ? 3 : 0))) * 0.5]; void a; }
    if (now.id === 'shake' && !down && !busy && Math.abs(leanTo) > 0 && Math.abs(lean - leanTo) < 0.08) leanTo = 0; lean += (leanTo - lean) * (calm() ? 1 : 1 - Math.exp(-12 * dt)); stage.lean(lean);
    stage.hand(finger[0], finger[1], on); stage.run(u); const v = `translateX(${(Math.min(1, u) - 1) * 100}%)`; if (v !== was) { was = v; fill.style.transform = v; }
    if (sip >= 0 && sip < 1) { sip = calm() ? 1 : Math.min(1, sip + dt / 3.4); stage.sip(sip); if (sip >= 1) { stage.happy(); const words = now.taste[taste]; chips.forEach(c => { c.className = 'ok'; }); end(words); } }
  });
  box.phase('load', spec.hint, '');
  box.ready.then(async stage => { stage.set(spec.stages[0].id); stage.snap(); stage.update?.(0, 0); box.shoot({ ...eye(), snap: true }); await box.show(); if (box.live) go(); });
  return sheet.result;
}
