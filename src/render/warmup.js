/**
 * 預熱：停在開始畫面時，先把看得到的材質編譯好、貼圖送進顯示卡。
 * 不然第一次轉頭看到新東西時才編譯、才上傳，手機上會一頓一頓的。
 * 貼圖上傳完，kit.js 的畫布貼圖會自動釋放畫布記憶體。每一幀只送一小批，不會卡住開始畫面。
 */
import { camera, renderer, scene } from '../core/engine.js';
import { canvasTexToPrime } from './kit.js';

const KEYS = ['map', 'alphaMap', 'emissiveMap', 'normalMap', 'gradientMap'];
let done = false;
function warm() {
  try { renderer.compile(scene, camera); } catch { /* 編譯失敗就照舊等用到再編 */ }
  const seen = new Set(), list = [];
  scene.traverseVisible(o => {
    const ms = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    for (const m of ms) for (const k of KEYS) { const t = m[k]; if (t && t.isTexture && !t.isRenderTargetTexture && !seen.has(t)) { seen.add(t); list.push(t); } }
  });
  let i = 0;
  const step = () => {
    const t0 = performance.now(), end = i + 12;   // 每一幀至少 12 張，還有時間就多做一點
    for (; i < list.length && (i < end || performance.now() - t0 < 10); i++) { try { renderer.initTexture(list[i]); } catch { /* 單張失敗不影響其他 */ } }
    if (i < list.length) requestAnimationFrame(step); else prime();
  };
  requestAnimationFrame(step);
}
/* 藏起來的東西（名牌、對話泡泡、還沒開的活動會場）也先各畫一次，每一幀最多花 8 毫秒：
   目的是在開始畫面就把所有招牌用到的字型載完，走近時才不會先看到替代字型。畫完就釋放，不佔記憶體。 */
function prime() {
  const todo = canvasTexToPrime(); let i = 0;
  const step = () => {
    const t0 = performance.now();
    while (i < todo.length && performance.now() - t0 < 8) { try { todo[i](); } catch { /* 單張失敗不影響其他 */ } i++; }
    if (i < todo.length) requestAnimationFrame(step); else done = true;
  };
  step();
}
setTimeout(warm, 300);
export const warmupDone = () => done;
