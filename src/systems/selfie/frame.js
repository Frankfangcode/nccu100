/** 自拍的相框：純 2D 畫布，預覽和成品用同一套。W、H 是整張圖的大小 */
export const SIZES = { '4:5': [1080, 1350], '9:16': [1080, 1920], '1:1': [1080, 1080], '16:9': [1920, 1080] };
const ROUND = '"M PLUS Rounded 1c","Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
/** 照片在整張圖裡的位置 [x, y, 寬, 高]。橫版的字條照高度算、排成一行，才不會佔掉太多畫面 */
export function photoArea(W, H, frame) {
  if (frame === 'none') return [0, 0, W, H];
  const short = Math.min(W, H), m = short * 0.034, foot = short * (W > H ? 0.1 : 0.155); return [m, m, W - m * 2, H - m - foot];
}
/** flip：人在右下角時，浮水印改放左下角，才不會壓到人 */
export function drawFrame(g, W, H, { frame, place, date, flip = false }) {
  const [x, y, w, h] = photoArea(W, H, frame), u = Math.min(W, H) / 1080, wide = W > H;
  const text = (s, px, weight, tx, ty, align, alpha = 1) => { g.font = `${weight} ${px * u}px ${ROUND}`; g.textAlign = align; g.globalAlpha = alpha; g.fillText(s, tx, ty); g.globalAlpha = 1; return g.measureText(s).width; };
  g.clearRect(0, 0, W, H); g.textBaseline = 'middle';
  if (frame === 'none') { g.font = `800 ${30 * u}px ${ROUND}`; const wx = flip ? 34 * u : W - 34 * u; g.textAlign = flip ? 'left' : 'right'; g.lineWidth = 7 * u; g.lineJoin = 'round'; g.strokeStyle = 'rgba(35,42,77,.75)'; g.strokeText('蓋亞造界', wx, H - 40 * u); g.fillStyle = '#fff'; g.fillText('蓋亞造界', wx, H - 40 * u); return; }
  const grad = frame === 'grad', mid = (y + h + H) / 2, title = grad ? '畢業快樂！' : place, sub = grad ? `${place}　${date}` : date, l = x + 14 * u, r = W - x - 14 * u;
  g.fillStyle = grad ? '#7e5bb8' : '#fffaef'; g.beginPath(); g.rect(0, 0, W, H); g.roundRect(x, y, w, h, 22 * u); g.fill('evenodd');
  g.fillStyle = grad ? '#ffffff' : '#232a4d';
  if (wide) { const a = text(title, 42, 900, l, mid, 'left'); text(sub, 27, 700, l + a + 26 * u, mid + 3 * u, 'left', 0.85); const b = text('政大百年慶版', 26, 700, r, mid + 3 * u, 'right', 0.85); text('蓋亞造界', 38, 900, r - b - 22 * u, mid, 'right'); return; }
  text(title, 44, 900, l, mid - 21 * u, 'left'); text(sub, 26, 700, l, mid + 30 * u, 'left', 0.85);
  text('蓋亞造界', 36, 900, r, mid - 20 * u, 'right'); text('政大百年慶版', 25, 700, r, mid + 28 * u, 'right', 0.85);
}
