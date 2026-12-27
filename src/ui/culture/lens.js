/**
 * 時光鏡頭：在正在顯示的 3D 畫面裡，把取景框一刀切開，左邊是現在的校園、右邊是以前的 3D 世界。
 *
 *   const lens = openLens();
 *   await lens.load(stage, 姿勢)      先畫一次看不見的，把模型和影子送進顯示卡，之後滑動才不會頓
 *   lens.frame(框, 軸心x, 軸心y, 一格幾px)   取景框在畫面上的位置（CSS px）。座標說明在 camera-fit.js
 *   lens.crop = true                  從此只畫取景框裡面，外圍停在最後一張（上面蓋著暗色）
 *   lens.part = 0～1                  露出多少「以前」；lens.pose 以前那一邊的姿勢
 *   lens.broken                       「以前」丟錯了，已經改成只畫現在的校園；玩法看到這個就跳過去，讓玩家照樣走完。
 *                                     每一幀由玩法自己叫的場景函式，出錯時用 lens.fail(錯誤) 告訴它
 *   lens.close()                      全部還原
 *
 * 開著的時候，路人頭上的名牌和對話泡泡不入鏡。
 * 不改 core 和 render：掛在目前場景的 onBeforeRender／onAfterRender。
 *   前：把畫布的可畫範圍縮到「現在」那一塊，鏡頭也只留那一塊，框外的東西連送都不用送。
 *   後：同一張畫布、右邊那一塊，再畫「以前」。之後遊戲照常做柔光和調色，所以兩邊的色調一定一樣。
 * 整個滑過去之後，現在的校園就完全不畫。拿不到 WebGL2 時遊戲是直接畫到螢幕，框外沒有上一張可以留，所以現在那一邊照常整張畫。
 */
import * as THREE from 'three';
import { camera, renderer } from '../../core/engine.js';
import { activeScene } from '../../core/rooms.js';
import { resetQualityMeasurement } from '../../render/post.js';
import { skyU, sun } from '../../world/environment/sky.js';
import { slice } from './camera-fit.js';
import { calm } from './shell.js';

const NEAR = 0.1, FAR = 1200, SHADOW_EVERY = 6;   // 滑動時校園的影子每六幀才重畫一次
const size = new THREE.Vector2(), box = new THREE.Vector4(), keep = new THREE.Matrix4(), cut = new THREE.Matrix4(), aim = new THREE.Vector3();

/** 限制畫布上能畫的範圍。b 是從左下角算的 [x, y, 寬, 高]（像素），不給就是整張 */
function region(target, b, view = b) {
  if (target) {
    const all = [0, 0, target.width, target.height]; target.viewport.set(...(view || all)); target.scissor.set(...(b || all)); target.scissorTest = !!b; renderer.setRenderTarget(target); return;
  }
  if (!b) { renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.setScissor(0, 0, innerWidth, innerHeight); renderer.setScissorTest(false); return; }
  const k = renderer.getPixelRatio(), css = a => box.set(...a).addScalar(0.01).divideScalar(k); renderer.setViewport(css(view)); renderer.setScissor(css(b)); renderer.setScissorTest(true);
}

let current = null;
/** 正在用的鏡頭（測試和量測用） */
export const currentLens = () => current;

export function openLens() {
  const host = activeScene(), eye = new THREE.PerspectiveCamera(), was = { before: host.onBeforeRender, after: host.onAfterRender, auto: sun.shadow.autoUpdate };
  let rect = [0, 0, 1, 1], cx = 0, cy = 0, unit = 1, stage = null, warm = null, whole = 2, seen = '', live = true, tick = 0, cropped = false, hidden = null, shadows = true, clock = performance.now(), age = 0, still = false;
  const names = host.children.flatMap(o => o.children.filter(c => c.isSprite)); let talking = [];
  const lens = { part: 0, pose: null, crop: false, broken: false, frame(b, x, y, u) { rect = b; cx = x; cy = y; unit = u; whole = 2; }, get stage() { return stage; }, load, fail, close };

  const part = (a, b) => slice(rect, size.x, size.y, size.x / innerWidth, a, b);
  /** 「以前」的鏡頭：只涵蓋 b 那一塊 */
  function look(p, b) {
    const k = size.x / innerWidth, s = NEAR / (unit * p.k), right = x => (x / k - cx) * s, up = y => (cy - (size.y - y) / k) * s;
    eye.position.set(...p.at); eye.lookAt(aim.set(p.at[0] + p.d[0], p.at[1] + p.d[1], p.at[2] + p.d[2]));
    eye.projectionMatrix.makePerspective(right(b[0]), right(b[0] + b[2]), up(b[1] + b[3]), up(b[1]), NEAR, FAR); eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
  }
  function drawPast(target, b, view, pose) {
    const map = renderer.shadowMap, turn = map.needsUpdate, gloom = skyU.gloom.value, { shadow } = stage.sun; if (shadow.needsUpdate || shadow.autoUpdate) map.needsUpdate = true;   // 手機上平常不會自己更新影子
    skyU.gloom.value = 0; look(pose, view); region(target, b, view);
    try { renderer.render(stage.scene, eye); } finally { skyU.gloom.value = gloom; map.needsUpdate = turn; }
  }

  /** 場景壞了：不再畫它，警告一次 */
  function fail(error) {
    if (!lens.broken) console.warn('[culture] 以前的 3D 世界畫不出來，只畫現在的校園', error);
    lens.broken = true; stage = null; whole = 2; warm?.done(); warm = null;
  }
  /** 這裡是在遊戲主畫面的 render 裡面。錯誤漏出去的話 core/loop.js 就不會排下一幀，整個遊戲停住；所以一定接住，畫布也一定還原 */
  function safely(target, fn) {
    const clear = renderer.autoClear; try { fn(); } catch (error) { fail(error); renderer.autoClear = clear; renderer.setRenderTarget(target); }
    region(target);
  }

  host.onBeforeRender = function (r, scene, cam, target) {
    was.before.apply(this, arguments); if (cam !== camera || !live) return;   // 小照片也會借這個場景，不是主鏡頭就不管
    talking = names.filter(o => o.visible); for (const o of talking) o.visible = false;
    if (target) size.set(target.width, target.height); else r.getDrawingBufferSize(size);
    const id = `${size.x} ${size.y}`; if (id !== seen) { seen = id; whole = Math.max(whole, 1); }   // 畫布換過大小：框外要重畫一次
    const now = performance.now(), dt = Math.min(0.1, (now - clock) / 1000); clock = now;
    if (stage && (lens.part > 0 || warm)) safely(target, () => {
      if (!still || warm) stage.update?.(age += dt, dt); still = calm(); if (!warm) return;
      drawPast(target, [0, 0, 1, 1], [0, 0, size.x, size.y], warm.pose); warm.done(); warm = null; resetQualityMeasurement();   // 只留一個點，馬上被底下這一張蓋掉
    });
    if (!lens.crop) return;
    sun.shadow.autoUpdate = false; if (tick++ % SHADOW_EVERY === 0) sun.shadow.needsUpdate = true;
    if (whole > 0 || !target) { whole--; return; }
    const b = part(0, stage ? 1 - lens.part : 1);
    if (b[2] < 1) {   // 整個滑過去了：東西先藏起來，燈留著，材質才不用重新準備
      hidden = scene.children.filter(o => o.visible && !o.isLight); hidden.forEach(o => { o.visible = false; }); shadows = r.shadowMap.enabled; r.shadowMap.enabled = false; region(target, part(0, 1)); return;
    }
    const sx = size.x / b[2], sy = size.y / b[3]; cut.set(sx, 0, 0, sx - 1 - 2 * b[0] / b[2], 0, sy, 0, sy - 1 - 2 * b[1] / b[3], 0, 0, 1, 0, 0, 0, 0, 1);
    keep.copy(cam.projectionMatrix); cam.projectionMatrix.premultiply(cut); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cropped = true; region(target, b);
  };
  host.onAfterRender = function (r, scene, cam) {
    was.after.apply(this, arguments); if (cam !== camera || !live) return; const target = r.getRenderTarget(); for (const o of talking) o.visible = true; talking = [];
    if (hidden) { hidden.forEach(o => { o.visible = true; }); hidden = null; r.shadowMap.enabled = shadows; }
    if (cropped) { cam.projectionMatrix.copy(keep); cam.projectionMatrixInverse.copy(keep).invert(); cropped = false; }
    safely(target, () => { if (stage && lens.part > 0 && lens.pose) { const b = part(1 - lens.part, 1); if (b[2] > 0 && b[3] > 0) drawPast(target, b, b, lens.pose); } });
  };
  /** 換成這個「以前」。畫過一次（看不見）才算準備好；畫面沒在畫就最多等一秒 */
  function load(next, pose) { stage = next; lens.broken = still = false; age = 1.4; return new Promise(done => { warm = { pose, done }; setTimeout(done, 1000); }); }
  function close() {
    if (!live) return; live = false; current = null; host.onBeforeRender = was.before; host.onAfterRender = was.after; sun.shadow.autoUpdate = was.auto; sun.shadow.needsUpdate = true; warm?.done(); warm = stage = null;
  }
  return (current = lens);
}

/* ---------- 紙船：一張方格紙摺的，立體的。船頭朝 +x，長 1 公尺 ---------- */
export function paperBoat({ THREE: T, toon, mk }) {
  const L = 0.5, W = 0.2, tip = [[-L, 0.26, 0], [L, 0.26, 0]], keel = [[-L * 0.55, 0, 0], [L * 0.55, 0, 0]], v = [], tri = (s, a, b, c) => v.push(...a, ...(s > 0 ? [...b, ...c] : [...c, ...b]));
  for (const s of [1, -1]) {
    const rim = [0, 0.17, W * s], belly = [0, 0.13, 0.085 * s]; tri(s, tip[0], keel[0], rim); tri(s, keel[0], keel[1], rim); tri(s, keel[1], tip[1], rim);
    tri(s, [-0.23, 0.13, 0], belly, [0, 0.52, 0]); tri(s, belly, [0.23, 0.13, 0], [0, 0.52, 0]);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); g.userData.own = true;
  const boat = new T.Group(); boat.name = 'paper-boat'; mk(g, toon('#fbf8f0', { side: T.DoubleSide, emissive: '#77746a' }), 0, 0, 0, { parent: boat, out: 0.022 }); return boat;
}
