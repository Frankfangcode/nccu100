import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProfiles, decode, newSave } from '../src/systems/cloud-save/profiles.js';
import { createCloudSync, equivalent } from '../src/systems/cloud-save/sync.js';
import { GAME_KEY, snapshot } from '../src/systems/cloud-save/snapshot.js';

function memory() {
  const store = new Map();
  return {
    getItem: k => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
    removeItem: k => store.delete(k),
  };
}
const game = n => ({ v: 1, t: n, stories: ['story' + n], flags: ['achv_' + n] });
const failure = code => Object.assign(new Error(code), { code });
const later = () => Date.now() + 3600000;
function drive() {
  return {
    id: '1234', base: null, raw: null, reads: 0, writes: 0, deletes: 0,
    async user() { return { id: this.id, email: 'player@example.test' }; },
    async read() { this.reads++; return { base: this.base, raw: this.raw }; },
    async verify(base) { if (base !== this.base) throw failure('conflict'); return base; },
    async write(base, raw) {
      this.writes++;
      await this.verify(base);
      if (this.delayed) await this.delayed;
      if (this.error) throw failure(this.error);
      this.raw = raw;
      return this.base = { id: 'file', version: String(this.writes) };
    },
    async remove(base) {
      await this.verify(base);
      if (this.error) throw failure(this.error);
      this.raw = this.base = null;
      this.deletes++;
    },
  };
}
function device(n, local = memory(), tab = memory()) {
  if (n) local.setItem(GAME_KEY, JSON.stringify(game(n)));
  const p = createProfiles(local, tab, 'web-client');
  const cloud = createCloudSync(p);
  return { p, local, cloud, reopen: () => device(null, local, tab) };
}
async function start() {
  const api = drive(), d = device(1);
  await d.cloud.select(await d.cloud.inspect(api, later()), 'guest');
  return { api, ...d };
}

test('首次上傳與新裝置接續，重載後只有本機帳號、重新授權前無法上傳', async () => {
  const { api, local } = await start();
  assert.equal(JSON.parse(local.getItem(GAME_KEY)).t, 1);
  assert.doesNotMatch(api.raw, /player@example|permissionId/);
  const { cloud, p, reopen } = device();
  const candidate = await cloud.inspect(api, later());
  assert.equal(p.active, null);
  assert.deepEqual(await cloud.select(candidate, 'remote', { fresh: true }), { reload: false, apply: true });
  assert.equal(snapshot(p.storage).game.t, 1);
  assert.equal(api.writes, 1);
  const next = reopen();
  assert.equal(next.cloud.connected, false);
  await assert.rejects(next.cloud.upload(), { code: 'auth' });
  assert.equal(api.writes, 1);
  api.id = '4321';
  const before = api.reads;
  await assert.rejects(next.cloud.inspect(api, later()), { code: 'account' });
  assert.equal(api.reads, before);
});
test('等候選擇時版本改變，接續、覆寫皆拒絕且原資料保留', async () => {
  const { api } = await start();
  const { cloud, p } = device(2);
  const choice = await cloud.inspect(api, later());
  api.base = { id: 'file', version: '9' };
  await assert.rejects(cloud.select(choice, 'remote'), { code: 'conflict' });
  await assert.rejects(cloud.select(choice, 'guest'), { code: 'conflict' });
  assert.equal(p.active, null);
  assert.equal(snapshot(p.storage).game.t, 2);
  assert.equal(decode(api.raw).current.game.t, 1);
});
test('重複上傳略過寫入，同步空轉後同一事件的新進度不遺失', async () => {
  const { api, p, cloud } = await start();
  p.saveProgress({ ...snapshot(p.storage).game, t: 101 });
  assert.equal(cloud.status, 'synced');
  await cloud.upload();
  assert.equal(api.writes, 1);
  const first = cloud.upload();
  p.saveProgress(game(2));
  await Promise.all([first, cloud.upload()]);
  assert.equal(api.writes, 2);
  assert.equal(decode(api.raw).current.game.t, 2);
  assert.equal(cloud.status, 'synced');
});
test('慢速網路下連續存檔只補傳最後一份，背景上傳不凍結本機', async () => {
  const { api, p, cloud } = await start();
  let release;
  api.delayed = new Promise(resolve => { release = resolve; });
  p.saveProgress(game(2));
  const first = cloud.upload();
  await Promise.resolve();
  assert.equal(cloud.status, 'syncing');
  assert.equal(p.holding, false);
  for (let n = 3; n <= 9; n++) {
    p.saveProgress(game(n));
    assert.equal(cloud.upload(), first);
  }
  release();
  await first;
  assert.equal(decode(api.raw).current.game.t, 9);
  assert.equal(api.writes, 3);
});
test('離線失敗保留本機，不重試上傳，重新連線後明確選用這台裝置', async () => {
  const { api, p, cloud } = await start();
  p.saveProgress(game(2));
  api.error = 'network';
  await assert.rejects(cloud.upload(), { code: 'network' });
  assert.equal(cloud.status, 'network');
  await assert.rejects(cloud.upload());
  assert.equal(api.writes, 2);
  api.error = null;
  const choice = await cloud.inspect(api, later());
  assert.equal(equivalent(choice.cached, choice.remote), false);
  await cloud.select(choice, 'device');
  assert.equal(decode(api.raw).current.game.t, 2);
  assert.equal(cloud.status, 'synced');
});
test('單筆刪除與全部刪除都等雲端成功後才清本機，失敗時不重送', async () => {
  for (const action of ['deleteVersion', 'removeAll']) {
    const { api, p, cloud, local, reopen } = await start();
    const before = p.inspect(p.active).raw;
    api.error = 'quota';
    const edit = cloud.edit(action, 0);
    assert.equal(p.holding, true);
    assert.throws(() => p.saveProgress(game(4)));
    await assert.rejects(edit, { code: 'quota' });
    assert.equal(p.holding, false);
    assert.equal(p.inspect(p.active).raw, before);
    assert.equal(cloud.connected, false);
    api.error = null;
    await assert.rejects(cloud.edit(action, 0));
    await cloud.select(await cloud.inspect(api, later()), 'remote');
    await cloud.edit(action, 0);
    if (action === 'removeAll') {
      assert.equal(api.raw, null);
      assert.equal(api.deletes, 1);
      assert.equal(reopen().p.inspect(api.id).raw, null);
      assert.equal(p.blocked, true);
    } else {
      assert.equal(decode(api.raw).history.length, 0);
      assert.equal(decode(api.raw).current.game.t, 1);
      assert.equal(p.inspect(p.active).skipCurrent, true);
    }
    assert.equal(JSON.parse(local.getItem(GAME_KEY)).t, 1);
  }
});
test('還原先記錄目前進度，封鎖舊場景寫回且不污染訪客', async () => {
  const { api, p, cloud, reopen } = await start();
  p.saveProgress(game(2));
  await cloud.edit('restore', 0);
  assert.deepEqual(decode(api.raw).history.map(i => i.game.t), [1, 2]);
  assert.equal(snapshot(reopen().p.storage).game.t, 1);
  assert.throws(() => p.saveProgress(game(3)));
});
test('過期、格式錯誤、資料缺失都不會覆寫雲端', async () => {
  const { api, cloud } = await start();
  await assert.rejects(cloud.inspect(api, Date.now() - 1), { code: 'auth' });
  for (const raw of ['{', null, '{}', '{"v":1,"slots":{},"history":[]}']) {
    api.raw = raw;
    await assert.rejects(cloud.inspect(api, later()), { code: 'invalid' });
  }
  assert.equal(api.writes, 1);
});
test('損壞的訪客存檔不會阻擋經確認的雲端進度，原檔保留', async () => {
  const { api } = await start();
  const { local, p, cloud } = device();
  local.setItem(GAME_KEY, '{');
  const result = await cloud.select(await cloud.inspect(api, later()), 'remote', { unreadable: true });
  assert.equal(result.reload, true);
  assert.equal(local.getItem(GAME_KEY), '{');
  assert.equal(p.blocked, true);
});
test('內容相同但歷史刪除狀態不同仍應詢問玩家', () => {
  const { p } = device(1);
  const a = decode(newSave(snapshot(p.storage)));
  assert.equal(equivalent(a, { ...a, skipCurrent: true }), false);
  assert.equal(equivalent(a, { ...a, history: [] }), false);
});
