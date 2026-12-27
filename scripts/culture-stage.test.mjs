/**
 * 對話運鏡的位置（src/systems/culture/framing.js），不開瀏覽器：
 * 不管手機直拿、橫拿、電腦，兩個人都要在畫面裡、沒有被對話框或上方的按鈕蓋住，而且看得到對方的臉。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { frameTalk, onScreen } from '../src/systems/culture/framing.js';
import { stage as standIn } from './lib/culture-harness.mjs';

const SCREENS = { 直式: 390 / 844, 小手機: 360 / 640, 橫式: 844 / 390, 電腦: 1280 / 720, 平板: 768 / 1024 }, FOV = 55;
let seed = 7; const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const talk = (more = {}) => { const a = random() * Math.PI * 2, d = 1.25 + random() * 1.15, b = random() * Math.PI * 2;
  return { me: { x: 0, y: 0, z: 0 }, you: { x: Math.sin(a) * d, y: random() * 0.4 - 0.2, z: Math.cos(a) * d }, from: { x: Math.sin(b) * 5, z: Math.cos(b) * 5 }, fov: FOV, aspect: 1, open: () => true, ground: () => 0, ...more }; };

test('每一種螢幕、每一個方向：兩個人的頭都在畫面裡，對方的臉朝著鏡頭', () => {
  for (const [name, aspect] of Object.entries(SCREENS)) for (let i = 0; i < 300; i++) {
    const t = talk({ aspect }), view = frameTalk(t); assert.ok(view?.length === 6 && view.every(Number.isFinite), `${name} 找不到位置`);
    const cam = view.slice(0, 3), look = view.slice(3);
    for (const p of [t.me, t.you]) { const s = onScreen(cam, look, [p.x, p.y + 1.2, p.z], FOV, aspect); assert.ok(s && Math.abs(s[0]) < 0.9, `${name}：頭在畫面外 ${s}`); assert.ok(s[1] > -0.1 && s[1] < 0.66, `${name}：頭太高或被對話框蓋住 ${s}`); }
    const gap = Math.hypot(t.you.x, t.you.z), to = [cam[0] - t.you.x, cam[2] - t.you.z], face = -(t.you.x * to[0] + t.you.z * to[1]) / gap / Math.hypot(...to);
    assert.ok(face > 0.15, `${name}：只看得到對方的側面或背面 ${face.toFixed(2)}`);
    // 頭寬約 0.6 公尺：兩個頭在畫面上不能疊在一起（stage.js 保證兩個人至少隔 1.25 公尺）
    const [a, b] = [t.me, t.you].map(p => onScreen(cam, look, [p.x, p.y + 1.2, p.z], FOV, aspect)), wide = Math.tan(FOV * Math.PI / 360) * aspect; assert.ok(Math.abs(a[0] - b[0]) > 0.3 / (a[2] * wide) + 0.3 / (b[2] * wide), `${name}：主角擋住對方 ${a} ${b}`);
  }
});
test('擋住一側就換另一側，全部擋住就維持原本的鏡頭', () => {
  for (let i = 0; i < 100; i++) {
    const t = talk({ aspect: SCREENS.直式 }), first = frameTalk(t), side = v => Math.sign(v[0] * t.you.z - v[2] * t.you.x);
    const other = frameTalk({ ...t, open: (look, cam) => side(cam) !== side(first) }); assert.ok(other); assert.notEqual(side(other), side(first));
    assert.equal(frameTalk({ ...t, open: () => false }), null);
  }
});
test('優先留在鏡頭原本那一側；鏡頭不會鑽進地裡；重疊時不處理', () => {
  for (let i = 0; i < 100; i++) {
    const t = talk({ aspect: SCREENS.電腦, ground: (x, z) => 2 + Math.sin(x) + Math.cos(z) }), v = frameTalk(t); assert.ok(v[1] >= t.ground(v[0], v[2]) + 0.79);
    const flat = talk({ aspect: SCREENS.電腦 }), w = frameTalk(flat), side = p => Math.sign(p.x * flat.you.z - p.z * flat.you.x) || 1; assert.equal(side({ x: w[0], z: w[2] }), side(flat.from));
  }
  assert.equal(frameTalk(talk({ you: { x: 0, y: 0, z: 0 } })), null);
});

/* ---------- 內容自己寫的鏡頭（stage.js 的 gaze） ---------- */
test('自己寫的鏡頭：擋在中間的主角和路人先藏起來，要拍的人、旁邊和後面的不藏；講完只還原自己藏的，鏡頭還回去', async () => {
  const spot = '{ x: 0, y: 0, z: 0, copy(p) { Object.assign(this, { x: p.x, y: p.y, z: p.z }); } }';
  standIn({ '/src/systems/culture/stage.js': null, '/src/core/engine.js': 'export const camera = { fov: 55, aspect: 1.6, position: { x: 0, y: 3, z: 9 }, getWorldDirection(v) { v.set(0, 0, -1); } };',
    '/src/core/gameplay.js': `export const pos = ${spot}, vel = { set() {} }, spots = [], groundH = () => 0;`, '/src/core/collision.js': 'export const colliders = [], isPositionClear = () => true;', '/src/core/rooms.js': 'export const rooms = {};',
    '/src/actors/player.js': `export const player = { visible: true, position: ${spot}, rotation: { y: 0 } }, shadowBlob = { visible: true, position: ${spot} };`,
    '/src/actors/npc.js': 'export const NPCS = []; export const addNPC = (id, x, z, room = null) => { const n = { id, room, g: { position: { x, y: 0, z }, rotation: { y: 0 }, visible: true } }; NPCS.push(n); return n; };' });
  globalThis.matchMedia = () => ({ matches: true }); globalThis.requestAnimationFrame = fn => { setImmediate(fn); };   // 減少動態：直接到位
  const load = path => import(new URL(`../src/${path}`, import.meta.url).href), [{ gaze, unstage }, { state }, { camera }, { pos }, { player, shadowBlob }, { addNPC }] = [await load('systems/culture/stage.js'), await load('core/state.js'), await load('core/engine.js'), await load('core/gameplay.js'), await load('actors/player.js'), await load('actors/npc.js')];
  Object.assign(state, { room: null, viewCam: null, bzBoothBrowsing: false }); const who = addNPC('說話的人', 0, 0), blocks = addNPC('擋住的路人', 0.2, 3), beside = addNPC('旁邊的人', 3, 3), behind = addNPC('後面的人', 0, -2), elsewhere = addNPC('別的房間', 0, 3, 'gym'), hidden = addNPC('本來就收著', 0, 4), subject = addNPC('要拍的人', 4, 0); hidden.g.visible = false;
  const seen = () => [who, blocks, beside, behind, elsewhere, hidden, subject].map(n => n.g.visible); Object.assign(pos, { x: 2, z: 0.5 });
  await gaze([0, 1.5, 6, 0, 1, 0], who); assert.deepEqual(state.viewCam, [0, 1.5, 6, 0, 1, 0]); assert.deepEqual(seen(), [true, false, true, true, true, false, true], '只有擋在中間的那位'); assert.equal(player.visible, true, '主角站在旁邊，不用藏'); assert.equal(state.bzBoothBrowsing, false);
  unstage(); assert.deepEqual(seen(), [true, true, true, true, true, false, true], '本來就收著的不會被打開'); assert.equal(state.viewCam, null);
  Object.assign(pos, { x: 4, z: 3 }); await gaze([4, 1.5, 6, 4, 1, 0]); assert.deepEqual([player.visible, shadowBlob.visible, subject.g.visible], [false, false, true], '主角擋住就先藏；站在看向那一點的人留著'); 
  await gaze([-9, 1.5, 6, -9, 1, 0]); assert.equal(player.visible, true, '換下一個鏡頭先還原'); unstage(); assert.deepEqual([state.viewCam, player.visible, shadowBlob.visible], [null, true, true], '連換兩個鏡頭，還回去的還是最早那一個');
  await gaze([4, 1.5, 6, 4, 1, 0]); state.viewCam = [1, 1, 1, 0, 0, 0]; unstage(); assert.deepEqual([state.viewCam[0], player.visible], [1, true], '鏡頭被別人拿走就不搶，藏起來的照樣還原'); state.viewCam = null;
  camera.aspect = 0.46; await gaze([0, 1.5, 6, 0, 1, 0]); assert.ok(state.viewCam[2] > 7.9, '直式手機退後三成多'); unstage(); await gaze([1, 2, 3]); assert.equal(state.viewCam, null, '寫錯就照原本的');
});
