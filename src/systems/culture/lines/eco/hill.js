/**
 * 紙箱小山：小岳用紙箱做的模型。前面一條水溝、中間空掉一棵樹、後面一座有玻璃的小亭子，三種動物各走各的路。
 * 給「想辦法」的玩法（model.js）和小照片用。build 回傳的 run(哪一個, 走了多少 0～1, 有沒有裝) 決定動物在哪裡；install(哪一個, 要不要) 裝上或拿掉。
 */
import * as THREE from 'three';
import { basic, canvasTex } from '../../../../render/kit.js';
import { bundle, piece } from '../../../../world/past/bits.js';
import { troupe } from '../../../../world/past/people.js';
import { glider, owlFlying, pangolin } from './animals.js';
import { bigTree, drawGlass } from './land.js';

const BOX = '#b48a58', BOX2 = '#a57a4f', G1 = '#6f9548', G2 = '#7ba351', G3 = '#88ad5a', clamp = v => Math.max(0, Math.min(1, v)), ease = v => { v = clamp(v); return v * v * (3 - 2 * v); }, mix = (a, b, v) => a + (b - a) * v;
/** 一層瓦楞紙：上面塗綠色，邊邊看得到紙箱的顏色 */
function sheet(h, pts, y0, y1, top) {
  const n = pts.length; h.ground(() => { const c = [pts.reduce((s, p) => s + p[0], 0) / n, pts.reduce((s, p) => s + p[1], 0) / n]; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; h.tri([c[0], y1, c[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], top); } });
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; h.quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], BOX); const l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(l / 0.16)); for (let j = 0; j < m; j++) { const u = (j + 0.5) / m, w = 0.025 / l, p = v => [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v], [e, f] = p(u - w), [g, q] = p(u + w), nx = (b[1] - a[1]) / l * -0.004, nz = (b[0] - a[0]) / l * 0.004; h.quad([g + nx, y0 + 0.03, q + nz], [e + nx, y0 + 0.03, f + nz], [e + nx, y1 - 0.03, f + nz], [g + nx, y1 - 0.03, q + nz], '#8a6a42'); } }
}
const blob = (cx, cz, rx, rz, k = 0, n = 22) => Array.from({ length: n }, (_, i) => { const a = -i / n * 6.2832, w = 1 + Math.sin(a * 3 + k) * 0.07 + Math.sin(a * 2 + k * 2) * 0.05; return [cx + Math.cos(a) * rx * w, cz + Math.sin(a) * rz * w]; });
const DITCH = { x0: -0.55, x1: 0.35, y: -0.5 }, TREE_A = [-2.45, -0.35], TREE_B = [2.5, -0.5], NEW = [0.05, -0.62], HUT = [0.75, -2.05], NEST = [2.7, -2.25], FACE = 0.8;   // FACE：玻璃朝左前方轉多少，正面看得到點點

export const hill = {
  title: '紙箱做的小山', bounds: 7, sky: 'none',
  build(k) {
    const act = troupe(k);
    k.box(0, -1.32, -0.4, 30, 0.3, 10.4, '#8a6242', 0.05); k.box(0, 3, -5.6, 44, 20, 0.2, '#b9b8a4', 0); for (let i = 0; i < 5; i++) k.box(0, -1.165, -3.6 + i * 1.6, 30, 0.012, 0.05, '#7a5538', 0);
    piece(k, 0, 0, 0, 0, h => {
      for (const [a, b] of [[-3.4, DITCH.x0], [DITCH.x1, 3.4]]) h.box((a + b) / 2, -0.58, 0.95, b - a, 1.16, 2.5, BOX, 0.03);
      h.box(0, -0.58, -1.75, 6.8, 1.16, 2.9, BOX, 0.03); h.box((DITCH.x0 + DITCH.x1) / 2, -0.83, 0.95, DITCH.x1 - DITCH.x0, 0.66, 2.5, '#8d938f', 0); for (const x of [DITCH.x0, DITCH.x1]) h.box(x, -0.25, 0.95, 0.07, 0.56, 2.52, '#a3a69f', 0.018);
      h.flat((DITCH.x0 + DITCH.x1) / 2, DITCH.y + 0.012, 0.95, 0.5, 2.48, '#6f97a6');
      for (const [a, b] of [[-3.36, DITCH.x0 - 0.05], [DITCH.x1 + 0.05, 3.36]]) h.ground(() => h.quad([a, 0.012, 2.16], [b, 0.012, 2.16], [b, 0.012, -0.3], [a, 0.012, -0.3], G1)); h.ground(() => h.quad([-3.36, 0.012, -0.3], [3.36, 0.012, -0.3], [3.36, 0.012, -3.16], [-3.36, 0.012, -3.16], G1));
      sheet(h, blob(0.1, -1.9, 3, 1.02, 1), 0, 0.24, G2); sheet(h, blob(0.7, -2.1, 2.35, 0.78, 2), 0.24, 0.48, G3); sheet(h, blob(1.1, -2.2, 1.9, 0.6, 3), 0.48, 0.72, G2);
      h.box(-2.2, -0.56, 2.215, 1.5, 0.6, 0.012, '#efe2c4', 0); for (let i = 0; i < 6; i++) h.box(3.41, -0.95 + i * 0.16, 1, 0.01, 0.02, 2.2, BOX2, 0);
      for (const [x, z, s, o] of [[...TREE_A, 0.29, 0.4], [...TREE_B, 0.29, 1.2], [-2.75, -2.4, 0.23, 2], [NEST[0], NEST[1], 0.24, 0.2]]) bigTree(h, x, z < -1.4 ? (x > 2 ? 0.66 : 0.02) : 0.02, z, s, o - 0.4, { hole: x > 2 });
      h.lathe(NEW[0], 0.012, NEW[1], [[0, 0], [0.3, 0], [0.2, 0.09], [0.18, 0.22], [0, 0.22]], '#7a5a43', 0.018, 10); h.cyl(NEW[0], 0.236, NEW[1], 0.15, 0.15, 0.01, '#d8b58a', 0, 12);
      h.ball(2.75, 0.1, 1.25, [0.52, 0.42, 0.42], G2, 0.022, 9); h.ball(2.32, 0.15, 1.25, [0.05, 0.19, 0.19], '#5e4632', 0.012, 9); h.ball(2.3, 0.14, 1.25, [0.04, 0.145, 0.145], '#2f2430', 0, 9);
      h.rod([-1.35, 0.2, -2.02], [-1.35, 1.14, -2.02], 0.045, '#8a6a42', 0.012, 6); h.rod([-1.55, 1.14, -2.02], [-1.15, 1.14, -2.02], 0.035, '#8a6a42', 0.01, 6);   // 貓頭鷹站的木桿
      h.at(HUT[0], 0.72, HUT[1], Math.PI - FACE, () => { for (const x of [-0.5, 0.5]) for (const z of [-0.32, 0.32]) h.box(x, 0.42, z, 0.055, 0.9, 0.055, '#8a6a42', 0.012); h.gable(0, 0.86, 0, 1.3, 0.96, 0.28, '#8f5645', 0.02); for (const y of [0.1, 0.8]) h.box(0, y, -0.32, 1, 0.04, 0.04, '#5c6b70', 0.008); });
      for (const [x, z, s] of [[-3, 1.7, 0.24], [-1.2, 1.9, 0.2], [1.1, 1.85, 0.22], [3, 0.4, 0.2], [-1.4, -0.1, 0.2]]) h.lump(x, 0.08, z, [s, s * 0.8, s], G3, x);
    });
    const label = canvasTex(256, 100, (g, w, h) => { g.fillStyle = '#efe2c4'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a2c4a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 38px "M PLUS Rounded 1c","Noto Sans TC",sans-serif'; g.fillText('小岳的小山', w / 2, 38); g.font = '700 20px "M PLUS Rounded 1c","Noto Sans TC",sans-serif'; g.fillStyle = '#8a6a42'; g.fillText('示意模型', w / 2, 76); });
    const own = g => { g.userData.own = true; return g; }, tag = new THREE.Mesh(own(new THREE.PlaneGeometry(1.46, 0.57)), basic({ map: label })); tag.name = '標籤'; tag.position.set(-2.2, -0.56, 2.226); k.root.add(tag);
    const panes = [false, true].map(dots => { const m = new THREE.Mesh(own(new THREE.PlaneGeometry(0.98, 0.68)), basic({ map: canvasTex(224, 160, (g, w, h) => drawGlass(g, w, h, dots)), side: THREE.DoubleSide })); m.name = dots ? '貼好的玻璃' : '玻璃'; m.position.set(HUT[0] - Math.sin(FACE) * 0.325, 1.17, HUT[1] + Math.cos(FACE) * 0.325); m.rotation.y = -FACE; k.root.add(m); return m; });
    const parts = {
      ramp: bundle(k, '斜坡', () => piece(k, 0, 0, 0, 0, h => { for (const [a, b] of [[[DITCH.x0 - 0.02, 0.05], [-0.16, DITCH.y + 0.05]], [[-0.08, DITCH.y + 0.05], [DITCH.x1 + 0.1, 0.05]]]) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), r = Math.atan2(b[1] - a[1], b[0] - a[0]); h.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 1.25, l, 0.05, 0.62, '#c79a62', 0.012, 0, r); for (let i = 0; i < 5; i++) { const u = (i + 0.5) / 5; h.box(mix(a[0], b[0], u) - Math.sin(r) * 0.035, mix(a[1], b[1], u) + Math.cos(r) * 0.035, 1.25, 0.035, 0.03, 0.62, '#8a6a42', 0, 0, r); } } })),
      tree: bundle(k, '新的樹', () => piece(k, 0, 0, 0, 0, h => { bigTree(h, NEW[0], 0.02, NEW[1], 0.28, 1); for (const a of [0.5, 2.6, 4.7]) h.rod([NEW[0] + Math.sin(a) * 0.32, 0.02, NEW[1] + Math.cos(a) * 0.32], [NEW[0], 0.52, NEW[1]], 0.018, '#d8b58a', 0.008, 5); })),
      dots: panes[1],
    };
    const P = pangolin(k, act, -2.7, 0.02, 1.25, Math.PI / 2, 0.72), S = glider(k, act, 0, 0, 0, 0, 0.62), O = owlFlying(k, act, 0, 0, 0, 0, 0.6); for (const o of [S, O]) o.g.rotation.order = 'YXZ'; P.g.rotation.order = 'YXZ';
    const topA = [TREE_A[0] + 0.4, 1.95, TREE_A[1] + 0.62], topB = [TREE_B[0] - 0.42, 0.98, TREE_B[1] + 0.5], mid = [NEW[0], 1.5, NEW[1] + 0.62], start = [-1.35, 1.32, -1.95], nest = [NEST[0] - 0.42, 1.5, NEST[1] + 0.5];
    const at = { ramp: 0, tree: 0, dots: 0 }, on = { ramp: false, tree: false, dots: false };
    const pose = {
      /** 沒裝：走到溝邊，低頭看，轉身回去。裝了：走下去、走上來、回到洞裡 */
      ramp(u, ok) {
        let x, y = 0.02, tilt = 0, turn = Math.PI / 2, head = 0, size = 0.72; const edge = DITCH.x0 - 0.42;
        if (!ok) { if (u < 0.42) x = mix(-2.7, edge, ease(u / 0.42)); else if (u < 0.6) { x = edge; head = Math.sin((u - 0.42) / 0.18 * Math.PI) * 0.5; } else { x = mix(edge, -2.7, ease((u - 0.66) / 0.34)); turn = Math.PI / 2 - Math.PI * ease((u - 0.58) / 0.1); } }
        else { x = mix(-2.7, 2.42, u < 0.9 ? u / 0.9 : 1); const a = DITCH.x0, b = -0.12, c = DITCH.x1 + 0.08; if (x > a && x < b) { y = mix(0.07, DITCH.y + 0.1, (x - a) / (b - a)); tilt = 0.75; } else if (x >= b && x < c) { y = mix(DITCH.y + 0.1, 0.07, (x - b) / (c - b)); tilt = -0.75; } if (u > 0.88) size = 0.72 * (1 - ease((u - 0.88) / 0.12) * 0.96); }
        P.g.position.set(x, y, 1.25); P.g.rotation.set(tilt, turn, 0); P.g.scale.setScalar(size); P.step(x * 1.4, u > 0 && u < 1 ? 1 : 0); P.head.rotation.x += head;
      },
      /** 沒種：滑到一半，掉頭回去。種了：在新的樹上停一下，再滑一次 */
      tree(u, ok) {
        const fly = (a, b, v, dip = 0.35) => { const e = ease(v); return [mix(a[0], b[0], e), mix(a[1], b[1], e) - Math.sin(v * Math.PI) * dip, mix(a[2], b[2], e)]; }; let p, turn = Math.PI / 2, roll = 0;
        if (!ok) { const far = [-0.35, 1.45, 0.2]; if (u < 0.5) p = fly(topA, far, u / 0.5, 0.05); else { p = fly(far, topA, (u - 0.5) / 0.5, -0.1); turn = Math.PI / 2 + Math.PI * ease((u - 0.42) / 0.16); roll = Math.sin(clamp((u - 0.42) / 0.16) * Math.PI) * 0.6; } }
        else p = u < 0.45 ? fly(topA, mid, u / 0.45) : u < 0.56 ? mid : fly(mid, topB, (u - 0.56) / 0.44);
        S.g.position.set(...p); const rest = u <= 0 || u >= 1 || (ok && u >= 0.45 && u <= 0.56); S.g.rotation.set(rest ? -0.35 : 0.12, turn, roll);
      },
      /** 沒貼：飛到玻璃前面停住，搖搖頭回去。貼了：從屋頂上面繞過去，回到樹洞 */
      dots(u, ok) {
        const fx = HUT[0] - Math.sin(FACE) * 0.95, fz = HUT[1] + Math.cos(FACE) * 0.95; let x, y, z, turn = ok ? Math.PI / 2 : Math.atan2(HUT[0] - start[0], HUT[1] - start[2]);
        if (!ok) { const k1 = u < 0.45 ? ease(u / 0.45) : u < 0.62 ? 1 : 1 - ease((u - 0.62) / 0.38); x = mix(start[0], fx, k1); y = mix(start[1], 1.22, k1); z = mix(start[2], fz, k1) + Math.sin(k1 * Math.PI) * 0.25; if (u > 0.45 && u < 0.62) turn += Math.sin((u - 0.45) / 0.17 * Math.PI * 4) * 0.4; if (u >= 0.6) turn += Math.PI * ease((u - 0.6) / 0.08); }
        else { const e = ease(u); x = mix(start[0], nest[0], e); z = mix(start[2], nest[2], e) - Math.sin(e * Math.PI) * 0.1; y = mix(start[1], nest[1], e) + Math.sin(clamp(e * 1.02) * Math.PI) * 0.8; }
        O.g.position.set(x, y, z); O.g.rotation.set(0.25, turn, 0);
      },
    };
    let clock = 0;
    const api = {
      parts, on, at, glass: panes,
      install(id, yes) { on[id] = yes; parts[id].visible = yes; if (id === 'dots') panes[0].visible = !yes; },
      run(id, u, ok = on[id]) { at[id] = u; pose[id](u, ok); },
      /** 拍小照片：每一個辦法裝好，動物走到一半 */
      look(v) { for (const id of ['ramp', 'tree', 'dots']) { api.install(id, v === id || v === 'all'); api.run(id, v === id || v === 'all' ? { ramp: 0.6, tree: 0.72, dots: 0.42 }[id] : 0); } },
    };
    api.look('main');
    act.tick(t => { clock = t; O.flap(at.dots > 0 && at.dots < 1 ? Math.sin(t * 11) * 0.5 : 0.12 + Math.sin(t * 3) * 0.12); });
    return { ...act.done(), ...api, time: () => clock };
  },
  views: { main: [0, 4.4, 8.2, 0, 0.25, -0.5, 36], ramp: [-1.3, 1.8, 4.2, 0.1, -0.05, 1.1, 34], tree: [0.1, 1.7, 5.2, 0.25, 0.85, -0.5, 40], dots: [-2.0, 2.0, 1.4, 0.75, 1.15, -2.1, 40], all: [0, 4.4, 8.2, 0, 0.25, -0.5, 36] },
};
