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
    const q = { m, slot: M[0], kind: M[1], tri: TRI[n] || [200, 60], bone: p.m.si ? 'hips' : p.bone === 'pack' ? 'body' : p.bone === 'top' ? 'body' : p.bone };
    if (typeof M[2] === 'string') q.color = M[2]; else if (M[2]) q.tint = () => M[2]; if (col && M[0] === 'SKIN') q.tint = (x, y, z, i) => [col[i * 3] / 255, col[i * 3 + 1] / 255, col[i * 3 + 2] / 255];
    if (n === 'tee') q.bands = { axis: 1, list: [[0.834, 0.89]], slot: 'SHIRT' };
    out.push(q);
  }
  return out;
}
/** 主角身體的尺寸：肩膀在 [0.19, 0.63]，手肘、腿的分界也不一樣 */
export const PLAYER = { p_tee: () => pick('game'), p_hood: () => pick('hood'), /* 沒背書包 */ p_tee0: () => pick('game', false), p_hood0: () => pick('hood', false) };
