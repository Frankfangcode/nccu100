// 訪客沿用舊存檔。模擬帳號與 Google 帳號分開，僅存進度，不存授權憑證。
import { clientId, googleEnabled, savesEnabled } from './config.js';
import { GAME_KEY, playerKeys, snapshot, slotsFor, validateSnapshot, sameProgress } from './snapshot.js';

const invalid = () => { throw new Error('無法讀取帳號存檔，已保留原檔。'); };
const progressKey = game => JSON.stringify({ ...game, t: 0 });
const slotReader = slots => ({
  getItem: key => slots[key] ?? null,
  setItem: invalid, removeItem: invalid,
});

export function decode(raw) {
  if (!raw || raw.length > 2400000) invalid();
  const data = JSON.parse(raw);
  if (data?.v !== 1 || typeof data.slots?.[GAME_KEY] !== 'string' ||
      !Array.isArray(data.history) || data.history.length > 3) invalid();
  const current = snapshot(slotReader(data.slots), 0);
  current.savedAt = current.game.t;
  return { slots: slotsFor(current), history: data.history.map(validateSnapshot), current,
    skipCurrent: data.skipCurrent === true };
}

// 雲端只收經驗證的進度、衣櫃和存檔紀錄。排除瀏覽器識別、權杖及其他設定。
export function encode({ current, history, skipCurrent }) {
  if (!Array.isArray(history) || history.length > 3) invalid();
  return JSON.stringify({ v: 1, slots: slotsFor(current), history: history.map(validateSnapshot), skipCurrent: !!skipCurrent });
}

export function newSave(current, previous) {
  return encode({ current, history: archive(previous?.history ?? [], current, previous?.skipCurrent ? null : previous?.current) });
}

function archive(history, ...versions) {
  const copies = [];
  for (const item of [...versions, ...history]) {
    if (item && !copies.some(other => sameProgress(other, item))) copies.push(item);
    if (copies.length === 3) break;
  }
  return copies;
}

export function createProfiles(local, session, project = '') {
  const prefix = project ? 'nccu100.drive.' + project + '.' : 'nccu100.preview.';
  const sessionKey = prefix + 'account';
  const validId = id => project ? typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id) : id === 'A' || id === 'B';
  function accountKey(id) {
    if (!validId(id) || id === 'account') invalid();
    return prefix + id;
  }
  // 標題只需知道這個瀏覽器是否用過帳號，不讀出未登入帳號的進度或信箱。
  function hasAccountSave() {
    try {
      const count = local.length;
      for (let i = 0; i < count; i++) {
        const key = local.key(i);
        if (key?.startsWith(prefix) && key !== sessionKey && validId(key.slice(prefix.length))) return true;
      }
    } catch { /* 瀏覽器限制儲存時仍可顯示初次登入選項。 */ }
    return false;
  }
  let revision = 0, holding = false;
  let active = null, record, expected, blocked = false, suspended = false, conflict = false;
  let lastGame;
  function stale() {
    conflict = true;
    throw new Error('其他分頁已更新進度，請重新載入。');
  }
  try {
    const id = session.getItem(sessionKey);
    if (validId(id)) {
      active = id;
      expected = local.getItem(accountKey(id));
      record = decode(expected);
      lastGame = progressKey(record.current.game);
    }
  } catch { blocked = !!active; }

  const guest = new Map();
  function guestValue(key) {
    const value = local.getItem(key);
    if (playerKeys.includes(key)) {
      if (guest.has(key) && guest.get(key) !== value) stale();
      guest.set(key, value);
    }
    return value;
  }

  function inspect(id) {
    const raw = local.getItem(accountKey(id));
    if (active === id && raw !== expected) stale();
    return { id, raw, ...(raw === null ? {} : decode(raw)) };
  }

  // 一個帳號只寫一個鍵。寫入失敗時，工作進度和三份歷史都維持原狀。
  function commit(id, previous, slots, history, skipCurrent = false) {
    if (blocked || suspended) invalid();
    const key = accountKey(id);
    const raw = JSON.stringify({ v: 1, slots, history, skipCurrent });
    if (raw.length > 2400000) invalid();
    if (local.getItem(key) !== previous) stale();
    if (!active) session.setItem(sessionKey, id);
    try { local.setItem(key, raw); }
    catch (error) {
      if (!active) session.removeItem(sessionKey);
      throw error;
    }
    active = id;
    revision++;
    expected = raw;
    record = { slots, history, skipCurrent };
  }

  function change(key, value) {
    if (blocked || suspended || holding) invalid();
    if (!active || !playerKeys.includes(key)) {
      const track = !active && playerKeys.includes(key);
      if (track) guestValue(key);
      if (value == null) local.removeItem(key);
      else local.setItem(key, value);
      if (track) guest.set(key, value);
      return;
    }
    const slots = { ...record.slots };
    if (value == null) delete slots[key];
    else slots[key] = value;
    // 刪除當前版本後，等到有實質變更才再建立紀錄。時間戳不算進度。
    const skip = record.skipCurrent && sameProgress(snapshot(slotReader(record.slots)), snapshot(slotReader(slots)));
    commit(active, expected, slots, record.history, skip);
    if (key === GAME_KEY) lastGame = undefined;
  }

  const storage = {
    getItem(key) {
      if (blocked) invalid();
      return active && playerKeys.includes(key) ? record.slots[key] ?? null : guestValue(key);
    },
    setItem: change, removeItem: key => change(key, null),
  };

  return {
    storage, inspect, hasAccountSave,
    get active() { return active; },
    get revision() { return revision; },
    get holding() { return holding; },
    // 只在切換或刪除期間暫停本機取樣。背景上傳時仍可正常遊玩、自動儲存。
    async exclusive(task) {
      if (holding || blocked || suspended || conflict) invalid();
      holding = true;
      try { return await task(); }
      finally { holding = false; }
    },
    // 網路操作期間保留預期版本。比對確認後才寫入本機，避免切換錯帳號。
    adopt(target, raw, reload = false) {
      if (active && active !== target.id) invalid();
      if (!active) for (const key of guest.keys()) guestValue(key);
      const data = decode(raw);
      commit(target.id, target.raw, data.slots, data.history, data.skipCurrent);
      lastGame = progressKey(data.current.game);
      suspended = reload;
    },
    get conflict() { return conflict; },
    get latestSave() { return record?.history[0]; },
    get blocked() { return blocked || suspended; },
    // 沿用三秒取樣。若只有時間戳變化，免去整包歷史的序列化與寫入。
    saveProgress(game) {
      if (!active || blocked || suspended) invalid();
      const contents = progressKey(game);
      if (lastGame === contents) {
        if (local.getItem(accountKey(active)) !== expected) stale();
        return;
      }
      change(GAME_KEY, JSON.stringify(game));
      lastGame = contents;
    },
    // 只有沿用這一局能在原場景切換。換進度時先停掉 pagehide 等舊場景寫入。
    connect(target, useExisting) {
      if (active || blocked) invalid();
      for (const key of guest.keys()) guestValue(key);
      const current = useExisting ? target.current : snapshot(storage);
      const history = useExisting ? target.history
        : archive(target.history ?? [], current, target.skipCurrent ? null : target.current);
      commit(target.id, target.raw, slotsFor(current), history, useExisting && target.skipCurrent);
      suspended = useExisting;
    },
    saveVersion({ onlyIfChanged = false } = {}) {
      if (!active || blocked || holding) invalid();
      if (onlyIfChanged && record.skipCurrent) return;
      const copy = snapshot(storage);
      if (onlyIfChanged && sameProgress(copy, record.history[0])) return;
      commit(active, expected, record.slots, archive(record.history, copy));
      return copy;
    },
    restore(index, planOnly = false) {
      if (!active || blocked) invalid();
      const restored = validateSnapshot(record.history[index]);
      const history = archive(record.history, { ...restored, savedAt: Date.now() },
        record.skipCurrent ? null : snapshot(storage));
      if (planOnly) return encode({ current: restored, history });
      commit(active, expected, slotsFor(restored), history);
      suspended = true;
    },
    deleteVersion(index, planOnly = false) {
      if (!active || blocked || suspended || !Number.isInteger(index) || !record.history[index]) invalid();
      const skip = record.skipCurrent || sameProgress(snapshot(storage), record.history[index]);
      const history = record.history.filter((_, i) => i !== index);
      if (planOnly) return encode({ current: snapshot(storage), history, skipCurrent: skip });
      commit(active, expected, record.slots, history, skip);
    },
    deleteGuest() {
      if (active || blocked || suspended) invalid();
      change(GAME_KEY, null);
      suspended = true;
    },
    deleteAccountSaves() {
      if (!active || blocked || suspended) invalid();
      const key = accountKey(active);
      if (session.getItem(sessionKey) !== active || local.getItem(key) !== expected) stale();
      session.removeItem(sessionKey);
      try { local.removeItem(key); }
      catch (error) {
        try { session.setItem(sessionKey, active); } catch { blocked = true; }
        throw error;
      }
      // 訪客、另一個帳號及本機偏好均不動。禁止 pagehide 把原場景寫回。
      suspended = true;
    },
    logout() {
      session.removeItem(sessionKey);
      suspended = true;
    },
  };
}

// 儲存空間可能被瀏覽器阻擋，延後至讀寫時才取用。
function browserStorage(name) {
  return {
    get length() { return window[name].length; },
    key: index => window[name].key(index),
    getItem: key => window[name].getItem(key),
    setItem: (key, value) => window[name].setItem(key, value),
    removeItem: key => window[name].removeItem(key),
  };
}
const local = browserStorage('localStorage');
export const profiles = savesEnabled
  ? createProfiles(local, browserStorage('sessionStorage'), googleEnabled ? clientId || 'setup' : '') : null;
export const playerStorage = profiles?.storage ?? local;
