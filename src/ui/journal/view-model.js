/**
 * 冒險手帳的資料：只從現有進度推算「要顯示什麼」，不保存任何東西，也不改遊戲狀態。
 *
 * 輸入是 state、劇情旗標、校園故事（crystals）與登記好的建築；輸出任務、收藏、可用功能與地點。
 * 任務完成與否一律看既有欄位（haveMap、haveBadge、haveLetter、isEagle、故事的 got、劇情旗標），
 * 這裡沒有第二份任務狀態。新任務要顯示在手帳上，就在這裡依它自己的旗標加一筆。
 *
 * 百年主線《失落的百年記憶》的進度由 systems/culture/progress.js 推算好傳進來（culture），這裡只決定怎麼顯示。
 *
 * 純函式，沒有 DOM，可以在 Node 測試（scripts/journal-view-model.test.mjs）。
 */

/** 既有的人物與建築，用原本登記的 id 對照，不另外寫座標 */
export const PRINCIPAL = Object.freeze({ npc: 'principal', building: 'siwei-hall' });
const FESTIVAL = 'bz26_active';
const shortTitle = title => String(title).replace(/^校園故事．/, '');

/** 畫面上的目前目標；沒有要提示的事就是 null（活動中、已經變成雄鷹） */
function currentGoal({ haveMap, isEagle, festival, found, total, touch, calling }) {
  if (festival || isEagle) return null;
  if (total > 0 && found >= total) {
    return { id: 'report', title: '回四維堂，把故事告訴校長', hint: '三個校園故事都找到了', target: PRINCIPAL.building };
  }
  if (!haveMap) {
    return { id: 'visit', title: '前往四維堂，拜訪校長李蔡彥', hint: `沿紅磚的四維道走到底${calling ? '，門口有人在找一塊校牌' : ''}`, target: PRINCIPAL.building };
  }
  return { id: 'stories', title: `尋找校園故事　${found}／${total}`,
    hint: touch ? '點右上角的地圖，看故事藏在哪裡' : '按 M 打開地圖，看故事藏在哪裡', target: null };
}

/** 支線：只列玩家已經接下或做完的，沒接到的不預告 */
function sideQuests({ haveLetter, has, texts }) {
  const list = [];
  // 支線《雄鷹傳說》把牠找回來之後，這一列才算完成
  if (has('eagleMissing')) { const done = has('culture_sport_photo'); list.push({ id: 'eagle', title: texts.eagle, note: done ? '牠回來了，站在體育館大廳。' : '', done }); }
  if (haveLetter) { const done = has('culture_letter_delivered'); list.push({ id: 'letter', title: '精神堡壘的任務', note: done ? '老校長的話，已經送到精神堡壘。' : '帶著老校長的信函，到精神堡壘前。', done }); }
  if (has('bizLiangGoing')) list.push({ id: 'business', title: '黃同學的請託', note: '介紹梁同學給黃同學認識。', done: true });
  else if (has('bizHuangAsked')) list.push({ id: 'business', title: '黃同學的請託', note: '商學院的黃同學在找想上廁所的人，去問問其他同學。', done: false });
  return list;
}

const CHAPTER_STATUS = { locked: '還沒開始', open: '可以開始', active: '進行中', done: '已完成' };
/** 某一章現在的目標；沒有正在做的步驟就是 null。還沒接的支線不說出名字 */
function chapterGoal(ch) {
  const step = ch?.steps.find(s => s.id === ch.current); if (!step) return null;
  return { id: 'culture', chapterId: ch.id, side: !!ch.side, label: ch.side && ch.status === 'open' ? '支線．校園傳聞' : [ch.kicker, ch.title].filter(Boolean).join('．'), title: step.goal, hint: step.hint, target: null, placeId: step.place };
}
/** 六條支線的小卡：status 是 new（還沒接，只有一句傳聞）、loading（接過了，內容還在下載）、active、done */
function lineCards(c, lines, flags) {
  return lines.filter(l => !l.main).map(l => {
    const ch = c.chapters.find(x => x.id === l.id && x.side), begun = [...flags].some(f => f.startsWith(l.prefix)), status = ch?.status === 'done' ? 'done' : ch?.status === 'active' ? 'active' : begun && !l.ready ? 'loading' : 'new';
    const parts = [...new Set((ch?.steps || []).map(s => s.part).filter(Boolean))], step = ch?.steps.find(s => s.id === ch.current), at = parts.indexOf(step?.part);
    return { id: l.id, status, mark: status === 'new' ? '？' : l.title[0], title: status === 'new' ? '？？？' : l.title, tracked: !!ch && c.tracked?.chapterId === ch.id, from: l.start?.name || '',
      note: status === 'new' ? l.rumor : status === 'loading' ? '正在翻開這一頁…' : status === 'done' ? ch.summary : step?.goal || '', hint: status === 'active' ? step?.hint || '' : '', placeId: status === 'active' ? step?.place || '' : '',
      part: status === 'active' && at >= 0 && parts.length > 1 ? `第 ${at + 1} 段．${step.part}` : '', dots: status === 'active' ? ch.steps.map(s => (s.done ? 2 : s.current ? 1 : 0)) : [] };
  });
}
/** 圖鑑依任務線分組：主線一定有；支線接下之後才列，沒接的不給數字，只說還有 */
function atlasGroups(cards, lines, side) {
  const main = cards.filter(x => !x.line || x.line === 'main' || !lines.length), groups = [{ id: 'main', title: '百年記憶', cards: main }];
  for (const l of side) { const mine = cards.filter(x => x.line === l.id); if (mine.length && (l.status !== 'new' || mine.some(x => x.got))) groups.push({ id: l.id, title: lines.find(x => x.id === l.id).title, cards: mine }); }
  return groups.map(g => ({ ...g, found: g.cards.filter(x => x.got).length, total: g.cards.length }));
}
/** 百年主線與支線在手帳上的樣子；關閉（?culture=0）或沒有內容時是 null */
function cultureView(c, lines, flags) {
  if (!c?.available) return null;
  const lead = c.chapters.find(x => x.id === c.tracked?.chapterId), mine = lead && !lead.side ? lead : c.chapters.find(x => !x.side && x.status === 'active') || c.chapters.find(x => !x.side && x.status === 'open'), side = lineCards(c, lines, flags);
  const view = {
    accepted: c.accepted, started: c.started, paused: c.paused, finished: c.finished, rumor: c.rumor || '四維堂前有人在找一塊校牌',
    // goal 是正在追蹤的那一條（主線或支線）；main 是主線自己的目標，追蹤支線的時候也看得到
    goal: c.tracked && { ...chapterGoal(lead), title: c.tracked.goal, hint: c.tracked.hint, placeId: c.tracked.placeId }, main: c.accepted && !c.paused ? chapterGoal(mine) : null, lines: side,
    // 還沒解鎖的章節不透露名稱，還沒接的支線不列；summary 是給讀過的人回顧用的
    chapters: c.chapters.filter(x => !x.side || x.status === 'active' || x.status === 'done').map(({ id, side, kicker, title, summary, status, steps, current }) => ({ id, side, kicker, status, statusText: CHAPTER_STATUS[status],
      title: status === 'locked' ? '？？？' : title, note: status === 'locked' ? '' : status === 'done' || status === 'open' ? summary : steps.find(s => s.id === current)?.goal || summary,
      done: status === 'done', tracked: id === lead?.id })),
    // story：靠哪一顆水晶找到的，插圖還沒下載時用校園故事的圖示代替
    cards: c.cards.map(({ id, title, state, rumor, category, tag, photo, line, found, deepText, sources, related, reveal }) => (state === 'found' || state === 'deep'
      ? { id, state, got: true, title, category, tag, photo, line, story: (reveal || []).find(k => /^story:/.test(k))?.slice(6) || '', lines: state === 'deep' ? [...found, ...deepText] : found, rumor: '', sources, related: related.map(r => ({ ...r, title: c.cards.find(x => x.id === r.id && (x.state === 'found' || x.state === 'deep'))?.title || '' })).filter(r => r.title) }
      : { id, state, line, got: false, title: '還沒找到', category: '', tag: '', lines: [], rumor: state === 'rumor' ? rumor : '', sources: [], related: [] })),
    found: c.haveCards.length, total: c.cards.length,
  };
  return { ...view, atlas: atlasGroups(view.cards, lines, side), more: side.some(l => l.status === 'new') };
}

/**
 * @param {object} input
 * @param {object} input.state         遊戲狀態（只讀）
 * @param {object[]} input.stories     校園故事 { id, title 或 name, lines, got, mapAt }
 * @param {object[]} [input.buildings] world.buildings，用來找地點
 * @param {object[]} [input.achievements] { id, title, desc, icon }
 * @param {{eagle?:string}} [input.texts] 既有支線文字
 * @param {boolean} [input.touch]      是否為觸控裝置（只影響提示用語）
 * @param {object|null} [input.culture] 百年主線的進度（deriveCulture 的結果）
 * @param {'culture'|'main'} [input.track] 目標卡顯示百年秘寶（main）還是百年記憶與支線（culture）；什麼都沒接時沒有差別
 * @param {object[]} [input.lines]     任務線的清單 { id, title, prefix, rumor, start, ready, main }（systems/culture 的 cultureLines()）
 */
export function buildJournal({ state, stories, buildings = [], achievements = [], texts = {}, touch = false, culture = null, track = 'culture', lines = [] }) {
  const flags = state.flags || new Set(), has = name => flags.has(name);
  const festival = has(FESTIVAL), haveMap = !!state.haveMap, haveLetter = !!state.haveLetter, isEagle = !!(state.hasEagle || state.isEagle);
  const total = stories.length, found = stories.filter(s => s.got).length;
  const memory = cultureView(culture, lines, flags), mainGoal = currentGoal({ haveMap, isEagle, festival, found, total, touch, calling: memory && !memory.accepted && !memory.paused });
  const goal = memory?.goal && (track !== 'main' || !mainGoal) ? memory.goal : mainGoal;

  const places = buildings.flatMap(b => {
    // 一棟建築可能登記好幾塊圖示，取有名字的那一塊；自訂畫法沒有座標就不列
    const m = (b.map || []).find(s => s.label && Number.isFinite(s.x) && Number.isFinite(s.z));
    return m ? [{ id: b.id, name: b.name || m.label, x: m.x, z: m.z }] : [];
  });
  const target = goal?.target ? places.find(p => p.id === goal.target) || null : null;

  return {
    festival, goal, target, places, culture: memory,
    main: {
      found, total, haveMap, goal: mainGoal, target: mainGoal?.target ? places.find(p => p.id === mainGoal.target) || null : null,
      // 做過的步驟：從結果反推，例如有地圖就代表拜訪過校長
      steps: [
        { id: 'visit', title: '拜訪校長李蔡彥', done: haveMap },
        { id: 'stories', title: `尋找三個校園故事　${found}／${total}`, done: total > 0 && found >= total },
        { id: 'report', title: '把故事告訴校長', done: isEagle },
      ],
    },
    side: sideQuests({ haveLetter, has, texts: { eagle: '尋找失蹤的雄鷹吉祥物', ...texts } }),
    // 還沒找到的故事不透露名稱與內容；位置要等拿到秘寶地圖才會畫在地圖上
    stories: stories.map(s => (s.got
      ? { id: s.id, got: true, title: shortTitle(s.title || s.name), lines: [...s.lines] }
      : { id: s.id, got: false, title: '還沒找到', lines: [] })),
    achievements: achievements.filter(a => has('achv_' + a.id)).map(({ id, title, desc = '', icon = '🏆' }) => ({ id, title, desc, icon })),
    features: { treasureMap: haveMap, passport: festival },
  };
}

/** 目標與提示有沒有變，用一個字串比；沒變就不碰畫面 */
export const journalSignature = j => JSON.stringify([j.festival, j.goal, j.main.steps.map(s => s.done), j.side.map(s => [s.id, s.done]), j.achievements.length,
  j.culture && [j.culture.finished, j.culture.chapters.map(c => [c.status, c.note]), j.culture.cards.map(c => c.state), j.culture.lines.map(l => [l.status, l.note, l.tracked])]]);
