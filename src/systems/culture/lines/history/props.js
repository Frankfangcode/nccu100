/**
 * 從紅紙廊到指南山放在校園裡的東西。格式看 systems/culture/sets.js 開頭。
 *   長桌子和立體書   做到哪裡就換哪一張桌子：以前的頁合在一起，最新的一頁自己站起來。同時只有一張，畫 6 次以內
 *   粉筆地圖         噴水池前面的石磚上，三個圈就是 line.json 的三個地點，兩邊要一起改
 *   舊海報、信封和紙箱
 */
import * as THREE from 'three';
import { basic, canvasTex } from '../../../../render/kit.js';
import { piece } from '../../../../world/past/bits.js';
import * as homes from './homes.js';
import { places } from './line.json';

const F = 'culture_history_', own = { group: () => new THREE.Group() }, 
  /** 貼地的面也併進同一個網格，少畫一次 */
  bit = fn => piece(own, 0, 0, 0, 0, h => { const none = h.low; h.low = h.solid; fn(h); h.low = none; });
const sign = (w, t, W, H, draw, o = {}) => new THREE.Mesh(new THREE.PlaneGeometry(w, t), basic({ map: canvasTex(W, H, draw), ...o }));
const SERIF = '"Noto Serif TC","Songti TC",serif', ROUND = '"M PLUS Rounded 1c","Noto Sans TC",sans-serif', INK = '#2a2c4a';

/* ---------- 長桌子 ---------- */
const S = 0.2, GAP = 0.92, TOP = 0.8, LONG = 4.8, at = i => (i - 2) * GAP;
const PAGES = [h => homes.nanjing(h), h => homes.chongqing(h), h => homes.nanjing(h), null, h => homes.muzha(h)], NAMES = ['南京', '重慶', '南京', '', '木柵'];
const THEMES = { edu: '教育與時代', alumni: '校友與記憶', space: '公共空間' };
let theme = '';
const small = (h, x, y, z, fn) => h.at(x, y, z, 0, () => { const was = h.m; h.m = was.clone().scale(new THREE.Vector3(S, S, S)); fn(h); h.m = was; });
const box = (h, x, y, z, w, t, d, turn) => h.at(x, y, z, turn, () => { h.box(0, t / 2, 0, w, t, d, '#c99a63', 0.02); h.box(0, t + 0.003, 0, 0.09, 0.006, d + 0.01, '#e6d3a4', 0); h.box(0, t * 0.8, d / 2 + 0.003, 0.09, t * 0.36, 0.006, '#e6d3a4', 0); });
/** 做到第幾步：0 都是空白，1 到 4 多一頁，5 開門了 */
function table(n) {
  const up = [[], [0], [0, 1], [0, 1, 2], [0, 1, 2, 4], [0, 1, 2, 4]][n], last = n >= 1 && n <= 4 ? up.at(-1) : -1;
  const g = bit(h => {
    for (let i = 0; i < 3; i++) h.box(0, TOP - 0.05, -0.33 + i * 0.33, LONG, 0.1, 0.32, i % 2 ? '#a9744a' : '#b17c50', 0.016);
    for (const x of [-2.2, 0, 2.2]) for (const s of [-1, 1]) h.box(x, (TOP - 0.1) / 2, s * 0.38, 0.1, TOP - 0.1, 0.1, '#8a5a3c', 0.014);
    h.box(0, TOP - 0.16, 0.46, 4.7, 0.14, 0.05, '#8a5a3c', 0.012);
    for (let i = 0; i < 5; i++) if (i !== last) small(h, at(i), TOP, 0, () => (up.includes(i) ? PAGES[i](h) : homes.blank(h, i === 3 && n >= 4)));
    if (!n) h.at(at(0), TOP + 0.06, 0.05, 0.6, () => homes.theKey(h, 0.2));
    // 以真的箱子。全部是空的
    box(h, -2.78, 0, -0.16, 0.66, 0.56, 0.62, 0.12); box(h, -2.76, 0.56, -0.18, 0.5, 0.4, 0.46, -0.16); box(h, -1.3, 0, 0, 0.8, 0.5, 0.6, 0.1); box(h, 1.2, 0, -0.05, 0.72, 0.44, 0.6, -0.12); box(h, 1.75, 0, 0.92, 0.6, 0.42, 0.5, 0.35);
    for (const s of [-1, 1]) h.rod([s * 2.34, 0, -0.52], [s * 2.34, 2.42, -0.52], 0.035, '#8a5a3c', 0.012, 7); h.box(0, 2.16, -0.52, 4.62, 0.46, 0.04, '#8a5a3c', 0.016);
  });
  const names = sign(4.66, 0.17, 1024, 38, (c, w, t) => { c.fillStyle = '#f6ecd2'; c.fillRect(0, 0, w, t); c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let i = 0; i < 5; i++) { const x = w / 2 + at(i) / 4.66 * w; if (up.includes(i)) { c.font = `900 28px ${SERIF}`; c.fillText(NAMES[i], x - 42, t / 2 + 1); c.font = `900 19px ${ROUND}`; c.fillText('示意模型', x + 38, t / 2 + 2); } c.fillStyle = '#c9b78f'; if (i) c.fillRect(x - GAP / 4.66 * w / 2 - 1, 6, 2, t - 12); c.fillStyle = INK; } });
  names.position.set(0, TOP - 0.16, 0.49); g.add(names);
  const open = n === 5, banner = sign(4.52, 0.4, 1024, 90, (c, w, t) => {
    c.fillStyle = open ? '#f6ecd2' : '#35594e'; c.fillRect(0, 0, w, t); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = open ? '#c23b30' : '#f4f1e4'; c.font = `900 54px ${ROUND}`;
    if (open) { c.textAlign = 'left'; c.fillText('開門了', 150, t / 2 + 3); c.fillStyle = INK; c.font = `900 46px ${SERIF}`; c.fillText(THEMES[theme] || '學校搬過的家', 470, t / 2 + 3); c.fillStyle = '#c9b78f'; c.fillRect(392, 18, 4, t - 36); } else c.fillText('立體書　準備中', w / 2, t / 2 + 3);
  });
  banner.position.set(0, 2.16, -0.49); g.add(banner);
  if (n >= 3) { const [x, y, z, w, t] = homes.PLATE, plate = sign(w * S, t * S, 256, 48, (c, W, H) => { c.fillStyle = '#f6ecd2'; c.fillRect(0, 0, W, H); c.fillStyle = INK; c.font = `900 36px ${SERIF}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('國立政治大學', W / 2, H / 2 + 2); }); plate.position.set(x * S, y * S, z * S); if (last === 2) g.userData.plate = plate; else { plate.position.x += at(2); plate.position.y += TOP; g.add(plate); } }
  if (last >= 0) { const page = bit(h => small(h, 0, 0, 0, () => PAGES[last](h))); page.position.set(at(last), TOP, 0); if (g.userData.plate) page.add(g.userData.plate); g.add(page); g.userData.page = page; }
  return g;
}
/** 最新的一頁從平的站起來，彈一下 */
function rise(n, t, dt) { const p = n.userData.page; if (!p || n.userData.done) return; const s = n.userData.s = (n.userData.s ?? -0.55) + Math.min(dt, 0.05), u = Math.max(0, Math.min(1, s / 0.75)); p.scale.y = u >= 1 ? 1 : Math.max(0.03, 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2); if (s > 0.8) { p.scale.y = 1; n.userData.done = true; } }
const STEPS = ['nanjing', 'move', 'years', 'back', 'open'];
const tables = [0, 1, 2, 3, 4, 5].map(n => ({ id: `history-table-${n}`, room: null, x: -10, y: 0, z: -17.6, face: Math.PI / 2, solid: [2.45, 0.58], when: ask => { if (n === 5) theme = ask.pick('history-theme') || theme; return (!n || ask.has(F + STEPS[n - 1])) && (n === 5 || !ask.has(F + STEPS[n])); }, now: true, build: () => table(n), tick: rise }));

/* ---------- 粉筆地圖 ---------- */
export const MAP = { x: 0, z: -18.4, w: 11.6, d: 5.8 };
function chalk() {
  const W = 1024, H = 512, px = (x, z) => [(x - MAP.x + MAP.w / 2) / MAP.w * W, (z - MAP.z + MAP.d / 2) / MAP.d * H], BLUE = '#2b4fa0', RED = '#c9402f', GREEN = '#2f7d4a';
  const m = sign(MAP.w, MAP.d, W, H, c => {
    c.lineCap = c.lineJoin = 'round'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const line = (pts, col, w, dash = []) => { c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash); c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.stroke(); c.setLineDash([]); };
    const stop = (id, name, when, dx, dy) => { const { x, z } = places[id], [a, b] = px(x, z); c.fillStyle = INK; c.font = `900 25px ${ROUND}`; c.fillText(when, a, b + 72); c.strokeStyle = RED; c.lineWidth = 7; c.beginPath(); c.ellipse(a, b, 52, 50, 0.1, 0, 6.6); c.stroke(); c.fillStyle = RED; c.font = `900 44px ${ROUND}`; c.fillText(name, a + dx, b + dy); return [a, b]; };
    const nj = px(4.75, -20), ls = stop('history-lushan', '廬山', '1937 年 9 月', 12, -76), zj = stop('history-zhijiang', '芷江', '1938 年 1 月', 116, 8), xw = stop('history-xiaowen', '小溫泉', '1938 年 9 月', 0, -80), mid = [560, 372];
    // 長江：不照比例，只畫出往西的方向
    line([[1000, 42], [nj[0] + 6, nj[1] - 66], [820, 96], [700, 168], [560, 150], [430, 96], [300, 104], [180, 116], [36, 96]], 'rgba(59,130,196,.75)', 13); c.fillStyle = '#3b82c4'; c.font = `900 30px ${ROUND}`; c.fillText('長江', 500, 92);
    // 南京的小校門
    c.fillStyle = RED; c.strokeStyle = RED; c.lineWidth = 7; c.strokeRect(nj[0] - 34, nj[1] - 22, 14, 52); c.strokeRect(nj[0] + 20, nj[1] - 22, 14, 52); line([[nj[0] - 50, nj[1] - 26], [nj[0], nj[1] - 50], [nj[0] + 50, nj[1] - 26]], RED, 8); c.font = `900 48px ${ROUND}`; c.fillText('南京', nj[0] - 4, nj[1] + 62); c.font = `900 26px ${ROUND}`; c.fillText('從這裡出發', nj[0] - 8, nj[1] + 100);
    line([[nj[0] - 58, nj[1] + 22], [ls[0] + 60, ls[1] - 26]], BLUE, 7, [18, 15]); line([[ls[0] - 56, ls[1] + 22], [mid[0] + 26, mid[1] + 4], [mid[0] - 24, mid[1] + 14], [zj[0] + 58, zj[1] - 24]], BLUE, 7, [18, 15]); line([[zj[0] - 56, zj[1] - 14], [xw[0] + 58, xw[1] + 24]], BLUE, 7, [18, 15]);
    c.fillStyle = BLUE; c.beginPath(); c.arc(...mid, 9, 0, 7); c.fill(); c.font = `900 26px ${ROUND}`; c.fillText('長沙', mid[0], mid[1] - 32);
    // 三個圈裡面：上山、換手、掛起來
    const man = (x, y, board, arm) => { c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.arc(x, y - 18, 8, 0, 7); c.stroke(); line([[x, y - 10], [x, y + 10], [x - 9, y + 26]], INK, 5); line([[x, y + 10], [x + 9, y + 26]], INK, 5); if (arm) line([[x, y - 4], arm], INK, 5); c.fillStyle = GREEN; c.fillRect(...board); };
    line([[ls[0] - 36, ls[1] + 28], [ls[0] - 4, ls[1] + 2], [ls[0] + 12, ls[1] + 14], [ls[0] + 34, ls[1] - 8]], GREEN, 6); man(ls[0] - 4, ls[1] - 14, [ls[0] - 34, ls[1] - 36, 26, 22]); man(zj[0] - 4, zj[1], [zj[0] + 8, zj[1] - 14, 26, 22]);
    // 小溫泉：黑板掛好了，小人站在旁邊，腳邊是冒煙的池子
    man(xw[0] + 24, xw[1] - 6, [xw[0] - 36, xw[1] - 32, 38, 26], [xw[0] + 4, xw[1] - 18]); line([[xw[0] - 28, xw[1] - 22], [xw[0] - 8, xw[1] - 22]], '#fffaf0', 3); line([[xw[0] - 28, xw[1] - 14], [xw[0] - 16, xw[1] - 14]], '#fffaf0', 3); line([[xw[0] - 30, xw[1] + 32], [xw[0] + 14, xw[1] + 32]], '#3b82c4', 7);
    for (const d of [-22, -8, 6]) line([[xw[0] + d, xw[1] + 24], [xw[0] + d + 5, xw[1] + 17], [xw[0] + d, xw[1] + 10], [xw[0] + d + 5, xw[1] + 3]], '#3b82c4', 3.5);
    c.fillStyle = GREEN; c.font = `900 34px ${ROUND}`; c.fillText('上課', xw[0] + 98, xw[1] - 18);
    // 腳印：離廬山越遠，越走越小
    const from = [ls[0] - 104, ls[1] + 62], to = [zj[0] + 184, zj[1] - 8], n = 8; c.fillStyle = INK; for (let i = 0; i < n; i++) { const u = i / (n - 1), r = 9 - u * 5.5, x = from[0] + (to[0] - from[0]) * u, y = from[1] + (to[1] - from[1]) * u + (i % 2 ? 11 : -3) + 26; c.beginPath(); c.ellipse(x, y, r * 1.5, r * 0.8, -0.35, 0, 7); c.fill(); }
    c.fillStyle = INK; c.font = `900 26px ${ROUND}`; c.fillText('以真畫的，不照比例', 170, 486);
  }, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.rotation.x = -Math.PI / 2; m.position.y = 0.07; const g = new THREE.Group(); g.add(m); return g;
}

/* ---------- 舊海報、信封 ---------- */
function poster() {
  const g = bit(h => { for (const s of [-1, 1]) { h.box(s * 0.62, 0.95, 0, 0.09, 1.9, 0.09, '#8a5a3c', 0.014); h.box(s * 0.62, 0.05, 0, 0.12, 0.1, 0.6, '#8a5a3c', 0.012); } h.box(0, 1.3, 0, 1.2, 1.12, 0.06, '#a57a4f', 0.018); h.gable(0, 1.92, 0, 1.6, 0.44, 0.16, '#5e7a55', 0.018); });
  const p = sign(0.86, 1.02, 256, 304, (c, w, t) => { c.fillStyle = '#e9d6a6'; c.fillRect(0, 0, w, t); c.fillStyle = '#b8402f'; c.fillRect(14, 14, w - 28, 176); c.fillStyle = '#ffe9b8'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 66px ${SERIF}`; c.fillText('紅紙廊', w / 2, 104); c.fillStyle = INK; c.font = `900 26px ${ROUND}`; c.fillText('社團研習營', w / 2, 222); c.font = `900 17px ${ROUND}`; c.fillText('名字取自南京的舊校址', w / 2, 262); });
  p.position.set(0, 1.3, 0.036); p.rotation.z = -0.05; g.add(p); return g;
}
function letter() {
  const g = bit(h => { box(h, 0, 0, 0, 0.86, 0.62, 0.72, 0.1); h.box(0.04, 0.7, -0.06, 0.62, 0.4, 0.02, '#f6ecd2', 0.012, 0.08, 0, -0.5); h.cyl(0.05, 0.71, -0.03, 0.055, 0.055, 0.03, '#c23b30', 0.008, 10, 0, 0, Math.PI / 2 - 0.5); });
  const p = sign(0.5, 0.2, 256, 100, (c, w, t) => { c.fillStyle = '#c23b30'; c.fillRect(0, 0, w, t); c.fillStyle = '#fff6dc'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 44px ${ROUND}`; c.fillText('後來的事', w / 2, t / 2 + 2); }); p.position.set(0.04, 0.3, 0.372); p.rotation.y = 0.1; g.add(p); return g;
}

export const props = [
  ...tables,
  { id: 'history-chalk', room: null, x: MAP.x, y: 0, z: MAP.z, when: ask => ask.has(F + 'nanjing') && !ask.has(F + 'years'), build: chalk },
  { id: 'history-poster', room: null, x: -8.9, y: 0, z: -42.6, face: 1.3, solid: 0.6, when: ask => !ask.has(F + 'back'), build: poster },
  { id: 'history-letter', room: null, x: -31.8, y: 0, z: -79.4, face: 0.35, solid: 0.5, when: ask => ask.has(F + 'back') && !ask.has(F + 'open'), build: letter },
];
