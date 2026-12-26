/**
 * 公仔主角在「換衣間」裡的衣櫃：衣服、上衣／褲子／頭髮／書包的顏色，加上原本就有的帽子、背心、手持物。
 * 帽子、背心、手持物沿用原本的換裝系統與保存位置；衣服和顏色存在另一個鍵，都不寫進遊戲存檔。
 */
import { WARDROBE_CATALOG } from '../wardrobe-config.js';

export const TOY_LOOK_KEY = 'nccu100.toy-look.player.v1';
const opt = list => Object.freeze(list.map(([id, label, color]) => Object.freeze(color ? { id, label, color } : { id, label })));
const LEGACY = ['headwear', 'outerwear', 'leftHand'];
export const TOY_CATALOG = Object.freeze({
  outfit: opt([['default', 'T 恤短褲'], ['hood', '帽 T 長褲']]),
  headwear: WARDROBE_CATALOG.headwear, outerwear: WARDROBE_CATALOG.outerwear, leftHand: WARDROBE_CATALOG.leftHand,
  top: opt([['default', '原本的藍', '#58aee8'], ['c8443c', '磚紅', '#c8443c'], ['3f8f5a', '草綠', '#3f8f5a'], ['e58aa5', '粉紅', '#e58aa5'], ['8a6ad0', '紫', '#8a6ad0'], ['e8843a', '橘', '#e8843a'], ['f0c94a', '鵝黃', '#f0c94a'], ['f2eee2', '米白', '#f2eee2'], ['33363f', '炭黑', '#33363f']]),
  bottom: opt([['default', '原本的深藍', '#33447a'], ['4a6fa5', '牛仔藍', '#4a6fa5'], ['b89b6c', '卡其', '#b89b6c'], ['26272e', '黑', '#26272e'], ['6d7280', '灰', '#6d7280'], ['3d4a3a', '墨綠', '#3d4a3a']]),
  hair: opt([['default', '原本的棕', '#5a3c2c'], ['28221f', '黑', '#28221f'], ['8a5a36', '淺棕', '#8a5a36'], ['c9a154', '金', '#c9a154'], ['7a2f3a', '酒紅', '#7a2f3a'], ['4a5f9e', '藍', '#4a5f9e']]),
  bag: opt([['default', '原本的黃', '#ffc23a'], ['none', '不背書包'], ['d9433d', '紅', '#d9433d'], ['2d4f9e', '藍', '#2d4f9e'], ['3f8f5a', '綠', '#3f8f5a'], ['e58aa5', '粉紅', '#e58aa5'], ['33363f', '黑', '#33363f']]),
});
export const TOY_SLOT_NAMES = Object.freeze({ outfit: '衣服', headwear: '頭部', outerwear: '外搭', leftHand: '手持', top: '上衣顏色', bottom: '褲子顏色', hair: '髮色', bag: '書包' });
export const TOY_SLOT_FRAMES = Object.freeze({ headwear: 'head', outerwear: 'torso', leftHand: 'hand' });
const IDS = Object.keys(TOY_CATALOG), OWN = IDS.filter(k => !LEGACY.includes(k));
const plain = v => v !== null && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype;

/** 檢查設定；不合格就丟出錯誤。缺的欄位補成預設，之後加新品項時舊存檔還能用。 */
export function validateToyLook(value) {
  if (typeof value === 'string') { if (value.length > 4096) throw new RangeError('Look config JSON too large'); value = JSON.parse(value); }
  if (!plain(value) || value.schemaVersion !== 1 || value.actorId !== 'player' || !plain(value.slots)) throw new TypeError('Invalid look config');
  const slots = {};
  for (const key of Object.keys(value.slots)) if (!IDS.includes(key)) throw new TypeError(`Unknown look slot: ${key}`);
  for (const key of IDS) { const item = value.slots[key] ?? 'default'; if (!TOY_CATALOG[key].some(o => o.id === item)) throw new TypeError(`Invalid look item: ${key}`); slots[key] = item; }
  return { schemaVersion: 1, actorId: 'player', slots };
}
/** 選項換成 looks.js 的 heroLook 看得懂的樣子 */
export function heroStyleFrom(config) {
  const s = config.slots, color = k => (s[k] === 'default' ? undefined : s[k] === 'none' ? 'none' : '#' + s[k]);
  return { outfit: s.outfit === 'default' ? 'tee' : s.outfit, top: color('top'), bottom: color('bottom'), hair: color('hair'), bag: color('bag'), hat: s.headwear !== 'default' };
}
/** 給換衣間面板用的衣櫃。storage 是本機儲存，legacy 是原本的換裝控制器與保存 */
export function createToyCloset({ storage, controller, store, heroStyle }) {
  const wear = config => { for (const k of ['top', 'bottom', 'hair', 'bag']) delete heroStyle[k]; Object.assign(heroStyle, heroStyleFrom(config)); };
  const legacyOf = config => ({ schemaVersion: 1, actorId: 'player', slots: Object.fromEntries(LEGACY.map(k => [k, config.slots[k]])) });
  const read = () => {
    const json = storage.getItem(TOY_LOOK_KEY), own = json === null ? { schemaVersion: 1, actorId: 'player', slots: {} } : JSON.parse(json), old = store.read().actors.player;
    return validateToyLook({ schemaVersion: 1, actorId: 'player', slots: { ...own.slots, ...(old ? old.slots : {}) } });
  };
  const apply = (value, { persist = true } = {}) => {
    const config = validateToyLook(value); controller.apply(legacyOf(config), { persist });
    if (persist) { const slots = Object.fromEntries(OWN.map(k => [k, config.slots[k]])); if (Object.values(slots).every(v => v === 'default')) storage.removeItem(TOY_LOOK_KEY); else storage.setItem(TOY_LOOK_KEY, JSON.stringify({ schemaVersion: 1, actorId: 'player', slots })); }
    wear(config); return config;
  };
  return { id: 'player', name: '主角', catalog: TOY_CATALOG, slotNames: TOY_SLOT_NAMES, frames: TOY_SLOT_FRAMES, read, validate: validateToyLook, apply,
    reset() { controller.reset('player'); storage.removeItem(TOY_LOOK_KEY); wear(validateToyLook({ schemaVersion: 1, actorId: 'player', slots: {} })); },
    /** 進遊戲時把上次保存的造型穿回來 */
    restore() { wear(read()); } };
}
