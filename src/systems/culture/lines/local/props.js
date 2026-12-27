/**
 * 木柵線放在校園裡的東西。格式看 systems/culture/sets.js 開頭。
 *   茶攤（cart.js）、河上轉圈的葉子船、淺水裡的白鷺鷥、堤防上的扁擔、挑回來的兩籃茶、攤子最前面的茶罐
 * 合計同時在場 12 次繪製以內：扁擔和籃子不會跟茶罐同時出現。
 */
import * as THREE from 'three';
import { bundle, mold, tin } from '../../../../world/past/bits.js';
import { egret } from '../../../../world/past/people.js';
import { GRAD, canvasTex } from '../../../../render/kit.js';
import { teaCart, teaCartTick } from './cart.js';
import { TIN, sticker } from './art.js';

const CART = { x: 192, z: 12, y: 0, face: 0 }   /* 指南路這一側的人行道旁；馬路對面 z 超過 29.5 走不過去 */, did = step => `culture_local_${step}`, WOOD = '#a57a4f', DARK = '#7a5636';
/** 一籃茶葉，放在地上 */
export function basket(h, x, y, z, s = 1) {
  h.lathe(x, y, z, [[0, 0], [0.2 * s, 0], [0.3 * s, 0.34 * s], [0, 0.34 * s]], '#b98552', 0.016, 14); h.lathe(x, y + 0.31 * s, z, [[0.31 * s, 0], [0.33 * s, 0.03], [0.31 * s, 0.06], [0.27 * s, 0.03]], DARK, 0, 14);
  for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.062 * Math.sqrt(i) * s; h.bud(x + Math.sin(a) * r, y + (0.4 - r * 0.3) * s, z + Math.cos(a) * r, 0.1 * s, i % 2 ? '#8fb352' : '#6f9a45'); }
  const q = [[-0.31, 0.34], [-0.17, 0.5], [0, 0.54], [0.17, 0.5], [0.31, 0.34]]; for (let i = 0; i < 4; i++) h.rod([x + q[i][0] * s, y + q[i][1] * s, z + 0.05 * s], [x + q[i + 1][0] * s, y + q[i + 1][1] * s, z + 0.05 * s], 0.016, DARK, 0.007, 5);   // 繩子鬆鬆地搭在茶葉上
}
/** 扁擔橫放在兩籃茶上，旁邊一張紙條壓著石頭 */
const pole = () => mold(h => { basket(h, -0.62, 0, 0, 1.25); basket(h, 0.62, 0, 0.1, 1.25); h.rod([-1.2, 0.72, -0.02], [1.2, 0.72, 0.12], 0.05, '#c9a25a', 0.015, 8); h.box(0.05, 0.03, 0.62, 0.46, 0.02, 0.34, '#fbf8f0', 0.012, 0.3); h.box(0.05, 0.045, 0.6, 0.3, 0.01, 0.03, '#2a2c4a', 0, 0.3); h.box(0.03, 0.045, 0.68, 0.24, 0.01, 0.03, '#2a2c4a', 0, 0.3); h.ball(0.24, 0.07, 0.55, [0.09, 0.06, 0.08], '#a8a091', 0.01, 8); });
/** 一片大葉子，在水上慢慢轉 */
const leaf = () => mold(h => { h.lathe(0, 0.012, 0, [[0.84, 0], [0.79, 0.004]], '#dcebec', 0, 24); h.ball(0, 0.05, 0, [0.62, 0.07, 0.27], '#8fb352', 0.024, 14); h.box(0, 0.115, 0, 1.0, 0.02, 0.03, '#5b7f3a', 0); for (const s of [-0.28, 0, 0.28]) for (const k of [-1, 1]) h.box(s + 0.06, 0.112, k * 0.1, 0.2, 0.016, 0.022, '#5b7f3a', 0, k * -0.7); h.rod([0.6, 0.06, 0], [0.86, 0.2, 0], 0.024, '#5b7f3a', 0.01, 6); });
/** 兩隻白鷺鷥和腳邊的水紋，合成兩次繪製 */
const birds = () => {
  const top = new THREE.Group(); let at = top; const k = { root: top, group(x, y, z, turn, fn) { const g = new THREE.Group(), was = at; g.position.set(x, y, z); g.rotation.y = turn || 0; was.add(g); at = g; try { fn?.(); } finally { at = was; } return g; } };
  bundle(k, '白鷺鷥', () => { egret(k, 0, 0, -1.9, { s: 1.7 }); egret(k, 1.1, -1.5, 2.6, { s: 1.45 }); at.add(mold(h => h.ground(() => { for (const [x, z, q] of [[0, 0, 1], [1.1, -1.5, 0.85]]) h.lathe(x, 0.315, z, [[0.52 * q, 0], [0.45 * q, 0.004]], '#dcebec', 0, 20); }))); }, { cast: false }); return top;
};
/** 玩家選的茶罐，比別的罐子大一號 */
const mine = id => () => { const g = mold(h => { h.box(0, 0.02, 0, 0.5, 0.04, 0.44, WOOD, 0.012); tin(h, 0, 0.04, 0, { r: 0.18, t: 0.46, col: TIN[id], band: '#d8b454', seg: 20 }); }); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.187, 0.187, 0.27, 12, 1, true, -0.75, 1.5), new THREE.MeshToonMaterial({ map: canvasTex(256, 256, sticker(id)), gradientMap: GRAD })); m.position.y = 0.272; g.add(m); return g; };
/** 攤子上的一個位置（攤子自己的左右、前後）→ 校園座標 */
const onCart = (dx, y, dz) => ({ x: CART.x + dx * Math.cos(CART.face) + dz * Math.sin(CART.face), y, z: CART.z - dx * Math.sin(CART.face) + dz * Math.cos(CART.face), face: CART.face });

export const props = [
  { id: 'local-cart', room: null, ...CART, solid: [1.2, 0.6], build: teaCart, tick: teaCartTick },
  { id: 'local-leaf', room: null, x: 207.4, y: -0.44, z: -14.8, face: 0.4, build: () => { const g = leaf(); g.children.forEach(c => c.scale.setScalar(1.5)); return g; }, tick: (n, t) => { n.rotation.y = 0.4 + t * 0.45; n.position.set(207.4 + Math.sin(t * 0.21) * 0.7, -0.44 + Math.sin(t * 1.3) * 0.02, -14.8 + Math.cos(t * 0.17) * 0.8); } },
  { id: 'local-egret', room: null, x: 203.8, y: -0.74, z: -50.6, face: 0, build: birds },
  { id: 'local-pole', room: null, x: 186.7, y: 2, z: -10.6, face: -1.1, solid: 0.8, when: ask => ask.has(did('ferry')) && !ask.has(did('carry')), build: pole },
  { id: 'local-baskets', room: null, ...onCart(2.5, 0, 0.3), when: ask => ask.has(did('carry')) && !ask.has(did('tin')), build: () => mold(h => { basket(h, 0, 0, 0, 1.25); basket(h, 0.1, 0, -0.95, 1.25); }) },
  ...Object.keys(TIN).map(id => ({ id: `local-tin-${id}`, room: null, ...onCart(0.27, 0.85, 0.27), now: true, when: ask => ask.has(did('tin')) && ask.pick('local-tin') === id, build: mine(id) })),
];
