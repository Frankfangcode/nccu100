/** 隊旗背面的蠟筆畫（飛行訓練計畫）。畫在布上，所以是平面的；布本身是 3D 的（scenes.js 的 flag） */
let seed = 1; const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
/** 蠟筆線：同一條線描三次，邊邊毛毛的 */
function crayon(c, pts, col, w = 9, close = false) {
  c.strokeStyle = col; c.lineCap = c.lineJoin = 'round';
  for (let k = 0; k < 3; k++) { c.globalAlpha = 0.62; c.lineWidth = w * (0.6 + rnd() * 0.5); c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x + (rnd() - 0.5) * w * 0.6, y + (rnd() - 0.5) * w * 0.6)); if (close) c.closePath(); c.stroke(); }
  c.globalAlpha = 1;
}
/** 蠟筆塗滿：斜斜地來回塗，留一點白 */
function fill(c, x, y, w, h, col, step = 9) { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); for (let d = -h; d < w; d += step) crayon(c, [[x + d, y + h], [x + d + h, y]], col, step * 0.9); c.restore(); }
const ring = (x, y, rx, ry, n = 18, a0 = 0) => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos(a0 + i / n * 6.283) * rx, y + Math.sin(a0 + i / n * 6.283) * ry]);
/** 自畫像：圓圓的一隻，翅膀比腳大很多 */
function me(c, x, y, s, turn = 0) {
  c.save(); c.translate(x, y); c.rotate(turn); c.scale(s, s); const B = '#7a4a28';
  crayon(c, ring(0, 24, 36, 40), B, 8); for (let k = 10; k < 34; k += 9) crayon(c, ring(0, 24, k, k * 1.1), '#a06a40', 8); crayon(c, ring(0, -34, 27, 24), B, 7);
  for (const d of [-1, 1]) { crayon(c, [[d * 30, 6], [d * 62, -14], [d * 88, -34], [d * 90, -14], [d * 72, 4], [d * 34, 28]], B, 8); crayon(c, [[d * 13, 62], [d * 16, 80], [d * 28, 84]], '#e08a2e', 6); c.fillStyle = '#2a1f2b'; c.beginPath(); c.arc(d * 10, -38, 4.5, 0, 7); c.fill(); }
  crayon(c, [[-7, -30], [8, -30], [0, -17], [-7, -30]], '#e8a92c', 6); for (const d of [-9, 0, 9]) crayon(c, [[d, -58], [d * 1.7, -76]], '#e8b02c', 7); c.restore();
}
export const PLAN = [1024, 768];
export function paintPlan(c, w, h) {
  seed = 7; const word = (t, x, y, px, col, r = 0) => { c.save(); c.translate(x, y); c.rotate(r); c.font = `900 ${px}px "M PLUS Rounded 1c","Noto Sans TC",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(t, 0, 0); c.restore(); };
  c.fillStyle = '#efe5cd'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(150,130,90,.12)'; c.lineWidth = 2; for (let y = 0; y < h; y += 8) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  c.strokeStyle = '#4f419c'; c.lineWidth = 34; c.strokeRect(0, 0, w, h); c.setLineDash([22, 14]); c.strokeStyle = '#e8b02c'; c.lineWidth = 5; c.strokeRect(30, 30, w - 60, h - 60); c.setLineDash([]);
  [...'飛行計畫'].forEach((t, i) => word(t, 260 + i * 168, 132 + (i % 2) * 14, 124, ['#d9483b', '#2f6fb5', '#3a8f4a', '#d97a1e'][i], [-0.1, 0.06, -0.05, 0.1][i]));
  for (const [x, y, r, col] of [[104, 128, 34, '#e8b02c'], [932, 118, 38, '#e8b02c']]) crayon(c, Array.from({ length: 11 }, (_, i) => [x + Math.sin(i * 0.6283) * (i % 2 ? r * 0.45 : r), y - Math.cos(i * 0.6283) * (i % 2 ? r * 0.45 : r)]), col, 9);
  // 一：跑步
  word('1', 78, 268, 70, '#d9483b'); crayon(c, [[60, 516], [330, 508]], '#3f7fb5', 14); crayon(c, [[64, 540], [326, 534]], '#3f7fb5', 14); me(c, 208, 400, 1.05, 0.24); for (const [x, y] of [[92, 372], [80, 410], [96, 446]]) crayon(c, [[x, y], [x - 34, y + 4]], '#8a8f98', 7);
  // 二：游泳
  word('2', 408, 268, 70, '#d9483b'); me(c, 522, 402, 1.05, -0.5); for (let j = 0; j < 4; j++) crayon(c, Array.from({ length: 12 }, (_, i) => [388 + i * 24, 462 + j * 25 + Math.sin(i * 1.4 + j) * 9]), j % 2 ? '#2f6fb5' : '#59a8d8', 13); for (const [x, y] of [[432, 392], [614, 380], [630, 418]]) crayon(c, ring(x, y, 7, 10, 8), '#59a8d8', 6);
  // 三：長長的、藍藍紅紅的屋頂
  word('3', 722, 268, 70, '#d9483b'); me(c, 846, 340, 0.72); fill(c, 706, 402, 272, 46, '#2f55b5'); fill(c, 760, 412, 164, 26, '#d9392f'); crayon(c, [[704, 400], [980, 400], [980, 450], [704, 450]], '#23407f', 8, true); for (const x of [734, 804, 878, 948]) crayon(c, [[x, 454], [x, 534]], '#8f8d85', 13); crayon(c, [[700, 542], [986, 542]], '#8f8d85', 12);
  for (const x of [352, 676]) { crayon(c, [[x - 14, 400], [x + 24, 400]], '#2a2c4a', 9); crayon(c, [[x + 8, 384], [x + 26, 400], [x + 8, 416]], '#2a2c4a', 9); }
  // 最下面的一句話
  crayon(c, [[74, 600], [950, 592]], '#a5875b', 6); word('不要告訴隊長！', 470, 668, 82, '#2a2c4a', -0.02);
  for (const [x, y, a] of [[842, 650, 0.3], [912, 684, 0.5]]) for (const i of [-1, 0, 1]) crayon(c, [[x, y], [x + Math.sin(a + i * 0.6) * 32, y - Math.cos(a + i * 0.6) * 32]], '#d97a1e', 10);
}
