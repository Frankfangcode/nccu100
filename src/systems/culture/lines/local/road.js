/**
 * 挑扁擔走的路（給 carry.js 用）：從山路下來、上船過河、走進老街，一條直直的路，往 -z 走。照文字想像的示意，沒有指特定的路。
 *
 * build 回傳：
 *   go(s)       走到哪裡，0 是山上、1 是攤子前面。鏡頭跟著人走，用 spot() 拿人現在的位置
 *   sway(弧度)  扁擔歪多少，正的是右邊低
 *   hens(n)     後面跟著幾隻雞；drop() 掉幾片茶葉
 *   happy()     到了，舉手
 */
import { C, bamboo, boat, bundle, field, grove, hedge, hills, label, patches, piece, river, shop, terraces, tufts, waterMat, woods } from '../../../../world/past/bits.js';
import { birds, hen, person, steam, troupe } from '../../../../world/past/people.js';

const FROM = 2, TO = -57, B0 = -24.2, B1 = -33.8, WATER = -0.5, KEEL = WATER + 0.15, DECK = WATER + 0.12;   // B0、B1：人站在船上時，船中間在哪裡
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), STEP = 0.86;
const rise = z => Math.max(0, z + 17) * 0.2, land = (x, z) => rise(z) + (z > -17 ? Math.max(0, Math.abs(x) - 1.6) * 0.3 * Math.min(1, (z + 17) / 6) : 0);
/** 腳底高度 */
const foot = z => (z > -20.6 ? rise(z) + 0.06 : z > -21.8 ? 0.06 + (z + 20.6) / 1.2 * (0.06 - DECK) : z > -36.2 ? DECK : z > -37.4 ? DECK + (-36.2 - z) / 1.2 * (0.06 - DECK) : 0.06);
const folk = { sleeve: 'long', bare: true, pants: '#4b4640' };

export default {
  title: '挑茶進城', bounds: 16, center: [0, 0], sky: 'day',
  build(k) {
    const { THREE } = k, act = troupe(k); hills(k); const rv = river(k, Array.from({ length: 21 }, (_, i) => [-70 + i * 7, -29]), { half: 7, bank: 1.4, y: WATER, mat: waterMat('wide'), shore: '#c2a976' }); field(k, { holes: [rv.hole] }); act.tick(t => rv.tick(t));
    /* 山路：石階、茶園、竹林 */
    piece(k, 0, 0, 0, 0, h => {
      h.ground(() => { const X = [-34, -20, -12, -7, -4, -1.6, 1.6, 4, 7, 12, 20, 34]; for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < 14; j++) { const z0 = 14 - j * 2.3, z1 = z0 - 2.3, P = (x, z) => [x, land(x, Math.max(-17, z)) - 0.03, z]; h.quad(P(X[i], z0), P(X[i + 1], z0), P(X[i + 1], z1), P(X[i], z1), ['#6b8241', '#728944', '#7f954b'][(i * 2 + j) % 3]); } });
      for (let z = 9; z > -20; z -= STEP) h.box((Math.round(z * 7) % 3) * 0.05, rise(z) - 0.06, z, 2.3, 0.24, STEP - 0.12, Math.round(z / STEP) % 3 ? C.stone2 : C.stone, 0.018);
      for (let j = 0; j < 5; j++) for (const s of [-1, 1]) { const z = 5 - j * 4.4; const row = (x, buds, gap, out) => hedge(h, [s * x, z + 1.7], [s * x, z - 1.7], { y: land(x, z) - 0.12, buds, seed: j * 3 + x + s, gap, out }); row(3, 4, 0.9, 0.03); h.ground(() => row(5.2, 1, 1.75, 0)); }
    });
    bundle(k, '遠的山坡', () => {
      for (const [x, z, s] of [[-7.6, -2, 1.2], [7.8, -6, 1.25], [-8.4, -11, 1.2], [8.6, 2, 1.2], [6.4, -17.5, 1]]) bamboo(k, x, z, s, land(x, z) - 0.1, true);
      terraces(k, -26, -14, { r: 13, steps: 5, rise: 1.7, a0: -0.6, a1: 2.4, seg: 14, rows: 1 }); terraces(k, 27, -8, { r: 14, steps: 6, rise: 1.7, a0: -2.8, a1: 0.2, seg: 14, rows: 1 });
      for (const [x, z, t, c] of [[-4.1, -3.6, 1.2, '#a86a6a'], [4.1, 1.4, -1.4, '#4f6f8c'], [4.1, -9.8, -1.2, '#b9a27a']]) person(k, x, z, { ...folk, far: true, turn: t, y: land(x, z), style: 'hat', top: c, creel: true, pose: 'reach' });
    }, { cast: false });
    /* 渡口 */
    piece(k, 0, 0, 0, 0, h => { h.flat(0, 0.012, -20, 5, 3.4, C.dirt); h.flat(0, 0.012, -38.4, 7, 4.4, C.dirt); for (const [z, e] of [[-21.2, -1], [-36.8, 1]]) { for (let i = 0; i < 3; i++) h.box(0, -0.18 - i * 0.12, z + e * i * 0.34, 2.6, 0.5, 0.5, i % 2 ? C.stone : C.stone2, 0.02); for (const s of [-1, 1]) { h.rod([s * 1.5, -0.8, z], [s * 1.5, 0.9, z], 0.08, C.wood, 0.02, 7); h.rod([s * 1.5, 0.72, z], [s * 1.5, 0.78, z], 0.11, '#c9a06a', 0, 7); } } });
    const b = act.joint(0, KEEL, B0, 0, () => { boat(k, 0, 0, 0, {}); const m = person(k, -0.5, -1.95, { act, ...folk, y: 0.04, turn: Math.PI - 0.5, style: 'hat', top: '#4f6f8c', pose: 'hold' }); m.g.add(piece(k, 0.12, 0, 0.34, 0, h => h.rod([0.35, -1.1, 0.4], [-0.4, 2.7, -0.4], 0.028, '#b9b45c', 0.011, 6))); });
    /* 老街 */
    piece(k, 0, 0, 0, 0, h => { h.flat(0, 0.008, -54, 9.4, 28, '#b7a583'); h.ground(() => { for (let i = 0; i < 44; i++) h.flat(-4.2 + (i * 2.31) % 8.4, 0.014, -41.5 - (i * 3.17) % 24, 0.9, 0.5, i % 2 ? '#c2b190' : '#a99772'); }); });
    for (let i = 0; i < 3; i++) { const z = -44 - i * 5.8; shop(k, -7.4, z, Math.PI / 2, { w: 5.7, wall: ['#aa6b56', '#d3c5a4', '#c9b48a', '#aa6b56'][i], shut: ['#6f8a78', '#5f7f8c', '#7a5a43', '#6f8a78'][i] }); } shop(k, 0, -68, 0, { w: 9, wall: '#c9b48a' }); 
    bundle(k, '右邊的店', () => { for (let i = 0; i < 3; i++) { const z = -44 - i * 5.8; shop(k, 7.4, z, -Math.PI / 2, { w: 5.7, wall: ['#d3c5a4', '#aa6b56', '#d3c5a4', '#c9b48a'][i], shut: ['#7a5a43', '#6f8a78', '#7a5a43', '#5f7f8c'][i] }); } }, { cast: false });   // 太陽在右邊，這一排不投影，街上才亮
    piece(k, 0, 0, -60.6, 0, h => { h.box(0, 0.72, 0, 3.2, 0.1, 1.1, C.woodPale, 0.02); h.box(0, 0.4, 0.5, 3.1, 0.62, 0.05, '#4f6f8c', 0.012); for (const a of [-1, 1]) for (const e of [-0.45, 0.4]) h.box(a * 1.5, 1.25, e, 0.09, 2.5, 0.09, C.wood, 0.014); for (let i = 0; i < 8; i++) { const u = -1.92 + i * 0.48, c = i % 2 ? '#d3c5a4' : '#4f7a5a', q = [[u, 2.6, -0.85], [u, 2.2, 1.05], [u + 0.48, 2.2, 1.05], [u + 0.48, 2.6, -0.85]]; h.quad(...q, c); h.quad(...q.slice().reverse(), c); } for (let i = 0; i < 5; i++) h.cyl(-1.2 + i * 0.3, 0.92, -0.1, 0.11, 0.11, 0.28, ['#4f7a5a', '#a8453a', '#c99a3c', '#3f5a78', '#a8453a'][i], 0.012, 10); });
    k.group(0, 0, 0, 0, () => {}).add(label(k, '茶', 2.2, 2.3, -59.7, 0.66, 0.96, { back: '#a8453a', ink: '#fbf3dc', font: '"Noto Serif TC","Songti TC",serif' })); person(k, 0.5, -61.6, { ...folk, style: 'bun', top: '#a86a6a', apron: '#e0d2b2', pose: 'wave' }); person(k, -0.7, -61.7, { ...folk, style: 'side', top: '#4f6f8c' });
    for (const [x, z, t, o] of [[-3.5, -43, 1.3, { style: 'hat', top: '#b9a27a', basket: true }], [3.4, -47, -1.5, { style: 'bun', top: '#c98a6a' }], [-3.3, -51.4, 1.8, { style: 'side', top: '#6d7f92' }], [3.5, -54.6, -1.1, { style: 'braid', top: '#a86a6a', skirt: '#4b4640' }]]) person(k, x, z, { ...folk, far: true, turn: t, ...o });
    grove(k, [[-13, -20.4, 1.4], [13, -39.8, 1.4]]); patches(k, [[-9, -40, 3], [10, -19.6, 3]]); tufts(k, 60, R => { const x = -16 + R() * 32, z = R() < 0.5 ? -18.6 - R() * 1.6 : -38.6 - R() * 1.6; return Math.abs(x) < 3 ? null : [x, z, 0]; }, { h: 0.4 });
    woods(k, Array.from({ length: 30 }, (_, i) => [-88 + i * 6.1, -88 - (i * 7 % 13), 5.4 + (i % 3)])); birds(k, act, [4, 13, -40], { r: 13, n: 4 }); steam(k, act, 0.9, 1.0, -60.6, { s: 1 });
    /* 主角：背影、扁擔、兩籃茶 */
    const me = person(k, 0, FROM, { act, turn: Math.PI, style: 'spike', hair: '#6b4531', top: '#6fb1d6', pants: '#33507a', shoe: '#c9533d', pack: '#f2c84b' }); me.busyR = true;
    const pole = act.joint(0, 0, 0, 0, () => piece(k, 0, 0, 0, 0, h => { h.rod([-1.12, -0.03, 0], [0, 0.05, 0], 0.036, '#c9a25a', 0.012, 7); h.rod([1.12, -0.03, 0], [0, 0.05, 0], 0.036, '#c9a25a', 0.012, 7); }));
    const pails = [-1, 1].map(s => act.joint(0, 0, 0, 0, () => piece(k, 0, 0, 0, 0, h => { for (const d of [-1, 1]) h.rod([0, 0, 0], [d * 0.2, -0.4, 0], 0.012, '#6b4a35', 0.005, 4); h.lathe(0, -0.7, 0, [[0, 0], [0.17, 0], [0.25, 0.3], [0, 0.3]], C.woodPale, 0.013, 12); h.lathe(0, -0.7, 0, [[0.258, 0.25], [0.262, 0.31], [0.22, 0.31]], '#7a5636', 0, 12); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.065 * Math.sqrt(i); h.bud(Math.sin(a) * r, -0.35 - r * 0.2, Math.cos(a) * r, 0.1, i % 2 ? '#8fb352' : '#6f9a45'); } h.at(0, 0, 0, 0, () => {}); })));
    const team = ['#c98a4a', '#e3d6bb', '#a5653a', '#d9b56a'].map((col, i) => act.joint([0.3, -0.35, 0.42, -0.1][i], 0, 0, Math.PI, () => hen(k, 0, 0, 0, { col, s: 1.15 - i * 0.06 }))); team.forEach(g => g.scale.setScalar(0.001));
    /* 掉下來的茶葉 */
    const N = 12, bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.07, 0), k.toon('#7da653'), N), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(); bits.name = '掉下來的茶葉'; bits.frustumCulled = false; bits.geometry.userData.own = true; bits.castShadow = false; k.root.add(bits);
    const st = { s: 0, tilt: 0, n: 0, shown: [0, 0, 0, 0], drop: 99, side: 1, from: [0, 0, 0], cheer: false, t: 0 }, at = s => FROM + (TO - FROM) * s;
    act.tick((t, dt = 0) => {
      st.t = t; const z = at(st.s), on = z <= B0 && z >= B1, wet = z < -21.8 && z > -36.2, y = foot(z), step = on || st.cheer ? 0 : (FROM - z) * 5.2, w = on || st.cheer ? 0 : Math.sin(step), bob = on || st.cheer ? 0 : Math.abs(Math.cos(step)) * 0.035, sea = wet ? Math.sin(t * 1.5) * 0.03 : 0;
      b.position.set(-clamp((-39.4 - z) * 1.3, 0, 12), KEEL + Math.sin(t * 1.5) * 0.03, clamp(z, B1, B0)); b.rotation.z = Math.sin(t * 1.1) * 0.02 + (wet ? st.tilt * 0.12 : 0);
      me.g.position.set(st.tilt * 0.12, y + bob + sea, z); me.g.rotation.set(0, Math.PI, st.tilt * 0.16); me.legL.rotation.x = -w * 0.6; me.legR.rotation.x = w * 0.6; me.armL.rotation.set(st.cheer ? 0 : w * 0.4, 0, st.cheer ? -2.4 : -0.55 - st.tilt * 0.8); me.armR.rotation.set(st.cheer ? 0 : -2.5, 0, st.cheer ? 2.4 : 0.35); me.head.rotation.z = st.tilt * 0.3;
      const py = y + bob + sea + 0.9, px = st.tilt * 0.1; pole.position.set(px, py, z + 0.02); pole.rotation.z = -st.tilt; pails.forEach((p, i) => { const d = i ? 1 : -1; p.position.set(px + d * 1.08 * Math.cos(st.tilt), py - d * Math.sin(st.tilt) * 1.08 - 0.03, z + 0.02); p.rotation.set(w * 0.1, 0, st.tilt * -0.35 + Math.sin(t * 2.2 + i) * 0.03); });
      team.forEach((g, i) => { const want = i < st.n ? 1 : 0; st.shown[i] += clamp(want - st.shown[i], -dt * 4 - 0.001, dt * 4 + 0.001); const hz = z + 1.15 + i * 0.62, hop = Math.abs(Math.sin((FROM - z) * 4.2 + i * 1.3)) * (on || st.cheer ? 0.02 : 0.1); g.position.set([0.3, -0.35, 0.42, -0.1][i] * (foot(hz) < 0 ? 0.6 : 1), foot(hz) + hop + (foot(hz) < 0 ? sea : 0), hz); g.scale.setScalar(Math.max(0.001, st.shown[i])); });
      st.drop += dt; for (let i = 0; i < N; i++) { const u = st.drop, vx = Math.sin(i * 2.4) * 0.7 + st.side * 0.5, vz = Math.cos(i * 2.4) * 0.6; V.set(st.from[0] + vx * u, Math.max(st.from[1] + (1.6 + (i % 3) * 0.4) * u - 5 * u * u, foot(st.from[2]) + 0.05), st.from[2] + vz * Math.min(u, 0.8)); M.compose(V, Q.setFromEuler(E.set(u * 5 + i, i, u * 3)), S.setScalar(u > 2.6 ? 0.001 : 1).multiply(V.set(1.5, 0.4, 0.8))); bits.setMatrixAt(i, M); } bits.instanceMatrix.needsUpdate = true;
    });
    return {
      ...act.done(), go(s) { st.s = clamp(s, 0, 1); }, sway(v) { st.tilt = v; }, hens(n) { st.n = clamp(n, 0, 4); }, happy() { st.cheer = true; }, spot: () => [0, foot(at(st.s)), at(st.s)],
      drop() { st.side = Math.sign(st.tilt) || 1; st.drop = 0; const [, y, z] = [0, foot(at(st.s)), at(st.s)]; st.from = [st.side * 1.0, y + 0.55, z]; },
    };
  },
  views: { hill: [1.9, 3.9 + 2.6, 6.6, -0.1, 4.4, -2, 50], river: [1.6, 2.5, -24.6, -0.1, 0.5, -31.5, 50], street: [1.4, 2.7, -44.6, -0.1, 0.95, -52, 50] },
};
