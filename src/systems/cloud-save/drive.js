// 僅操作玩家自己 appDataFolder 內的單一存檔。格式由存檔層驗證。
const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const FILE = 'nccu100-save-v1.json';
const MAX_CHARS = 2400000;
const JSON_TYPE = 'application/json; charset=UTF-8';
const FILE_FIELDS = 'id,version,headRevisionId';
const LIST = API + '/files?' + new URLSearchParams({
  spaces: 'appDataFolder', q: `name = '${FILE}' and trashed = false`,
  fields: `nextPageToken,incompleteSearch,files(${FILE_FIELDS},size)`, pageSize: '2',
});

// 不把網址、授權資料、存檔內容或伺服器傳回的錯誤文字轉交給畫面。
class DriveError extends Error {
  constructor(code) {
    super({
      auth: '請重新授權 Google 雲端硬碟。',
      conflict: '雲端存檔可能已變更，請重新讀取。',
      invalid: '雲端存檔或回應格式不正確。',
      quota: '雲端硬碟空間不足或已達使用上限。',
      network: '暫時無法連線至 Google 雲端硬碟。',
      api: 'Google 雲端硬碟未能完成操作。',
    }[code]);
    this.code = code;
  }
}

async function failure(response) {
  const { status } = response;
  if (status === 401) return 'auth';
  if ([404, 409, 412].includes(status)) return 'conflict';
  if (status === 429 || status === 507) return 'quota';
  if (status === 408 || status >= 500) return 'network';
  if (status === 413) return 'invalid';
  if (status === 403) {
    const body = await response.json().catch(() => null);
    const reason = body?.error?.errors?.[0]?.reason;
    if (body?.error?.status === 'RESOURCE_EXHAUSTED' || /quota|limitExceeded/i.test(reason)) return 'quota';
    if (reason === 'insufficientPermissions' || reason === 'authError') return 'auth';
  }
  return 'api';
}

function checkRaw(raw) {
  if (typeof raw !== 'string' || !raw.length || raw.length > MAX_CHARS) throw new DriveError('invalid');
  return raw;
}

// Drive 的 size 是位元組數，中文字不能直接拿這個數字跟字元上限比。
async function download(response) {
  if (!response.body?.getReader) return checkRaw(await response.text());
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let raw = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return checkRaw(raw + decoder.decode());
    raw += decoder.decode(value, { stream: true });
    if (raw.length > MAX_CHARS) {
      reader.cancel().catch(() => {});
      throw new DriveError('invalid');
    }
  }
}

// version 是 int64 的十進位字串，轉成 Number 可能把不同版本視為相同。
function fileBase(file) {
  const { id, version, headRevisionId } = file ?? {};
  if (typeof id !== 'string' || !/^[\w-]+$/.test(id) ||
      typeof version !== 'string' || !/^\d{1,19}$/.test(version)) throw new DriveError('invalid');
  if (headRevisionId === undefined) return { id, version };
  if (typeof headRevisionId !== 'string' || !headRevisionId.trim()) throw new DriveError('invalid');
  return { id, version, headRevisionId };
}

export function createDrive(token, fetchImpl = globalThis.fetch) {
  if (typeof token !== 'string' || !token || /\s/.test(token)) throw new DriveError('auth');
  // 只保留本次授權內已確認的原始內容。切勿以準備上傳的新進度比對雲端。
  const originals = new WeakMap();
  function remember(base, raw) {
    originals.set(base, raw);
    return base;
  }
  const media = id => request(API + '/files/' + id + '?alt=media', { media: true });

  async function request(url, { method = 'GET', body, type = JSON_TYPE, media = false } = {}) {
    const controller = new AbortController();
    async function send() {
      const headers = { Authorization: 'Bearer ' + token };
      if (body !== undefined) headers['Content-Type'] = type;
      const response = await fetchImpl(url, {
        method, headers, body, signal: controller.signal, cache: 'no-store', credentials: 'omit',
      });
      if (!response.ok) throw new DriveError(await failure(response));
      if (response.status === 206) throw new DriveError('invalid');
      if (method === 'DELETE') return;
      return media ? download(response) : response.json();
    }
    // 逾時涵蓋回應本文，包含沒有配合 AbortSignal 的傳輸實作。
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new DriveError('network'));
      }, 15000);
    });
    try {
      return await Promise.race([send(), timeout]);
    } catch (error) {
      if (error instanceof DriveError) throw error;
      throw new DriveError(error instanceof SyntaxError ? 'invalid' : 'network');
    } finally { clearTimeout(timer); }
  }

  async function user() {
    const data = await request(API + '/about?fields=user(permissionId,emailAddress)');
    const { permissionId: id, emailAddress } = data?.user ?? {};
    if (typeof id !== 'string' || !/^[\w-]+$/.test(id)) throw new DriveError('invalid');
    return { id, email: typeof emailAddress === 'string' ? emailAddress : '' };
  }

  async function find() {
    const data = await request(LIST);
    if (!Array.isArray(data?.files)) throw new DriveError('invalid');
    if (data.incompleteSearch || data.nextPageToken || data.files.length > 1) throw new DriveError('conflict');
    if (!data.files.length) return null;
    if (Number(data.files[0]?.size) > 3 * MAX_CHARS) throw new DriveError('invalid');
    return fileBase(data.files[0]);
  }

  // Drive 的 version 也包含背景異動。版本增加而內容修訂未變，仍可接續。
  // 未提供內容修訂時比對完整原檔，並確認下載期間檔案沒有再變動。
  async function verify(base) {
    const expected = base === null ? null : fileBase(base);
    const actual = await find();
    if (expected?.id !== actual?.id) throw new DriveError('conflict');
    if (!actual) return null;
    if (BigInt(actual.version) < BigInt(expected.version)) throw new DriveError('conflict');
    const hasRevisions = expected.headRevisionId && actual.headRevisionId;
    if (hasRevisions && expected.headRevisionId !== actual.headRevisionId) throw new DriveError('conflict');
    if (!hasRevisions && expected.version !== actual.version) {
      if (!originals.has(base) || await media(actual.id) !== originals.get(base)) throw new DriveError('conflict');
      const after = await find();
      if (after?.id !== actual.id || after.version !== actual.version) throw new DriveError('conflict');
    }
    return originals.has(base) ? remember(actual, originals.get(base)) : actual;
  }

  async function read() {
    const base = await find();
    if (!base) return { base: null, raw: null };
    const raw = await media(base.id);
    return { base: remember(await verify(base), raw), raw };
  }

  async function write(base, raw) {
    checkRaw(raw);
    const current = await verify(base);
    if (current) {
      const next = fileBase(await request(UPLOAD + '/' + current.id + '?uploadType=media&fields=' + FILE_FIELDS,
        { method: 'PATCH', body: raw }));
      if (next.id !== current.id || BigInt(next.version) <= BigInt(current.version)) throw new DriveError('conflict');
      return remember(next, raw);
    }
    const boundary = 'nccu100_save_json';
    const part = '--' + boundary + '\r\nContent-Type: ' + JSON_TYPE + '\r\n\r\n';
    const metadata = JSON.stringify({ name: FILE, parents: ['appDataFolder'], mimeType: 'application/json' });
    const body = part + metadata + '\r\n' + part + raw + '\r\n--' + boundary + '--\r\n';
    const next = fileBase(await request(UPLOAD + '?uploadType=multipart&fields=' + FILE_FIELDS,
      { method: 'POST', body, type: 'multipart/related; boundary=' + boundary }));
    // 同名檔案在 Drive 可以並存。首次建立後再次確認唯一性，逾時亦不盲目重送。
    return verify(remember(next, raw));
  }

  async function remove(base) {
    const current = await verify(base);
    if (current) await request(API + '/files/' + current.id, { method: 'DELETE' });
  }

  return { user, read, verify, write, remove };
}
