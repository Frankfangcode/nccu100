/**
 * 1974 年左右：溪彎彎地繞過校園，思賢橋接起兩岸。跟山下校園同一組世界座標，站在今天的小紅橋上往東看，今昔接得起來。
 * 彎的位置、橋的位置都是示意：來源只說「大約」在四維道東側、舊河道後來填平成綠地（見 content/culture-cards.json 的 BLD-004）。
 *
 * 平面座標用「從鏡頭看出去」的：P(右, 前) 換成世界座標，T 是面向鏡頭的角度。
 * 取景換樣子（look）：main 平常；bridge-new 剛完工；straight 新河道挖好、舊河道正在填；gone 橋拆了，只剩橋頭。
 */
import { C, bamboo, bench, bike, bundle, dice, field, grove, hills, house, label, laundry, paddy, patches, piece, poles, ribbon, river, rock, school, shrub, smooth, tufts, wall, woods } from '../bits.js';
import { birds, duck, kite, egret, person, rider, troupe } from '../people.js';

const AT = [-42, -157.6], F = [0.9245, -0.3815], R = [0.3815, 0.9245], T = -1.1794;
export const P = (r, f) => [AT[0] + F[0] * f + R[0] * r, AT[1] + F[1] * f + R[1] * r];
const OLD = smooth([[168, -240], [140, -226], [115, -215], [95, -207.5], [75, -203], P(-1.5, 102), P(-7, 91), P(-15, 79), P(-16.4, 67), P(-9.6, 57), P(2, 51.4), P(10.6, 45), P(13.4, 37), P(12.6, 29), P(9, 20.6), P(3.4, 12), P(0, 4.5), P(-1.4, -5), [-70, -152], [-112, -143.6]], 2);
const NEW = smooth([P(-0.4, 105), P(-1, 84), P(-0.3, 67), P(1.6, 45), P(2.5, 23), P(0.6, 5), P(-1.6, -6), P(-1, -22)], 2);
const BR = { r: 13.3, f: 36, half: 6.1 };   // 橋的中心與半長
const deck = u => 0.42 + 0.72 * (1 - (u / BR.half) ** 2);

const PALE = '!#efe2c6';   // 這一側背光，牆的底色要亮一點
export default {
  title: '繞過校園的舊河道與思賢橋', bounds: 46, center: P(4, 30),
  build(k) {
    const act = troupe(k), rv = river(k, OLD, { half: 3, bank: 1.7, y: -0.55 });
    hills(k); field(k, { holes: [rv.hole], y: -0.02 });
    /* 土路：從左岸的人家過橋到校舍 */
    const road = smooth([P(-36, 36), P(-20, 31), P(-4, 32.4), P(6.6, 36)], 1.6), road2 = smooth([P(20, 36), P(26, 36.6), P(33, 42), P(40, 49)], 1.6);
    piece(k, 0, 0, 0, 0, h => h.ground(() => { for (const l of [road, road2]) ribbon(h, l, [-1.25, 0.012], [1.25, 0.012], C.dirt); ribbon(h, smooth([P(26, 36.6), P(24, 22), P(16, 8), P(10, -6)], 1.6), [-0.9, 0.01], [0.9, 0.01], C.dirt); }));
    /* 左岸：稻田、矮房子、曬衣服 */
    for (const [r, f, w, d] of [[-13, 43, 10, 8.4], [-25, 45, 11, 9], [-16, 21, 11, 9], [-29, 22, 12, 9]]) paddy(k, ...P(r, f), w, d, { turn: T });
    house(k, ...P(-21.6, 35.4), T + 0.12, { w: 7.4, d: 4.6, wall: PALE }); house(k, ...P(-34, 52), T - 0.25, { w: 8, roof: C.slate, wall: PALE }); house(k, ...P(-1, 66), T + 0.1, { w: 8, wall: PALE }); house(k, ...P(12.6, 72), T, { w: 7, roof: C.slate, wall: PALE });
    laundry(k, ...P(-14.4, 35), T, { act, w: 4.2 }); bamboo(k, ...P(-28.4, 37), 1.15); bamboo(k, ...P(-31, 34), 1); bamboo(k, ...P(6, 68), 1.1, 0, true);
    /* 右岸：校舍、圍牆、樹 */
    school(k, ...P(37, 66), T - 0.12, { w: 30, floors: 2, wall: PALE, trim: '!#f6f1e4' }); school(k, ...P(60, 44), T - 1.2, { w: 24, floors: 2, roof: C.tile, wall: PALE, trim: '!#f6f1e4' }); wall(k, P(22, 53), P(48, 53), { h: 1.2, gap: 5, bricks: 0.1 });
    poles(k, [P(-40, 40.6), P(-19.4, 39.6), P(-3, 40), P(22.4, 41.6), P(33, 46.6), P(44, 53)]);
    grove(k, [[...P(-11, 13), 1.55], [...P(22.4, 26), 1.35], [...P(29, 31.6), 1.2], [...P(30, 48), 1.3]], { cast: true });
    grove(k, [[-30, 70, 1.6], [-22, 78, 1.5], [-12, 84, 1.4], [-44, 54, 1.7], [-34, 84, 1.8], [-46, 24, 1.7], [-40, 10, 1.6], [4, 84, 1.4], [20, 80, 1.5], [26, 78, 1.6], [52, 66, 1.6], [70, 60, 1.6], [46, 28, 1.5], [44, 12, 1.5], [-6, 104, 1.6]].map(([r, f, s]) => [...P(r, f), s]));
    woods(k, Array.from({ length: 62 }, (_, i) => { const a = i / 62, s = Math.sin(i * 12.9898) * 43758.5453, q = s - Math.floor(s); return a < 0.62 ? [...P(-64 + a * 130, 112 + q * 26 - Math.abs(a - 0.3) * 60), 3 + q * 2.4] : [...P(20 + (a - 0.62) * 190, 118 - (a - 0.62) * 150 + q * 14), 2.6 + q * 2.2]; }));
    patches(k, [[-7, 22, 4], [-20, 12, 5], [14, 12, 3.4], [22, 48, 5], [-8, 36, 3], [-9, 50, 2.4], [30, 20, 6], [-34, 60, 6], [18, 62, 4]].map(([r, f, s]) => [...P(r, f), s]));
    /* 岸邊：芒草、石頭、釣魚的小孩、白鷺鷥、鴨子 */
    tufts(k, 210, q => { const i = Math.floor(q() * (OLD.length - 34)) + 22, s = q() < 0.5 ? -1 : 1, a = OLD[i], b = OLD[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = s * (3.9 + q() * q() * 5), x = a[0] - (b[1] - a[1]) / l * d, z = a[1] + (b[0] - a[0]) / l * d; return NEW.some(p => Math.hypot(p[0] - x, p[1] - z) < 4.6) ? null : [x, z]; }, { h: 0.62, cols: ['#a9ab5c', '#879445', '#c3bd7c', '#6e8a45'] });
    const wet = bundle(k, '溪邊', () => { for (const [r, f, s] of [[5.2, 17.6, 1], [15.4, 24.6, 0.9], [-3.2, 9, 0.8], [8.6, 27, 0.8], [-11.6, 60, 1.3], [-12.4, 72, 1]]) rock(k, ...P(r, f), s, { y: -0.35 }); egret(k, ...P(6.7, 19), T + 2.4, { y: -0.34, s: 1.25 });
      tufts(k, 150, q => { const f = 5 + q() * 27, r = -13 + q() * 20; return r > f * 0.5 - 7.6 ? null : P(r, f); }, { h: 0.3, seed: 9 }); piece(k, 0, 0, 0, 0, h => h.ground(() => { const q = dice(17); for (let i = 0; i < 110; i++) { const f = 6 + q() * 22, r = -11 + q() * 15; if (r > f * 0.5 - 7.8) continue; const [x, z] = P(r, f); h.bud(x, 0.14 + q() * 0.08, z, 0.075, ['#eeece4', '#f2c84b', '#e58a8f', '#eeece4'][i % 4]); } })); }, { cast: false });
    shrub(k, ...P(-6.4, 16), 1.3, { cols: ['#e8b94a', '#eeece4'] }); shrub(k, ...P(16.8, 19), 1.2, { far: true }); shrub(k, ...P(21.4, 31), 1.1, { cols: ['#d9584a'], far: true }); egret(k, ...P(-19, 44), T - 0.8, { s: 1.2 });
    { const [x, z] = P(17.4, 25.4), g = person(k, x, z, { turn: T - 1.9, y: 0.02, style: 'hat', top: '#8fb0c4', pants: '#5d5548', pose: 'reach', far: true }).g; g.add(piece(k, 0, 0.62, 0.3, 0, h => { h.rod([0, 0, 0], [0, 0.95, 2.5], 0.022, C.bamboo, 0.008, 5, 0.01); h.rod([0, 0.95, 2.5], [0, -1.15, 2.7], 0.008, '#eeece4', 0, 3); })); piece(k, x + R[0], 0, z + R[1], 0, h => h.cyl(0, 0.14, 0, 0.12, 0.15, 0.28, '#6f8fa8', 0.012, 8)); }
    const ducks = []; for (let i = 0; i < 4; i++) { const loop = [P(4, 11), P(8, 18), P(12, 27), P(10.6, 26), P(7, 18.6), P(3, 12)]; ducks.push(duck(k, 0, 0, { act, y: -0.55, s: 1.5, col: i === 1 ? '#a5875b' : '#f4f1ea', path: loop, start: i * 1.7 + 1, speed: 0.3 })); }
    /* 橋上與路上的人（1970 年代：白襯衫、喇叭褲、及膝裙） */
    let state = 'main'; const onDeck = (x, z) => { const u = (x - AT[0]) * R[0] + (z - AT[1]) * R[1] - BR.r; return state === 'gone' ? 0.02 : Math.abs(u) < BR.half ? deck(u) + 0.03 : Math.max(0.02, 0.45 * (1 - (Math.abs(u) - BR.half) / 1.6)); }, over = [P(-6, 32), P(6.2, 35.6), P(20.6, 35.6), P(29, 38)];
    act.walk(person(k, 0, 0, { act, far: true, s: 1.1, top: '#eeece4', pants: '#4a5570', bell: true, bag: '#7c8a55' }), over, { start: 16, speed: 0.9, y: onDeck });
    act.walk(person(k, 0, 0, { act, far: true, s: 1.06, top: '#e58a8f', skirt: '#7a4a5a', style: 'long' }), over.map(([x, z]) => [x + F[0] * 0.8, z + F[1] * 0.8]), { start: 17, speed: 0.9, y: onDeck });
    const cyclist = rider(k, act, over.map(([x, z]) => [x - F[0] * 0.7, z - F[1] * 0.7]), { start: 24.6, speed: 1.9, y: onDeck, far: true, top: '#eeece4', style: 'side', s: 1.06 });
    person(k, ...P(-17, 33.6), { turn: T + 0.4, far: true, style: 'bun', hair: '#8b8d92', top: '#8a9fb5', pants: '#4b4f5e', basket: true }); person(k, ...P(31, 41), { turn: T - 0.4, far: true, style: 'bob', skirt: '#33466e' }); person(k, ...P(32, 41.4), { turn: T + 1, far: true, top: '#c98a4a', bell: true });
    bike(k, ...P(24.4, 38.4), T + 1.2, { far: true }); bench(k, ...P(26.6, 39.6), T + 0.2); person(k, ...P(-13, 44), { turn: T + 0.8, far: true, style: 'hat', top: '#c7a06a', pants: '#5d5548', pose: 'crouch', y: 0.05 });
    /* 右岸的草地：放風箏的兩個人；左岸樹下看書的人 */
    { const [x, z] = P(23, 25.6), [a, b] = P(27, 40); person(k, x, z, { turn: T + Math.PI - 0.3, far: true, top: '#e2a24a', pants: '#4a5570', bell: true, pose: 'point' }); kite(k, act, [x + F[0] * 0.3, 0.86, z + F[1] * 0.3], [a, 10.5, b], { s: 1.5 }); const [c, d] = P(24.6, 25); person(k, c, d, { turn: T + 2.6, far: true, s: 0.82, style: 'bob', top: '#e58a8f', skirt: '#33466e', pose: 'up' }); } person(k, ...P(-9.6, 13.6), { turn: T + 0.5, y: 0.16, pose: 'sit', top: '#7fa3c4', pants: '#4b4f5e', style: 'side', far: true });
    birds(k, act, [...P(-10, 78), 0].reduce((a, v, i) => (i === 0 ? [v, 17, 0] : i === 1 ? [a[0], 17, v] : a), []), { n: 5, r: 16, s: 1.7 });
    act.tick(t => rv.tick(t));

    /* 思賢橋：微微拱起的水泥橋，兩邊有欄杆 */
    const set = (name, x, z, turn, fn) => { const g = piece(k, x, 0, z, turn, fn); g.name = name; return g; }, at = P(BR.r, BR.f), H = BR.half, N = 8;
    const ends = h => { for (const s of [-1, 1]) { h.box(s * (H + 0.35), 0, 0, 1.3, 1, 3.5, C.conc, 0.03); for (const q of [-1, 1]) { h.box(s * (H + 0.1), 0.86, q * 1.62, 0.52, 1.5, 0.52, C.plaster, 0.03); h.box(s * (H + 0.1), 1.66, q * 1.62, 0.66, 0.14, 0.66, C.white, 0.025); } } };
    const slab = h => { for (let i = 0; i < N; i++) { const a = -H + 2 * H * i / N, b = a + 2 * H / N, m = (a + b) / 2, r = Math.atan2(deck(b) - deck(a), b - a), l = Math.hypot(b - a, deck(b) - deck(a)) + 0.03, y = (deck(a) + deck(b)) / 2; h.box(m, y - 0.14, 0, l, 0.3, 3.2, C.plaster, 0.03, 0, r); h.box(m, y + 0.016, 0, l, 0.02, 2.7, '#a9a294', 0, 0, r); for (const q of [-1, 1]) { h.box(m, y + 0.86, q * 1.5, l, 0.13, 0.17, C.white, 0.022, 0, r); h.box(m, y + 0.46, q * 1.5, l, 0.08, 0.1, C.white, 0.016, 0, r); } } for (let i = 0; i <= N; i++) { const u = -H + 2 * H * i / N; for (const q of [-1, 1]) h.box(u, deck(u) + 0.45, q * 1.5, 0.15, 0.86, 0.18, C.white, 0.018); } for (const u of [-2.3, 2.3]) { h.box(u, -0.35, 0, 0.55, 2.1, 2.7, C.conc, 0.03); h.box(u, 0.58, 0, 0.85, 0.24, 3, C.concDark, 0.025); } };
    const bridge = set('思賢橋', ...at, T, h => { slab(h); ends(h); }); bridge.add(label(k, '思賢橋', [-1, 1].map(s => [s * (H + 0.1), 0.98, 1.9]), 0, 0, 0.36, 1.05, { down: true, font: '"Noto Serif TC","Songti TC",serif' }));
    const stub = set('只剩橋頭', ...at, T, h => { for (const s of [-1, 1]) { h.box(s * (H + 0.35), 0, 0, 1.3, 1, 3.5, C.conc, 0.03); h.box(s * (H - 0.5), 0.36, 0, 0.7, 0.28, 3.1, C.concDark, 0.025, 0, s * -0.12); for (const q of [-1, 1]) { h.box(s * (H + 0.1), q > 0 ? 0.86 : 0.6, q * 1.62, 0.52, q > 0 ? 1.5 : 1, 0.52, C.plaster, 0.03); if (q > 0) h.box(s * (H + 0.1), 1.66, q * 1.62, 0.66, 0.14, 0.66, C.white, 0.025); } } });
    const mark = label(k, '思賢橋', -(H + 0.1), 0.98, 1.9, 0.36, 1.05, { down: true, font: '"Noto Serif TC","Songti TC",serif' }); stub.add(mark);
    /* 舊河道填起來：straight 還是土，gone 已經長草 */
    const old = OLD.slice(18, -4), fill = (name, a, b) => set(name, 0, 0, 0, h => h.ground(() => { ribbon(h, old, [4.8, -0.005], [-4.8, -0.005], a); ribbon(h, old, [3.2, 0.012], [-3.2, 0.012], b); })), soil = fill('填土', '#a98d62', i => (i % 3 ? '#b2946a' : '#9d8059')), lawn = fill('填平成綠地', C.grass2, '#8a9c4b');
    const straight = set('新河道', 0, 0, 0, h => h.ground(() => { for (const s of [-1, 1]) { ribbon(h, NEW, [s * 3.5, 0.3], [s * 4.3, 0.34], C.stone2); h.ground(() => ribbon(h, NEW, [s * 4.3, 0.34], [s * 5.6, 0], '#8c9a50')); ribbon(h, NEW, [s * 3.5, 0.3], [s * 3.45, 0.02], C.stone); } })), flow = river(k, NEW, { half: 3.2, y: 0.03, bare: true }); flow.mesh.name = '新河道的水';
    const heaps = set('土堆', 0, 0, 0, h => h.ground(() => { for (const [r, f, s] of [[10.6, 26, 1.3], [13.8, 25, 1], [-14, 64, 1.6], [8.6, 47, 1.4], [16, 43, 1.1]]) { const [x, z] = P(r, f); h.lathe(x, 0, z, [[0, 0], [1.5 * s, 0], [0.9 * s, 0.6 * s], [0, 0.95 * s]], '#a98d62', 0.03, 9); } const [x, z] = P(16.4, 28); h.at(x, 0, z, T + 0.5, () => { h.box(0, 0.5, 0, 0.8, 0.35, 1.1, '#6f8fa8', 0.02, 0, 0, 0.12); h.rod([-0.3, 0.45, -0.5], [-0.3, 0.6, -1.3], 0.03, C.wood); h.rod([0.3, 0.45, -0.5], [0.3, 0.6, -1.3], 0.03, C.wood); h.cyl(0, 0.24, 0.45, 0.24, 0.24, 0.1, '#3a3d48', 0.015, 10, 0, Math.PI / 2); }); }));
    const party = set('完工', ...at, T, h => h.ground(() => { const cols = ['#d9584a', '#f2c84b', '#eeece4', '#5a8fb0']; for (const s of [-1, 1]) h.cyl(s * (H + 0.1), 2.6, 1.62, 0.04, 0.035, 2, C.woodPale, 0.014, 6); for (let i = 0; i < 17; i++) { const u = -1 + 2 * (i + 0.5) / 17, y = 3.5 - 0.75 * (1 - u * u), x = u * (H + 0.1); h.tri([x - 0.2, y, 1.63], [x, y - 0.46, 1.63], [x + 0.2, y, 1.63], cols[i % 4]); h.tri([x - 0.2, y, 1.63], [x + 0.2, y, 1.63], [x, y - 0.46, 1.63], cols[i % 4]); } for (let i = 0; i < 12; i++) { const a = -1 + 2 * i / 12, b = -1 + 2 * (i + 1) / 12; h.rod([a * (H + 0.1), 3.5 - 0.75 * (1 - a * a), 1.62], [b * (H + 0.1), 3.5 - 0.75 * (1 - b * b), 1.62], 0.018, C.navy, 0, 4); } h.box(0, 1.42, 1.68, 4.4, 0.1, 0.06, '#d9584a', 0.012); h.ball(0, 1.42, 1.74, [0.3, 0.26, 0.14], '#d9584a', 0.016, 9); for (const s of [-1, 1]) h.box(s * 0.16, 1.08, 1.72, 0.16, 0.5, 0.04, '#d9584a', 0.012, 0, s * 0.2); }));

    const show = { straight: [bridge, straight, soil, heaps, flow.mesh], gone: [stub, straight, lawn, flow.mesh], 'bridge-new': [bridge, party, rv.mesh] }, all = [bridge, stub, soil, lawn, straight, heaps, party, flow.mesh, rv.mesh, wet];
    const live = act.done(), look = name => { const on = show[state = name] || [bridge, rv.mesh, wet]; all.forEach(o => { o.visible = on.includes(o); }); ducks.forEach(d => d.scale.setScalar(on.includes(rv.mesh) ? 1.5 : 0.0001)); cyclist.g.scale.setScalar(name === 'gone' ? 0.0001 : 1); }; look('main');
    act.tick(t => flow.tick(t));
    return { ...live, look, river: { path: OLD.slice(0, -12), y: rv.y, setWater: rv.setWater } };
  },
  views: {
    main: [-42, 3.8, -157.6, 60, 0, -199.7, 50],
    bridge: [...at3(6.8, 25.4, 2), ...at3(13.5, 36, 1.4), 40], 'bridge-new': [...at3(5, 23.4, 3.2), ...at3(13.3, 36, 1.8), 44],
    gone: [...at3(4.2, 30.6, 2.5), ...at3(11.4, 37, 0.75), 46], straight: [...at3(-9, 4, 17), ...at3(5.6, 37, 0), 50],
    top: [...at3(2, -19, 40), ...at3(0, 39, 0), 47], card: [...at3(9, 9, 12.5), ...at3(3.6, 44, 0), 44],
  },
};
function at3(r, f, y) { const [x, z] = P(r, f); return [x, y, z]; }
