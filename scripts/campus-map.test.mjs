/**
 * 校園地圖（src/ui/map）不用開瀏覽器就能驗的部分：公尺和像素的換算、地名不重疊、地點資料、小地圖沒變就不重畫。
 * 地點和圖由 scripts/map-shots.mjs 產生；每個門口在遊戲裡真的走得到，由 scripts/map-smoke.mjs 和 map-shots 的 --check 驗證。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { stage } from './lib/culture-harness.mjs';
import { MAP_BOUNDS } from '../src/world/layout.js';
import { nameSpots, overlaps, placeLabels, turned } from '../src/ui/map/labels.js';
import { crop, pinOn, toAngle, toWorld, toX, toY } from '../src/ui/map/project.js';

const file = path => new URL(`../${path}`, import.meta.url), json = path => JSON.parse(fs.readFileSync(file(path), 'utf8'));
const SHOTS = json('src/ui/map/shots.json'), PLACES = json('src/ui/map/places.json'), IDS = Object.keys(SHOTS), near = (a, b, d, note) => assert.ok(Math.abs(a - b) <= d, `${note}：${a} 和 ${b}`);

test('四張圖都有：檔案在、檔名帶內容代碼、大小在預算內', () => {
  assert.deepEqual(IDS, ['campus', 'uphill-teaching', 'uphill-campus', 'dah-hsian']); const total = { big: 0, mini: 0 };
  for (const id of IDS) for (const [kind, shot, limit] of [['big', SHOTS[id], id === 'campus' ? 600 : 250], ['mini', SHOTS[id].mini, 90]]) {
    const [name, v] = shot.file.split('?v='); assert.match(v, /^[0-9a-f]{8}$/); const kb = fs.statSync(file(`public/maps/${name}`)).size / 1024; total[kind] += kb; assert.ok(kb <= limit + 1, `${name} 有 ${kb.toFixed(0)} KB，上限 ${limit}`);
    const head = fs.readFileSync(file(`public/maps/${name}`)).subarray(0, 12).toString('latin1'); assert.match(head, /^RIFF[\s\S]{4}WEBP$/, `${name} 不是 WebP`);
  }
  assert.ok(total.big < 1300 && total.mini < 200, JSON.stringify(total));
});

test('換算：北方在上、左右沒有顛倒，換過去再換回來一樣', () => {
  for (const id of IDS) {
    const m = SHOTS[id], north = id === 'uphill-campus' ? -1 : 1;   // 宿舍區的座標南北相反
    assert.ok(Math.sign(m.z[0]) === -north && Math.sign(m.x[0]) === -north && m.y < 0, `${id} 的方向`); near(toAngle(m, 0, north), -Math.PI / 2, 1e-9, `${id} 往北是畫面上方`);
    for (const [x, z] of [[0, 0], [31, -44], [-20.5, 17]]) { const p = toWorld(m, toX(m, x), toY(m, z)); near(p.x, x, 1e-6, 'x'); near(p.z, z, 1e-6, 'z'); }
    // 小地圖是正上方看的比例，兩個方向一公尺一樣長；跟大圖指的是同一個地方
    near(Math.abs(m.mini.x[0]), Math.abs(m.mini.z[0]), 0.01, `${id} 小地圖的比例`); near(toX(m.mini, 12) / m.mini.W, toX(m, 12) / m.W, 1e-3, '左右對得上'); near(toY(m.mini, -8) / m.mini.H, toY(m, -8) / m.H, 1e-3, '上下對得上');
  }
  const c = SHOTS.campus; near(c.x[0] * (MAP_BOUNDS.x0 - MAP_BOUNDS.x1), c.W, 1, '山下的寬度就是整個校園'); assert.ok(toY(c, 10) < toY(c, -87), '校門在四維堂上面'); assert.ok(toX(c, 80) < toX(c, -46), '田徑場在圖書館左邊');
});
test('山坡上點一下：找到視線先碰到的那一面', () => {
  const m = SHOTS['uphill-teaching'], hill = (x, z) => Math.max(0, 30 - z * 0.3 + Math.sin(x / 9) * 2);
  for (let k = 0; k < 60; k++) { const x = -90 + k * 3, z = -60 + (k * 37) % 120, p = toWorld(m, toX(m, x), toY(m, z, hill(x, z)), hill); near(p.x, x, 1e-6, 'x'); near(p.z, z, 0.2, `第 ${k} 點`); }
});

test('地點資料：代號不重複、門口在範圍裡、點得到的範圍在圖上、從校門走得到', () => {
  const bounds = { campus: MAP_BOUNDS }; let count = 0;
  for (const id of IDS) {
    const { places } = PLACES[id], { W, H } = SHOTS[id]; assert.equal(new Set(places.map(p => p.id)).size, places.length, `${id} 有重複的代號`); assert.ok(places.filter(p => p.r === 1).length >= 2);
    for (const p of places) {
      const [a, b, c, d] = p.box, note = `${id} ${p.n}`; count++; assert.ok(p.n.trim() && [1, 2, 3].includes(p.r), note); assert.ok(a < c && b < d && a > -40 && c < W + 40 && b > -60 && d < H + 40, `${note} 的範圍 ${p.box}`);
      const x = toX(SHOTS[id], p.d[0]), y = toY(SHOTS[id], p.d[1], p.y); assert.ok(x > 0 && x < W && y > 0 && y < H, `${note} 的門口不在圖上`);
      if (id === 'dah-hsian') assert.equal(p.walk, undefined, '達賢有好幾層樓，不算路'); else assert.ok(p.walk > 0 && p.walk < 600, `${note} 走過去 ${p.walk} 公尺`);
      if (bounds[id]) { const B = bounds[id]; assert.ok(p.d[0] > B.x0 && p.d[0] < B.x1 && p.d[1] > B.z1 && p.d[1] < B.z0, note); }
      if (/^\S+-(hall|building|school)$|^(library|gym|track|zonghe)$/.test(p.id) && id === 'campus' && p.id !== 'info-building') assert.ok(fs.existsSync(file(`src/world/buildings/${p.id}/index.js`)), `${p.id} 要跟建築資料夾同名`);
    }
  }
  assert.ok(count >= 75, `只有 ${count} 個地點`);
  assert.deepEqual(fs.readFileSync(file('src/ui/map/places.json'), 'utf8').match(/故事|寶藏|水晶/g), null, '地點資料不能透露校園故事的位置');
});

/** 字的大小照樣式表估：第一級 16.5，其他 13，一個字一格寬 */
const item = t => { const size = t.r === 1 ? 16.5 : 13, [w, h] = turned([...t.n].reduce((s, c) => s + (c.charCodeAt(0) < 256 ? 0.62 : 1), 0) * size, size * 1.25, t.deg); return { ...t, w, h }; };
test('地名不重疊：四張圖、電腦和手機、從最小放到最大，也不壓到圖釘；重要的優先', () => {
  for (const id of IDS) for (const [W, H] of [[1280, 720], [390, 844], [844, 390], [350, 520]]) {
    const shot = SHOTS[id], min = Math.max(W / shot.W, H / shot.H), items = nameSpots(PLACES[id]).map(item); let shown = 0;
    for (const zoom of [1, 1.3, 1.6, 2.2, 3.2]) {
      const s = min * zoom, taken = [[0, 0], [31, -44], [-46, -93]].map(([x, z]) => [toX(shot, x) * s - 13, toY(shot, z) * s - 32, toX(shot, x) * s + 13, toY(shot, z) * s + 4]);
      const put = placeLabels(items, { s, min, taken }), boxes = items.flatMap((t, i) => (put[i] === null ? [] : [[t.x * s - t.w / 2, t.y * s + put[i] - t.h / 2, t.x * s + t.w / 2, t.y * s + put[i] + t.h / 2, t.n]]));
      for (let i = 0; i < boxes.length; i++) { for (let j = 0; j < i; j++) assert.ok(!overlaps(boxes[i], boxes[j]), `${id} ${W}×${H} 放大 ${zoom}：${boxes[i][4]} 疊到 ${boxes[j][4]}`); for (const t of taken) assert.ok(!overlaps(boxes[i], t), `${boxes[i][4]} 壓到圖釘`); }
      const big = items.filter((t, i) => t.r === 1 && put[i] !== null).length; if (zoom >= 1.6) assert.ok(big >= items.filter(t => t.r === 1).length * 0.7, `${id} ${W}×${H} 放大 ${zoom} 只剩 ${big} 個重要的名字`);
      if (zoom === 1) assert.ok(!items.some((t, i) => t.r === 3 && put[i] !== null), '沒放大之前不放第三級'); assert.ok(boxes.length >= shown * 0.8, '放大之後不會反而變少很多'); shown = Math.max(shown, boxes.length);
    }
  }
});
test('正在選的一定看得到；放不下就在自己那棟樓裡挪一下', () => {
  const pinned = [[90, 90, 110, 110]], hall = { x: 100, y: 100, w: 50, h: 20, r: 1, tall: 100 };
  assert.equal(placeLabels([hall], { s: 1, min: 1 })[0], 0); assert.equal(Math.abs(placeLabels([hall], { s: 1, min: 1, taken: pinned })[0]), 28); assert.equal(placeLabels([{ ...hall, tall: 0 }], { s: 1, min: 1, taken: pinned })[0], null);
  assert.equal(placeLabels([{ ...hall, tall: 0, r: 3, keep: true }], { s: 1, min: 1, taken: pinned })[0], 0);
});

test('小地圖的標記：在範圍裡畫在原位，太遠就貼在邊緣指方向', () => {
  const { mini } = SHOTS.campus, me = { x: 10, z: -50 }; let p = pinOn(mini, me, { x: 10, z: -32 }, 36, 100); near(p.x, 0, 1e-9, '正北'); near(p.y, -50, 1e-9, '一半的距離'); assert.equal(p.out, false);
  p = pinOn(mini, me, { x: 210, z: -50 }, 36, 100); assert.deepEqual([Math.round(p.x), Math.round(p.y) || 0, p.out], [-100, 0, true], '西邊在左邊'); near(Math.abs(p.angle), Math.PI, 1e-9, '朝左');
  p = pinOn(SHOTS['uphill-campus'].mini, { x: 0, z: 0 }, { x: 200, z: 0 }, 36, 100); assert.ok(p.x === 100, '宿舍區的東邊在右邊'); const [, , w, h] = crop(mini, 0, 0, 36); near(w, h, 0.5, '裁一塊正方形');
});

stage({ '/src/world/registry.js': 'export const world = { mapShapes: [{ x: 0, z: 0, w: 10, d: 10 }] };' });
test('小地圖：站著不動就不重畫，走動、轉頭、目標變了、圖載好了才畫；圖沒來也不空白', async () => {
  const pics = []; globalThis.Image = class { constructor() { pics.push(this); } }; const { drawMiniMap, miniStats } = await import(new URL('../src/ui/map/mini.js', import.meta.url).href), ops = [], gradient = { addColorStop() {} };
  const g = new Proxy({ canvas: { width: 256 } }, { get: (t, k) => (k in t ? t[k] : k === 'createRadialGradient' ? () => gradient : (...a) => { ops.push([k, ...a]); }), set: (t, k, v) => { t[k] = v; return true; } });
  const o = { room: null, x: 0, z: 20, yaw: 0, face: 0, quest: null, own: null, area: null }, draw = () => { ops.length = 0; return drawMiniMap(g, o); }, count = name => ops.filter(op => op[0] === name).length;
  assert.equal(draw(), true); assert.equal(count('drawImage'), 0); assert.equal(count('strokeRect'), 1, '圖還沒來，先畫附近的房子'); assert.equal(pics.length, 1); assert.match(pics[0].src, /maps\/campus-mini\.webp\?v=/);
  for (let i = 0; i < 200; i++) assert.equal(draw(), false); assert.equal(ops.length, 0); assert.equal(miniStats.paints, 1); pics[0].onload(); assert.equal(draw(), true); assert.equal(count('drawImage'), 1); assert.equal(draw(), false);
  for (const change of [() => { o.x += 1; }, () => { o.yaw += 0.1; }, () => { o.face += 0.1; }, () => { o.quest = { x: 50, z: 50 }; }, () => { o.own = { x: 0, z: 0 }; }, () => { o.quest = null; }]) { change(); assert.equal(draw(), true); assert.equal(draw(), false); }
  o.room = 'uphill-campus'; draw(); assert.equal(pics.length, 2, '換到那張地圖才下載它的圖'); pics[1].onerror(); assert.equal(draw(), false, '載不到就先用替代的，不會一直重試'); assert.equal(pics.length, 2); o.room = 'siwei-hall'; assert.equal(draw(), null, '真正的室內沒有地圖');
});
