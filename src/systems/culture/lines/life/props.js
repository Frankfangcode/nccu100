/** 青春政大放在場景裡的東西：招領攤、石獅後面踩扁的草、寢室門口的牌子、安九桌上的碎片。格式看 systems/culture/sets.js 開頭 */
import * as THREE from 'three';
import { player } from '../../../../actors/player.js';
import { makeKit } from '../../../../world/past/kit.js';
import { bundle, dice, piece } from '../../../../world/past/bits.js';
import { BUS, INK, ROUND, boxLabel, bus, holding, sheet, stand, standSign, tent } from './parts.js';

const make = fn => () => { const g = new THREE.Group(); fn(makeKit(g)); return g; };
const BOOTH = { room: null, x: -27.5, y: 0, z: -78.3 }, QING = { x: -26.2, z: -75.6 };
/** 最後一段：玩家走到石獅那邊，阿晴才站出來舉紙 */
export const showing = ask => ask.step('life') === 'last' && Math.hypot(player.position.x - QING.x, player.position.z - QING.z) > 6;

export const props = [
  { id: 'life-booth', ...BOOTH, solid: [0.42, 1.02], build: make(k => piece(k, 0, 0, 0, 0, stand)) },
  { id: 'life-tent', ...BOOTH, build: make(k => piece(k, 0, 0, 0, 0, tent)) },
  { id: 'life-sign', ...BOOTH, build: make(standSign) },
  { id: 'life-box', ...BOOTH, when: ask => ask.step('life') !== 'done', build: make(k => boxLabel(k, '沒人領', '#6d4a2c')) },
  { id: 'life-mine', ...BOOTH, when: ask => ask.step('life') === 'done', now: true, build: make(k => boxLabel(k, '我的', '#c9443a')) },
  // 舉紙的阿晴：平常那位先收起來（index.js 的 when），這位站在桌子旁邊，對著石獅
  { id: 'life-hold', room: null, x: -28.9, y: 0, z: -80.4, when: showing, build: make(bundleAll), tick(n, t) { n.position.y = Math.abs(Math.sin(t * 3.2)) * 0.07; } },
  // 有人在石獅後面站了很久：草扁了一塊，兩個大鞋印，還有一個早餐袋
  { id: 'life-hide', room: null, x: -33.2, y: 0, z: -87, when: ask => ask.has('culture_life_sort'), build: make(k => piece(k, 0, 0.02, 0, 0, h => {
    const R = dice(4); h.ground(() => { for (let i = 0; i < 26; i++) { const a = R() * 6.28, r = R() ** 0.6 * 0.62; h.flat(Math.sin(a) * r, 0.004 + i * 0.0006, Math.cos(a) * r * 0.8, 0.34, 0.07, ['#93a552', '#a4b25e', '#869a4a'][i % 3], R() * 3); }
      for (const s of [-1, 1]) h.at(s * 0.13 - 0.06, 0.03, 0.06, -0.62 + s * 0.12, () => { h.flat(0, 0, 0.05, 0.12, 0.17, '#5f6f36'); h.flat(0, 0, -0.1, 0.1, 0.09, '#5f6f36'); }); });
    h.at(0.62, 0, -0.3, 0.5, () => { h.box(0, 0.14, 0, 0.24, 0.28, 0.13, '#f6efe0', 0.012); h.box(0, 0.15, 0.067, 0.15, 0.12, 0.004, '#e8762a', 0); for (const s of [-1, 1]) h.rod([s * 0.05, 0.28, 0], [s * 0.02, 0.39, 0], 0.01, '#f6efe0', 0.005, 4); });
  })) },
  // 山居站：拍照那一關才會開過來的公車（bus.js 決定它在哪裡），平常藏在地底下
  { id: 'life-bus', room: 'uphill-campus', x: 0, y: -40, z: BUS.z, face: Math.PI, when: ask => ask.step('life') === 'bus', build: make(k => bus(k)) },
  // 安九：桌上攤開的九片便條紙
  { id: 'life-bits', room: 'anjiu', x: 10, y: 0.78, z: 12.7, when: ask => ask.step('life') === 'meal', build: make(k => {
    const R = dice(8), at = Array.from({ length: 9 }, (_, i) => [(i % 3 - 1) * 0.2 + (R() - 0.5) * 0.05, (Math.floor(i / 3) - 1) * 0.27 + (R() - 0.5) * 0.08, Math.PI / 2 + (R() - 0.5) * 0.8]);
    piece(k, 0, 0, 0, 0, h => at.forEach(([x, z, a], i) => h.at(x, 0.006 + i * 0.0012, z, a, () => { h.box(0, 0, 0, 0.21, 0.006, 0.16, i % 4 === 1 ? '#ffe58a' : '#fffaf0', 0.005); if (i !== 4) for (let j = 0; j < 2; j++) h.flat(0, 0.0045, -0.025 + j * 0.05, 0.1 + (i * 7 + j * 11) % 5 * 0.012, 0.012, INK); })));
    const [x, z, a] = at[4]; sheet(k, x, 0.0155, z, 0.19, 0.14, 128, (g, w, h) => { g.fillStyle = '#fffaf0'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9443a'; g.font = `900 50px ${ROUND}`; g.fillText('安九', w / 2, h / 2); }, { turn: a, tilt: -Math.PI / 2, name: '碎片' });
  }) },
  // 九舍大廳：寢室的門和牌子
  { id: 'life-door', room: 'uphill-campus', x: 35, y: 15, z: -35.28, when: ask => ask.has('culture_life_dorm'), build: make(k => {
    piece(k, 0, 0, 0, 0, h => { h.box(0, 1.15, 0, 1.24, 2.3, 0.07, '#b98a5a', 0.02); for (const s of [-1, 1]) h.box(s * 0.7, 1.18, 0.02, 0.13, 2.4, 0.13, '#f3efe4', 0.014); h.box(0, 2.42, 0.02, 1.53, 0.13, 0.13, '#f3efe4', 0.014); h.box(0.46, 1.08, 0.07, 0.05, 0.05, 0.12, '#b9bec4', 0.01);
      h.at(-1.15, 0, 0.8, 0.35, () => { for (const s of [-1, 1]) { h.rod([s * 0.3, 0, 0.14], [s * 0.26, 1.28, 0], 0.022, '#8a6a42', 0.01, 6); h.rod([s * 0.3, 0, -0.22], [s * 0.26, 1.24, -0.02], 0.022, '#8a6a42', 0.01, 6); } h.box(0, 0.88, 0.075, 0.74, 0.72, 0.04, '#8a6a42', 0.012, 0, 0, -0.11); }); });
    const s = k.group(-1.15, 0, 0.8, 0.35, () => sheet(k, 0, 0.88, 0.1, 0.66, 0.64, 256, (g, w, h) => { g.fillStyle = '#fbf8f0'; g.fillRect(0, 0, w, h); g.fillStyle = '#7a9b60'; g.fillRect(0, 0, w, 40); g.fillStyle = INK; g.font = `900 48px ${ROUND}`; g.fillText('示意寢室', w / 2, 100); g.font = `700 27px ${ROUND}`; g.fillText('歡迎參觀', w / 2, 158); g.fillText('床不會垮', w / 2, 200); }, { tilt: -0.11 })); s.name = '牌子';
    sheet(k, 0, 1.72, 0.045, 0.5, 0.2, 192, (g, w, h) => { g.fillStyle = '#fffaf0'; g.fillRect(0, 0, w, h); g.fillStyle = INK; g.font = `900 40px ${ROUND}`; g.fillText('示意寢室', w / 2, h / 2); });
  }) },
];
/**
 * 人物有十幾個小群組，合成兩三個網格。
 * 還有：最後一關會同時沖洗「舊照片」（拍的是現在的校園），那張裡面不可以有舉紙的她。沖印室拍校園的鏡頭近平面是 0.05，用這個認，認到就縮成一點。
 */
function bundleAll(k) {
  const all = bundle(k, '舉紙的阿晴', () => holding(k, 0, 0, -2.35));
  all.traverse(o => { if (!o.isMesh) return; const keep = new THREE.Matrix4(); let gone = false; o.onBeforeRender = (_, __, camera) => { if (camera.near < 0.08) { keep.copy(o.matrixWorld); o.matrixWorld.makeScale(0, 0, 0); gone = true; } }; o.onAfterRender = () => { if (gone) { o.matrixWorld.copy(keep); gone = false; } }; });
}
