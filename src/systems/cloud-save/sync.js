import { decode, encode, newSave } from './profiles.js';
import { snapshot, sameProgress } from './snapshot.js';

function fail(code) { throw Object.assign(new Error(code), { code }); }
function checkExpiry(session) {
  if (!session || !Number.isFinite(session.expiresAt) || Date.now() >= session.expiresAt) fail('auth');
}

// 存檔時間不同不必再做一次選擇。紀錄、刪除意願和主角造型也要相同。
export function equivalent(a, b) {
  return !!a && !!b && a.skipCurrent === b.skipCurrent && sameProgress(a.current, b.current) &&
    a.history.length === b.history.length && a.history.every((item, i) => sameProgress(item, b.history[i]));
}

// 授權只在這個頁面的記憶體中有效。從 sessionStorage 恢復帳號進度不代表可寫入 Drive。
export function createCloudSync(profiles) {
  let link, sending, queued = false, problem;
  function disconnect(reason) {
    link = undefined;
    problem = reason;
  }
  function connected() {
    if (link && Date.now() >= link.expiresAt) disconnect('auth');
    return !!link && link.id === profiles.active;
  }
  function requireLink() {
    if (!connected()) fail(problem || 'auth');
    return link;
  }

  async function inspect(api, expiresAt) {
    if (sending) await sending;
    checkExpiry({ expiresAt });
    const { id, email } = await api.user();
    if (profiles.active && id !== profiles.active) fail('account');
    const { raw, base } = await api.read();
    let remote;
    if (base || raw !== null) {
      if (!base || !raw) fail('invalid');
      try { remote = decode(raw); } catch { fail('invalid'); }
    }
    const cached = profiles.inspect(id);
    return { api, id, email, base, expiresAt, remote, cached };
  }

  // 玩家確認後才可寫入。沿用訪客時保留訪客原檔，選用雲端時不回寫舊裝置進度。
  function select(candidate, source, { fresh = false, unreadable = false } = {}) {
    return profiles.exclusive(async () => {
      const { api, id, email, expiresAt, remote, cached } = candidate;
      checkExpiry(candidate);
      if (profiles.active && id !== profiles.active) fail('account');
      const target = profiles.inspect(id);
      if (target.raw !== cached.raw) fail('conflict');
      let raw, base = candidate.base, reload = false, apply = false;
      if (source === 'remote' && remote) {
        raw = encode(remote);
        reload = unreadable || !sameProgress(snapshot(profiles.storage), remote.current);
      } else if (source === 'device' && cached.current) {
        raw = encode(cached);
        reload = unreadable || (!profiles.active && !sameProgress(snapshot(profiles.storage), cached.current));
      } else if (source === 'guest' && !profiles.active) {
        raw = newSave(snapshot(profiles.storage), remote || (cached.raw ? cached : null));
      } else fail('invalid');
      if (reload && fresh && !unreadable && !profiles.active) {
        apply = true;
        reload = false;
      }
      if (source === 'remote' || (remote && raw === encode(remote))) base = await api.verify(base);
      else base = await api.write(base, raw);
      try { profiles.adopt(target, raw, reload); }
      catch (error) {
        if (profiles.conflict) throw error;
        fail('local');
      }
      link = { api, id, email, expiresAt, base, revision: profiles.revision };
      problem = undefined;
      return { reload, apply };
    });
  }

  // 連續觸發共用同一批上傳，上一筆結束後只補傳最新版本。未確認寫入結果時先重新讀取。
  async function drain() {
    try {
      do {
        queued = false;
        const session = requireLink();
        const revision = profiles.revision;
        if (revision === session.revision) continue;
        const data = profiles.inspect(session.id);
        session.base = await session.api.write(session.base, encode(data));
        session.revision = revision;
      } while (queued);
    } catch (error) {
      disconnect(error.code || 'local');
      throw error;
    } finally { sending = undefined; }
  }
  function upload() {
    if (profiles.holding || profiles.blocked || profiles.conflict) return Promise.reject(new Error('本機進度暫時無法同步。'));
    if (sending) { queued = true; return sending; }
    sending = Promise.resolve().then(drain);
    return sending;
  }

  function edit(action, index) {
    return profiles.exclusive(async () => {
      if (sending) await sending;
      const session = requireLink();
      const target = profiles.inspect(session.id);
      try {
        if (action === 'removeAll') {
          await session.api.remove(session.base);
          profiles.deleteAccountSaves();
          disconnect();
          return;
        }
        if (action !== 'restore' && action !== 'deleteVersion') fail('invalid');
        const raw = profiles[action](index, true);
        session.base = await session.api.write(session.base, raw);
        profiles.adopt(target, raw, action === 'restore');
        session.revision = profiles.revision;
      } catch (error) {
        disconnect(error.code || 'local');
        if (!error.code && !profiles.conflict) fail('local');
        throw error;
      }
    });
  }

  return {
    inspect, select, upload, edit, disconnect,
    get connected() { return connected(); },
    get email() { return connected() ? link.email : ''; },
    get status() {
      if (sending) return 'syncing';
      if (!connected()) return problem || 'auth';
      return profiles.revision === link.revision ? 'synced' : 'pending';
    },
  };
}
