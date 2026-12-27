/**
 * 公仔風角色的入口：主角與所有路人換成「蓋亞造界 3D 角色」的造型。
 *
 * 舊的模型、關節、換裝、劇情邏輯都還在，只是不畫舊網格；公仔裝在同樣的關節上，跟著一起動。
 * 零件檔載入前、瀏覽器不支援、或網址加 ?oldactors 時，畫面就是原本的方塊人。
 * 說明見同資料夾 README.md，造型原始檔在 tools/toy-actors。
 */
import * as THREE from 'three';
import { MOBILE, camera, renderer } from '../../core/engine.js';
import { state } from '../../core/state.js';
import { late } from '../../core/late.js';
import { NEW_PLAYER_ENABLED, CAMPUS_LOOK_ENABLED } from '../std-humanoid/index.js';
import { forgetToyParts, loadToyDetail, loadToyParts, toyLib } from './parts.js';
import { nextBoneFrame } from './bones.js';
import { ToyActor, BODIES, KNEE } from './actor.js';
import { ToyCreature } from './creature.js';
import { absorb, absorbable, hideOnly } from './absorb.js';
import { heroLook, stripLook, toyLook } from './looks.js';

const inGame = typeof document !== 'undefined' && typeof document.getElementById === 'function' && !!document.getElementById('stage');
/** 只在遊戲頁面啟用；工作台與單元測試維持原本的模型 */
export const TOY_ENABLED = inGame && !new URLSearchParams(location.search).has('oldactors') && !NEW_PLAYER_ENABLED && !CAMPUS_LOOK_ENABLED;

state.toyActors = TOY_ENABLED;   // 需要換姿勢的場景看這個（例如火鍋店坐椅子）

const actors = [], byRoot = new WeakMap(), pending = [];
let ready = false, hero = null;
if (TOY_ENABLED) loadToyParts(new URL('./toy-far.bin', import.meta.url).href).then(() => { ready = true; if (!MOBILE) wantDetail(); }).catch(e => console.warn('[toy] 公仔零件沒有載入，沿用原本的模型', e));

/* ---------- 省運算：手機和電腦的差別都在這裡 ---------- */
/** 人在畫面上多高（CSS 像素）才換成近看版。手機平常玩的距離，兩種看起來一樣，三角形卻差四倍 */
const NEAR = MOBILE ? { player: 300, npc: 300 } : { player: 60, npc: 128 };
/** 近看版的幾何一個人兩百多 KB：最多留幾份，超過就丟掉最久沒用到的 */
const DETAIL_KEEP = MOBILE ? 6 : 24;
/** 手機只先準備主角附近這麼遠的人（公尺），其他的走近了再組 */
const PREPARE_WITHIN = MOBILE ? 90 : Infinity;
/** 每一格最多花幾毫秒組裝角色（至少會做一個）；剛換場景時畫面本來就會停一下，趁那時候多做一點 */
const SLICE = 4, SLICE_NEW_ROOM = 12;

let detail = 0;   // 近看版的零件檔：0 還沒要、1 下載中（或失敗）、2 可以用
/** 近看版的零件可以用了嗎？第一次問的時候才開始下載。還沒好就先用遠看版 */
function wantDetail() {
  if (!detail) { detail = 1; loadToyDetail(new URL('./toy-near.bin', import.meta.url).href).then(() => { detail = 2; }).catch(e => console.warn('[toy] 近看版零件沒有載入，沿用遠看版', e)); }
  return detail === 2;
}
const detailed = new Set();
function keepDetail(I) {
  detailed.delete(I); detailed.add(I); if (detailed.size <= DETAIL_KEEP) return;
  for (const J of detailed) if (J.toy.lod !== 0) { J.toy.drop(0); detailed.delete(J); return; }
}

/* 舊模型的零件（一個人三十到九十個）雖然不畫，three.js 每一格還是會幫它們算位置。
   不畫的零件直接跳過；底下如果掛了還要畫的東西（貼圖的書、招牌），照常往下算 */
const MOVE = THREE.Object3D.prototype.updateMatrixWorld;
function still(force) { for (const c of this.children) if (c.updateMatrixWorld !== still) { MOVE.call(this, force); return; } }
const freeze = (o, on) => { if (on) o.updateMatrixWorld = still; else delete o.updateMatrixWorld; };
/** 整個人看不到的時候（手機上五十公尺外的路人）整棵跳過；重新出現的那一格會自己補算 */
function whenSeen(force) { if (this.visible) MOVE.call(this, force); }

/** 「全角色設定」複製出來的零件：名稱是 actor-parts.槽位.原名稱。複製基本造型的不用畫，複製活動服裝的才要 */
const CLONE = /^actor-parts\.([^.]+)/, COSTUME = /bz26-|wardrobe\./, GLASSES = /-glasses-|-thin-frame-/, SWAPPED = /comb-over/;
const meshes = root => { const l = []; root.traverse(o => { if (o.isMesh || o.isLine) l.push(o); }); return l; };
/** 找出某個角色身上的公仔（換衣間預覽用） */
export const toyFor = root => byRoot.get(root);
/** 換衣間要拍照之前：立刻套用剛換上的東西，並換成最細的版本 */
export function refreshToyFor(root) { const I = byRoot.get(root); if (!I || !I.toy) return; I.sync(false); I.toy.useLod(wantDetail() ? 0 : 1); if (I.toy.lod === 0) keepDetail(I); I.show(true); }

class Install {
  /**
   * @param {object} o
   * @param {THREE.Object3D} o.root 角色根節點 @param {THREE.Object3D} o.rig 身體節點 @param {Record<string,THREE.Object3D>} o.joints @param {THREE.Object3D} o.head
   * @param {'npc'|'player'} o.body @param {() => object} o.look 目前的造型 @param {() => object} [o.make] 不是人形時自己建模型（水豚、小穿、馬） @param {THREE.Object3D[]} [o.hide] 要藏起來的舊網格，預設是 rig 底下全部
   */
  constructor(o) { Object.assign(this, o); this.base = new Set(o.hide || meshes(o.rig)); this.toy = null; this.shown = false; this.sig = ''; this.masks = new Map(); this.speed = 0; this.last = null; this.check = Math.random(); this.size = o.size || 1.5; }
  start() {
    this.rig.updateMatrixWorld = whenSeen;
    if (this.make) { this.toy = this.make(); this.toy.mesh.visible = false; for (const o of this.base) this.masks.set(o, o.layers.mask || 1); return; }
    this.toy = new ToyActor({ rig: this.rig, joints: this.joints, head: this.head, body: this.body, look: this.look({}), seed: Math.random() }); this.toy.mesh.visible = false;
    const B = BODIES[this.body], [sx, sy] = B.shoulder, [hx, hy] = B.hip, id = n => toyLib().bones.indexOf(n), J = this.joints;
    this.anchors = [{ node: this.head, rest: [0, 0.99, 0], bone: id('head') }, { node: J.shL, rest: [-sx, sy, 0], bone: id('armL'), lower: { bone: id('foreL'), y: B.elbow } }, { node: J.shR, rest: [sx, sy, 0], bone: id('armR'), lower: { bone: id('foreR'), y: B.elbow } }, { node: J.hipL, rest: [-hx, hy, 0], bone: id('legL'), lower: { bone: id('shinL'), y: KNEE } }, { node: J.hipR, rest: [hx, hy, 0], bone: id('legR'), lower: { bone: id('shinR'), y: KNEE } }, { node: this.rig, rest: [0, 0, 0], bone: id('body') }];
    if (this.head !== J.head && J.head) this.anchors.push({ node: J.head, rest: [0, 0.72, 0], bone: id('head') });
    for (const o of this.base) this.masks.set(o, o.layers.mask || 1);
    this.sync(true);
  }
  /** 身上掛的東西有沒有變（換裝、戴帽子、拿掉平板）；變了就重新合成 */
  sync(force) {
    const extra = [], hide = [], cloned = new Set(); let sig = '', vest = null, glass = null;
    const visit = (o, on, dead) => {
      if (o.userData.toySkip || o === this.toy.mesh) return; const vis = on && o.visible !== false, c = CLONE.exec(o.name);
      if (c) { cloned.add(c[1]); if (this.make || !COSTUME.test(o.name)) dead = true; }
      if (o.isMesh || o.isLine) { if (dead || this.base.has(o) || hideOnly(o)) hide.push(o); else if (this.make) { /* 動物身上另外掛的東西照原樣畫 */ } else if (absorbable(o)) { hide.push(o); if (o.name.startsWith('wardrobe.vest')) { if (vis) vest = '#' + o.material.color.getHexString(); } else if (GLASSES.test(o.name)) { if (vis) glass = [/round/.test(o.name) ? 'round' : glass?.[0] || 'rect', '#' + o.material.color.getHexString()]; } else if (SWAPPED.test(o.name)) { /* 公仔的頭髮已經做好了 */ } else if (vis) { extra.push(o); sig += o.id + ':' + o.material.id + ','; } } }
      for (const c of o.children) visit(c, vis, dead);
    };
    visit(this.rig, true, false); for (const o of hide) if (!this.masks.has(o)) { this.masks.set(o, o.layers.mask || 1); if (this.shown) { o.layers.mask = 0; freeze(o, true); } }
    if (this.make) return;
    const off = k => { const l = this.appearance?.[k]; return !!l?.length && !cloned.has(k) && l.every(o => !o.visible); };
    let look = this.look({ hair: off('hair'), headwear: off('headwear'), accessory: !vest && off('accessory') }); if (vest) look = { ...look, parts: [...look.parts, this.body === 'player' ? 'extra.vestL' : 'extra.vest'], palette: { ...look.palette, VEST: vest } };   // 換裝的背心換成合身的鋪棉款
    if (glass) look = { ...look, parts: [...look.parts, 'glasses.' + glass[0]], palette: { ...look.palette, GLASS: glass[1] } };   // 活動服裝的眼鏡：公仔的眼睛位置比較低，換成對得上的鏡框
    const key = sig + JSON.stringify(look); if (!force && key === this.sig) return; this.sig = key;
    this.toy.setLook(look); this.toy.setExtras(lod => absorb(extra, this.anchors, lod));
  }
  show(on) { if (on === this.shown) return; this.shown = on; this.toy.mesh.visible = on; for (const [o, m] of this.masks) { o.layers.mask = on ? 0 : m; freeze(o, on); } }
  update(dt, budget) {
    if (this.room !== undefined && this.room !== (state.room || null)) { this.last = null; return; }   // 不在這個場景：每個室內是獨立場景，座標會跟戶外重疊
    for (let p = this.rig; p; p = p.parent) if (!p.visible) { this.last = null; return; }
    if (this.root.parent?.isScene) P0.copy(this.root.position); else this.root.getWorldPosition(P0);
    const d = P0.distanceTo(camera.position), px = this.size / d * VIEW.scale, near = NEAR[this.body] || NEAR.npc;
    if (d > 260) return;
    const lod = px > near * (this.toy.lod === 0 ? 0.92 : 1.08) && wantDetail() ? 0 : 1; if (!this.toy.useLod(lod, budget)) return;
    if (lod === 0) keepDetail(this);
    this.show(true); this.check -= dt; if (this.check < 0) { this.check = this.often || 1.5; if (this.often || d < 30) this.sync(false); }
    const v = this.last && dt > 0 ? Math.min(12, Math.hypot(P0.x - this.last.x, P0.z - this.last.z) / dt) : 0; (this.last ||= new THREE.Vector3()).copy(P0); this.speed += (v - this.speed) * Math.min(1, dt * 12);
    if (px < 14 || (this !== hero && d > 5 && P1.subVectors(P0, camera.position).dot(VIEW.ahead) < 0)) return;   // 太遠，或在鏡頭後面：手腳和表情先不算
    this.toy.update(dt, { speed: this.speed, near: px > 34, y: P0.y + this.rig.position.y, ...this.pose?.(dt) }); this.after?.(dt);
  }
}
const P0 = new THREE.Vector3(), P1 = new THREE.Vector3();
/** 這一格的鏡頭：往前的方向，以及「一公尺的東西在一公尺外佔多少像素」 */
const VIEW = { ahead: new THREE.Vector3(), scale: 1 };
/** 自由式：手臂繞一整圈，划水在水面下、回手在水面上；臉抬起來往前看，兩邊輪流微微轉身。人要先趴平（rig 往前轉） */
function crawl(J, head, rig, t, lift = 0.13) {
  for (const [j, a, s] of [[J.shL, t, -1], [J.shR, t + Math.PI, 1]]) { const up = Math.max(0, Math.sin(a)); j.rotation.set(a % (Math.PI * 2), 0, s * (0.35 + 0.5 * up)); }   // 回手時往外張開，才不會被頭擋住
  J.hipL.rotation.x = 0.1 + Math.sin(t * 2) * 0.34; J.hipR.rotation.x = 0.1 - Math.sin(t * 2) * 0.34; rig.rotation.y = Math.sin(t) * 0.2;
  (J.head || head).rotation.set(-0.92, -Math.sin(t) * 0.12, 0);
  rig.position.y = lift;
}
const add = I => { pending.push(I); byRoot.set(I.root, I); return I; };

/** 路人：在 addNPC 建好舊模型之後呼叫。look 是 content 裡的外觀設定 */
export function installToyNpc(n, o, appearance = null) {
  if (!TOY_ENABLED) return null;
  const id = n.appearanceId || n.id || '', room = n.room || null, panic = () => (n.fear > 0 ? 'panic' : n.toyFace || 'normal');
  if (o.kind === 'capybara') {
    const J = n.P, look = o.look || {}, palette = look.fur ? { TOP: look.fur } : {}, I = new Install({ id, room, root: n.g, rig: n.rig, size: 1, make: () => new ToyCreature({ kind: 'capybara', base: n.rig, joints: { head: J.head, armL: J.hipL, armR: J.hipR, legL: J.shL, legR: J.shR }, palette }) });
    I.pose = () => { I.toy.setFace(panic()); }; return add(I);
  }
  const costume = /^bz26-[DC]\d/.test(id), I = new Install({ id, room, root: n.g, rig: n.rig, joints: n.P, head: n.P.head, body: 'npc', appearance, look: gone => stripLook(I.cached ||= toyLook(id, o.look || {}, { costume, room: n.room, title: o.title || '' }), gone) });
  let wasRacing = false;
  const hat = () => !!n.P.head.getObjectByName('wardrobe.headwear.beret') || !!n.P.head.getObjectByName('wardrobe.headwear.cap'); let had = false;
  if (['chiang', 'bz26-D12', 'bz26-D23'].includes(id)) { I.often = 0.4; const base = I.look; I.look = gone => { const h = hat(); if (h !== had) { had = h; I.cached = null; } return h ? stripLook(toyLook(id, o.look || {}, { costume, room: n.room, hat: true, title: o.title || '' }), gone) : base(gone); }; }
  I.pose = () => { const f = state.talkFocus, talking = !!f && late.dlg && !late.dlg.hidden && Math.hypot(f.x - n.g.position.x, f.z - n.g.position.z) < 0.6; I.toy.setFace(panic()); if (n.racing) crawl(n.P, null, n.rig, state.time * 7); else if (wasRacing) { n.rig.rotation.y = 0; n.P.head.rotation.set(0, 0, 0); } wasRacing = !!n.racing; return { talking, swim: !!n.racing, ...n.toyPose }; };
  return add(I);
}
/** 不是人的角色：kind 見 creature.js 的 CREATURES，joints 是原本模型的關節 */
export function installToyCreature({ id, kind, root, base, joints, palette, size = 1, room = null, pose }) {
  if (!TOY_ENABLED) return null;
  return add(new Install({ id, room, root, rig: base, size, make: () => new ToyCreature({ kind, base, joints, palette }), pose }));
}
/** 泳池裡來回游的人：在原本的群組裡加一副公仔骨架。回傳 stroke(相位)，每幀呼叫；沒啟用時回傳 null */
export function installToySwimmer({ id, root, hide, cap, trunks, room = null }) {
  if (!TOY_ENABLED) return null;
  const rig = new THREE.Group(), node = (x, y) => { const g = new THREE.Group(); g.position.set(x, y, 0); rig.add(g); return g; }, { shoulder: [sx, sy], hip: [hx, hy] } = BODIES.npc;
  rig.rotation.x = Math.PI / 2 - 0.16; rig.position.set(0, -0.06, -0.62); root.add(rig);
  const J = { shL: node(-sx, sy), shR: node(sx, sy), hipL: node(-hx, hy), hipR: node(hx, hy) }, head = node(0, 0.99), h = head.id % 2;
  add(new Install({ id, room, root, rig, hide, joints: J, head, body: 'npc', look: () => ({ parts: ['head.swim', h ? 'face.a' : 'face.b', 'top.bare', 'bottom.trunks'], palette: { SKIN: '#ffd9c6', CAP: cap, PANTS: trunks, SHIRT: '#fbfaf6', BROW: '#3a2a22', SOCK: '#ffffff', HAIR: '#3a2a22' } }), pose: () => ({ swim: true, speed: 0 }) }));
  return ph => crawl(J, head, rig, ph, 0.02);
}
/** 表情鍵 1 到 6（愛心、音符、驚嘆號、汗、星星、睡覺）：臉跟著變，站著不動時加一點動作 */
const MOOD = ['happy', 'happy', 'panic', 'panic', 'happy', 'closed'], MOOD_SEC = 3.4, mood = { i: 0, t: 0, wrapped: false };
function wrapEmote() { if (mood.wrapped || !late.roEmote) return; mood.wrapped = true; const show = late.roEmote; late.roEmote = i => { show(i); mood.i = i % 6; mood.t = MOOD_SEC; }; }
function emotePose(J, rig) {   // 疊加在這一幀剛擺好的姿勢上；主角的動作暫停時（開著換衣間、看攤位海報、開車）不能呼叫，否則會一直往上加
  const k = Math.min(1, (MOOD_SEC - mood.t) * 6, mood.t * 4), t = state.time, i = mood.i, z = (l, r) => { J.shL.rotation.z = -l; J.shR.rotation.z = r; };
  if (i === 0 || i === 4) { const a = 0.15 + k * (2.3 + 0.18 * Math.sin(t * 9)); z(a, a); rig.position.y += k * Math.abs(Math.sin(t * 7)) * 0.07; }
  else if (i === 1) { const s = Math.sin(t * 6); rig.rotation.z += k * 0.1 * s; J.head.rotation.z += k * 0.1 * s; z(0.15 + k * (0.55 + 0.35 * s), 0.15 + k * (0.55 - 0.35 * s)); }
  else if (i === 2) { z(0.15 + k * 0.8, 0.15 + k * 0.8); rig.position.y += Math.max(0, Math.sin((MOOD_SEC - mood.t) * 9)) * 0.12 * (mood.t > MOOD_SEC - 0.35 ? 1 : 0); }
  else if (i === 3) { J.shR.rotation.set(-0.3 * k, 0, 0.15 + k * (2.2 + 0.06 * Math.sin(t * 14))); J.head.rotation.z -= k * 0.1; }
  else { J.head.rotation.x += k * (0.24 + 0.04 * Math.sin(t * 2)); }
}
/** 主角。look 回傳目前造型：平常的衣服、泳裝、雄鷹 */
export function installToyPlayer({ player, rig, joints: J, head, look, appearance }) {
  if (!TOY_ENABLED) return null;
  const I = hero = new Install({ id: 'player', root: player, rig, joints: J, head, body: 'player', appearance, look: look || (() => heroLook()), often: 0.25 });
  let smile = 0, wasLap = false;
  I.pose = dt => {
    wrapEmote(); mood.t -= dt; if (!state.grounded && state.vy > 1 && !state.isEagle) smile = 0.9; smile -= dt;
    I.toy.setFace(mood.t > 0 ? MOOD[mood.i] : smile > 0 || state.roSitting ? 'happy' : 'normal');
    if (mood.t > 0 && !state.bzBoothBrowsing && !state.driving && I.speed < 0.3 && state.grounded && !state.swimming && !state.roSitting && !state.busy && !state.holdPang && !state.holdNaiwa && !state.holdUmbrella) emotePose(J, rig);
    const lap = state.swimming && (I.speed > 0.4 || state.racing); if (lap) crawl(J, head, rig, state.time * 6); else if (wasLap) rig.rotation.y = 0; wasLap = lap;
    const fly = state.isEagle && !state.grounded, air = !state.grounded && !state.swimming;
    if (fly) { const up = state.vy > 0, f = Math.sin(state.time * (up ? 14 : 5)) * (up ? 0.62 : 0.14); J.shL.rotation.set(0.12, 0, -1.5 - f); J.shR.rotation.set(0.12, 0, 1.5 + f); J.hipL.rotation.x = 0.55; J.hipR.rotation.x = 0.42; rig.rotation.x = up ? 0.35 : 0.62; }
    return { air: air && !fly, swim: !!state.swimming };
  };
  I.after = () => { if (state.isEagle && !state.grounded) { const up = state.vy > 0, g = Math.cos(state.time * (up ? 14 : 5)) * (up ? 0.5 : 0.1); I.toy.b.foreL.rotation.set(0, 0, 0.12 - g); I.toy.b.foreR.rotation.set(0, 0, -0.12 + g); } };
  return add(I);
}

let cursor = 0, idle = 0, place = null, arriving = 0;
const far = I => PREPARE_WITHIN < Infinity && I !== hero && Math.hypot(I.root.position.x - hero.root.position.x, I.root.position.z - hero.root.position.z) > PREPARE_WITHIN;
/** 有空的時候先把附近還沒出現過的人組好（一格一個），走近時才不會先看到舊模型。其他場景的人等進去再組 */
function prepare() {
  if (!MOBILE && detail === 2 && hero.toy && !hero.toy.geo[0]) { hero.toy.build(0); return true; }   // 電腦上的主角一開始玩就會用到近看版
  for (let i = 0; i < 16 && i < actors.length; i++) {
    const I = actors[cursor = (cursor + 1) % actors.length];
    if (I.toy.lod < 0 && (I.room || null) === place && !far(I)) { I.toy.useLod(1); I.show(true); return true; }
  }
  return false;
}
/** 每一幀，所有動作都擺好之後、畫面算出之前呼叫（core/loop.js） */
function tick(dt) {
  if (!ready) return;
  nextBoneFrame(); if (place !== (state.room || null)) { place = state.room || null; arriving = 20; }
  const t0 = performance.now(), limit = arriving-- > 0 ? SLICE_NEW_ROOM : SLICE, over = () => performance.now() - t0 > limit; let made = 0;
  while (pending.length && !over()) { const I = pending.shift(); I.start(); actors.push(I); made++; }   // 一百多個人分幾格裝好，不要全部擠在同一格
  camera.getWorldDirection(VIEW.ahead); VIEW.scale = renderer.domElement.height / renderer.getPixelRatio() / (2 * Math.tan(camera.fov * Math.PI / 360));
  const budget = { ok: () => !made || !over(), spend() { made++; } };
  for (const I of actors) I.update(dt, budget);
  if (!made && prepare()) made++;
  idle = made ? 0 : idle + 1;
  if (idle === 600) { forgetToyParts(); if (state.started && !navigator.connection?.saveData) wantDetail(); }   // 手機也趁有空先拿近看版，換衣間打開就是細的
}
if (TOY_ENABLED) { late.toyTick = tick; if (import.meta.env?.DEV || new URLSearchParams(location.search).has('debug')) window.__toy = { actors, count: () => actors.filter(a => a.shown).length }; }
