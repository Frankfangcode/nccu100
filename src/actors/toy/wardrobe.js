/**
 * 公仔主角在「換衣間」裡的衣櫃：衣服、上衣／褲子／頭髮／書包的顏色，加上原本就有的帽子、背心、手持物。
 * 帽子、背心、手持物沿用原本的換裝系統與保存位置；衣服和顏色存在另一個鍵，都不寫進遊戲存檔。
 */
import { WARDROBE_CATALOG } from '../wardrobe-config.js';

export const TOY_LOOK_KEY = 'nccu100.toy-look.player.v1';
const opt = list => Object.freeze(list.map(([id, label, color]) => Object.freeze(color ? { id, label, color } : { id, label })));
const LEGACY = ['headwear', 'outerwear', 'leftHand'];
/** NCCU 棒球帽是公仔自己的零件，不經過原本的四角色換裝 */
export const NCCU_CAPS = { 'nccu-navy': 'navy', 'nccu-white': 'white' };
/** 要先拿到才能穿的套裝。lock 是代號，有沒有拿到由 createToyCloset 的 suits 決定 */
const SUITS = Object.freeze([{ id: 'default', label: '自由搭配' }, { id: 'gown', label: '學士服', lock: 'gown' }, { id: 'eagle', label: '雄鷹裝', lock: 'eagle' }].map(Object.freeze));
export const TOY_CATALOG = Object.freeze({
  suit: SUITS,
  outfit: opt([['default', 'T 恤短褲'], ['hood', 'NCCU 帽 T']]),
  headwear: Object.freeze([...WARDROBE_CATALOG.headwear, ...opt([['nccu-navy', '深藍 NCCU 帽'], ['nccu-white', '白色 NCCU 帽']])]), outerwear: WARDROBE_CATALOG.outerwear, leftHand: WARDROBE_CATALOG.leftHand,
  top: opt([['default', '原本的藍', '#58aee8'], ['c8443c', '磚紅', '#c8443c'], ['3f8f5a', '草綠', '#3f8f5a'], ['e58aa5', '粉紅', '#e58aa5'], ['8a6ad0', '紫', '#8a6ad0'], ['e8843a', '橘', '#e8843a'], ['f0c94a', '鵝黃', '#f0c94a'], ['f2eee2', '米白', '#f2eee2'], ['33363f', '炭黑', '#33363f']]),
  bottom: opt([['default', '原本的深藍', '#33447a'], ['4a6fa5', '牛仔藍', '#4a6fa5'], ['b89b6c', '卡其', '#b89b6c'], ['26272e', '黑', '#26272e'], ['6d7280', '灰', '#6d7280'], ['3d4a3a', '墨綠', '#3d4a3a']]),
  hair: opt([['default', '原本的棕', '#5a3c2c'], ['28221f', '黑', '#28221f'], ['8a5a36', '淺棕', '#8a5a36'], ['c9a154', '金', '#c9a154'], ['7a2f3a', '酒紅', '#7a2f3a'], ['4a5f9e', '藍', '#4a5f9e']]),
  bag: opt([['default', '原本的黃', '#ffc23a'], ['none', '不背書包'], ['d9433d', '紅', '#d9433d'], ['2d4f9e', '藍', '#2d4f9e'], ['3f8f5a', '綠', '#3f8f5a'], ['e58aa5', '粉紅', '#e58aa5'], ['33363f', '黑', '#33363f']]),
});
export const TOY_SLOT_NAMES = Object.freeze({ suit: '套裝', outfit: '衣服', headwear: '頭部', outerwear: '外搭', leftHand: '手持', top: '上衣顏色', bottom: '褲子顏色', hair: '髮色', bag: '書包' });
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
/** 選項換成 looks.js 的 heroLook 看得懂的樣子。穿套裝時，其他欄位先不看 */
export function heroStyleFrom(config) {
  const s = config.slots, color = k => (s[k] === 'default' ? undefined : s[k] === 'none' ? 'none' : '#' + s[k]), free = s.suit === 'default', cap = NCCU_CAPS[s.headwear];
  return { outfit: !free ? s.suit : s.outfit === 'default' ? 'tee' : s.outfit, top: color('top'), bottom: color('bottom'), hair: color('hair'), bag: color('bag'), cap: free ? cap : undefined, hat: free && s.headwear !== 'default' && !cap };
}
/**
 * 給換衣間面板用的衣櫃。storage 是本機儲存，controller、store 是原本的換裝控制器與保存。
 * suits：owned(代號) 拿到了沒、hint(代號, 詳細) 怎麼拿（格子下的短句，或點下去的完整說明）、eagle(要不要) 換上或脫下雄鷹（actors/player.js）
 */
export function createToyCloset({ storage, controller, store, heroStyle, suits }) {
  const wear = config => { for (const k of ['top', 'bottom', 'hair', 'bag', 'cap']) delete heroStyle[k]; Object.assign(heroStyle, heroStyleFrom(config)); };
  const legacyOf = config => ({ schemaVersion: 1, actorId: 'player', slots: Object.fromEntries(LEGACY.map(k => [k, NCCU_CAPS[config.slots[k]] ? 'default' : config.slots[k]])) });
  const lockOf = (slot, item) => TOY_CATALOG[slot]?.find(o => o.id === item)?.lock, bare = validateToyLook({ schemaVersion: 1, actorId: 'player', slots: {} });
  /** 還沒拿到的品項回傳怎麼拿，拿到了回傳空字串 */
  const locked = (slot, item, full = false) => { const lock = lockOf(slot, item); return lock && !suits.owned(lock) ? suits.hint(lock, full) : ''; };
  const read = () => {
    const json = storage.getItem(TOY_LOOK_KEY), own = json === null ? { slots: {} } : JSON.parse(json), old = store.read().actors.player, slots = { ...own.slots, ...(old ? old.slots : {}) };
    if (NCCU_CAPS[own.slots?.headwear]) slots.headwear = own.slots.headwear;
    slots.suit ??= suits.owned('eagle') ? 'eagle' : 'default';   // 以前永久變成雄鷹的存檔：進來還是雄鷹，可以自己脫掉
    if (locked('suit', slots.suit)) slots.suit = 'default';      // 重新開始冒險之後，還沒拿到的先收起來
    return validateToyLook({ schemaVersion: 1, actorId: 'player', slots });
  };
  /** persist 為 false 是試穿：關掉換衣間會穿回保存的樣子 */
  const apply = (value, { persist = true } = {}) => {
    const config = validateToyLook(value), { suit } = config.slots, hint = persist && locked('suit', suit, true); if (hint) throw new Error(hint);
    if (suit !== 'eagle') suits.eagle(false);   // 先脫下雄鷹，人形的帽子和背心才裝得上去
    if (suit === 'default') controller.apply(legacyOf(config), { persist });
    else { controller.apply(legacyOf(bare), { persist: false }); if (persist) store.writeActor(legacyOf(config)); }   // 套裝先收起帽子和背心，但記得原本的搭配
    if (persist) {
      const slots = Object.fromEntries(OWN.map(k => [k, config.slots[k]])); if (NCCU_CAPS[config.slots.headwear]) slots.headwear = config.slots.headwear;
      if (Object.values(slots).every(v => v === 'default') && !suits.owned('eagle')) storage.removeItem(TOY_LOOK_KEY); else storage.setItem(TOY_LOOK_KEY, JSON.stringify({ schemaVersion: 1, actorId: 'player', slots }));
    }
    wear(config); if (suit === 'eagle') suits.eagle(true); return config;
  };
  return { id: 'player', name: '主角', catalog: TOY_CATALOG, slotNames: TOY_SLOT_NAMES, frames: TOY_SLOT_FRAMES, read, validate: validateToyLook, apply, locked,
    reset() { apply(bare); store.removeActor('player'); },
    /** 只換套裝，其他搭配不動（任務拿到新衣服時自動穿上） */
    wearSuit(suit) { const config = read(); return apply({ ...config, slots: { ...config.slots, suit } }); },
    /** 進遊戲時把上次保存的造型穿回來 */
    restore() { apply(read(), { persist: false }); } };
}
