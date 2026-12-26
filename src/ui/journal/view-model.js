/**
 * 冒險手帳的資料：只從現有進度推算「要顯示什麼」，不保存任何東西，也不改遊戲狀態。
 *
 * 輸入是 state、劇情旗標、校園故事（crystals）與登記好的建築；輸出任務、收藏、可用功能與地點。
 * 任務完成與否一律看既有欄位（haveMap、haveBadge、haveLetter、isEagle、故事的 got、劇情旗標），
 * 這裡沒有第二份任務狀態。新任務要顯示在手帳上，就在這裡依它自己的旗標加一筆。
 *
 * 純函式，沒有 DOM，可以在 Node 測試（scripts/journal-view-model.test.mjs）。
 */

/** 既有的人物與建築，用原本登記的 id 對照，不另外寫座標 */
export const PRINCIPAL = Object.freeze({ npc: 'principal', building: 'siwei-hall' });
const FESTIVAL = 'bz26_active';
const shortTitle = title => String(title).replace(/^校園故事．/, '');

/** 畫面上的目前目標；沒有要提示的事就是 null（活動中、已經變成雄鷹） */
function currentGoal({ haveMap, isEagle, festival, found, total, touch }) {
  if (festival || isEagle) return null;
  if (total > 0 && found >= total) {
    return { id: 'report', title: '回四維堂，把故事告訴校長', hint: '三個校園故事都找到了', target: PRINCIPAL.building };
  }
  if (!haveMap) {
    return { id: 'visit', title: '前往四維堂，拜訪校長李蔡彥', hint: '沿紅磚的四維道走到底', target: PRINCIPAL.building };
  }
  return { id: 'stories', title: `尋找校園故事　${found}／${total}`,
    hint: touch ? '點右上角的地圖，看故事藏在哪裡' : '按 M 打開地圖，看故事藏在哪裡', target: null };
}

/** 支線：只列玩家已經接下或做完的，沒接到的不預告 */
function sideQuests({ haveLetter, has, texts }) {
  const list = [];
  if (has('eagleMissing')) list.push({ id: 'eagle', title: texts.eagle, note: '', done: false });
  if (haveLetter) list.push({ id: 'letter', title: '精神堡壘的任務', note: '帶著老校長的信函，到精神堡壘前。', done: false });
  if (has('bizLiangGoing')) list.push({ id: 'business', title: '黃同學的請託', note: '介紹梁同學給黃同學認識。', done: true });
  else if (has('bizHuangAsked')) list.push({ id: 'business', title: '黃同學的請託', note: '商學院的黃同學在找想上廁所的人，去問問其他同學。', done: false });
  return list;
}

/**
 * @param {object} input
 * @param {object} input.state         遊戲狀態（只讀）
 * @param {object[]} input.stories     校園故事 { id, title 或 name, lines, got, mapAt }
 * @param {object[]} [input.buildings] world.buildings，用來找地點
 * @param {object[]} [input.achievements] { id, title, desc, icon }
 * @param {{eagle?:string}} [input.texts] 既有支線文字
 * @param {boolean} [input.touch]      是否為觸控裝置（只影響提示用語）
 */
export function buildJournal({ state, stories, buildings = [], achievements = [], texts = {}, touch = false }) {
  const flags = state.flags || new Set(), has = name => flags.has(name);
  const festival = has(FESTIVAL), haveMap = !!state.haveMap, haveLetter = !!state.haveLetter, isEagle = !!state.isEagle;
  const total = stories.length, found = stories.filter(s => s.got).length;
  const goal = currentGoal({ haveMap, isEagle, festival, found, total, touch });

  const places = buildings.flatMap(b => {
    // 一棟建築可能登記好幾塊圖示，取有名字的那一塊；自訂畫法沒有座標就不列
    const m = (b.map || []).find(s => s.label && Number.isFinite(s.x) && Number.isFinite(s.z));
    return m ? [{ id: b.id, name: b.name || m.label, x: m.x, z: m.z }] : [];
  });
  const target = goal?.target ? places.find(p => p.id === goal.target) || null : null;

  return {
    festival, goal, target, places,
    main: {
      found, total, haveMap,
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
export const journalSignature = j => JSON.stringify([j.festival, j.goal, j.main.steps.map(s => s.done), j.side.map(s => [s.id, s.done]), j.achievements.length]);
