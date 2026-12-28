/**
 * 相機：走到哪拍到哪，分「自拍」和「拍風景」。拍風景時主角不入鏡，從他的眼睛看出去，焦段可以從廣角拉到望遠（拍動物、看遠處的人）。
 * 自拍：戶外、室內、穿雄鷹裝飛在空中都可以，背景就是現在站的地方，旁邊的同學也會入鏡。
 *
 * 開著的時候：
 *   - 借用 state.bzBoothBrowsing（閱讀視窗的鎖）：主角停住、畫面照樣更新。飛在空中就停在空中。
 *   - 鏡頭用 state.viewCam 放到主角前面。拖曳背景：整個人帶著鏡頭一起轉，上下換高低；滾輪或兩指調遠近。
 *   - 拖曳人物：把他放到畫面別的地方（u、v），靠近三分線會吸附，但一定完整入鏡。左右靠鏡頭轉向，上下靠移軸，建築才不會歪。
 *   - 背後有牆，鏡頭會自動靠近，不會穿牆（跟平常的鏡頭用同一份 state.OCC）。
 * 照片只在這台裝置上產生，不上傳。相框在 frame.js，拍照用 ui/culture/photo.js 的 shoot。
 */
import './selfie.css';
import * as THREE from 'three';
import { state } from '../../core/state.js';
import { late } from '../../core/late.js';
import { $ } from '../../core/dom.js';
import { camera, contextRecovery } from '../../core/engine.js';
import { camT, groundH, pos, vel } from '../../core/gameplay.js';
import { resetHeldInput } from '../../core/input.js';
import * as ROOMS from '../../core/rooms.js';
import { H, headCenter, player, shadowBlob, toyHero } from '../../actors/player.js';
import { NPCS } from '../../actors/npc.js';
import { pang } from '../../actors/pangolin.js';
import { toon, OUT } from '../../render/kit.js';
import { AU } from '../audio.js';
import { dlg, toast } from '../../ui/dialog.js';
import { SIZES, drawFrame, photoArea } from './frame.js';

const POSES = [['selfie', '伸手自拍'], ['yeah', '比 YA'], ['double', '雙手 YA'], ['side', '側臉舉手'], ['wave', '揮手'], ['cheer', '歡呼'], ['away', '看風景'], ['stand', '站好']], WINGS = [['cheer', '展翅'], ['wave', '揮翅膀'], ['away', '看風景'], ['stand', '站好']];
/** 人物放哪裡：代號、名稱、左右、上下（-1 到 1，0 是正中間） */
const SPOTS = [['mid', '置中', 0, 0], ['left', '左邊', -1 / 3, 0], ['right', '右邊', 1 / 3, 0], ['bl', '左下', -0.9, -0.9], ['br', '右下', 0.9, -0.9], ['tl', '左上', -0.9, 0.9], ['tr', '右上', 0.9, 0.9]];
const FRAMES = [['paper', '相紙'], ['grad', '畢業紫'], ['none', '不加框']], NAMES = Object.keys(SIZES);
/** 拍風景的焦段：1× 等於手機的主鏡頭（26mm） */
const LENS = [0.6, 1, 3, 8, 20], lensName = z => (z < 0.95 || (z < 9.95 && Math.abs(z - Math.round(z)) > 0.04) ? z.toFixed(1) : String(Math.round(z))) + '×';
const S = { mode: 'me', lens: 1, shot: 'selfie', pose: 'selfie', size: '4:5', frame: 'paper' };
let on = false, face = 0, tilt = 0.06, zoom = 1, t = 0, box = [0, 0, 1, 1], crop = [0, 0, 1, 1], photo = null, shooting = false, cramped = false;
let want = [0, 0], at = [0, 0], spot = 'mid', moving = false, body = [0, 0, 1, 1], away = 0;   // want 想放的位置、at 實際的位置、body 人物在畫面上的範圍 [左, 上, 右, 下]

/* ---------- 介面 ---------- */
const make = (tag, className, text) => { const n = document.createElement(tag); if (className) n.className = className; if (text) n.textContent = text; return n; };
const button = (text, fn, className) => { const b = make('button', className, text); b.type = 'button'; b.addEventListener('click', fn); return b; };
const ui = make('section'); ui.id = 'selfie'; ui.hidden = true; ui.tabIndex = -1; ui.setAttribute('role', 'dialog'); ui.setAttribute('aria-label', '自拍');
const view = make('div', 'view'), over = make('canvas'), grid = make('div', 'grid'), tip = make('p', 'tip'), flash = make('div', 'flash'), bar = make('div', 'bar'), poses = make('div', 'poses'), opts = make('div', 'opts'), left = make('div'), right = make('div');
const out = button('×', () => close(), 'out'); out.setAttribute('aria-label', '離開自拍'); tip.setAttribute('role', 'status');
const shotButton = button('', () => { S.shot = S.shot === 'selfie' ? 'full' : 'selfie'; if (S.shot === 'full' && S.pose === 'selfie') S.pose = 'yeah'; zoom = 1; settle('mid'); paint(); });
/** 換位置。角落要站遠一點，不然人太大放不進去 */
function settle(id) { const [, , u, v] = SPOTS.find(q => q[0] === id); spot = id; want = [u, v]; if (id !== 'mid' && id !== 'left' && id !== 'right') { S.shot = 'full'; if (S.pose === 'selfie') S.pose = 'yeah'; zoom = Math.max(zoom, 1.9); } }
const spotButton = button('', () => { const i = SPOTS.findIndex(q => q[0] === spot); settle(SPOTS[(i + 1) % SPOTS.length][0]); paint(); });
const sizeButton = button('', () => { S.size = NAMES[(NAMES.indexOf(S.size) + 1) % NAMES.length]; paint(); });
const frameButton = button('', () => { const list = FRAMES.filter(([id]) => id !== 'grad' || state.flags.has('suit_gown')); S.frame = list[(list.findIndex(([id]) => id === S.frame) + 1) % list.length][0]; paint(); });
const tabs = make('div', 'tabs'), tabMe = button('自拍', () => mode('me')), tabView = button('拍風景', () => mode('view')); tabs.append(tabMe, tabView);
const lens = make('div', 'lens'), slider = make('input'), lensButtons = LENS.map(z => { const b = button(lensName(z), () => setLens(z)); b.dataset.z = z; return b; });
slider.type = 'range'; slider.min = '0'; slider.max = '1'; slider.step = '0.002'; slider.setAttribute('aria-label', '焦段，左邊廣角、右邊望遠'); slider.addEventListener('input', () => setLens(LENS[0] * (LENS.at(-1) / LENS[0]) ** Number(slider.value)));
const lensRow = make('div', 'poses'); lensRow.append(...lensButtons); lens.append(slider, lensRow);
function setLens(z) { S.lens = clamp(z, LENS[0], LENS.at(-1)); slider.value = String(Math.log(S.lens / LENS[0]) / Math.log(LENS.at(-1) / LENS[0])); slider.setAttribute('aria-valuetext', lensName(S.lens)); for (const b of lensButtons) b.setAttribute('aria-pressed', String(Math.abs(Number(b.dataset.z) / S.lens - 1) < 0.03)); }
function mode(m) { S.mode = ui.dataset.mode = m; tilt = m === 'view' ? 0.04 : 0.06; hold(false); showHero(m === 'me'); paint(); }
/** 拍風景時主角和他的影子不入鏡 */
function showHero(yes) { player.visible = shadowBlob.visible = yes; if (yes) state.viewFov = state.viewFocus = state.farSight = null; }
const shutter = button('', () => snap(), 'shut'); shutter.setAttribute('aria-label', '拍照');
view.append(grid, over); left.append(shotButton, spotButton); right.append(sizeButton, frameButton); opts.append(left, shutter, right); bar.append(poses, lens, opts); ui.append(view, tip, out, tabs, bar, flash); document.body.append(ui);

const result = make('section'); result.id = 'selfieResult'; result.hidden = true; result.setAttribute('role', 'dialog'); result.setAttribute('aria-label', '拍好的照片');
const picture = make('img'), row = make('div'), said = make('p'); picture.alt = '剛剛拍的照片'; said.setAttribute('role', 'status');
const share = button('分享', () => send(), 'main'), save = button('下載照片', () => keep(), 'main'), again = button('再拍一張', () => { result.hidden = true; shutter.focus(); }), done = button('回到校園', () => { result.hidden = true; close(); });
row.append(share, save, again, done, said); result.append(picture, row); document.body.append(result);

const today = () => { const d = new Date(); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`; };
const info = () => ({ frame: S.frame, place: $('locname').textContent || '政大校園', date: today(), flip: S.mode === 'me' && at[0] > 0.2 && at[1] < -0.1 });
function paint() {
  const list = state.isEagle ? WINGS : POSES; if (!list.some(([id]) => id === S.pose)) S.pose = list[0][0];
  poses.replaceChildren(...list.map(([id, name]) => { const b = button(name, () => { S.pose = id; if (id === 'selfie' && S.shot !== 'selfie') { S.shot = 'selfie'; zoom = 1; settle('mid'); } paint(); }); b.setAttribute('aria-pressed', String(id === S.pose)); return b; }));
  const scenic = S.mode === 'view'; poses.hidden = shotButton.hidden = spotButton.hidden = scenic; lens.hidden = !scenic; tabMe.setAttribute('aria-pressed', String(!scenic)); tabView.setAttribute('aria-pressed', String(scenic)); if (scenic) setLens(S.lens);
  shotButton.textContent = S.shot === 'selfie' ? '近拍' : '全身'; shotButton.setAttribute('aria-label', `距離：${shotButton.textContent}，按一下切換`);
  const where = SPOTS.find(q => q[0] === spot)?.[1] || '自訂'; spotButton.textContent = where; spotButton.setAttribute('aria-label', `人物位置：${where}，按一下切換`);
  sizeButton.textContent = S.size; sizeButton.setAttribute('aria-label', `尺寸 ${S.size}，按一下切換`); const name = FRAMES.find(([id]) => id === S.frame)[1]; frameButton.textContent = name; frameButton.setAttribute('aria-label', `相框：${name}，按一下切換`);
  layout();
}
/** 觀景窗放在工具列旁邊：手機橫拿時工具列在右邊，其他時候在下面 */
function layout() {
  if (!on) return; const W = innerWidth, HH = innerHeight, side = W > HH * 1.2 && HH < 560; ui.classList.toggle('side', side);
  const [w, h] = SIZES[S.size], top = side ? 10 : 78, roomW = W - 24 - (side ? bar.offsetWidth : 0), roomH = Math.max(120, HH - top - (side ? 10 : bar.offsetHeight + 6)), k = Math.min(roomW / w, roomH / h), cw = w * k, ch = h * k, x = 12 + (roomW - cw) / 2, y = top + (roomH - ch) / 2;
  box = [x, y, cw, ch]; Object.assign(view.style, { left: x + 'px', top: y + 'px', width: cw + 'px', height: ch + 'px' });
  const d = Math.min(2, devicePixelRatio || 1); over.width = Math.round(cw * d); over.height = Math.round(ch * d); drawFrame(over.getContext('2d'), over.width, over.height, info());
  const [a, b, c, e] = photoArea(cw, ch, S.frame); crop = [x + a, y + b, c, e]; Object.assign(grid.style, { left: a + 'px', top: b + 'px', width: c + 'px', height: e + 'px' });
}

/* ---------- 鏡頭 ---------- */
const eye = new THREE.Vector3(), aim = new THREE.Vector3(), way = new THREE.Vector3(), look = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), ray = new THREE.Raycaster(), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const snapTo = v => { for (const q of [-1 / 3, 0, 1 / 3]) if (Math.abs(v - q) < 0.055) return q; return v; };
/** 側臉舉手：身體轉多少、離鏡頭遠的那隻手往哪裡舉。手短頭大，要把手臂稍微拉長（reach，公尺）才不會被臉擋住 */
const SIDE = { turn: 0.95, arm: [0.72, 2.42], reach: 0.165, head: [-0.16, -0.08] };
let toward = 1;
function place() { if (S.mode === 'view') gaze(); else pose3(); }
/** 拍風景：鏡頭在主角眼睛的位置，face、tilt 是看的方向 */
const focus = new THREE.Vector3();
function gaze() {
  const [cx, cy, cw, ch] = crop, f = Math.max(cw, ch) / 36 * 26 * S.lens; at = [0, 0]; cramped = false; player.visible = shadowBlob.visible = false;
  eye.set(pos.x, pos.y + 1.05, pos.z); way.set(-Math.sin(face) * Math.cos(tilt), Math.sin(tilt), -Math.cos(face) * Math.cos(tilt)); look.copy(eye).addScaledVector(way, 10); aim.copy(look);
  state.viewFov = 2 * Math.atan(innerHeight / 2 / f) * 180 / Math.PI; state.farSight = Math.max(1, S.lens * 1.6); camera.fov = state.viewFov; camera.setViewOffset(innerWidth, innerHeight, innerWidth / 2 - (cx + cw / 2), innerHeight / 2 - (cy + ch / 2), innerWidth, innerHeight);
  /* 拉近看遠處：影子改算在看的那個地方。四公尺一格，影子才不會一直抖 */
  if (S.lens > 2.5 && !state.room) { let far = 120; if (state.OCC?.length) { ray.set(eye, way); ray.far = 120; const hit = ray.intersectObjects(state.OCC, false)[0]; if (hit) far = hit.distance; } if (way.y < -0.004) far = Math.min(far, (eye.y - groundH(pos.x, pos.z)) / -way.y); focus.copy(eye).addScaledVector(way, far); focus.x = Math.round(focus.x / 4) * 4; focus.z = Math.round(focus.z / 4) * 4; state.viewFocus = focus; } else state.viewFocus = null;
  state.viewCam = [eye.x, eye.y, eye.z, look.x, look.y, look.z]; camT.set(pos.x, pos.y + 0.9, pos.z);
}
/** 鏡頭中央對準了誰：人、水豚、穿山甲。被牆擋住的不算 */
const spotV = new THREE.Vector3(), room = () => state.room || null; let seen = '', lookAgain = 0;
function subject() {
  if (performance.now() < lookAgain) return seen; lookAgain = performance.now() + 180; seen = ''; let best = 0.1, who = null, dist = 0;
  const test = (x, y, z, name) => { spotV.set(x, y, z).sub(eye); const d = spotV.length(); if (d < 1.2 || d > 220 || 1.4 / d * Math.max(crop[2], crop[3]) / 36 * 26 * S.lens < crop[3] * 0.1) return; spotV.divideScalar(d); const off = Math.acos(clamp(spotV.dot(way), -1, 1)) * S.lens, reach = Math.max(0.1, 0.6 / d * S.lens); if (off / reach < 1 && off < best + reach) { if (who && off > best) return; best = off; who = name; dist = d; focusOn.copy(spotV); } };
  for (const n of NPCS) if ((n.room || null) === room() && n.g.visible && n.rig.visible) test(n.g.position.x, n.g.position.y + (n.kind === 'capybara' ? 0.55 : 0.85), n.g.position.z, n.tag ? n.title || '' : n.title);
  if (!room() && pang?.visible) test(pang.position.x, pang.position.y + 0.35, pang.position.z, '穿山甲');
  if (!who) return seen; if (state.OCC?.length) { ray.set(eye, focusOn); ray.far = dist - 0.6; if (ray.far > 0 && ray.intersectObjects(state.OCC, false)[0]) return seen; }
  return (seen = `對準了：${who}，約 ${Math.round(dist)} 公尺`);
}
const focusOn = new THREE.Vector3();
function pose3() {
  const near = S.shot === 'selfie', flying = state.isEagle && !state.grounded, tan = Math.tan(camera.fov * Math.PI / 360), hat = toyHero?.toy?.look.parts[0] === 'head.gcap', tall = near ? (hat ? 1.5 : 1.34) : 2.0, wide = near ? (hat ? 1.3 : 1.12) : 1.35, [cx, cy, cw, ch] = crop;
  const goal = Math.max(tall / (2 * tan * ch / innerHeight), wide / (2 * tan * cw / innerHeight)) * zoom + (flying ? 0.4 : 0);
  aim.set(pos.x, pos.y + (near ? (hat ? 0.9 : 0.87) : 0.74) + (flying ? 0.05 : 0), pos.z); const e = tilt - (flying ? 0.22 : 0); way.set(Math.sin(face) * Math.cos(e), Math.sin(e), Math.cos(face) * Math.cos(e));
  let d = goal; if (state.OCC?.length) { ray.set(aim, way); ray.far = goal + 0.35; const hit = ray.intersectObjects(state.OCC, false)[0]; if (hit) d = Math.max(0.55, hit.distance - 0.3); }
  eye.copy(aim).addScaledVector(way, d); const RC = ROOMS.current?.def?.camera;
  if (RC) { if (Number.isFinite(RC.x0)) eye.x = clamp(eye.x, RC.x0, RC.x1); if (Number.isFinite(RC.z0)) eye.z = clamp(eye.z, RC.z0, RC.z1); if (RC.ceil) eye.y = Math.min(RC.ceil, eye.y); }
  eye.y = Math.max(eye.y, groundH(eye.x, eye.z) + 0.12); d = eye.distanceTo(aim); cramped = d < goal * 0.72;
  /* 人物在畫面上多大，算出還能往旁邊移多少；近拍時下半身可以出鏡 */
  const f = innerHeight / 2 / tan, px = f / d, edge = Math.min(1, Math.abs(want[0])), sec = Math.hypot(1, cw / 2 / f), grow = 1 + (sec - 1) * edge;   // 廣角鏡頭越靠邊，人會被拉得越大
  const hw = (state.isEagle ? 0.68 : hat ? 0.58 : 0.52) * px * (1 + (sec * sec - 1) * edge) + 6, up = (near ? 0.62 : 0.74) * px * grow + 4, down = (near ? 0.3 : 0.84) * px * grow + 4, X = Math.max(0, 1 - hw / (cw / 2)), top = Math.max(0, 1 - up / (ch / 2)), low = Math.max(0, 1 - down / (ch / 2));
  at = [clamp(snapTo(want[0]), -X, X), clamp(snapTo(want[1]), -low, top)]; const sx = at[0] * cw / 2, sy = at[1] * ch / 2, mx = cx + cw / 2 + sx, my = cy + ch / 2 - sy; body = [mx - hw, my - up, mx + hw, my + down];
  look.copy(aim).sub(eye).applyAxisAngle(UP, Math.atan(sx / f)).add(eye); camera.setViewOffset(innerWidth, innerHeight, innerWidth / 2 - (cx + cw / 2), innerHeight / 2 - my, innerWidth, innerHeight);
  if (S.pose === 'side' || S.pose === 'away') { if (Math.abs(at[0]) > 0.02) toward = at[0] > 0 ? -1 : 1; } const turn = toward * (S.pose === 'away' ? 2.3 : S.pose === 'side' ? SIDE.turn : 0); away += (turn - away) * 0.2; if (Math.abs(turn - away) < 0.01) away = turn;   // 看風景、側臉：臉朝畫面空的那一邊
  state.viewCam = [eye.x, eye.y, eye.z, look.x, look.y, look.z]; player.rotation.y = face + away; camT.set(pos.x, pos.y + 0.9, pos.z);
}

/* ---------- 姿勢：每一幀在公仔更新之前擺好 ---------- */
let fingers = null;
/** 比 YA 的兩根手指，left、right 哪一隻手要比 */
function victory(left, right) {
  if (!fingers && (left || right) && toyHero?.toy?.b) {
    const skin = toon('#ffd9c6'), inner = new THREE.CapsuleGeometry(0.0185, 0.07, 6, 12), outer = new THREE.CapsuleGeometry(0.026, 0.07, 6, 12);
    fingers = ['foreL', 'foreR'].map(bone => { const g = new THREE.Group(); g.userData.toySkip = true; for (const a of [-0.3, 0.3]) for (const [q, m] of [[outer, OUT], [inner, skin]]) { const f = new THREE.Mesh(q, m); f.position.set(Math.sin(a) * 0.06, -Math.cos(a) * 0.06, 0); f.rotation.z = a; g.add(f); } g.position.set(0, -0.118, 0.004); toyHero.toy.b[bone].add(g); return g; });
  }
  if (fingers) { fingers[0].visible = left; fingers[1].visible = right; }
}
let palms = null;
/** 學士服袖子寬，手舉起來會整隻縮進去：在袖口外補一個手掌 */
function palm(left, right) {
  if (!palms && (left || right) && toyHero?.toy?.b) palms = ['foreL', 'foreR'].map(bone => { const g = new THREE.Group(); g.userData.toySkip = true; for (const [r, m] of [[0.0505, OUT], [0.043, toon('#ffd9c6')]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), m); b.scale.set(0.95, 1.12, 0.95); b.position.y = -0.138; const f = new THREE.Mesh(new THREE.CapsuleGeometry(r * 0.42, 0.03, 4, 10), m); f.position.set(0, -0.135, 0.044); f.rotation.x = -0.7; g.add(b, f); } toyHero.toy.b[bone].add(g); return g; });
  if (palms) { palms[0].visible = left; palms[1].visible = right; }
}
const reach = [0, 0];
/** 把前臂往外推一點，手臂看起來比較長 */
function stretch(l, r, k = 1) {
  const toy = toyHero?.toy; if (!toy?.b) return; [l, r].forEach((v, i) => { if (!v && !reach[i]) return; reach[i] += (v - reach[i]) * k; if (!v && reach[i] < 0.002) reach[i] = 0; toy.b[i ? 'foreR' : 'foreL'].position.y = toy.B.elbow - reach[i]; });
}
function pose(dt) {
  if (S.mode === 'view') return; t += dt; const k = 1 - Math.exp(-dt * 11), w = Math.sin(t * 7) * 0.16, b = Math.sin(t * 2) * 0.025, go = (j, x, y, z) => { j.rotation.x += (x - j.rotation.x) * k; j.rotation.y += (y - j.rotation.y) * k; j.rotation.z += (z - j.rotation.z) * k; };
  const flying = state.isEagle && !state.grounded, hands = state.holdPang || state.holdNaiwa || state.holdUmbrella, out = state.isEagle ? 0.3 : 0.16; let L = [0, 0, -out - b], R = [0, 0, out + b], head = [0, 0, 0];
  let bend = null;   // 手肘：[往前彎, 往旁彎]，左右各一
  if (S.pose === 'selfie') { R = [-1.62, 0, 0.42]; head = [0, 0.08, -0.07]; }
  else if (S.pose === 'yeah') { R = [0.42, 0, 1.62]; bend = [null, [0, 1.3]]; head = [0, 0, -0.1]; }          // 手肘往外、前臂立起來，手停在臉頰旁
  else if (S.pose === 'double') { L = [0.42, 0, -1.62]; R = [0.42, 0, 1.62]; bend = [[0, -1.3], [0, 1.3]]; head = [0.02, 0, Math.sin(t * 2.2) * 0.05]; }
  else if (S.pose === 'wave') { R = [0.16, 0, 2.2 + w]; head = [0, 0, -0.06]; }
  else if (S.pose === 'cheer') { const z = state.isEagle ? 1.75 : 2.6; L = [0.1, 0, -z + w * 0.4]; R = [0.1, 0, z - w * 0.4]; head = [-0.06, 0, 0]; }
  else if (S.pose === 'side') { const up = [SIDE.arm[0], 0, toward * (SIDE.arm[1] + w * 0.25)]; if (toward > 0) R = up; else L = up; bend = toward > 0 ? [null, [0, 0]] : [[0, 0], null]; head = [SIDE.head[0], toward * SIDE.head[1], 0]; }
  else if (S.pose === 'away') head = [-0.1, 0, 0];
  const free = !hands && !flying, person = !state.isEagle;
  if (free) { go(H.shL, ...L); go(H.shR, ...R); go(H.hipL, 0, 0, 0); go(H.hipR, 0, 0, 0); } go(H.head || headCenter, ...head); state.selfieArms = free && person ? bend : null; const long = free && person && S.pose === 'side' ? SIDE.reach : 0; stretch(toward < 0 ? long : 0, toward > 0 ? long : 0, k);
  const sleeve = long && toyHero?.toy?.look.parts.includes('p_gown'); palm(!!sleeve && toward < 0, !!sleeve && toward > 0);
  victory(free && person && S.pose === 'double', free && person && (S.pose === 'yeah' || S.pose === 'double')); state.selfieFace = S.pose === 'stand' || S.pose === 'away' ? 'normal' : 'happy';
}
const toyTick = late.toyTick;
late.toyTick = dt => { if (on) pose(dt); toyTick?.(dt); };
/** 畫面更新之後才放鏡頭會慢一幀，拖曳時看不出來 */
let flipped = false, notice = '', until = 0;
function follow() { if (!on) return; place(); const flip = info().flip; if (flip !== flipped) { flipped = flip; if (S.frame === 'none') layout(); } const words = performance.now() < until ? notice : cramped ? '這裡有點窄，拖曳背景轉個方向看看' : S.mode === 'view' ? subject() || '拖曳看四周，兩指或滾輪拉遠拉近' : S.size === '16:9' && innerHeight > innerWidth ? '把手機轉橫，觀景窗會更大' : '拖曳人物換位置，拖曳背景換方向'; if (tip.textContent !== words) tip.textContent = words; requestAnimationFrame(follow); }

/* ---------- 開關 ---------- */
function blocked() {
  if (!state.started || state.busy || state.bzBoothBrowsing || state.recoveryOpen || !dlg.hidden || !$('mapw').hidden || contextRecovery.lost) return '現在不能自拍，忙完再來';
  if (state.driving) return '開車不要自拍，先下車'; if (state.racing) return '比賽中，游完再拍'; if (state.swimming) return '在水裡手機會濕，上岸再拍'; return '';
}
function open() {
  const why = blocked(); if (why) { if (state.started && !state.busy) toast(why); return; }
  resetHeldInput(); vel.set(0, 0, 0); state.vy = 0; state.bzBoothBrowsing = true; on = true; zoom = 1; tilt = 0.06; away = 0; settle('mid'); face = state.yaw; if (S.frame === 'grad' && !state.flags.has('suit_gown')) S.frame = 'paper';
  document.body.classList.add('selfie'); ui.hidden = false; if (S.mode === 'view') showHero(false); paint(); place(); follow(); ui.focus(); AU.sfx('chime');
}
function close() {
  if (!on) return; on = false; showHero(true); ui.hidden = result.hidden = true; document.body.classList.remove('selfie'); camera.clearViewOffset(); state.viewCam = null; state.selfieFace = state.selfieArms = null; state.bzBoothBrowsing = false; victory(false, false); palm(false, false); stretch(0, 0);
  (H.head || headCenter).rotation.set(0, 0, 0); player.rotation.y = S.mode === 'view' ? face + Math.PI : face; state.yaw = S.mode === 'view' ? face : face + Math.PI; resetHeldInput(); $('selfieOpen').focus({ preventScroll: true });
}
$('selfieOpen').addEventListener('click', open);
addEventListener('resize', () => requestAnimationFrame(layout));   // 手機轉向也會走到這裡
 addEventListener('nccu-context-lost', close);

/* ---------- 拖曳、縮放、鍵盤 ---------- */
const fingersDown = new Map(); let spread = 0;
const span = () => { const [a, b] = [...fingersDown.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }, setZoom = z => { if (S.mode === 'view') { setLens(S.lens * zoom / z); return; } zoom = clamp(z, 0.8, S.shot === 'selfie' ? 3 : 7); };
const onBody = e => e.clientX > body[0] - 8 && e.clientX < body[2] + 8 && e.clientY > body[1] - 8 && e.clientY < body[3] + 8, hold = v => { moving = v; grid.classList.toggle('on', v); };
ui.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; fingersDown.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { ui.setPointerCapture(e.pointerId); } catch { /* 指標已經離開 */ } if (fingersDown.size === 2) { spread = span(); hold(false); } else if (S.mode === 'me' && onBody(e)) { want = [...at]; hold(true); } });
ui.addEventListener('pointermove', e => { const p = fingersDown.get(e.pointerId); if (!p) return; if (fingersDown.size === 1 && moving) { want = [clamp(want[0] + (e.clientX - p.x) / (crop[2] / 2), -1, 1), clamp(want[1] - (e.clientY - p.y) / (crop[3] / 2), -1, 1)]; if (spot) { spot = ''; spotButton.textContent = '自訂'; } } else if (fingersDown.size === 1 && S.mode === 'view') { const f = Math.max(crop[2], crop[3]) / 36 * 26 * S.lens; face += (e.clientX - p.x) / f; tilt = clamp(tilt + (e.clientY - p.y) / f, -1.4, 1.4); } else if (fingersDown.size === 1) { face -= (e.clientX - p.x) * 0.006; tilt = Math.max(-0.12, Math.min(0.75, tilt + (e.clientY - p.y) * 0.004)); } p.x = e.clientX; p.y = e.clientY; if (fingersDown.size === 2) { const s = span(); if (s > 10) { setZoom(zoom * spread / s); spread = s; } } });
for (const n of ['pointerup', 'pointercancel']) ui.addEventListener(n, e => { fingersDown.delete(e.pointerId); hold(false); });
ui.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !fingersDown.size) ui.style.cursor = S.mode === 'me' && onBody(e) ? 'move' : 'grab'; });
ui.addEventListener('wheel', e => { e.preventDefault(); setZoom(zoom * Math.exp(e.deltaY * 0.001)); }, { passive: false });
addEventListener('keydown', e => {
  if (!on) return; if (e.key === 'Escape') { if (!result.hidden) { result.hidden = true; shutter.focus(); } else close(); return; }
  if (!result.hidden || e.target.closest?.('.poses,.opts,.lens,.tabs')) return; if (S.mode === 'view') { const step = 0.12 / S.lens, dx = { ArrowLeft: 1, ArrowRight: -1 }[e.key], dy = { ArrowUp: 1, ArrowDown: -1 }[e.key], z = { '+': 1.15, '=': 1.15, '-': 1 / 1.15 }[e.key]; if (dx) face += dx * step; if (dy) tilt = clamp(tilt + dy * step, -1.4, 1.4); if (z) setLens(S.lens * z); if (dx || dy || z) e.preventDefault(); return; } const turn = { ArrowLeft: -0.14, ArrowRight: 0.14 }[e.key], lean = { ArrowUp: 0.07, ArrowDown: -0.07 }[e.key]; if (turn) face += turn; if (lean) tilt = Math.max(-0.12, Math.min(0.75, tilt + lean)); if (turn || lean) e.preventDefault();
});

/* ---------- 拍照、下載、分享 ---------- */
async function snap() {
  if (shooting || !on) return; shooting = true; shutter.disabled = true;
  const [W, HH] = SIZES[S.size], [x, y, w, h] = photoArea(W, HH, S.frame), scene = ROOMS.activeScene(), words = info(), marks = scene.children.filter(o => o.visible && /^culture-(?!prop-)/.test(o.name));   // 任務的光圈和足跡不要入鏡
  try {
    const { shoot } = await import('../../ui/culture/photo.js'); place(); const c = camera.clone(); c.clearViewOffset(); c.fov = 2 * Math.atan(Math.tan(camera.fov * Math.PI / 360) * crop[3] / innerHeight) * 180 / Math.PI; c.aspect = w / h; c.position.copy(eye); c.lookAt(look); c.setViewOffset(1000 * w / h, 1000, 0, at[1] * 500, 1000 * w / h, 1000); c.updateMatrixWorld();
    marks.forEach(o => { o.visible = false; }); let shot; const wait = shoot(scene, c, { w: Math.round(w), h: Math.round(h), long: Math.round(Math.max(w, h)), weather: true }); requestAnimationFrame(() => marks.forEach(o => { o.visible = true; })); shot = await wait;
    flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go'); AU.sfx('gem');
    const page = make('canvas'), top = make('canvas'), g = page.getContext('2d'); page.width = top.width = W; page.height = top.height = HH; g.drawImage(shot, x, y, w, h); drawFrame(top.getContext('2d'), W, HH, words); g.drawImage(top, 0, 0);
    const blob = await new Promise((ok, no) => page.toBlob(b => (b ? ok(b) : no(new Error('沒有照片'))), 'image/jpeg', 0.92)); shot.width = shot.height = page.width = page.height = top.width = top.height = 0;   // Safari 的畫布總量有上限
    if (photo) URL.revokeObjectURL(photo.url); const name = `gaiacraft-${words.date.replaceAll('.', '')}-${S.size.replace(':', 'x')}.jpg`; photo = { blob, name, url: URL.createObjectURL(blob), file: new File([blob], name, { type: 'image/jpeg' }) };
    picture.src = photo.url; said.textContent = ''; let can = false; try { can = !!navigator.canShare?.({ files: [photo.file] }); } catch { /* 不能分享檔案 */ } share.hidden = !can; save.className = can ? '' : 'main'; result.hidden = false; (can ? share : save).focus();
  } catch (error) { console.warn('[selfie]', error); notice = '這張沒拍好，再按一次'; until = performance.now() + 3000; marks.forEach(o => { o.visible = true; }); } finally { shooting = false; shutter.disabled = false; }
}
async function send() { try { await navigator.share({ files: [photo.file], title: '蓋亞造界自拍' }); } catch (error) { if (error.name !== 'AbortError') said.textContent = '這裡不能直接分享，先下載照片再貼上社群。'; } }
async function keep() {
  try { if (late.savePhoto) { said.textContent = await late.savePhoto(photo) || ''; return; } const a = make('a'); a.href = photo.url; a.download = photo.name; document.body.append(a); a.click(); a.remove(); said.textContent = '沒有開始下載的話，長按照片也可以儲存。'; } catch { said.textContent = '沒有存成，長按照片也可以儲存。'; }
}
if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) window.__selfie = { S, open, close, snap, paint, turn: v => { face = v; }, SIDE, mode, lens: v => setLens(v), gazeAt: (x, y, z) => { const dx = x - eye.x, dy = y - eye.y, dz = z - eye.z; face = Math.atan2(-dx, -dz); tilt = Math.atan2(dy, Math.hypot(dx, dz)); }, info: () => ({ on, tip: tip.textContent, fov: camera.fov, cramped, eye: eye.toArray(), aim: aim.toArray(), at, body, crop, zoom }), settle, put: (u, v) => { want = [u, v]; spot = ''; }, zoom: v => setZoom(v) };
