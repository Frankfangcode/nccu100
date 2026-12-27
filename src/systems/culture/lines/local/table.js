/**
 * 做茶、泡茶的桌子（給 hands.js 用）。同一把茶葉從頭到尾都在：曬、搖、炒、揉、包、烘，每一步換一種器具，葉子自己變形、變色。
 *
 * build 回傳：
 *   set(步驟)          sun 竹篩、shake 竹篩、fire 鐵鍋、roll 竹蓆、ball 布包、bake 焙籠、pour 泡茶、drink 喝茶
 *   run(0～1)          這一步做到哪裡
 *   hand(x, y, 0～1)   手指在哪裡（-1～1）、有沒有按著：手掌會跟著動，搖的時候竹篩會跟著歪
 *   kick()             翻一下、按一下
 *   fired(-1｜0｜1)     炒得早、剛好、晚；baked(…) 烘得淺、剛好、深
 *   happy()            阿茶笑了
 *   corners(步驟)      取景要放得下的幾個點
 * 器具照製茶的器具簡化，步驟順序照茶業改良場的說法（README.md）。
 */
import { C, bundle, field, grove, hills, mold, piece, terraces, tin } from '../../../../world/past/bits.js';
import { person, steam, troupe } from '../../../../world/past/people.js';
import { GRAD, OUT } from '../../../../render/kit.js';
import { tone } from '../../../../world/past/kit.js';

const T = 0.78, CX = 0.5, PS = 0.72, N = 88, GOLD = 2.39996, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, u) => a + (b - a) * u, ease = u => u * u * (3 - 2 * u);
const HIDE = { drink: 'pour' }, TOOLS = ['tray', 'wok', 'mat', 'cloth', 'oven', 'tea'], USE = { sun: 'tray', shake: 'tray', fire: 'wok', roll: 'mat', ball: 'cloth', bake: 'oven', pour: 'tea', drink: 'tea' };

export default {
  title: '做茶的桌子', bounds: 6, center: [0, 0],
  build(k) {
    const { THREE } = k, act = troupe(k);
    hills(k); field(k); terraces(k, -20, -38, { y: -1, r: 26, steps: 6, rise: 1.7, a0: -0.9, a1: 1.5, seg: 14 }); terraces(k, 24, -42, { y: -1, r: 28, steps: 7, rise: 1.7, a0: -1.5, a1: 0.7, seg: 14 }); grove(k, [[-7.6, -9, 1.2], [8.6, -11, 1.3]]);
    piece(k, 0, 0, 0, 0, h => { h.box(0, T - 0.08, 0, 5.6, 0.16, 2.9, '#a57a4f', 0.02); for (let i = -3; i < 4; i++) h.flat(i * 0.78, T + 0.002, 0, 0.014, 2.9, '#8a6340'); for (const s of [-1, 1]) h.box(s * 2.4, 0.3, 0, 0.22, 0.7, 2.4, C.wood, 0.02); tin(h, -2.15, T, -0.95, { r: 0.24, t: 0.56, col: '#3f6a55', seg: 18 }); tin(h, -1.65, T, -1.12, { r: 0.19, t: 0.4, col: '#a8453a', seg: 16 }); tin(h, 2.2, T, -1.0, { r: 0.22, t: 0.5, col: '#c99a3c', seg: 18 }); });
    /* ---------- 器具 ---------- */
    const weave = (h, r, col = '#c9a06a') => { h.lathe(0, 0, 0, [[0, 0], [r, 0], [r + 0.08, 0.1], [r + 0.02, 0.115], [r - 0.04, 0.035], [0, 0.035]], col, 0.014, 32); for (let i = 1; i < 7; i++) h.lathe(0, 0.037, 0, [[i * r / 7 + 0.012, 0], [i * r / 7, 0.001]], '#a57a4f', 0, 28); for (let i = 0; i < 10; i++) h.box(0, 0.037, 0, 2 * r - 0.1, 0.002, 0.012, '#a57a4f', 0, i * Math.PI / 10); };
    const G = {};
    G.tray = bundle(k, '竹篩', () => piece(k, 0, 0, 0, 0, h => weave(h, 1.12)));
    G.wok = bundle(k, '鐵鍋', () => piece(k, 0, 0, 0, 0, h => { h.lathe(0, 0, 0, [[0, 0], [0.82, 0], [0.95, 0.12], [0.95, 0.34], [0.8, 0.34], [0.8, 0.16], [0, 0.16]], '#9c5f48', 0.016, 22); for (let i = 0; i < 5; i++) h.box(Math.sin(i * 0.5 - 1) * 0.955, 0.17, Math.cos(i * 0.5 - 1) * 0.955, 0.24, 0.02, 0.02, '#7d4838', 0, i * 0.5 - 1); h.lathe(0, 0.2, 0, [[0, 0.04], [0.5, 0.08], [0.86, 0.26], [1.06, 0.46], [1.12, 0.47], [1.12, 0.52], [1.02, 0.52], [0.82, 0.32], [0.48, 0.14], [0, 0.1]], '#4a4f5c', 0.016, 30); for (const s of [-1, 1]) h.box(s * 1.18, 0.7, 0, 0.16, 0.06, 0.3, '#4a4f5c', 0.012); h.box(0, 0.16, 0.93, 0.46, 0.22, 0.08, '#3a2c28', 0.012); }));
    const flames = bundle(k, '火', () => piece(k, 0, 0.06, 0.98, 0, h => { for (const [x, s, c] of [[-0.12, 0.8, '#f08a3c'], [0.1, 1, '#f08a3c'], [0, 0.7, '#ffd05a']]) h.lathe(x, 0, c === '#ffd05a' ? 0.03 : 0, [[0, 0], [0.09 * s, 0.02], [0.07 * s, 0.1 * s], [0, 0.24 * s]], c, 0, 8); })); G.wok.add(flames);
    G.mat = bundle(k, '竹蓆', () => piece(k, 0, 0, 0, 0, h => { h.box(0, 0.02, 0, 2.5, 0.04, 1.7, '#c9b078', 0.014); for (let i = 0; i < 16; i++) h.box(-1.17 + i * 0.156, 0.042, 0, 0.012, 0.004, 1.66, '#a0874f', 0); for (const s of [-1, 1]) h.box(s * 1.22, 0.03, 0, 0.06, 0.06, 1.72, '#8a6340', 0.012); }));
    G.cloth = bundle(k, '布巾', () => piece(k, 0, 0, 0, 0, h => { const c = '#c3d0d6', n = 14, P = (i, r, y) => { const a = i / n * Math.PI * 2, q = r * (1 + (i % 2 ? 0.1 : -0.02)); return [Math.sin(a) * q, y + (i % 2 ? 0.02 : 0), Math.cos(a) * q * 0.86]; }; h.box(0, 0.012, 0, 2.6, 0.02, 1.9, '#b98552', 0.012); for (let i = 0; i < n; i++) { h.tri([0, 0.03, 0], P(i, 0.6, 0.035), P(i + 1, 0.6, 0.035), c); h.quad(P(i, 0.6, 0.035), P(i, 1.0, 0.05), P(i + 1, 1.0, 0.05), P(i + 1, 0.6, 0.035), i % 2 ? '#b2c1c9' : c); } }));
    const ball = k.group(0, 0, 0, 0, () => {}); ball.name = '布球'; G.cloth.add(ball); ball.add(mold(h => { const c = '#c3d0d6'; h.ball(0, 0.5, 0, [0.56, 0.5, 0.56], c, 0.018, 16); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; h.limb([Math.sin(a) * 0.5, 0.62, Math.cos(a) * 0.5], [Math.sin(a) * 0.08, 0.97, Math.cos(a) * 0.08], 0.03, 0.03, '#a5b5be', 0, 5); } h.ball(0, 1.02, 0, [0.15, 0.12, 0.15], c, 0.014, 10); for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + 0.4; h.limb([0, 1.08, 0], [Math.sin(a) * 0.24, 1.26, Math.cos(a) * 0.24], 0.07, 0.03, c, 0.012, 6); } }));
    G.oven = bundle(k, '焙籠', () => piece(k, 0, 0, 0, 0, h => { h.lathe(0, 0, 0, [[0, 0], [0.98, 0], [1.02, 0.08], [0.98, 0.12], [0, 0.12]], '#8f8d85', 0.014, 24); h.lathe(0, 0.12, 0, [[0.92, 0], [0.92, 0.16], [0.86, 0.34], [0.96, 0.62], [0.9, 0.62], [0.8, 0.34], [0, 0.34]], '#c9a06a', 0.016, 26); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; h.rod([Math.sin(a) * 0.925, 0.13, Math.cos(a) * 0.925], [Math.sin(a) * 0.87, 0.45, Math.cos(a) * 0.87], 0.014, '#a57a4f', 0, 4); } for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; h.rod([Math.sin(a) * 0.87, 0.47, Math.cos(a) * 0.87], [Math.sin(a) * 0.965, 0.73, Math.cos(a) * 0.965], 0.014, '#a57a4f', 0, 4); } h.lathe(0, 0.6, 0, [[0, 0], [0.88, 0], [0.88, 0.02], [0, 0.02]], '#b98552', 0, 24); }));
    const coal = new THREE.Mesh(new THREE.CylinderGeometry(0.985, 1.0, 0.07, 24, 1, true), k.toon('#f08a3c', { emissive: '#d8521e', emissiveIntensity: 0.7 })); coal.name = '炭火'; coal.geometry.userData.own = true; coal.position.y = 0.155; G.oven.add(coal);
    /* 泡茶：茶盤、杯子、壺、茶湯、倒出來的水 */
    G.tea = bundle(k, '茶盤', () => piece(k, 0, 0, 0, 0, h => { h.box(0, 0.04, 0, 2.3, 0.08, 1.3, '#8a6342', 0.016); h.flat(0, 0.082, 0, 2.16, 1.16, '#6f4b32'); for (let i = 0; i < 9; i++) h.box(-1.0 + i * 0.25, 0.088, 0, 0.13, 0.012, 1.16, '#9c7048', 0); }));
    const cup = k.group(CX, 0.095, 0.16, 0, () => {}); cup.name = '杯子'; G.tea.add(cup); cup.add(mold(h => { h.lathe(0, 0, 0, [[0, 0], [0.13, 0], [0.13, 0.03], [0.24, 0.3], [0.225, 0.31], [0.12, 0.05], [0, 0.05]], '#eeece4', 0.012, 24); h.lathe(0, 0, 0, [[0.222, 0.244], [0.228, 0.262], [0.216, 0.262]], '#2d4f9e', 0, 24); }));
    const soup = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), k.toon('#c9862f')); soup.name = '茶湯'; soup.geometry.userData.own = true; cup.add(soup); const puddle = new THREE.Mesh(soup.geometry, soup.material); puddle.name = '灑出來'; puddle.position.set(CX, 0.1, 0.24); G.tea.add(puddle);
    const pot = k.group(-0.7, 0.095, 0.1, 0, () => {}); pot.name = '茶壺'; pot.scale.setScalar(PS); G.tea.add(pot); pot.add(mold(h => { const c = '#8a4a34'; h.lathe(0, 0, 0, [[0, 0], [0.24, 0], [0.4, 0.16], [0.44, 0.34], [0.35, 0.53], [0.21, 0.6], [0, 0.6]], c, 0.016, 24, true); h.lathe(0, 0, 0, [[0, 0.575], [0.24, 0.575], [0.19, 0.67], [0, 0.7]], '#9c5a40', 0.012, 18, true); h.ball(0, 0.74, 0, 0.07, '#9c5a40', 0.011, 9); h.limb([0.35, 0.24, 0], [0.62, 0.45, 0], 0.095, 0.058, c, 0.014, 9); h.limb([0.62, 0.45, 0], [0.68, 0.55, 0], 0.058, 0.045, c, 0.014, 9); for (let i = 0; i < 6; i++) { const a = -1.15 + i * 0.46, b = a + 0.46, q = u => [-0.4 - Math.cos(u) * 0.24, 0.32 + Math.sin(u) * 0.2, 0]; h.rod(q(a), q(b), 0.045, c, 0.013, 7); } }));
    const flow = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.017, 1, 8).translate(0, -0.5, 0), soup.material); flow.name = '倒茶'; flow.geometry.userData.own = true; G.tea.add(flow);
    for (const t of TOOLS) { G[t].position.y = T; G[t].visible = false; }
    /* 阿茶：平常一個、笑開一個，換著出現 */
    const looks = { top: '#4f8a63', pants: '#6b5a48', hair: '#3a2c28', style: 'long', glasses: '#8a5a3c', apron: '#e0d2b2', sleeve: 'long', s: 1.32 }, cha = ['', 'happy'].map(face => { const p = person(k, 0.8, -1.72, { act, ...looks, face }); p.busyL = p.busyR = true; return p; });
    /* 手掌：跟著手指走 */
    const palm = [-1, 1].map(s => act.joint(0, -5, 0, 0, () => piece(k, 0, 0, 0, 0, h => { h.ball(0, 0.1, 0, [0.2, 0.09, 0.24], C.skin, 0.014, 11); for (let i = 0; i < 4; i++) h.limb([-0.12 + i * 0.08, 0.09, -0.16], [-0.14 + i * 0.093, 0.06, -0.34], 0.045, 0.036, C.skin, 0.011, 6); h.limb([-s * 0.15, 0.09, -0.02], [-s * 0.26, 0.07, -0.16], 0.046, 0.038, C.skin, 0.011, 6); h.limb([0, 0.12, 0.14], [s * 0.05, 0.2, 0.34], 0.075, 0.08, C.skin, 0.012, 8); h.limb([s * 0.05, 0.2, 0.34], [s * 0.1, 0.34, 0.72], 0.1, 0.12, '#6fb1d6', 0.014, 9); })));
    for (let i = 0; i < 2; i++) steam(k, act, 0, 0, 0, { s: i ? 0.5 : 1.1, n: 4, high: i ? 0.5 : 0.8 }); const fogs = act.root.children.slice(-8); fogs.forEach(g => { g.userData.home = g.position.clone(); });

    /* ---------- 茶葉：88 片，每一步有自己的位置、形狀、顏色 ---------- */
    const geo = new THREE.SphereGeometry(1, 7, 5), leaves = new THREE.InstancedMesh(geo, new THREE.MeshToonMaterial({ gradientMap: GRAD }), N), shell = new THREE.InstancedMesh(geo, OUT, N); geo.userData.own = true; leaves.name = '茶葉'; shell.name = '茶葉的邊'; leaves.castShadow = leaves.receiveShadow = true; for (const m of [leaves, shell]) { m.frustumCulled = false; k.root.add(m); }
    const R = i => (i * 0.618034) % 1, now = new Float32Array(N * 9), goal = new Float32Array(9), tint = new THREE.Color(), a = new THREE.Color(), b = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), W = new THREE.Vector3();
    const COL = { fresh: '#86b84c', soft: '#93b356', edge: '#a8853f', early: '#7fae48', right: '#6f8f42', late: '#8f8440', roll: '#557038', bead: '#4a6538', b0: '#5f7a40', b1: '#5a5a34', b2: '#4a382a' }; for (const n in COL) COL[n] = new THREE.Color(tone(COL[n]));
    const st = { id: 'sun', u: 0, x: 0, y: 0, down: 0, lean: 0, kick: 9, fire: 0, bake: 0, smile: false, sip: 0, tip: 0, fresh: true, t: 0 };
    /** 第 i 片葉子現在該在哪裡、長什麼樣 */
    function where(i, t) {
      const { id, u } = st, q = Math.sqrt((i + 0.5) / N), g = i * GOLD, r = R(i), v = R(i + 31), e = ease(clamp(u)); let x, y, z, rx = (r - 0.5) * 0.5, ry = g * 1.7, rz = (v - 0.5) * 0.5, l = 0.17, h = 0.03, w = 0.075; a.copy(COL.fresh);
      if (id === 'sun') { const f = clamp(e * 1.25 - r * 0.25), m = 0.46 * q; x = mix(Math.sin(g) * m, Math.sin(g) * 1.02 * q, f); z = mix(Math.cos(g) * m, Math.cos(g) * 1.02 * q, f); y = 0.06 + mix((1 - q) * 0.42 + v * 0.08, v * 0.03, f); rx = mix((r - 0.5) * 2.4, rx, f); rz = mix((v - 0.5) * 2, rz, f); a.lerp(COL.soft, e); }
      else if (id === 'shake') { const s = st.lean, hop = Math.max(0, Math.abs(s) - 0.3) * 0.5; x = clamp(Math.sin(g) * 0.98 * q + s * 0.34 * (0.5 + r), -1.02, 1.02); z = Math.cos(g) * 0.92 * q; y = 0.06 + v * 0.04 + hop * v - x * s * 0.17; rz += s * r * 2; a.copy(COL.soft).lerp(i % 3 ? COL.soft : COL.edge, e * 0.95).lerp(COL.edge, e * 0.22); }
      else if (id === 'fire') { const f = clamp(st.kick * 1.9 - r * 0.45), j = f < 1 ? Math.sin(f * Math.PI) : 0, d = q * 0.72; x = Math.sin(g + st.u * 7) * d; z = Math.cos(g + st.u * 7) * d; y = 0.34 + d * d * 0.42 + (1 - q) * 0.12 + v * 0.06 + j * (0.5 + v * 0.75); rx += j * 5; rz += j * 3; const c = st.u; a.copy(COL.soft).lerp(COL.edge, 0.2).lerp(COL.right, clamp(c / 0.55)); if (c > 0.6) a.lerp(COL.late, clamp((c - 0.6) / 0.4)); l = mix(0.17, 0.14, c); }
      else if (id === 'roll') { const m = mix(0.78, 0.62, e), f = st.u * 16; x = Math.sin(g + f * 0.25) * m * q * 1.2; z = Math.cos(g + f * 0.25) * m * q * 0.9; y = 0.06 + (1 - q) * 0.26 + v * 0.04; l = mix(0.14, 0.17, e); h = mix(0.03, 0.036, e); w = mix(0.075, 0.034, e); rx = (r - 0.5) * 1.1; a.copy([COL.early, COL.right, COL.late][st.fire + 1]).lerp(COL.roll, e * 0.75); }
      else if (id === 'ball') { const open = u >= 1, m = 0.66; if (open) { x = Math.sin(g) * m * q; z = Math.cos(g) * m * q * 0.86; y = 0.07 + (1 - q) * 0.2; } else { x = Math.sin(g) * 0.3 * q; z = Math.cos(g) * 0.3 * q; y = 0.3 + v * 0.3; } l = w = 0.056 + r * 0.012; h = 0.048; if (!open) l = w = h = 0.001; a.copy([COL.early, COL.right, COL.late][st.fire + 1]).lerp(COL.bead, 0.75); }
      else if (id === 'bake') { x = Math.sin(g) * 0.78 * q; z = Math.cos(g) * 0.78 * q; y = 0.66 + v * 0.05 + (1 - q) * 0.07 + (st.down && !st.calm ? Math.sin(t * 9 + i) * 0.004 : 0); l = w = 0.056 + r * 0.012; h = 0.048; a.copy(COL.b0).lerp(COL.b1, clamp(u / 0.55)); if (u > 0.55) a.lerp(COL.b2, clamp((u - 0.55) / 0.45)); }
      else { const m = 0.2; x = -1.62 + Math.sin(g) * m * q; z = 0.62 + Math.cos(g) * m * q; y = 0.05 + (1 - q) * 0.1; l = w = 0.034; h = 0.03; a.copy([COL.b0, COL.b1, COL.b2][st.bake + 1]); }
      goal[0] = x; goal[1] = T + y; goal[2] = z; goal[3] = rx; goal[4] = ry; goal[5] = rz; goal[6] = l; goal[7] = h; goal[8] = w; tint.copy(a);
    }
    function lay(t, dt, snap) {
      const f = snap ? 1 : 1 - Math.exp(-(st.id === 'fire' && st.kick < 0.9 ? 30 : 9) * dt);
      for (let i = 0; i < N; i++) {
        where(i, t); const o = i * 9; for (let j = 0; j < 9; j++) now[o + j] += (goal[j] - now[o + j]) * f;
        P.set(now[o], now[o + 1], now[o + 2]); Q.setFromEuler(E.set(now[o + 3], now[o + 4], now[o + 5])); S.set(now[o + 6], now[o + 7], now[o + 8]); leaves.setMatrixAt(i, M.compose(P, Q, S)); shell.setMatrixAt(i, M.compose(P, Q, W.set(S.x + 0.009, S.y + 0.009, S.z + 0.009).multiplyScalar(S.x < 0.01 ? 0.01 : 1))); leaves.setColorAt(i, tint);
      }
      leaves.instanceMatrix.needsUpdate = shell.instanceMatrix.needsUpdate = true; leaves.instanceColor.needsUpdate = true;
    }
    act.tick((t, dt = 1 / 60) => {
      st.t = t; const { id, u } = st, tea = USE[id] === 'tea', g = 1 - Math.exp(-10 * dt); st.kick += dt;
      G.tray.rotation.z = id === 'shake' ? -st.lean * 0.17 : 0;
      const bounce = st.kick < 0.5 ? Math.sin(st.kick / 0.5 * Math.PI) : 0; ball.visible = id === 'ball' && u < 1; const fat = mix(1.12, 0.78, clamp(u)); ball.scale.set(fat * (1 + bounce * 0.16), fat * (1 - bounce * 0.3), fat * (1 + bounce * 0.16)); ball.rotation.y = u * 5;
      flames.scale.set(1, 1 + Math.sin(t * 13) * 0.12 + bounce * 0.3, 1); coal.scale.set(1, id === 'bake' && st.down ? 1.5 : 1, 1);
      /* 手 */
      const show = { sun: st.down, roll: 1, ball: 1 }[id] || 0; palm.forEach((p, i) => { const s = i ? 1 : -1; let x = st.x * 0.95 + s * 0.17, z = st.y * 0.62 + 0.18, y = T + 0.1; if (id === 'roll') { x = st.x * 0.5 + s * 0.17; z = st.y * 0.36 + 0.14; y = T + 0.3; } if (id === 'ball') { x = s * (0.5 * fat + 0.1); z = 0.12; y = T + 0.62 * fat - bounce * 0.2; } if (!show || (id === 'ball' && u >= 1)) y = -5; if (id === 'sun' && !i) y = -5; p.position.set(x, y, z); p.rotation.set(id === 'ball' ? -0.5 : 0, id === 'ball' ? s * 0.9 : 0, id === 'ball' ? s * 0.9 : 0); });
      /* 煙：炒的時候在鍋子上，泡茶的時候在杯子上，其他時候收起來 */
      const hot = id === 'fire' || (id === 'bake' && st.down) || id === 'pour' || (id === 'drink' && st.sip < 0.2); fogs.forEach((s, i) => { if (!hot || (tea && i < 4)) { s.position.y = -9; return; } const at = tea ? [cup.position.x, T + 0.34 + cup.position.y - 0.095, cup.position.z] : [i < 4 ? -0.3 : -0.12, T + (id === 'fire' ? 0.62 : 0.75), i < 4 ? 0.1 : -0.25]; s.position.x += at[0]; s.position.y += at[1]; s.position.z += at[2]; });
      /* 倒茶、喝茶 */
      if (tea) {
        const tip = id === 'pour' && st.down ? 1 : 0; st.tip += (tip - st.tip) * g; pot.rotation.z = -st.tip * 0.62; pot.position.set(mix(-0.7, CX - 0.63, st.tip), 0.095 + st.tip * 0.56, mix(0.1, 0.16, st.tip)); const full = id === 'drink' ? mix(Math.min(1, st.fill || 0.85), 0.12, ease(clamp((st.sip - 0.45) * 3))) : Math.min(1, u); st.fill = id === 'pour' ? full : st.fill;
        soup.visible = full > 0.01; soup.position.y = mix(0.055, 0.292, full); soup.scale.setScalar(mix(0.122, 0.218, full)); puddle.visible = u > 1.001 && id === 'pour' || !!st.wet; if (id === 'pour') st.wet = u > 1.001; puddle.scale.set(0.42, 1, 0.34);
        const pour = st.tip > 0.75 && tip; flow.visible = !!pour; flow.position.set(CX, 0.68, 0.16); flow.scale.set(1 + Math.sin(t * 20) * 0.08, Math.max(0.05, 0.68 - 0.095 - soup.position.y), 1);
        // 喝茶：0～0.3 捧起來，0.42～0.82 喝，之後放回胸前，才看得到她笑
        const q = id === 'drink' ? st.sip : 0, s = ease(clamp(q / 0.3)), lift = ease(clamp((q - 0.4) / 0.14)) * (1 - ease(clamp((q - 0.78) / 0.14))); cup.position.set(mix(CX, 0.8, s), mix(0.095, 0.2, s) + lift * 0.2 + Math.sin(s * Math.PI) * 0.2, mix(0.16, -1.24, s) - lift * 0.02); cup.rotation.x = -lift * 0.6; cup.scale.setScalar(mix(1, 0.8, s));
        cha.forEach((p, i) => { p.g.scale.setScalar(!!i === st.smile ? 1.32 : 0.001); for (const [arm, d] of [[p.armL, -1], [p.armR, 1]]) arm.rotation.set(mix(-0.75, -1.45, s) - lift * 0.5, 0, -d * mix(0.1, 0.34, s)); p.head.rotation.x = st.smile ? -0.05 : lift * -0.12 + (id === 'pour' && st.down ? 0.12 : 0); p.head.rotation.z = st.smile ? Math.sin(t * 2.2) * 0.05 : 0; });
      } else cha.forEach(p => p.g.scale.setScalar(0.001));
      lay(t, dt, st.fresh); st.fresh = false;
    });
    const api = act.done();
    return {
      ...api, set(id) { st.id = id; st.u = 0; st.kick = 9; st.lean = 0; for (const t of TOOLS) G[t].visible = USE[id] === t; if (id === 'pour') st.sip = 0; }, run(u) { st.u = u; }, hand(x, y, down) { st.x = x; st.y = y; st.down = down ? 1 : 0; }, lean(v) { st.lean = v; }, kick() { st.kick = 0; }, fired(v) { st.fire = v; }, baked(v) { st.bake = v; }, sip(v) { st.sip = v; }, happy() { st.smile = true; }, snap() { st.fresh = true; }, state: st,
      look(name) { const id = name === 'pour' ? 'pour' : name === 'make' ? 'sun' : name; this.set(id); st.fresh = true; if (id === 'sun') st.u = 0.4; },
      corners: id => (id === 'drink' ? [[-0.15, T - 0.1, -0.2], [1.75, T - 0.1, -0.2], [0, 2.25, -1.7], [1.6, 2.25, -1.7]] : USE[id] === 'tea' ? [[-1.2, T, 0.8], [1.2, T, 0.8], [-0.4, 2.3, -1.7], [1.4, 2.3, -1.7]] : id === 'ball' ? [[-1.25, T, 0.95], [1.25, T, 0.95], [-0.8, T + 1.35, 0], [0.8, T + 1.35, 0]] : id === 'fire' ? [[-1.25, T, 1.05], [1.25, T, 1.05], [-0.8, T + 1.5, 0], [0.8, T + 1.5, 0]] : [[-1.25, T, 1.05], [1.25, T, 1.05], [-1.2, T + 0.5, -1.05], [1.2, T + 0.5, -1.05]]),
    };
  },
  views: { make: [0, 3.2, 3.3, 0, 0.95, -0.05, 42], pour: [0.1, 2.75, 3.5, 0.12, 1.25, -0.5, 42] },
};
