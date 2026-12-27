/** 語安的研究板：進度到哪裡，就貼到哪裡。最後一格是玩家的答案。 */
import * as THREE from 'three';
import { basic, canvasTex } from '../../../../render/kit.js';

const ROUND = '"M PLUS Rounded 1c","Noto Sans TC",sans-serif';
export const SIZE = [2.5, 1.55], MID = 1.5;
/** 木框、腳架、輪子 */
export function boardWood(h) {
  const [w, H] = SIZE; h.box(0, MID, 0, w + 0.16, H + 0.16, 0.07, '#8a6a42', 0.02); h.box(0, MID, 0.03, w, H, 0.04, '#c99a63', 0);
  for (const s of [-1, 1]) { h.box(s * (w / 2 + 0.02), 0.72, 0, 0.09, 1.4, 0.09, '#8a6a42', 0.016); h.box(s * (w / 2 + 0.02), 0.13, 0, 0.1, 0.09, 0.74, '#8a6a42', 0.016); for (const d of [-1, 1]) h.ball(s * (w / 2 + 0.02), 0.06, d * 0.3, 0.06, '#3f4a56', 0.008, 7); }
}
const NOTES = ['先量一量', '看痕跡', '問他剛剛', '改一樣', '分兩疊'];
/** n 是貼了幾頁；answer 是最後一格的字 */
export function drawBoard(c, W, H, n, answer = '') {
  c.fillStyle = '#d3a56c'; c.fillRect(0, 0, W, H); c.fillStyle = '#c4945a'; for (let i = 0; i < 240; i++) c.fillRect((i * 83.7) % W, (i * 51.3) % H, 4, 4);
  const card = (x, y, w, h, tilt, fill, fn) => { c.save(); c.translate(x + w / 2, y + h / 2); c.rotate(tilt); c.fillStyle = 'rgba(42,44,74,.22)'; c.fillRect(-w / 2 + 4, -h / 2 + 6, w, h); c.fillStyle = fill; c.fillRect(-w / 2, -h / 2, w, h); c.strokeStyle = '#2a2c4a'; c.lineWidth = 4; c.strokeRect(-w / 2, -h / 2, w, h); c.fillStyle = '#c9533d'; c.beginPath(); c.arc(0, -h / 2 + 9, 8, 0, 7); c.fill(); c.fillStyle = '#2a2c4a'; c.textAlign = 'center'; c.textBaseline = 'middle'; fn(w, h); c.restore(); };
  card(196, 18, 248, 66, -0.01, '#fffaf0', () => { c.font = `900 36px ${ROUND}`; c.fillText('題目　？', 0, 6); });
  const spot = [[22, 100], [142, 112], [262, 98], [382, 112], [502, 100]];
  c.strokeStyle = '#c9533d'; c.lineWidth = 5; c.beginPath(); spot.slice(0, n).forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x + 57, y + 9)); c.stroke();
  spot.slice(0, n).forEach(([x, y], i) => card(x, y, 114, 128, [-0.05, 0.04, -0.03, 0.05, -0.04][i], '#ffe27a', () => { c.font = `900 23px ${ROUND}`; c.fillText(NOTES[i], 0, -30); c.lineWidth = 4; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(-38, k * 19); c.lineTo(20 + ((i * 7 + k * 13) % 20), k * 19); c.stroke(); } }));
  card(150, 262, 340, 104, 0.012, answer ? '#fffaf0' : '#eadfc8', () => { c.font = `900 ${answer ? 42 : 30}px ${ROUND}`; c.fillStyle = answer ? '#c9533d' : '#8a7a60'; c.fillText(answer || '答案（還空著）', 0, 6); });
}
export function boardFace(n, answer) { const m = new THREE.Mesh(new THREE.PlaneGeometry(...SIZE), basic({ map: canvasTex(640, 397, (c, W, H) => drawBoard(c, W, H, n, answer)) })); m.position.set(0, MID, 0.056); return m; }
