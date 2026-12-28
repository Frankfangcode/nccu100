import './style.css';
import mascot from './pangolin.svg';
import { state } from '../../core/state.js';
import { keys } from '../../core/input.js';
import { saveBlocked, saveGame, writeFailed } from '../../systems/save.js';
import { profiles } from '../../systems/cloud-save/profiles.js';
import { googleEnabled, clientId } from '../../systems/cloud-save/config.js';
import { cloud, cloudStatus } from './google.js';
import { wenzCaught } from '../../systems/eagle/index.js';
import { mountSaveCard, canOpenJournal } from '../journal/index.js';
import { button, element, connect, saveVersion, manage, manageGuest, removeGuest, instructions, info, remind, when, onDismiss } from './dialog.js';

const intro = document.getElementById('intro');
const go = document.getElementById('go');
const guestSave = document.getElementById('newGame');
guestSave?.addEventListener('click', removeGuest);
const returning = !profiles.active && (!!guestSave || profiles.hasAccountSave());
const reconnecting = () => googleEnabled && profiles.active && !profiles.blocked && !saveBlocked && !cloud.connected;
const login = button('', () => !profiles.active || reconnecting() ? connect() : manage(), 'sv-choice');
login.id = 'saveLogin';
const heading = element('strong', '');
const hint = element('small', '');
login.append(heading, hint);
intro.classList.add('sv-preview');
const buddy = element('img', 'sv-friend');
buddy.src = mascot;
buddy.alt = '';
go.before(login, buddy);
const help = element('div', 'sv-help');
const accountMenu = button('存檔管理', manage);
help.append(button('操作說明', instructions), button('存檔說明', info), accountMenu);
intro.querySelector('.note').before(help);
go.addEventListener('click', () => { intro.inert = true; });
intro.inert = state.started;

const card = element('section', 'sv-card');
mountSaveCard(card);
let autoFailed = false, latestSave, renderedStatus;
function renderTitle(id, name) {
  const reconnect = reconnecting();
  const chooseAccount = !id || reconnect;
  const resume = chooseAccount && (returning || reconnect);
  if (id) guestSave?.remove();
  login.classList.toggle('sv-google', chooseAccount);
  intro.classList.toggle('sv-returning', !!resume);
  accountMenu.hidden = !reconnect;
  help.classList.toggle('sv-compact', !!reconnect);
  if (chooseAccount) {
    heading.textContent = resume ? '用帳號繼續冒險' : '使用 Google 帳號登入';
    hint.textContent = !googleEnabled ? '本機模擬 ・ 不會上傳雲端'
      : !clientId ? '本機測試 ・ 尚未設定用戶端'
      : reconnect ? '重新連線 Google，同步帳號進度'
      : resume ? '登入 Google，讀取雲端存檔' : '存到自己的 Google 雲端硬碟';
  } else {
    heading.textContent = googleEnabled ? '存檔管理' : '存檔管理 ・ ' + name;
    hint.textContent = googleEnabled ? cloudStatus() : '還原、刪除存檔或登出';
  }

  // #go 一律沿用已載入的場景。重整後的帳號快取不能標成訪客存檔。
  let label, detail;
  if (saveBlocked) {
    label = '暫時遊玩';
    detail = '無法讀檔，本次不儲存';
  } else if (reconnect) {
    label = '離線繼續帳號進度';
    detail = '只用這台裝置的進度，暫不同步';
  } else if (id) {
    label = '用帳號繼續冒險';
    detail = googleEnabled ? '已連線 Google' : name + ' ・ 僅存本機';
  } else if (guestSave) {
    label = '訪客繼續冒險';
    detail = '讀取訪客存檔，不會同步到帳號';
  } else {
    label = returning ? '訪客開始新冒險' : '訪客遊玩';
    detail = returning ? '從頭開始，不影響帳號存檔' : '只存此瀏覽器，隨時可登入存檔';
  }
  go.querySelector('.ready').textContent = label;
  go.querySelector('small').textContent = detail;
  const festival = document.querySelector('#bzGo small');
  if (festival) festival.textContent = saveBlocked ? '暫時遊玩，不儲存' : !id ? '以訪客身分參加'
    : reconnect ? '使用離線帳號進度' : '以帳號身分參加';
}
function render() {
  const id = profiles.active;
  const google = googleEnabled && id;
  renderedStatus = google ? cloud.status : '';
  const name = google ? cloud.email || 'Google 帳號' : '模擬帳號 ' + id;
  if (latestSave !== profiles.latestSave) autoFailed = false;
  latestSave = profiles.latestSave;
  if (!state.started) renderTitle(id, name);
  const label = element('div', 'sv-status');
  const status = profiles.conflict ? '其他分頁已更新，請重新載入。'
    : saveBlocked || writeFailed ? '本機存檔異常，請先檢查'
    : !id ? googleEnabled ? '只存此瀏覽器，換裝置前請登入存檔。' : '僅存此瀏覽器，登入為本機模擬。'
    : autoFailed ? '自動存檔失敗，請重試。'
    : google ? cloudStatus()
    : latestSave ? '最近本機存檔 ・ ' + when(latestSave.savedAt) : '保留目前進度，尚無存檔紀錄。';
  label.append(element('strong', '', id ? name : '訪客遊玩中'), element('small', '', status));
  const actions = element('div', 'sv-pair');
  if (id) actions.append(google && !cloud.connected ? button('重新連線 Google', connect, 'sv-google')
    : button('立即存檔', saveVersion), button('存檔管理', manage, 'sv-soft'));
  else actions.append(button('登入 Google 存檔', connect, 'sv-google'), button('存檔管理', manageGuest, 'sv-soft'));
  card.replaceChildren(label, actions);
}
render();
onDismiss(render);

// 沿用遊戲的本機自存。只在完成新進度或五分鐘到期時才比對存檔，離開頁面不開視窗。
const progress = () => [state.found, state.haveMap, state.haveBadge, state.haveLetter, state.dogTalked,
  state.isEagle, wenzCaught(), ...state.flags].join('/');
let earlier = progress(), lastCheck = Date.now(), startedAt, reminded = false, failed = false;
go.addEventListener('click', () => {
  earlier = progress();
  startedAt = lastCheck = Date.now();
}, { once: true });
setInterval(() => {
  if (document.hidden || profiles.blocked || profiles.holding) return;
  if (googleEnabled && profiles.active && renderedStatus !== cloud.status) render();
  if (!state.started) return;
  const now = Date.now();
  startedAt ??= now;
  if (failed !== writeFailed) { failed = writeFailed; render(); }
  if (saveBlocked || failed || !canOpenJournal()) return;
  const next = progress();
  if (!profiles.active) {
    if (reminded || (earlier === next && now - startedAt < 600000)) return;
    if (state.driving || state.swimming || state.racing || !state.grounded || state.camPtr != null ||
        state.stickV.x || state.stickV.y || Object.values(keys).some(Boolean)) return;
    reminded = true;
    remind();
    return;
  }
  if (earlier === next && now - lastCheck < 300000) return;
  earlier = next;
  lastCheck = now;
  try {
    if (!saveGame()) throw new Error('本機存檔失敗');
    profiles.saveVersion({ onlyIfChanged: true });
    autoFailed = false;
    if (googleEnabled && cloud.connected && cloud.status !== 'synced') {
      cloud.upload().then(render, render);
    }
  } catch { autoFailed = true; }
  render();
}, 5000);
