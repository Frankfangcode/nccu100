/**
 * 地圖上的東西怎麼畫：足跡、小點、驚嘆號、寶石、紅旗、主角的臉。校園地圖和右上小地圖共用，看起來才是同一套。
 * 全部是 canvas 2D，座標是畫面像素；不讀遊戲狀態。
 */
export const INK = '#232a4d', PAPER = '#fffaef', GOLD = '#ffb627', RED = '#ee4b3e', BLUE = '#3f86f0', TEAL = '#2fc4ae';
const FONT = '"Noto Sans TC","PingFang TC",sans-serif', TAU = Math.PI * 2;

/** 沿著折線每隔 gap 像素叫一次 fn(x, y, 方向, 第幾個) */
export function along(line, gap, fn) {
  let left = gap * 0.9, n = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1], [bx, by] = line[i], d = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax);
    while (left <= d) { const t = left / d; fn(ax + (bx - ax) * t, ay + (by - ay) * t, a, n++); left += gap; }
    left -= d;
  }
}
/** 足跡：正在帶路、或選好準備要走的那一條。t 是秒，calm 時不閃 */
export function prints(g, line, fill, edge, t, calm) {
  along(line, 13.5, (x, y, a, n) => {
    g.save(); g.translate(x, y); g.rotate(a); g.translate(0, n % 2 ? 4.2 : -4.2); g.globalAlpha = calm ? 1 : 0.76 + 0.24 * Math.sin(t * 5 - n * 0.55);
    for (const [k, c] of [[1.7, edge], [0, fill]]) { g.fillStyle = c; g.beginPath(); g.ellipse(2.4, 0, 4.6 + k, 3.1 + k, 0, 0, TAU); g.ellipse(-4.6, 0, 2.4 + k * 0.9, 2.2 + k * 0.9, 0, 0, TAU); g.fill(); }
    g.restore();
  });
}
/** 先等著的路線：小點點，看得到、不搶眼 */
export function dots(g, line, color) {
  g.globalAlpha = 0.8; g.lineWidth = 1; g.strokeStyle = 'rgba(35,42,77,.55)'; g.fillStyle = color;
  along(line, 11, (x, y) => { g.beginPath(); g.arc(x, y, 2.4, 0, TAU); g.fill(); g.stroke(); }); g.globalAlpha = 1;
}
/** 直線距離（有好幾層樓、算不了路的地方）：一段一段的虛線 */
export function straight(g, line, fill, edge) {
  g.lineCap = 'round'; g.setLineDash([2, 11]); for (const [w, c] of [[8, edge], [5, fill]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); line.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); } g.setLineDash([]);
}
/** 圖釘裡一個「！」。金色是目標卡指的那一個，藍色是還沒接的 */
export function bang(g, x, y, k, color, faded = false) {
  g.save(); g.translate(x, y); g.scale(k, k); g.globalAlpha = faded ? 0.82 : 1; g.lineJoin = 'round'; g.fillStyle = color; g.strokeStyle = INK; g.lineWidth = 2.6;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(-6, -9); g.arc(0, -18, 11, Math.PI * 0.72, Math.PI * 2.28); g.lineTo(6, -9); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = color === GOLD ? INK : '#fff'; g.beginPath(); g.moveTo(-2.5, -25); g.lineTo(2.5, -25); g.lineTo(1.4, -16.5); g.lineTo(-1.4, -16.5); g.fill(); g.beginPath(); g.arc(0, -13, 1.9, 0, TAU); g.fill(); g.restore();
}
/** 校園故事：還沒找到的是寶石，收集過的打勾 */
export function story(g, x, y, got) {
  g.lineWidth = 2.6; g.strokeStyle = INK; g.lineJoin = g.lineCap = 'round';
  if (got) { g.beginPath(); g.arc(x, y, 10, 0, TAU); g.fillStyle = '#3f9a5c'; g.fill(); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 4.6, y + 0.4); g.lineTo(x - 1.2, y + 3.8); g.lineTo(x + 5, y - 3.8); g.stroke(); return; }
  g.beginPath(); g.moveTo(x, y - 13); g.lineTo(x + 9.5, y); g.lineTo(x, y + 13); g.lineTo(x - 9.5, y); g.closePath(); g.fillStyle = TEAL; g.fill(); g.stroke();
  g.beginPath(); g.moveTo(x - 4.6, y - 0.5); g.lineTo(x, y - 7); g.strokeStyle = '#fff'; g.lineWidth = 2.2; g.stroke();
}
/** 百年寶藏：虛線圈裡一個問號 */
export function treasure(g, x, y) {
  g.beginPath(); g.arc(x, y, 15, 0, TAU); g.fillStyle = PAPER; g.fill(); g.lineWidth = 2.6; g.strokeStyle = INK; g.setLineDash([5, 4]); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#c23b2e'; g.font = `900 18px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('？', x, y + 1);
}
/** 奶蛙立牌 */
export function frog(g, x, y) {
  g.lineWidth = 2.2; g.strokeStyle = INK; g.fillStyle = '#f5f4f8'; g.beginPath(); g.ellipse(x, y, 9, 10.5, 0, 0, TAU); g.fill(); g.stroke();
  for (const d of [-4.2, 4.2]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x + d, y - 7, 4, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#5f9e46'; g.beginPath(); g.arc(x + d, y - 7, 2, 0, TAU); g.fill(); }
  g.beginPath(); g.arc(x, y - 1, 3.6, 0.3, Math.PI - 0.3); g.lineWidth = 1.8; g.stroke();
}
/** 紅旗。grow 是 0 到 1，剛插下去時從地上長出來；wave 是旗面飄多少 */
export function flag(g, x, y, grow = 1, wave = 0, k = 1) {
  const e = 1 - (1 - grow) ** 3, h = 44 * e * k; g.fillStyle = 'rgba(35,42,77,.35)'; g.beginPath(); g.ellipse(x, y, 8 * k, 3.4 * k, 0, 0, TAU); g.fill();
  g.lineCap = g.lineJoin = 'round'; for (const [w, c] of [[5.5, INK], [2, '#fff']]) { g.lineWidth = w * Math.max(0.8, k); g.strokeStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.stroke(); }
  if (e < 0.35) return;
  g.beginPath(); g.moveTo(x + k, y - h); g.quadraticCurveTo(x + 14 * k, y - h - 3 * k + wave, x + 29 * e * k, y - h + 8 * k + wave); g.quadraticCurveTo(x + 14 * k, y - h + 13 * k - wave, x + k, y - h + 20 * k); g.closePath();
  g.fillStyle = RED; g.fill(); g.lineWidth = 2.6; g.strokeStyle = INK; g.stroke();
}
const HAIR = [[-12.5, -3], [-9, -5], [-9, -12], [-4, -8.5], [0, -13.5], [4, -8.5], [9, -12], [9, -5], [12.5, -3], [11, 4], [8, -1], [5, 1], [2.5, -2], [0, 1], [-2.5, -2], [-5, 1], [-8, -1]];
/** 主角的臉，加上鏡頭朝哪邊的光（angle 是畫面上的弧度）。eagle：變成雄鷹之後換成雄鷹的臉 */
export function face(g, x, y, angle, eagle = false) {
  g.save(); g.translate(x, y); g.save(); g.rotate(angle); const c = g.createRadialGradient(0, 0, 8, 0, 0, 46); c.addColorStop(0, 'rgba(45,111,255,.6)'); c.addColorStop(1, 'rgba(45,111,255,0)');
  g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 46, -0.55, 0.55); g.fill(); g.restore();
  g.beginPath(); g.arc(0, 0, 16, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.6; g.strokeStyle = INK; g.stroke(); g.beginPath(); g.arc(0, 0, 13, 0, TAU); g.save(); g.clip(); g.fillStyle = '#8fdcf2'; g.fillRect(-14, -14, 28, 28);
  g.fillStyle = eagle ? '#fff' : '#ffe1cc'; g.beginPath(); g.arc(0, 2.5, eagle ? 9.6 : 8.6, 0, TAU); g.fill();
  if (eagle) { g.fillStyle = '#6b4a2f'; g.beginPath(); g.ellipse(0, 13, 13, 5, 0, 0, TAU); g.fill(); g.fillStyle = GOLD; g.beginPath(); g.moveTo(-3.4, 4.5); g.lineTo(3.4, 4.5); g.lineTo(0, 10.5); g.closePath(); g.fill(); g.lineWidth = 1.2; g.stroke(); } else { g.fillStyle = '#5a3825'; g.beginPath(); g.moveTo(-11, 4); for (const p of HAIR) g.lineTo(...p); g.closePath(); g.fill(); }
  g.fillStyle = INK; g.beginPath(); g.ellipse(-3.2, eagle ? 1.6 : 5, 1.3, 1.8, 0, 0, TAU); g.ellipse(3.2, eagle ? 1.6 : 5, 1.3, 1.8, 0, 0, TAU); g.fill(); g.restore(); g.restore();
}
