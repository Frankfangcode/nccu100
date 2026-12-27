/**
 * 雄鷹傳說放在校園、體育館大廳、游泳館大廳的東西。格式看 systems/culture/sets.js 開頭。
 * 每一樣都合成一兩個網格；同一張地圖同時看得到的，合計 12 次繪製以內。
 * 找到了就收起來的只有「線索」：隊旗的碎片、日記。破洞的軟墊會留下來，結案之後是第二個合照區。
 */
import * as THREE from 'three';
import { OUT, basic, canvasTex, mk, outline, toon } from '../../../../render/kit.js';
import { piece } from '../../../../world/past/bits.js';
import { NPCS } from '../../../../actors/npc.js';
import { FEATHER, feather, outlineShape, standing } from './eagle.js';

const PURPLE = '#4f419c', MUD = '#6d5637', GOLD = FEATHER;
const own = { group: () => new THREE.Group() }, bit = fn => piece(own, 0, 0, 0, 0, fn);
const sign = (w, h, W, H, draw, o = {}) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic({ map: canvasTex(W, H, draw), ...o }));
const ROUND = '"M PLUS Rounded 1c","Noto Sans TC",sans-serif';
const during = (from, to) => ask => (!from || ask.has(from)) && !ask.has(to);

/** 一個爪印：三根腳趾加後面一點。貼地 */
export function claw(h, x, z, turn, s = 1, col = MUD, y = 0.06) { h.at(x, y, z, turn, () => { for (const i of [-1, 0, 1]) h.flat(i * 0.1 * s, 0, (0.1 - Math.abs(i) * 0.03) * s, 0.055 * s, 0.24 * s, col, i * 0.45); h.flat(0, 0, -0.07 * s, 0.09 * s, 0.09 * s, col); }); }
/** 沿著線走的一排爪印；step(第幾步) 是一步多遠 */
export function trail(h, [x0, z0], [x1, z1], step, s = 1, col = MUD, y = 0.06) {
  const l = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l;
  for (let d = 0, i = 0; d < l; d += step(i), i++) { const side = (i % 2 ? 1 : -1) * 0.17 * s; claw(h, x0 + ux * d + uz * side, z0 + uz * d - ux * side, a, s, col, y); }
}
/** 平貼在地上的鷹形 */
function shadowOf(h, x, y, z, turn, s, col) { const pts = outlineShape(s), tris = THREE.ShapeUtils.triangulateShape(pts, []); h.at(x, y, z, turn, () => h.ground(() => { for (const [a, b, c] of tris) h.tri([pts[a].x, 0, -pts[a].y], [pts[b].x, 0, -pts[b].y], [pts[c].x, 0, -pts[c].y], col); })); }
/** 隊旗的碎片：皺皺的一小塊布 */
const scrap = (w, d) => () => bit(h => h.ground(() => { const u = w / 2, v = d / 2, p = [[-u, 0.09, -v], [u * 0.7, 0.12, -v * 1.1], [u, 0.1, v * 0.7], [-u * 0.6, 0.13, v], [0, 0.2, 0]]; for (const [a, b] of [[1, 0], [2, 1], [3, 2], [0, 3]]) h.tri(p[a], p[b], p[4], a % 2 ? PURPLE : '#5d4fb0'); h.tri([-u, 0.1, -v], [-u * 0.5, 0.13, -v * 0.6], [u * 0.7, 0.13, -v * 1.1], GOLD); }));

/* ---------- 體育館大廳 ---------- */
/** 合照區：腳印地墊、牌子、排隊的紅龍。雄鷹在的時候站在正中間 */
function corner() {
  const g = bit(h => {
    h.cyl(0, 0.025, 0, 1.05, 1.02, 0.05, '#33409a', 0.02, 26); h.cyl(0, 0.055, 0, 0.86, 0.86, 0.012, GOLD, 0, 26); h.cyl(0, 0.06, 0, 0.78, 0.78, 0.014, '#33409a', 0, 26);
    for (const d of [-1, 1]) for (const i of [-1, 0, 1]) h.box(d * 0.22 + i * 0.13, 0.066, 0.13 - Math.abs(i) * 0.04, 0.08, 0.012, 0.34, '#1f2866', 0, i * 0.45 + d * 0.1);   // 兩個凹下去的腳印
    for (const [x, z] of [[-1.35, 1.1], [1.35, 1.1]]) { h.cyl(x, 0.03, z, 0.19, 0.17, 0.06, '#c69b3c', 0.014, 14); h.cyl(x, 0.45, z, 0.03, 0.03, 0.84, '#c69b3c', 0.01, 8); h.ball(x, 0.9, z, 0.07, '#c69b3c', 0.012, 10); }
    let last = null; for (let i = 0; i <= 8; i++) { const u = i / 8, p = [-1.35 + 2.7 * u, 0.8 - Math.sin(u * Math.PI) * 0.26, 1.1]; if (last && (i < 4 || i > 5)) h.rod(last, p, 0.032, '#c9443a', 0.01, 6); last = p; }   // 中間鬆開了，才走得進去
    h.box(-1.5, 0.75, -0.55, 0.08, 1.5, 0.08, '#8a6a42', 0.012); h.box(-1.5, 1.62, -0.5, 0.92, 0.72, 0.06, '#8a6a42', 0.018, 0.2);
    feather(h, 0.36, 0.07, 0.42, 1.2, 0.9);
  });
  const p = sign(0.82, 0.62, 256, 194, (c, w, h) => { c.fillStyle = '#f7f0dd'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a2c4a'; c.textAlign = 'center'; c.font = `900 44px ${ROUND}`; c.fillText('和雄鷹合照', w / 2, 78); c.fillStyle = '#c9443a'; c.font = `900 34px ${ROUND}`; c.fillText('請排隊', w / 2, 140); c.fillStyle = '#8a6a42'; c.font = `700 15px ${ROUND}`; c.fillText('遊戲裡的雄鷹', w / 2, 178); }); p.position.set(-1.493, 1.62, -0.462); p.rotation.y = 0.2; g.add(p); return g;
}
/** 主場海報：「飛」被爪子圈起來 */
function poster() {
  const g = bit(h => { h.box(0, 1.42, 0.06, 1.66, 2.3, 0.08, '#8a6a42', 0.025, 0, 0, -0.1); for (const s of [-1, 1]) h.rod([s * 0.66, 0, 0.14], [s * 0.56, 2.72, -0.26], 0.045, '#7a5a43', 0.014, 7); h.rod([0, 0, -0.85], [0, 2.4, -0.1], 0.04, '#7a5a43', 0.014, 7); h.box(0, 0.25, 0.24, 1.5, 0.07, 0.16, '#7a5a43', 0.014); });
  const p = sign(1.52, 2.14, 512, 720, (c, w, h) => {
    c.fillStyle = '#35429c'; c.fillRect(0, 0, w, h); c.fillStyle = '#4f5fc4'; for (let i = 0; i < 16; i += 2) { c.beginPath(); c.moveTo(w / 2, 300); c.arc(w / 2, 300, 640, i * 0.3927, (i + 1) * 0.3927); c.closePath(); c.fill(); }
    const s = outlineShape(172); c.save(); c.translate(w / 2, 300); c.beginPath(); s.forEach((v, i) => c[i ? 'lineTo' : 'moveTo'](v.x, -v.y)); c.closePath(); c.lineJoin = 'round'; c.lineWidth = 22; c.strokeStyle = '#fff3cf'; c.stroke(); c.fillStyle = '#8d5a35'; c.fill();
    c.fillStyle = '#efe6d0'; c.beginPath(); c.ellipse(0, -96, 56, 50, 0, 0, 7); c.fill(); c.fillStyle = '#f0b83c'; c.beginPath(); c.moveTo(-22, -92); c.lineTo(22, -92); c.lineTo(0, -52); c.fill(); c.fillStyle = '#2a1f2b'; for (const x of [-26, 26]) { c.beginPath(); c.arc(x, -110, 8, 0, 7); c.fill(); } c.restore();
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffd779'; c.font = `900 46px ${ROUND}`; c.fillText('下禮拜 主場開幕', w / 2, 62);
    c.font = `900 82px ${ROUND}`; const t = [...'雄鷹飛進場']; t.forEach((q, i) => { c.lineWidth = 16; c.strokeStyle = '#242a66'; c.strokeText(q, w * (i + 0.5) / 5, 566); c.fillStyle = i === 2 ? '#ffd779' : '#fffaf0'; c.fillText(q, w * (i + 0.5) / 5, 566); });
    c.strokeStyle = '#e5483a'; c.lineWidth = 9; c.lineCap = 'round'; for (const k of [0, 1, 2]) { c.beginPath(); c.ellipse(w / 2 + k * 3 - 3, 566 + k * 4 - 4, 58 + k * 3, 60 - k * 3, 0.2 * k, 0.4 + k * 0.3, 6.3 + k * 0.2); c.stroke(); }   // 爪子畫的，一次三條
    c.fillStyle = '#e5483a'; c.font = `900 78px ${ROUND}`; c.save(); c.translate(w / 2 + 8, 666); c.rotate(-0.06); c.fillText('？？？', 0, 0); c.restore();
  }); p.position.set(0, 1.425, 0.106); p.rotation.x = -0.1; g.add(p); return g;
}
const stick = h => { h.cyl(0, 0.05, 0, 0.36, 0.32, 0.1, '#c69b3c', 0.018, 18); h.cyl(0, 0.16, 0, 0.13, 0.09, 0.14, '#c69b3c', 0.014, 12); h.cyl(0, 1.5, 0, 0.035, 0.035, 2.7, '#8a6a42', 0.013, 8); h.ball(0, 2.92, 0, 0.09, '#c69b3c', 0.014, 10); };
/** 旗桿上只剩一小條隊旗；結案之後是補好的隊旗 */
const pole = () => bit(h => { stick(h); h.box(0.13, 2.62, 0, 0.24, 0.3, 0.03, PURPLE, 0.012, 0, -0.15); h.box(0.3, 2.5, 0, 0.16, 0.12, 0.03, PURPLE, 0.012, 0, -0.5); });
function mended() {
  const g = bit(h => { stick(h); h.box(0.86, 2.14, 0, 1.7, 1.26, 0.03, GOLD, 0.014); for (const [x, y, r] of [[0.4, 1.8, 0.3], [1.3, 2.4, -0.4], [1.1, 1.75, 0.1]]) h.box(x, y, 0.028, 0.24, 0.2, 0.012, '#d9a24a', 0, 0, r); });
  const p = sign(1.6, 1.16, 320, 232, (c, w, h) => { c.fillStyle = '#4f419c'; c.fillRect(0, 0, w, h); c.fillStyle = '#fffaf0'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 72px ${ROUND}`; c.fillText('雄起來打', w / 2, h / 2 - 8); c.strokeStyle = '#e8b98c'; c.lineWidth = 3; c.setLineDash([12, 8]); c.beginPath(); c.moveTo(0, 176); c.lineTo(120, 130); c.lineTo(210, 190); c.lineTo(w, 60); c.stroke(); }); p.position.set(0.86, 2.14, 0.019); g.add(p); return g;
}

/* ---------- 田徑場 ---------- */
const RUN = [[93.2, -146.4], [84.4, -136.6]], SPLATS = [[80.2, -132.6, 0.75], [77.4, -128.4, 0.5], [75.4, -124.6, 0.2]];
/** 道具離主角太遠就不蓋，距離照 x、z 算，所以原點放在爪印中間，裡面的座標再搬回校園的 */
const FIELD = [82, -132];
const prints = () => bit(h => h.at(-FIELD[0], 0, -FIELD[1], 0, () => {
  h.ground(() => { trail(h, ...RUN, i => 0.55 + i * 0.11, 1.5); });
  SPLATS.forEach(([x, z, a], i) => { shadowOf(h, x, 0.055, z, Math.PI + a, 1.2, '#87683f'); shadowOf(h, x, 0.062, z, Math.PI + a, 1.08, '#5b4630'); if (i < 2) h.ground(() => { trail(h, [x - 0.8, z + 1.2], [SPLATS[i + 1][0] + 0.6, SPLATS[i + 1][1] - 1.5], () => 0.8, 1.4); }); });
  h.ground(() => trail(h, [75, -122.9], [74, -119.3], () => 0.7, 1.4));
}));
/** 練習用的軟墊，中間是鷹形的破洞 */
function mat() {
  const W = 1.75, H = 1.28, hole = s => new THREE.Path(outlineShape(1.12).map(v => v.multiplyScalar(s).add(new THREE.Vector2(0, -0.12))).reverse());
  const shape = (o, s) => { const p = new THREE.Shape([[-W - o, -H - o], [W + o, -H - o], [W + o, H + o], [-W - o, H + o]].map(q => new THREE.Vector2(...q))); p.holes.push(hole(s)); return p; };
  const g = bit(h => { for (const s of [-1, 1]) { h.box(s * 1.35, 0.07, 0, 0.14, 0.14, 1.5, '#3f4a56', 0.016); h.rod([s * 1.35, 0.1, -0.68], [s * 1.35, 1.3, -0.12], 0.04, '#3f4a56', 0.012, 6); } for (let i = 0; i < 5; i++) h.ball(0.4 - i * 0.31, 0.08, 0.6 + (i * 37 % 10) * 0.05, 0.07 + (i % 3) * 0.025, '#e2cf9f', 0.01, 6); });
  const face = new THREE.Mesh(new THREE.ExtrudeGeometry(shape(0, 1), { depth: 0.3, bevelEnabled: false }), [toon('#3f7fc0'), toon('#e2cf9f')]), line = new THREE.Mesh(new THREE.ExtrudeGeometry(shape(0.03, 0.972), { depth: 0.36, bevelEnabled: false }), OUT);
  face.position.set(0, H + 0.12, -0.15); line.position.set(0, H + 0.12, -0.18); face.castShadow = face.receiveShadow = true; g.add(face, line); return g;
}

/** 攤在草地上的碎片，背面朝上：看得到一點點蠟筆 */
const pieces = () => bit(h => h.ground(() => {
  const ink = ['#d9483b', '#2f6fb5', '#3a8f4a', '#d97a1e', '#7a4a28'];
  for (let i = 0; i < 9; i++) { const x = (i % 3 - 1) * 0.98 + Math.sin(i * 5.1) * 0.12, z = (Math.floor(i / 3) - 1) * 0.8 + Math.cos(i * 3.7) * 0.1, a = Math.sin(i * 2.3) * 0.5, y = 0.07 + (i % 4) * 0.006; h.at(x, y, z, a, () => {
    // 撕開的邊：上下左右各三段，凹凸不平；最外圈的那一邊縫著紫色
    const j = k => Math.sin(i * 12.9 + k * 7.7) * 0.055, p = [[-0.42, -0.33], [-0.14, -0.33 + j(1)], [0.13, -0.33 + j(2)], [0.42, -0.33], [0.42 + j(3), -0.1], [0.42 + j(4), 0.12], [0.42, 0.33], [0.14, 0.33 + j(5)], [-0.13, 0.33 + j(6)], [-0.42, 0.33], [-0.42 + j(7), 0.1], [-0.42 + j(8), -0.12]];
    for (let k = 0; k < 12; k++) { const [u, v] = p[k], [q, w] = p[(k + 1) % 12]; h.tri([0, 0.004, 0], [q, 0.004, w], [u, 0.004, v], '#f0e2bd'); h.tri([0, 0, 0], [q * 1.06, 0, w * 1.08], [u * 1.06, 0, v * 1.08], '#3a2f7a'); }
    for (let k = 0; k < 4; k++) h.flat((k - 1.5) * 0.17, 0.01, Math.sin(k * 2 + i) * 0.1, 0.075, 0.36 - (k % 2) * 0.1, ink[(i + k) % 5], 0.4 + i * 0.7 + k * 0.6); }); }
}));

/* ---------- 游泳館大廳 ---------- */
function desk() {
  const g = bit(h => { h.box(0, 0.78, 0, 1.4, 0.08, 0.7, '#b98552', 0.018); for (const x of [-0.6, 0.6]) for (const z of [-0.26, 0.26]) h.box(x, 0.38, z, 0.07, 0.76, 0.07, '#8a6a42', 0.012); for (const s of [-1, 1]) h.box(s * 0.2, 0.86, 0.04, 0.4, 0.05, 0.5, '#f4efe2', 0.012, 0, s * 0.06); h.box(0, 0.835, 0.04, 0.86, 0.03, 0.54, '#33409a', 0.012); h.rod([0.5, 0.84, 0.18], [0.36, 0.86, -0.1], 0.016, '#c9443a', 0.006, 6); feather(h, -0.52, 0.83, -0.12, 0.8, 1.1); });
  const p = sign(0.72, 0.42, 288, 168, (c, w, h) => { c.strokeStyle = '#9db7cf'; c.lineWidth = 2; for (let y = 30; y < h; y += 26) { c.beginPath(); c.moveTo(8, y); c.lineTo(w - 8, y); c.stroke(); } c.fillStyle = '#c0392b'; c.font = `900 64px ${ROUND}`; c.save(); c.translate(70, 108); c.rotate(-0.16); c.fillText('鷹', -32, 0); c.restore(); c.fillStyle = '#2a2c4a'; c.font = `900 25px ${ROUND}`; c.fillText('泳帽 有', 166, 54); c.fillText('泳鏡 有', 166, 92); c.fillText('蝶式！', 166, 134); }, { transparent: true }); p.rotation.x = -Math.PI / 2; p.position.set(0, 0.905, 0.04); g.add(p); return g;
}
const rack = () => bit(h => {
  h.box(0, 0.08, 0, 1.7, 0.1, 0.56, '#5f86b8', 0.016); for (const s of [-1, 1]) { h.box(s * 0.82, 0.62, -0.2, 0.07, 1.2, 0.07, '#5f86b8', 0.013); h.box(s * 0.82, 0.4, 0.22, 0.07, 0.7, 0.07, '#5f86b8', 0.013); } h.box(0, 1.18, -0.2, 1.7, 0.07, 0.07, '#5f86b8', 0.013); h.box(0, 0.72, 0.22, 1.7, 0.06, 0.06, '#5f86b8', 0.013);
  const col = ['#e8903a', '#f2c84b', '#4aa3a0', '#e8903a', '#f2c84b']; for (let i = 0; i < 5; i++) if (i !== 3) { h.box(-0.62 + i * 0.31, 0.62, 0.02, 0.09, 0.8, 0.5, col[i], 0.014); h.cyl(-0.62 + i * 0.31, 1.02, 0.02, 0.25, 0.25, 0.09, col[i], 0.014, 16, 0, Math.PI / 2); }
  // 被咬過的那一塊，拿出來靠在旁邊
  h.at(1.25, 0, 0.3, -0.35, () => { h.box(0, 0.5, 0, 0.56, 0.86, 0.09, '#e45f8a', 0.016, 0, 0, -0.16); for (const [x, y, r] of [[0.2, 0.93, 0.15], [0.06, 0.95, 0.12], [0.3, 0.8, 0.12]]) h.ball(x, y, -0.07, [r, r, 0.1], '#e8e0d0', 0.012, 9); h.box(-0.06, 0.42, 0.075, 0.3, 0.24, 0.012, '#fff6c9', 0.006, 0, 0.1, -0.16); });
});
/** 晾著的四頁日記，水滴了一地，濕濕的爪印往門口去 */
function line() {
  const g = bit(h => { for (const s of [-1, 1]) { h.cyl(s * 1.65, 0.04, 0, 0.26, 0.22, 0.08, '#8f9aa5', 0.014, 12); h.cyl(s * 1.65, 0.95, 0, 0.03, 0.03, 1.8, '#a3a8ae', 0.011, 7); } let last = null; for (let i = 0; i <= 8; i++) { const u = i / 8, p = [-1.65 + 3.3 * u, 1.82 - Math.sin(u * Math.PI) * 0.1, 0]; if (last) h.rod(last, p, 0.012, '#e8e0d0', 0.006, 4); last = p; } for (let i = 0; i < 4; i++) for (const s of [-1, 1]) h.box(-1.11 + i * 0.74 + s * 0.2, 1.75, 0.02, 0.035, 0.1, 0.05, ['#c9443a', '#3f7fb5', '#f2c84b', '#4aa35a'][i], 0.007);
    h.ground(() => { for (const [x, z, r] of [[-1, 0.2, 0.34], [0.1, 0.1, 0.28], [0.9, 0.24, 0.3]]) h.lathe(x, 0.012, z, [[r, 0], [0, 0.004]], '#a9cbd8', 0, 14); trail(h, [1.5, 0.7], [2.6, 5.4], () => 0.55, 1.4, '#8db6c6', 0.016); }); });
  const p = sign(2.96, 0.78, 1024, 270, (c, w, h) => { for (let i = 0; i < 4; i++) { const x = i * 256 + 28; c.fillStyle = '#fbf6e6'; c.fillRect(x, 6, 200, h - 14); c.strokeStyle = '#2a2c4a'; c.lineWidth = 4; c.strokeRect(x, 6, 200, h - 14); c.fillStyle = 'rgba(120,170,190,.28)'; c.fillRect(x + 4, 176, 192, h - 190); c.save(); c.translate(x + 100, 108); const pose = [0.2, 1.5, 0.9, -0.2][[2, 3, 0, 1][i]]; c.rotate(pose); c.beginPath(); outlineShape(58).forEach((v, j) => c[j ? 'lineTo' : 'moveTo'](v.x, -v.y)); c.closePath(); c.fillStyle = ['#8d5a35', '#e8903a', '#3f7fb5', '#c9443a'][i]; c.fill(); c.restore(); c.fillStyle = '#6d7f8a'; for (let k = 0; k < 2; k++) c.fillRect(x + 26, 196 + k * 22, 148 - k * 46, 8); } }, { transparent: true, side: THREE.DoubleSide }); p.position.set(0, 1.4, 0.02); g.add(p); return g;
}

function inHand() {
  const g = new THREE.Group(), f = new THREE.Group(), her = NPCS.find(n => n.id === 'culture-xiaoen')?.g;
  // 掛在人物身上的東西要用一般的純色材質，頂點顏色會被人物系統蓋掉
  const blade = mk(new THREE.SphereGeometry(1, 10, 8), toon('#ffd05a'), 0, 0.3, 0, { parent: f }), stem = mk(new THREE.CylinderGeometry(0.013, 0.02, 0.62, 6), toon('#efe0b0'), 0, 0.2, 0.012, { parent: f });
  blade.scale.set(0.066, 0.28, 0.022); outline(blade, 0).scale.set(1.16, 1.06, 1.6); stem.rotation.z = 0.02;
  f.position.set(0.27, 0.36, 0.17); f.rotation.set(0.25, 0, -0.28); if (her) her.add(f);
  Object.defineProperty(f, 'visible', { get: () => g.visible, set() {} }); return g;   // 掛在她身上，但跟著這個道具一起出現、收起來
}
const big = (name, ...wear) => () => standing(name, wear), alive = name => (n, t) => { if (!n.userData.held) n.userData.e.live(t, name); };
const F = 'culture_sport_';
export const ROOF = { x: 61.59, y: 10.8, z: -116.72, face: 1.89 }, LANDING = { x: 70.9, y: 0.05, z: -119.7, face: 2.7 };
export const props = [
  /* 大廳 */
  { id: 'sport-corner', room: 'gym', x: 10.2, y: 0.012, z: 1.7, face: -1.05, build: corner },
  { id: 'sport-poster', room: 'gym', x: 2.6, y: 0, z: -1.5, face: -0.2, solid: 0.5, build: poster },
  { id: 'sport-pole', room: 'gym', x: 5.9, y: 0, z: 7.3, face: 0.2, solid: 0.3, when: ask => !ask.has(F + 'photo'), build: pole },
  { id: 'sport-steps', room: 'gym', x: 0, y: 0.02, z: 0, when: ask => !ask.has(F + 'photo'), build: () => bit(h => h.ground(() => { trail(h, [9.2, 3], [6.6, 6.2], () => 0.62, 1.4, '#7a5636', 0.012); trail(h, [6.3, 6.5], [1.2, 10.4], () => 0.85, 1.4, '#7a5636', 0.012); })) },
  { id: 'sport-mended', room: 'gym', x: 5.9, y: 0, z: 7.3, face: 0.2, solid: 0.3, when: ask => ask.has(F + 'photo'), build: mended },
  { id: 'sport-home', room: 'gym', x: 10.2, y: 0.08, z: 1.7, face: -1.05, solid: 0.55, when: ask => ask.has(F + 'photo'), build: big('stand', 3), tick: alive('stand') },
  { id: 'sport-court', room: 'gym', x: 7.25, y: 0.02, z: -12.3, face: 0.55, solid: 0.55, when: ask => ask.step('sport') === 'back', build: big('sad', 3, false, true), tick: alive('sad') },
  { id: 'sport-ready', room: 'gym', x: 7.25, y: 0.02, z: -12.3, face: 0.55, solid: 0.55, when: ask => ask.step('sport') === 'photo', build: big('cheer', 3), tick: alive('cheer') },
  /* 小恩手上的羽毛：掛在她的右手上，轉身也跟著 */
  { id: 'sport-feather', place: 'sport-xiaoen', when: ask => ['', 'asked'].includes(ask.step('sport')), build: inHand },
  /* 田徑場 */
  { id: 'sport-roof-eagle', room: null, ...ROOF, now: true, when: ask => !ask.has(F + 'flap'),   // now：拍完翅膀，接著講話之前就要換到地上
     build: big('wave', 3), tick: alive('wave') },
  { id: 'sport-landed', room: null, ...LANDING, now: true, when: ask => ask.step('sport') === 'back', build: big('sad', 3, false, true), tick: alive('sad') },
  { id: 'sport-prints', room: null, x: FIELD[0], y: 0, z: FIELD[1], when: ask => !ask.has(F + 'photo'), build: prints },
  { id: 'sport-mat', room: null, x: 73.4, y: 0, z: -117.2, face: 2.75, solid: [1.75, 0.35], build: mat },
  { id: 'sport-scrap-run', room: null, x: 84.1, y: 0.03, z: -137.2, face: 0.6, when: ask => ask.step('sport') === 'track' && !ask.got(F + 'track', 'run'), build: scrap(0.9, 0.7) },
  { id: 'sport-scrap-splat', room: null, x: SPLATS[2][0], y: 0.03, z: SPLATS[2][1], face: 0.2, when: ask => ask.step('sport') === 'track' && !ask.got(F + 'track', 'splat'), build: scrap(0.8, 0.9) },
  { id: 'sport-scrap-mat', room: null, x: 74.3, y: 0.5, z: -117.75, face: 1.1, when: ask => ask.step('sport') === 'track' && !ask.got(F + 'track', 'mat'), build: scrap(1, 0.8) },
  { id: 'sport-pieces', room: null, x: 79.9, y: 0, z: -116, face: 0.35, when: ask => ask.step('sport') === 'flag', build: pieces },
  /* 游泳館大廳 */
  { id: 'sport-desk', room: 'swimming-hall', x: 8.5, y: 0, z: 12.4, face: -0.9, solid: 0.6, when: during(F + 'flag', F + 'photo'), build: desk },
  { id: 'sport-rack', room: 'swimming-hall', x: -8.6, y: 0, z: 12.2, face: 0.8, solid: 0.7, when: during(F + 'flag', F + 'photo'), build: rack },
  { id: 'sport-line', room: 'swimming-hall', x: 0, y: 0, z: 12, solid: [1.75, 0.15], when: during(F + 'flag', F + 'photo'), build: line },
];

