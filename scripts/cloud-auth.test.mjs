import test from 'node:test';
import assert from 'node:assert/strict';
import { authorize, loadGoogle } from '../src/systems/cloud-save/google-auth.js';

const CLIENT = '123-example.apps.googleusercontent.com';
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const grant = { access_token: 'mock-token', scope: SCOPE, expires_in: '3600' };

function browser(t) {
  const scripts = [], calls = [], timers = new Map();
  t.mock.method(globalThis, 'setTimeout', (fn, delay) => { timers.set(fn, delay); return fn; });
  t.mock.method(globalThis, 'clearTimeout', fn => timers.delete(fn));
  globalThis.document = {
    createElement(tag) {
      assert.equal(tag, 'script');
      return { remove() { this.removed = true; } };
    },
    head: { append(script) { scripts.push(script); } },
  };
  t.after(() => {
    delete globalThis.google;
    delete globalThis.document;
    assert.equal(timers.size, 0);
  });
  return {
    scripts, calls,
    install() {
      globalThis.google = { accounts: { oauth2: {
        initTokenClient(options) {
          return { requestAccessToken() { calls.push(options); } };
        },
      } } };
    },
    timeout() {
      assert.equal(timers.size, 1);
      timers.keys().next().value();
    },
  };
}

test('並行載入只插入一次 SDK，載入錯誤、逾時、內容缺失均可重試', async t => {
  const env = browser(t);
  const first = loadGoogle();
  assert.equal(loadGoogle(), first);
  assert.equal(env.scripts.length, 1);
  assert.equal(env.scripts[0].src, 'https://accounts.google.com/gsi/client');
  assert.equal(env.scripts[0].async, true);
  env.scripts[0].onerror();
  await assert.rejects(first, { code: 'network' });
  const slow = loadGoogle();
  env.timeout();
  await assert.rejects(slow, { code: 'network' });
  const missing = loadGoogle();
  env.scripts[2].onload();
  await assert.rejects(missing, { code: 'network' });
  assert.ok(env.scripts.every(s => s.removed && !s.onerror && !s.onload));
  const retry = loadGoogle();
  env.install();
  env.scripts[3].onload();
  await retry;
  await loadGoogle();
  assert.equal(env.scripts.length, 4);
  assert.equal(env.calls.length, 0);
});

test('必須先載入 SDK，錯誤設定不得觸發登入', async t => {
  const env = browser(t);
  await assert.rejects(authorize(CLIENT), { code: 'network' });
  env.install();
  for (const bad of [undefined, '', 'bad', CLIENT + '.example']) {
    await assert.rejects(authorize(bad), { code: 'config' });
  }
  assert.equal(env.calls.length, 0);
  assert.equal(env.scripts.length, 0);
});

test('點擊當下立即選帳號，只要求遊戲資料夾權限，回傳權杖與毫秒到期時間', async t => {
  const env = browser(t);
  env.install();
  t.mock.method(Date, 'now', () => 1700000000000);
  const login = authorize(CLIENT);
  assert.equal(env.calls.length, 1);
  const { callback, error_callback, ...config } = env.calls[0];
  assert.deepEqual(config, { client_id: CLIENT, scope: SCOPE, include_granted_scopes: false, prompt: 'select_account' });
  callback({ ...grant, extra: 'ignored' });
  assert.deepEqual(await login, { token: grant.access_token, expiresAt: 1700003600000 });
});

test('拒絕、彈窗失敗、缺少權限與無效回應傳回固定錯誤，不洩漏授權內容', async t => {
  const env = browser(t);
  env.install();
  for (const [response, code] of [
    [{ error: 'access_denied' }, 'denied'],
    [{ error: 'invalid_client' }, 'config'],
    [{ error: 'unknown', error_description: grant.access_token }, 'auth'],
    [{ ...grant, scope: SCOPE + 'x' }, 'denied'],
    [{ ...grant, access_token: '' }, 'auth'],
    [{ ...grant, access_token: 'bad token' }, 'auth'],
    [{ ...grant, expires_in: 0 }, 'auth'],
    [{ ...grant, expires_in: 'invalid' }, 'auth'],
    [null, 'auth'],
  ]) {
    const login = authorize(CLIENT);
    env.calls.at(-1).callback(response);
    await assert.rejects(login, { code, message: code });
  }
  for (const type of ['popup_closed', 'popup_failed_to_open', 'unknown']) {
    const login = authorize(CLIENT);
    env.calls.at(-1).error_callback({ type });
    await assert.rejects(login, { code: type === 'unknown' ? 'auth' : 'popup' });
  }
  globalThis.google.accounts.oauth2.initTokenClient = () => { throw new Error(grant.access_token); };
  await assert.rejects(authorize(CLIENT), { code: 'auth', message: 'auth' });
});

test('授權逾時後可立即重試，舊視窗遲到的結果不影響新帳號', async t => {
  const env = browser(t);
  env.install();
  const old = authorize(CLIENT);
  env.timeout();
  await assert.rejects(old, { code: 'auth' });
  const retry = authorize(CLIENT);
  env.calls[0].callback(grant);
  env.calls[1].callback({ ...grant, access_token: 'new-account', expires_in: 600 });
  assert.equal((await retry).token, 'new-account');
});
