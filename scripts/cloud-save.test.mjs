import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_KEY, snapshot, sameProgress, validateSnapshot } from '../src/systems/cloud-save/snapshot.js';
import { createProfiles } from '../src/systems/cloud-save/profiles.js';
import { GAME_WARDROBE_KEY } from '../src/actors/wardrobe-config.js';
import { TOY_LOOK_KEY } from '../src/actors/toy/wardrobe.js';
import { STD_LOOK_KEY, defaultStdLook } from '../src/actors/std-humanoid/wardrobe.js';

function memory() {
  const entries = new Map();
  return {
    get length() { return entries.size; },
    key: index => [...entries.keys()][index] ?? null,
    getItem: k => entries.get(k) ?? null,
    setItem(k, v) {
      if (this.full) throw new Error('QuotaExceeded');
      entries.set(k, v);
    },
    removeItem: k => entries.delete(k),
  };
}
const game = (n, t = n) => JSON.stringify({ v: 1, t, flags: ['achv_' + n], stories: ['name-stone'],
  spot: { x: 14, z: -48, yaw: 1.2, room: 'uphill-campus' }, haveMap: true, extra: 'private' });
function setup() {
  const local = memory(), tab = memory();
  local.setItem(GAME_KEY, game(1));
  const p = createProfiles(local, tab);
  return { local, tab, p, reopen: () => createProfiles(local, tab) };
}

test('登出後只辨認同一專案的帳號存檔，不讀取帳號內容', () => {
  const { local, tab, p } = setup();
  const google = () => createProfiles(local, tab, 'project');
  p.connect(p.inspect('A'), false);
  p.logout();
  assert.ok(createProfiles(local, tab).hasAccountSave());
  for (const key of ['other.123', 'project.account', 'project.', 'project.a.b']) {
    local.setItem('nccu100.drive.' + key, 'ignored');
  }
  const account = google();
  assert.equal(account.hasAccountSave(), false);
  account.connect(account.inspect('123'), false);
  account.logout();
  const returning = google();
  const read = local.getItem;
  local.getItem = () => assert.fail('標題不應讀取帳號內容');
  assert.equal(returning.hasAccountSave(), true);
  local.getItem = read;
  returning.connect(returning.inspect('123'), true);
  google().deleteAccountSaves();
  assert.equal(google().hasAccountSave(), false);
});

test('瀏覽器限制讀取鍵名時仍能顯示初次登入選項', () => {
  const view = createProfiles({ get length() { throw new Error('SecurityError'); } }, memory());
  assert.equal(view.hasAccountSave(), false);
});

test('遊戲與三種主角衣櫃往返，排除其他角色、音量、科系收藏及任意欄位', () => {
  const { local, p, reopen } = setup();
  const actor = actorId => ({ schemaVersion: 1, actorId, slots: { headwear: 'cap', outerwear: 'default', leftHand: 'book' } });
  local.setItem(GAME_WARDROBE_KEY, JSON.stringify({ schemaVersion: 1, actors: { player: actor('player'), chiang: actor('chiang') } }));
  local.setItem(TOY_LOOK_KEY, JSON.stringify({ schemaVersion: 1, actorId: 'player', slots: { bag: 'default' } }));
  local.setItem(STD_LOOK_KEY, JSON.stringify(defaultStdLook()));
  local.setItem('nccu100.baozhong.exploration.v1', 'excluded');
  local.setItem('audio', 'excluded');
  const guest = snapshot(p.storage);
  p.connect(p.inspect('A'), false);
  const current = snapshot(reopen().storage);
  assert.ok(sameProgress(guest, current));
  assert.deepEqual(current.player, actor('player'));
  assert.equal(current.toy.slots.headwear, undefined);
  assert.deepEqual(current.standard, defaultStdLook());
  assert.equal(current.game.spot.room, 'uphill-campus');
  assert.doesNotMatch(local.getItem('nccu100.preview.A'), /private|chiang|excluded/);
  assert.match(local.getItem(GAME_WARDROBE_KEY), /chiang/);
});

test('轉登入後與訪客分開，A、B 獨立，切換進度封鎖舊場景寫回', () => {
  const { p, local, reopen } = setup();
  p.connect(p.inspect('A'), false);
  p.storage.setItem(GAME_KEY, game(2));
  p.saveVersion();
  p.logout();
  assert.throws(() => p.storage.setItem(GAME_KEY, game(9)));
  assert.equal(local.getItem(GAME_KEY), game(1));
  const b = reopen();
  b.connect(b.inspect('B'), false);
  b.storage.setItem(GAME_KEY, game(3));
  assert.equal(b.inspect('A').current.game.t, 2);
  b.logout();
  const guest = reopen();
  guest.connect(guest.inspect('A'), true);
  assert.throws(() => guest.storage.setItem(GAME_KEY, game(9)));
  assert.equal(snapshot(reopen().storage).game.t, 2);
  assert.equal(local.getItem(GAME_KEY), game(1));
});

test('只保留三份不同內容，還原前先保留本局，時間戳變化不影響去重', () => {
  const { p, reopen } = setup();
  p.connect(p.inspect('A'), false);
  for (const n of [2,3,4]) {
    p.storage.setItem(GAME_KEY, game(n));
    p.saveVersion();
  }
  p.storage.setItem(GAME_KEY, game(4, 42));
  p.saveVersion({ onlyIfChanged: true });
  assert.deepEqual(p.inspect('A').history.map(h => h.game.t), [4,3,2]);
  p.storage.setItem(GAME_KEY, game(5));
  p.restore(2);
  assert.throws(() => p.saveVersion());
  const fresh = reopen();
  assert.equal(snapshot(fresh.storage).game.t, 2);
  assert.deepEqual(fresh.inspect('A').history.map(h => h.game.t), [2,5,4]);
});

test('訪客跨分頁過期時拒寫、拒刪除及拒絕從舊畫面建立帳號', () => {
  const { p, local } = setup();
  snapshot(p.storage);
  local.setItem(GAME_KEY, game(6));
  assert.throws(() => p.storage.setItem(GAME_KEY, game(2)), /其他分頁/);
  assert.throws(() => p.storage.removeItem(GAME_KEY), /其他分頁/);
  assert.throws(() => p.connect(p.inspect('A'), false), /其他分頁/);
  assert.equal(local.getItem(GAME_KEY), game(6));
  assert.equal(p.active, null);
});

test('帳號確認期間及遊玩中，其他分頁變更不被舊分頁寫回', () => {
  const { p, reopen } = setup();
  const other = reopen(), target = other.inspect('A');
  p.connect(p.inspect('A'), false);
  const tab = reopen();
  assert.throws(() => other.connect(target, false), /其他分頁/);
  p.storage.setItem(GAME_KEY, game(3));
  assert.throws(() => tab.storage.setItem(GAME_KEY, game(9)), /其他分頁/);
  assert.throws(() => tab.restore(0), /其他分頁/);
  assert.equal(snapshot(reopen().storage).game.t, 3);
});

test('模擬帳號站立不動時略過重複寫入，仍檢查其他分頁是否更新', () => {
  const { p, local, reopen } = setup();
  p.connect(p.inspect('A'), false);
  p.saveProgress(JSON.parse(game(2)));
  local.full = true;
  p.saveProgress(JSON.parse(game(2, 5)));
  assert.equal(snapshot(p.storage).game.t, 2);
  local.full = false;
  reopen().saveProgress(JSON.parse(game(4)));
  assert.throws(() => p.saveProgress(JSON.parse(game(2, 6))), /其他分頁/);
});

test('容量不足登入可重試，不切換帳號或破壞現有進度', () => {
  const { p, local, reopen } = setup();
  local.full = true;
  assert.throws(() => p.connect(p.inspect('B'), false), /Quota/);
  assert.equal(reopen().active, null);
  local.full = false;
  p.connect(p.inspect('B'), false);
  local.full = true;
  assert.throws(() => p.storage.setItem(GAME_KEY, game(4)), /Quota/);
  assert.equal(snapshot(p.storage).game.t, 1);
  assert.equal(snapshot(reopen().storage).game.t, 1);
  assert.equal(local.getItem(GAME_KEY), game(1));
});

test('分頁儲存被拒仍能用訪客，損壞帳號保持唯讀且可登出', () => {
  const { local, p, reopen } = setup();
  const unavailable = () => { throw new Error('denied'); };
  const other = createProfiles(local, { getItem: unavailable, setItem: unavailable });
  other.storage.setItem(GAME_KEY, game(2));
  assert.throws(() => other.connect(other.inspect('A'), false), /denied/);
  p.connect(p.inspect('A'), false);
  local.setItem('nccu100.preview.A', '{');
  const broken = reopen();
  assert.equal(broken.blocked, true);
  assert.throws(() => broken.storage.setItem(GAME_KEY, game(4)));
  broken.logout();
  assert.equal(reopen().active, null);
  assert.equal(local.getItem('nccu100.preview.A'), '{');
  assert.equal(local.getItem(GAME_KEY), game(2));
});

test('拒絕未知版本、危險旗標、不合法位置、超長欄位及損壞衣櫃', () => {
  const { p } = setup();
  const data = snapshot(p.storage);
  for (const bad of [{ v: 2 }, { flags: ['started'] }, { flags: ['__proto__'] }, { stories: ['<svg>'] },
    { flags: Array(2001).fill('gymWon') }, { spot: { x: 0, z: Infinity } }, { spot: { x: 3000, z: 0 } }]) {
    assert.throws(() => validateSnapshot({ ...data, game: { ...data.game, ...bad } }));
  }
  assert.throws(() => validateSnapshot({ ...data, v: 3 }));
  assert.throws(() => validateSnapshot({ ...data, player: { actorId: 'chiang' } }));
  assert.throws(() => validateSnapshot({ ...data, toy: { schemaVersion: 2 } }));
});

test('刪除單筆只改紀錄，時間戳、自動存檔及重開都不會補回同一份', () => {
  const { p, reopen } = setup();
  p.connect(p.inspect('A'), false);
  p.saveProgress(JSON.parse(game(2)));
  p.saveVersion();
  p.deleteVersion(0);
  assert.equal(snapshot(p.storage).game.t, 2);
  const again = reopen();
  again.saveProgress(JSON.parse(game(2, 42)));
  again.saveVersion({ onlyIfChanged: true });
  assert.deepEqual(again.inspect('A').history.map(x => x.game.t), [1]);
  again.deleteVersion(0);
  const empty = reopen();
  assert.equal(empty.blocked, false);
  assert.equal(empty.latestSave, undefined);
  empty.saveVersion({ onlyIfChanged: true });
  assert.equal(empty.inspect('A').history.length, 0);
  empty.saveProgress(JSON.parse(game(3)));
  empty.saveVersion({ onlyIfChanged: true });
  assert.deepEqual(empty.inspect('A').history.map(x => x.game.t), [3]);
  empty.deleteVersion(0);
  empty.saveVersion();
  assert.equal(empty.latestSave.game.t, 3);
});

test('刪除目前版本後再還原舊紀錄，不把已刪版本放回歷史', () => {
  const { p, reopen } = setup();
  p.connect(p.inspect('B'), false);
  p.saveProgress(JSON.parse(game(2)));
  p.saveVersion();
  p.deleteVersion(0);
  p.restore(0);
  const current = reopen().inspect('B');
  assert.equal(current.current.game.t, 1);
  assert.deepEqual(current.history.map(x => x.game.t), [1]);
});

test('刪除最新版本後登出，再把訪客進度存入同個帳號，不復活已刪紀錄', () => {
  const { p, reopen } = setup();
  p.connect(p.inspect('A'), false);
  p.saveProgress(JSON.parse(game(2)));
  p.saveVersion();
  p.deleteVersion(0);
  p.saveVersion({ onlyIfChanged: true });
  p.logout();
  const guest = reopen();
  guest.connect(guest.inspect('A'), false);
  assert.deepEqual(guest.inspect('A').history.map(x => x.game.t), [1]);
});

test('清空帳號會登出並停止離頁寫入，訪客、另一個帳號和本機設定不動', () => {
  const { p, local, reopen } = setup();
  local.setItem('sound', 'keep');
  p.connect(p.inspect('A'), false);
  p.logout();
  const other = local.getItem('nccu100.preview.A');
  const b = reopen();
  b.connect(b.inspect('B'), false);
  const oldTab = reopen();
  assert.throws(() => b.deleteGuest());
  b.deleteAccountSaves();
  assert.ok(b.blocked);
  assert.throws(() => b.saveProgress(JSON.parse(game(3))));
  assert.throws(() => oldTab.saveProgress(JSON.parse(game(4))), /其他分頁/);
  assert.equal(reopen().active, null);
  assert.equal(local.getItem('nccu100.preview.B'), null);
  assert.equal(local.getItem('nccu100.preview.A'), other);
  assert.equal(local.getItem(GAME_KEY), game(1));
  assert.equal(local.getItem('sound'), 'keep');
});

test('刪除訪客存檔會封鎖離頁回寫，保留造型及帳號', () => {
  const { local, p, reopen } = setup();
  p.connect(p.inspect('A'), false);
  p.logout();
  const guest = reopen();
  local.setItem(STD_LOOK_KEY, JSON.stringify(defaultStdLook()));
  assert.throws(() => guest.deleteAccountSaves());
  guest.deleteGuest();
  assert.throws(() => guest.storage.setItem(GAME_KEY, game(3)));
  assert.ok(guest.blocked);
  assert.equal(local.getItem(GAME_KEY), null);
  assert.ok(local.getItem(STD_LOOK_KEY));
  assert.equal(reopen().inspect('A').history.length, 1);
});

test('刪除前拒絕過期的資料、越界索引及寫入錯誤', () => {
  const { p, local, reopen } = setup();
  p.connect(p.inspect('A'), false);
  const other = reopen();
  for (const index of [null, -1, 0.5, 1]) assert.throws(() => p.deleteVersion(index));
  local.full = true;
  assert.throws(() => p.deleteVersion(0), /Quota/);
  assert.equal(p.latestSave.game.t, 1);
  local.full = false;
  const remove = local.removeItem;
  local.removeItem = () => { throw new Error('denied'); };
  assert.throws(() => p.deleteAccountSaves(), /denied/);
  assert.equal(reopen().active, 'A');
  local.removeItem = remove;
  other.saveProgress(JSON.parse(game(2)));
  assert.throws(() => p.deleteVersion(0), /其他分頁/);
  assert.throws(() => p.deleteAccountSaves(), /其他分頁/);
  assert.equal(reopen().inspect('A').current.game.t, 2);
});
