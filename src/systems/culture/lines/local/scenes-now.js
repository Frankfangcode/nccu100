/**
 * 兩個小場景：
 *   local-tins    四種圖案的茶罐（boat、egret、leaf、hen 四個取景），選茶罐時的照片
 *   local-bridge  今天的道南橋。不自己蓋東西，直接拍現在的校園（base: 'campus'）
 */
import { C, bundle, hills, field, grove, piece, pot, terraces, tin } from '../../../../world/past/bits.js';
import { GRAD } from '../../../../render/kit.js';
import { TIN, sticker } from './art.js';

const LIST = ['boat', 'egret', 'leaf', 'hen'], VIEW = [0.42, 1.62, 2.75, 0.06, 1.23, 0, 34];
export const tins = {
  title: '茶罐', bounds: 6, center: [0, 0],
  build(k) {
    hills(k); field(k); terraces(k, -16, -34, { y: -1, r: 24, steps: 6, rise: 1.7, a0: -0.9, a1: 1.5, seg: 14 }); terraces(k, 22, -38, { y: -1, r: 26, steps: 7, rise: 1.7, a0: -1.5, a1: 0.7, seg: 14 }); grove(k, [[-7, -10, 1.2], [8, -12, 1.3]]);
    piece(k, 0, 0, 0, 0, h => {
      h.box(0, 0.7, 0, 5.4, 0.16, 2.4, '#a57a4f', 0.02); for (let j = -3; j < 4; j++) h.flat(j * 0.75, 0.782, 0, 0.014, 2.4, '#8a6340');
      h.lathe(0.86, 0.78, 0.46, [[0, 0], [0.2, 0], [0.28, 0.05], [0, 0.05]], '#b98552', 0.01, 18); for (let n = 0; n < 26; n++) { const a = n * 2.4, r = 0.042 * Math.sqrt(n); h.ball(0.86 + Math.sin(a) * r, 0.86 - r * 0.16, 0.46 + Math.cos(a) * r, 0.045, n % 3 ? '#4a5a34' : '#6b7a42', 0.006, 6); }
      h.lathe(-0.86, 0.78, 0.4, [[0, 0], [0.09, 0], [0.16, 0.17], [0.145, 0.175], [0.12, 0.12], [0, 0.12]], C.white, 0.01, 18); h.lathe(-0.86, 0.905, 0.4, [[0.135, 0], [0, 0.002]], '#c9862f', 0, 18); pot(h, 1.3, 0.78, -0.5, { s: 1.6, turn: 0.4 });
    });
    const four = Object.fromEntries(LIST.map(id => [id, bundle(k, `茶罐-${id}`, () => {
      piece(k, 0, 0, 0, 0, h => tin(h, 0, 0.78, 0, { r: 0.42, t: 1.0, col: TIN[id], band: '#d8b454', seg: 28 }));
      const m = new k.THREE.Mesh(new k.THREE.CylinderGeometry(0.434, 0.434, 0.6, 18, 1, true, -0.7, 1.4), new k.THREE.MeshToonMaterial({ map: k.canvasTex(256, 256, sticker(id)), gradientMap: GRAD })); m.geometry.userData.own = true; m.name = '貼紙'; m.position.set(0, 1.28, 0); k.group(0, 0, 0, 0.16, () => {}).add(m);
    })]));
    const look = name => { for (const id of LIST) four[id].visible = id === name; }; look('boat'); return { look };
  },
  views: Object.fromEntries(LIST.map(id => [id, VIEW])),
};
export const bridge = { title: '今天的道南橋', base: 'campus', alone: true, build() {}, views: { card: [203.5, 3.4, -7, 224, 0.9, 22, 50] } };
