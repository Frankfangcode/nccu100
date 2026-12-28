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
import { vel } from '../../core/gameplay.js';
import { resetHeldInput } from '../../core/input.js';
import { world } from '../../world/registry.js';
import { crystals } from '../../systems/stories.js';
import { onGuide, ownGuide, ownPlace, release as releaseFlag, setGoal } from '../../systems/guide/index.js';
import { samePlace } from '../../systems/guide/arbiter.js';
import { cardPic, cultureGuide, cultureLines, culturePlace, cultureProgress, focusChapter, followCulture, openCaseFile, openExhibit, openLine } from '../../systems/culture/index.js';
import ACHIEVEMENTS from '../../content/achievements.json';
import GYM from '../../content/gym.json';
import FESTIVAL from '../../content/baozhong.json';
import { dlg, toast } from '../dialog.js';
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
let track = 'culture';   // 目標卡顯示百年秘寶（main），還是百年記憶與支線（culture，哪一條由任務系統的 focusChapter 決定）。只記在記憶體
const read = () => buildJournal({ state, stories: crystals, buildings: world.buildings, achievements: ALL_ACHIEVEMENTS,
  texts: { eagle: GYM.sideQuest.text }, touch: touch.matches, culture: cultureProgress(), lines: cultureLines(), track });
/** 建築在哪裡：有登記入口就用門口，不然是建築中心 */
const doorOf = p => { const e = p && world.interiors[p.id]?.entrance; return p && { name: p.name, room: null, x: e && !e.room ? e.x : p.x, z: e && !e.room ? e.z : p.z }; };
/** 目標在哪裡（可能在別張地圖）；沒有固定位置就是 null */
const targetOf = j => (j.goal?.placeId ? culturePlace(j.goal.placeId) : doorOf(j.target));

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
const atlasCard = section('百年圖鑑'), atlasGrid = el('div', 'j-atlas'), atlasText = el('div', 'j-atlas-text'); atlasText.setAttribute('aria-live', 'polite'); atlasCard.append(atlasGrid, atlasText);
const achievementCard = section('成就'), achievementList = el('div', 'j-list'); achievementCard.append(achievementList);
// 支線《政大的動物學生大盤點》的學生證：接了任務才出現，翻到這一頁才下載
const rollCard = section('動物學生證'), rollHost = el('div', 'j-roll'); rollCard.append(rollHost);
pages.collection.append(storyCard, atlasCard, rollCard, slot('items', '道具與徽章'), slot('festival', '包種茶節'), achievementCard);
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

let saveCard;
export function mountSaveCard(card) { saveCard = card; }
export { close as closeJournal, canOpen as canOpenJournal };
function renderQuest(j) {
  const nodes = [];
  if (j.festival) {
    const card = section('包種茶節進行中', el('p', '', '校園任務的進度都還在，離開會場後可以繼續。'));
    card.classList.add('main'); card.append(...[proxy('bz-activity-button', '活動地圖'), proxy('bz-passport-button', '茶香探索護照'), proxy('bz-exploration-button', '我的探索清單')].filter(Boolean));
    nodes.push(card);
  }
  const card = el('section', 'j-card main'); card.append(el('span', 'j-label', '主線'));
  const goal = j.main.goal;
  if (goal) card.append(el('h3', '', goal.title), el('p', '', goal.hint));
  else card.append(el('h3', '', '主線完成'), el('p', '', '三個校園故事都交給校長了。'));
  const stories = el('div', 'j-stories');
  for (const s of j.stories) stories.append(storyStamp(s));
  if (j.main.haveMap || j.main.found) card.append(stories);
  if (goal) card.append(action(goal.target ? '在地圖上看四維堂' : '打開校園地圖', () => show('map', doorOf(j.main.target))));
  if (goal && j.goal !== goal) card.append(trackButton('main'));
  if (!j.festival) nodes.push(card);   // 活動中只在下面列進度，不催主線
  // 正在追蹤的那一條排最前面
  const first = (node, on) => { if (on) nodes.splice(j.festival ? 1 : 0, 0, node); else nodes.push(node); };
  if (j.culture) first(cultureCard(j.culture, j), j.goal?.id === 'culture' && !j.goal.side);
  const rows = j.side.map(q => row(q.title, q.note, q.done ? '已完成' : '進行中', q.done));
  if (j.culture?.lines.length) first(linesCard(j.culture, rows, j), !!j.goal?.side); else if (rows.length) nodes.push(section('支線', ...rows));
  const done = section('主線進度');
  for (const s of j.main.steps) done.append(row(s.title, '', s.done ? '已完成' : '還沒完成', s.done));
  nodes.push(done);
  if (saveCard) nodes.unshift(saveCard);
  pages.quest.replaceChildren(...nodes);
}
/* 百年主線《失落的百年記憶》 */
const redraw = () => { stamp = ''; signature = ''; refreshGoal(); show('quest'); };
const trackButton = id => action('目標卡改顯示這一條', () => { track = id; releaseFlag(); redraw(); }, 'j-btn plain');   // 百年秘寶
function cultureCard(c, j) {
  if (!c.accepted) return section('校園傳聞', el('p', '', `${c.rumor}。`));   // 還沒接下任務，只留一句傳聞
  const card = el('section', 'j-card main'), goal = c.main; card.append(el('span', 'j-label', '百年記憶'));
  if (goal) {
    card.append(el('h3', '', goal.title), el('p', '', goal.hint));
    card.append(...onMapButton(goal.placeId));
    if (j.goal?.id !== 'culture' || j.goal.side) card.append(action('目標卡改顯示這一條', () => follow(goal.chapterId), 'j-btn plain'));
  } else if (c.finished) card.append(el('h3', '', '失落的百年記憶　完成'), el('p', '', '你把找回來的故事，留給了下一個一百年。'));
  else card.append(el('h3', '', '失落的百年記憶'), el('p', '', '活動結束之後可以繼續，進度都還在。'));
  if (c.finished) card.append(action('重看百年展', () => { close(); openExhibit(); }));
  for (const ch of c.chapters) if (!ch.side) {
    const line = row(ch.kicker ? `${ch.kicker}　${ch.title}` : ch.title, ch.note, ch.statusText, ch.done), side = (text, label, fn) => { const b = button('j-side', text, fn); b.setAttribute('aria-label', label); line.append(b); };
    if (ch.done) side('卷宗', `看「${ch.title}」的卷宗`, () => { close(); openCaseFile(ch.id); });
    else if (goal && j.goal?.chapterId !== ch.id && ch.status !== 'locked') side('帶路', `改帶路到「${ch.title}」`, () => follow(ch.id));
    card.append(line);
  }
  return card;
}
const onMapButton = placeId => { const at = culturePlace(placeId); return at ? [action('在地圖上看位置', () => show('map', at))] : []; };
/** 目標卡改追蹤這一章（主線或支線）。一次只追一條；玩家自己插的旗也收起來，足跡換成這一條的 */
const follow = chapterId => { track = 'culture'; focusChapter(chapterId); releaseFlag(); redraw(); };

/* 六條支線：一條一張小卡，整區可以收合（收合只記在記憶體） */
let folded = false;
function linesCard(c, rows, j) {
  const box = el('details', 'j-card j-lines'), sum = el('summary'), done = c.lines.filter(l => l.status === 'done').length, on = c.lines.filter(l => l.status === 'active').length;
  box.open = !folded; box.addEventListener('toggle', () => { folded = !box.open; });
  sum.append(el('b', '', '支線'), el('span', '', [on && `進行中 ${on}`, `完成 ${done}／${c.lines.length}`].filter(Boolean).join('　'))); box.append(sum);
  for (const l of c.lines) box.append(lineCard(l, c, j));
  box.append(...rows); return box;
}
function lineCard(l, c, j) {
  const card = el('div', `j-line ${l.status}`), text = el('div', 'j-line-text'), tracked = j.goal?.chapterId === l.id, note = el('small', '', l.note); card.dataset.line = l.id; card.classList.toggle('on', tracked);
  const badge = el('i', 'j-mark', l.mark); badge.setAttribute('aria-hidden', 'true');
  if (l.part) text.append(el('span', 'j-part', l.part)); text.append(el('b', '', l.title), note);
  if (l.dots.length) { const dots = el('span', 'j-dots'); dots.setAttribute('role', 'img'); dots.setAttribute('aria-label', `做了 ${l.dots.filter(d => d === 2).length} 步，一共 ${l.dots.length} 步`); dots.append(...l.dots.map(d => el('i', d === 2 ? 'done' : d ? 'now' : ''))); text.append(dots); }
  card.append(badge, text);
  const go = (label, name, fn) => { const b = button('j-side', label, fn); b.setAttribute('aria-label', name); card.append(b); return b; };
  if (tracked) card.append(el('em', '', l.status === 'new' ? '帶路中' : '追蹤中'));
  else if (c.paused) card.append(el('em', '', { new: '', loading: '', active: '進行中', done: '已完成' }[l.status]));
  else if (l.status === 'new') { go('去看看', `去看看：${l.note}`, () => visitLine(l)); paintVisit(card, l.id); }
  else if (l.status === 'active') go('追蹤', `目標卡改追蹤「${l.title}」`, () => follow(l.id));
  if (l.status === 'done') { card.querySelector('em')?.remove(); if (!card.querySelector('.j-side')) go('卷宗', `看「${l.title}」的卷宗`, () => { close(); openCaseFile(l.id); }); }
  if (tracked) { const more = el('div', 'j-line-more'); more.append(el('p', '', l.status === 'new' ? `跟著箭頭走，先到${l.from}。` : l.hint), ...onMapButton(j.goal.placeId)); card.append(more); }
  return card;
}
/* 還沒接的支線按「去看看」：先把內容載下來，再帶路到起點。
   有些瀏覽器會記住失敗的下載，再按也一樣，所以失敗兩次（stuck）就改成重新整理；進度會先存好（save.js 的 pagehide） */
const visits = new Map();   // 代號 → wait 下載中、again 沒載到、stuck 失敗兩次以上。畫面重排之後照樣看得到
const packOf = id => cultureLines().find(x => x.id === id);
function paintVisit(card, id) {
  if (packOf(id)?.ready) visits.delete(id);
  const s = visits.get(id), b = card?.querySelector('.j-side'), note = card?.querySelector('small'); if (!s || !b) return;
  b.disabled = s === 'wait'; b.textContent = { wait: '準備中', again: '再試一次', stuck: '重新整理' }[s];
  if (s !== 'wait') { note.setAttribute('role', 'status'); note.textContent = s === 'stuck' ? '網路好像斷了，重新整理網頁再試一次。' : '沒有下載成功。檢查網路，再按一次。'; }
}
async function visitLine(l) {
  if (visits.get(l.id) === 'stuck') { location.reload(); return; }
  const set = s => { visits.set(l.id, s); paintVisit(pages.quest.querySelector(`[data-line="${l.id}"]`), l.id); }; set('wait');
  if (await openLine(l.id)) { visits.delete(l.id); track = 'culture'; focusChapter(l.id); releaseFlag(); refreshGoal(); close(); toast(`跟著箭頭走，去${l.from}看看`); return; }
  set(packOf(l.id)?.stuck ? 'stuck' : 'again');
}
const pics = new Map();   // 卡片 → 照片。畫面重排時沿用同一個元素，不重新沖洗
/** 圖鑑照片跟玩法介面同一包，接了任務的人打開圖鑑才下載；還沒接、或沒下載到，就留著原本的圖示。spot：小格子和下面的大圖各一份 */
function withArt(card, spot, use) {
  const key = `${spot} ${card.id}`; if (pics.get(key)?.classList.contains('blank')) pics.delete(key);   // 上次沒洗出來，再洗一次
  if (pics.has(key)) use(pics.get(key));
  else if (cultureProgress()?.started) cardPic(card).then(pic => { if (pic) { pics.set(key, pic); use(pic); } });
}
function plate(card) {
  const n = button('j-plate' + (card.got ? ' got' : ''), '', () => { showCard(card); atlasText.scrollIntoView({ block: 'nearest' }); }), art = icon(card.got ? storyIcon(card.story) : '', 'j-plate-art');
  if (card.got) withArt(card, 'small', pic => { art.replaceChildren(pic); art.classList.add('pic'); }); else art.textContent = '？';
  n.append(art, el('span', '', card.title)); if (card.state === 'deep') n.append(el('i', 'j-seal', '完整'));
  return n;
}
function showCard(card) {
  if (!card.got) { atlasText.replaceChildren(el('p', 'j-note', card.rumor || '還沒有線索。先看看四維堂前那位在找東西的人。')); return; }
  const big = el('span', 'j-plate-big'), note = el('p', 'j-note', [card.id, card.category, card.tag].filter(Boolean).join('　')); big.hidden = true;
  withArt(card, 'big', pic => { big.replaceChildren(pic); big.hidden = false; });
  atlasText.replaceChildren(el('h4', '', card.title), note, big, ...card.lines.map(l => el('p', '', l)));
  for (const r of card.related) atlasText.append(el('p', 'j-note', `和「${r.title}」有關：${r.why || ''}`));
  for (const s of card.sources) if (/^https:\/\//.test(s?.url || '')) {
    const a = el('a', 'j-source', `來源：${[s.publisher, s.title].filter(Boolean).join('．')}`); a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; atlasText.append(a);
  }
}
function renderRoll() {
  rollCard.hidden = !state.flags.has('culture_rollcall_asked'); if (rollCard.hidden) return;
  import('../../systems/culture/lines/rollcall/journal.js').then(m => { rollCard.querySelector('h3').textContent = `動物學生證　${m.drawRoll(rollHost, state.flags)}`; }, error => { console.warn('[journal] 動物學生證', error); rollHost.replaceChildren(el('p', 'j-note', '學生證沒有下載成功。檢查網路，再打開一次。')); });
}
function renderAtlas(c) {
  atlasCard.hidden = !c; if (!c) return;
  const sum = key => c.atlas.reduce((n, g) => n + g[key], 0); atlasCard.querySelector('h3').textContent = `百年圖鑑　${sum('found')}／${sum('total')}`;
  atlasGrid.replaceChildren(...c.atlas.flatMap(g => [...(c.atlas.length > 1 ? [el('h5', '', `${g.title}　${g.found}／${g.total}`)] : []), ...g.cards.map(plate)]));
  atlasText.replaceChildren(el('p', 'j-note', (c.started ? '點卡片看內容。還沒找到的，會有一句線索。' : '校園裡還有幾段記憶，沒有人整理好。') + (c.more ? '接下支線，會多出新的幾頁。' : '')));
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
  renderAtlas(j.culture); renderRoll();
  achievementCard.hidden = !j.achievements.length;
  achievementList.replaceChildren(...j.achievements.map(a => { const r = row(`${a.icon} ${a.title}`, a.desc, '已獲得', true); r.classList.remove('done'); return r; }));
}

/* ---------- 校園地圖：跟按 M 打開的是同一張（ui/map），翻到這一頁才下載、搬過來 ---------- */
const mapHost = el('div', 'j-campus'), mapWait = el('p', 'j-note', '正在攤開地圖'), treasure = el('p', 'j-note'); let campusMap = null;
mapWait.setAttribute('role', 'status'); mapHost.append(mapWait); pages.map.append(mapHost, treasure, slot('maps', '這裡的導覽'));
function renderMap(j, focus) {
  treasure.textContent = !j.main.haveMap ? '百年秘寶地圖還沒取得。拜訪校長之後，圖上才會標出校園故事。' : '寶石是還沒找到的校園故事，打勾是已經收集的，問號是百年寶藏。';
  if (focus === undefined) return;   // 開著的時候進度變了：地圖自己會更新標記，不要重新打開、把圖拉回原位
  import('../map/index.js').then(m => { campusMap = m; if (!dialog.open || pages.map.hidden) return; mapWait.hidden = true; m.openMap(mapHost, { go: close, focus }); },
    error => { console.warn('[journal] 地圖', error); mapWait.textContent = '地圖沒有下載成功。檢查網路，重新整理網頁再試一次。'; });
}
/** 換頁或關掉手帳時讓地圖停下來 */
const leaveMap = () => { if (mapHost.contains(campusMap?.root)) campusMap.closeMap(); };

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
function show(id, focus = null) {
  if (id !== 'map') leaveMap(); current = id; heading.textContent = TABS.find(t => t[0] === id)[1];
  for (const [key] of TABS) { const on = key === id; pages[key].hidden = !on; tabs[key].classList.toggle('on', on); tabs[key].setAttribute('aria-selected', String(on)); tabs[key].tabIndex = on ? 0 : -1; }
  tabs[id].classList.remove('new'); adopt(); RENDER[id]?.(read(), focus); main.scrollTop = 0; body.classList.toggle('maps', id === 'map');
}
const canOpen = () => state.started && !state.busy && !state.bzBoothBrowsing && !state.recoveryOpen && dlg.hidden && $('mapw').hidden && $('audioSettings').hidden && !document.querySelector('dialog[open]');
function open(id = 'quest') {
  if (dialog.open) { show(id); return true; }
  if (!canOpen()) return false;
  // 沿用閱讀視窗的輸入鎖，打開時角色不會繼續走
  resetHeldInput(); vel.set(0, 0, 0); priorLock = state.bzBoothBrowsing; state.bzBoothBrowsing = true; ownsLock = true;
  try { dialog.showModal(); } catch (error) { release(); console.warn('[journal]', error); return false; }
  menu.setAttribute('aria-expanded', 'true'); menu.classList.remove('new'); show(id); tabs[id].focus({ preventScroll: true });
  return true;
}
function release() { leaveMap(); if (!ownsLock) return; ownsLock = false; state.bzBoothBrowsing = priorLock; resetHeldInput(); menu.setAttribute('aria-expanded', 'false'); }
// 解鎖要跟關閉同時發生，後面接著打開的視窗（換衣間、護照）才拿得到輸入鎖
function close() { if (dialog.open) dialog.close(); release(); }
dialog.addEventListener('close', release);
dialog.addEventListener('click', e => { const item = e.target.closest('.j-slot > button, .j-slot > a'); if (item && !isToggle(item)) close(); }, true);
document.addEventListener('pointerdown', e => { if (dialog.open && !sheet.contains(e.target)) close(); }, true);
for (const type of ['keydown', 'keyup']) dialog.addEventListener(type, e => {
  e.stopPropagation();
  if (type === 'keydown' && !pages.map.hidden && mapHost.contains(e.target) && campusMap?.mapKey(e)) { e.preventDefault(); return; }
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
let stamp = '', seenCulture = null, begun = null, signature = '', hadMap = null, hintMap = false, goalHint = '', cardsFound = null, guiding = false, way = null, base = null, flagged = null;
const goalTitle = goalCard.querySelector('.q'), goalNote = goalCard.querySelector('.h'), goalTag = goalCard.querySelector('.tag'), goalTagText = goalTag.textContent;
const goalWay = el('span', 'd'); goalWay.hidden = true; goalCard.append(goalWay);
const goalBox = $('goalBox'), goalWait = $('goalWait'), waitText = goalWait.querySelector('span'), waitButton = goalWait.querySelector('button');
waitButton.addEventListener('click', () => releaseFlag()); waitButton.addEventListener('keydown', e => { if (e.key === 'Enter') e.stopPropagation(); });
const write = (node, text) => { if (node.textContent !== text) node.textContent = text; };
/**
 * 目標卡的字。平常是任務（base）；玩家自己插了紅旗，就換成「前往○○」，任務寫在下面等著，可以按「改回任務」。
 * 旗子剛好插在任務要去的地方時，照樣寫任務的名字，下面不用再寫一次。
 */
function paintGoal() {
  const own = ownPlace(), place = own?.kind === 'flag' ? own : null, same = place && base && samePlace(place, base.at); flagged = place;
  setHidden(goalCard, !base && !place); goalBox.classList.toggle('flag', !!place); setHidden(goalWait, !place);
  write(goalTag, place ? '紅旗帶路中' : base?.label || goalTagText); write(goalTitle, place && !same ? `前往${place.name}` : base?.title || ''); goalHint = place ? '' : base?.hint || '';
  if (place) { const waits = !!base && !same; goalWait.classList.toggle('bare', !waits); write(waitText, waits ? base.title : ''); write(waitButton, waits ? '改回任務' : '收旗'); }
  refreshWay(true); measureGoal();
}
/** 多一行方向與距離；目標在別張地圖時，提示換成怎麼過去。字沒變時兩邊都會回同一個物件，那就不碰畫面 */
function refreshWay(force) {
  const next = flagged ? ownGuide() : guiding ? cultureGuide() : null;
  if (next === way && !force) return;
  way = next; write(goalWay, way?.line || ''); setHidden(goalWay, !way); write(goalNote, way?.hint || goalHint);
}
onGuide(paintGoal);
/** 有在帶路時目標卡會變高，手機上別的東西要往下讓開：互動提示看 state.hudBottom（feel.js 的 placePrompt），地名大字和小提示看 --goal-bottom（journal.css）。沒在帶路時都是 0，位置跟原本一樣 */
function measureGoal() {
  const r = (guiding || flagged) && !goalCard.hidden ? goalBox.getBoundingClientRect() : null;
  state.hudBottom = r && r.width > innerWidth * 0.45 ? r.bottom + 48 : 0;
  document.documentElement.style.setProperty('--goal-bottom', `${r ? Math.ceil(Math.max(r.bottom, mapHint.getBoundingClientRect().bottom)) : 0}px`);   // 「點這裡打開地圖」排在目標卡下面，沒顯示時量到 0
}
if (typeof ResizeObserver === 'function') { const sizes = new ResizeObserver(measureGoal); sizes.observe(goalBox); sizes.observe(mapHint); }
setInterval(refreshWay, 100);   // 跑步 0.25 秒就走 2 公尺，更新太慢會在轉角衝過頭；沒變時一次不到 1 微秒
/** 每秒看兩次，不放進每一幀的更新。會影響畫面的進度都沒變就立刻回來；有變才重算，算出來真的不同才改畫面 */
function refreshGoal() {
  if (!state.started) return;
  const culture = cultureProgress(), next = `${state.flags.size} ${state.flags.has('bz26_active')} ${state.found} ${!!state.haveMap} ${!!state.haveLetter} ${!!state.hasEagle} ${track}`;
  if (next === stamp && culture === seenCulture) return;
  stamp = next; seenCulture = culture;
  // 這次遊玩剛接下的任務線，自動變成追蹤中
  const taken = new Set(cultureLines().filter(l => [...state.flags].some(f => f.startsWith(l.prefix))).map(l => l.id)); if (begun && [...taken].some(id => !begun.has(id))) track = 'culture'; begun = taken;
  const j = read(), now = journalSignature(j);
  if (hadMap === false && j.main.haveMap && !j.festival) hintMap = true;   // 這次遊玩剛拿到地圖，提示一次
  hadMap = j.main.haveMap;
  if (hintMap && (j.festival || j.main.found)) hintMap = false;
  setHidden(mapHint, !hintMap); quickMap.classList.toggle('new', hintMap);
  if (now === signature) return;
  signature = now;
  guiding = j.goal?.id === 'culture'; followCulture(guiding || track === 'culture');
  const at = targetOf(j); base = j.goal && { title: j.goal.title, hint: j.goal.hint, label: j.goal.label, at }; setGoal(base && { title: base.title, name: at?.name || '', room: at?.room || null, x: at?.x, z: at?.z }); paintGoal();
  if (j.culture) {
    // 這次遊玩新找到的圖鑑卡片：跟新道具一樣亮紅點
    if (ready && cardsFound !== null && j.culture.found > cardsFound && !(dialog.open && !pages.collection.hidden)) { tabs.collection.classList.add('new'); if (!dialog.open) menu.classList.add('new'); }
    cardsFound = j.culture.found;
  }
  if (dialog.open) RENDER[current]?.(j);
}
late.mapOpened = () => { hintMap = false; mapHint.hidden = true; quickMap.classList.remove('new'); };
mapHint.textContent = touch.matches ? '點這裡打開地圖' : '點這裡或按 M 打開地圖';
$('go').addEventListener('click', () => { hadMap = !!state.haveMap; refreshGoal(); });
setInterval(refreshGoal, 500);
