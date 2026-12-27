/**
 * 1966 到 1984 年，八角亭外面的庭園和噴水池。跟山下校園同一組世界座標：從亭子裡 (45.2, 1.47, -150.26) 往西看，今天是網球場。
 * 查得到的：庭園在學生活動中心（今天的風雩樓，位置照遊戲的模型）後方，有花草造景與中央噴水池，1970 年畢業紀念冊拍得到八角亭。
 * 花圃、小路、長椅怎麼擺沒有圖，這裡是示意。look('yearbook') 會多三個穿學士服的人。
 */
import { C, bench, bike, bundle, dice, field, flowers, fountain, globe, grove, hills, patches, piece, ribbon, school, shrub, smooth, tufts, woods } from '../bits.js';
import { birds, person, troupe } from '../people.js';
import { pavilion } from '../landmarks.js';

const X = 26, Z = -149.8, RING = 5.2;   // 噴水池中心、外圈小路的半徑
const ring = (r, n = 26, a0 = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + i / n * Math.PI * 2; return [X + Math.sin(a) * r, Z + Math.cos(a) * r]; });
const HUES = [['#d9584a', '#e58a8f', '#eeece4'], ['#f2c84b', '#e8a24a', '#eeece4'], ['#d98aa8', '#eeece4', '#c9559a'], ['#f2c84b', '#d9584a']];
const NEAR = [['!#ff8fb0', '!#ffd23e'], ['!#ffd23e', '!#ff7a5c']];   // 亭子邊那一排背光：顏色要亮、花要大（白色會變灰），從亭子裡才看得出是花
export default {
  title: '有噴水池的庭園', bounds: 26, center: [29, -149],
  build(k) {
    const act = troupe(k), wing = []; hills(k); field(k); pavilion(k);
    /* 小路：繞著噴水池一圈，接到亭子和活動中心 */
    piece(k, 0, 0, 0, 0, h => h.ground(() => { const P = '#c2b190', E = C.stone; for (const [l, w] of [[smooth([[34.5, -143.6], [32.6, -144.6], [30, -146.6]], 1), 1], [smooth([[41.5, -145.6], [38.6, -142.6], [34.5, -143.6]], 1), 0.95], [smooth([[23.2, -145], [17, -138], [9, -130], [4, -126.4]], 1.4), 1.1], [smooth([[21, -151], [10, -154], [-4, -156], [-20, -156]], 1.4), 1.05], [smooth([[27.4, -155], [29, -162], [34, -170]], 1.4), 0.9]]) { ribbon(h, l, [w + 0.16, 0.006], [-w - 0.16, 0.006], E); ribbon(h, l, [w, 0.012], [-w, 0.012], P); } const c = ring(RING); ribbon(h, c, [1.26, 0.008], [-1.26, 0.008], E); ribbon(h, c, [1.1, 0.016], [-1.1, 0.016], P); }));
    fountain(k, act, X, Z, { r: 2.9, high: 3.1 });
    /* 花圃：圍著小路的弧形花床，亭子外面那一排最近 */
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.39, r = 7.5; flowers(k, X + Math.sin(a) * r, Z + Math.cos(a) * r, 3.4, 1.5, HUES[i % 4], { turn: a, round: true, gap: 0.42, seed: i + 2 }); }
    for (let i = 0; i < 6; i++) shrub(k, 37.1 - (i % 2) * 0.25, -153.3 + i * 1.42, 1.32, { cols: NEAR[i % 2], col: '!#8cc45a', col2: '!#6fae4c', bloom: 1.7 }); flowers(k, 35.6, -150, 0.9, 7.4, HUES[1], { gap: 0.4, seed: 21 });
    for (const [x, z, s, i] of [[33.6, -157, 1.3, 0], [31.6, -158, 1.05, 2], [36.6, -138.8, 1.2, 2], [27.4, -138.6, 1, 0], [15.4, -146, 1.1, 0], [14.4, -157, 1.2, 2], [12, -150.6, 1.1, 1], [18, -160, 1.2, 0], [17, -138, 1, 1]]) shrub(k, x, z, s, { cols: HUES[i], col: C.leaf2, far: x < 28 });
    piece(k, 0, 0, 0, 0, h => { const R = dice(3); for (const [x0, z0, x1, z1] of [[8, -161, 8, -136], [8.6, -162, 24, -163.4], [31, -163.4, 40, -161.6]]) { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.5); for (let i = 0; i <= n; i++) { const u = i / n; if (x0 === 8 && Math.abs(z0 + (z1 - z0) * u + 154) < 1.6) continue; h.ball(x0 + (x1 - x0) * u, 0.42, z0 + (z1 - z0) * u, [0.95, 0.52 + R() * 0.12, 0.8], i % 2 ? C.leaf : C.leaf2, 0.03, 7); } } });
    for (const [x, z, t] of [[26.4, -142.7, Math.PI], [18.6, -149, Math.PI / 2], [26.8, -156.6, 0]]) bench(k, x, z, t); for (const [x, z] of [[30.4, -141.8], [32.4, -156.8], [18.2, -143.2], [18.2, -156.4]]) { piece(k, x, 0, z, 0, h => { h.cyl(0, 1.2, 0, 0.09, 0.06, 2.4, '#4f665c', 0.02, 7); h.cyl(0, 0.12, 0, 0.17, 0.12, 0.24, '#4f665c', 0.02, 7); }); globe(k, x, 2.36, z, 0.2); }
    /* 學生活動中心（今天的風雩樓）和更遠的校舍 */
    school(k, 0, -118.5, Math.PI, { w: 24, d: 15, floors: 2, bay: 3.4 }); school(k, -34, -148, Math.PI / 2, { w: 40, d: 9, floors: 2, roof: C.tile, bay: 4 });
    grove(k, [[29.6, -160.8, 1.15], [45.4, -139, 1.2], [11.4, -143.4, 1.2], [47.5, -157.5, 1.3]], { cast: true });
    grove(k, [[4, -147, 1.3], [3, -160, 1.4], [12, -166, 1.4], [22, -168, 1.5], [34, -171, 1.5], [-6, -166, 1.6], [-12, -138, 1.4], [18, -131, 1.3], [27, -128, 1.4], [48, -176, 1.6], [56, -168, 1.6]]);
    woods(k, Array.from({ length: 60 }, (_, i) => { const u = i / 59, q = (i * 0.618) % 1; return u < 0.5 ? [-30 + u * 210, -190 - q * 22, 3.4 + q * 3] : [-64 - q * 26, -200 + (u - 0.5) * 190, 3.2 + q * 2.6]; }));
    patches(k, [[33, -150, 2.4], [15, -152, 2.6], [26, -140, 2.2], [20, -162, 3], [4, -138, 5], [36, -163, 3]]); tufts(k, 90, R => [6 + R() * 30, -165 + R() * 34], { h: 0.26 });
    /* 庭園的下午 */
    person(k, 32.2, -154.4, { turn: -1, top: '#c98a4a', pants: '#4a5570', bell: true, style: 'side', pose: 'photo', far: true }); person(k, 26.1, -142.8, { turn: Math.PI, y: 0.5, top: '#eeece4', skirt: '#33466e', style: 'bob', pose: 'sit', far: true }); person(k, 26.9, -142.8, { turn: Math.PI + 0.3, y: 0.5, top: '#7fa3c4', style: 'short', pose: 'sit', far: true });
    person(k, 28.4, -145.6, { turn: 2.7, top: '#d98a94', skirt: '#7a4a5a', style: 'long', pose: 'wave', far: true }); person(k, 19.6, -148.4, { turn: 1.2, top: '#6f8f5a', pants: '#4b4f5e', pose: 'read', far: true });
    act.walk(person(k, 0, 0, { act, far: true, top: '#eeece4', pants: '#4a5570', bell: true, bag: '#7c8a55' }), ring(RING, 26, 2.2).slice(0, -1), { loop: true, start: 2, speed: 0.8 }); act.walk(person(k, 0, 0, { act, far: true, top: '#8fb0a0', skirt: '#5b4a5e', style: 'braid' }), ring(RING - 0.7, 26, 2.2).slice(0, -1), { loop: true, start: 1.6, speed: 0.71 });
    act.walk(person(k, 0, 0, { act, far: true, top: '#8a9fb5', pants: '#4b4f5e', style: 'side', glasses: '#3a3d48' }), [[4, -126.8], [9, -130], [16, -138], [21, -144]], { start: 9, speed: 0.8 }); bike(k, 19.4, -140.8, 0.6, { far: true });
    birds(k, act, [6, 15, -160], { r: 13, s: 1.3, n: 4 }); { const g = act.joint(30, 0.9, -148.6, 0, () => { for (const d of [-1, 1]) wing.push(act.joint(0, 0, 0, 0, () => piece(k, 0, 0, 0, 0, h => { h.quad([0, 0, -0.07], [d * 0.13, 0, -0.1], [d * 0.13, 0, 0.09], [0, 0, 0.07], '#f2c84b'); h.quad([0, 0, 0.07], [d * 0.13, 0, 0.09], [d * 0.13, 0, -0.1], [0, 0, -0.07], '#f2c84b'); }))); }); act.tick(t => { g.position.set(32.6 + Math.sin(t * 0.7) * 1.6, 1.25 + Math.sin(t * 2.3) * 0.22, -149.4 + Math.sin(t * 0.43) * 2); g.rotation.y = t * 0.6; wing.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (0.5 + Math.sin(t * 11) * 0.7); }); }); }
    /* 1970 年畢業紀念冊：背對亭子站一排，看著鏡頭 */
    const grads = bundle(k, '畢業生', () => { person(k, 32.6, -141.2, { turn: -0.35, gown: '#3a4260', grad: 0, style: 'side', s: 1.04 }); person(k, 33.45, -141.5, { turn: -0.42, gown: '#3a4260', grad: 0.4, style: 'short', glasses: '#3a3d48', pose: 'hold' }); person(k, 34.3, -141.9, { turn: -0.55, gown: '#3a4260', grad: 0, style: 'bob', s: 0.97 }); });
    /* 紀念冊那個角度拍不到噴水池邊散步的人，先收起來 */
    const live = act.done(), strollers = ['會動的人物', '會動的描邊'].map(n => k.root.getObjectByName(n)).filter(Boolean), look = name => { const book = name === 'yearbook'; grads.visible = book; strollers.forEach(o => { o.visible = !book; }); }; look('main'); return { ...live, look };
  },
  views: { main: [45.2, 1.47, -150.26, 20, 1.9, -149.9, 46], fountain: [32.9, 1.9, -145.6, 25.9, 1.35, -149.8, 44], card: [33.6, 2.6, -152.6, 26, 1.3, -149.8, 42], yearbook: [31.6, 1.45, -136.9, 37.2, 1.5, -146, 40] },
};
