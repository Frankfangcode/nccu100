/**
 * 桌上玩法（證據板、舊地圖、年代軸、寄語、配對、拼圖、分類、選一個）的演算法、地圖方位與內容檢查，不開瀏覽器。
 * 真的按不按得完、好不好看，在 scripts/culture-smoke.mjs。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { facing, movedTo, placed, scattered, swapped, tornPieces, wanted } from '../src/ui/culture/desk-order.js';
import * as ART from '../src/ui/culture/desk-art.js';

const read = name => JSON.parse(readFileSync(new URL(`../src/content/${name}.json`, import.meta.url), 'utf8'));
const { activities } = read('culture-play-desk'), EXHIBIT = read('culture-play-exhibit');
/** 「場景#取景」的寫法 */
const PHOTO = /^[a-z0-9-]+#[a-z0-9-]+$/;
const permutations = list => (list.length < 2 ? [list] : list.flatMap((x, i) => permutations([...list.slice(0, i), ...list.slice(i + 1)]).map(rest => [x, ...rest])));

test('年代軸回饋：六張以內的每一種排法，照線索一次換一張，打勾只會變多，而且一定排得好', () => {
  for (const n of [1, 2, 3, 4, 5, 6]) {
    const answer = [...'abcdef'].slice(0, n);
    for (const order of permutations(answer)) {
      let now = order, steps = 0;
      while (placed(now, answer).length < n) {
        const card = wanted(now, answer), slot = answer.indexOf(card), before = placed(now, answer);
        assert.notEqual(now[slot], card); assert.ok(answer.slice(0, slot).every((x, i) => now[i] === x), `${now} 的線索不是最早放錯的那一格`);
        now = swapped(now, card, now[slot]); steps++;
        assert.ok(before.every(x => placed(now, answer).includes(x)) && placed(now, answer).includes(card), `${order} 照線索換，把放對的弄丟了`);
      }
      assert.deepEqual(now, answer); assert.equal(wanted(now, answer), undefined); assert.ok(steps <= Math.max(0, n - 1), `${order} 要換 ${steps} 次`);
    }
  }
});
test('交換與插入都不會弄丟卡片', () => {
  assert.deepEqual(swapped(['a', 'b', 'c', 'd'], 'a', 'c'), ['c', 'b', 'a', 'd']); assert.deepEqual(movedTo(['a', 'b', 'c', 'd'], 'a', 2), ['b', 'c', 'a', 'd']);
  assert.deepEqual(movedTo(['a', 'b', 'c'], 'a', -1), ['a', 'b', 'c']); assert.deepEqual(movedTo(['a', 'b', 'c'], 'a', 9), ['b', 'c', 'a']);
});

test('年代軸內容：一開始是亂的、卡片不寫年份、每張都有線索與提示、年份由早到晚', () => {
  for (const id of ['plaque-timeline', 'memorial-timeline']) {
    const { answer, start, cards, gap } = activities[id];
    assert.deepEqual([...start].sort(), [...answer].sort()); assert.equal(placed(start, answer).length, 0, `${id} 一開始就有放對的`);
    const when = answer.map(k => { const c = cards[k]; assert.ok(c.title && c.clue && c.nudge && c.year, `${id}/${k} 缺東西`); assert.doesNotMatch(c.title + c.clue, /\d/, `${id}/${k} 先把年份說出來了`); assert.ok(c.paper || PHOTO.test(c.photo), `${k} 沒有圖`); const [m = 0, d = 0] = (c.day || '').match(/\d+/g) || []; return parseInt(c.year) * 10000 + m * 100 + +d; });
    assert.ok(when.every((w, i) => !i || when[i - 1] <= w), `${id} 的年份沒有由早到晚`);
    if (gap) { assert.equal(gap.to, parseInt(cards[answer.at(-1)].year)); assert.ok(gap.lines[0].at === gap.from && gap.lines.every((l, i) => !i || gap.lines[i - 1].at < l.at)); assert.match(gap.arrive, new RegExp(`${gap.to - gap.from}`)); }
  }
  assert.equal(activities['memorial-timeline'].tone, 'quiet');
});

test('證據板：每一張都有要找的地方，點得到的位置都在圖上，每一種選錯都有理由', () => {
  const { items, answer, wrong } = activities['garden-evidence'];
  assert.ok(answer.every(id => items.some(i => i.id === id)));
  for (const item of items) {
    assert.ok(item.spots.some(s => s.find) && item.note && item.ask, item.id); assert.ok(item.spots.every(s => s.say));
    if (!answer.includes(item.id)) assert.ok(wrong[item.id], `${item.id} 選錯沒有說明`);
    if (item.spots[0].text) continue;
    assert.ok(item.miss); assert.ok(ART.docArt(item.doc), `${item.id} 沒有圖`);
    for (const s of item.spots) {
      assert.ok(s.tag && s.look); assert.ok(!s.look.includes(s.tag), `${item.id}/${s.id} 的報讀文字直接說出答案`);
      for (const [x, y, w, h] of Array.isArray(s.at[0]) ? s.at : [s.at]) assert.ok(x >= 0 && y >= 0 && x + w <= 100.1 && y + h <= 100.1 && w > 4 && h > 4, `${item.id}/${s.id} 超出圖外`);
    }
  }
});

/* ---------- 舊地圖：遊戲座標 x 越大越西、z 越小越南；地圖北方在上、東方在右 ---------- */
const WORLD = { 正門: [0, 12], 四維堂: [0, -87], 行政大樓: [45, -90], 圖書館: [-46, -110], 法學院: [-118.5, -100], 井塘樓: [-193, -112.5], 操場: [80, -126] };   // 抄自各建築 index.js 的 map（井塘樓在 law-education-route）
const cross = (a, b, c, d) => { const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], k = r[0] * s[1] - r[1] * s[0], t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / k, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / k; return t >= 0 && t < 1 && u >= 0 && u < 1 ? [a[0] + r[0] * t, a[1] + r[1] * t] : null; };
const crossings = (p, q) => p.slice(1).flatMap((b, i) => q.slice(1).map((d, j) => cross(p[i], b, q[j], d))).filter(Boolean);
const away = ([x, y], line) => Math.min(...line.slice(1).map(([bx, by], i) => { const [ax, ay] = line[i], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - ax - dx * t, y - ay - dy * t); }));
const inside = ([x, y], poly) => poly.reduce((odd, [ax, ay], i) => { const [bx, by] = poly[(i + 1) % poly.length]; return (ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax ? !odd : odd; }, false);

test('舊地圖：建築的東西南北跟遊戲一致', () => {
  const names = Object.keys(WORLD); assert.deepEqual(Object.keys(ART.PLACES).sort(), names.sort());
  for (const a of names) for (const b of names) {
    const [ax, az] = WORLD[a], [bx, bz] = WORLD[b], [px, py] = ART.PLACES[a], [qx, qy] = ART.PLACES[b];
    if (ax - bx > 20) assert.ok(px < qx, `${a} 要在 ${b} 的西邊（左邊）`);
    if (az - bz > 20) assert.ok(py < qy, `${a} 要在 ${b} 的北邊（上面）`);
  }
});
test('舊地圖：橋的位置推得出來，每個錯的問號理由都成立', () => {
  const { zones, answer, years } = activities['bridge-map'], at = ART.ZONES, hit = crossings(ART.RIVER_OLD, ART.ROAD);
  assert.deepEqual(zones.map(z => z.id).sort(), Object.keys(at).sort()); assert.deepEqual(years.map(y => y.id), ['1974', '1988', 'now']);
  assert.equal(hit.length, 1, '1974 年的河只跟路交會一次'); assert.ok(Math.hypot(hit[0][0] - at[answer][0], hit[0][1] - at[answer][1]) < 6, '正確的問號就在河與路交會的地方');
  assert.equal(crossings(ART.RIVER_NOW, ART.ROAD).length, 0, '河拉直之後，路不用再過河');
  const loop = ART.RIVER_OLD.slice(0, ART.RIVER_OLD.findIndex(([x]) => x === 206) + 1);
  assert.ok(inside(at.jingtang, loop), '井塘樓在對岸'); for (const id of ['gate', 'track']) assert.ok(!inside(at[id], loop) && away(at[id], ART.RIVER_OLD) > 40, `${id} 旁邊沒有河`);
  assert.ok(away(at.creek, ART.RIVER_NOW) < 8 && away(at.creek, ART.RIVER_OLD) > 40, '今天的溪邊，1974 年沒有水');
  for (const z of zones) assert.equal(!z.say, z.id === answer, `${z.id} 的理由`);
  // 最窄的手機上地圖寬 304 px：問號 46 px，不能疊在一起
  const all = Object.values(at); for (const a of all) for (const b of all) if (a !== b) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) * 304 / 360 > 48);
});

test('寄語：四句短話，都有圖', () => {
  const { options, steps } = activities.message; assert.equal(options.length, 4); assert.equal(steps.length, 4);
  for (const o of options) { assert.ok(o.text.length <= 30, `太長：${o.text}`); assert.match(o.photo, PHOTO); }
});
test('插圖字串沒有算錯的數字', () => {
  const all = [...['blueprint', 'yearbook', 'voice', 'decide', 'coffee', 'maps'].map(ART.docArt), ART.mapNow(), ART.mapOld(), ART.mapStraight(), ART.stampFrame(), ART.postmarkArt(), ART.wallArt()];
  for (const s of all) { assert.match(s, /^<svg [\s\S]*<\/svg>$/); assert.doesNotMatch(s, /undefined|NaN|null/); assert.equal((s.match(/<g[ >]/g) || []).length, (s.match(/<\/g>/g) || []).length); }
  assert.equal(ART.docArt('沒有這張'), '');
});
test('卷宗、圖鑑、海報的配圖：每一條史實都對得到，寫法都看得懂', () => {
  const { chapters } = read('culture-quests'), { cards } = read('culture-cards'), rules = EXHIBIT.casefile.pictures.map(([text, ref]) => [new RegExp(text), ref]);
  const known = ref => (Array.isArray(ref) ? ref.every(known) : ref.startsWith('doc:') ? !!ART.docArt(ref.slice(4)) : PHOTO.test(ref));
  for (const [text, ref] of EXHIBIT.casefile.pictures) assert.ok(known(ref), text);
  for (const ref of [...Object.values(EXHIBIT.casefile.photo), ...EXHIBIT.activities.exhibit.covers.flatMap(c => c.photos)]) assert.ok(known(ref), ref);
  for (const c of chapters) for (const [i, fact] of c.closing.facts.entries()) assert.ok(c.closing.photos?.[i] || rules.some(([re]) => re.test(fact)), `配不到圖：${fact}`);
  for (const c of cards) assert.match(c.photo || EXHIBIT.cardPhotos[c.id] || '', PHOTO, c.id);
});

/* ---------- 新玩法 ---------- */
test('打散：每次都一樣、一張不少、沒有一張留在原位', () => {
  for (let n = 2; n < 10; n++) for (const seed of ['a', 'life-1', '木柵', 'x9']) {
    const list = Array.from({ length: n }, (_, i) => i), out = scattered(list, seed);
    assert.deepEqual(scattered(list, seed), out); assert.deepEqual([...out].sort(), list); assert.ok(out.every((x, i) => x !== i), `${n} 張 ${seed}：${out}`);
  }
  assert.deepEqual(scattered(['a'], 1), ['a']);
});
test('配對：不管作者照什麼順序寫，一打開都沒有哪一張剛好在答案旁邊', () => {
  for (const right of permutations(['w', 'x', 'y', 'z'])) for (const extra of [[], ['q']]) {
    const left = ['a', 'b', 'c', 'd'], answer = { a: 'w', b: 'x', c: 'y', d: 'z' }, out = facing(left, [...right, ...extra], answer);
    assert.deepEqual([...out].sort(), [...right, ...extra].sort()); assert.ok(left.every((l, i) => out[i] !== answer[l]), out.join());
  }
  assert.deepEqual(facing(['a', 'b'], ['x', 'w'], { a: 'w', b: 'x' }), ['x', 'w'], '本來就錯開的照作者的順序');
});
test('拼圖：每一塊都用同一條撕邊接起來，加起來剛好是整張照片', () => {
  const area = p => Math.abs(p.reduce((sum, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return sum + x * v - u * y; }, 0) / 2);
  for (const [c, r] of [[2, 2], [3, 2], [3, 3]]) {
    const all = tornPieces(c, r, 'siwei#card'), seen = new Map(); assert.equal(all.length, c * r); assert.deepEqual(tornPieces(c, r, 'siwei#card'), all);
    assert.ok(Math.abs(all.reduce((s, p) => s + area(p), 0) - c * r) < 1e-9, '有縫或重疊');
    for (const p of all) p.forEach((a, i) => { const b = p[(i + 1) % p.length], key = [a, b].map(q => q.join()).sort().join('|'); seen.set(key, (seen.get(key) || 0) + 1); });
    for (const [key, n] of seen) { const [a, b] = key.split('|').map(q => q.split(',').map(Number)), rim = (a[0] === b[0] && (a[0] === 0 || a[0] === c)) || (a[1] === b[1] && (a[1] === 0 || a[1] === r)); assert.equal(n, rim ? 1 : 2, key); }
  }
});
