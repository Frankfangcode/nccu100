import { clientId, configureLocalClient, validClientId } from '../../systems/cloud-save/config.js';
import { createDrive } from '../../systems/cloud-save/drive.js';
import { loadGoogle, authorize } from '../../systems/cloud-save/google-auth.js';
import { profiles } from '../../systems/cloud-save/profiles.js';
import { GAME_KEY, snapshot } from '../../systems/cloud-save/snapshot.js';
import { createCloudSync, equivalent } from '../../systems/cloud-save/sync.js';
import { canApplyFreshSave, applyFreshSave } from '../../systems/save.js';
import { state } from '../../core/state.js';

export const cloud = createCloudSync(profiles);
export function cloudStatus() {
  return ({
    synced: '已存到 Google 雲端硬碟',
    syncing: '正在存到 Google 雲端硬碟…',
    pending: '新進度已存本機，等待同步',
    auth: '僅存本機，請重新連線 Google',
    conflict: '雲端進度已變更，請重新比對',
    quota: '雲端空間或用量已達上限，暫存本機',
  })[cloud.status] || '雲端未同步，請重新連線';
}
export const messages = {
  account: '這個分頁正在使用另一個帳號。請選擇原本的 Google 帳號，或先登出再切換。沒有上傳進度。',
  auth: '授權已失效或登入逾時，請重新連線 Google。',
  popup: '登入視窗被關閉或遭到阻擋。請允許本站開啟彈出式視窗，再試一次。',
  denied: '未取得遊戲專用資料夾的權限。你可以繼續在這台裝置遊玩。',
  network: '與 Google 的連線中斷。請檢查網路，再重新連線確認雲端存檔。',
  config: 'Google 登入設定尚未完成，請先使用訪客模式。',
  quota: 'Google 雲端硬碟的空間或用量已達上限。請稍後重新連線確認。',
  api: 'Google 雲端硬碟未能完成操作。請稍後重新連線確認。',
  conflict: '雲端或本機進度已變更，或找到多份同名檔案。已停止同步，請重新連線比對。',
  invalid: '無法辨識 Google 的回應或存檔格式。已停止同步，請重新連線確認。',
  local: '無法更新本機進度，雲端可能已變更。請檢查瀏覽器儲存空間，再重新連線確認。',
};

// 所有確認畫面沿用手帳元件。OAuth 只從按鈕點擊啟動，不在自動存檔時要求登入。
export function googleDialogs({ show, button, secondary, element, details, close, facts, flush, done, pending, report }) {
  function setup() {
    const input = element('input', 'sv-client');
    input.placeholder = '網頁應用程式用戶端 ID';
    input.setAttribute('aria-label', input.placeholder);
    input.autocomplete = 'off';
    input.spellcheck = false;
    const apply = button('套用並重新載入', () => {
      configureLocalClient(input.value.trim());
      location.reload();
    });
    apply.disabled = true;
    input.addEventListener('input', () => { apply.disabled = !validClientId(input.value.trim()); });
    show('設定 Google 登入', '本機測試尚未設定 OAuth 用戶端。請輸入公開的網頁用戶端 ID，請勿輸入密碼或用戶端密鑰。',
      element('strong', 'sv-count', '授權的 JavaScript 來源為 ' + location.origin), input,
      element('small', 'sv-note', '此設定只在目前的分頁生效。'), apply, secondary('先當訪客', close));
  }
  function login() {
    if (!clientId) return setup();
    const signIn = button('正在載入 Google…', async () => {
      let guestError;
      try {
        flush();
        if (!profiles.active) snapshot(profiles.storage);
      } catch (error) {
        if (profiles.active || profiles.conflict) throw error;
        guestError = error;
      }
      const auth = authorize(clientId);
      const cancel = secondary('取消', close);
      show('等待 Google 授權', '請在 Google 視窗選擇帳號，授權後會先讀取存檔。', cancel);
      let grant;
      try {
        grant = await auth;
      } catch (error) {
        if (cancel.isConnected) report(error, login);
        return;
      }
      if (!cancel.isConnected) return;
      // 授權後讀取期間不提供取消。先解除讀取鎖，才能接續同帳號的自動比對。
      const candidate = await pending('正在讀取雲端存檔',
        () => cloud.inspect(createDrive(grant.token), grant.expiresAt),
        '請稍候，讀取完成後就能選擇要繼續的進度。');
      if (candidate) await choose(candidate, guestError);
    }, 'sv-google');
    signIn.disabled = true;
    const privacy = element('a', 'sv-privacy', '存檔與隱私權政策（另開分頁）');
    privacy.href = './save-privacy.html';
    privacy.target = '_blank';
    privacy.rel = 'noopener noreferrer';
    show(profiles.active ? '重新連線 Google' : '使用 Google 帳號登入',
      profiles.active ? '請選擇原本的 Google 帳號。會先比對這台裝置和雲端的存檔。'
        : '讓你換瀏覽器或換電腦，也能用同一個 Google 帳號繼續冒險。',
      facts('遊戲只會讀寫你的 Google 雲端硬碟中本遊戲的專用資料夾。',
        '任務、故事、成就、遊戲位置和主角造型可跨裝置。登出後，本機仍保留進度。',
        '用帳號識別碼分開存檔。若 Google 提供信箱，畫面會顯示供你確認帳號。'),
      privacy, signIn, secondary('稍後再說', close));
    loadGoogle().then(() => {
      signIn.textContent = '使用 Google 繼續';
      signIn.disabled = false;
    }).catch(error => { if (signIn.isConnected) report(error, login); });
  }

  function choose(candidate, guestError) {
    const { remote, cached, email } = candidate;
    const account = email || '所選的 Google 帳號';
    const matching = equivalent(cached, remote);
    const guest = !guestError && !profiles.active && snapshot(profiles.storage);
    if (guestError && !remote && !cached.current) throw guestError;
    const options = [];
    // 從標題選帳號時只比較帳號的兩份進度。進遊戲後仍可透過手帳轉存訪客進度。
    const firstSave = !remote && !cached.current;
    const hasGuestSave = guest && (profiles.storage.getItem(GAME_KEY) || guest.player || guest.toy || guest.standard);
    if (remote) options.push(['remote', '雲端進度', remote.current, '接續雲端進度']);
    if (cached.current && !matching) options.push(['device', '這台裝置的帳號進度', cached.current, '使用裝置上的帳號進度']);
    if (guest && (firstSave || (state.started && hasGuestSave))) {
      options.push(['guest', '訪客進度', guest, '將訪客進度存入帳號']);
    }

    const accept = source => pending('正在處理存檔', async () => {
      const { reload, apply } = await cloud.select(candidate, source, {
        fresh: canApplyFreshSave(), unreadable: !!guestError,
      });
      if (reload) return location.reload();
      if (apply) {
        try { applyFreshSave(); } catch { return location.reload(); }
      }
      done(source === 'remote' ? '已連線 Google' : '存檔成功');
    });
    if (matching && profiles.active) return accept('remote');

    function confirm([source, label, data]) {
      const reading = source === 'remote';
      const warns = {
        guest: '會保留原本的訪客存檔。' + (remote && cached.current && !matching
          ? '這局會同時取代本機帳號進度和雲端進度，尚未同步的變更會遺失。'
          : remote || cached.current ? '這局會取代帳號的目前進度，最多保留三份紀錄。' : '這局會存到你的 Google 雲端硬碟。'),
        device: remote ? '將以本機的進度與存檔紀錄取代雲端檔案。' : '雲端沒有存檔。將用這台裝置的帳號進度建立雲端存檔。',
        remote: cached.current && !matching ? '會取代這台裝置的帳號進度和紀錄，尚未同步的變更會遺失。' : '原本的訪客存檔會保留。',
      };
      const reloadNote = guestError ? '訪客存檔異常，原檔會保留，但這局尚未儲存的變更會遺失。'
        : !canApplyFreshSave() && (reading || (source === 'device' && !profiles.active))
        ? '切換進度可能重新載入遊戲，屆時請重新連線才能繼續同步。' : '';
      const title = reading ? '接續雲端進度？' : firstSave && hasGuestSave ? '把訪客進度存到帳號？' : '存到 Google 雲端硬碟？';
      show(title, account + '　' + (firstSave && hasGuestSave ? '這個帳號還沒有存檔。' : '') + warns[source] + reloadNote,
        details(data, label, data.game.t),
        button(reading ? '確認接續進度' : '確認存檔', () => accept(source), reading ? 'sv-blue' : ''),
        secondary(options.length > 1 ? '返回比較' : '取消', options.length > 1 ? compare : close));
    }
    function compare() {
      const list = element('div', 'sv-compare');
      for (const option of options) {
        const [source, label, data, action] = option;
        list.append(details(data, label, data.game.t, button(action, () => confirm(option), source === 'remote' ? 'sv-blue' : '')));
      }
      show('選擇要繼續的進度', account + '　請比對時間和地點。下一步還能再確認。', list, secondary('稍後決定', close));
    }
    return options.length === 1 ? confirm(options[0]) : compare();
  }
  return login;
}
