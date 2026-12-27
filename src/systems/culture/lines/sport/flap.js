/**
 * 一起拍翅膀：雄鷹站在司令台屋頂上，跟著圈圈陪牠拍，拍順了就飛下來。3D 是真的校園，這裡只管節奏、鏡頭和牠的動作。
 *
 * activities 的一筆（type: "flap"）：
 *   beats       要拍對幾下；says 每拍對一下說的話，照順序；miss 沒對到時的提示；easy 圈圈停下來等人時的說明
 *   jump、land  { hint, say, label }：站到邊邊、伸腳降落。都是等玩家按，不限時
 * 沒有失敗：按早按晚只是再等下一圈，錯兩次之後圈圈會停在翅膀的大小等人按。減少動態時圈圈不動，按了就算。
 * 操作：點大按鈕，或空白鍵、Enter。data-cu="next" 是大按鈕；根元素的 data-phase 是 beat、jump、fly、land、done，data-ready="1" 是按下去會算對的時候（測試用）。
 */
import './flap.css';
import { state } from '../../../../core/state.js';
import { camera, scene } from '../../../../core/engine.js';
import { pos } from '../../../../core/gameplay.js';
import { button, calm, el, openSheet, sfx } from '../../../../ui/culture/shell.js';
import { hook, sparkle } from '../../../../ui/culture/desk.js';
import { propNode } from '../../sets.js';
import { standing } from './eagle.js';
import { LANDING, ROOF } from './props.js';

const PERIOD = 1700, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);
const EDGE = { x: 62.11, y: 11.2, z: -116.89 };   // 屋簷的正上方
const WING = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M7 47C5 26 20 9 57 7c-1 8-5 13-12 16 6 0 9 1 10 3-4 8-11 11-18 11 5 1 7 2 8 4-6 9-16 12-24 11C14 56 8 53 7 47Z" fill="#9b623a" stroke="#2A2C4A" stroke-width="4" stroke-linejoin="round"/><path d="M57 7c-1 8-5 13-12 16l-3-9ZM55 26c-4 8-11 11-18 11l2-9ZM45 41c-6 9-16 12-24 11l6-9Z" fill="#ffd25e" stroke="#2A2C4A" stroke-width="3" stroke-linejoin="round"/></svg>';

export function openFlap(spec) {
  const sheet = openSheet({ name: spec.id, kicker: spec.kicker, title: spec.title, hint: spec.hint, className: 'cu-flap', see: true }), { root, foot, main } = sheet;

  /* ---------- 主角：屋頂上的那一隻。萬一不在，就自己放一隻 ---------- */
  const placed = propNode('sport-roof-eagle'), bird = placed || standing('stand'); if (!placed) scene.add(bird);
  const { e } = bird.userData, was = [bird.position.clone(), bird.rotation.y, bird.visible]; bird.userData.held = true; bird.visible = true; bird.position.set(ROOF.x, ROOF.y, ROOF.z); bird.rotation.y = ROOF.face;
  const view = state.viewCam ?? null, cam = state.viewCam = [camera.position.x, camera.position.y, camera.position.z, ROOF.x, ROOF.y + 1, ROOF.z]; document.body.classList.add('cu-flapping'); let raf = 0;
  sheet.onClose(() => {
    cancelAnimationFrame(raf); document.body.classList.remove('cu-flapping'); state.viewCam = view; bird.userData.held = false;
    bird.position.copy(was[0]); bird.rotation.y = was[1]; bird.visible = was[2]; e.pose(bird.userData.name); if (!placed) scene.remove(bird);
  });

  /* ---------- 畫面 ---------- */
  const top = el('div', 'fl-top'), pips = el('div', 'fl-pips'), pad = el('div', 'fl-pad'), ring = el('i', 'fl-ring'), big = hook(button('', press, 'gold'), 'next'), word = el('b', '', '拍！');
  big.classList.add('fl-big'); big.innerHTML = WING; big.append(word); pad.append(ring, big); top.append(sheet.head, root.querySelector('.cu-hint')); sheet.card.prepend(top); main.append(pips); foot.append(pad);
  const marks = Array.from({ length: spec.beats }, () => { const n = el('i'); n.innerHTML = WING; pips.append(n); return n; }); pips.setAttribute('role', 'img');
  const stage = (name, o = {}) => { phase = root.dataset.phase = name; if (o.hint) sheet.setHint(o.hint); if (o.say) sheet.say(o.say, 'ok'); if (o.label) { word.textContent = o.label; big.classList.add('wide'); } };
  const count = () => pips.setAttribute('aria-label', `拍對 ${good} 下，總共 ${spec.beats} 下`);

  /* ---------- 節奏 ---------- */
  let phase = 'beat', good = 0, wrong = 0, clock = 0, hop = -1, wob = -1, tween = null, sent = false, wait = false, last = performance.now(), t = 0;
  const easy = () => calm() || wrong >= 2;
  /** 0 剛開始，1 圈圈剛好跟翅膀一樣大 */
  const beat = () => clock / PERIOD, ready = () => easy() ? beat() >= 0.999 : Math.abs(beat() - 1) * PERIOD < 330 + wrong * 60;
  function press() {
    if (phase === 'beat') {
      if (hop >= 0) return;
      if (!ready()) { wrong++; wob = 0; sfx('miss'); sheet.say(easy() ? spec.easy : spec.miss[(wrong - 1) % spec.miss.length], 'no'); clock = Math.min(clock, PERIOD * 0.55); return; }
      sheet.say(spec.says[good] || '', 'ok'); marks[good].classList.add('on'); good++; count(); sfx(good === spec.beats ? 'gem' : 'grab'); sparkle(big, 7); hop = 0; clock = calm() ? PERIOD : 0; return;
    }
    if (wait) { const go = wait; wait = false; go(); }
  }
  /** 等玩家按一下，多久都行 */
  const ask = (name, o) => new Promise(done => { stage(name, o); big.disabled = false; pad.classList.add('call'); wait = () => { pad.classList.remove('call'); done(); }; big.focus({ preventScroll: true }); });
  /** 花 ms 毫秒做一段動作；減少動態時直接到最後 */
  const move = (ms, fn) => new Promise(done => { if (calm()) { fn(1); done(); return; } tween = { ms, fn, done, at: 0 }; });

  /* ---------- 鏡頭：直拿時人往上放，橫拿時往左放，不被按鈕蓋住 ---------- */
  function shoot(x, y, z, yaw, far, up, snap = 1) {
    const wide = innerWidth > innerHeight, k = wide ? 1 : clamp(0.62 / (innerWidth / innerHeight), 1, 1.55), d = far * k, side = wide && innerHeight < 520 ? d * 0.2 : 0;
    const to = [x + Math.sin(yaw) * d, y + up, z + Math.cos(yaw) * d, x + Math.cos(yaw) * side, y - (wide ? 0.25 : 0.14 * d), z - Math.sin(yaw) * side]; for (let i = 0; i < 6; i++) cam[i] = mix(cam[i], to[i], snap);
  }

  /* ---------- 每一幀 ---------- */
  const at = { x: ROOF.x, y: ROOF.y, z: ROOF.z, face: ROOF.face }; let act = null;
  function frame(now) {
    raf = requestAnimationFrame(frame); const dt = clamp(now - last, 0, 100); last = now; t += dt / 1000;
    if (tween) { tween.at += dt; const k = Math.min(1, tween.at / tween.ms), { fn, done } = tween; if (k >= 1) tween = null; fn(k); if (k >= 1) done(); }
    if (phase === 'beat') {
      if (hop < 0) clock = easy() ? Math.min(PERIOD, clock + dt) : clock + dt < PERIOD * 1.3 ? clock + dt : 0;
      const b = beat(), size = calm() ? 1 : 1 + Math.max(-0.25, 1 - b) * 1.05; ring.style.transform = `scale(${size.toFixed(3)})`; ring.style.opacity = hop >= 0 ? 0 : clamp(b * 3, 0, 1); root.dataset.ready = hop < 0 && ready() ? '1' : '';
      pad.classList.toggle('now', hop < 0 && ready());
      e.pose('stand'); let lift = 0;
      if (hop >= 0) { hop += calm() ? 1 : dt / 820; const u = Math.min(1, hop), s = Math.sin(u * Math.PI); lift = s * (0.22 + good * 0.13); e.wings(1.4 + Math.sin(u * 22) * 0.95); e.head.rotation.x = -0.2 * s; e.legL.rotation.x = e.legR.rotation.x = 0.5 * s; if (hop >= 1) { hop = -1; if (good >= spec.beats) finale(); } }
      else { const u = clamp(b, 0, 1); e.wings(0.2 + ease(u) * 2.2); e.body.scale.set(1 + u * 0.03, 1 - u * 0.05, 1 + u * 0.03); e.blink((t % 3.1) < 0.13); if (good < 3) e.head.rotation.set(0.16, Math.sin(t * 1.3) * 0.12, 0); }   // 圈圈縮小的時候，翅膀慢慢舉起來
      if (wob >= 0) { wob += dt / 620; e.sway.rotation.z = Math.sin(wob * 18) * 0.16 * (1 - Math.min(1, wob)); e.blink(true); if (wob >= 1) wob = -1; }
      at.y = ROOF.y + lift; shoot(at.x, ROOF.y + 1.15 + lift * 0.5, at.z, ROOF.face + 0.32, 5.4, 0.9, calm() ? 1 : 1 - Math.exp(-dt / 180));
    } else act?.(t, dt);
    bird.position.set(at.x, at.y, at.z); bird.rotation.y = at.face;
  }
  /** 站到邊邊 → 飛 → 伸腳 → 噗 */
  async function finale() {
    root.dataset.ready = ''; pad.classList.remove('now'); ring.style.opacity = 0; pips.classList.add('gone'); big.disabled = true; phase = 'walk';
    act = tt => { e.live(tt, 'stand'); shoot(at.x, at.y + 1.1, at.z, ROOF.face + 0.5, 6.2, 1.3, calm() ? 1 : 0.06); };
    await move(900, k => { at.x = mix(ROOF.x, EDGE.x, k); at.z = mix(ROOF.z, EDGE.z, k); at.y = mix(ROOF.y, EDGE.y, clamp(k * 1.6, 0, 1)) + Math.abs(Math.sin(k * 9)) * 0.09; });
    await ask('jump', spec.jump);
    if (!sheet.live) return; big.disabled = true; stage('fly', { say: spec.land.say }); sfx('whoosh');
    // 飛的時候鏡頭在地上，跟主角一起抬頭看
    const eye = [mix(pos.x, LANDING.x, 0.6) + 6.2, 1.9, mix(pos.z, LANDING.z, 0.6) - 4.4]; let fast = 1;
    act = tt => { e.pose('fly'); e.sway.rotation.x = 0.3; e.wings(1.6 + Math.sin(tt * (fast ? 13 : 19)) * 0.8); const s = calm() ? 1 : 0.09, l = [at.x, at.y + 0.6, at.z]; for (let i = 0; i < 3; i++) { cam[i] = mix(cam[i], eye[i], s); cam[i + 3] = mix(cam[i + 3], l[i], calm() ? 1 : 0.2); } };
    await move(3400, k => { const q = ease(k), h = Math.sin(k * Math.PI) * 1.9; at.x = mix(EDGE.x, LANDING.x, q) + Math.sin(k * 7) * 0.5 * (1 - k); at.z = mix(EDGE.z, LANDING.z, q); at.y = mix(EDGE.y, 1.35, q) + h; at.face = mix(ROOF.face, LANDING.face, q); });
    fast = 0; if (!sheet.live) return; await ask('land', { hint: spec.land.hint, label: spec.land.label });
    if (!sheet.live) return; big.disabled = true; phase = 'drop';
    await move(300, k => { at.y = mix(1.35, LANDING.y, k * k); }); sfx('land'); sfx('hit'); sparkle(big, 14); sheet.say(spec.done, 'ok'); sheet.setHint('\u00a0');
    act = tt => { e.pose('flop'); e.blink((tt % 2) < 1.2); e.wings(1.62 + Math.sin(tt * 3) * 0.05); shoot(at.x, 0.7, at.z, at.face - 0.5, 4.6, 1.5, calm() ? 1 : 0.08); };
    await move(900, () => {}); if (!sheet.live) return;
    await ask('done', { label: spec.doneLabel }); if (sent || !sheet.live) return; sent = true; sheet.finish({});
  }
  // 大按鈕以外的地方也可以按空白鍵、Enter
  root.addEventListener('keydown', ev => { if ((ev.key === ' ' || ev.key === 'Enter') && !ev.target.closest('button')) { ev.preventDefault(); if (!ev.repeat && !big.disabled) press(); } });
  big.addEventListener('keydown', ev => { if (ev.repeat && (ev.key === ' ' || ev.key === 'Enter')) ev.preventDefault(); });
  count(); stage('beat'); if (calm()) clock = PERIOD; big.focus({ preventScroll: true }); raf = requestAnimationFrame(frame); return sheet.result;
}
