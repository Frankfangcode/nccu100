// 存檔格式與遊戲既有的 v1 存檔分開演進。只取玩家進度及主角衣櫃。
import { GAME_WARDROBE_KEY, createGameWardrobeStore, validateWardrobeConfig } from '../../actors/wardrobe-config.js';
import { NCCU_CAPS, TOY_LOOK_KEY, validateToyLook } from '../../actors/toy/wardrobe.js';
import { STD_LOOK_KEY, validateStdLook } from '../../actors/std-humanoid/wardrobe.js';

export const GAME_KEY = 'nccu100-save';
export const playerKeys = [GAME_KEY, GAME_WARDROBE_KEY, TOY_LOOK_KEY, STD_LOOK_KEY];
const switches = ['haveMap', 'haveBadge', 'haveLetter', 'dogTalked', 'isEagle', 'wenzCaught'];
const flag = /^(?:(?:culture|bz26|achv|suit)_[a-zA-Z0-9_-]+|bizLiangGoing|bizHuangAsked|missionaryMet|eagleMissing|gymWon)$/;
const id = /^[a-zA-Z0-9_-]+$/;
const timestamp = t => Number.isSafeInteger(t) && t >= 0 && t <= 8640000000000000;
function check(ok) {
  if (!ok) throw new Error('無法辨識存檔，已保留原檔。');
}
function list(items, pattern) {
  check(Array.isArray(items) && items.length <= 2000);
  check(items.every(s => typeof s === 'string' && s.length <= 80 && pattern.test(s)));
  return [...new Set(items)];
}

function progress(d) {
  check(d?.v === 1 && (d.t === undefined || timestamp(d.t)));
  const game = { v: 1, t: d.t ?? 0 };
  for (const key of switches) {
    check(d[key] === undefined || typeof d[key] === 'boolean');
    game[key] = d[key] ?? false;
  }
  game.stories = list(d.stories, id);
  // setFlag 也會寫入 state，不能允許任意屬性名稱。
  game.flags = list(d.flags, flag);
  const s = d.spot;
  game.spot = null;
  if (s != null) {
    check([s.x, s.z].every(n => Number.isFinite(n) && Math.abs(n) < 1000));
    check(s.yaw === undefined || Number.isFinite(s.yaw));
    if (s.room != null) list([s.room], id);
    game.spot = { x: s.x, z: s.z, yaw: s.yaw ?? 0, ...(s.room ? { room: s.room } : {}) };
  }
  return game;
}

function toyLook(value) {
  const look = validateToyLook(value);
  // 這三格由舊衣櫃共用，不能在公仔設定多存一份預設值。
  for (const key of ['outerwear', 'leftHand']) delete look.slots[key];
  if (!NCCU_CAPS[look.slots.headwear]) delete look.slots.headwear;   // NCCU 棒球帽只存在公仔設定裡，要一起帶走
  // 加入套裝以前的設定沒有這一格；補成預設會讓已經拿到雄鷹裝的人被脫下來
  const raw = typeof value === 'string' ? JSON.parse(value) : value;
  if (raw.slots.suit === undefined) delete look.slots.suit;
  return look;
}

export function validateSnapshot(data) {
  check(data?.v === 1 && timestamp(data.savedAt));
  return {
    v: 1, savedAt: data.savedAt, game: progress(data.game),
    player: data.player == null ? null : validateWardrobeConfig(data.player, 'player'),
    toy: data.toy == null ? null : toyLook(data.toy),
    standard: data.standard == null ? null : validateStdLook(data.standard),
  };
}

export function snapshot(storage, savedAt = Date.now()) {
  const raw = storage.getItem(GAME_KEY);
  check(raw === null || raw.length <= 512000);
  return validateSnapshot({
    v: 1, savedAt,
    game: raw === null ? { v: 1, t: 0, flags: [], stories: [] } : JSON.parse(raw),
    player: createGameWardrobeStore(storage).read().actors.player,
    toy: storage.getItem(TOY_LOOK_KEY),
    standard: storage.getItem(STD_LOOK_KEY),
  });
}

export function slotsFor(data) {
  const { game, player, toy, standard } = validateSnapshot(data);
  const slots = { [GAME_KEY]: JSON.stringify(game) };
  if (player) slots[GAME_WARDROBE_KEY] = JSON.stringify({ schemaVersion: 1, actors: { player } });
  if (toy) slots[TOY_LOOK_KEY] = JSON.stringify(toy);
  if (standard) slots[STD_LOOK_KEY] = JSON.stringify(standard);
  return slots;
}

// 只改變寫入時間不會消耗存檔名額。
export const sameProgress = (a, b) => !!a && !!b &&
  JSON.stringify([a.player, a.toy, a.standard, { ...a.game, t: 0 }]) ===
  JSON.stringify([b.player, b.toy, b.standard, { ...b.game, t: 0 }]);
