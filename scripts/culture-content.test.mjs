/**
 * 百年主線《失落的百年記憶》的內容檢查：流程、地點、玩法、來源、用字、長度。不開瀏覽器，一秒內跑完。
 * 改完台詞先跑：node --test scripts/culture-content.test.mjs
 * 內容寫法與史實、虛構的標示規則：src/ui/culture/README.md
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MAP_BOUNDS as BOUNDS } from '../src/world/layout.js';

const dir = new URL('../src/content/', import.meta.url);
const load = name => JSON.parse(fs.readFileSync(new URL(`${name}.json`, dir), 'utf8'));
const { chapters, extras, rumor } = load('culture-quests'), { cards } = load('culture-cards'), npcs = load('culture-npcs'), { places } = load('culture-places');
const stories = load('stories').stories.map(s => s.id);
const PLAYS = fs.readdirSync(dir).filter(f => /^culture-play-.+\.json$/.test(f)).map(f => f.replace('.json', ''));
const activities = Object.assign({}, ...PLAYS.map(f => load(f).activities));
const FILES = ['culture-quests', 'culture-cards', 'culture-npcs', 'culture-places', ...PLAYS];

/* ---------- 說好不變的事：改這幾張表之前，先想到玩家的舊存檔 ---------- */
/** 主線五章：[前置章節, [步驟, 種類, 地點, 玩法]…]。旗標一律是 culture_<章節>_<步驟>，map 步驟沒有旗標。支線（side: true）不用寫在這裡 */
const FLOW = {
  m00: [[], ['accept', 'talk', 'aye'], ['map', 'map'], ['stone', 'activity', 'name-stone-view', 'stone-frame'], ['complete', 'talk', 'aye']],
  m01: [['m00'], ['asked', 'talk', 'anan'], ['observed', 'activity', 'octagon-view', 'octagon-look'], ['compared', 'activity', 'anan', 'garden-evidence'], ['complete', 'talk', 'anan']],
  m02: [['m00'], ['asked', 'talk', 'linbo'], ['creek', 'activity', 'creek-view', 'creek-frame'], ['bridge', 'activity', 'linbo', 'bridge-map'], ['plaque', 'activity', 'linbo', 'plaque-timeline'], ['complete', 'talk', 'linbo']],
  m03: [['m01', 'm02'], ['asked', 'talk', 'ruozhu'], ['memorial', 'activity', 'memorial-view', 'memorial-frame'], ['evidence', 'activity', 'ruozhu', 'memorial-timeline'], ['complete', 'activity', 'ruozhu', 'message']],
  m04: [['m03'], ['asked', 'talk', 'aye'], ['complete', 'activity', 'yingshu', 'exhibit']],
};
/** 主線七張卡：[看得到內容的條件, 內容完整的條件] */
const CARDS = {
  'BLD-001': [['story:name-stone', 'culture_m00_stone'], ['culture_m00_complete']], 'BLD-002': [['story:siwei-hall'], ['culture_m04_complete']],
  'LOC-001': [['story:zuimeng-creek', 'culture_m02_creek'], ['culture_m02_bridge']], 'BLD-003': [['culture_m01_observed'], ['culture_m01_compared']],
  'BLD-004': [['culture_m02_bridge'], ['culture_m02_complete']], 'HIS-001': [['culture_m02_plaque'], ['culture_m04_complete']], 'HIS-002': [['culture_m03_memorial'], ['culture_m03_evidence']],
};
const PEOPLE = { aye: ['阿頁', 'm00', 'm04'], anan: ['阿楠', 'm01'], linbo: ['林伯', 'm02'], ruozhu: ['若竹', 'm03'], yingshu: ['映書', 'm04'] };
/** 查核過的來源：政大校友服務網的文章編號 → 發表日期。要多引用一篇，先查核再加 */
const SOURCES = { 892: '2024-09-19', 825: '2024-03-05', 873: '2024-06-20', 597: '2022-12-20' };
/** 史實用到的年份與尺寸，都在上面的來源裡。要多寫一個，先找到來源再加 */
const YEARS = [1949, 1965, 1966, 1970, 1973, 1974, 1977, 1980, 1982, 1983, 1984, 1988, 2024], SIZES = ['5.5 公尺', '178 公分'];

/* ---------- 工具 ---------- */
/** 顯示寬度：全形字算 1，半形字算 0.5 */
const width = s => [...s].reduce((n, c) => n + (c.codePointAt(0) < 128 ? .5 : 1), 0);
/** 一份內容裡給玩家看的每一句中文：[位置, 文字]。底線開頭的說明、卷宗配圖的比對字串（pictures）玩家看不到，不算 */
function texts(value, at) {
  if (typeof value === 'string') return /\p{Script=Han}/u.test(value) ? [[at, value]] : [];
  return value && typeof value === 'object' ? Object.entries(value).filter(([k]) => !k.startsWith('_') && k !== 'pictures').flatMap(([k, v]) => texts(v, `${at}/${v?.id || k}`)) : [];
}
const ALL = FILES.flatMap(f => texts(load(f), f));
/** 一位人物一次說完的話；fallback 是備援地點、skip 是前一步靠水晶跳過時的版本 */
const cap = k => k[0].toUpperCase() + k.slice(1), SPEECH = ['lines', 'after', 'intro', 'outro', 'remind'].flatMap(k => [k, 'fallback' + cap(k), 'skip' + cap(k)]);
const steps = chapters.flatMap(c => c.steps.map((s, i) => ({ ...s, at: `${c.id}/${s.id}`, before: c.steps[i - 1] })));
const talks = [...steps.flatMap(s => [...SPEECH.map(k => [`${s.at}/${k}`, s[k]]), [`${s.at}/decline`, s.choices?.decline]]), ...extras.map(e => [`extras/${e.id}`, e.lines]),
  ...npcs.flatMap(n => ['idle', 'doneIdle'].flatMap(k => n[k].map((l, i) => [`${n.id}/${k}/${i}`, l])))].filter(([, l]) => l !== undefined);

/** Big5 原本收的 13053 個字就是台灣的常用字。不在裡面的漢字，多半是簡體字或大陸寫法（说、们、着、裏） */
const BIG5 = (() => {
  const decode = new TextDecoder('big5'), set = new Set();
  for (let a = 0xA4; a <= 0xF9; a++) for (let b = 0x40; b <= 0xFE; b++) {
    if ((b > 0x7E && b < 0xA1) || (a > 0xC6 && a < 0xC9) || (a === 0xC6 && b > 0x7E) || (a === 0xF9 && b > 0xD5)) continue;
    set.add(decode.decode(Uint8Array.of(a, b)));
  }
  return set;
})();
const HAN = '\\u3400-\\u9fff';
/** 用字規則：[說明, 找得到就算錯] */
const RULES = [
  ['有破折號', /[\u2010-\u2015\u2212\u2500\u2501]|--/],
  ['有半形標點', new RegExp(`[${HAN}][,.!?;:()]|[,.!?;:()][${HAN}]|\\.{2,}`)],
  ['數字和中文之間要空一格', new RegExp(`[${HAN}]\\d|\\d[${HAN}]`)],
  ['有多的空白', /^\s|\s$|\s{2,}/],
  ['有簡體字', { test: s => [...s].some(c => /\p{Script=Han}/u.test(c) && c !== '々' && !BIG5.has(c)) }],
  ['有簡體寫法', /[這那哪]里|里面|[以之然最]后|后[來面]|[什怎這那]么|几[個次天年張句]/],   // 這幾個字繁體也有，只抓常見的詞
  ['括號沒有成對', { test: s => ['「」', '『』', '（）', '〈〉', '【】'].some(([a, b]) => s.split(a).length !== s.split(b).length) }],
];
const problems = s => RULES.filter(([, re]) => re.test(s)).map(([why]) => why);

/* ---------- 檢查 ---------- */
test('主線五章的步驟、旗標、順序、地點跟說好的一樣', () => {
  assert.deepEqual(chapters.filter(c => !c.side).map(c => c.id), Object.keys(FLOW));
  for (const c of chapters) {
    for (const k of ['kicker', 'title', 'summary']) assert.ok(c[k]?.trim(), `${c.id} 沒有 ${k}`);
    for (const s of c.steps) assert.equal(s.flag, s.kind === 'map' ? undefined : `culture_${c.id}_${s.id}`, `${c.id}/${s.id} 的旗標`);
    assert.deepEqual(c.steps.map(s => !!s.closing), c.steps.map((s, i) => i === c.steps.length - 1), `${c.id} 只有最後一步結案`);
    if (c.side) continue;
    const [requires, ...list] = FLOW[c.id]; assert.deepEqual(c.requires, requires, `${c.id} 的前置章節`);
    assert.deepEqual(c.steps.map(s => [s.id, s.kind, s.place, s.activity]), list.map(([id, kind, place, activity]) => [id, kind, place, activity]), c.id);
  }
  assert.deepEqual([chapters[0].steps[2].doneIf, chapters[4].steps[1].fallback, rumor], [{ story: 'name-stone' }, 'aye', '四維堂前有人在找一塊校牌']);
  assert.deepEqual(extras.filter(e => e.chapter === 'm03').map(e => [e.flag, e.place, e.needs]), [['culture_letter_delivered', 'memorial-view', ['haveLetter', 'culture_m03_memorial']]]);
});

test('地點、玩法、水晶都存在，走到哪一步都有人接話', () => {
  const standing = new Set(npcs.map(n => n.place));
  for (const s of steps) {
    for (const id of [s.place, s.fallback]) if (id) assert.ok(places[id], `${s.at} 的地點 ${id} 不存在`);
    assert.ok(s.kind !== 'talk' || s.lines?.length, `${s.at} 沒有台詞`);
    if (s.kind === 'activity') assert.ok(s.intro?.length && s.outro?.length && s.label, `${s.at} 要有 intro、outro、label`);
    if (s.kind === 'map') assert.ok(s.lines?.length && s.altGoal && s.altHint && standing.has(s.fallback), `${s.at} 沒有寫改由誰補發地圖`);
    if (!standing.has(s.place)) {   // 目標不在人物那裡：觀察點要寫誰在說話，回頭找人也要說得出該去哪裡
      assert.ok(s.speaker || s.kind === 'map', `${s.at} 旁邊沒有人物，要寫 speaker`); assert.ok(s.remind?.length, `${s.at} 沒有 remind`);
    }
    if (s.fallback && s.kind === 'activity') assert.ok(s.fallbackIntro?.length && s.fallbackOutro?.length, `${s.at} 沒有備援的說法`);
    // 前一步可能靠撿過的水晶跳過：玩家沒有真的做過，台詞不能說他做得好
    if (s.before?.doneIf) assert.ok(stories.includes(s.before.doneIf.story) && s.skipLines?.length && s.skipHint, `${s.at} 要有 skipHint、skipLines`);
    if (s.choices) assert.ok(s.choices.options.length >= 2 && s.choices.options[s.choices.accept] && s.choices.decline.length, `${s.at} 的選項`);
  }
  assert.deepEqual(Object.keys(activities).sort(), steps.flatMap(s => s.activity || []).sort(), '玩法設定（culture-play-*.json）和任務對不上');
  for (const [id, a] of Object.entries(activities)) assert.ok(a.type && a.title, `${id} 沒有 type 或 title`);
});

test('五位人物：站的地方、負責的章節、閒聊都有', () => {
  for (const [place, [name, ...mine]] of Object.entries(PEOPLE)) assert.deepEqual(npcs.filter(n => n.place === place).map(n => [n.id, n.name, n.chapters]), [[`culture-${place}`, name, mine]]);
  for (const n of npcs) {
    assert.ok(places[n.place] && n.title.includes(n.name) && n.tag.includes(n.name), n.id);
    for (const k of ['idle', 'doneIdle']) assert.ok(n[k].length >= 2, `${n.id} 的 ${k} 至少兩組，才不會一直重複`);
    for (const s of n.shout) assert.ok(width(s) <= 14, `${n.id} 頭上的話太長，字會縮得很小：${s}`);
  }
});

test('圖鑑：條件是真的旗標或水晶，傳聞不說破名字，關聯不斷線', () => {
  const flags = new Set(steps.map(s => s.flag)), byId = new Map(cards.map(c => [c.id, c]));
  for (const [id, when] of Object.entries(CARDS)) assert.deepEqual([byId.get(id)?.reveal, byId.get(id)?.deep], when, id);
  for (const c of cards) {
    for (const k of [...c.reveal, ...c.deep]) assert.ok(k.startsWith('story:') ? stories.includes(k.slice(6)) : flags.has(k), `${c.id} 的條件 ${k} 不存在`);
    assert.ok(c.found.length && c.deepText.length && c.category && c.tag, `${c.id} 缺內容`);
    assert.ok(c.rumor && !c.rumor.includes(c.title), `${c.id} 的傳聞不能說出名字`);
    assert.ok(c.related.length && c.related.every(r => byId.has(r.id) && r.id !== c.id && r.why), `${c.id} 的關聯`);
  }
});

test('來源只有查核過的官方文章，標題和日期每一處都一樣', () => {
  const dates = new Map(Object.entries(SOURCES).map(([id, date]) => [`https://www.alumni.nccu.edu.tw/news/view/${id}`, date])), seen = new Map();
  for (const [at, list] of [...chapters.map(c => [c.id, c.closing.sources]), ...cards.map(c => [c.id, c.sources])]) for (const s of list) {
    assert.equal(s.date, dates.get(s.url), `${at} 的來源或日期不對：${s.url}`);
    if (seen.has(s.url)) assert.deepEqual(s, seen.get(s.url), `${at} 的來源寫法跟別處不同`);
    seen.set(s.url, s);
  }
  for (const c of chapters) assert.ok(c.closing.sources.length, `${c.id} 沒有來源`);
  for (const f of FILES) for (const link of JSON.stringify(load(f)).match(/https?:[^"\s]+/g) || []) assert.ok(dates.has(link), `${f} 有不在清單上的網址：${link}`);
});

test('卷宗的每一條史實都配得到小圖', () => {
  const { pictures } = load('culture-play-exhibit').casefile;
  for (const c of chapters) for (const f of c.closing.facts) assert.ok(pictures.some(([words]) => new RegExp(words).test(f)), `${c.id} 這條配不到圖，改 culture-play-exhibit.json 的 pictures：${f}`);
});

test('用字：繁體、全形標點、沒有破折號、數字前後空一格', () => {
  assert.deepEqual(ALL.flatMap(([at, s]) => problems(s).map(why => `${at}：${why}：${s}`)), []);
  // 規則本身抓得到錯，也不會誤抓
  for (const s of ['他说好', '看着它', '在這里', '好, 走吧', '好...走吧', '校牌──回來了', '校牌—回來了', '漂流47 年', '「沒有關']) assert.equal(problems(s).length, 1, `${s}：${problems(s)}`);
  assert.deepEqual(problems('高 5.5 公尺，「風雩樓」在 2 樓……對吧？'), []);
});

test('長度：手機的目標卡放得下，一次對話最多六句', () => {
  const LIMIT = { goal: 14, altGoal: 14, skipGoal: 14, hint: 22, altHint: 22, skipHint: 22, label: 6 };
  for (const s of steps) {
    assert.ok(s.goal && s.hint, `${s.at} 沒有 goal 或 hint`);
    for (const [k, max] of Object.entries(LIMIT)) if (s[k]) assert.ok(width(s[k]) <= max, `${s.at} 的 ${k} 有 ${width(s[k])} 個字，最多 ${max}：${s[k]}`);
    for (const o of s.choices?.options || []) assert.ok(width(o) <= 10, `${s.at} 的選項太長：${o}`);
  }
  for (const [at, list] of talks) {
    assert.ok(Array.isArray(list) && list.length >= 1 && list.length <= 6, `${at} 有 ${list.length} 句，要一到六句`);
    for (const s of list) assert.ok(width(s) <= 36, `${at} 這句太長，拆成兩句：${s}`);
  }
  for (const c of cards) for (const s of [c.rumor, ...c.found, ...c.deepText, ...c.related.map(r => r.why)]) assert.ok(width(s) <= 36, `${c.id} 這句太長：${s}`);
  for (const { id, closing: { stamp, facts, fiction } } of chapters) {
    assert.ok(stamp.length >= 4 && stamp.length <= 6, `${id} 的印章是四到六個字`); assert.ok(facts.length >= 2 && facts.length <= 5, `${id} 的史實二到五條`);
    for (const s of [...facts, fiction]) assert.ok(width(s) <= 64, `${id} 卷宗這條太長：${s}`);
  }
});

test('史實：年份與尺寸都查核過，不確定的有寫出來，真人不編話', () => {
  for (const [at, s] of ALL) {
    for (const y of s.match(/(?<!\d)(1[89]|20)\d\d(?!\d)/g) || []) assert.ok(YEARS.includes(+y), `${at} 的 ${y} 年不在查核過的清單：${s}`);
    for (const n of s.match(/[\d.]+ 公[尺分]/g) || []) assert.ok(SIZES.includes(n), `${at} 的「${n}」不在查核過的清單：${s}`);
    // 來源說「大約」「據說」的，遊戲裡也要說
    if (/四維道東/.test(s) && !at.includes('/zones/')) assert.match(s, /大約|大概/, `${at}：${s}`);
    if (/八面切割|八角亭」這個名字|名字就是這樣/.test(s)) assert.match(s, /據說|傳聞/, `${at}：${s}`);
    // 2024 年的特展已經結束，不能寫得像現在還看得到
    if (/展出|特展」|特藏中心/.test(s)) assert.match(s, /展出過|已經結束/, `${at}：${s}`);
    // 葉慶賢是真實校友：只寫報導有的事，不替他說話、不寫他的心情
    assert.doesNotMatch(s, /葉慶賢(：|說|想|覺得|認為|笑|哭|捨不得)/, at);
  }
  for (const a of Object.values(activities)) if (a.type === 'mappin') assert.match(JSON.stringify(a), /大概在哪|大約在哪/, '橋的位置只能問大概');
  for (const who of [...npcs.map(n => n.name + n.title + n.tag), ...steps.map(s => s.speaker || '')]) assert.doesNotMatch(who, /葉慶賢/);
  // 每一章的卷宗都要說清楚哪些人是虛構的
  for (const c of chapters) for (const n of npcs) if (n.chapters.includes(c.id)) assert.ok(/虛構/.test(c.closing.fiction) && c.closing.fiction.includes(n.name), `${c.id} 的卷宗沒有說明 ${n.name} 是虛構的`);
});

/* ---------- 支線：src/systems/culture/lines/<代號>/ ----------
 * 每一條線自己檢查，一次列出所有要改的地方。只看一條：node --test --test-name-pattern="支線 life" scripts/culture-content.test.mjs
 * 查核過的網址、年份、尺寸寫在同一個資料夾的 facts.json（不會打包進遊戲）：
 *   { "sources": { "https://…": "2024-09-19" }, "years": [1949], "measures": ["5.5 公尺"] }
 *   sources 是網址 → 發表日期（沒有日期寫空字串），years 是文字裡出現過的西元年（民國年也換算成西元），measures 是有單位的數字
 */
const LINES = { sport: ['SPORT', 1], life: ['LIFE', 2], academy: ['ACAD', 3], local: ['LOCAL', 4], eco: ['ECO', 5], history: ['HIST', 6] };   // 代號 → [卡片開頭, 排序]
const lineDir = process.env.CULTURE_LINES ? new URL(`file://${process.env.CULTURE_LINES}/`) : new URL('../src/systems/culture/lines/', import.meta.url), exists = u => fs.existsSync(u), readJson = u => JSON.parse(fs.readFileSync(u, 'utf8'));
const written = Object.keys(LINES).filter(id => exists(new URL(`${id}/line.json`, lineDir))).map(id => { const at = f => new URL(`${id}/${f}`, lineDir); return { id, at, ...readJson(at('line.json')) }; });
const cast = load('npcs'), gameNpcs = new Map([...cast.npcs, ...npcs].map(n => [n.id, n])), src = new URL('../src/', import.meta.url);
const linePlaces = Object.assign({}, places, ...written.map(l => l.places)), standsAt = new Set([...npcs, ...written.flatMap(l => l.npcs || [])].map(n => n.place));
const PHOTO = /^[a-z0-9-]+#[a-z0-9-]+$/, scenesOf = l => [...fs.readdirSync(new URL('world/past/scenes/', src)).map(f => f.replace(/\.js$/, '')), ...(exists(l.at('index.js')) ? fs.readFileSync(l.at('index.js'), 'utf8').match(/['"][a-z]+-[a-z0-9-]+['"]/g) || [] : []).map(s => s.slice(1, -1))];
/** 這個旗標在遊戲裡（culture 以外）真的有人寫 */
const gameFlag = f => fs.readdirSync(src, { recursive: true }).some(p => /\.(js|json)$/.test(p) && !/culture/.test(p) && fs.readFileSync(new URL(p.replaceAll('\\', '/'), src), 'utf8').includes(f));
const num = Number.isFinite, gapOf = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** 逐項檢查：不成立的都收集起來，一次列完 */
function lineTest(l, name, fn) { test(`支線 ${l.id}：${name}`, () => { const bad = []; fn((ok, why) => { if (!ok) bad.push(why); return !!ok; }); if (bad.length) { const list = new Error(`要改的地方 ${bad.length} 個：\n  ${bad.join('\n  ')}`); list.stack = ''; throw list; } }); }
const long = (check, at, s, max) => check(typeof s === 'string' && s.trim() && width(s) <= max, `${at} 要有字，最多 ${max} 個字，現在 ${width(s || '')} 個：${s}`);
const speech = (check, at, list) => { if (check(Array.isArray(list) && list.length >= 1 && list.length <= 6, `${at} 要一到六句`)) for (const s of list) check(width(s) <= 36, `${at} 這句太長，拆成兩句：${s}`); };

for (const l of written) {
  const { id } = l, [CARD, order] = LINES[id], chapter = l.chapters?.[0] || {}, list = chapter.steps || [], acts = l.activities || {}, flagOf = s => `culture_${id}_${s.id}`;
  const items = list.flatMap(s => (s.items || []).map(it => ({ ...it, step: s }))), used = [...list.map(s => s.activity), ...items.map(it => it.activity)].filter(Boolean), flags = new Set([...list.map(flagOf), ...items.map(it => `${flagOf(it.step)}_${it.id}`)]);
  const people = l.npcs || [], fresh = people.filter(n => !n.adopt);

  lineTest(l, '資料夾與 meta.json', check => {
    const meta = check(exists(l.at('meta.json')), '沒有 meta.json') ? readJson(l.at('meta.json')) : {};
    check(meta.id === id && meta.order === order && meta.prefix === `culture_${id}_`, `meta.json 的 id、order、prefix 要是 ${id}、${order}、culture_${id}_`);
    check(meta.title && meta.title === chapter.title, `meta.json 和章節的 title 要一樣：${meta.title}／${chapter.title}`);
    if (long(check, 'meta.json 的 rumor', meta.rumor, 24)) { check(!meta.rumor.includes(meta.title), 'rumor 不能說出名字'); check(!problems(meta.rumor).length, `rumor ${problems(meta.rumor)}：${meta.rumor}`); }
    const s = meta.start || {}, first = linePlaces[list[0]?.place]; check(num(s.x) && num(s.z) && s.name && first && (s.room || null) === (first.room || null) && gapOf(s, first) < 12, 'meta.json 的 start 要在第一步旁邊（同一張地圖、12 公尺內），而且有 name');
    check(exists(l.at('meta.json')) && fs.statSync(l.at('meta.json')).size <= 420, 'meta.json 跟主程式一起下載，不要超過 420 位元組');
    for (const f of ['index.js', 'README.md', 'facts.json']) check(exists(l.at(f)), `沒有 ${f}`);
  });

  lineTest(l, '步驟、旗標、順序', check => {
    check(l.chapters?.length === 1 && chapter.id === id && chapter.side === true && chapter.kicker === '支線' && chapter.summary && Array.isArray(chapter.requires) && !chapter.requires.length, '要剛好一章：id 是代號、side: true、kicker: 支線、有 summary、requires: []');
    check(list.length >= 7 && list.length <= 13, `步驟 ${list.length} 個，要 7 到 13 個`); check(new Set(list.map(s => s.id)).size === list.length, '步驟的 id 重複');
    list.forEach((s, i) => {
      const at = s.id; check(s.flag === flagOf(s) && /^[\w-]+$/.test(s.id || ''), `${at} 的 flag 要是 ${flagOf(s)}`); check(['talk', 'activity', 'find'].includes(s.kind), `${at} 的 kind`);
      check(!!s.closing === (i === list.length - 1), `${at}：只有最後一步寫 "closing": true`); check(s.part, `${at} 沒有 part（這一段叫什麼）`);
      long(check, `${at} 的 goal`, s.goal, s.kind === 'find' ? 10 : 14); long(check, `${at} 的 hint`, s.hint, 22);
      if (s.kind !== 'find') { check(linePlaces[s.place], `${at} 的地點 ${s.place} 不存在`); if (s.label) long(check, `${at} 的 label`, s.label, 6); if (!standsAt.has(s.place)) check(s.speaker && s.label && s.remind?.length, `${at} 旁邊沒有人物，要寫 speaker、label、remind`); }
      if (s.kind === 'talk') speech(check, `${at}/lines`, s.lines);
      if (s.kind === 'activity') { check(acts[s.activity], `${at} 的玩法 ${s.activity} 不存在`); speech(check, `${at}/intro`, s.intro); speech(check, `${at}/outro`, s.outro); check(s.label, `${at} 沒有 label`); }
      if (s.kind === 'find') {
        const need = s.need ?? s.items?.length; if (!check(s.items?.length >= 2 && need >= 1 && need <= s.items.length, `${at} 至少兩樣東西，need 不能比總數多`)) return;
        check(new Set(s.items.map(it => it.id)).size === s.items.length && new Set(s.items.map(it => it.place)).size === s.items.length, `${at} 的東西 id 或地點重複`); if (s.place) check(linePlaces[s.place], `${at} 的 place ${s.place} 不存在`);
        check(s.order === undefined || (s.order === true && !s.place), `${at} 的 order 只能寫 true，而且不能跟 place 一起寫`);
        for (const it of s.items) { const me = `${at}/${it.id}`; check(/^[a-z0-9-]+$/.test(it.id || ''), `${me} 的 id 用小寫英文、數字、減號`); check(linePlaces[it.place], `${me} 的地點 ${it.place} 不存在`); long(check, `${me} 的 label`, it.label, 6); speech(check, `${me}/lines`, it.lines); if (it.after) speech(check, `${me}/after`, it.after); if (it.activity) check(acts[it.activity], `${me} 的玩法 ${it.activity} 不存在`); if (!standsAt.has(it.place)) check(it.speaker || s.speaker, `${me} 要寫 speaker`); }
      }
      for (const k of ['after', 'remind', 'skipLines', 'skipIntro', 'skipOutro']) if (s[k] !== undefined) speech(check, `${at}/${k}`, s[k]);
      if (s.choices) check(s.choices.options?.length >= 2 && s.choices.options.every(o => width(o) <= 10) && s.choices.options[s.choices.accept ?? 0] && s.choices.decline?.length, `${at} 的選項：至少兩個、最多 10 個字、要有 decline`);
      const d = s.doneIf; if (d) {
        const f = d.flag ? [d.flag] : d.flags || []; check(f.length && !d.story, `${at} 的 doneIf 要有 flag 或 flags`);
        for (const x of f) check(x.startsWith('culture_') ? flags.has(x) || Object.entries(acts).some(([a, spec]) => spec.type === 'choose' && spec.options?.some(o => x === `culture_pick_${a}_${o.id}`)) : gameFlag(x), `${at} 的 doneIf：遊戲裡沒有旗標 ${x}`);
        const n = list[i + 1]; check(!n || n.kind === 'find' || n[n.kind === 'talk' ? 'skipLines' : 'skipIntro']?.length, `${n?.id}：前一步可能早就做過了，要有${n?.kind === 'talk' ? ' skipLines' : ' skipIntro'}（不能說「你剛剛做得好」）`);
      }
      for (const k of ['look', 'outroLook']) if (s[k]) check(s[k].length === 6 && s[k].every(num), `${at} 的 ${k} 要六個數字`);
      const p = list[i - 1]; if (p) check(!(s.kind === 'talk' && p.kind === 'talk' && standsAt.has(s.place) && standsAt.has(p.place)), `${p.id} 和 ${at} 連續兩段都在說話，中間要有事做`);
    });
    const parts = list.map(s => s.part).filter((p, i, a) => p !== a[i - 1]); check(new Set(parts).size === parts.length && parts.length >= 2 && parts.length <= 4, `part 要分成二到四段，同一段連在一起：${parts.join('、')}`); for (const p of parts) check(width(p || '') <= 8, `part 最多 8 個字：${p}`);
    check(used.length + list.filter(s => s.kind === 'find').length >= 3, '動手的玩法不到三個'); check(new Set([...used.map(a => acts[a]?.type), ...list.filter(s => s.kind === 'find').map(() => 'find')]).size >= 2, '玩法至少要兩種'); check(list.some(s => s.kind === 'find') || used.some(a => acts[a]?.type === 'frame'), '至少一段在 3D 世界裡（find 或 frame）');
  });

  lineTest(l, '玩法', check => {
    const base = exists(new URL('ui/culture/index.js', src)) ? fs.readFileSync(new URL('ui/culture/index.js', src), 'utf8') : '', own = exists(l.at('index.js')) ? fs.readFileSync(l.at('index.js'), 'utf8') : '', scenes = scenesOf(l);
    assert.deepEqual(Object.keys(acts).filter(a => !used.includes(a)), [], '沒有用到的玩法');
    for (const [a, s] of Object.entries(acts)) {
      check(a.startsWith(`${id}-`), `${a} 的代號要用 ${id}- 開頭`); for (const k of ['kicker', 'title', 'hint', 'done', 'doneLabel']) check(s[k], `${a} 沒有 ${k}`); check(width(s.doneLabel || '') <= 8, `${a} 的 doneLabel 太長`);
      check(new RegExp(`^\\s+'?${s.type}'?: \\[`, 'm').test(base) || new RegExp(`['"]?${s.type}['"]?\\s*:\\s*\\[`).test(own), `${a} 的 type ${s.type} 沒有人做（ui/culture/index.js 的 PLAY，或自己 index.js 的 plays）`);
      const ids = arr => (arr || []).map(x => x.id), one = arr => new Set(ids(arr)).size === (arr || []).length;
      if (s.type === 'pair') { check(one(s.left) && one(s.right) && ids(s.left).every(x => ids(s.right).includes(s.answer?.[x])) && new Set(Object.values(s.answer || {})).size === s.left.length, `${a} 的 answer 沒有對齊，或兩張對到同一張`); for (const x of Object.keys(s.wrong || {})) check(ids(s.left).includes(x), `${a} 的 wrong 寫了不存在的 ${x}`); }
      if (s.type === 'assemble') check(PHOTO.test(s.photo) && s.cols >= 2 && s.cols <= 3 && s.rows >= 2 && s.rows <= 3, `${a} 要有 photo，cols、rows 是 2 到 3`);
      if (s.type === 'bins') { check(s.bins?.length >= 2 && s.bins.length <= 3 && one(s.bins) && one(s.cards), `${a} 要二到三個籃子，id 不重複`); for (const c of s.cards || []) check(ids(s.bins).includes(c.bin) && c.nudge, `${a}/${c.id} 的 bin 或 nudge`); }
      if (s.type === 'choose') { check(s.options?.length >= 2 && s.options.length <= 4 && one(s.options), `${a} 要二到四個選項`); for (const o of s.options || []) check(/^[a-z0-9-]+$/.test(o.id) && o.after, `${a}/${o.id}：id 只用小寫英文、數字、減號，要有 after`); }
      if (s.type === 'timeline') { const all = Object.keys(s.cards || {}); check(s.answer?.length >= 2 && s.answer.every(x => all.includes(x)) && all.length === s.answer.length, `${a} 的 answer 和 cards 對不上`); for (const [c, v] of Object.entries(s.cards || {})) check(width(String(v.year ?? '')) <= 6, `${a}/${c} 的 year 最多 6 個字`); }
    }
    const look = (v, at) => { if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k === 'photo') check(PHOTO.test(x) && scenes.includes(x.split('#')[0]), `${at} 的 photo「${x}」要寫成 場景代號#取景名，而且場景存在`); else if (k === 'past') check(scenes.includes(x), `${at} 的 past「${x}」沒有這個場景`); else look(x, `${at}/${v.id || k}`); } };
    look(acts, 'activities'); look(l.cards, 'cards');
  });

  lineTest(l, '人物、地點', check => {
    check(new Set(fresh.map(n => n.name)).size <= 2, '新人物最多兩位（同一位前後站兩個地方，名字一樣就算一位）');
    for (const n of people) {
      check(l.places?.[n.place], `${n.id} 的地點 ${n.place} 不在這條線的 places`); check(n.chapters?.includes(id), `${n.id} 的 chapters 要有 ${id}`);
      if (n.adopt) { check(gameNpcs.has(n.id), `借用的 ${n.id} 不在 npcs.json`); long(check, `${n.id} 的 label`, n.label, 6); const home = gameNpcs.get(n.id)?.home, p = l.places?.[n.place]; if (home && p && num(home.x)) check(gapOf(home, p) < 1.5, `${n.place} 要寫 ${n.id} 原本站的位置 ${home.x}, ${home.z}`); continue; }
      check(n.id.startsWith('culture-') && !gameNpcs.has(n.id) && n.title?.includes(n.name) && n.tag?.includes(n.name), `${n.id}：id 用 culture- 開頭，title、tag 要有名字`);
      for (const k of ['idle', 'doneIdle']) if (check(n[k]?.length >= 2, `${n.id} 的 ${k} 至少兩組`)) n[k].forEach((t, i) => speech(check, `${n.id}/${k}/${i}`, t)); for (const s of n.shout || []) check(width(s) <= 14, `${n.id} 頭上的話最多 14 個字：${s}`);
      check(/虛構/.test(chapter.closing?.fiction || '') && chapter.closing.fiction.includes(n.name), `卷宗的 fiction 要說 ${n.name} 是虛構的`);
    }
    const spots = new Set([...list.filter(s => s.kind !== 'find').flatMap(s => [s.place, s.fallback]), ...items.map(it => it.place), ...people.map(n => n.place)].filter(p => l.places?.[p])), areas = new Set(list.filter(s => s.kind === 'find' && s.place).map(s => s.place));
    for (const [p, v] of Object.entries(l.places || {})) {
      check(p.startsWith(`${id}-`), `地點 ${p} 要用 ${id}- 開頭`); check(num(v.x) && num(v.z) && num(v.y) && v.name && (v.room === null || typeof v.room === 'string'), `${p} 要有 room、x、y、z、name`); check(v.r >= 1.2 && v.r <= (areas.has(p) && !spots.has(p) ? 20 : 3), `${p} 的 r 要在 1.2 到 3 之間（find 的「這一帶」可以到 20）`);
      if (v.room === null) check(v.x > BOUNDS.x0 && v.x < BOUNDS.x1 && v.z > BOUNDS.z1 && v.z < BOUNDS.z0 + 30, `${p} 超出校園`);
      if (v.look) check(v.look.length === 6 && v.look.every(num) && gapOf({ x: v.look[0], z: v.look[2] }, v) < 12, `${p} 的 look 要六個數字（相機 x,y,z、看向 x,y,z），鏡頭離站位 12 公尺內`);
      if (v.view) check(v.view.length === 6 && v.view.every(num) && gapOf({ x: v.view[0], z: v.view[2] }, v) < 5, `${p} 的 view 要六個數字，鏡頭離站位 5 公尺內`);
    }
    for (const s of list) if (s.kind === 'activity' && acts[s.activity]?.type === 'frame') check(linePlaces[s.place]?.view, `${s.id} 是時光相機，地點 ${s.place} 要有 view`);
    // 互動點不要疊在一起：遊戲只挑最近的一個。別條線、主線、原本的人物離遠一點
    const mine = [...spots].map(p => [p, l.places[p]]), others = [...Object.entries(places), ...written.filter(o => o !== l).flatMap(o => Object.entries(o.places || {}).filter(([p, v]) => v.r <= 3))], folk = cast.npcs.map(n => [n.id, { room: n.indoor ? 'siwei-hall' : n.room || null, x: n.home.x === 'IX' ? 300 : n.home.x, z: n.home.z }]);
    const adopted = new Set(people.filter(n => n.adopt).map(n => n.place)); mine.forEach(([p, v], i) => {
      for (const [q, w] of mine.slice(i + 1)) if ((v.room || null) === (w.room || null)) check(gapOf(v, w) >= 2 || (num(v.y) && Math.abs(v.y - w.y) > 2), `${p} 和 ${q} 只差 ${gapOf(v, w).toFixed(1)} 公尺`);
      if (!adopted.has(p)) for (const [q, w] of [...others, ...folk]) if ((v.room || null) === (w.room || null) && !(num(w.y) && Math.abs(v.y - w.y) > 2)) check(gapOf(v, w) > 3.4, `${p} 離 ${q} 只有 ${gapOf(v, w).toFixed(1)} 公尺`);
    });
    const rooms = new Set([...Object.keys(load('culture-places').routes), ...Object.keys(l.routes || {}), ...(exists(l.at('index.js')) ? fs.readFileSync(l.at('index.js'), 'utf8').match(/['"][a-z]+-[a-z0-9-]+['"]/g) || [] : []).map(s => s.slice(1, -1)), ...fs.readdirSync(new URL('world/buildings/', src))]);
    for (const p of spots) if (l.places[p].room) check(rooms.has(l.places[p].room) || [...rooms].some(r => l.places[p].room.startsWith(r)), `${p} 在 ${l.places[p].room}，沒有人知道怎麼去，要寫 routes`);
  });

  lineTest(l, '圖鑑與卷宗', check => {
    const mine = l.cards || [], known = new Set([...cards, ...mine].map(c => c.id)); check(mine.length >= 2 && mine.length <= 3, `卡片 ${mine.length} 張，要 2 到 3 張`);
    mine.forEach((c, i) => {
      check(c.id === `${CARD}-0${i + 1}`, `第 ${i + 1} 張卡的 id 要是 ${CARD}-0${i + 1}`); for (const k of ['title', 'category', 'tag', 'photo']) check(c[k], `${c.id} 沒有 ${k}`); check(c.reveal?.length && c.deep?.length, `${c.id} 要有 reveal、deep`);
      for (const k of [...c.reveal || [], ...c.deep || []]) check(k.startsWith('story:') ? stories.includes(k.slice(6)) : flags.has(k), `${c.id} 的條件 ${k} 不存在`);
      check(c.rumor && !c.rumor.includes(c.title), `${c.id} 的傳聞不能說出名字`); check(c.related?.length && c.related.every(r => known.has(r.id) && r.id !== c.id && r.why), `${c.id} 的 related 至少一張，要存在、要有 why`);
      check(c.found?.length && c.deepText?.length, `${c.id} 要有 found、deepText`); for (const s of [c.rumor, ...c.found || [], ...c.deepText || [], ...(c.related || []).map(r => r.why)]) check(width(s || '') <= 36, `${c.id} 這句太長：${s}`);
    });
    const { stamp = '', facts: list = [], fiction = '', sources = [] } = chapter.closing || {}; check(stamp.length >= 4 && stamp.length <= 6, `印章「${stamp}」要四到六個字`); check(list.length >= 2 && list.length <= 5, '卷宗的史實要二到五條'); check(/虛構|編的/.test(fiction), '卷宗的 fiction 要說哪些是編的'); check(sources.length, '卷宗沒有來源');
    for (const s of [...list, fiction]) check(width(s) <= 64, `卷宗這條太長：${s}`);
  });

  lineTest(l, '史實：網址、年份、尺寸都在 facts.json', check => {
    const { sources = {}, years = [], measures = [] } = exists(l.at('facts.json')) ? readJson(l.at('facts.json')) : {}, seen = new Map(), readme = exists(l.at('README.md')) ? fs.readFileSync(l.at('README.md'), 'utf8') : '';
    for (const [at, all] of [['卷宗', chapter.closing?.sources], ...(l.cards || []).map(c => [c.id, c.sources])]) for (const s of all || []) {
      check(s.title && s.publisher && 'date' in s && /^https?:\/\//.test(s.url || ''), `${at} 的來源要有 title、publisher、date、url`); check(s.url in sources, `${at} 的網址不在 facts.json：${s.url}`); check((sources[s.url] ?? '') === (s.date || ''), `${at} 的日期跟 facts.json 不同：${s.url}`);
      if (seen.has(s.url)) check(JSON.stringify(s) === JSON.stringify(seen.get(s.url)), `${at} 的來源寫法跟別處不同：${s.url}`); seen.set(s.url, s); check(readme.includes(s.url), `README.md 的史實表沒有這個網址：${s.url}`);
    }
    for (const u of fs.readFileSync(l.at('line.json'), 'utf8').match(/https?:[^"\s]+/g) || []) check(u in sources, `有不在 facts.json 的網址：${u}`);
    for (const [at, s] of texts({ chapters: l.chapters, npcs: l.npcs, places: l.places, cards: l.cards, activities: acts }, id)) {
      for (const y of s.match(/(?<!\d)(1[6789]|20)\d\d(?!\d)/g) || []) check(years.includes(+y), `${at} 的 ${y} 年不在 facts.json：${s}`); for (const [, y] of s.matchAll(/民國 ?(\d+) ?年/g)) check(years.includes(+y + 1911), `${at} 的民國 ${y} 年（${+y + 1911}）不在 facts.json：${s}`);
      for (const n of s.match(/[\d.,]+ (?:公[尺分里頃噸斤]|平方公尺|度)/g) || []) check(measures.includes(n), `${at} 的「${n}」不在 facts.json：${s}`); for (const why of problems(s)) check(false, `${at}：${why}：${s}`);
    }
  });
}

/** 手帳與卷宗會連出去的網站，政大自己的不用寫。多一個就要在 PR 說明寫出來，請負責人確認（docs/security.md 的外部連結） */
const SITES = ['arxiv.org', 'conservation.forest.gov.tw', 'fae.moa.gov.tw', 'heo.gov.taipei', 'kmweb.moa.gov.tw', 'news.pts.org.tw', 'taieol.tw', 'tcmb.culture.tw', 'wsdo.gov.taipei', 'www-ws.gov.taipei', 'www.cna.com.tw', 'www.forest.gov.tw', 'www.moa.gov.tw'];
test('來源只連到名單上的網站', () => {
  const links = [...cards, ...chapters.map(c => c.closing), ...written.flatMap(l => [...l.cards || [], ...(l.chapters || []).map(c => c.closing || {})])].flatMap(x => x.sources || []).map(s => s.url), odd = links.filter(u => { const { protocol, hostname } = new URL(u); return !/^https?:$/.test(protocol) || !(hostname.endsWith('.nccu.edu.tw') || SITES.includes(hostname)); });
  assert.deepEqual([...new Set(odd)], [], '新的網站先跟 E 說，加進 SITES');
});

test('支線之間：代號、地點、人物、玩法、卡片都不撞名', () => {
  const all = kind => [...{ places: Object.keys(places), activities: Object.keys(activities), cards: cards.map(c => c.id), npcs: npcs.map(n => n.id) }[kind], ...written.flatMap(l => (Array.isArray(l[kind]) ? l[kind].filter(x => !x.adopt).map(x => x.id) : Object.keys(l[kind] || {})))];
  for (const kind of ['places', 'activities', 'cards', 'npcs']) { const list = all(kind); assert.deepEqual(list.filter((x, i) => list.indexOf(x) !== i), [], `${kind} 重複`); }
});
