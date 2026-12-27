/** 四個茶罐圖案：渡船、白鷺鷥、一心兩葉、跟隊的雞。用在茶罐模型（tin）的貼紙上，場景（scenes-now.js）和攤子上的道具（props.js）共用 */
const INK = '#2a2c4a';
const BACK = { boat: ['#dff0ee', '#2f7f86'], egret: ['#e4ecf6', '#3f5a8a'], leaf: ['#eef3d8', '#4f7a45'], hen: ['#fbe9c8', '#a8453a'] };
/** 罐身的顏色 */
export const TIN = { boat: '#2f7f86', egret: '#3f5a8a', leaf: '#4f7a45', hen: '#a8453a' };
const shape = (g, fill, w, fn) => { g.beginPath(); fn(); g.fillStyle = fill; g.fill(); if (w) { g.lineWidth = w; g.strokeStyle = INK; g.stroke(); } };
const DRAW = {
  boat(g) {
    g.strokeStyle = '#7fc0c4'; g.lineWidth = 7; for (const y of [196, 218]) { g.beginPath(); for (let x = 34; x < 222; x += 2) g.lineTo(x, y + Math.sin(x / 11 + y) * 5); g.stroke(); }
    g.strokeStyle = '#7f9a45'; g.lineWidth = 7; g.beginPath(); g.moveTo(92, 52); g.lineTo(70, 200); g.stroke();
    shape(g, '#b98552', 6, () => { g.moveTo(40, 146); g.quadraticCurveTo(128, 178, 216, 146); g.quadraticCurveTo(196, 196, 168, 196); g.lineTo(88, 196); g.quadraticCurveTo(58, 192, 40, 146); });
    shape(g, '#4f6f8c', 6, () => g.roundRect(84, 108, 40, 50, 14)); shape(g, '#ffd9c6', 6, () => g.arc(104, 90, 22, 0, 7)); shape(g, '#e8c86a', 6, () => { g.moveTo(66, 84); g.lineTo(104, 52); g.lineTo(142, 84); g.closePath(); });
    shape(g, '#d8c69a', 6, () => g.ellipse(162, 142, 24, 20, 0, 0, 7));
  },
  egret(g) {
    g.strokeStyle = '#8fb0cf'; g.lineWidth = 7; for (const [y, a] of [[206, 70], [222, 48]]) { g.beginPath(); g.ellipse(128, y, a, 9, 0, 0, 7); g.stroke(); }
    g.strokeStyle = INK; g.lineWidth = 7; for (const x of [118, 142]) { g.beginPath(); g.moveTo(x, 160); g.lineTo(x - 2, 206); g.stroke(); }
    shape(g, '#ffffff', 6, () => { g.moveTo(92, 64); g.bezierCurveTo(120, 66, 84, 104, 104, 122); g.bezierCurveTo(140, 104, 196, 128, 204, 170); g.bezierCurveTo(160, 176, 112, 176, 96, 148); g.bezierCurveTo(80, 116, 92, 100, 88, 88); g.closePath(); });
    shape(g, '#ffffff', 6, () => g.arc(88, 72, 20, 0, 7)); shape(g, '#f2c84b', 5, () => { g.moveTo(70, 66); g.lineTo(28, 80); g.lineTo(70, 82); g.closePath(); }); shape(g, INK, 0, () => g.arc(84, 70, 5, 0, 7));
  },
  leaf(g) {
    g.strokeStyle = INK; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(128, 224); g.lineTo(128, 118); g.stroke(); g.strokeStyle = '#7da653'; g.lineWidth = 6; g.stroke();
    const one = (rot, l, w, c, y) => { g.save(); g.translate(128, y); g.rotate(rot); shape(g, c, 6, () => { g.moveTo(0, 0); g.bezierCurveTo(-w, -l * 0.35, -w * 0.7, -l * 0.8, 0, -l); g.bezierCurveTo(w * 0.7, -l * 0.8, w, -l * 0.35, 0, 0); }); g.strokeStyle = 'rgba(42,44,74,.5)'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -6); g.lineTo(0, -l * 0.8); g.stroke(); g.restore(); };
    one(-1.0, 104, 34, '#88b355', 168); one(1.0, 104, 34, '#74a14a', 160); one(0, 88, 22, '#c3da7c', 122);
  },
  hen(g) {
    g.strokeStyle = '#e08a3c'; g.lineWidth = 7; g.lineCap = 'round'; for (const x of [112, 144]) { g.beginPath(); g.moveTo(x, 180); g.lineTo(x, 208); g.lineTo(x - 14, 212); g.moveTo(x, 208); g.lineTo(x + 12, 212); g.stroke(); }
    shape(g, '#7a4a30', 6, () => { g.moveTo(176, 130); g.bezierCurveTo(200, 80, 222, 92, 214, 112); g.bezierCurveTo(234, 112, 226, 146, 186, 162); g.closePath(); });
    shape(g, '#d98a4a', 6, () => g.ellipse(134, 142, 62, 46, 0, 0, 7)); shape(g, '#d98a4a', 6, () => g.arc(84, 92, 30, 0, 7)); shape(g, '#d98a4a', 0, () => g.ellipse(98, 116, 28, 28, 0, 0, 7));
    shape(g, '#d84a3a', 5, () => { g.arc(70, 60, 10, 0, 7); g.arc(86, 54, 11, 0, 7); g.arc(102, 60, 10, 0, 7); }); shape(g, '#f2c84b', 5, () => { g.moveTo(58, 86); g.lineTo(34, 96); g.lineTo(58, 104); g.closePath(); });
    shape(g, INK, 0, () => g.arc(76, 88, 6, 0, 7)); shape(g, '#b96a34', 5, () => g.ellipse(146, 140, 30, 20, 0.2, 0, 7));
  },
};
/** 貼紙：256 見方的 canvas 畫法，給 canvasTex 用 */
export const sticker = id => g => { const [a, b] = BACK[id]; g.fillStyle = a; g.fillRect(0, 0, 256, 256); g.lineJoin = 'round'; DRAW[id](g); g.lineWidth = 12; g.strokeStyle = b; g.strokeRect(6, 6, 244, 244); };
