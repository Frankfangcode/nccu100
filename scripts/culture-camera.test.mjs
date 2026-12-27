/**
 * 時光相機的取景：不開瀏覽器，直接用內容檔的座標算。改了 culture-play-camera.json 或八角亭的尺寸，先跑這支。
 *   node --test scripts/culture-camera.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register } from 'node:module';
import { MID, bounds, centroid, facing, film, fit, glide, inside, lensFov, makePose, photoRef, printSize, resample, slice, tilt, turn } from '../src/ui/culture/camera-fit.js';

const read = p => fs.readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');
const { activities } = JSON.parse(read('content/culture-play-camera.json')), { places } = JSON.parse(read('content/culture-places.json')), { chapters } = JSON.parse(read('content/culture-quests.json'));
const placeOf = id => places[chapters.flatMap(c => c.steps).find(s => s.activity === id).place];
const shots = Object.entries(activities).flatMap(([id, a]) => [a.count && [`${id} 抬頭`, a.count], a.aim.points && [id, { ...a.aim, at: a.aim.at || placeOf(id).view.slice(0, 3) }]].filter(Boolean));
/** 取景框的四種形狀：[從中心往左右看得到幾格, 往上下看得到幾格] */
const FRAMES = { 直式手機: [180, 200], 正方: [200, 200], 橫式手機: [200, 154], 電腦: [200, 154] };
const near = (a, b, slack, note) => assert.ok(Math.abs(a - b) <= slack, `${note}：${a.toFixed(1)} 應該接近 ${b.toFixed(1)}`);

test('每一關在每種螢幕都對得準：東西落在該在的位置，而且整個放得下', () => {
  assert.equal(Object.keys(activities).length, 4);
  for (const [name, shot] of shots) for (const [frame, [hx, hy]] of Object.entries(FRAMES)) {
    const p = fit(makePose(), shot, hx, hy), b = [...bounds(p, shot.points)], [x0, y0, x1, y1] = shot.into, note = `${name}（${frame}）`;
    assert.ok(p.k > 80 && p.k < 1200, `${note} 焦距 ${p.k}`);
    if (!shot.look) near((b[0] + b[2]) / 2, (x0 + x1) / 2, 1, `${note} 左右`);
    if (!shot.look && y1 === y0) near((b[1] + b[3]) / 2, y0, 1, `${note} 上下`);
    if (x1 > x0) assert.ok(b[2] - b[0] <= x1 - x0 + 1 && b[0] >= MID - hx && b[2] <= MID + hx, `${note} 左右放得下 ${b}`);
    if (y1 > y0) assert.ok(b[3] - b[1] <= y1 - y0 + 1 && b[1] >= MID - hy && b[3] <= MID + hy, `${note} 上下放得下 ${b}`);
    for (const line of shot.outline || []) assert.ok(line.some(w => { const [x, y] = film(p, w); return Math.abs(x - MID) < hx && Math.abs(y - MID) < hy; }), `${note} 虛線框看得到`);
  }
});

test('校名碑的金字落在底片上固定的位置，以前的木牌才疊得上去', () => {
  const p = fit(makePose(), { ...activities['stone-frame'].aim, at: placeOf('stone-frame').view.slice(0, 3) }), [top, bottom] = activities['stone-frame'].aim.points.map(w => [...film(p, w)]);
  near(top[1], 155, 1.5, '最上面的字'); near(bottom[1], 279, 1.5, '最下面的字'); for (const q of [top, bottom]) near(q[0], 116, 8, '左右');
});

test('八角亭剛好八個面，拼起來是整個屋頂，跟模型的尺寸一樣', () => {
  const { faces, roof, at } = activities['octagon-look'].count, src = read('world/buildings/octagon-pavilion/index.js'), num = name => Number(src.match(new RegExp(`\\b${name} = (-?[\\d.]+)`))[1]);
  const [ROOF, RISE, COL, COL_H, FLOOR, X, Z] = ['ROOF', 'RISE', 'COL', 'COL_H', 'FLOOR', 'X', 'Z'].map(num);
  assert.equal(faces.length, 8); assert.deepEqual([at[0], at[2]], [X, Z]); near(roof, FLOOR + COL_H, 1e-6, '柱頂高度');
  for (const [x, y, z] of faces.flat()) { const edge = Math.max(Math.abs(x), Math.abs(z)); near(y, edge === ROOF ? RISE : 0, 1e-6, '折面高度'); assert.ok([0, COL, ROOF].includes(Math.abs(x)) && [0, COL, ROOF].includes(Math.abs(z)), `不認得的點 ${x},${z}`); }
  const flat = faces.map(f => f.map(([x, , z]) => [x, z])); near(flat.reduce((s, f) => s + centroid(f)[2], 0), (2 * ROOF) ** 2, 1e-6, '面積');
  for (const f of flat) { const [x, y] = centroid(f); assert.equal(flat.filter(g => inside(g, x, y)).length, 1, '重心只在自己這一面裡，面跟面沒有疊到'); }
});

test('轉動方向：往右看，東西往左跑；往上看，東西往下跑', () => {
  const p = turn(Object.assign(makePose(), { at: [0, 0, 0] })), q = turn(Object.assign(makePose(), { yaw: .1, pitch: .1 })), w = [0, 0, -10];
  assert.deepEqual([...film(p, w)], [MID, MID]); const [x, y] = film(q, w); assert.ok(x < MID && y > MID); near(facing(p, p), 1, 1e-9, '同方向'); assert.ok(facing(p, q) < 1);
});

test('以前的 3D 世界：場景、取景、要疊上去的點都找得到', () => {
  const scene = id => read(`world/past/scenes/${id}.js`), has = (id, block, name) => new RegExp(`${block}\\s*:\\s*\\{[\\s\\S]*?['"]?${name}['"]?\\s*:`).test(scene(id));
  for (const [id, a] of Object.entries(activities)) {
    assert.ok(a.past, `${id} 沒有寫 past`); assert.ok(!a.scene, `${id} 還留著平面插圖的 scene`);
    if (a.pastView) assert.ok(has(a.past, 'views', a.pastView), `${a.past} 沒有取景 ${a.pastView}`);
    if (a.pastPin) assert.ok(has(a.past, 'pins', a.pastPin), `${a.past} 沒有 pins.${a.pastPin}`);
    if (typeof a.slide?.mark === 'string') assert.ok(has(a.past, 'pins', a.slide.mark), `${a.past} 沒有 pins.${a.slide.mark}`);
    for (const v of [a.trace?.view, a.still?.view].filter(v => typeof v === 'string')) assert.ok(has(a.past, 'views', v), `${a.past} 沒有取景 ${v}`);
  }
  assert.match(scene('old-creek'), /river:\s*\{[^}]*path[^}]*y[^}]*setWater/, 'old-creek 要回傳 river'); assert.match(scene('hands'), /\brise\b/, 'hands 要回傳 rise');
  activities['creek-frame'].trace.says.reduce((a, [t]) => { assert.ok(t > a && t < 1); return t; }, 0);
});

test('以前的木牌跟今天的金字，在每種螢幕都疊在一起', () => {
  const a = activities['stone-frame'], src = read('world/past/scenes/old-gate.js'), pin = [[-3.35, 2.7, .6], [-3.35, .9, .6]], at = src.match(/views:\s*\{\s*main:\s*\[([^\]]+)\]/)[1].split(',').slice(0, 3).map(Number);
  for (const [frame, [hx, hy]] of Object.entries(FRAMES)) {
    const now = fit(makePose(), { ...a.aim, at: placeOf('stone-frame').view.slice(0, 3) }, hx, hy), then = fit(makePose(), { at, points: pin, into: a.aim.into }, hx, hy);
    const x = [...bounds(now, a.aim.points)], y = [...bounds(then, pin)]; near((x[0] + x[2]) / 2, (y[0] + y[2]) / 2, 2, `${frame} 左右`); near(x[1], y[1], 4, `${frame} 上緣`); near(x[3], y[3], 4, `${frame} 下緣`);
  }
});

test('一刀切開：左右兩塊剛好接滿取景框，不漏縫也不重疊', () => {
  for (const [W, H, k] of [[390, 844, 1], [585, 1266, 1.5], [1280, 720, 1], [633, 292, .75]]) for (let i = 0; i <= 40; i++) {
    const box = [17.4, 140.7, 355.3, 121.9].map(v => v * W / k / 390), part = i / 40, all = slice(box, W, H, k, 0, 1), now = slice(box, W, H, k, 0, 1 - part), then = slice(box, W, H, k, 1 - part, 1);
    assert.equal(now[0], all[0]); assert.equal(now[0] + now[2], then[0], '接縫'); assert.equal(then[0] + then[2], all[0] + all[2]); assert.equal(now[2] + then[2], all[2], '兩邊加起來的像素不比一張多');
    for (const b of [now, then]) assert.ok(b[2] >= 0 && b[3] === all[3] && b[1] === all[1] && b[0] >= 0 && b[0] + b[2] <= W && b[1] + b[3] <= H);
  }
});

test('看四周：轉頭、側移、滑過去', () => {
  const a = turn(Object.assign(makePose(), { at: [1, 2, 3], yaw: 3, pitch: .1, k: 300 })), b = turn(Object.assign(makePose(), { at: [5, 6, 7], yaw: -3, pitch: -.3, k: 600 })), mid = glide(makePose(), a, b, .5);
  assert.deepEqual(mid.at, [3, 4, 5]); near(Math.abs(mid.yaw), Math.PI, .01, '走近的那一邊轉過去，不繞一大圈'); near(mid.k, Math.sqrt(300 * 600), .01, '焦距');
  const s = turn(tilt(makePose(), a, .2, 0, 2, 0, 1)); near(Math.hypot(...s.at.map((v, i) => v - a.at[i])), Math.hypot(2, 1), 1e-6, '移動的距離'); near(s.yaw, 3.2, 1e-9, '轉頭');
  assert.deepEqual(tilt(makePose(), a).at, a.at);
});

test('舊河道切成一樣長的小段，頭尾不變', () => {
  const p = resample([[0, 0], [3, 4], [3, 14], [40, 14]], 60); assert.equal(p.length, 61); assert.deepEqual(p[0], [0, 0]); near(p[60][0], 40, 1e-6, '尾巴');
  const d = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1])); assert.ok(Math.max(...d) <= 52 / 60 + 1e-6 && Math.min(...d) > .5);
});

test('小照片的代號與大小', () => {
  assert.deepEqual(photoRef('old-gate#sign'), { id: 'old-gate', name: 'sign' }); assert.deepEqual(photoRef('campus@1,2,3,4,5,6,40').view, [1, 2, 3, 4, 5, 6, 40]); assert.equal(photoRef('old-gate').name, 'card');
  assert.throws(() => photoRef('campus@1,2,3')); assert.throws(() => photoRef('gym@1,2,3,4,5,6'));
  assert.deepEqual(printSize(4, 3, 720), [720, 540]); assert.deepEqual(printSize(3, 4, 720), [540, 720]); assert.equal(lensFov(40, 4 / 3), 40); assert.equal(lensFov(40, 2), 40); assert.ok(lensFov(40, 1) > 40);
});

/* ---------- 接上真的 lens.js、photo.js、past/index.js：3D 和畫面換成替身，看出錯、取消、收場景時有沒有收拾乾淨 ---------- */
const FAKE = {
  '/src/core/engine.js': `import * as T from 'three'; const full = () => [0, 0, innerWidth, innerHeight];
    export const MOBILE = false, scene = new T.Scene(), camera = new T.PerspectiveCamera(), contextRecovery = { lost: false }, seen = [];
    export const renderer = { capabilities: { isWebGL2: false }, autoClear: true, shadowMap: { enabled: true, needsUpdate: false }, target: null, box: full(), test: false, onDraw: null,
      getRenderTarget() { return this.target; }, getActiveCubeFace: () => 0, getActiveMipmapLevel: () => 0, getPixelRatio: () => 1, getClearAlpha: () => 1, setClearAlpha() {}, getContext: () => ({}), getDrawingBufferSize: v => v.set(innerWidth, innerHeight), readRenderTargetPixels() {},
      setRenderTarget(t) { this.target = t; if (t) { this.box = t.scissor.toArray(); this.test = t.scissorTest; } }, setViewport() {}, setScissor(...a) { this.box = a[0].isVector4 ? a[0].toArray() : a; }, setScissorTest(on) { this.test = on; },
      render(s, c) { const t = this.target; s.onBeforeRender(this, s, c, t); seen.push({ scene: s, test: this.test, width: this.test ? this.box[2] : (t ? t.width : innerWidth), names: s.children.filter(o => o.visible).map(o => o.name) }); this.onDraw?.(s); s.onAfterRender(this, s, c); } };`,
  '/src/core/rooms.js': 'import { scene } from "./engine.js"; export const activeScene = () => scene;',
  '/src/render/post.js': 'export const resetQualityMeasurement = () => {};',
  '/src/render/kit.js': 'import * as T from "three"; export const GRAD = new T.Texture(), OUT = new T.MeshBasicMaterial();',
  '/src/actors/player.js': 'import * as T from "three"; export const player = new T.Object3D(), shadowBlob = new T.Object3D();',
  '/src/world/environment/sky.js': 'import * as T from "three"; export const SUN = new T.Vector3(.7, .6, .3), sky = new T.Mesh(new T.SphereGeometry(1, 4, 3), new T.MeshBasicMaterial()), sun = new T.DirectionalLight(), skyU = { gloom: { value: 0 } };',
  '/src/world/past/kit.js': 'export const makeKit = root => ({ root, mine: () => false, dispose() {} });',
  '/src/ui/culture/shell.js': 'export const calm = () => false, currentSheet = () => globalThis.SHEET;',
};
register(`data:text/javascript,${encodeURIComponent(`import { readFile } from 'node:fs/promises'; const FAKE = ${JSON.stringify(FAKE)};
  export async function load(url, context, next) {
    const tail = Object.keys(FAKE).find(k => url.endsWith(k)); if (tail) return { format: 'module', shortCircuit: true, source: FAKE[tail] }; if (url.endsWith('.css')) return { format: 'module', shortCircuit: true, source: '' };
    if (url.endsWith('/src/world/past/index.js')) return { format: 'module', shortCircuit: true, source: (await readFile(new URL(url), 'utf8')).replace(/import\\.meta\\.glob\\([^)]*\\)/, '{}') };
    return next(url, context);
  }`)}`);
Object.assign(globalThis, { innerWidth: 400, innerHeight: 400, SHEET: null, requestAnimationFrame: fn => setImmediate(() => fn(performance.now())), ImageData: class { constructor(data, width, height) { Object.assign(this, { data, width, height }); } },
  document: { createElement: () => ({ width: 1, height: 1, getContext: () => ({ putImageData() {} }), toBlob: done => done(new Blob(['x'])) }) } });
const THREE = await import('three'), E3 = await import('../src/core/engine.js'), { openLens } = await import('../src/ui/culture/lens.js'), PAST = await import('../src/world/past/index.js'), { SCENES } = await import('../src/world/past/registry.js'), { photoUrl } = await import('../src/ui/culture/photo.js');
/** 測試時不印警告，只數幾次 */
async function warned(fn) { const was = console.warn, list = []; console.warn = (...a) => { list.push(a); }; try { await fn(); } finally { console.warn = was; } return list; }

for (const [when, target] of [['update', true], ['第一次畫', true], ['滑到一半畫', true], ['滑到一半畫', false]]) test(`以前的場景丟錯（${when}，${target ? '有後製' : '直接畫到螢幕'}）：遊戲照跑，畫布還原，只剩現在的校園`, async () => {
  const { renderer: R, scene: home, camera, seen } = E3, RT = target ? new THREE.WebGLRenderTarget(400, 400) : null; home.clear(); const hooks = [() => {}, () => {}]; [home.onBeforeRender, home.onAfterRender] = hooks; const tree = new THREE.Object3D(); tree.name = '樹'; home.add(tree); camera.updateProjectionMatrix(); const eye = camera.projectionMatrix.toArray();
  const world = { scene: new THREE.Scene(), sun: new THREE.DirectionalLight(), update() { if (when === 'update' && at >= 3) throw Error('update'); } }; let at = 0, next = null, frames = 0;
  // 跟 core/loop.js 一樣的結構：render 丟錯的話，下一行的「排下一幀」就不會執行
  const loop = () => { next = null; frames++; try { R.setRenderTarget(RT); R.render(home, camera); } finally { /* 量時間 */ } next = loop; }, run = n => { while (n-- && next) next(); };
  const list = await warned(async () => {
    const lens = openLens(); lens.frame([50, 50, 300, 300], 200, 200, 1); lens.pose = turn(makePose()); next = loop;
    R.onDraw = s => { if (s === world.scene && (when === '第一次畫' || (when === '滑到一半畫' && at >= 3))) { R.autoClear = false; R.target = new THREE.WebGLRenderTarget(8, 8); R.test = true; throw Error('render'); } };   // 畫到一半：正停在影子的畫布上
    const ready = lens.load(world, lens.pose); run(1); await ready; lens.crop = true; lens.part = .5; for (; at < 8; at++) run(1);
    assert.equal(frames, 9, '迴圈停住了'); assert.equal(lens.broken, true); assert.equal(R.target, RT, 'render target'); assert.equal(R.test, false, 'scissor'); assert.equal(R.autoClear, true, 'autoClear'); if (RT) assert.equal(RT.scissorTest, false);
    assert.equal(tree.visible, true); assert.deepEqual(camera.projectionMatrix.toArray(), eye, '鏡頭');
    const last = seen.at(-1); assert.equal(last.scene, home); assert.equal(last.width, RT ? 300 : 400, '整個取景框都是現在的校園'); lens.close();
  });
  assert.equal(list.length, 1, '只警告一次'); R.onDraw = null; assert.deepEqual([home.onBeforeRender, home.onAfterRender], hooks, '關掉之後掛勾還原');
});

test('收場景：蓋的時候產生的模型和貼圖全部放掉，校園原本就有的留著', () => {
  const gone = [], watch = (name, x) => { x.addEventListener('dispose', () => gone.push(name)); return x; }, shared = watch('校園的樹', new THREE.BoxGeometry()), bark = watch('校園的貼圖', new THREE.Texture());
  const stage = PAST.makeStage({ build(k) {
    const add = (geo, mat, name) => { const m = new THREE.Mesh(geo, mat); m.name = name; k.root.add(m); };
    add(shared, new THREE.MeshBasicMaterial({ map: bark }), '樹'); add(watch('沒有標記的模型', new THREE.BoxGeometry()), new THREE.MeshBasicMaterial({ map: watch('直接用的貼圖', new THREE.Texture()) }), '招牌');
    add(watch('水面', new THREE.PlaneGeometry()), new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, wave: { value: watch('著色器的貼圖', new THREE.Texture()) } } }), '水');
    const dots = new THREE.Points(watch('星星', new THREE.BufferGeometry()), new THREE.PointsMaterial()); k.root.add(dots); return { dispose() { throw Error('場景自己收拾時丟錯'); } };
  } });
  return warned(() => stage.dispose()).then(list => { assert.equal(list.length, 1); assert.deepEqual(gone.sort(), ['星星', '沒有標記的模型', '水面', '直接用的貼圖', '著色器的貼圖'].sort()); });
});

test('小照片：介面關掉就不再蓋場景；拍校園時任務的標記不入鏡，拍完還原', async () => {
  const built = []; for (const id of ['甲', '乙', '丙']) SCENES[id] = async () => ({ views: { main: [0, 1, 5, 0, 1, 0] }, build() { built.push(id); return {}; } });
  const sheet = globalThis.SHEET = { live: true }, all = ['甲', '乙', '丙'].map(id => photoUrl(`${id}#main`)); all.push(photoUrl('丙#main', { wanted: () => false })); const first = await all[0]; assert.match(first, /^blob:/); sheet.live = false;
  const rest = await Promise.allSettled(all.slice(1)); assert.ok(rest.every(r => r.status === 'rejected')); assert.ok(!built.includes('丙'), `關掉之後還在蓋：${built}`);
  sheet.live = true; assert.match(await photoUrl('丙#main'), /^blob:/, '再打開會重新拍'); globalThis.SHEET = null;
  const { scene: home, seen } = E3; home.clear(); home.onBeforeRender = home.onAfterRender = () => {}; for (const name of ['culture-mark', 'culture-hints', 'culture-trail', 'culture-prop-box', '樹']) { const o = new THREE.Object3D(); o.name = name; home.add(o); }
  await photoUrl('campus@0,2,9,0,1,0,45'); const shot = seen.filter(x => x.scene === home).at(-1).names; assert.ok(shot.includes('樹') && shot.includes('culture-prop-box')); assert.deepEqual(shot.filter(n => /mark|hints|trail/.test(n)), []);
  assert.ok(home.children.every(o => o.visible)); assert.equal(home.children.length, 5);
});
