/** 遠看版：檔案格式、三張地圖的對位、不伸進玩家走得到的地方、下載失敗保留原本的背景。 */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
import { UNIT, crownMesh, decode, encode, join, readHead } from '../src/world/far/format.js';
import { CORRIDOR_SIGN, DORM_BLOCKS, FRAME, PLACE, ROOMS, allowed, dormBlock, downhillWalk, mapOf, toSource, toViewer } from '../src/world/far/placement.js';
import { createFarView } from '../src/world/far/view.js';
import { DUXIAN } from '../src/world/layout.js';
import { ROADS, STATUE } from '../src/world/buildings/uphill-teaching/layout.js';
import { heightAt as teachH, along, validateWalk } from '../src/world/buildings/uphill-teaching/terrain.js';
import { ANCHORS } from '../src/world/buildings/uphill-campus/layout.js';
import { heightAt as dormH } from '../src/world/buildings/uphill-campus/terrain.js';
import { contents, stale } from './far/stamp.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), MAPS = ['downhill', 'teaching', 'dorm'], near = (a, b, d, why) => assert.ok(Math.hypot(...a.map((v, i) => v - b[i])) <= d, `${why}：${a.map(v => v.toFixed(1))} 對 ${b.map(v => v.toFixed(1))}`);

/* ---------- 格式 ---------- */
const sample = () => ({ map: 'teaching', palette: ['#102030', '#8fb0c4', '#ffffff'], leaf: ['#4c8748', '#d9673a'],
  solids: [{ to: ['dorm'], pos: [0, 0, 0, 4, 0, 0, 0, 3, 0], col: [0, 0, 0], idx: [2, 0, 1] }, { to: ['downhill', 'dorm'], pos: [-900, 10, 5, -896, 10, 5, 900, 13.5, 5, 0, 0, 1], col: [1, 1, 1, 2], idx: [0, 1, 2, 2, 1, 3] }],
  lands: [{ to: ['downhill'], pos: [0, 0, 0, 0, 1, 8, 8, 0, 0], nor: [0, 1, 0, 0.6, 0.8, 0, 0, 1, 0], col: [1, 2, 3, 200, 100, 0, 255, 255, 255], idx: [0, 1, 2] }],
  crowns: [{ to: ['downhill'], list: [[10, 2, -30, 2, 4, 1, 0], [-5, 3, 8, 1.5, 3, 0, 2]] }] });
test('寫進去再讀出來：位置、顏色、法線、面都一樣，只拿到給自己看的那幾份', () => {
  const bytes = encode(sample()), a = decode(bytes, 'dorm'), b = decode(bytes, 'downhill'); assert.equal(readHead(bytes).head.map, 'teaching');
  const at = (m, k) => { const i = m.index[k] * 4; return [m.position[i] * UNIT, m.position[i + 1] * UNIT, m.position[i + 2] * UNIT]; };
  assert.equal(a.index.length, 9); assert.deepEqual([0, 1, 2].map(k => at(a, k)), [[0, 3, 0], [0, 0, 0], [4, 0, 0]]);
  assert.deepEqual(at(a, 5), [900, 13.5, 5], '跨過整張地圖的大差值也要對'); assert.deepEqual([...a.color.slice(a.index[0] * 4, a.index[0] * 4 + 4)], [16, 32, 48, 0]);
  assert.equal(a.color[a.index[3] * 4 + 3], 255, '玻璃色夜裡會亮'); assert.equal(a.color[a.index[8] * 4 + 3], 0);
  const tree = crownMesh([[10, 2, -30, 2, 4, 1, 0], [-5, 3, 8, 1.5, 3, 0, 2]]); assert.equal(b.index.length, 6 + 3 + tree.idx.length); assert.equal(b.trees, 2);
  const k = b.index[6 + 1] * 4; assert.deepEqual([...b.color.slice(k, k + 3)], [200, 100, 0]); assert.deepEqual([...b.normal.slice(k, k + 3)], [76, 102, 0]);
  assert.ok([...a.normal].every(v => v === 0), '硬的東西不存法線'); assert.ok(b.index.every(i => i < b.position.length / 4));
});
test('樹冠每一面都朝外，樹幹接到地面', () => {
  for (const trunk of [0, 2]) { const m = crownMesh([[3, 1, -4, 2, 4, 0, trunk]]), P = i => m.pos.slice(m.idx[i] * 3, m.idx[i] * 3 + 3); let low = 9;
    for (let i = 0; i < m.idx.length; i += 3) { const [a, b, c] = [P(i), P(i + 1), P(i + 2)], u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], mid = [0, 1, 2].map(k => (a[k] + b[k] + c[k]) / 3), core = i >= 60 ? [3, mid[1], -4] : [3, 2.9, -4]; assert.ok(n.reduce((s, v, k) => s + v * (mid[k] - core[k]), 0) > 0, `第 ${i / 3} 面`); low = Math.min(low, a[1], b[1], c[1]); }
    assert.ok(Math.abs(low - (1 - trunk)) < 1e-6); }
});
test('兩張地圖併成一個網格：位置搬到看的人的座標，法線跟著轉', () => {
  const data = decode(encode(sample()), 'downhill'), r = join([{ data, at: [10, 1, -5], turn: 0 }, { data, at: [100, -2, 50], turn: Math.PI }]), n = data.position.length, at = (a, i) => [a[i] * UNIT, a[i + 1] * UNIT, a[i + 2] * UNIT];
  for (const i of [0, 4, n - 4]) { const [x, y, z] = at(data.position, i); assert.deepEqual(at(r.position, i), [x + 10, y + 1, z - 5]); assert.deepEqual(at(r.position, n + i), [100 - x, y - 2, 50 - z]); assert.equal(r.normal[n + i] + data.normal[i], 0); }
  assert.equal(r.index.length, data.index.length * 2); assert.equal(r.index[data.index.length], data.index[0] + n / 4);
});
test('檔案不完整或版本不對就丟例外，不會畫出亂七八糟的東西', () => {
  const bytes = encode(sample()); assert.throws(() => decode(bytes.slice(0, bytes.length - 9), 'downhill')); assert.throws(() => decode(bytes.slice(0, 20), 'downhill'));
  assert.throws(() => encode({ ...sample(), lands: [], crowns: [], solids: [{ to: ['dorm'], pos: [2000, 0, 0, 0, 0, 0, 0, 1, 0], col: [0, 0, 0], idx: [0, 1, 2] }] }), /範圍/);
});

/* ---------- 對位 ---------- */
test('換過去再換回來是同一點', () => { for (const v of MAPS) for (const s of Object.keys(PLACE[v])) near(toSource(v, s, toViewer(v, s, [31, 4, -77])), [31, 4, -77], 1e-9, `${v} ${s}`); });
test('三張地圖對得起來：渡賢橋、蔣公銅像、經過第三張地圖轉一圈', () => {
  const main = along(ROADS.find(r => r.id === '環山一道'), 1)[0]; near(toViewer('downhill', 'teaching', [main.x, main.y, main.z]), [DUXIAN.x, 2.4, DUXIAN.z1], 1.6, '從山下過橋，橋南端接上環山一道');
  const deck = along(ROADS.find(r => r.id === '渡賢橋'), 1)[0], d = toViewer('teaching', 'downhill', [DUXIAN.x, 2.4, DUXIAN.z0]); near([d[0], d[2]], [deck.x, deck.z], 8, '從教學區回頭，橋北端接上沿溪道路');
  const s = ANCHORS['蔣公銅像'], p = toViewer('teaching', 'dorm', [s.x, dormH(s.x, s.z), s.z]); near([p[0], p[2]], [-STATUE.x, -STATUE.z], 6, '兩張地圖的銅像');
  near(toViewer('downhill', 'dorm', [10, 12, -20]), toViewer('downhill', 'teaching', toViewer('teaching', 'dorm', [10, 12, -20])), 0.01, '宿舍區直接到山下，和經過教學區一樣');
  assert.equal(mapOf(null), 'downhill'); assert.equal(mapOf('uphill-campus'), 'dorm'); assert.equal(mapOf('siwei-hall'), null); assert.deepEqual(Object.keys(ROOMS), MAPS);
});
test('風雨走廊的掛牌位置跟教學區的模型一樣', () => {
  const pts = along(ROADS.find(r => r.id === '環山一道'), 0.5), i = pts.findIndex(p => p.s >= 2.4), a = pts[i - 1], b = pts[i], t = (2.4 - a.s) / (b.s - a.s), k = q => a[q] + (b[q] - a[q]) * t, l = Math.hypot(k('tx'), k('tz')), tx = k('tx') / l, tz = k('tz') / l;
  near(CORRIDOR_SIGN.at, [k('x') + tz * 5.7 - tx * 0.22, k('y') + 2.47, k('z') - tx * 5.7 - tz * 0.22], 0.05, '掛牌'); assert.ok(Math.abs(CORRIDOR_SIGN.yaw - Math.atan2(-tx, -tz)) < 0.01);
});
test('走得到的範圍：橋上、河濱、教學區的路都算，宿舍樓的位置沒有壓到教學區的路', () => {
  assert.ok(downhillWalk(88, -205) && downhillWalk(0, -60) && downhillWalk(190, -200)); assert.ok(!downhillWalk(88, -216) && !downhillWalk(60, -230)); assert.ok(!allowed('teaching', 0, 0) && allowed('teaching', 0, 160) && !allowed('dorm', 100, -90));
  for (const b of DORM_BLOCKS) for (let x = b.box[0] - 4; x <= b.box[1] + 4; x += 2) for (let z = b.box[2] - 4; z <= b.box[3] + 4; z += 2) { const [tx, , tz] = toViewer('teaching', 'dorm', [x, 0, z]); assert.ok(!validateWalk({ x: tx, z: tz }), `${b.id} 壓到教學區 (${tx}, ${tz})`); }
  assert.equal(dormBlock(80, -30).id, '自強十舍');
});

/* ---------- 真的檔案 ---------- */
const files = Object.fromEntries(MAPS.map(m => { const f = path.join(root, 'public/far', m + '.bin'); return [m, { size: fs.statSync(f).size, bytes: new Uint8Array(zlib.gunzipSync(fs.readFileSync(f))) }]; }));
test('下載量：教學區、山下 350 KB 以內，宿舍區 200 KB 以內', () => { for (const [m, max] of [['downhill', 350], ['teaching', 350], ['dorm', 200]]) assert.ok(files[m].size <= max * 1024, `${m} ${(files[m].size / 1024).toFixed(0)} KB`); });
test('每張地圖看到的三角形有上限', () => { for (const [v, max] of [['downhill', 90000], ['teaching', 90000], ['dorm', 75000]]) { const n = Object.keys(PLACE[v]).reduce((s, m) => s + decode(files[m].bytes, v).index.length / 3, 0), lite = Object.keys(PLACE[v]).reduce((s, m) => s + decode(files[m].bytes, v, { lite: true }).index.length / 3, 0); assert.ok(n > 15000 && n < max, `${v} ${n}`); assert.ok(lite < n, '手機版比較省'); } });
test('不伸進走得到的範圍：框內只能有藏在地面底下的地形', () => {
  const own = { downhill: () => 0, teaching: teachH, dorm: dormH };
  for (const v of MAPS) for (const m of Object.keys(PLACE[v])) {
    const g = decode(files[m].bytes, v); let bad = 0, worst = '';
    for (let i = 0; i < g.position.length; i += 4) { const [x, y, z] = toViewer(v, m, [g.position[i] * UNIT, g.position[i + 1] * UNIT, g.position[i + 2] * UNIT]);
      if (allowed(v, x, z) || y < own[v](x, z) - 0.25) continue; const f = FRAME[v], edge = f ? Math.min(x - f.x0, f.x1 - x, z - f.z0, f.z1 - z) : 0; if (f && edge < 4) continue;   // 樹冠的寬度、接橋的疊接
      if (v === 'downhill' && !downhillWalk(x, z - 4.5)) continue;   // 樹冠伸到溪面上
      if (v === 'teaching' && Math.hypot(x + 112, z - 148) < 5.2) continue;   // 渡賢橋北端的接縫，還沒走到就換地圖了
      bad++; worst ||= `${m} (${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)})`; }
    assert.equal(bad, 0, `從${v}看：${worst} 等 ${bad} 點`);
  }
});

/* ---------- 流程 ---------- */
function fake({ fail = () => false } = {}) { const log = [], view = createFarView({ needs: { downhill: ['teaching', 'dorm'], teaching: ['downhill', 'dorm'] }, fetchMap: async m => { log.push('載 ' + m); if (fail(m)) throw new Error('斷線'); return m; }, make: (v, f, live) => { log.push(`換 ${v} ${Object.keys(f)} ${live}`); return { v }; }, refill: v => log.push('補 ' + v), release: v => log.push('放 ' + v), warn: v => log.push('沿用 ' + v) }); return { log, view }; }
const tick = () => new Promise(r => setTimeout(r, 5));
test('下載失敗：一個檔案沒到就完全不動原本的背景，之後再進來會重試', async () => {
  let broken = true; const { log, view } = fake({ fail: m => broken && m === 'dorm' }); view.enter('teaching'); await tick(); assert.deepEqual(log, ['載 downhill', '載 dorm', '沿用 teaching']); assert.ok(!log.some(l => l.startsWith('換'))); assert.deepEqual(view.stats().ready, []);
  broken = false; view.enter(null); view.enter('teaching'); await tick(); assert.deepEqual(log.slice(3), ['載 dorm', '換 teaching downhill,dorm true'], '成功的那個不用再下載');
});
test('山下先不載；離開放掉、回來補上，檔案只下載一次', async () => {
  const { log, view } = fake(); view.enter('downhill', { wait: true }); await tick(); assert.deepEqual(log, []); await view.show('downhill'); view.enter('teaching'); await tick(); view.enter(null); view.enter('teaching');
  assert.deepEqual(log, ['載 teaching', '載 dorm', '換 downhill teaching,dorm true', '放 downhill', '載 downhill', '換 teaching downhill,dorm true', '放 teaching', '補 teaching']);
});
test('還沒載完就走開：換好之後馬上放掉，不佔記憶體', async () => { const { log, view } = fake(); view.enter('teaching'); view.enter(null); await tick(); assert.deepEqual(log.slice(-2), ['換 teaching downhill,dorm false', '放 teaching']); });
test('下載網址上的版本號跟檔案內容一致（.bin 和 stamp.json 要一起提交）', () => { assert.deepEqual(JSON.parse(fs.readFileSync(new URL('../src/world/far/stamp.json', import.meta.url), 'utf8')).file, contents(root)); });
test('遠看版是照現在的模型做的（只提醒，不算失敗）', t => { const old = stale(root); if (old?.length) t.diagnostic(`遠看版該重跑了：${old.join('、')}（npm run far）`); assert.ok(old, 'src/world/far/stamp.json 不見了，請跑 npm run far'); });
