/**
 * 阿茶的小茶攤：木推車、火爐上冒煙的茶壺、茶罐、布招寫「茶」。給 props 用，正面朝 +z，大約寬 2.6、深 1.3、高 2.6 公尺。
 *
 *   import { teaCart, teaCartTick } from './cart.js';
 *   export const props = [{ id: 'local-cart', place: 'local-cha', face: 0, solid: [1.2, 0.6], build: teaCart, tick: teaCartTick }];
 *
 * 阿茶站在攤子後面（道具的 -z 那一側，大約往右 0.12、往後 1.05，臉剛好露在茶罐和火爐中間）或左邊；客人站在正面。右前方有兩張小板凳。
 * 繪製 5 次：木頭和茶具 1、描邊 1、布招 1、布招背面 1、煙 1。
 */
import * as THREE from 'three';
import { C, label, mold, pot, tin } from '../../../../world/past/bits.js';
import { toon } from '../../../../render/kit.js';

const PUFF = new THREE.IcosahedronGeometry(1, 1), N = 6, SPOUT = [0.86, 1.36, 0.02], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
function puffs(mesh, t) { for (let i = 0; i < N; i++) { const u = (t * 0.3 + i / N) % 1, s = 0.075 * Math.sin(Math.min(1, u * 1.2) * Math.PI) * (0.7 + u * 1.2); P.set(SPOUT[0] + Math.sin(u * 4.4 + i) * 0.08 * (0.3 + u), SPOUT[1] + u * 0.8, SPOUT[2] + Math.cos(u * 3 + i * 2) * 0.05); mesh.setMatrixAt(i, M.compose(P, Q, S.setScalar(Math.max(0.001, s)))); } mesh.instanceMatrix.needsUpdate = true; }

export function teaCart(kit) {
  const WOOD = '#a57a4f', DARK = '#7a5636', RED = '#a8453a';
  const g = mold(h => {
    /* 推車 */
    h.box(0, 0.8, 0, 2.2, 0.1, 0.96, '#b98552', 0.018); h.box(0, 0.56, 0, 2.08, 0.4, 0.84, WOOD, 0.018); for (let i = 0; i < 6; i++) h.face(-0.87 + i * 0.348, 0.56, 0.426, 0.3, 0.34, i % 2 ? '#b0855a' : '#9c7048'); for (const s of [-1, 1]) h.box(s * 0.92, 0.2, -0.3, 0.09, 0.4, 0.09, DARK, 0.012);
    for (const s of [-1, 1]) { h.lathe(s * 0.72, 0.34, 0.49, [[0, -0.035], [0.34, -0.035], [0.34, 0.035], [0, 0.035]], DARK, 0.016, 18, false, 0, 0, Math.PI / 2); h.lathe(s * 0.72, 0.34, 0.53, [[0.27, -0.012], [0.27, 0.012], [0, 0.012]], '#b98552', 0, 18, false, 0, 0, Math.PI / 2); for (let i = 0; i < 4; i++) h.box(s * 0.72, 0.34, 0.548, 0.05, 0.54, 0.012, DARK, 0, 0, i * Math.PI / 4); h.lathe(s * 0.72, 0.34, 0.56, [[0, -0.03], [0.07, -0.03], [0.07, 0.03], [0, 0.03]], C.yellow, 0.01, 10, false, 0, 0, Math.PI / 2); }
    for (const s of [-1, 1]) h.rod([-1.08, 0.76, s * 0.34], [-1.62, 0.92, s * 0.34], 0.035, DARK, 0.012, 7);
    /* 棚子：四根竹竿、條紋布 */
    for (const a of [-1, 1]) for (const b of [-1, 1]) h.rod([a * 1.02, 0.84, b * 0.42], [a * 1.02, b > 0 ? 2.12 : 2.32, b * 0.42], 0.032, C.bamboo, 0.011, 7);
    for (let i = 0; i < 8; i++) { const u = -1.24 + i * 0.31, c = i % 2 ? '#e0d2b2' : '#4f7a5a', q = [[u, 2.36, -0.62], [u, 2.1, 0.76], [u + 0.31, 2.1, 0.76], [u + 0.31, 2.36, -0.62]]; h.quad(...q, c); h.quad(...q.slice().reverse(), c); const v = [[u, 2.1, 0.76], [u + 0.155, 1.96, 0.77], [u + 0.31, 2.1, 0.76]]; h.tri(...v, c); h.tri(v[2], v[1], v[0], c); }
    /* 後面的架子和茶罐 */
    h.box(-0.5, 1.32, -0.36, 1.0, 0.05, 0.24, WOOD, 0.012); for (const s of [-1, 1]) h.box(-0.5 + s * 0.46, 1.08, -0.36, 0.05, 0.46, 0.2, DARK, 0.01); [['#3f6a55', -0.86], [RED, -0.62], ['#c99a3c', -0.38], ['#3f5a78', -0.14]].forEach(([c, x]) => tin(h, x, 1.345, -0.36, { col: c, r: 0.105, t: 0.25 })); [['#c99a3c', -0.62], ['#3f6a55', -0.36]].forEach(([c, x]) => tin(h, x, 0.85, -0.3, { col: c, r: 0.105, t: 0.24 }));
    /* 火爐與大茶壺 */
    h.lathe(0.7, 0.85, 0.02, [[0, 0], [0.17, 0], [0.2, 0.12], [0.18, 0.2], [0, 0.2]], '#8c5a48', 0.012, 14); h.face(0.7, 0.93, 0.215, 0.13, 0.07, '#ffb04a'); pot(h, 0.62, 1.05, 0.02, { s: 1.15, col: '#59616a' });
    /* 檯面：茶盤、小茶壺、杯子、一碟茶葉 */
    h.lathe(-0.12, 0.85, 0.18, [[0, 0], [0.27, 0], [0.29, 0.03], [0, 0.03]], '#8a6a42', 0.01, 18); pot(h, -0.2, 0.875, 0.16, { s: 0.72 }); for (const [x, z] of [[0.02, 0.26], [0.06, 0.12], [-0.06, 0.34]]) h.lathe(x, 0.88, z, [[0, 0], [0.026, 0], [0.043, 0.05], [0, 0.05]], C.white, 0.006, 9);
    h.lathe(-0.74, 0.85, 0.2, [[0, 0], [0.15, 0], [0.18, 0.045], [0, 0.045]], C.woodPale, 0.01, 14); for (let i = 0; i < 18; i++) { const a = i * 2.4, r = 0.032 * Math.sqrt(i); h.bud(-0.74 + Math.sin(a) * r, 0.92 - r * 0.2, 0.2 + Math.cos(a) * r, 0.034, i % 3 ? '#4a5a34' : '#6b7a42'); }
    /* 布招的竹竿、小板凳 */
    h.rod([1.26, 0, 0.5], [1.26, 2.72, 0.5], 0.036, C.bamboo, 0.012, 7); h.rod([1.2, 2.6, 0.5], [1.86, 2.6, 0.5], 0.024, C.bamboo, 0.01, 6); h.box(1.08, 0.62, 0.5, 0.4, 0.05, 0.05, DARK, 0.008);
    for (const [x, z, r] of [[0.5, 1.12, 0.2], [-0.42, 1.2, -0.25]]) h.at(x, 0, z, r, () => { h.box(0, 0.33, 0, 0.46, 0.06, 0.3, C.woodPale, 0.012); for (const s of [-1, 1]) h.box(s * 0.16, 0.16, 0, 0.06, 0.32, 0.24, DARK, 0.01); });
  });
  const flag = label(kit, '茶', 1.56, 2.1, 0.515, 0.6, 0.92, { back: RED, ink: '#fbf3dc', font: '"Noto Serif TC","Songti TC",serif' }), back = new THREE.Mesh(flag.geometry, flag.material); back.position.set(1.56, 2.1, 0.485); back.rotation.y = Math.PI; g.add(flag, back);
  const smoke = new THREE.InstancedMesh(PUFF, toon('#e9e8e2'), N); smoke.name = '茶煙'; smoke.frustumCulled = false; puffs(smoke, 1.4); g.add(smoke); g.userData.smoke = smoke; g.userData.flags = [flag, back]; return g;
}
/** 煙往上飄、布招輕輕晃 */
export function teaCartTick(node, t) { const { smoke, flags } = node.userData; if (!smoke) return; puffs(smoke, t); flags[0].rotation.z = Math.sin(t * 1.5) * 0.035; flags[1].rotation.z = -flags[0].rotation.z; }
