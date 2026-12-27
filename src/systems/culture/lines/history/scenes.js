/**
 * 從紅紙廊到指南山的小照片（格式看 src/world/past/index.js 開頭）。三座小校舍拍的是桌上的立體書，不是當年的實景。
 *   nanjing    card 剛搬進紅紙廊、home 戰後回到南京，校門掛上新校名
 *   chongqing  card 小溫泉　　muzha  card 木柵　　blank  card 空白的那一頁
 *   two        seat 圖書館大廳的坐像、horse 後山的騎馬像、stop 公車站、both 兩座小模型。只有剪影，沒有五官
 */
import { backdrop, grove, piece, tufts } from '../../../../world/past/bits.js';
import { createStatue } from '../../../../world/buildings/uphill-campus/statue.js';
import * as homes from './homes.js';

/** 長桌子的一角，後面是草地和山 */
function desk(k, side = 1) {
  backdrop(k, { y: -3.2, hills: -4 }); grove(k, [[-9, -15, 1.1, -3.2], [-3, -21, 1.4, -3.2], [7, -17, 1.2, -3.2], [14, -24, 1.4, -3.2], [-17, -22, 1.4, -3.2]]);
  piece(k, 0, 0, 0, 0, h => {
    for (let i = 0; i < 4; i++) h.box(0, -0.12, -1.95 + i * 1.3, 15, 0.24, 1.26, i % 2 ? '#a9744a' : '#b17c50', 0.02);
    h.at(side * 3.5, 0, -1.2, 0.2 * side, () => { h.box(0, 0.62, 0, 1.7, 1.24, 1.3, '#c99a63', 0.035); h.box(0, 1.25, 0, 0.24, 0.02, 1.32, '#e6d3a4', 0); h.box(0, 0.98, 0.655, 0.24, 0.5, 0.01, '#e6d3a4', 0); });
    h.at(side * -3.4, 0, -0.9, -0.24 * side, () => { h.box(0, 0.12, 0, 1.3, 0.24, 0.9, '#3d6fa3', 0.025); h.box(0.05, 0.34, 0.02, 1.16, 0.2, 0.84, '#f2c84b', 0.025, 0.12); h.box(0, 0.53, 0, 1, 0.18, 0.76, '#b5533c', 0.025, -0.1); });
  });
}
const book = (title, build, side, views) => ({ title, bounds: 9, views: { card: [2.1, 3.1, 6.3, 0, 0.72, -0.1, 33], ...views }, build(k) { desk(k, side); return build(k) || {}; } });

export const nanjing = book('桌上的小模型：南京紅紙廊', k => {
  piece(k, 0, 0, 0, 0, homes.nanjing); const [x, y, z, w, t] = homes.PLATE, plate = k.sign('國立政治大學', x, y, z, w, t, { frame: false, back: '#f6ecd2' });
  plate.visible = false; return { look(name) { plate.visible = name === 'home'; } };
}, 1, { home: [-1.5, 2.3, 5.2, 0.05, 0.92, 0, 32] });
export const chongqing = book('桌上的小模型：重慶小溫泉', k => { piece(k, 0, 0, 0, 0, homes.chongqing); }, -1);
export const muzha = book('桌上的小模型：台北木柵', k => { piece(k, 0, 0, 0, 0, homes.muzha); }, 1);
export const blank = book('空白的那一頁', k => { piece(k, 0, 0, 0, 0, h => homes.blank(h)); piece(k, 0, 0, 0, 0, h => { h.at(-4.7, 0, 0, 0, () => homes.nanjing(h)); }); }, 1, { card: [1.9, 3.2, 5.6, -0.5, 0.3, 0, 34] });

/* ---------- 兩座銅像和公車站 ---------- */
const BRONZE = '#7a6a4e';
/** 坐著的像：一整塊同樣的顏色，沒有五官 */
function sitter(h) {
  h.box(0, 0.45, 0, 1.7, 0.9, 1.5, '#a39b8a', 0.035); h.box(0, 0.94, 0, 1.86, 0.1, 1.66, '#bdb5a3', 0.025);
  h.box(0, 1.26, -0.2, 1.06, 0.54, 0.86, BRONZE, 0.03); h.box(0, 1.76, -0.6, 1.06, 1, 0.16, BRONZE, 0.03); for (const s of [-1, 1]) h.box(s * 0.52, 1.6, -0.16, 0.14, 0.16, 0.8, BRONZE, 0.02);
  h.limb([0, 1.62, -0.26], [0, 2.14, -0.28], 0.33, 0.28, BRONZE, 0.025, 12); h.ball(0, 2.62, -0.24, 0.29, BRONZE, 0.025, 14);
  for (const s of [-1, 1]) { h.limb([s * 0.2, 1.62, -0.1], [s * 0.22, 1.6, 0.42], 0.17, 0.15, BRONZE, 0.022); h.limb([s * 0.22, 1.58, 0.42], [s * 0.22, 1.1, 0.46], 0.14, 0.12, BRONZE, 0.022); h.limb([s * 0.34, 2.1, -0.24], [s * 0.4, 1.78, 0.02], 0.12, 0.1, BRONZE, 0.02); h.limb([s * 0.4, 1.78, 0.02], [s * 0.14, 1.82, 0.34], 0.1, 0.09, BRONZE, 0.02); }
  h.box(0, 1.86, 0.4, 0.46, 0.05, 0.3, BRONZE, 0.016, 0, 0, -0.4);
}
export const two = {
  title: '兩座銅像和公車站', bounds: 14, sky: 'day',
  views: { seat: [1.7, 2.2, 6, 0.1, 1.55, 0, 34], horse: [34.6, 3, 11.4, 30, 3.9, 0, 40], stop: [62.6, 2, 7.4, 60.4, 1.9, 0, 38], both: [90.6, 2.2, 6.6, 90.05, 1.12, 0, 31] },
  build(k) {
    backdrop(k); const horse = (x, y, z, s, turn) => { const g = createStatue(); g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.y = turn; k.root.add(g); };
    /* 圖書館大廳 */
    piece(k, 0, 0, 0, 0, h => { h.ground(() => { for (let i = -4; i < 4; i++) for (let j = -3; j < 5; j++) h.flat(i * 1.4 + 0.7, 0.01, j * 1.4 + 0.7, 1.4, 1.4, (i + j) % 2 ? '#cfc6b2' : '#dfd7c4'); }); h.box(0, 2.4, -3.2, 12, 4.8, 0.3, '#e6dcc4', 0.04); for (const x of [-3.2, 3.2]) { h.box(x, 2.5, -2.98, 1.9, 2.8, 0.1, '#8a5a3c', 0.02); h.face(x, 2.5, -2.92, 1.6, 2.5, '#8fb4c4'); h.face(x, 2.5, -2.91, 0.07, 2.5, '#8a5a3c'); h.face(x, 2.5, -2.91, 1.6, 0.07, '#8a5a3c'); } for (const x of [-1.7, 1.7]) h.box(x, 2.4, -2.6, 0.5, 4.8, 0.5, '#d3c7a9', 0.035); sitter(h); });
    /* 後山 */
    horse(30, 0, 0, 1, 0); piece(k, 30, 0, 0, 0, h => { h.ground(() => h.lathe(0, 0.01, 0, [[5.4, 0], [0, 0.01]], '#cfc6b2', 0, 20)); for (const [x, z, w, d] of [[-2.3, 0, 0.6, 4.8], [2.3, 0, 0.6, 4.8], [0, -2.3, 4, 0.6], [0, 2.3, 4, 0.6]]) h.box(x, 0.45, z, w, 0.9, d, '#5f9447', 0.035); });
    grove(k, [[23, -8, 1.3], [37.5, -9, 1.5], [30, -14, 1.6], [43, -5, 1.2]]);
    /* 公車站和長階梯 */
    piece(k, 60, 0, 0, 0, h => {
      h.ground(() => { h.flat(0, 0.01, 3.4, 16, 3.6, '#5b6270'); h.flat(0, 0.02, 0.4, 16, 2.4, '#dccdb5'); }); for (let i = 0; i < 13; i++) h.box(2.7, 0.12 + i * 0.24, -1.6 - i * 0.42, 2.6, 0.24, 0.5, i % 2 ? '#a8a091' : '#bdb5a3', 0.014);
      for (const s of [-1, 1]) h.rod([2.7 + s * 1.4, 0.9, -1.4], [2.7 + s * 1.4, 4.1, -6.6], 0.05, '#8a6a42', 0.014, 6); h.rod([-0.3, 0, 0.5], [-0.3, 2.9, 0.5], 0.05, '#a3a8ae', 0.014, 8); h.cyl(-0.3, 0.06, 0.5, 0.26, 0.22, 0.12, '#8f8d85', 0.016, 12);
      h.box(-2.9, 0.45, 0.2, 1.8, 0.1, 0.5, '#b98552', 0.02); for (const s of [-1, 1]) h.box(-2.9 + s * 0.66, 0.2, 0.2, 0.12, 0.4, 0.42, '#8f8d85', 0.014);
    });
    k.sign('好漢坡', 59.7, 2.62, 0.6, 1.5, 0.56, { back: '#2f6f4f', ink: '#fffaf0', font: '"Noto Sans TC",sans-serif' }); grove(k, [[56, -5, 1.2], [66.4, -6, 1.3], [59, -9, 1.5]]);
    /* 兩座小模型 */
    k.group(90, 0, 0, 0, () => { piece(k, 0, 0, 0, 0, h => { h.box(0, 0.06, 0, 6, 0.12, 2.6, '#b17c50', 0.03); h.at(-1.25, 0.12, 0, 0.25, () => { const was = h.m; h.m = was.clone().scale(new k.THREE.Vector3(0.72, 0.72, 0.72)); sitter(h); h.m = was; }); }); }); horse(91.25, 0.12, 0, 0.36, -0.35);
  },
};
