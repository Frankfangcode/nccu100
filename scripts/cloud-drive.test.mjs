import test from 'node:test';
import assert from 'node:assert/strict';
import { createDrive } from '../src/systems/cloud-save/drive.js';

const token = 'fake-token-never-log';
const file = { id: 'test_file-1', version: '9007199254740992' };
const next = { ...file, version: '9007199254740993' };
const raw = '{"v":1,"name":"政大百年"}';
const list = (...files) => ({ files });
const error = (status, reason) => Response.json({ error: { message: token, errors: [{ reason }] } }, { status });

// 依序指定伺服器的回應，記錄所有送出的請求。全程不連線 Google。
function scenario(...responses) {
  const calls = [];
  const drive = createDrive(token, async (url, init) => {
    calls.push({ url: new URL(url), ...init });
    const response = responses.shift();
    if (response instanceof Error) throw response;
    if (response instanceof Response) return response;
    return Response.json(response);
  });
  return { drive, calls };
}

test('只取得 Drive 帳號識別碼與選用的電子郵件，授權資料只放在標頭', async () => {
  const { drive, calls } = scenario({ user: { permissionId: '123', emailAddress: 'a@example.com' } },
    { user: { permissionId: '456' } }, { user: {} });
  assert.deepEqual(await drive.user(), { id: '123', email: 'a@example.com' });
  assert.deepEqual(await drive.user(), { id: '456', email: '' });
  await assert.rejects(drive.user(), { code: 'invalid' });
  const [call] = calls;
  assert.equal(call.url.origin + call.url.pathname, 'https://www.googleapis.com/drive/v3/about');
  assert.equal(call.url.searchParams.get('fields'), 'user(permissionId,emailAddress)');
  assert.ok(!call.url.href.includes(token));
  assert.equal(call.headers.Authorization, 'Bearer ' + token);
  assert.equal(call.cache, 'no-store');
  assert.equal(call.credentials, 'omit');
  assert.throws(() => createDrive(''), { code: 'auth' });
});

test('只查 appDataFolder 中的遊戲檔，無存檔時回傳明確空值', async () => {
  const { drive, calls } = scenario(list());
  assert.deepEqual(await drive.read(), { base: null, raw: null });
  assert.equal(calls.length, 1);
  const { pathname, searchParams } = calls[0].url;
  assert.equal(pathname, '/drive/v3/files');
  assert.equal(searchParams.get('spaces'), 'appDataFolder');
  assert.equal(searchParams.get('q'), "name = 'nccu100-save-v1.json' and trashed = false");
  assert.equal(searchParams.get('pageSize'), '2');
  assert.equal(searchParams.get('fields'), 'nextPageToken,incompleteSearch,files(id,version,headRevisionId,size)');
});

test('下載可跨 UTF-8 分段，讀完後再次核對版本', async () => {
  const bytes = new TextEncoder().encode(raw);
  const body = new ReadableStream({
    start(c) { for (const byte of bytes) c.enqueue(Uint8Array.of(byte)); c.close(); },
  });
  const { drive, calls } = scenario(list({ ...file, size: String(bytes.length) }), new Response(body), list(file));
  assert.deepEqual(await drive.read(), { base: file, raw });
  assert.equal(calls[1].url.pathname, '/drive/v3/files/' + file.id);
  assert.equal(calls[1].url.searchParams.get('alt'), 'media');
  await assert.rejects(scenario(list(file), new Response(raw), list(next)).drive.read(), { code: 'conflict' });
  await assert.rejects(scenario(list(file), error(404)).drive.read(), { code: 'conflict' });
});

test('首次寫入用 multipart 同時傳檔名、父資料夾與內容，並核對同名檔唯一性', async () => {
  const { drive, calls } = scenario(list(), file, list(file));
  assert.deepEqual(await drive.write(null, raw), file);
  assert.deepEqual(calls.map(c => c.method), ['GET', 'POST', 'GET']);
  const { url, headers, body } = calls[1];
  assert.equal(url.pathname, '/upload/drive/v3/files');
  assert.equal(url.searchParams.get('uploadType'), 'multipart');
  assert.equal(url.searchParams.get('fields'), 'id,version,headRevisionId');
  const [, boundary] = /^multipart\/related; boundary=(.+)$/.exec(headers['Content-Type']);
  const parts = body.split('--' + boundary);
  assert.equal(parts.length, 4);
  assert.deepEqual(JSON.parse(parts[1].split('\r\n\r\n')[1]),
    { name: 'nccu100-save-v1.json', parents: ['appDataFolder'], mimeType: 'application/json' });
  assert.equal(parts[2].split('\r\n\r\n')[1], raw + '\r\n');
  assert.equal(parts[3], '--\r\n');
  await assert.rejects(scenario(list(), file, list(file, next)).drive.write(null, raw), { code: 'conflict' });
});

test('更新只傳內容，刪除只動指定檔案，兩者執行前都比對版本', async () => {
  const { drive, calls } = scenario(list(file), next, list(next), new Response(null, { status: 204 }), list());
  assert.deepEqual(await drive.write(file, raw), next);
  await drive.remove(next);
  await drive.remove(null);
  assert.deepEqual(calls.map(c => c.method), ['GET', 'PATCH', 'GET', 'DELETE', 'GET']);
  assert.equal(calls[1].url.pathname, '/upload/drive/v3/files/' + file.id);
  assert.equal(calls[1].url.searchParams.get('uploadType'), 'media');
  assert.equal(calls[1].body, raw);
  assert.equal(calls[3].url.pathname, '/drive/v3/files/' + file.id);
  assert.equal(calls[3].body, undefined);
});

test('版本不同、同名檔、缺檔或結果不完整時，不覆寫也不刪除', async () => {
  for (const [base, remote] of [
    [file, list(next)], [file, list({ ...file, id: 'other' })], [file, list()], [null, list(file)],
    [file, list(file, next)], [null, { files: [], incompleteSearch: true }],
    [null, { files: [], nextPageToken: 'more' }], [file, { files: [file], nextPageToken: 'more' }],
  ]) {
    const { drive, calls } = scenario(remote, remote);
    await assert.rejects(drive.write(base, raw), { code: 'conflict' });
    await assert.rejects(drive.remove(base), { code: 'conflict' });
    assert.deepEqual(calls.map(c => c.method), ['GET', 'GET']);
  }
  const { drive, calls } = scenario(list(file), error(404), list(file), error(404));
  await assert.rejects(drive.write(file, raw), { code: 'conflict' });
  await assert.rejects(drive.remove(file), { code: 'conflict' });
  assert.deepEqual(calls.map(c => c.method), ['GET', 'PATCH', 'GET', 'DELETE']);
  await assert.rejects(scenario(list(file), file).drive.write(file, raw), { code: 'conflict' });
});

test('拒絕過大內容、錯誤檔案識別碼與無效的伺服器回應', async () => {
  const tooLarge = 'x'.repeat(2400001);
  const { drive, calls } = scenario();
  for (const value of ['', null, {}, tooLarge]) await assert.rejects(drive.write(null, value), { code: 'invalid' });
  await assert.rejects(drive.remove({ id: '../about', version: '1' }), { code: 'invalid' });
  assert.equal(calls.length, 0);
  for (const data of [{}, list({ ...file, version: 1 }), list({ ...file, size: '7200001' }), new Response('{')]) {
    await assert.rejects(scenario(data).drive.read(), { code: 'invalid' });
  }
  await assert.rejects(scenario(list(file), new Response(tooLarge)).drive.read(), { code: 'invalid' });
  await assert.rejects(scenario(list(file), new Response(raw, { status: 206 })).drive.read(), { code: 'invalid' });
  await assert.rejects(scenario(list(file), { ...next, id: 'other' }).drive.write(file, raw), { code: 'conflict' });
});

test('網路、授權、容量與 API 錯誤可區分，錯誤物件不包含授權資料', async () => {
  for (const [response, code] of [
    [new Error(token), 'network'], [error(503), 'network'], [error(401), 'auth'],
    [error(403, 'insufficientPermissions'), 'auth'], [error(403, 'storageQuotaExceeded'), 'quota'],
    [error(403, 'userRateLimitExceeded'), 'quota'], [error(429), 'quota'], [error(400), 'api'],
    [error(409), 'conflict'], [error(412), 'conflict'],
  ]) {
    await assert.rejects(scenario(response).drive.read(), e =>
      e.code === code && !String(e).includes(token) && !JSON.stringify(e).includes(token));
  }
});

test('逾時會中止請求並清除計時器，不自動重送', async t => {
  const timers = new Set();
  t.mock.method(globalThis, 'setTimeout', fn => { timers.add(fn); return fn; });
  t.mock.method(globalThis, 'clearTimeout', fn => timers.delete(fn));
  let requests = 0;
  const drive = createDrive(token, (url, { signal }) => new Promise((resolve, reject) => {
    requests++;
    signal.addEventListener('abort', () => reject(signal.reason));
  }));
  const loading = drive.read();
  timers.values().next().value();
  await assert.rejects(loading, { code: 'network' });
  assert.equal(requests, 1);
  assert.equal(timers.size, 0);
  const stuck = createDrive(token, () => new Promise(() => {})).user();
  timers.values().next().value();
  await assert.rejects(stuck, { code: 'network' });
  assert.equal(timers.size, 0);
});

test('Drive 背景更新只增加 version 時，內容修訂相同可安全接續，無需重抓檔案', async () => {
  const first = { ...file, headRevisionId: 'content-A' };
  const updated = { ...next, headRevisionId: 'content-A' };
  const following = { ...file, version: '9007199254740994', headRevisionId: 'content-B' };
  const { drive, calls } = scenario(list(), first, list(updated), list(updated), following);
  const base = await drive.write(null, raw);
  assert.deepEqual(base, updated);
  assert.deepEqual(await drive.write(base, '{"v":2}'), following);
  assert.deepEqual(calls.map(c => c.method), ['GET', 'POST', 'GET', 'GET', 'PATCH']);
  assert.match(calls.at(-1).url.searchParams.get('fields'), /headRevisionId/);
  const d = scenario(list(first), new Response(raw), list(updated));
  assert.deepEqual(await d.drive.read(), { base: updated, raw });
});

test('內容修訂不同、版本倒退或修訂為空即停止，不得更新或刪除', async () => {
  const base = { ...file, headRevisionId: 'A' };
  for (const actual of [{ ...next, headRevisionId: 'B' }, { ...base, version: '19' }, { ...base, headRevisionId: 'B' }]) {
    const { drive, calls } = scenario(list(actual), list(actual));
    await assert.rejects(drive.write(base, raw), { code: 'conflict' });
    await assert.rejects(drive.remove(base), { code: 'conflict' });
    assert.deepEqual(calls.map(c => c.method), ['GET', 'GET']);
  }
  await assert.rejects(scenario(list({ ...file, headRevisionId: '' })).drive.read(), { code: 'invalid' });
});

test('缺少內容修訂且版本增加時只接受原檔逐字相同，讀取期間不可再變動', async () => {
  const patch = { ...next, version: '9007199254740994' };
  const edited = '{"v":2}';
  const { drive, calls } = scenario(list(), file, list(file), list(next), new Response(raw), list(next), patch);
  const base = await drive.write(null, raw);
  assert.deepEqual(await drive.write(base, edited), patch);
  assert.deepEqual(calls.map(c => c.method), ['GET','POST','GET','GET','GET','GET','PATCH']);
  for (const [content, after] of [[edited, next], [raw, patch], [raw, { ...next, id: 'other' }]]) {
    const d = scenario(list(file), new Response(raw), list(file), list(next), new Response(content), list(after));
    const { base } = await d.drive.read();
    await assert.rejects(d.drive.write(base, edited), { code: 'conflict' });
    assert.ok(d.calls.every(call => call.method === 'GET'));
  }
});
