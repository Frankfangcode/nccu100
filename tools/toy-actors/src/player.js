/** 主角的衣服：沿用「蓋亞造界 3D 角色」頁面的 Frank 模型，把材質名稱對到遊戲的顏色槽。頭用 heads.js 的 player。 */
import frank from './frank.js';
const TRI = { tee: [1500, 420], collar: [320, 90], neck: [90, 40], sleeve: [520, 150], armS: [620, 170], shorts: [1300, 360], leg: [420, 120], sock: [300, 80], shoe: [620, 170], toe: [200, 60], strapS: [260, 70], heel: [140, 40], sole: [420, 120], bag: [760, 200], flap: [420, 120], pocket: [320, 90], handle: [120, 40], buckle: [90, 0], charm: [160, 40], charmS: [40, 0], strapsA: [760, 200], straps: [760, 200], strapsB: [760, 200], buckleA: [200, 60], buckleB: [200, 60], hoodie: [2000, 560], hoodPk: [420, 110], hoodHem: [360, 100], inner: [240, 70], cords: [220, 60], tips: [260, 60], sleeveH: [560, 150], cuffH: [260, 80], jogger: [1300, 360], cuffJ: [280, 80] };
const MAT = { tee: ['TOP', 'knit'], collar: ['SHIRT', 'rib'], skin: ['SKIN', 'skin'], sleeve: ['TOP', 'knit'], shorts: ['PANTS', 'twill'], sock: ['SOCK', 'rib'], shoe: ['SHOE', 'gloss'], toe: ['SHOE', 'gloss', [0.94, 0.94, 0.96]], trim: ['TRIM', ''], sole: ['SOLE', ''], bag: ['BAG', 'twill'], bag2: ['BAG2', 'twill'], strap: ['BAG2', 'twill'], buckle: ['FIX', 'gloss', '#3b3f4c'], leaf: ['FIX', '', '#58bd62'], steel: ['FIX', 'metal', '#c9ced8'], hoodie: ['TOP', 'knit'], hoodRib: ['TOP2', 'rib'], jogger: ['PANTS', 'twill'], jogRib: ['PANTS', 'rib', [0.86, 0.86, 0.9]], cord: ['SHIRT', ''] };
const BAG = new Set(['strapS', 'bag', 'flap', 'pocket', 'handle', 'buckle', 'charm', 'charmS', 'strapsA', 'straps', 'strapsB', 'buckleA', 'buckleB']);
const SKIP = new Set(['head', 'hair', 'hairCap', 'brow', 'ball', 'zip']);
let F; const get = () => (F ||= frank());
function pick(fit, bag = true) {
  const C = get(), out = [], ry = C.place.leg.ry, tx = C.place.leg.t[0], c = Math.cos(ry), s = Math.sin(ry);
  for (const [n, p] of Object.entries(C.parts)) {
    if (SKIP.has(n) || (!bag && (BAG.has(n) || p.bone === 'pack')) || p.face || p.noAO || (p.fit && p.fit !== fit)) continue; const M = MAT[p.mat]; if (!M) throw new Error('沒有對應的材質 ' + p.mat);
    let m = { pos: p.m.pos.slice(), nor: p.m.nor.slice(), idx: p.m.idx.slice() }; const col = p.m.col;
    if (p.bone === 'leg') for (let i = 0; i < m.pos.length; i += 3) { const [x, z, a, b] = [m.pos[i], m.pos[i + 2], m.nor[i], m.nor[i + 2]]; m.pos[i] = x * c + z * s + tx; m.pos[i + 2] = -x * s + z * c; m.nor[i] = a * c + b * s; m.nor[i + 2] = -a * s + b * c; }
    if (p.bone === 'pack' && C.packY?.[fit]) for (let i = 1; i < m.pos.length; i += 3) m.pos[i] += C.packY[fit];
    const q = { n, m, slot: M[0], kind: M[1], tri: TRI[n] || [200, 60], bone: p.m.si ? 'hips' : p.bone === 'pack' ? 'body' : p.bone === 'top' ? 'body' : p.bone };
    if (typeof M[2] === 'string') q.color = M[2]; else if (M[2]) q.tint = () => M[2]; if (col && M[0] === 'SKIN') q.tint = (x, y, z, i) => [col[i * 3] / 255, col[i * 3 + 1] / 255, col[i * 3 + 2] / 255];
    if (n === 'tee') q.bands = { axis: 1, list: [[0.834, 0.89]], slot: 'SHIRT' };
    out.push(q);
  }
  return out;
}
/** 主角身體的尺寸：肩膀在 [0.19, 0.63]，手肘、腿的分界也不一樣 */
export const PLAYER = { p_tee: () => pick('game'), p_hood: () => pick('hood'), /* 沒背書包 */ p_tee0: () => pick('game', false), p_hood0: () => pick('hood', false) };

import { cap, clamp, curve, decal, drop, ell, grad, join, meshify, mirror, mix, noise, ov, smax, smin, smooth, sstep, tube } from './kit.js';
/* ---------- NCCU 帽 T（抽繩縮短，胸前留給字） ---------- */
export const chest = (x, y, z) => { const RX = curve([[0.62, 0.352], [0.68, 0.352], [0.78, 0.347], [0.9, 0.335], [1.0, 0.316], [1.1, 0.286], [1.19, 0.226], [1.26, 0.14], [1.31, 0.06]]), rx = RX(y), rz = rx * 0.86, zz = z - 0.018 * sstep(1.15, 0.85, y), q = Math.pow(Math.pow(Math.abs(x / rx), 2.15) + Math.pow(Math.abs(zz / rz), 2.15), 1 / 2.15); return smin((q - 1) * rz * 0.93 - 0.024, cap(Math.abs(x), y, z, 0.2, 1.125, -0.005, 0.315, 1.1, -0.005, 0.1, 0.104), 0.09); };
const hoodN = bag => pick('hood', bag).filter(q => !['cords', 'tips', 'stH'].includes(q.n));
PLAYER.p_hood = () => hoodN(true); PLAYER.p_hood0 = () => hoodN(false);
/* ---------- 學士袍 ---------- */
const GR = curve([[0.3, 0.5], [0.45, 0.462], [0.65, 0.418], [0.85, 0.388], [1.0, 0.362], [1.1, 0.325], [1.19, 0.25], [1.26, 0.16], [1.31, 0.07]]);
const folds = (x, y, z) => { const a = Math.atan2(x, z); return (0.022 * Math.cos(a * 11 + 0.5 * Math.sin(a * 3)) + 0.008 * Math.cos(a * 23)) * sstep(0.95, 0.35, y); };
const gownF = (x, y, z) => { const r = GR(y) , rz = r * 0.87, q = Math.pow(Math.pow(Math.abs(x / r), 2.1) + Math.pow(Math.abs(z / rz), 2.1), 1 / 2.1); return smin((q - 1) * rz * 0.93 - folds(x, y, z), cap(Math.abs(x), y, z, 0.2, 1.12, -0.005, 0.325, 1.095, -0.005, 0.108, 0.115), 0.09); };
const gown = (x, y, z) => { let d = gownF(x, y, z); d = smax(d, 0.33 - y, 0.02); d = smax(d, y - 1.235 - 0.3 * (x * x + z * z), 0.03); return smax(d, -smax(gownF(x, y, z) + 0.035, y - 0.7, 0.03), 0.012); };
/* 袍子下襬跟著腿走一半，走路時不會整片僵住 */
const drape = (x, y) => { const k = 0.62 * sstep(0.72, 0.36, y) * sstep(0, 0.2, Math.abs(x)); return [x > 0 ? 'legR' : 'legL', k]; };
const slv = (x, y, z) => { let d = cap(x, y, z, 0, 0, 0, 0.008, -0.35, 0, 0.115, 0.16); d += 0.007 * noise(x * 8 + 3, y * 9, z * 8) + 0.006 * Math.cos(Math.atan2(x, z) * 7) * sstep(-0.05, -0.28, y); d = smax(d, -0.345 - y, 0.014); return smax(d, -cap(x, y, z, 0.008, -0.23, 0, 0.012, -0.48, 0, 0.112, 0.152), 0.012); };
/* V 形領巾：前面收成尖角，後面是一片方領 */
const A0 = 0.655, A1 = 0.955, kO = 0.80, kI = 0.55;
const cape = (x, y, z) => { const ax = Math.abs(x), s = gownF(x, y, z) - 0.02, front = Math.max(ax - (y - A0) * kO, (y - A1) * kI - ax) * 0.75, back = Math.max(0.93 - y, 0), t = sstep(-0.07, 0.07, z), reg = mix(0.93 - y, front, t); void back; let d = smax(Math.abs(s) - 0.013, reg, 0.012); d = smax(d, ax - 0.392, 0.014); return smax(d, y - 1.245 - 0.3 * (x * x + z * z), 0.02); };
/* 緞帶：領巾上比較亮的那一道 */
const bandF = (x, y, z) => { const ax = Math.abs(x), o = (y - 0.7) * 0.68 - ax, i = ax - (y - 0.885) * 0.60; return Math.min(Math.min(o, i) , z + 0.03); };
/* 投影偶爾會把頂點甩到很遠的地方，邊太長的三角形直接拿掉 */
const tidy = (m, L) => { const k = [], P = m.pos, far = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]) > L; for (let i = 0; i < m.idx.length; i += 3) { const [a, b, c] = [m.idx[i], m.idx[i + 1], m.idx[i + 2]]; if (!far(a, b) && !far(b, c) && !far(c, a)) k.push(a, b, c); } m.idx = new Uint32Array(k); return m; };
PLAYER.p_gown = () => {
  const base = pick('hood', false).filter(q => !['hoodie', 'hoodPk', 'hoodHem', 'inner', 'cords', 'tips', 'sleeveH', 'cuffH', 'neck'].includes(q.n));
  const neck = pick('hood', false).filter(q => q.n === 'neck'), arms = pick('game', false).filter(q => ['armS'].includes(q.n));
  return [...base, ...neck, ...arms,
    { n: 'gown', m: tidy(meshify(gown, [-0.6, 0.6, 0.28, 1.34, -0.54, 0.54], 0.0165, { eps: 0.003 }), 0.06), slot: 'TOP', kind: 'twill', tri: [2700, 800], bone: 'body', drape },
    { n: 'slv', m: meshify(slv, [-0.21, 0.21, -0.38, 0.15, -0.2, 0.2], 0.0135, { eps: 0.003 }), slot: 'TOP', kind: 'twill', tri: [900, 240], bone: 'arm' },
    { n: 'cape', m: tidy(meshify(cape, [-0.46, 0.46, 0.58, 1.36, -0.46, 0.5], 0.0105, { eps: 0.002 }), 0.04), slot: 'TOP2', tri: [2300, 700], bone: 'body', solid: 1, bands: { f: bandF, slot: 'TIE' } }];
};
/* ---------- 貼在表面上的字與圖：輸出一小片彎曲的面 ---------- */
export const PATCH = { gownF: (x, y, z) => gownF(x, y, z) - 0.033, chest };
