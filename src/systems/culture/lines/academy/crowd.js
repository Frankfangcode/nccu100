/**
 * 走小路的同學，一群人合成一個網格，只畫三次。座標跟 trail.js 一樣，以草地中間為原點。
 *   strollers()   平常在草地上來來去去的四個人，會走到主角旁邊，所以做得細；一幀捏一個，走近的時候才不會頓
 *   makeCrowd()   岔路口實驗的九個人（前八個是路人，第九個是小遲，穿紅鞋子）。鏡頭遠，用省面數的版本；打開實驗才蓋，用完要 dispose()
 */
import * as THREE from 'three';
import { person, troupe } from '../../../../world/past/people.js';
import { LINE } from './trail.js';

const LOOKS = [['#d98a94', '#5b4a5e', 'long'], ['#6fa3c4', '#4a5570', 'side'], ['#8fb06a', '#4b4f5e', 'bob'], ['#eeece4', '#33466e', 'bun'], ['#a48cc0', '#4a5570', 'short'], ['#d8784a', '#3c4a60', 'side'], ['#7fb3a8', '#5d5548', 'bob'], ['#e58a8f', '#4b4f45', 'short'], ['#e9b949', '#3b4a66', 'short']];
export const PEOPLE = 8, CHI = 8;
/** 沿著折線走：s 是走了幾公尺，回傳位置和方向 */
export function route(pts) {
  const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const len = S.at(-1);
  return { len, at(s) { s = Math.max(0, Math.min(len, s)); let i = 1; while (i < S.length - 1 && S[i] < s) i++; const a = pts[i - 1], b = pts[i], u = (s - S[i - 1]) / (S[i] - S[i - 1] || 1); return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, turn: Math.atan2(b[0] - a[0], b[1] - a[1]) }; } };
}
/** 行政大樓側門 → 步道 → 小路 → 綜合院館門口 */
export const DOOR = [[-25.2, 4.8], [-21.6, 4.4], [-19.4, 2.6]];
const DAILY = route([...DOOR, ...LINE, [21, -1.4], [24.2, -2.6]]);

/** 一個一個捏，每捏好一個就停一下；最後合併。回傳可以指揮的一群人 */
function* build(looks, far) {
  const root = new THREE.Group(); let parent = root;
  const k = { root, group(x, y, z, turn, fn) { const g = new THREE.Group(), was = parent; g.position.set(x, y, z); g.rotation.y = turn || 0; was.add(g); parent = g; try { fn?.(); } finally { parent = was; } return g; } };
  const act = troupe(k), list = []; for (const [i, [top, pants, style]] of looks.entries()) { list.push(person(k, 0, 0, { act, top, pants, style, far, shoe: i === CHI ? '#d8433f' : i % 2 ? '#f0ece2' : '#4a3528' })); yield; }
  const { dispose } = act.done();
  root.traverse(o => { if (!o.isSkinnedMesh) return; o.frustumCulled = true; o.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 3), 32); o.castShadow = !o.material.transparent && o.material.side !== THREE.BackSide; });
  const turned = new Float32Array(list.length);
  return {
    root,
    /** 第 i 個人站在哪裡；step 是走了幾公尺（腿跟著擺），size 0 就看不到 */
    put(i, p, step, size = 1) {
      const m = list[i], w = Math.sin(step * 2.6) * 0.62; m.g.visible = size > 0; m.g.scale.setScalar(Math.max(0.001, size) * 1.02); m.g.position.set(p.x, size > 0 ? Math.abs(Math.cos(step * 2.6)) * 0.04 : -9, p.z);
      const d = Math.atan2(Math.sin(p.turn - turned[i]), Math.cos(p.turn - turned[i])); turned[i] = step < 0.2 ? p.turn : turned[i] + d * 0.2; m.g.rotation.y = turned[i]; m.legL.rotation.x = -w; m.legR.rotation.x = w; m.armL.rotation.x = w * 0.8; m.armR.rotation.x = -w * 0.8;
    },
    dispose() { dispose(); root.traverse(o => { if (o.isSkinnedMesh) o.geometry.dispose(); }); },
  };
}
export function makeCrowd() { const steps = build(LOOKS, true); for (;;) { const s = steps.next(); if (s.done) return s.value; } }

const away = { x: 0, z: 0, turn: 0 };
/** 平常那四個人：在小路上來回，走進門就不見，過一會兒再出來。回傳的 walk(秒, 主角的位置) 每一幀叫一次，主角靠太近會繞開 */
export function strollers() {
  const root = new THREE.Group(), steps = build(LOOKS.slice(0, 4), false); let crowd = null;
  const walk = (t, me = null) => { if (crowd) for (let i = 0; i < 4; i++) {
    const v = 1.5 + i * 0.13, rest = DAILY.len + 14, s = (t * v + i * 17.3) % rest, back = i % 2 === 1; if (s > DAILY.len) { crowd.put(i, away, 0, 0); continue; }
    const p = DAILY.at(back ? DAILY.len - s : s); if (back) p.turn += Math.PI; p.z += back ? -0.32 : 0.28;
    if (me) { const x = p.x - me.x, z = p.z - me.z, gap = Math.hypot(x, z) || 0.01; if (gap < 1.4) { p.x = me.x + x / gap * 1.4; p.z = me.z + z / gap * 1.4; } }
    crowd.put(i, p, s, Math.min(1, s * 1.4, (DAILY.len - s) * 1.4));
  } };
  // 不靠道具的 tick：玩家設定減少動態時，人也要在，只是站著不動
  const next = () => { const s = steps.next(); if (!s.done) { requestAnimationFrame(next); return; } crowd = s.value; walk(9); root.add(crowd.root); }; requestAnimationFrame(next);
  return { root, walk };
}
