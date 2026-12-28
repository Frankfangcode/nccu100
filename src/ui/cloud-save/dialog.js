import { state } from '../../core/state.js';
import { resetHeldInput } from '../../core/input.js';
import { vel } from '../../core/gameplay.js';
import { rooms } from '../../core/rooms.js';
import { zoneAt } from '../../world/registry.js';
import { closeJournal } from '../journal/index.js';
import { saveGame, saveBlocked } from '../../systems/save.js';
import { profiles } from '../../systems/cloud-save/profiles.js';
import { googleEnabled } from '../../systems/cloud-save/config.js';
import { googleDialogs, messages, cloud, cloudStatus } from './google.js';
import { GAME_KEY, snapshot, sameProgress } from '../../systems/cloud-save/snapshot.js';
import mascot from './pangolin.svg';

export function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}
export function button(label, action, style = '') {
  const node = element('button', 'sv-button ' + style, label);
  node.type = 'button';
  node.addEventListener('click', () => {
    if (busy) return;
    try {
      const result = action();
      result?.catch?.(error => report(error, action));
    } catch (error) { report(error, action); }
  });
  return node;
}
const secondary = (label, action) => button(label, action, 'sv-soft');
const stamp = new Intl.DateTimeFormat('zh-TW', {
  month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
});
export const when = t => t ? stamp.format(t) : '新冒險';

const modal = element('dialog', 'sv-modal');
modal.id = 'saveDialog';
modal.setAttribute('aria-labelledby', 'saveHeading');
document.body.append(modal);
let priorLock, refresh, busy = false;
const login = googleDialogs({ show, button, secondary, element, details, close, facts, flush, done, pending, report });
export function onDismiss(callback) { refresh = callback; }
function close() {
  if (!modal.open || busy) return;
  modal.close();
  modal.replaceChildren();
  state.bzBoothBrowsing = priorLock;
  resetHeldInput();
  refresh?.();
}
modal.addEventListener('cancel', e => { e.preventDefault(); close(); });
for (const type of ['keydown', 'keyup']) modal.addEventListener(type, e => e.stopPropagation());
// 包種茶節的快捷鍵在 document 捕捉階段處理，須先擋下。
window.addEventListener('keydown', e => {
  if (modal.open && ['KeyP', 'KeyG', 'KeyB'].includes(e.code)) e.stopPropagation();
}, true);

function show(title, message, ...content) {
  const heading = element('h2', '', title);
  heading.id = 'saveHeading';
  heading.tabIndex = -1;
  const dismiss = button('×', close, 'sv-dismiss');
  dismiss.setAttribute('aria-label', '關閉');
  modal.replaceChildren(dismiss, element('span', 'sv-label', googleEnabled ? '冒險手帳' : '本機模擬 ・ 不會上傳'), heading,
    element('p', 'sv-message', message), ...content);
  modal.classList.toggle('sv-wide', !!modal.querySelector('.sv-compare'));
  modal.classList.toggle('sv-library', !!modal.querySelector('.sv-files'));
  if (!modal.open) {
    closeJournal();
    priorLock = state.bzBoothBrowsing;
    try { modal.showModal(); } catch { return; }
    state.bzBoothBrowsing = true;
    resetHeldInput();
    vel.set(0, 0, 0);
  }
  modal.scrollTop = 0;
  heading.focus({ preventScroll: true });
}
async function pending(title, task) {
  if (busy) return;
  busy = true;
  try {
    show(title, '正在與 Google 雲端硬碟連線，請先不要關閉分頁。');
    modal.querySelector('.sv-dismiss').hidden = true;
    await task();
  } catch (error) {
    report(error, () => profiles.active ? manage() : connect());
  } finally {
    busy = false;
    refresh?.();
  }
}
function facts(...lines) {
  const list = element('ul', 'sv-facts');
  for (const line of lines) list.append(element('li', '', line));
  return list;
}
function details(data, title, time, action) {
  const d = data.game;
  const place = !d.spot ? '政大正門' : d.spot.room
    ? rooms[d.spot.room]?.def?.name || '山上校區' : zoneAt(d.spot, '校園大道');
  const count = d.flags.filter(f => f.startsWith('achv_')).length;
  const node = element('section', 'sv-file');
  node.append(element('strong', '', title), element('small', '', when(time)),
    element('span', '', place), element('span', '', d.stories.length + ' 段故事 ・ ' + count + ' 個成就'));
  if (action) node.append(action);
  return node;
}
function flush() {
  if (saveBlocked || (state.started && !saveGame())) throw new Error('本機進度未能儲存，請檢查儲存空間或其他分頁。');
}
function report(error, retry) {
  if (profiles.conflict) {
    show('另一個分頁已更新進度', '已停止覆寫。重新載入會放棄這個分頁尚未儲存的變更。',
      button('放棄變更並重新載入', () => location.reload()), secondary('稍後再說', close));
    return;
  }
  if (googleEnabled && typeof messages[error.code] === 'string') {
    const title = error.code === 'account' ? '請選擇原本的帳號' : '雲端操作未完成';
    show(title, messages[error.code], button('重新連線 Google', connect), secondary('返回', close));
    return;
  }
  const hint = /^(其他分頁|無法辨識|無法讀取|本機進度)/.test(error.message)
    ? error.message : '請檢查瀏覽器儲存空間和存檔格式。原有的存檔仍保留。';
  const choices = [button('重試', retry)];
  if (profiles.active) choices.push(secondary('直接登出', () => {
    show('放棄尚未儲存的變更？', '將保留最後一次成功儲存的進度，並回到開始畫面。',
      button('放棄變更並登出', logout), secondary('取消', close));
  }));
  show('操作未完成', hint, ...choices, secondary('返回', close));
}

export function instructions() {
  show('探索校園', '打開右上角的冒險手帳，可以追蹤任務、查看收藏或存檔。',
    facts('電腦用 WASD 移動，Shift 奔跑，空白鍵跳躍，按 E 互動。', '拖曳滑鼠轉視角，按 J 開啟手帳。',
      '手機用左側搖桿移動，右側拖曳轉視角，點按鈕跳躍或互動。'), button('知道了', close));
}
export function info() {
  if (googleEnabled) return show('進度存在哪裡？', '當訪客也可以玩。隨時從冒險手帳登入 Google，把進度存到自己的雲端硬碟。',
    facts('訪客進度只在這個瀏覽器，清除網站資料就會遺失。登入後仍會保留原本的訪客存檔。',
      '連線時，重要進度和每五分鐘的變更會自動存到雲端，最多保留三份紀錄。換裝置前請點「立即存檔」。',
      '關閉網頁、重新載入或授權到期後，需要重新連線。未同步的進度只存在本機。'),
    button('知道了', close));
  show('進度存在哪裡？', '這是預覽版，訪客和模擬帳號都只存在這個瀏覽器。',
    facts('清除網站資料會刪除所有本機進度。換裝置或換瀏覽器也看不到。',
      '先當訪客也可以。遊戲中打開冒險手帳，就能模擬登入並存檔。',
      '登入會保留原本的訪客存檔。每個模擬帳號各自保留最近三份存檔，可在「存檔管理」刪除。'), button('知道了', close));
}
export function remind() {
  const buddy = element('img', 'sv-buddy');
  buddy.src = mascot;
  buddy.alt = '小穿';
  show('小穿的存檔提醒', '你累積了一些冒險進度！現在只存在這個瀏覽器，要試試看登入後存檔嗎？',
    buddy, button(googleEnabled ? '登入 Google 存檔' : '模擬登入 Google', connect, 'sv-google'), secondary('繼續當訪客', close));
}
export function connect() {
  if (googleEnabled) return login();
  const choices = element('div', 'sv-pair');
  for (const id of ['A', 'B']) choices.append(button('模擬帳號 ' + id, () => choose(id)));
  show('使用 Google 帳號登入', '選一個測試帳號，先看看有沒有舊進度。這裡不會連線 Google，也不需要輸入密碼。',
    facts('存檔包含任務、故事、道具、成就、戶外位置與主角造型。', '科系收藏和音量設定只留在原瀏覽器。'),
    choices, secondary('稍後再說', close));
}
function choose(id) {
  const target = profiles.inspect(id);
  const existing = target.current;
  let local;
  try {
    flush();
    local = snapshot(profiles.storage);
  } catch (error) {
    if (!existing || profiles.conflict) throw error;
    show('訪客存檔失敗', '接續帳號會保留訪客原檔，這一局尚未儲存的變更會遺失。',
      details(existing, '模擬帳號 ' + id, existing.game.t),
      button('放棄變更並接續帳號', () => { profiles.connect(target, true); location.reload(); }),
      secondary('取消', close));
    return;
  }
  const back = () => choose(id);
  const useLocal = () => show('要把這局存到帳號嗎？',
    target.skipCurrent && compare
      ? '模擬帳號 ' + id + ' 目前的進度沒有存檔紀錄，會被這局取代。原訪客存檔會保留。'
      : '會保留原本的訪客進度，接下來的冒險會存入模擬帳號 ' + id + '。',
    details(local, '訪客進度', local.game.t),
    button('確認存檔', () => {
      flush();
      profiles.connect(target, false);
      done();
    }), secondary('返回', compare ? back : connect));
  const useExisting = () => show('接續模擬帳號 ' + id + ' 的進度？',
    '會重新載入遊戲。登出後，還可以回到原本的訪客存檔。',
    details(existing, '模擬帳號 ' + id, existing.game.t),
    button('確認接續進度', () => {
      flush();
      profiles.connect(target, true);
      location.reload();
    }, 'sv-blue'), secondary('返回', backToChoice));
  const hasLocal = profiles.storage.getItem(GAME_KEY) !== null || local.player || local.toy || local.standard;
  const backToChoice = state.started && hasLocal ? back : connect;
  const compare = existing && !sameProgress(local, existing);
  if (existing && !state.started) return useExisting();
  if (!compare) return useLocal();
  if (!hasLocal) return useExisting();
  const pair = element('div', 'sv-compare');
  pair.append(details(local, '訪客進度', local.game.t, button('儲存目前這局', useLocal)),
    details(existing, '模擬帳號 ' + id, existing.game.t, button('接續帳號進度', useExisting, 'sv-blue')));
  show('找到兩份進度', '選擇要接著玩的那一份。下一步還能再確認。', pair,
    element('small', 'sv-note', '保留訪客進度和帳號最近三份存檔。'), secondary('稍後決定', close));
}

function done(title = '存檔成功') {
  const copy = googleEnabled ? snapshot(profiles.storage) : profiles.latestSave;
  show(googleEnabled ? title : '存檔成功 ・ 模擬帳號 ' + profiles.active,
    googleEnabled ? (cloud.email || 'Google 帳號') + ' ・ 進度已存到你的 Google 雲端硬碟。'
      : '只存在這個瀏覽器。登出後仍可用同一個模擬帳號找回進度。',
    details(copy, googleEnabled ? '雲端存檔' : '本機存檔', googleEnabled ? copy.game.t : copy.savedAt),
    button(state.started ? '繼續冒險' : '用帳號繼續冒險', () => {
      close();
      if (!state.started) document.getElementById('go').click();
    }));
}
export function saveVersion() {
  if (googleEnabled && !cloud.connected) return connect();
  flush();
  profiles.saveVersion();
  if (googleEnabled) return pending('正在存檔', async () => { await cloud.upload(); done(); });
  done();
}
// 刪除失敗一律重回管理畫面，不讓「重試」跳過刪除確認。
function confirmDeletion(title, message, summary, cancel, remove) {
  show(title, message, summary, button('取消', cancel), button('確認刪除', () => {
    try { return remove(); }
    catch (error) {
      if (profiles.conflict) return report(error, cancel);
      show('刪除失敗', '請檢查瀏覽器的儲存權限。原本的存檔仍保留。', button('返回', cancel));
    }
  }, 'sv-confirm-delete'));
}

function guestDetails() {
  if (!saveBlocked) {
    try {
      const data = snapshot(profiles.storage);
      return details(data, '訪客存檔', data.game.t);
    } catch { /* 衣櫃無法辨識時仍可刪除遊戲進度。 */ }
  }
  return element('p', 'sv-note', '目前無法顯示訪客存檔內容。');
}
export function removeGuest() {
  confirmDeletion('刪除訪客存檔？', '將永久刪除此瀏覽器的訪客進度，回到開始畫面。主角造型和帳號存檔會保留。',
    guestDetails(), state.started ? manageGuest : close,
    () => { profiles.deleteGuest(); location.reload(); });
}
export function manageGuest() {
  show('訪客存檔管理', '進度會自動存在這個瀏覽器。登入後仍會保留訪客存檔。',
    guestDetails(), button('登入 Google 存檔', connect, 'sv-google'), secondary('返回遊戲', close),
    button('刪除訪客存檔', removeGuest, 'sv-soft sv-remove'));
}

export function manage(notice = '') {
  if (profiles.blocked) {
    show('本機存檔無法讀取', '已停用自動儲存。登出後會回到開始畫面，保留原始資料。',
      button(googleEnabled ? '登出' : '登出模擬帳號', logout), secondary('返回', close));
    return;
  }
  const account = profiles.inspect(profiles.active);
  const name = googleEnabled ? cloud.email || 'Google 帳號' : '模擬帳號 ' + account.id;
  const online = !googleEnabled || cloud.connected;
  const files = element('div', 'sv-files');
  if (!account.history.length) files.append(element('p', 'sv-empty', '尚無存檔紀錄。目前這局仍會自動儲存在本機。'));
  account.history.forEach((data, i) => {
    const restore = () => show('還原這份存檔？', (account.skipCurrent
      ? '目前這局沒有保留紀錄。還原將取代目前進度，並重新載入遊戲。' : '會先儲存目前這局，再重新載入遊戲。') +
      (googleEnabled ? '本機和雲端都會更新，重載後請重新連線。' : ''),
      details(data, name, data.savedAt),
      button('確認還原', () => {
        flush();
        if (googleEnabled) return pending('正在還原存檔', async () => { await cloud.edit('restore', i); location.reload(); });
        profiles.restore(i);
        location.reload();
      }, 'sv-blue'),
      secondary('返回存檔紀錄', manage));
    const removed = () => manage('已刪除一份存檔，目前進度已保留。');
    const remove = () => confirmDeletion('刪除這份存檔？',
      (googleEnabled ? '將從本機和 Google 雲端硬碟刪除這筆紀錄，無法復原。' : '只刪除下面這筆紀錄，無法復原。') +
      '目前遊玩的進度及其他存檔會保留。', details(data, name, data.savedAt), manage, () => {
        if (googleEnabled) {
          flush();
          return pending('正在刪除存檔', async () => { await cloud.edit('deleteVersion', i); removed(); });
        }
        profiles.deleteVersion(i);
        removed();
      });
    const actions = element('div', 'sv-file-actions');
    if (online) actions.append(secondary('還原', restore), button('刪除', remove, 'sv-soft sv-remove'));
    files.append(details(data, i ? '先前存檔' : '最新存檔', data.savedAt, actions));
  });
  const exit = () => {
    if (googleEnabled && !cloud.connected) {
      return show('僅登出此裝置？', '尚未同步的帳號進度只留在這個瀏覽器。日後登入同一個 Google 帳號可重新比對。',
        button('僅登出此裝置', () => { flush(); logout(); }), secondary('取消', manage));
    }
    show('存檔並登出帳號？', '登出後選「用帳號繼續冒險」就能接著玩。訪客進度會分開保留。',
      button('存檔並登出', () => {
        flush();
        profiles.saveVersion({ onlyIfChanged: true });
        if (googleEnabled) return pending('正在存檔並登出', async () => { await cloud.upload(); logout(); });
        logout();
      }), secondary('取消', manage));
  };
  const removeAll = () => confirmDeletion('刪除' + name + ' 的全部存檔？',
    googleEnabled ? '永久刪除此帳號在這台裝置和 Google 雲端硬碟的進度與所有紀錄，並登出。訪客和其他帳號不受影響。'
      : '目前這局和所有存檔紀錄都會永久刪除，並登出。訪客與另一個模擬帳號不受影響。',
    element('strong', 'sv-count', name + ' ・ 目前進度與 ' + account.history.length + ' 份紀錄'),
    manage, () => {
      if (googleEnabled) return pending('正在刪除全部存檔', async () => { await cloud.edit('removeAll'); location.reload(); });
      profiles.deleteAccountSaves();
      location.reload();
    });
  const actions = [online ? button('立即存檔', saveVersion) : button('重新連線 Google', connect, 'sv-google'),
    secondary(googleEnabled ? '登出' : '登出模擬帳號', exit)];
  if (online) actions.push(button('刪除此帳號的全部存檔', removeAll, 'sv-soft sv-remove'));
  show('存檔管理 ・ ' + name, notice || (googleEnabled
    ? cloudStatus() + (online ? '。保留最近三份不同的存檔。' : '。連線後可以還原或刪除存檔。')
    : '進度自動儲存在本機，保留最近三份不同的存檔。'), files, ...actions);
}
function logout() {
  cloud.disconnect();
  profiles.logout();
  location.reload();
}
