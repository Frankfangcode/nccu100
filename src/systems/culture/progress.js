/**
 * 《失落的百年記憶》的進度：只從劇情旗標與既有進度推算，沒有第二份存檔。
 *
 * 規則：
 *   - 章節裡的步驟依序進行。後面的旗標已經有了，前面的步驟一律算做過，進度只會往前、不會退回。
 *   - 章節開始之後，它的前置章節也一律算做過（存檔只留下較後面的旗標時，不會卡在半路）。
 *   - map 步驟看有沒有百年秘寶地圖；doneIf 看舊的校園故事，接下任務之前就撿過的直接算數。
 *     接了任務才撿到水晶的人還是要自己做那一步（用 <旗標>_todo 記住），不然走去拍照的路上撿到水晶，步驟會自己消失。
 *   - side: true 的章節是支線：沒開始之前不佔目標卡，也不影響「主線完成」。
 *   - find 步驟是在場景裡找幾樣東西，順序不拘。每一樣各有自己的旗標（<步驟旗標>_<東西>），找到 need 樣就算完成。
 *   - 內容檔少了欄位就補上安全的預設值，或略過那一筆，不讓遊戲停下來。
 *
 * 純函式，沒有 DOM 也沒有 three，可以在 Node 測試（scripts/culture-progress.test.mjs）。
 */

/** 百年秘寶地圖原本由校長給；這是他在地點表裡的代號 */
export const PRINCIPAL_PLACE = 'principal';
const TODO = '_todo';

const KINDS = new Set(['talk', 'activity', 'map', 'find']);
const array = v => (Array.isArray(v) ? v : []);
const text = v => (typeof v === 'string' ? v : '');
/** 台詞：只留有字的句子 */
export const lines = v => array(v).filter(s => typeof s === 'string' && s);

function normalizeStep(raw, chapterId, i) {
  if (!raw || typeof raw !== 'object') return null;
  const id = text(raw.id) || `step${i + 1}`;
  const kind = KINDS.has(raw.kind) ? raw.kind : raw.activity ? 'activity' : 'talk';
  // 沒寫旗標的步驟永遠記不住，會卡住整章，所以照章節與步驟補一個
  const flag = text(raw.flag) || (kind === 'map' ? '' : `culture_${chapterId}_${id}`);
  const step = { ...raw, id, kind, flag, place: text(raw.place), fallback: text(raw.fallback), goal: text(raw.goal), hint: text(raw.hint) };
  if (kind !== 'find') return step;
  step.items = array(raw.items).filter(it => text(it?.id) && text(it.place)).map(it => ({ ...it, label: text(it.label) || '看一看', lines: lines(it.lines), after: lines(it.after), flag: `${flag}_${it.id}` }));
  step.need = Math.max(1, Math.min(step.items.length, Number.isInteger(raw.need) ? raw.need : step.items.length));
  return step.items.length ? step : null;
}

/** 額外的小事（例如把老校長的信送到精神堡壘）：不是必要步驟，做過一次就收起來 */
function normalizeExtra(raw) {
  const flag = text(raw?.flag), place = text(raw?.place);
  return flag && place ? [{ ...raw, id: text(raw.id) || flag, flag, place, chapter: text(raw.chapter), needs: array(raw.needs), unless: array(raw.unless), label: text(raw.label) || '看一看', lines: lines(raw.lines) }] : [];
}

const normalized = new WeakMap();
/** 把幾份內容檔整理成固定的樣子；同一份內容只整理一次 */
export function normalizeContent(content) {
  if (!content || typeof content !== 'object') return { chapters: [], cards: [], extras: [], rumor: '' };
  if (normalized.has(content)) return normalized.get(content);
  const quests = content.quests || content, cards = Array.isArray(content.cards) ? content.cards : content.cards?.cards;
  const chapters = array(Array.isArray(quests) ? quests : quests.chapters).flatMap(c => {
    const id = text(c?.id), steps = id ? array(c.steps).map((s, i) => normalizeStep(s, id, i)).filter(Boolean) : [];
    return steps.length ? [{ ...c, id, side: c.side === true, kicker: text(c.kicker), title: text(c.title) || id, summary: text(c.summary), requires: array(c.requires), steps }] : [];
  });
  const ids = new Set(chapters.map(c => c.id));
  // 前置章節寫錯（不存在或寫到自己）就不擋人
  chapters.forEach(c => { c.requires = c.requires.filter(r => r !== c.id && ids.has(r)); });
  const result = { chapters, cards: array(cards).filter(c => text(c?.id)), extras: array(quests.extras).flatMap(normalizeExtra), rumor: text(quests.rumor) };
  normalized.set(content, result);
  return result;
}

/** 開始過的章節（begun），它前面的章節（一路往前推）都算走完了 */
function passedChapters(chapters, begun) {
  const byId = new Map(chapters.map(c => [c.id, c])), passed = new Set();
  const visit = c => c.requires.forEach(id => { if (!passed.has(id)) { passed.add(id); visit(byId.get(id)); } });
  chapters.forEach(c => { if (begun.has(c.id)) visit(c); });
  return passed;
}

/** 地圖步驟要去哪裡：平常找校長；校長的對話被雄鷹的事蓋掉時，改由備援地點的人物補發，目標換成 altGoal、altHint */
function mapStep(step, chapter, fromNpc) {
  const goal = step.goal || '拿到百年秘寶地圖';
  if (!fromNpc) return { place: PRINCIPAL_PLACE, goal, hint: step.hint || '走進四維堂，校長會交給你' };
  return { place: step.fallback || step.place || chapter.steps.find(s => s.kind === 'talk' && s.place)?.place || PRINCIPAL_PLACE,
    goal: text(step.altGoal) || goal, hint: text(step.altHint) || '校長正忙著，找阿頁拿備份' };
}

/**
 * @param {object} input
 * @param {Set<string>} input.flags      劇情旗標（state.flags）
 * @param {boolean} [input.haveMap]
 * @param {boolean} [input.haveLetter]
 * @param {boolean} [input.isEagle]
 * @param {{id:string,got:boolean}[]} [input.stories] 校園故事
 * @param {boolean} [input.festival]     包種茶節進行中：新任務暫停
 * @param {object} input.content         { quests: { chapters }, cards }
 * @param {string|null} [input.focus]    兩章同時能做時，優先帶路的那一章
 */
export function deriveCulture({ flags, haveMap = false, haveLetter = false, isEagle = false, stories = [], festival = false, content, focus = null }) {
  const { chapters: defs, cards: cardDefs, extras: extraDefs, rumor } = normalizeContent(content);
  const own = flags || new Set(), got = new Set(array(stories).filter(s => s?.got).map(s => s.id));
  const available = defs.length > 0, paused = !!festival;
  // 三個故事找齊或已經是雄鷹時，校長只談雄鷹的事，不會再給地圖
  const mapFromNpc = !haveMap && (isEagle || (stories.length > 0 && got.size >= stories.length));

  const last = new Map(), touched = new Set();   // 每一章做到第幾步；touched：有任何一步或任何一樣東西做過
  for (const c of defs) {
    let n = -1;
    for (const [i, s] of c.steps.entries()) {
      if (s.flag && own.has(s.flag)) { n = i; touched.add(c.id); continue; }
      // find 步驟只找到一部分時，整步的旗標還沒有，也算開始了這一章，而且前面的步驟都做過了
      const some = s.items ? s.items.filter(it => own.has(it.flag)).length : 0;
      if (some) { n = Math.max(n, some >= s.need ? i : i - 1); touched.add(c.id); }
    }
    last.set(c.id, n);
  }
  const passed = passedChapters(defs, touched), begun = c => touched.has(c.id);
  const accepted = defs.some(c => !c.side && begun(c)), started = accepted || defs.some(begun);
  const known = new Set(own);   // 旗標加上「照規則一定做過」的步驟，圖鑑卡片用這份判斷
  const doneIds = new Set();
  /** 不用做就算數：接任務之前撿過對應的水晶（story），或原本遊戲裡已經做過那件事（flag；flags 裡有 count 個） */
  const early = s => {
    const d = s?.doneIf; if (!d) return false;
    if (d.story) return got.has(d.story) && !own.has(s.flag + TODO);
    return d.flag ? own.has(d.flag) : array(d.flags).filter(f => own.has(f)).length >= (d.count || 1);
  };

  const chapters = defs.map(c => {
    const steps = c.steps.map((s, i) => {
      const reached = passed.has(c.id) || i <= last.get(c.id);
      if (reached && s.flag) known.add(s.flag);
      const items = s.items?.map(it => ({ id: it.id, place: it.place, got: reached || own.has(it.flag) })), count = items ? items.filter(it => it.got).length : 0;
      if (items) items.forEach((it, k) => { if (it.got) known.add(s.items[k].flag); });
      const done = reached || (s.kind === 'map' && haveMap) || early(s) || (!!items && count >= s.need);
      // 前一步是靠水晶跳過的：玩家沒有真的做，目標與台詞改用 skip 開頭的那一組
      const before = c.steps[i - 1], skipped = early(before) && !own.has(before.flag);
      const where = s.kind === 'map' ? mapStep(s, c, mapFromNpc) : { place: s.place, goal: (skipped && text(s.skipGoal)) || s.goal, hint: (skipped && text(s.skipHint)) || s.hint };
      const step = { id: s.id, kind: s.kind, flag: s.flag, part: text(s.part), done, skipped, current: false, ...where, fallback: s.kind === 'map' ? '' : s.fallback };
      // area：東西藏在這一帶，要自己找，帶路只帶到附近；沒寫 place 就直接帶到最近的一樣，寫了 order 就照順序帶（先做後面的也算數）
      return items ? { ...step, items, count, need: s.need, area: !!s.place, order: s.order === true, place: s.place || items.find(it => !it.got)?.place || items[0].place, goal: `${step.goal}　${count + (s.plus || 0)}／${s.need + (s.plus || 0)}` } : step;   // plus：前面的步驟已經算了幾個，數字接著算
    });
    if (steps.every(s => s.done)) doneIds.add(c.id);
    return { id: c.id, line: text(c.line), side: c.side, kicker: c.kicker, title: c.title, summary: c.summary, requires: c.requires, status: 'locked', steps, current: null };
  });
  for (const c of chapters) {
    if (doneIds.has(c.id)) { c.status = 'done'; continue; }
    if (c.requires.some(id => !doneIds.has(id))) continue;
    c.status = touched.has(c.id) ? 'active' : 'open';
    const step = c.steps.find(s => !s.done); step.current = true; c.current = step.id;
  }

  const doable = chapters.filter(c => c.status === 'active' || c.status === 'open');
  const active = doable.filter(c => c.status === 'active');
  // 帶路跟著 focus；那一章做完了就接同一條線的下一章：主線做完一章，接著帶主線，不會突然跳到之前接的支線
  const main = doable.find(c => !c.side && c.status === 'active') || doable.find(c => !c.side), onMain = defs.some(c => c.id === focus && !c.side);
  const lead = doable.find(c => c.id === focus) || (onMain && main) || active[0] || main || null;
  const now = c => c.steps.find(s => s.current);
  /** 現在可以做的事：每一個能進行的章節各一件，帶路的那一章排最前面 */
  const offers = paused ? [] : [lead, ...doable.filter(c => c !== lead)].filter(Boolean).map(c => ({ chapterId: c.id, stepId: now(c).id, placeId: now(c).place, fallback: now(c).fallback, kind: now(c).kind, skipped: now(c).skipped, ...(now(c).items && { items: now(c).items.filter(it => !it.got) }) }));
  const step = lead && now(lead);
  // 還沒接的支線不催，除非玩家自己在手帳選了它（focus）
  const follow = step && !paused && (lead.status === 'active' || (accepted && !lead.side) || lead.id === focus);
  const tracked = follow ? { chapterId: lead.id, stepId: step.id, goal: step.goal, hint: step.hint, placeId: step.place, ...(step.area && { area: true }), ...(step.items && !step.area && !step.order && { places: step.items.filter(it => !it.got).map(it => it.place) }) } : null;

  const met = conditions => array(conditions).some(k => typeof k === 'string' && (k.startsWith('story:') ? got.has(k.slice(6)) : known.has(k)));
  const going = new Set(defs.filter(begun).map(c => c.line));   // 開始過的任務線：線索只給開始的人看，沒接的線不預告
  const cards = cardDefs.map(c => ({ ...c, title: text(c.title) || c.id, found: lines(c.found), deepText: lines(c.deepText), rumor: text(c.rumor), sources: array(c.sources), related: array(c.related),
    state: met(c.deep) ? 'deep' : met(c.reveal) ? 'found' : (c.line ? going.has(c.line) : started) ? 'rumor' : 'hidden' }));

  const have = { haveMap, haveLetter, isEagle };
  const extras = paused ? [] : extraDefs.filter(e => !own.has(e.flag) && chapters.find(c => c.id === e.chapter)?.status !== 'locked'
    && e.needs.every(k => (k in have ? !!have[k] : known.has(k))) && !e.unless.some(k => known.has(k)));
  return {
    available, paused, accepted, started, rumor, chapters, active: active.map(c => c.id), tracked, offers, cards,
    haveCards: cards.filter(c => c.state === 'found' || c.state === 'deep').map(c => c.id),
    extras: extras.map(e => ({ id: e.id, placeId: e.place, label: e.label })),
    finished: defs.some(c => !c.side) && defs.every(c => c.side || doneIds.has(c.id)),   // 主線還沒下載好時不算完成
    // 章節開始了、對應的水晶還沒撿：這些旗標要記下來，之後才撿到的水晶就不會讓步驟自己消失
    todo: active.flatMap(c => defs.find(d => d.id === c.id).steps.filter((s, i) => s.doneIf?.story && !c.steps[i].done && !own.has(s.flag + TODO)).map(s => s.flag + TODO)),
  };
}

/**
 * 沒有改變就直接回上一次的同一個物件，不重新推算；呼叫端看到同一個物件，就知道畫面不用動。
 * 旗標只比總數。總數不變的替換（展覽重選）由呼叫端把 version 加一。
 * @returns {(input:object) => object} input 跟 deriveCulture 一樣，多一個 version，不用給 content
 */
export function createProgress(content) {
  let key = null, result = null;
  return input => {
    let got = 0; for (const s of input.stories) if (s.got) got++;
    const next = `${input.flags.size} ${input.version} ${got} ${input.haveMap} ${input.haveLetter} ${input.isEagle} ${input.festival} ${input.focus}`;
    if (next !== key) { key = next; result = deriveCulture({ ...input, content }); }
    return result;
  };
}
