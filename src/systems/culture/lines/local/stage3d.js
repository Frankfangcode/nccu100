/**
 * 在遊戲畫面上開一個 3D 小舞台：外框、機身借時光相機的（ui/culture/camera.css），3D 用同一支鏡頭（ui/culture/lens.js），不另外開畫布。
 * 挑扁擔 carry.js、做茶泡茶 hands.js 共用。
 *
 *   const box = openBox(spec, '場景代號');            場景載好之前 box.stage 是 null
 *   box.ready.then(stage => { … })                   載好了；中途關掉就不會來
 *   box.shoot({ at, points, into, snap })            鏡頭：從 at 看，points 都要放得下。snap 不寫就慢慢移過去
 *   box.each(dt => { … })                            每一幀
 *   box.point(e)                                     手指在外框裡的位置 [-1～1, -1～1]
 *   box.phase('do', 說明, 說的話, 語氣, 按鈕…)
 */
import '../../../../ui/culture/camera.css';
import './hands.css';
import { getScene, makeStage } from '../../../../world/past/index.js';
import { calm, el, openSheet } from '../../../../ui/culture/shell.js';
import { fit, glide, makePose } from '../../../../ui/culture/camera-fit.js';
import { openLens } from '../../../../ui/culture/lens.js';

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const hook = (node, kind, id) => { node.dataset.cu = kind; if (id) node.dataset.id = id; return node; };

export function openBox(spec, scene, className = '') {
  const sheet = openSheet({ name: spec.id, kicker: spec.kicker, title: spec.title, className: `cu-cam lc ${className}`.trim(), see: true }), { root, main, foot } = sheet, lens = openLens();
  const body = el('div', 'cam-body'), frame = el('div', 'cam-frame'), extra = el('div', 'lc-extra'), touch = el('div', 'cam-touch'); let raf = 0, live = true, rect = [0, 0, 1, 1], half = [200, 200], want = null, last = performance.now(); const jobs = [];
  document.body.classList.add('cu-camera'); body.append(root.querySelector('.cu-hint'), root.querySelector('.cu-said'), extra, foot); sheet.card.append(body); frame.append(el('i', 'cam-corners'), el('span', 'cam-note', '示意')); main.append(touch, frame);
  const pose = makePose(), from = makePose(), to = makePose();
  const box = {
    sheet, root, frame, foot, extra, touch, stage: null, get live() { return live; }, each: fn => jobs.push(fn),
    shoot(v) { want = v; aim(!!v.snap); },
    point: e => [clamp((e.clientX - rect[0] - rect[2] / 2) / (rect[2] / 2), -1, 1), clamp((e.clientY - rect[1] - rect[3] / 2) / (rect[3] / 2), -1, 1)],
    phase(name, hint, text, tone, ...buttons) { root.dataset.phase = name; sheet.setHint(hint || '\u00a0'); sheet.say(text || '', tone); foot.replaceChildren(...buttons); },
  };
  function aim(snap) { if (!want) return; fit(to, { into: [14, 14, 386, 376], ...want }, ...half); if (snap || calm()) { glide(pose, to, to, 0); lens.pose = pose; } }
  function place() {
    const b = main.getBoundingClientRect(); if (b.width < 10 || b.height < 10) return; const w = Math.min(b.width, b.height * 1.5), h = Math.min(b.height, b.width / 0.8), cx = b.left + b.width / 2, cy = b.top + b.height / 2, unit = Math.max(w, h) / 400;
    rect = [cx - w / 2, cy - h / 2, w, h]; half = [w / 2 / unit, h / 2 / unit]; frame.style.cssText = `left:${rect[0].toFixed(1)}px;top:${rect[1].toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px`; lens.frame(rect, cx, cy, unit); aim(true);
  }
  const watcher = new ResizeObserver(place); watcher.observe(main);
  sheet.onClose(() => { live = false; cancelAnimationFrame(raf); watcher.disconnect(); lens.close(); box.stage?.dispose(); document.body.classList.remove('cu-camera'); });
  function tick(now) {
    if (!live) return; raf = requestAnimationFrame(tick); const dt = clamp((now - last) / 1000, 0, 0.1); last = now; if (!box.stage) return; for (const fn of jobs) fn(dt); if (calm()) box.stage.update?.(1.4, 1);   // 減少動態時鏡頭不會自己叫 update，這裡直接跳到結果
    if (want && !calm()) { glide(from, pose, to, 1 - Math.exp(-(want.quick || 5) * dt)); glide(pose, from, from, 0); lens.pose = pose; }
  }
  box.ready = getScene(scene).then(async def => {
    if (!live) return new Promise(() => {}); const made = makeStage(def); if (!live) { made.dispose(); return new Promise(() => {}); } box.stage = made; return made;
  });
  /** 舞台準備好了，開始畫 */
  box.show = async () => { place(); aim(true); await lens.load(box.stage, pose); if (!live) return; lens.part = 1; lens.crop = true; place(); };
  box.ready.catch(error => { console.warn('[culture] 木柵', error); sheet.close(); });
  raf = requestAnimationFrame(tick); return box;
}
