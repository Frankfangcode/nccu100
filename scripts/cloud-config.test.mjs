import assert from 'node:assert/strict';
import test from 'node:test';

let run = 0;
async function load(hostname, search) {
  globalThis.location = new URL((hostname.includes('://') ? hostname : 'https://' + hostname) + (search || ''));
  return import('../src/systems/cloud-save/config.js?run=' + (++run));
}

test('官網直接開啟可登入，HTTPS 以外、其他來源與預覽路徑不會使用正式 ID', async () => {
  const home = await load('play.gaiacraft.tw');
  assert.ok(home.googleEnabled && home.savesEnabled && home.validClientId(home.clientId));
  for (const suffix of ['/?source=homescreen', '/index.html?savePreview=1&googleSave=1']) {
    const game = await load('https://play.gaiacraft.tw' + suffix);
    assert.equal(game.previewEnabled, false);
    assert.equal(game.clientId, home.clientId);
    assert.throws(() => game.configureLocalClient('test.apps.googleusercontent.com'));
  }
  assert.equal((await load('play.gaiacraft.tw', '?actorTools')).savesEnabled, false);
  for (const url of ['http://play.gaiacraft.tw', 'https://play.gaiacraft.tw:8443', 'https://play.gaiacraft.tw/preview/', 'play.gaiacraft.tw.example.org']) {
    assert.equal((await load(url, '?googleSave=1')).clientId, '');
  }
  const local = await load('localhost', '?googleSave=1');
  assert.throws(() => local.configureLocalClient(home.clientId), /測試用戶端/);
});

test('未設定用戶端的正式站保持本機模式，參數不能啟用測試或變更 OAuth 用戶端', async () => {
  const production = await load('wenzhotw.github.io', '?googleSave=1&savePreview=1');
  assert.equal(production.savesEnabled, false);
  assert.throws(() => production.configureLocalClient('test.apps.googleusercontent.com'));
  const plain = await load('127.0.0.1', '');
  assert.equal(plain.savesEnabled, false);
  const mock = await load('localhost', '?googleSave=1&savePreview=1');
  assert.equal(mock.previewEnabled, true);
  assert.equal(mock.googleEnabled, false);
  assert.equal((await load('localhost', '?googleSave=1&actorTools')).savesEnabled, false);
});
test('只有指定的本機測試分頁接受公開用戶端 ID，拒絕誤貼密鑰和任意網址', async () => {
  const values = new Map();
  globalThis.sessionStorage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  const setup = await load('127.0.0.1', '?googleSave=1');
  assert.equal(setup.googleEnabled, true);
  assert.equal(setup.clientId, '');
  for (const invalid of ['GOCSPX-private', 'https://example.com', '.apps.googleusercontent.com', 'test.apps.googleusercontent.com/']) {
    assert.throws(() => setup.configureLocalClient(invalid));
  }
  assert.equal(values.size, 0);
  const id = '123-test.apps.googleusercontent.com';
  setup.configureLocalClient(id);
  assert.equal((await load('127.0.0.1', '?googleSave=1')).clientId, id);
  assert.equal((await load('127.0.0.1', '')).clientId, '');
  assert.equal((await load('wenzhotw.github.io', '?googleSave=1')).clientId, '');
});
