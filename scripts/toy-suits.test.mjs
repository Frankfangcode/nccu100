// 主角套裝：要先拿到才能穿、可以穿脫、舊存檔相容、雲端存檔帶得走
import test from 'node:test';
import assert from 'node:assert/strict';
import { TOY_LOOK_KEY, createToyCloset } from '../src/actors/toy/wardrobe.js';
import { createGameWardrobeStore } from '../src/actors/wardrobe-config.js';
import { GAME_KEY, slotsFor, snapshot } from '../src/systems/cloud-save/snapshot.js';

const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
function setup(storage = memory(), have = []) {
  const got = new Set(have), log = { eagle: false }, heroStyle = {}, store = createGameWardrobeStore(storage);
  const controller = { apply(config, { persist = true } = {}) { if (persist) store.writeActor(config); } };
  const closet = createToyCloset({ storage, controller, store, heroStyle, suits: { owned: id => got.has(id), hint: id => '還沒拿到 ' + id, eagle: on => { log.eagle = on; } } });
  return { storage, got, log, heroStyle, closet };
}
const slots = s => JSON.parse(s.getItem(TOY_LOOK_KEY)).slots;

test('還沒拿到的套裝穿不上；試穿可以，但不會存下來', () => {
  const { closet, storage } = setup();
  assert.throws(() => closet.wearSuit('gown'), /還沒拿到 gown/);
  const config = closet.read(); closet.apply({ ...config, slots: { ...config.slots, suit: 'gown' } }, { persist: false });
  assert.equal(storage.getItem(TOY_LOOK_KEY), null);
});
test('拿到雄鷹裝可以穿脫，脫下後重新進遊戲還是脫下的', () => {
  const a = setup(undefined, ['eagle']); a.closet.wearSuit('eagle'); assert.equal(a.log.eagle, true);
  a.closet.wearSuit('default'); assert.equal(a.log.eagle, false);
  const b = setup(a.storage, ['eagle']); b.closet.restore(); assert.equal(b.log.eagle, false);
});
test('改成套裝以前就變成雄鷹的存檔，進來還是雄鷹', () => {
  const storage = memory(); storage.setItem(TOY_LOOK_KEY, JSON.stringify({ schemaVersion: 1, actorId: 'player', slots: { top: 'c8443c' } }));
  const a = setup(storage, ['eagle']); a.closet.restore(); assert.equal(a.log.eagle, true); assert.equal(a.closet.read().slots.top, 'c8443c');
  assert.equal(setup(storage).closet.read().slots.suit, 'default', '重新開始冒險後收起來');
});
test('雲端存檔帶得走 NCCU 棒球帽、學士服旗標和雄鷹裝的穿脫', () => {
  const save = JSON.stringify({ v: 1, t: 1, isEagle: true, stories: [], flags: ['suit_gown'] });
  const a = setup(undefined, ['eagle', 'gown']); a.storage.setItem(GAME_KEY, save);
  const config = a.closet.read(); a.closet.apply({ ...config, slots: { ...config.slots, suit: 'default', outfit: 'hood', headwear: 'nccu-navy' } });
  const out = slotsFor(snapshot(a.storage)), storage = memory(); for (const [k, v] of Object.entries(out)) storage.setItem(k, v);
  assert.deepEqual(JSON.parse(out[GAME_KEY]).flags, ['suit_gown']);
  const look = setup(storage, ['eagle', 'gown']).closet.read().slots;
  assert.deepEqual([look.suit, look.outfit, look.headwear], ['default', 'hood', 'nccu-navy']);
});
test('雲端存檔遇到沒有套裝欄位的舊設定，不會把雄鷹裝脫掉', () => {
  const a = setup(undefined, ['eagle']); a.storage.setItem(GAME_KEY, JSON.stringify({ v: 1, t: 1, isEagle: true, stories: [], flags: [] }));
  a.storage.setItem(TOY_LOOK_KEY, JSON.stringify({ schemaVersion: 1, actorId: 'player', slots: { bag: 'none' } }));
  const out = slotsFor(snapshot(a.storage)), storage = memory(); for (const [k, v] of Object.entries(out)) storage.setItem(k, v);
  assert.equal(slots(storage).suit, undefined); assert.equal(setup(storage, ['eagle']).closet.read().slots.suit, 'eagle');
});
