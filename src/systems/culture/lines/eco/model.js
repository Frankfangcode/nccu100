/**
 * 把路接回去：小岳的紙箱小山，立體的，可以轉。放上一個辦法、關燈，看動物走不走得過去；最後選一個先做，選的會出現在觀景步道。
 *
 * activities 的一筆（type: "eco-model"）：
 *   options   [{ id: ramp｜tree｜dots（hill.js 認得的三種）, title, text 放上去的時候說的, see 看到什麼, after 選了之後說的 }]
 *   first     還沒放東西就關燈，三隻都走到一半回頭時說的話；dark、light、go、done、doneLabel 按鈕和結語的字
 * 每個都對，都可以試，不限時。減少動態時不播動畫，直接看走到一半和走完的樣子。
 * 3D 借時光相機的鏡頭（ui/culture/lens.js），畫在同一張畫面上，不另外開畫布。
 * 測試掛勾：data-cu="pick" 三個辦法，"next" 關燈、收好；"choose" 選這一個。根元素 data-phase：set 擺東西、dark 關著燈在走、seen 走完了、done。
 * 回傳 { pick: { id: 玩法 id, option } }，跟 choose 一樣存成 culture_pick_<玩法 id>_<選項 id>。
 */
import '../../../../ui/culture/camera.css';
import './model.css';
import { getScene, makeStage } from '../../../../world/past/index.js';
import { button, calm, el, openSheet, sfx, stamp } from '../../../../ui/culture/shell.js';
import { fit, makePose } from '../../../../ui/culture/camera-fit.js';
import { openLens } from '../../../../ui/culture/lens.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), IDS = ['ramp', 'tree', 'dots'], LENGTH = 5.6;
const INK = 'stroke="#2A2C4A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
const ICON = {
  ramp: `<path d="M4 38V20h9v12h22V20h9v18Z" fill="#A9ADA6" ${INK}/><path d="M12 21 28 33" ${INK} stroke-width="8"/><path d="M12 21 28 33" stroke="#D9A867" stroke-width="4" stroke-linecap="round"/>`,
  tree: `<path d="M21 26h6v16h-6Z" fill="#8A6242" ${INK}/><circle cx="24" cy="17" r="13" fill="#74AD55" ${INK}/><path d="M24 11v12M18 17h12" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/>`,
  dots: `<rect x="6" y="7" width="36" height="33" rx="3" fill="#A9D3E2" ${INK}/><g fill="#fff">${[14, 24, 34].flatMap(x => [15, 24, 33].map(y => `<circle cx="${x}" cy="${y}" r="2.7"/>`)).join('')}</g>`,
};
const hook = (node, kind, id) => { node.dataset.cu = kind; if (id) node.dataset.id = id; return node; };

export function openModel(spec, ctx = {}) {
  const sheet = openSheet({ name: spec.id, kicker: spec.kicker, title: spec.title, className: 'cu-cam eco-md', see: true }), { root, main, foot } = sheet, lens = openLens();
  const body = el('div', 'cam-body'), frame = el('div', 'cam-frame'), tray = el('div', 'md-tray'), touch = el('div', 'cam-touch'), note = el('span', 'cam-note', '示意'); let raf = 0, stage = null, live = true;
  document.body.classList.add('cu-camera'); body.append(root.querySelector('.cu-hint'), root.querySelector('.cu-said'), tray, foot); sheet.card.append(body); frame.append(el('i', 'cam-corners'), note); main.append(touch, frame);
  const watcher = new ResizeObserver(() => place()); watcher.observe(main);
  sheet.onClose(() => { live = false; cancelAnimationFrame(raf); watcher.disconnect(); lens.close(); stage?.dispose(); document.body.classList.remove('cu-camera'); });

  /* ---------- 鏡頭：繞著小山轉一點點 ---------- */
  const pose = makePose(), CORNERS = [[-3.35, -0.75, 2.15], [3.35, -0.75, 2.15], [-3.2, 2.1, -1.2], [3.2, 2.1, -2.2], [0, 2.4, -1.5]]; let turn = 0, goal = 0, box = [0, 0, 1, 1];
  function place() {
    const b = main.getBoundingClientRect(), w = Math.min(b.width, b.height * 1.5), h = Math.min(b.height, b.width / 0.95), cx = b.left + b.width / 2, cy = b.top + b.height / 2, unit = Math.max(w, h) / 400; if (w < 10 || h < 10) return;
    box = [cx - w / 2, cy - h / 2, w, h]; frame.style.cssText = `left:${box[0].toFixed(1)}px;top:${box[1].toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px`; lens.frame(box, cx, cy, unit); place.size = [w / 2 / unit, h / 2 / unit]; aim();
  }
  function aim() { const [hx, hy] = place.size || [200, 200], a = turn, r = 9.6; fit(pose, { at: [Math.sin(a) * r, 4.7, -0.5 + Math.cos(a) * r], points: CORNERS, into: [10, 14, 390, 386] }, hx, hy); lens.pose = pose; }
  let drag = null; touch.addEventListener('pointerdown', e => { drag = [e.clientX, goal]; try { touch.setPointerCapture(e.pointerId); } catch { /* 手指已經離開 */ } }); touch.addEventListener('pointermove', e => { if (drag) goal = clamp(drag[1] - (e.clientX - drag[0]) / 260, -0.62, 0.62); }); for (const t of ['pointerup', 'pointercancel']) touch.addEventListener(t, () => { drag = null; });
  root.addEventListener('keydown', e => { const d = { ArrowLeft: -0.2, ArrowRight: 0.2 }[e.key]; if (d) { e.preventDefault(); goal = clamp(goal + d, -0.62, 0.62); } });

  /* ---------- 三個辦法 ---------- */
  let put = null, night = 0, dark = false, run = null, chosen = null; const seen = new Set();
  const chips = spec.options.map(o => { const b = hook(el('button', 'md-chip'), 'pick', o.id); b.type = 'button'; b.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${ICON[o.id]}</svg>`; b.append(el('b', '', o.title)); b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', () => set(o)); tray.append(b); return b; });
  const say = (text, tone) => { sheet.say(text, tone); root.classList.toggle('mute', !text); };
  const lamp = hook(button(spec.dark, () => lights(true)), 'next'), pickIt = hook(button(spec.go, () => choose(), 'gold'), 'choose'), again = hook(button('再看一次', () => { for (const id of IDS) stage.run(id, 0); lights(true); }, 'plain'), 'again');
  function phase(name, hint, text, tone, ...buttons) { root.dataset.phase = name; sheet.setHint(hint || '\u00a0'); say(text, tone); foot.replaceChildren(...buttons); }
  const mark = () => chips.forEach((b, i) => { const o = spec.options[i]; b.classList.toggle('on', o === put); b.setAttribute('aria-pressed', String(o === put)); b.classList.toggle('seen', seen.has(o.id)); });
  function set(o) { if (chosen || !stage) return; stop(); dark = false; put = o; for (const id of IDS) { stage.install(id, id === o.id); stage.run(id, 0); } sfx('clop'); mark(); place(); phase('set', spec.hint, o.text, 'info', lamp); }
  /** 關燈，牠們就出門了。還沒放東西的時候，三隻一起走 */
  function lights(on) {
    if (!stage || chosen) return; if (!on) { dark = false; return; } dark = true; sfx('select'); const list = put ? [put.id] : IDS; let u = 0, still = 0; const hush = button('不要出聲……'); hush.disabled = true; phase('dark', '噓，牠們出門了。', put ? put.text : spec.ask, 'info', hush);
    run = dt => {
      if (calm()) { still += dt; const v = still < 1.6 ? 0.5 : 1; if (v !== u) { u = v; list.forEach(id => stage.run(id, u)); } if (still < 2.2) return; u = 1; }
      else { u = Math.min(1, u + dt / LENGTH); list.forEach(id => stage.run(id, u)); if (u < 1) return; }
      run = null; const good = !!put; if (good) seen.add(put.id); mark(); sfx(good ? 'chime' : 'blip'); phase('seen', !good ? '選一個辦法，放上去。' : seen.size < IDS.length ? '別的也可以放上去試試看。' : '三個都看過了，選一個先做。', good ? put.see : spec.first, good ? 'ok' : 'info', good ? pickIt : again); (good ? pickIt : chips[0]).focus({ preventScroll: true });
    };
  }
  const stop = () => { run = null; };
  function choose() { if (!put || chosen) return; chosen = put; dark = false; chips.forEach((b, i) => { b.disabled = true; b.hidden = spec.options[i] !== put; }); stamp(frame, '先做這個'); const end = hook(button(spec.doneLabel, () => sheet.finish({ pick: { id: spec.id, option: chosen.id } }), 'gold'), 'next'); phase('done', spec.done, chosen.after, 'ok', end); end.focus({ preventScroll: true }); }

  /* ---------- 每一幀 ---------- */
  let last = performance.now(), sun = [], base = [];
  function tick(now) {
    if (!live) return; const dt = clamp((now - last) / 1000, 0, 0.1); last = now; raf = requestAnimationFrame(tick); if (!stage) return;
    run?.(dt); const k = calm() ? 1 : 1 - Math.exp(-6 * dt); if (Math.abs(goal - turn) > 0.002) { turn += (goal - turn) * k; aim(); }
    const to = dark ? 1 : 0; if (Math.abs(to - night) > 0.004) { night += (to - night) * k; sun.forEach((l, i) => { l.intensity = base[i][0] * (1 - night * (l.isHemisphereLight ? 0.34 : 0.62)); l.color.copy(base[i][1]).lerp(base[i][2], night); }); }
  }
  phase('load', '小岳把小山搬過來了。', '');
  getScene('eco-hill').then(async def => {
    if (!live) return; const made = makeStage(def); if (!live) { made.dispose(); return; } made.look('main'); place(); sun = made.scene.children.filter(o => o.isLight); base = sun.map(l => [l.intensity, l.color.clone(), l.color.clone().set('#8ea6ea')]);
    stage = made; await lens.load(made, pose); if (!live) return; lens.part = 1; lens.crop = true; place(); phase('set', spec.hint, spec.ask, 'info', lamp); lamp.focus({ preventScroll: true });
  }).catch(error => { console.warn('[culture] 紙箱小山', error); sheet.close(); });
  raf = requestAnimationFrame(tick);
  return sheet.result;
}
