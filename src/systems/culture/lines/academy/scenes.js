/**
 * 學院探索的小照片。都是同一片草地（照校園操場旁那一塊的樣子做的），取景的名字就是當時的樣子：
 *   day1 到 day4 小路長大的四張照片；near、steps、late、along 四種答案；walk 大家走小路；five 五個系的人；lab 岔路口
 * dah 是達賢 2 樓的感恩牆和語安的研究板。
 */
import { C, backdrop, bundle, dice, grove, label, patches, piece, tufts, woods } from '../../../../world/past/bits.js';
import { person } from '../../../../world/past/people.js';
import { ENDS, clockFace, dirt, flagCloths, flagPole, on, prints, signText, signWood, tree } from './trail.js';
import { boardWood, boardFace } from './board.js';

const TREE = [-7.4, -3.4], SIGN = [-13.2, 1.7];
/** 綜合院館：粉色的樓，藍綠色的玻璃圓樓。只做看得到的那一面 */
function zonghe(k) {
  piece(k, 24, 0, -4, -Math.PI / 2, h => {
    h.box(-9, 8, -5, 15, 16, 8, '#d5aca8', 0.06); h.box(12, 8, -6, 16, 16, 8, '#d5aca8', 0.06); h.cyl(2.2, 7.4, -4.6, 3.6, 3.6, 14.8, '#4f7f80', 0.05, 18);
    for (let f = 0; f < 5; f++) { const y = 2.6 + f * 2.9; for (let i = 0; i < 6; i++) h.face(-15 + i * 2.35, y, -0.98, 1.5, 1.35, C.glass); for (let i = 0; i < 6; i++) h.face(6 + i * 2.35, y, -1.98, 1.5, 1.35, C.glass); h.box(-9, y + 1.35, -0.95, 15.1, 0.22, 0.12, '#e8cdc7', 0); h.box(12, y + 1.35, -1.95, 16.1, 0.22, 0.12, '#e8cdc7', 0); }
    h.box(0, 3.4, 1.4, 17, 0.7, 5, '#e3d6bb', 0.04); for (let i = 0; i < 6; i++) h.box(-7.5 + i * 3, 1.6, 3.4, 0.9, 3.2, 0.9, '#c59b97', 0.03); h.flat(0, 0.03, 6, 40, 13, '#e4ddcf');
  });
}
function lawn(k) {
  backdrop(k); zonghe(k); piece(k, 0, 0, 0, 0, h => { h.flat(-20, 0.02, 14, 4, 60, '#d9d8d2'); h.flat(-15.5, 0.018, -8.6, 13, 4, '#d9d8d2', 0.72); h.ground(() => { const n = 26, P = (i, r) => { const a = Math.PI * i / n; return [3 + Math.cos(a) * r, 0.022, 24.5 - Math.sin(a) * r]; }; for (let i = 0; i < n; i++) h.quad(P(i, 17.4), P(i + 1, 17.4), P(i + 1, 16), P(i, 16), '#9c9e99'); }); });
  piece(k, 3, 0, 24.5, 0, h => { const n = 13; for (let i = 1; i < n; i++) { const a = Math.PI * i / n; h.box(Math.cos(a) * 16.7, 1.5, -Math.sin(a) * 16.7, 0.5, 3, 0.5, '#9c9e99', 0.03, a); } for (let i = 0; i < n; i++) { const a = Math.PI * (i + 0.5) / n; h.box(Math.cos(a) * 16.7, 3.15, -Math.sin(a) * 16.7, 0.62, 0.42, 4.15, '#aaa69a', 0.03, a); h.ball(Math.cos(a) * 15.6, 3.7, -Math.sin(a) * 15.6, [1.5, 0.75, 1.5], ['#669350', '#88a958'][i % 2], 0.04, 7); } });
  grove(k, [[-24, 2, 1], [-24.4, 10, 1.05], [-25, -9, 1.1], [16, 15, 1]]); woods(k, Array.from({ length: 30 }, (_, i) => [-60 + i * 5, -58 - (i * 0.618 % 1) * 16, 3.4 + (i * 0.37 % 1) * 2]));
  patches(k, [[-4, 5, 2.6], [8, -5.4, 2.8], [-12, -5, 2.2], [13, 4.4, 2.4]]); tufts(k, 90, R => { const x = -17 + R() * 34, z = (R() < 0.5 ? -1 : 1) * (1.7 + R() * 5); return [x, z]; }, { h: 0.26 });
}
const PAIR = [['#e9b949', '#3b4a66', 'short'], ['#d98a94', '#5b4a5e', 'long'], ['#6fa3c4', '#4a5570', 'side'], ['#8fb06a', '#4b4f5e', 'bob'], ['#eeece4', '#33466e', 'bun'], ['#a48cc0', '#4a5570', 'short'], ['#d8784a', '#3c4a60', 'side'], ['#7fb3a8', '#5d5548', 'bob']];
const look = (i, o = {}) => ({ top: PAIR[i % 8][0], pants: PAIR[i % 8][1], style: PAIR[i % 8][2], pack: i % 3 ? '' : '#6d7a4c', ...o });

const DAY = [-17.5, 2.7, 4.6, 0.4, 0.6, -1.6, 40], END = [-13.2, 2.9, 4.9, 0.2, 0.5, -1.3, 40];
const trailScene = {
  title: '草地上的小路', bounds: 22, center: [-3, 0],
  views: { day1: DAY, day2: DAY, day3: DAY, day4: DAY, near: END, steps: END, late: [-9.6, 2.7, 5.2, -0.6, 1.35, -1.9, 44], along: [-10.6, 2.7, 4.6, 0, 0.6, -1.6, 42], walk: [-16, 2.6, 4.3, -2, 0.9, -1.2, 40], five: [-0.15, 2.3, 7.3, -0.15, 0.95, 0.4, 61], lab: [-9, 10.5, 9.5, -14.5, 0, -0.6, 44] },
  build(k) {
    lawn(k);
    const bit = (x, z, turn, fn) => piece(k, x, 0, z, turn, fn), sprout = (s, stake) => bit(...TREE, 0, h => { tree(h, s); if (stake) h.rod([0.25, 0, 0], [0.25, 1, 0], 0.03, '#b98552', 0.01, 5); });
    const sign = lean => { const g = k.group(SIGN[0], 0, SIGN[1], -1.05, () => piece(k, 0, 0, 0, 0, signWood)); g.rotation.z = lean; g.add(signText()); }, now = extra => { sprout(1.12); bit(0, 0, 0, h => { dirt(h, 1); extra?.(h); }); };
    const walker = (i, u, o) => { const p = on(u), q = person(k, p.x, p.z + (o?.dz || 0), look(i, { turn: p.turn + (o?.back ? Math.PI : 0), ...o })); q.legL.rotation.x = i % 2 ? 0.55 : -0.55; q.legR.rotation.x = -q.legL.rotation.x; q.armL.rotation.x = -q.legL.rotation.x * 0.8; q.armR.rotation.x = q.legL.rotation.x * 0.8; };
    /** 每個取景自己的東西。拍到才蓋，蓋完合成一塊；整份一次蓋好要四百毫秒 */
    const VIEW = {
      day1: () => sprout(0.34, true),
      day2() { sprout(0.5); bit(0, 0, 0, h => prints(h, 0, 0.62, '!#4c6034', 1.5, 0.95)); },
      day3() { sprout(0.72); sign(0); bit(0, 0, 0, h => { dirt(h, 0.45); prints(h, 0.05, 0.95, '!#7d8248', 1.1, 1.5); }); },
      day4() { now(); sign(0.24); },
      near() { now(ENDS.near); walker(2, 0.33); }, steps() { now(ENDS.steps); walker(3, 0.32); },
      late() { now(ENDS.late); k.group(0, 0, 0, 0, () => {}).add(clockFace()); walker(0, 0.36, { shoe: '#d8433f' }); walker(2, 0.27); },
      along() { now(ENDS.along); walker(1, 0.42, { dz: -0.5 }); walker(5, 0.4, { dz: 0.5 }); },
      /** 大家走小路 */
      walk() { now(); sign(0.24); [[0, 0.16], [1, 0.24], [2, 0.35], [3, 0.47], [5, 0.6], [6, 0.74]].forEach(([i, u]) => walker(i, u, { back: true, shoe: i ? undefined : '#d8433f', far: u > 0.3 })); },
      /** 五個系各做各的，中間是小遲 */
      five() {
        now(); k.group(-4.9, 0, 0.2, 0.2, () => piece(k, 0, 0, 0, 0, flagPole)).add(flagCloths([{ text: '37' }]));
        person(k, -3.15, 1.35, { turn: -0.75, top: '#d8784a', pants: '#4b4f5e', style: 'short', pose: 'reach' }); person(k, -1.75, 1.75, { turn: 0.15, top: '#8c6a4c', pants: '#3c4a60', style: 'bun', glasses: '#4b4f55', pose: 'read', book: '#eadfc8' });
        person(k, -0.35, 1.35, { turn: 0.85, top: '#8fb06a', pants: '#5d5548', style: 'long', pose: 'hold', bag: '#a57a4f' }); person(k, 0.75, 1.75, { turn: -1.1, top: '#e9b949', pants: '#3b4a66', shoe: '#d8433f', pose: 'wave' });
        person(k, 2.2, 1.45, { turn: -0.3, top: '#eeece4', pants: '#33466e', style: 'bob', pose: 'point' }); person(k, 3.6, 1.75, { turn: -0.55, top: '#6fa3c4', pants: '#4a5570', style: 'side', pose: 'photo' });
        bit(-3.85, 2.05, 0.3, h => { for (let i = 0; i < 3; i++) { const a = i * 2.094; h.rod([Math.sin(a) * 0.36, 0, Math.cos(a) * 0.36], [0, 0.72, 0], 0.03, '#c98a4a', 0.011, 5); } h.box(0, 0.84, 0, 0.24, 0.24, 0.22, '#e0a04a', 0.014); h.cyl(0, 0.85, 0.18, 0.07, 0.08, 0.2, '#3f4a56', 0.01, 9, 0, 0, Math.PI / 2); });
      },
      /** 岔路口，從上面看 */
      lab() { now(); sign(0.24); walker(0, 0.06, { shoe: '#d8433f', far: true }); [[1, 0.12], [2, 0.19], [3, 0.27], [4, 0.35]].forEach(([i, u]) => walker(i, u, { far: true })); person(k, -19.4, 6.5, look(6, { turn: 0, far: true })); person(k, -18.6, -4.2, look(7, { turn: 0.2, far: true })); person(k, -17.4, -6.4, look(5, { turn: 0.1, far: true })); },
    }, done = {};
    return { look(view) { const v = VIEW[view] ? view : 'walk'; done[v] ||= bundle(k, v, VIEW[v]); for (const [name, g] of Object.entries(done)) g.visible = name === v; } };
  },
};

/** 感恩牆：深色的牆，一圈彩色的葉子圍著館名；旁邊是語安的研究板 */
const dahScene = {
  title: '達賢圖書館 2 樓', sky: 'none', bounds: 9, views: { wall: [0.75, 1.75, 7.3, 0.55, 1.75, 0, 41], main: [2.6, 1.7, 4.9, 2.2, 1.4, 0, 38] },
  build(k) {
    piece(k, 0, 0, 0, 0, h => h.ground(() => { h.flat(0, 0, 4, 30, 20, '#d9cfba'); h.quad([-15, 0, -0.1], [15, 0, -0.1], [15, 7, -0.1], [-15, 7, -0.1], '#6f6350'); for (let i = -7; i < 8; i++) h.flat(i * 1.6, 0.004, 4, 0.025, 20, '#c2b69c'); for (let i = 0; i < 7; i++) h.flat(0, 0.005, i * 1.6, 30, 0.025, '#c2b69c'); h.box(0, 0.1, -0.06, 30, 0.2, 0.08, '#4d4538', 0); }));
    piece(k, 0, 0, 0, 0, h => h.ground(() => { const R = dice(21), cols = ['#d47a66', '#6fa3c4', '#e8c55a', '#f1eee4', '#7fb8a4']; for (let i = 0; i < 120; i++) { const a = R() * 6.283, r = 0.82 + R() * 0.42, x = -1.05 + Math.cos(a) * r * 1.9, y = 2.45 + Math.sin(a) * r * 1.05, t = R() * 6; h.at(x, y, -0.09 + i * 0.0006, 0, () => { const u = 0.085, v = 0.14, c = Math.cos(t), s = Math.sin(t), P = (p, q) => [p * c - q * s, p * s + q * c, 0]; h.quad(P(0, -v), P(u, 0), P(0, v), P(-u, 0), cols[i % 5]); }); } }));
    k.root.add(label(k, '國立政治大學', -1.05, 2.83, -0.04, 1.75, 0.3, { ink: '#fffaf0' }), label(k, '達賢圖書館', -1.05, 2.38, -0.04, 2.35, 0.5, { ink: '#fffaf0' }));
    const stand = k.group(2.55, 0, 0.75, -0.16, () => piece(k, 0, 0, 0, 0, boardWood)); stand.name = '研究板'; stand.add(boardFace(5));
    person(k, 0.72, 1.35, { turn: 0.25, top: '#467F91', pants: '#3C4A60', hair: '#302A26', style: 'bob', glasses: '#52616D', pose: 'wave' });
  },
};
export const scenes = { trail: trailScene, dah: dahScene };
