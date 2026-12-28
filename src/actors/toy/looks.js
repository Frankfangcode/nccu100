/**
 * 把遊戲原本的外觀設定（content/*.json 的 look）換成公仔的零件與配色。
 * 顏色一律照原設定；原設定沒寫的（衣服版型、髮型細節、鞋色）用角色編號固定抽一種，同一個人每次進遊戲都長一樣。
 */
import { shade } from './build.js';

const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ h >>> 15) >>> 0; };
const lum = h => { const n = parseInt(h.slice(1), 16); return (0.3 * (n >> 16) + 0.59 * (n >> 8 & 255) + 0.11 * (n & 255)) / 255; };
const HAIR = { short: ['short1', 'short2', 'short3'], side: ['side1', 'side2'], bowl: ['bowl', 'bob'], long: ['long1', 'long2'], '': ['short3', 'short1'] };
/** 預設膚色：比舊模型粉一點，新的光影下才不會偏黃 */
const SKIN = '#ffd9c6';
/** 純黑的頭髮在陽光下會糊成一片，稍微提亮 */
const lift = c => { const n = parseInt(c.slice(1), 16), v = [n >> 16, n >> 8 & 255, n & 255], k = Math.max(0, 40 - Math.max(...v)); return '#' + [v[0] + k, v[1] + k * 0.86, v[2] + k * 0.84].map(x => Math.round(x).toString(16).padStart(2, '0')).join(''); };
const FEMALE = new Set(['bob', 'long1', 'long2', 'updo', 'hatbob']);
/** 稱呼是學姊、學長的，髮型跟著稱呼走（原設定只有短、旁分、長、香菇頭四種） */
const SHE = /學姊|學姐|學妹|阿姨/, HE = /學長/;
const SHE_HAIR = { short: ['bob', 'long2'], bowl: ['bob'], side: ['long2', 'long1'], long: ['long1', 'long2'], '': ['bob', 'long1'] };
const TOPS = ['crew', 'crew', 'hood', 'shirt', 'tee', 'stripe', 'hood', 'shirtS'];
const SHOES = [['#f6f5f1', '#e2554a'], ['#f6f5f1', '#3f7fd0'], ['#33363f', '#f4f4f0'], ['#d9534a', '#f7f5ef'], ['#f6f5f1', '#4aa36a'], ['#3b5b94', '#f7f5ef']];
/** 有名字的人：指定髮型、臉或衣服，讓他更像原本的設定 */
const PEOPLE = {
  principal: { hair: 'side1', face: 'a' }, dean: { hair: 'bowl', face: 'c' }, chiang: { hair: 'side1', face: 'a' }, koko: { hair: 'bob', face: 'b' }, fang: { hair: 'short3', face: 'a' }, cop: { hair: 'cop', face: 'c' },
  'warn-track': { hair: 'short2', face: 'c', top: 'hood' }, 'warn-lion': { hair: 'long2', face: 'b', top: 'crew' }, 'pool-counter': { hair: 'bob', face: 'b', top: 'shirt' }, wen: { hair: 'short3', face: 'a', top: 'bare', bottom: 'trunks' }, lifeguard: { hair: 'short2', face: 'c', top: 'tee', bottom: 'shorts' },
  wenz: { hair: 'side1', face: 'a' }, 'biz-liang': { hair: 'long1', face: 'b', top: 'shirt' }, 'biz-huang': { hair: 'short1', face: 'a', top: 'crew' }, 'gym-kofi': { hair: 'curly' }, 'gym-andre': { hair: 'curly' }, 'gym-mei': { hair: 'long2', face: 'b' }, 'gym-staff': { hair: 'short1', top: 'shirtS', bottom: 'pants' }, 'gym-boyu': { hair: 'bowl' }, 'gym-tall': { hair: 'short3', bottom: 'pants' },
  'old-principal': { hair: 'oldcap', face: 'a', top: 'shirt', bottom: 'pants', sole: '#1d1d1f', tuck: 0.235 },
};
/** 戴帽子或假髮的活動服裝：頭髮改成貼頭的，不會穿出來 */
const HATS = new Set(['bz26-D03', 'bz26-D08', 'bz26-D10', 'bz26-D31', 'bz26-C06']);
/** 平帽簷的帽子：帽簷底下的高度（遊戲公尺）。頭髮高過帽簷的部分壓平，不會從帽簷穿出來 */
const PRESS = { 'bz26-D08': 0.99 + 0.132, 'bz26-D10': 0.99 + 0.194 };
const COSTUME_HAIR = { 'bz26-D04': 'side1', 'bz26-D24': 'long1', 'bz26-D25': 'long2', 'bz26-D26': 'updo', 'bz26-D27': 'updo', 'bz26-D29': 'updo' };
const mixHex = (a, b, t) => { const p = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }, q = p(b); return '#' + p(a).map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

/** @param {string} id 角色編號 @param {object} o 原本的 look；look.like 寫另一個編號，就跟那個人長得一樣（同一個人站在兩個地方時用） @param {{ costume?: boolean, room?: string|null, hat?: boolean, title?: string }} [ctx] */
export function toyLook(id, o = {}, { costume = false, room = null, hat = false, title = '' } = {}) {
  const h = hash(o.like || id), P = PEOPLE[id] || {}, tone = !o.skin || o.skin.toLowerCase() === '#ffe1cc' ? SKIN : o.skin, dark = lum(tone) < 0.5, pick = (list, s) => list[(h >>> s) % list.length];
  const skin = lum(tone) < 0.3 ? mixHex(tone, '#b67c54', 0.26) : tone;   // 膚色很深的人稍微提亮，眼睛和嘴巴才看得清楚
  const she = SHE.test(title), he = !she && HE.test(title), kind = o.hairStyle || '', styles = she ? SHE_HAIR[kind] || SHE_HAIR[''] : he && kind === 'long' ? ['side2'] : HAIR[kind] || HAIR[''];
  let hair = P.hair || COSTUME_HAIR[id] || (dark && o.hairStyle === 'short' ? 'buzz' : pick(styles, 3));
  if (hat || HATS.has(id)) hair = she ? 'hatbob' : 'flat';
  if (o.cap && hair !== 'cop' && hair !== 'oldcap') hair = 'cop';   // 戴帽子的路人：跟警察同一種大盤帽，顏色照 look.cap
  const face = P.face || (FEMALE.has(hair) ? 'b' : pick(['a', 'c', 'a'], 7));
  const plain = costume || room === 'gym' || id.startsWith('bz26-pt-');
  const top = o.suit ? 'suit' : o.police ? 'police' : o.hood ? 'hood' : P.top || (o.buttons ? (o.shortSleeve ? 'shirtS' : 'shirt') : o.shortSleeve || id.startsWith('bz26-pt-') ? 'tee' : plain ? 'crew' : pick(TOPS, 11));
  const bottom = P.bottom || (o.suit || o.police ? 'slacks' : room === 'gym' ? 'shorts' : 'pants');
  const casual = pick(SHOES, 17), shoe = o.shoe || (bottom === 'slacks' ? '#2a2a2e' : casual[0]);
  const parts = [`head.${hair}`, `face.${face}`, `top.${top}`, `bottom.${bottom}`];
  if (o.glasses) parts.push(o.rect ? 'glasses.rect' : 'glasses.round');
  if (o.bag) parts.push('extra.bag');
  if (o.watch) parts.push('extra.watch');
  if (o.flyer) parts.push('extra.flyer');
  if (o.pin) parts.push('extra.pin');
  if (o.mole) parts.push('extra.mole');
  const T = o.top || '#5a7fb0', hairC = lift(o.hair || '#2a2220'), bag = o.bag || '#f2c94c';
  return { parts, press: PRESS[id], tuck: P.tuck, palette: {
    SKIN: skin, HAIR: hairC, TOP: T, TOP2: top === 'hood' || top === 'crew' ? shade(T, lum(T) > 0.85 ? 0.9 : 0.82) : shade(T, 0.84), PANTS: o.pants || '#2f3446', SHOE: shoe, SOLE: P.sole || (lum(shoe) < 0.4 ? '#f4f3ee' : o.shoe ? '#dcdcd6' : casual[1]),
    SHIRT: '#fbfaf6', TIE: o.tie || '#6b3f8f', BAG: bag, BAG2: shade(bag, 0.8), BROW: o.brow || (lum(hairC) > 0.7 ? shade(hairC, 0.72) : lum(skin) < 0.4 ? '#150c08' : hairC), GLASS: o.glasses || '#2a2c4a', CAP: o.cap || '#5f6b4a', SOCK: '#fdfdfa', TRIM: casual[1],
  } };
}

/** 「全角色設定」把頭髮、帽子、配件卸下時，公仔也跟著拿掉 */
export function stripLook(look, gone) {
  if (!gone.hair && !gone.headwear && !gone.accessory) return look;
  let parts = look.parts;
  if (gone.accessory) parts = parts.filter(p => !/^(glasses\.|extra\.(bag|watch|flyer)$)/.test(p));
  if (gone.headwear) parts = parts.map(p => (p === 'head.cop' || p === 'head.oldcap' ? 'head.flat' : p));
  if (gone.hair) parts = parts.map(p => (/^head\./.test(p) && p !== 'head.cop' && p !== 'head.oldcap' ? 'head.bald' : p));
  return { ...look, parts, press: gone.headwear ? undefined : look.press };
}

/* ---------- 主角的衣櫃 ---------- */
export const HERO_COLORS = { skin: SKIN, hair: '#5a3c2c' };
export const HERO_OUTFITS = {
  tee: { parts: ['head.player', 'face.player', 'p_tee'], palette: { TOP: '#58aee8', TOP2: '#4a97cc', PANTS: '#33447a', SHOE: '#f8f7f3', SOLE: '#e2554a', TRIM: '#e9574c', BAG: '#ffc23a', BAG2: '#eb9f2c' } },
  hood: { parts: ['head.player', 'face.player', 'p_hood'], palette: { TOP: '#2f6be0', TOP2: '#2558c0', PANTS: '#353b52', SHOE: '#f8f7f3', SOLE: '#f1f1ec', TRIM: '#2f74e0', BAG: '#ffc23a', BAG2: '#eb9f2c' } },
  /** 學士服：袍子、V 形領巾、方帽是一整套，不跟其他衣服混搭 */
  gown: { parts: ['head.gcap', 'face.player', 'p_gown'], palette: { TOP: '#2b2d38', TOP2: '#24252e', TIE: '#7e5bb8', PANTS: '#30323e', SHOE: '#2f313b', SOLE: '#4a4c58', TRIM: '#3d3f4c', CAP: '#2b2d38', BAG: '#e9b43c', BAG2: '#c8952a' } },
  eagle: { parts: ['head.eagle', 'face.eagle', 'top.eagle', 'bottom.eagle'], palette: { TOP: '#2a55b5', TOP2: '#f4b83c', PANTS: '#7d5538', HAIR: '#f7f5ef', SKIN: '#fbf9f3', BROW: '#2a2326' } },
  swim: { parts: ['head.swim', 'face.player', 'top.bare', 'bottom.trunks'], palette: { CAP: '#e8463c', PANTS: '#1f6fd0' } },
};
/** NCCU 棒球帽的顏色 */
export const CAPS = { navy: '#25386e', white: '#f4f2ea' };
/** @param {{ cap?: 'navy'|'white', outfit?: string, top?: string, bottom?: string, hair?: string, bag?: string, hat?: boolean, bald?: boolean }} pick bag 可以是顏色或 'none'（不背書包） */
export function heroLook({ outfit = 'tee', top, bottom, hair, bag, cap, hat = false, bald = false } = {}) {
  const o = HERO_OUTFITS[outfit], p = { SKIN: HERO_COLORS.skin, HAIR: hair || HERO_COLORS.hair, BROW: hair || '#4a3226', SHIRT: '#fbfaf6', SOCK: '#fdfdfa', CAP: '#e8463c', TIE: '#6b3f8f', GLASS: '#2a2c4a', ...o.palette };
  const own = outfit === 'swim' || outfit === 'eagle', gown = outfit === 'gown', capped = !own && !gown && !bald && CAPS[cap]; if (capped) p.CAP = capped;
  if (own) { if (outfit === 'eagle') Object.assign(p, o.palette); } else if (!gown) { if (top) { p.TOP = top; p.TOP2 = shade(top, 0.82); } if (bottom) p.PANTS = bottom; if (bag && bag !== 'none') { p.BAG = bag; p.BAG2 = shade(bag, 0.8); } }
  const swap = n => (n === 'head.player' ? (bald ? 'head.bald' : capped ? 'head.ncap' : hat ? 'head.flat' : n) : bag === 'none' && n.startsWith('p_') ? n + '0' : n);
  /* 貼在衣服和帽子上的字（prints.js）：背書包時字縮小，才不會被背帶擋住 */
  const print = gown ? 'emblem' : outfit === 'hood' ? (bag === 'none' ? 'hood' : 'hoodBag') : '';
  return { parts: own || gown ? o.parts : o.parts.map(swap), palette: p, npcBody: own, print, capPrint: !!capped };
}
