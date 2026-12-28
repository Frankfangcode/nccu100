/** 道路網與樹木：路線相連、坡度連續、每棟宿舍走得到，樹不擋路而且是綠的。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { registerHooks } from 'node:module';
import { colliders, isPositionClear } from '../../../../core/collision.js';
import { ANCHORS, LAYOUT, LOBBY, R, SPAWN, STAIRS, STOP } from '../layout.js';
import { heightAt, pointInPoly, projectToPath } from '../terrain.js';
import { HALF, HAIRPIN, ROADS, WALKS, filletAt, pointOn, projectRoad, roadById, roadGap } from '../roads.js';
import { centreRuns } from '../road-model.js';
import { KEEP_OUT, SPECIES, createTrees, crownLumps, planting, viewLimit } from '../trees.js';
import { LAWN } from '../slopes.js';

/** 樓梯一階 0.3 公尺，是全區允許的最大踏階；再加 1 公分浮點餘裕。 */
const STEP = 0.31;
const inMap = (x, z, pad = 0) => x >= R.x0 + pad && x <= R.x1 - pad && z >= R.z0 + pad && z <= R.z1 - pad;

test('圖內沒有孤立路段：每條路與步道都接得到環山道', () => {
  const pieces = [...ROADS.map(r => ({ id: r.id, half: r.half, line: r.line })), ...WALKS.map(w => ({ id: w.id, half: w.width / 2, line: w.line }))];
  const touch = (a, b) => [a.line[0], a.line.at(-1)].some(e => inMap(e.x, e.z) && Math.sqrt(projectToPath(e.x, e.z, b.line.map(p => [p.x, p.z])).distance) <= b.half + 0.9);
  const seen = new Set(['ring']), queue = [pieces.find(p => p.id === 'ring')];
  while (queue.length) {
    const from = queue.pop();
    for (const p of pieces) if (!seen.has(p.id) && (touch(p, from) || touch(from, p))) { seen.add(p.id); queue.push(p); }
  }
  assert.deepEqual(pieces.filter(p => !seen.has(p.id)).map(p => p.id), [], '有路段沒接上路網');
  // 路的盡頭不是接到別的路，就是出圖或路底（安九路底接樓梯、十舍 C 區車道到門口、國際大樓旁接步道）。
  for (const [x, z] of [[69, 70], [-119, -20]]) assert.ok(roadGap(x, z) > 0, `（${x}，${z}）還留著一截孤立的路`);
});

test('每條路全線沒有斷差：每 0.25 公尺高低差中線不超過 6 公分、路邊不超過一階', () => {
  for (const road of ROADS) {
    const across = road.half - 0.6;
    for (const o of [-across, 0, across]) {
      let last = null;
      for (let s = 0; s <= road.length; s += 0.25) {
        const p = pointOn(road, s), x = p.x - p.uz * o, z = p.z + p.ux * o;
        if (!inMap(x, z, 0.5)) { last = null; continue; }
        const h = heightAt(x, z);
        if (last !== null) assert.ok(Math.abs(h - last) <= (o ? STEP : 0.06), `${road.id} 里程 ${s}（${x.toFixed(1)}，${z.toFixed(1)}）高低差 ${(h - last).toFixed(3)}`);
        last = h;
      }
    }
  }
  // 原本斷開的兩個接縫：環山一道、環山二道與第二層平台。
  const ring = roadById('ring');
  assert.ok(Math.abs(heightAt(-75.8, 66) - 0) < 0.1);
  assert.equal(pointOn(ring, projectRoad(ring, -4.5, 46.8).s).h, 12);
  assert.ok(ring.half === HALF && roadById('west').half === HALF && roadById('loop').half === HALF, '主要道路寬度要一致');
});

test('環山道黃中線從頭到尾連續，三岔口（-28.6，-58.9）沒有斷掉', () => {
  const ring = roadById('ring'), runs = centreRuns(ring).filter(r => r.to > r.from).sort((a, b) => a.from - b.from);
  let end = runs[0].from;
  for (const r of runs) { assert.ok(r.from - end <= 0.01, `中線在里程 ${end} 到 ${r.from} 斷開`); end = Math.max(end, r.to); }
  const s = projectRoad(ring, -28.6, -58.9).s;
  assert.ok(runs.some(r => r.from < s && r.to > s));
  // 彎道與路口用雙黃實線，直路用黃虛線。
  assert.deepEqual([...new Set(runs.map(r => r.kind))].sort(), ['dashed', 'double']);
});

test('每座樓梯上下都通，每 0.25 公尺高低差不超過一階', () => {
  for (const stair of STAIRS) for (let i = 1; i < stair.path.length; i++) {
    const [ax, az] = stair.path[i - 1], [bx, bz] = stair.path[i], l = Math.hypot(bx - ax, bz - az);
    let last = heightAt(ax, az);
    for (let s = 0.25; s <= l; s += 0.25) {
      const h = heightAt(ax + (bx - ax) * s / l, az + (bz - az) * s / l);
      assert.ok(Math.abs(h - last) <= STEP, `${stair.id} 第 ${i} 段 ${s} 公尺處高低差 ${h - last}`); last = h;
    }
  }
});

test('樹幹不在車道、步道、樓梯、門口與建築裡，樹頂不擋觀景步道看台北 101', () => {
  const { trees } = planting();
  // 超出地圖的建築沒有蓋出來，只查圖內的。
  const drawn = LAYOUT.buildings.filter(b => b.pts.every(([x, z]) => inMap(x, z)));
  assert.ok(trees.length > 300, `樹太少：${trees.length}`);
  for (const t of trees) {
    const at = `${SPECIES[t.species].name}（${t.x.toFixed(1)}，${t.z.toFixed(1)}）`;
    assert.ok(roadGap(t.x, t.z) > 0.6 && filletAt(t.x, t.z) === null, `${at}離車道太近`);
    assert.ok(WALKS.every(w => projectToPath(t.x, t.z, w.line.map(p => [p.x, p.z])).distance > (w.width / 2 + 0.5) ** 2), `${at}在步道上`);
    assert.ok(STAIRS.every(s => projectToPath(t.x, t.z, s.path).distance > (s.width / 2 + 0.6) ** 2), `${at}在樓梯上`);
    assert.ok(drawn.every(b => !pointInPoly(t.x, t.z, b.pts)), `${at}在建築裡`);
    for (const p of [STOP, SPAWN, ...LOBBY.doors, ...['五舍入口', '六舍入口', '七八舍入口', '九舍D區入口', '安九正門', '十舍入口', '好漢坡下', '好漢坡上'].map(n => ANCHORS[n])]) {
      assert.ok(Math.hypot(t.x - p.x, t.z - p.z) > 1.8, `${at}擋到出入口（${p.x}，${p.z}）`);
    }
    assert.ok(t.y + SPECIES[t.species].top * t.s <= viewLimit(t.x, t.z) + 1e-6, `${at}高過觀景視線`);
    assert.ok(Math.abs(t.y - heightAt(t.x, t.z)) < 1e-9, `${at}沒有站在地面上`);
  }
  assert.ok(KEEP_OUT.length > 10);
  // 大草坪中央是開闊的草丘。
  assert.ok(trees.every(t => ((t.x - LAWN.x) / LAWN.rx) ** 2 + ((t.z - LAWN.z) / LAWN.rz) ** 2 > 0.5), '大草坪中央有樹');
});

test('樹冠顏色依樹種與實拍一致：綠色為主，沒有白色或奶油色', () => {
  const lumps = crownLumps(), { trees } = planting(), c = new THREE.Color(), hsl = {};
  let green = 0;
  for (const l of lumps) {
    c.setHex(l.color).getHSL(hsl);
    assert.ok(hsl.s > 0.2 && hsl.l < 0.76, `太白的葉叢 #${c.getHexString()}`);
    if (hsl.h > 0.18 && hsl.h < 0.42) green++;
  }
  assert.ok(green / lumps.length > 0.75, `綠色只占 ${(green / lumps.length * 100).toFixed(0)}%`);
  // 照片位置：環山二道靠山側台灣欒樹、環山一道外側楓香、安九南側到環山二道之間山櫻花。
  const near = (s, x0, x1, z0, z1) => trees.filter(t => t.species === s && t.x > x0 && t.x < x1 && t.z > z0 && t.z < z1).length;
  assert.ok(near('koelreuteria', -76, 120, 10, 72) >= 15, '環山二道缺台灣欒樹');
  assert.ok(near('liquidambar', -120, 60, -95, -30) >= 20, '環山一道缺楓香');
  assert.ok(near('cherry', 5, 60, 10, 30) >= 10, '櫻花坡缺山櫻花');
});

test('樹冠網格有頂點色、會遠近切換，而且全部標成裝飾（不擋鏡頭、不算屋頂）', () => {
  const root = createTrees(), camera = new THREE.PerspectiveCamera(); root.updateMatrixWorld(true);
  const lods = root.children.filter(o => o.isLOD);
  assert.ok(lods.length >= 6 && lods.length <= 24, `區塊數 ${lods.length}`);
  root.traverse(o => {
    if (!o.isMesh) return;
    assert.equal(o.userData.noOcc, true, o.name);
    if (o.name === '樹冠描邊') return;
    assert.ok(o.material.vertexColors && o.geometry.attributes.color, `${o.name} 沒有顏色`);
    if (o.isInstancedMesh) assert.ok(o.instanceColor, `${o.name} 沒有各自的顏色`);
  });
  const triangles = () => { let n = 0; root.traverseVisible(o => { if (o.isMesh) n += o.geometry.attributes.position.count / 3 * (o.isInstancedMesh ? o.count : 1); }); return n; };
  camera.position.set(0, 400, 0); camera.updateMatrixWorld(true); lods.forEach(l => l.update(camera));
  assert.ok(triangles() < 45000, `遠看樹木三角形 ${triangles()}`);
});

test('整張地圖蓋好後，從蔣公銅像走得到每一棟宿舍、安九、大草坪、公車站與觀景步道', async () => {
  globalThis.__uphillScene = new THREE.Scene();
  const hooks = registerHooks({ resolve(specifier, context, next) {
    return specifier.endsWith('core/engine.js') ? { url: 'data:text/javascript,export const scene = globalThis.__uphillScene;', shortCircuit: true } : next(specifier, context);
  } });
  const savedDocument = globalThis.document, saved = colliders.slice();
  const pen = new Proxy({ measureText: () => ({ width: 20 }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) },
    { get: (t, k) => t[k] ?? (() => {}), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };
  try {
    const { buildMap } = await import('../map.js'), { mergeStatic } = await import('../shanju.js'), { flushPrefabs } = await import('../../../prefabs/index.js');
    hooks.deregister(); flushPrefabs(); colliders.length = 0; buildMap();

    // 白樹的原因：合批時頂點色被材質底色蓋掉。合併後要保留原本的綠色。
    const leaf = new THREE.BoxGeometry(), green = new THREE.Color('#4c9a47'), n = leaf.attributes.position.count;
    leaf.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => green.toArray()).flat(), 3));
    const [merged] = [mergeStatic([new THREE.Mesh(leaf, new THREE.MeshToonMaterial({ color: '#ffffff', vertexColors: true }))], '測試合併')].flat();
    const kept = new THREE.Color().fromBufferAttribute(merged.geometry.attributes.color, 0);
    assert.ok(Math.abs(kept.r - green.r) + Math.abs(kept.g - green.g) + Math.abs(kept.b - green.b) < 0.01, `合併後變成 #${kept.getHexString()}`);

    // 廣度優先走 0.5 公尺格：每一步查真正的碰撞，中途每 0.25 公尺高低差不超過一階。
    const cells = new Map(), size = 6;
    for (const c of colliders) {
      const r = c.c ? c.r : c.obb ? Math.hypot(c.hx, c.hz) : 0, [x0, x1, z0, z1] = c.c ? [c.x - r, c.x + r, c.z - r, c.z + r] : c.obb ? [c.cx - r, c.cx + r, c.cz - r, c.cz + r] : [c.x0, c.x1, c.z0, c.z1];
      for (let u = Math.floor((x0 - 1) / size); u <= Math.floor((x1 + 1) / size); u++) for (let v = Math.floor((z0 - 1) / size); v <= Math.floor((z1 + 1) / size); v++) {
        const key = u * 4096 + v; (cells.get(key) ?? cells.set(key, []).get(key)).push(c);
      }
    }
    const clear = (x, z, y) => isPositionClear({ x, y, z }, 0.4, { colliders: cells.get(Math.floor(x / size) * 4096 + Math.floor(z / size)) ?? [], validate: () => inMap(x, z, 0.5) });
    const G = 0.5, seen = new Map(), start = [ANCHORS['蔣公銅像'].x, ANCHORS['蔣公銅像'].z];
    const key = (i, j) => i * 100000 + j, queue = [];
    for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12 && !queue.length; j++) {
      const x = Math.round(start[0] / G + i) * G, z = Math.round(start[1] / G + j) * G, y = heightAt(x, z);
      if (Math.hypot(i, j) > 6 && clear(x, z, y)) { queue.push([x / G, z / G, y]); seen.set(key(x / G, z / G), y); }
    }
    assert.ok(queue.length, '銅像旁沒有站得住的地方');
    for (let q = 0; q < queue.length; q++) {
      const [i, j, y] = queue[q];
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const k = key(i + di, j + dj); if (seen.has(k)) continue;
        let h = y, ok = true;
        for (let t = 1; t <= (di && dj ? 3 : 2) && ok; t++) {
          const f = t / (di && dj ? 3 : 2), x = (i + di * f) * G, z = (j + dj * f) * G, next = heightAt(x, z);
          ok = Math.abs(next - h) <= STEP && clear(x, z, next); h = next;
        }
        if (ok) { seen.set(k, h); queue.push([i + di, j + dj, h]); }
      }
    }
    const reach = (x, z, r) => { for (let i = Math.floor((x - r) / G); i <= Math.ceil((x + r) / G); i++) for (let j = Math.floor((z - r) / G); j <= Math.ceil((z + r) / G); j++) if (seen.has(key(i, j)) && Math.hypot(i * G - x, j * G - z) <= r) return true; return false; };
    const goals = [...['五舍入口', '六舍入口', '七八舍入口', '九舍D區入口', '安九正門', '十舍入口', '好漢坡下', '好漢坡上', '觀景步道'].map(n => [n, ANCHORS[n].x, ANCHORS[n].z, 1.6]),
      ...LOBBY.doors.map((d, i) => [`九舍大廳門 ${i + 1}`, d.x, d.z, 1.6]), ['公車站', STOP.x, STOP.z, 1.6], ['出生點', SPAWN.x, SPAWN.z, 0.8],
      ['髮夾彎', HAIRPIN.x, HAIRPIN.z, 1], ['大草坪', LAWN.x, LAWN.z, 1], ['安九路底樓梯上', 56.2, -1.6, 1], ['十舍北側', 75, -69.7, 1.6], ['國際大樓旁', 100, -87, 1]];
    assert.deepEqual(goals.filter(([, x, z, r]) => !reach(x, z, r)).map(([n]) => n), [], '從銅像走不到');
    // 沿環山道中線從東北路口一路走到東側出圖，全程不被擋住。
    const ring = roadById('ring');
    for (let s = 0; s <= ring.length; s += 1) { const p = pointOn(ring, s); if (inMap(p.x, p.z, 2)) assert.ok(reach(p.x, p.z, 1), `環山道里程 ${s}（${p.x.toFixed(1)}，${p.z.toFixed(1)}）走不到`); }
  } finally {
    colliders.splice(0, colliders.length, ...saved); globalThis.document = savedDocument; delete globalThis.__uphillScene;
  }
});
