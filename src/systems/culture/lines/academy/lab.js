/**
 * 岔路口實驗：在真的草地上，一次改一樣東西，看八個同學走哪一條。先看平常的樣子，再改兩樣就可以記下來（三樣都試也行）。
 *
 * activities 的一筆（type: "academy-lab"）：
 *   base       平常的樣子 { name, way, say }；tests 可以改的東西 { id, name, way, say }
 *              way 是八個人各走哪一條：g 草地、p 步道。say 是看完的發現
 *   need       至少要試幾樣；start、pick、ask、right、wrong 是各個時候的說明
 * 不限時，猜錯照樣往下。跑的時候可以按「快一點」。減少動態時不走路，直接站在各自的路上。
 * 測試掛勾：data-cu="next" 是往下的按鈕，"pick" 是選項；根元素的 data-phase 是 ready、run、choose、guess、done。
 */
import * as THREE from 'three';
import './lab.css';
import { state } from '../../../../core/state.js';
import { camera, scene } from '../../../../core/engine.js';
import { player, shadowBlob } from '../../../../actors/player.js';
import { button, calm, el, openSheet, sfx } from '../../../../ui/culture/shell.js';
import { hook, sparkle } from '../../../../ui/culture/desk.js';
import { dice, mold, ribbon } from '../../../../world/past/bits.js';
import { propNode } from '../../sets.js';
import { CHI, DOOR, PEOPLE, makeCrowd, route } from './crowd.js';
import { LINE, ORIGIN, on } from './trail.js';

const GRASS = route([...DOOR, ...LINE, [21, -1.4]]), PAVED = route([...DOOR, [-19.5, 6], [-19.4, 12], [-19.4, 27]]);
const SPEED = 5, GAP = 0.52, FORK = 8.6, END = 25;   // 一秒走幾公尺、隔幾秒出來一個、走到哪裡算選好了、走到哪裡就看不到
/** 鏡頭（以草地中間為原點）：岔路口在中間，步道往遠處，小路往前面。直式、電腦、橫拿的手機 */
const VIEW = { port: [-5.4, 19, -13.4, -15.6, 0, 2.2], wide: [-6.4, 13.4, -11.6, -15.4, 0, 1.2], land: [-9.4, 13, -12.2, -19.2, 0, 0.6] };
const away = { x: 0, z: 0, turn: 0 };

/** 改掉的那一樣東西 */
const CHANGE = {
  cover: h => { const l = LINE.slice(0, 40); h.ground(() => { ribbon(h, l, [-1.15, 0.055], [1.15, 0.055], '!#7f9c4a'); for (let i = 1; i < l.length; i += 3) { const p = on(i / LINE.length); h.flat(p.x, 0.06, p.z, 2.24, 0.06, '!#5f7a38', p.turn); } }); const e = on(0.76); h.cyl(e.x + 0.5, 0.36, e.z, 0.36, 0.36, 2.3, '#7f9c4a', 0.03, 12, e.turn - Math.PI / 2 + Math.PI / 2, Math.PI / 2, 0); h.cyl(e.x + 0.5, 0.36, e.z, 0.17, 0.17, 2.36, '#8a6a42', 0, 9, e.turn, Math.PI / 2, 0); },
  rain: h => { h.ground(() => ribbon(h, LINE, [-0.62, 0.05], [0.62, 0.05], '!#7a5f3f')); const R = dice(8); for (let i = 0; i < 11; i++) { const p = on(0.02 + i * 0.075), s = 0.5 + R() * 0.45; h.lathe(p.x, 0.062, p.z + (R() - 0.5) * 0.5, [[0, -0.01], [s, -0.01], [s * 0.97, 0.01], [0, 0.01]], '#8fbccb', 0, 11, false, R() * 3, 0, 0, 1.25, 1, 0.8); } },
  lead: () => {},
};

export function openLab(spec) {
  const sheet = openSheet({ name: spec.id, kicker: spec.kicker, title: spec.title, className: 'cu-lab', see: true }), { root, foot, main } = sheet;
  const crowd = makeCrowd(), usual = propNode('academy-crowd'); crowd.root.position.set(ORIGIN.x, 0, ORIGIN.z); scene.add(crowd.root); if (usual) usual.visible = false;   // 平常走來走去的先收起來
  const was = { view: state.viewCam ?? null, hero: player.visible, blob: shadowBlob.visible }, cam = state.viewCam = [camera.position.x, camera.position.y, camera.position.z, ORIGIN.x - 15, 0, ORIGIN.z], from = [...cam];
  let raf = 0, clock = 0, rate = 1, run = null, last = performance.now(), began = last, prop = null; clear(); player.visible = false; shadowBlob.visible = false; document.body.classList.add('cu-lab-on');
  sheet.onClose(() => { cancelAnimationFrame(raf); document.body.classList.remove('cu-lab-on'); state.viewCam = was.view; player.visible = was.hero; shadowBlob.visible = was.blob; change(null); scene.remove(crowd.root); crowd.dispose(); if (usual) usual.visible = true; });

  /* ---------- 畫面 ---------- */
  const top = el('div', 'lb-top'), paper = el('div', 'lb-sheet'), rows = el('div', 'lb-rows'), log = el('div', 'lb-log'), rain = el('i', 'lb-rain');
  const row = (name, cls) => { const r = el('div', `lb-row ${cls}`), pips = el('div', 'lb-pips'), n = el('strong', '', '0'); for (let i = 0; i < PEOPLE; i++) pips.append(el('i')); r.append(el('b', '', name), pips, n); rows.append(r); return { set(v) { n.textContent = v; [...pips.children].forEach((p, i) => p.classList.toggle('on', i < v)); r.setAttribute('aria-label', `${name} ${v} 個人`); } }; };
  const G = row('小路', 'grass'), P = row('步道', 'paved'); G.set(0); P.set(0);
  top.append(sheet.head); main.append(rows); paper.append(root.querySelector('.cu-hint'), main, root.querySelector('.cu-said'), foot); sheet.card.append(rain, top, log, paper);
  const phase = (name, hint, ...list) => { root.dataset.phase = name; sheet.setHint(hint); foot.replaceChildren(...list); list.find(b => b.classList.contains('gold'))?.focus({ preventScroll: true }); if (!list.some(b => b === document.activeElement)) list[0]?.focus({ preventScroll: true }); };

  /* ---------- 八個人 ---------- */
  function clear() { for (let i = 0; i <= CHI; i++) crowd.put(i, away, 0, 0); }
  function change(id) { if (prop) { scene.remove(prop); prop.traverse(o => o.geometry?.dispose()); prop = null; } rain.classList.toggle('on', id === 'rain'); if (!id) return; prop = mold(CHANGE[id]); prop.position.set(ORIGIN.x, 0, ORIGIN.z); scene.add(prop); }
  /** 讓八個人走一次；lead 是小遲先跑 */
  const walk = (way, lead) => new Promise(done => {
    const total = END / SPEED + (PEOPLE - 1) * GAP + (lead ? 0.9 : 0); G.set(0); P.set(0); clock = 0; rate = 1; let seen = 0;
    const draw = t => {
      let g = 0, p = 0;
      for (let i = 0; i <= CHI; i++) {
        if (i === CHI && !lead) { crowd.put(i, away, 0, 0); continue; }
        const r = i === CHI || way[i] === 'g' ? GRASS : PAVED, s = (t - (i === CHI ? 0 : i * GAP + (lead ? 0.9 : 0))) * SPEED; if (i < PEOPLE && s > FORK) { if (r === GRASS) g++; else p++; }
        if (s <= 0 || s >= END) crowd.put(i, away, 0, 0); else { const at = r.at(s); if (i % 3 === 1) at.z += 0.3; crowd.put(i, at, s, Math.min(1, s * 1.3, (END - s) * 1.2)); }
      }
      if (g + p !== seen) { seen = g + p; G.set(g); P.set(p); if (t < total) sfx('blip'); }
    };
    run = { draw, total, done }; if (calm()) { draw(total); run = null; way.split('').forEach((w, i) => crowd.put(i, (w === 'g' ? GRASS : PAVED).at(9.4 + i * 1.7), 0.3 + i, 1)); if (lead) crowd.put(CHI, GRASS.at(24), 0.4, 1); done(); }
  });
  const frame = now => {
    raf = requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const land = innerWidth > innerHeight, v = land ? (innerHeight <= 520 ? VIEW.land : VIEW.wide) : VIEW.port, k = calm() ? 1 : Math.min(1, (now - began) / 700), e = k * k * (3 - 2 * k); for (let i = 0; i < 6; i++) { const to = v[i] + (i % 3 === 0 ? ORIGIN.x : i % 3 === 2 ? ORIGIN.z : 0); cam[i] = from[i] + (to - from[i]) * e; }
    if (run) { clock += dt * rate; run.draw(clock); if (clock >= run.total) { const { done } = run; run = null; done(); } }
  };
  raf = requestAnimationFrame(frame);

  /* ---------- 流程 ---------- */
  const count = way => [...way].filter(w => w === 'g').length, before = count(spec.base.way), tried = new Set();
  const fast = () => { const b = button('快一點', () => { rate = rate > 1 ? 1 : 2.6; b.textContent = rate > 1 ? '慢慢看' : '快一點'; }, 'plain'); return hook(b, 'speed'); };
  async function test(t) { phase('run', t === spec.base ? spec.watch : `${t.name}，看看有幾個人走小路`, fast()); await walk(t.way, t.id === 'lead'); if (!sheet.live) return; log.append(el('span', '', `${t.name}　${count(t.way)}`)); sfx('chime'); }
  async function begin() { sheet.say(''); await test(spec.base); if (!sheet.live) return; sheet.say(spec.base.say, 'ok'); choose(); }
  function choose() {
    const left = spec.tests.filter(t => !tried.has(t.id)).map(t => hook(button(t.name, () => guess(t), 'plain'), 'pick', t.id)), enough = tried.size >= spec.need;
    if (enough) left.push(hook(button(spec.doneLabel, () => { sfx('gem'); sheet.finish({}); }, 'gold'), 'next'));
    phase(enough ? 'done' : 'choose', enough ? spec.done : spec.pick, ...left); if (enough) sparkle(log, 8);
  }
  function guess(t) { sfx('select'); change(t.id); clear(); G.set(0); P.set(0); sheet.say(spec.ask); const go = more => async () => { sfx('select'); tried.add(t.id); sheet.say(''); await test(t); if (!sheet.live) return; sheet.say(`${more === count(t.way) > before ? spec.right : spec.wrong}${t.say}`, 'ok'); choose(); }; phase('guess', t.tell, hook(button('變多', go(true)), 'pick', 'more'), hook(button('變少', go(false)), 'pick', 'less')); }
  phase('ready', spec.hint, hook(button(spec.start, begin), 'next')); return sheet.result;
}
