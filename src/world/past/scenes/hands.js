/**
 * 一雙伸向天空的手，從精神堡壘的兩座拱後面慢慢升起來。山上教學區的世界座標。
 * 石頭的顏色、圓潤的手指：是「紀念碑變成的手」，不是真人的手。掌心微微相對，手指往天空張開，像捧著什麼。
 *
 * stage.place  廣場、雙拱、樹（示意版）。時光相機會把它藏起來，直接用真的山上教學區
 * stage.arms   兩隻手和地上的光。rise(0～1) 控制升多高，0 完全在地面下
 */
import { field, piece } from '../bits.js';
import { MEMORIAL, centuryPlaza, memorial } from '../landmarks.js';
import { troupe } from '../people.js';

const STONE = '#d3c8b0', SEAM = '#a79c86', DEPTH = 13.4, BACK = -2.15, SIZE = 1.2;   // 後面兩公尺多就是一棵大樹，手要站在樹前面
/** 一隻手，站在原點往上。d = -1 左手、1 右手（左右對稱）；掌心朝中間，拇指靠近看的人 */
function hand(h, d) {
  const S = STONE, O = 0.055, X = ([x, y, z]) => [-d * x, y, z], limb = (a, b, r0, r1, n = 11) => h.limb(X(a), X(b), r0, r1, S, O, n);
  limb([0, -1.2, 0], [0.1, 4.5, 0], 1.02, 0.74, 16); for (const y of [0.9, 2.1, 3.3]) h.lathe(-d * (0.02 + y * 0.018), y, 0, [[1.005 - y * 0.05, -0.03], [1.005 - y * 0.05, 0.03]], SEAM, 0, 18);
  h.ball(-d * 0.12, 5.75, 0, [0.62, 1.28, 1.16], S, O, 16); h.ball(-d * 0.3, 5.35, 0.42, [0.5, 0.86, 0.62], S, 0, 12);
  /* 四根手指：指根在掌緣排開，指尖往外張、微微往掌心彎 */
  for (const [z, y, l, lean, r] of [[0.72, 6.62, 1.5, 0.2, 0.24], [0.25, 6.86, 1.78, 0.07, 0.25], [-0.25, 6.8, 1.66, -0.07, 0.245], [-0.7, 6.5, 1.3, -0.2, 0.22]]) { const b = [0.06, y + l * 0.44, z + lean * 0.62]; limb([0.1, y - 0.5, z * 0.92], b, r * 1.34, r * 1.2); limb(b, [0.34, y + l, z + lean * 1.25], r * 1.2, r * 0.98); }
  limb([0.34, 5.1, 0.86], [0.5, 5.85, 1.62], 0.42, 0.34); limb([0.5, 5.85, 1.62], [0.6, 6.7, 1.92], 0.34, 0.27);
}
export default {
  title: '一雙伸向天空的手', bounds: 21, center: [MEMORIAL.x, MEMORIAL.z],
  build(k) {
    const { x, y, z, turn } = MEMORIAL, s = Math.sin(turn), c = Math.cos(turn), { THREE } = k;
    const { group: place } = centuryPlaza(k); place.add(memorial(k)); field(k, { y: y - 2.4, col: '#7aa659' });
    const arms = k.group(x + s * BACK, y, z + c * BACK, turn, () => {}); arms.name = '手'; const act = troupe(k, arms);
    const lift = act.joint(0, 0, 0, 0, () => { for (const d of [-1, 1]) { const g = act.joint(d * 3.2, 0, 0, -d * 0.55, () => piece(k, 0, 0, 0, 0, h => hand(h, d))); g.scale.setScalar(SIZE); act.tick(t => { g.rotation.z = d * (0.085 + Math.sin(t * 0.8) * 0.006); }); }
      for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 1 + (i % 5) * 0.62, m = act.joint(0, 0, 0, 0, () => piece(k, 0, 0, 0, 0, h => h.ground(() => h.bud(0, 0, 0, 0.13, '!#ffeeb8')))); act.tick(t => { const u = (t * 0.07 + i * 0.137) % 1; m.position.set(Math.sin(a + t * 0.12) * r, 2.5 + u * 9, Math.cos(a + t * 0.12) * r + 1.5); m.scale.setScalar(Math.sin(u * Math.PI)); }); } });
    /* 地上的光：一圈淡淡的亮，和往上飄的小光點 */
    const ring = new THREE.Mesh(new THREE.CircleGeometry(5.6, 40), k.basic({ color: '#fff1c4', transparent: true, opacity: 0, depthWrite: false, map: k.canvasTex(128, 128, g => { const q = g.createRadialGradient(64, 64, 4, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.55, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }) })); ring.geometry.userData.own = true; ring.rotation.x = -Math.PI / 2; ring.position.y = 0.4; ring.name = '光'; arms.add(ring);
    let up = 1; const rise = v => { up = Math.max(0, Math.min(1, v)); const e = up * up * (3 - 2 * up); lift.position.y = -DEPTH * (1 - e); arms.visible = up > 0.001; ring.material.opacity = 0.5 * Math.sin(Math.min(1, up * 1.25) * Math.PI * 0.5) * (1 - 0.35 * up); };
    const live = act.done(); rise(1); return { ...live, place, arms, rise };
  },
  views: { card: [-35.4, 18.6, 27, -43, 22.4, 12.4, 46] },
};
