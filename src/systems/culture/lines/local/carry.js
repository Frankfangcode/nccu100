/**
 * 挑扁擔進城：人自己往前走，路會晃。往左歪就按右邊，往右歪就按左邊。歪過頭會掉幾片茶葉，後面就多跟一隻雞，不會失敗。
 *
 * activities 的一筆（type: "local-carry"）：
 *   legs   [{ at: 0～1, name 這一段的名字, say }]；start、go 出發前的話和按鈕
 *   spill  第一次、第二次……掉茶葉時說的；after 走完時說的，照後面跟了幾隻雞（0 隻、1 隻……）
 *   easy、step  減少動態時：不會晃，按一下走一段
 * 操作：畫面左右兩個大按鈕、點畫面的左半邊右半邊、鍵盤左右鍵。
 * 測試掛勾：data-cu="pick" data-id="left｜right"，"next" 出發、走一段、放下扁擔。根元素 data-phase：load、ready、walk、done；data-hens 幾隻雞。
 */
import { button, calm, el, sfx, stamp } from '../../../../ui/culture/shell.js';
import { sunTo } from '../../../../world/past/bits.js';
import { clamp, hook, openBox } from './stage3d.js';

const LENGTH = 23, LIMIT = 0.56, WARN = 0.2;   // 走完要幾秒；歪到幾弧度會掉茶葉；幾弧度開始提醒

export function openCarry(spec) {
  const box = openBox(spec, 'local-road', 'lc-carry'), { sheet, root, frame, touch } = box; let s = 0, tilt = 0, v = 0, hens = 0, walking = false, leg = -1, age = 0, over = false, target = 0, lit = 1e9;
  const name = el('div', 'lc-name'), road = el('div', 'lc-road'), done = el('i'), dot = el('b'); road.setAttribute('aria-hidden', 'true'); road.append(done, dot); frame.append(name, road);
  const push = [['left', '◀ 左邊', -1], ['right', '右邊 ▶', 1]].map(([id, text, d]) => { const b = hook(button(text, null, 'plain'), 'pick', id); b.classList.add('lc-push'); b.addEventListener('pointerdown', e => { e.preventDefault(); shove(d); }); b.addEventListener('click', e => { if (!e.detail) shove(d); }); return b; });
  function shove(d) { if (!walking || calm()) return; v += d * 0.45; tilt += d * 0.03; sfx('blip'); }
  touch.addEventListener('pointerdown', e => shove(box.point(e)[0] < 0 ? -1 : 1));
  root.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); shove(d); } });

  const eye = () => { const [, y, z] = box.stage.spot(); return { at: [1.15, y + 2.75, z + 5.2], points: [[-1.75, y + 0.05, z + 0.4], [1.75, y + 0.05, z + 0.4], [-1.5, y + 2.0, z - 1.2], [1.5, y + 2.0, z - 1.2]], into: [40, 110, 360, 330], quick: 7 }; };
  const show = () => { const { stage } = box; stage.go(s); const [, , z] = stage.spot(); if (Math.abs(z - lit) > 4) { lit = z; sunTo(stage, 0, z - 6); } stage.sway(tilt); stage.hens(hens); done.style.transform = `scaleX(${s})`; dot.style.left = `${s * 100}%`; };
  function legs() { const i = spec.legs.findLastIndex(l => s >= l.at); if (i === leg || i < 0) return; leg = i; name.textContent = spec.legs[i].name; if (i) sfx('chime'); sheet.say(spec.legs[i].say, 'info'); }
  function start() { walking = true; sfx('select'); if (calm()) { box.phase('walk', spec.easy, spec.legs[0].say, 'info', stepOn); stepOn.focus({ preventScroll: true }); } else box.phase('walk', spec.hint, spec.legs[0].say, 'info', ...push); }
  const stepOn = hook(button(spec.step, () => { target = Math.min(1, target + 1 / 3 + 0.001); sfx('step'); }), 'next');
  function finish() {
    if (over) return; over = true; walking = false; tilt = 0; v = 0; show(); box.stage.happy(); sfx('win'); stamp(frame, '茶葉送到');
    const end = hook(button(spec.doneLabel, () => sheet.finish({}), 'gold'), 'next'); box.phase('done', spec.done, spec.after[Math.min(hens, spec.after.length - 1)], 'ok', end); end.focus({ preventScroll: true });
  }
  box.each(dt => {
    if (walking) {
      age += dt;
      if (calm()) s = target; else {
        // 這四個數字用反應時間 0.25 到 1 秒的人算過：反應快的不會掉，慢的掉一兩次，完全不扶掉五次。走得越遠晃得越大；船上晃得慢、街上晃得快。扶正了就穩一下
        const p = s < spec.legs[1].at ? 0.9 : s < spec.legs[2].at ? 1.25 : 1.15, f = s < spec.legs[1].at ? 1.25 : s < spec.legs[2].at ? 0.85 : 1.6, calmStart = clamp((age - 0.8) / 2);
        const wind = (Math.sin(age * f + 0.6) + 0.55 * Math.sin(age * f * 2.17 + 2)) * p * calmStart; v += (wind * 0.7 + tilt - v * 2) * dt; tilt += v * dt; s = Math.min(1, s + dt / LENGTH * (1 - clamp(Math.abs(tilt) - WARN, 0, 0.3) * 1.2));
        if (Math.abs(tilt) > LIMIT) { tilt = Math.sign(tilt) * LIMIT; box.stage.sway(tilt); box.stage.drop(); hens = Math.min(4, hens + 1); root.dataset.hens = hens; tilt *= 0.25; v = 0; sfx('sand'); sheet.say(spec.spill[Math.min(hens, spec.spill.length) - 1], 'no'); }
        push[0].classList.toggle('now', tilt > WARN); push[1].classList.toggle('now', tilt < -WARN);
      }
      legs(); if (s >= 1) finish();
    }
    show(); box.shoot(eye());
  });
  box.phase('load', spec.hint, '');
  box.ready.then(async stage => { stage.go(0); stage.update?.(0, 0); box.shoot({ ...eye(), snap: true }); await box.show(); if (!box.live) return; const go = hook(button(spec.go, start), 'next'); box.phase('ready', calm() ? spec.easy : spec.hint, spec.start, 'info', go); go.focus({ preventScroll: true }); });
  return sheet.result;
}
