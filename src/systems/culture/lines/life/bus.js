/**
 * 公車那一關（type: 'bus'）：拍照的介面跟時光相機一樣，不同的是這次不用找角度，要等時機。
 * 真的有一台公車開進來、停一下、開走，繞一圈又來。車頭已經出鏡、只剩屁股的時候按快門才算對，其他時候照樣喀嚓，只是拍到別的東西。
 * 不限時，一班一班一直來；「幫我等」會在對的時候自己按。玩家設定減少動態時，公車停在剛好的地方，按了就對。
 *
 * 做法：打開 ui/culture/camera.js，在按鈕真的收到點擊之前先看一眼公車在哪裡，時機不對就擋下來說一句話。
 * 多用三個欄位：early 車還沒停好、whole 整台都在、empty 空的馬路，各是幾句輪流說的話。
 * smoke.mjs 用根元素的 data-ready（1 是現在按就對）。
 */
import { openCamera } from '../../../../ui/culture/camera.js';
import { calm, currentSheet, sfx } from '../../../../ui/culture/shell.js';
import { propNode } from '../../sets.js';
import { BUS } from './parts.js';

const LOOP = 11, COME = 2.6, STAY = 4, GONE = 10.4;     // 秒：開進來、停著、開走、消失
const FAR = 22, STOP = 5.4;                              // 從哪裡來、停在哪裡（x）
/** 第 t 秒公車在哪裡（x）；不在路上就是 null */
export function busAt(t) {
  const s = t % LOOP; if (s >= GONE) return null; if (s < COME) return STOP + (FAR - STOP) * (1 - s / COME) ** 2.2;
  if (s < STAY) return STOP; const u = s - STAY; return STOP - 0.55 * u * u - 0.35 * u;   // 起步很慢，越開越快
}
/** 照片拍得到的範圍：車頭在左邊外面、車尾還在裡面 */
const RIGHT = 3.9, LEFT = -1.6;
export const shotOf = x => (x === null || x < LEFT ? 'empty' : x <= RIGHT ? 'tail' : x > STOP + 0.4 ? 'early' : 'whole');

export function openBus(spec, ctx) {
  const node = propNode('life-bus'), done = openCamera(spec, ctx), sheet = currentSheet(); if (!node || !sheet) return done;
  const { root } = sheet, still = calm(), t0 = performance.now(), said = { early: 0, whole: 0, empty: 0 }; let raf = 0, helping = false, taken = false, last = null;
  const phase = () => root.dataset.phase;
  function drive() {
    const x = still ? 0.6 : busAt((performance.now() - t0) / 1000); node.visible = x !== null; if (x !== null) node.position.set(x, BUS.y, BUS.z); return x;
  }
  const tick = () => {
    if (!sheet.live) return; raf = requestAnimationFrame(tick); if (taken) return;   // 按下去之後車子就停在照片裡的地方
    const x = drive(), now = shotOf(x); root.dataset.ready = now === 'tail' ? 1 : 0;
    if (now !== last) { if (now === 'whole' && last === 'early') sfx('clop'); last = now; }
    const help = root.querySelector('[data-cu="aim"]'); if (help && help.textContent !== '幫我等') help.textContent = '幫我等';
    if (helping && x !== null && x <= 1.2 && x > 0) root.querySelector('[data-cu="next"]')?.click();
  };
  /** 比相機自己的反應先收到：時機不對就不讓它按下去 */
  const gate = e => {
    if (phase() !== 'aim' || taken) return; const key = e.type === 'keydown'; if (key && ((e.key !== 'Enter' && e.key !== ' ') || e.target.closest?.('button'))) return;   // 按鈕上的 Enter 會變成點擊，走下面那條
    const b = key ? root.querySelector('[data-cu="next"]') : e.target.closest?.('button'); if (!b) return;
    if (b.dataset.cu === 'aim') { e.stopImmediatePropagation(); e.preventDefault(); helping = true; sheet.say(spec.waiting, 'info'); return; }
    if (b.dataset.cu !== 'next') return; const now = shotOf(still ? 0.6 : busAt((performance.now() - t0) / 1000)); if (now === 'tail') { taken = true; return; }
    e.stopImmediatePropagation(); e.preventDefault(); sfx('clop'); const lines = spec[now]; sheet.say(lines[said[now]++ % lines.length], 'no');
  };
  for (const type of ['click', 'keydown']) root.addEventListener(type, gate, true);
  sheet.onClose(() => { cancelAnimationFrame(raf); node.visible = false; }); tick();
  return done;
}
