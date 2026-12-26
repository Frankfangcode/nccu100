/**
 * 冒險手帳：手機與電腦共用的五個入口（冒險手帳、校園地圖、收藏、衣櫃、設定）與畫面上的目前目標。
 *
 * 顯示內容來自 view-model.js，這裡只負責畫面與開關，不保存任務狀態。
 * 各系統照舊把自己的按鈕加進 `#hud .col.r`，不用改；手帳會依 id 把它們收進對應的頁面（SLOT_OF），
 * 按鈕的事件、顯示與隱藏仍由原系統決定。
 *
 * 規則：點分類只換頁，點到真正的功能才關閉手帳；收起來時有新項目出現，選單鈕與分類會亮紅點。
 */
import './journal.css';
import { state } from '../../core/state.js';
import { late } from '../../core/late.js';
import { $ } from '../../core/dom.js';
import { indoor, pos, vel } from '../../core/gameplay.js';
import { resetHeldInput } from '../../core/input.js';
import { world } from '../../world/registry.js';
import { MAP_BOUNDS } from '../../world/layout.js';
import { crystals } from '../../systems/stories.js';
import { drawMap } from '../../systems/items.js';
import ACHIEVEMENTS from '../../content/achievements.json';
import GYM from '../../content/gym.json';
import FESTIVAL from '../../content/baozhong.json';
import { dlg } from '../dialog.js';
import { buildJournal, journalSignature } from './view-model.js';
import { ICONS, storyIcon } from './icons.js';

const touch = matchMedia('(pointer: coarse)');
const menu = $('hudMenu'), quickMap = $('mapQuick'), goalCard = $('quest'), mapHint = $('mapHint');
const dock = document.querySelector('#hud .col.r');

const TABS = [['quest', '冒險手帳', 'J'], ['map', '校園地圖', 'M'], ['collection', '收藏'], ['wardrobe', '衣櫃'], ['settings', '設定']];
/** 原系統的按鈕放到哪一格；沒列到的放設定頁的「其他」，不會不見 */
const SLOT_OF = {
  mapItem: 'items', item: 'items', letterItem: 'items', towelItem: 'items',
  'bz-passport-button': 'festival', 'bz-exploration-button': 'festival',
  'bz-activity-button': 'maps', 'dah-guide': 'maps',
  'game-wardrobe-open': 'wardrobe',
  snd: 'sound', sndSettings: 'sound',
  'actor-parts-open': 'tools', 'card-preview-open': 'tools',
};
const TAB_OF_SLOT = { items: 'collection', festival: 'collection', maps: 'map', wardrobe: 'wardrobe', sound: 'settings', tools: 'settings', other: 'settings' };
/** 按了可以連續切換、不關手帳的鈕：音樂開關，以及山上校區與達賢的時段 */
const isToggle = node => node.id === 'snd' || /-time$/.test(node.id);

const ALL_ACHIEVEMENTS = [
  ...Object.entries(ACHIEVEMENTS).map(([id, a]) => ({ id, ...a })),
  ...(FESTIVAL.achievements || []).map(a => ({ id: a.id, title: a.name, desc: a.desc, icon: '🍵' })),
];
const read = () => buildJournal({ state, stories: crystals, buildings: world.buildings, achievements: ALL_ACHIEVEMENTS,
  texts: { eagle: GYM.sideQuest.text }, touch: touch.matches });

/* ---------- 骨架 ---------- */
const el = (tag, className, text) => { const n = document.createElement(tag); if (className) n.className = className; if (text) n.textContent = text; return n; };
const button = (className, text, fn) => { const n = el('button', className, text); n.type = 'button'; if (fn) n.addEventListener('click', fn); return n; };
const icon = (html, className = 'j-ico') => { const n = el('span', className); n.innerHTML = html; return n; };   // 只放 icons.js 的固定圖示
const section = (title, ...children) => { const s = el('section', 'j-card'); if (title) s.append(el('h3', '', title)); s.append(...children); return s; };

const dialog = el('dialog'); dialog.id = 'journal'; dialog.setAttribute('aria-labelledby', 'journal-title');
const sheet = el('div', 'j-sheet'), nav = el('div', 'j-tabs'), main = el('div', 'j-main');
nav.setAttribute('role', 'tablist'); nav.setAttribute('aria-label', '手帳分類');
const heading = el('h2'); heading.id = 'journal-title';
const closeButton = button('j-close', '×', () => close()); closeButton.setAttribute('aria-label', '關閉手帳');
const head = el('header', 'j-head'), headText = el('div'); headText.append(el('small', '', '政大百年旅行手帳'), heading); head.append(headText, closeButton);
const pages = {}, tabs = {};
for (const [id, name, key] of TABS) {
  const tab = button('j-tab'); tab.id = `journal-tab-${id}`; tab.setAttribute('role', 'tab'); tab.setAttribute('aria-controls', `journal-page-${id}`);
  tab.append(icon(ICONS[id]), el('span', 'j-name', name)); if (key) tab.append(el('kbd', '', key));
  tab.addEventListener('click', () => show(id));
  const page = el('div', 'j-page'); page.id = `journal-page-${id}`; page.setAttribute('role', 'tabpanel'); page.setAttribute('aria-labelledby', tab.id); page.hidden = true;
  nav.append(tab); main.append(page); tabs[id] = tab; pages[id] = page;
}
const body = el('div', 'j-body'); body.append(head, main);
sheet.append(nav, body); dialog.append(sheet); document.body.append(dialog);

/* ---------- 收納原有按鈕 ---------- */
const slots = {}, slotCards = {};
const slot = (id, title) => { slots[id] = el('div', 'j-slot'); slotCards[id] = section(title, slots[id]); return slotCards[id]; };
const storyCard = section('校園故事'), storyGrid = el('div', 'j-stories'), storyText = el('div', 'j-story-text');
storyText.setAttribute('aria-live', 'polite'); storyCard.append(storyGrid, storyText);
const emptyItems = el('p', 'j-note', '還沒有道具。拜訪校園裡的人，會慢慢收集到。');
const achievementCard = section('成就'), achievementList = el('div', 'j-list'); achievementCard.append(achievementList);
pages.collection.append(storyCard, slot('items', '道具與徽章'), slot('festival', '包種茶節'), achievementCard);
slotCards.items.append(emptyItems);
pages.wardrobe.append(slot('wardrobe', '我的造型'));
slotCards.wardrobe.append(el('p', 'j-note', '換上喜歡的配件。造型存在這台裝置，跟遊戲進度分開。'));
pages.settings.append(slot('sound', '聲音與時段'), helpCard(), slot('tools', '開發工具'), slot('other', '其他'));
function helpCard() {
  const list = el('div', 'j-help');
  const rows = touch.matches
    ? [['左下搖桿', '移動，推到底會奔跑'], ['右側拖曳', '轉視角'], ['跳', '跳躍，對話時看下一句'], ['人物旁的按鈕', '交談、查看']]
    : [['WASD', '移動'], ['Shift', '奔跑'], ['Space', '跳躍'], ['E', '互動、看下一句'], ['Q', '其他動作'], ['M', '地圖'], ['J', '冒險手帳'], ['拖曳滑鼠', '轉視角'], ['滾輪', '拉近、拉遠']];
  for (const [key, text] of rows) { const row = el('div'); row.append(el('b', '', key), el('span', '', text)); list.append(row); }
  return section('操作說明', list, el('p', 'j-note', '卡住走不出來時，關閉手帳，點畫面右上角的救生圈。進度會自動存在這台裝置的瀏覽器。'));
}

const visibleIds = () => new Set([...dialog.querySelectorAll('.j-slot > *')].filter(n => !n.hidden).map(n => n.id));
let seen = new Set(), ready = false;
/** 值不同才寫，避免沒意義的畫面更新 */
const setHidden = (node, on) => { if (node.hidden !== on) node.hidden = on; };
function adopt() {
  // 校園故事數字與支線文字由手帳自己顯示，原本的小牌子留在收起來的欄位裡，系統照常更新
  for (const node of [...dock.children]) if (node.tagName === 'BUTTON' || SLOT_OF[node.id]) slots[SLOT_OF[node.id] || 'other'].append(node);
  for (const [id, card] of Object.entries(slotCards)) setHidden(card, id !== 'items' && ![...slots[id].children].some(n => !n.hidden));
  setHidden(emptyItems, [...slots.items.children].some(n => !n.hidden));
}
function sync() {
  adopt();
  const now = visibleIds();
  if (ready && !document.body.classList.contains('title')) {
    for (const id of now) if (!seen.has(id)) {
      const tab = TAB_OF_SLOT[Object.keys(slots).find(k => [...slots[k].children].some(n => n.id === id))];
      if (!tab || (dialog.open && !pages[tab].hidden)) continue;
      tabs[tab].classList.add('new'); if (!dialog.open) menu.classList.add('new');
    }
  }
  seen = now;
}
/* ---------- 各頁內容（打開或進度改變時才重畫） ---------- */
function action(text, fn, className = 'j-btn') { return button(className, text, fn); }
const proxy = (id, text) => { const real = $(id); return real && !real.hidden ? action(text, () => { close(); real.click(); }, 'j-btn plain') : null; };

function renderQuest(j) {
  const nodes = [];
  if (j.festival) {
    const card = section('包種茶節進行中', el('p', '', '校園任務的進度都還在，離開會場後可以繼續。'));
    card.classList.add('main'); card.append(...[proxy('bz-activity-button', '活動地圖'), proxy('bz-passport-button', '茶香探索護照'), proxy('bz-exploration-button', '我的探索清單')].filter(Boolean));
    nodes.push(card);
  }
  const card = el('section', 'j-card main'); card.append(el('span', 'j-label', '主線'));
  if (j.goal) card.append(el('h3', '', j.goal.title), el('p', '', j.goal.hint));
  else card.append(el('h3', '', '主線完成'), el('p', '', '三個校園故事都交給校長了。'));
  const stories = el('div', 'j-stories');
  for (const s of j.stories) stories.append(storyStamp(s));
  if (j.main.haveMap || j.main.found) card.append(stories);
  if (j.goal) card.append(action(j.goal.target ? '在地圖上看四維堂' : '在地圖上看位置', () => { show('map'); if (j.target) mark(j.target); }));
  if (!j.festival) nodes.push(card);   // 活動中只在下面列進度，不催主線
  if (j.side.length) {
    const side = section('支線');
    for (const q of j.side) side.append(row(q.title, q.note, q.done ? '已完成' : '進行中', q.done));
    nodes.push(side);
  }
  const done = section('主線進度');
  for (const s of j.main.steps) done.append(row(s.title, '', s.done ? '已完成' : '還沒完成', s.done));
  nodes.push(done);
  pages.quest.replaceChildren(...nodes);
}
function row(title, note, status, done) {
  const n = el('div', 'j-row' + (done ? ' done' : '')), text = el('div'); text.append(el('b', '', title)); if (note) text.append(el('small', '', note));
  n.append(text, el('em', '', status)); return n;
}
function storyStamp(s, onPick) {
  const n = onPick && s.got ? button('j-stamp got', '', onPick) : el('div', 'j-stamp' + (s.got ? ' got' : ''));
  n.append(icon(storyIcon(s.id), 'j-art'), el('span', '', s.title)); if (s.got) n.append(el('i', 'j-seal', '已收'));
  return n;
}
function renderCollection(j) {
  storyCard.querySelector('h3').textContent = `校園故事　${j.main.found}／${j.main.total}`;
  storyText.replaceChildren(el('p', 'j-note', j.main.found ? '點已收集的故事，可以重看內容。' : '發光的水晶藏著校園故事，走近就能收集。'));
  storyGrid.replaceChildren(...j.stories.map(s => storyStamp(s, () => { storyText.replaceChildren(el('h4', '', s.title), ...s.lines.map(l => el('p', '', l))); })));
  achievementCard.hidden = !j.achievements.length;
  achievementList.replaceChildren(...j.achievements.map(a => { const r = row(`${a.icon} ${a.title}`, a.desc, '已獲得', true); r.classList.remove('done'); return r; }));
}

/* ---------- 校園地圖 ---------- */
const mapFrame = el('div', 'j-map'), mapInner = el('div', 'j-map-inner'), pin = el('div', 'j-pin'), mapSide = el('div', 'j-map-side');
let mapCanvas = null;
const zoom = action('放大地圖', () => { const big = mapFrame.classList.toggle('big'); zoom.textContent = big ? '縮小地圖' : '放大地圖'; zoom.setAttribute('aria-pressed', String(big)); if (big) centre(); }, 'j-btn plain');
zoom.setAttribute('aria-pressed', 'false');
const place = el('select', 'j-select'); place.id = 'journal-place';
const placeLabel = el('label', '', '找一個地點'); placeLabel.htmlFor = place.id;
const whereNote = el('p', 'j-note'), treasure = el('p', 'j-note'); pin.hidden = true;
mapInner.append(pin); mapFrame.append(mapInner);
{ const wrap = el('div', 'j-map-wrap'), left = el('div', 'j-map-left'); left.append(mapFrame, zoom); mapSide.append(section('', placeLabel, place, whereNote), section('百年秘寶地圖', treasure), slot('maps', '這裡的導覽')); wrap.append(left, mapSide); pages.map.append(wrap); }
let marked = null;
function centre() {
  const at = marked || (indoor() ? null : pos); if (!at) return;
  const [x, y] = onMap(at); mapFrame.scrollTo(mapInner.clientWidth * x - mapFrame.clientWidth / 2, mapInner.clientHeight * y - mapFrame.clientHeight / 2);
}
const onMap = p => [(MAP_BOUNDS.x1 - p.x) / (MAP_BOUNDS.x1 - MAP_BOUNDS.x0), (MAP_BOUNDS.z0 - p.z) / (MAP_BOUNDS.z0 - MAP_BOUNDS.z1)];
function mark(p) {
  marked = p; pin.hidden = !p; place.value = p ? p.id : '';
  if (!p) return;
  const [x, y] = onMap(p); pin.style.left = `${x * 100}%`; pin.style.top = `${y * 100}%`; pin.textContent = p.name; pin.classList.toggle('low', y < .15);
  pin.style.setProperty('--shift', x < .18 ? '0%' : x > .82 ? '-100%' : '-50%');
  if (mapFrame.classList.contains('big')) centre();
}
place.addEventListener('change', () => mark(read().places.find(p => p.id === place.value) || null));
function renderMap(j) {
  if (!mapCanvas) {
    mapCanvas = el('canvas'); mapCanvas.width = 1040; mapCanvas.height = 800; mapCanvas.setAttribute('role', 'img'); mapCanvas.setAttribute('aria-label', '政大山下校園地圖，北方在上');
    mapInner.prepend(mapCanvas);
    place.append(new Option('選擇建築', ''), ...j.places.filter(p => { const [x, y] = onMap(p); return x > 0 && x < 1 && y > 0 && y < 1; })
      .sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant')).map(p => new Option(p.name, p.id)));
  }
  drawMap(mapCanvas);
  whereNote.textContent = indoor() ? '你在室內或山上校區，這張圖不會標出你的位置。' : '紅點是你現在的位置，北方在上。';
  treasure.textContent = !j.main.haveMap ? '還沒取得。拜訪校長之後，地圖上才會標出校園故事。'
    : '菱形是還沒找到的校園故事，打勾是已經收集的，紅色問號是百年寶藏。';
  if (!marked && j.target) mark(j.target);
}

/* ---------- 開始收納（所有頁面的格子都建好之後） ---------- */
slots.sound.append($('snd'), $('sndSettings'));
$('snd').append(el('span', 'snd-label', '音樂與音效開關'));
// 有些系統每一幀都會重設同一個 hidden 值，那不算變化，直接略過
const changed = r => r.type === 'childList' || (r.oldValue === null) === r.target.hasAttribute('hidden');
const watcher = new MutationObserver(records => { if (records.some(changed)) sync(); });
watcher.observe(dock, { childList: true });
for (const s of Object.values(slots)) watcher.observe(s, { childList: true, subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['hidden'] });
adopt(); seen = visibleIds();
// 按下開始時各系統會把存檔裡的道具補顯示出來，那些不是新東西，等一下再開始亮紅點
$('go').addEventListener('click', () => setTimeout(() => { sync(); ready = true; }, 1200));

/* ---------- 開關 ---------- */
let current = 'quest', ownsLock = false, priorLock;
const RENDER = { quest: renderQuest, map: renderMap, collection: renderCollection };
function show(id) {
  current = id; heading.textContent = TABS.find(t => t[0] === id)[1];
  for (const [key] of TABS) { const on = key === id; pages[key].hidden = !on; tabs[key].classList.toggle('on', on); tabs[key].setAttribute('aria-selected', String(on)); tabs[key].tabIndex = on ? 0 : -1; }
  tabs[id].classList.remove('new'); adopt(); RENDER[id]?.(read()); main.scrollTop = 0;
}
const canOpen = () => state.started && !state.busy && !state.bzBoothBrowsing && !state.recoveryOpen && dlg.hidden && $('mapw').hidden && $('audioSettings').hidden && !document.querySelector('dialog[open]');
function open(id = 'quest') {
  if (dialog.open) { show(id); return true; }
  if (!canOpen()) return false;
  mark(null);
  // 沿用閱讀視窗的輸入鎖，打開時角色不會繼續走
  resetHeldInput(); vel.set(0, 0, 0); priorLock = state.bzBoothBrowsing; state.bzBoothBrowsing = true; ownsLock = true;
  try { dialog.showModal(); } catch (error) { release(); console.warn('[journal]', error); return false; }
  menu.setAttribute('aria-expanded', 'true'); menu.classList.remove('new'); show(id); tabs[id].focus({ preventScroll: true });
  return true;
}
function release() { if (!ownsLock) return; ownsLock = false; state.bzBoothBrowsing = priorLock; resetHeldInput(); menu.setAttribute('aria-expanded', 'false'); }
// 解鎖要跟關閉同時發生，後面接著打開的視窗（換衣間、護照）才拿得到輸入鎖
function close() { if (dialog.open) dialog.close(); release(); }
dialog.addEventListener('close', release);
dialog.addEventListener('click', e => { const item = e.target.closest('.j-slot > button, .j-slot > a'); if (item && !isToggle(item)) close(); }, true);
document.addEventListener('pointerdown', e => { if (dialog.open && !sheet.contains(e.target)) close(); }, true);
for (const type of ['keydown', 'keyup']) dialog.addEventListener(type, e => {
  e.stopPropagation();
  if (type === 'keydown' && e.code === 'KeyJ' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); close(); }
});
nav.addEventListener('keydown', e => {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!step) return;
  e.preventDefault(); const next = TABS[(TABS.findIndex(t => t[0] === current) + step + TABS.length) % TABS.length][0]; show(next); tabs[next].focus();
});
// 焦點在這些鈕上按 Enter 是按按鈕，不要同時觸發遊戲的互動
for (const b of [menu, quickMap, goalCard, mapHint]) b.addEventListener('keydown', e => { if (e.key === 'Enter') e.stopPropagation(); });
menu.addEventListener('click', () => open());
goalCard.addEventListener('click', () => open());
for (const b of [quickMap, mapHint]) b.addEventListener('click', () => late.openMap());
addEventListener('keydown', e => { if (e.code === 'KeyJ' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '')) open(); });
late.openJournal = open;

/* ---------- 畫面上的目前目標 ---------- */
let signature = '', hadMap = null, hintMap = false;
/** 每秒看兩次進度有沒有變，有變才改畫面；不放進每一幀的更新 */
function refreshGoal() {
  if (!state.started) return;
  const j = read(), now = journalSignature(j);
  if (hadMap === false && j.main.haveMap && !j.festival) hintMap = true;   // 這次遊玩剛拿到地圖，提示一次
  hadMap = j.main.haveMap;
  if (hintMap && (j.festival || j.main.found)) hintMap = false;
  setHidden(mapHint, !hintMap); quickMap.classList.toggle('new', hintMap);
  if (now === signature) return;
  signature = now;
  goalCard.hidden = !j.goal;
  if (j.goal) { goalCard.querySelector('.q').textContent = j.goal.title; goalCard.querySelector('.h').textContent = j.goal.hint; }
  if (dialog.open) RENDER[current]?.(j);
}
late.mapOpened = () => { hintMap = false; mapHint.hidden = true; quickMap.classList.remove('new'); };
mapHint.textContent = touch.matches ? '點這裡打開地圖' : '點這裡或按 M 打開地圖';
$('go').addEventListener('click', () => { hadMap = !!state.haveMap; refreshGoal(); });
setInterval(refreshGoal, 500);
