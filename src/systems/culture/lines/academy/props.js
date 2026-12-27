/**
 * 學院探索放在草地上和達賢 2 樓的東西。格式看 systems/culture/sets.js 開頭；造型在 trail.js、board.js、crowd.js。
 * 小路一直都在。玩家寫完答案之後，小路會照他選的答案長成不一樣的樣子，而且一直留著。
 */
import * as THREE from 'three';
import { late } from '../../../../core/late.js';
import { basic, canvasTex } from '../../../../render/kit.js';
import { mold } from '../../../../world/past/bits.js';
import { boardFace, boardWood } from './board.js';
import { strollers } from './crowd.js';
import { chapters, activities, places } from './line.json';
import { ENDS, ORIGIN, clockFace, dirt, flagCloths, flagPole, note, offTrail, signText, signWood, tree } from './trail.js';

const did = s => `culture_academy_${s}`, DAH = 'dah-hsian-2f', ANSWER = 'academy-answer';
const bit = mold, nothing = () => new THREE.Group();
/** 這一步做過了沒。看現在走到哪一步，不看單一旗標：後面的做完了，前面的就算做過 */
const ORDER = chapters[0].steps.map(s => s.id);
export const past = (ask, id) => { const s = ask.step('academy'); return s === 'done' || ORDER.indexOf(s) > ORDER.indexOf(id); };
const during = (from, to) => ask => past(ask, from) && !past(ask, to);
const LAWN = { room: null, x: ORIGIN.x, y: 0, z: ORIGIN.z };
const TREE = [-7.4, -3.4], SIGN = [-11.6, 1.7];

/* ---------- 你剛剛走哪一條回來的？ ---------- */
const back = chapters[0].steps.find(s => s.id === 'album').intro, SAW = back.indexOf('……好，不用說，我記下來了。');
let step = '', used = false, people = [];
/** 人物名單。用到才拿，看玩法介面的測試頁上沒有遊戲本體 */
const crew = () => import('../../../../actors/npc.js').then(m => { people = m.NPCS; });
function watchWay() { if (step !== 'album' || SAW < 0) { used = false; return; } const { pos } = late, x = pos.x - ORIGIN.x, z = pos.z - ORIGIN.z; if (Math.abs(x) < 11 && offTrail(x, z) < 1.3) used = true; back[SAW] = used ? '……小路。連你都走小路！我多記一筆。' : '……鋪好的路？你是今天第一個。'; }

function lawn() {
  const g = bit(h => { dirt(h, 1); h.at(TREE[0], 0, TREE[1], 0, () => tree(h, 1.12)); const was = h.m; h.m = h.mat(SIGN[0], 0, SIGN[1], -1.05, 0.24); signWood(h); h.m = was; }), s = new THREE.Group(); s.add(signText()); s.position.set(SIGN[0], 0, SIGN[1]); s.rotation.set(0, -1.05, 0.24); g.add(s); return g;
}
/** 飄著的筆記：離地一公尺，慢慢搖 */
const page = (id, seed) => ({ id: `academy-note-${id}`, place: `academy-page-${id}`, when: ask => during('asked', 'pages')(ask) && !ask.got(did('pages'), id), build() { const g = new THREE.Group(), m = note(seed); const [x, , z, u, , w] = places[`academy-page-${id}`].look; m.position.y = 1.15; m.rotation.set(0, Math.atan2(x - u, z - w), 0.12); m.userData.face = m.rotation.y; g.add(m); g.userData.m = m; return g; },
  tick(g, t) { const m = g.userData.m; m.position.y = 1.15 + Math.sin(t * 1.7 + seed) * 0.13; m.rotation.set(Math.sin(t * 2.1 + seed) * 0.2, m.userData.face + Math.sin(t * 0.9 + seed) * 0.7, 0.12 + Math.sin(t * 1.3) * 0.16); } });
/** 測量旗和地上的記號：還沒插的地方有記號，插了就換成旗子。全部是一件，插一支就重蓋一次（不到一毫秒），才不會四支旗畫十幾次。語安看完就收走 */
const FLAGS = [['a', '0', -1.5, -0.9, 0.5], ['b', '27', -1.2, 0.9, 0.5], ['c', '66', 1.2, 0.9, -0.4], ['d', '93', 1, -1.1, -0.9]].map(([id, text, dx, dz, turn]) => { const p = places[`academy-flag-${id}`]; return { id, text, turn, x: p.x + dx - ORIGIN.x, z: p.z + dz - ORIGIN.z, mx: p.x - ORIGIN.x, mz: p.z - ORIGIN.z }; });
const flags = new THREE.Group(); let planted = '';
function plant(ask) {
  if (past(ask, 'album') || !past(ask, 'told')) return false; const now = FLAGS.map(f => +(past(ask, 'measure') || ask.got(did('measure'), f.id))).join(''); if (now === planted) return true; planted = now;
  flags.traverse(o => { o.geometry?.dispose(); if (o.material?.map) { o.material.map.dispose(); o.material.dispose(); } }); flags.clear(); const up = FLAGS.filter((_, i) => now[i] === '1');
  flags.add(bit(h => { for (const f of up) h.at(f.x, 0, f.z, f.turn, () => flagPole(h)); h.ground(() => { for (const f of FLAGS) if (!up.includes(f)) h.at(f.mx, 0, f.mz, 0, () => { for (const r of [0.785, -0.785]) h.flat(0, 0.045, 0, 0.17, 1.15, '#c9533d', r); for (let i = 1; i < 16; i += 2) { const a = i / 16 * 6.283; h.flat(Math.sin(a) * 0.95, 0.045, Math.cos(a) * 0.95, 0.3, 0.1, '#f2c84b', a); } }); }); }));
  if (up.length) flags.add(flagCloths(up)); return true;
}

/** 數人板：黑板架，上面畫著岔路 */
function easel() {
  const g = bit(h => { for (const s of [-1, 1]) h.rod([s * 0.46, 0, 0.2], [s * 0.4, 1.62, -0.06], 0.035, '#8a6a42', 0.012, 6); h.rod([0, 0, -0.55], [0, 1.5, -0.08], 0.035, '#8a6a42', 0.012, 6); h.box(0, 1.08, 0.05, 1.12, 0.84, 0.05, '#8a6a42', 0.016, 0, 0, -0.16); h.box(0, 0.64, 0.14, 0.9, 0.05, 0.1, '#a57a4f', 0.01); }), W = 224, H = 160;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.72), basic({ map: canvasTex(W, H, c => { c.fillStyle = '#3f5f52'; c.fillRect(0, 0, W, H); c.strokeStyle = '#f4f1ea'; c.lineWidth = 7; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(34, 132); c.lineTo(34, 84); c.moveTo(34, 84); c.lineTo(34, 28); c.lineTo(140, 28); c.stroke(); c.strokeStyle = '#f2c84b'; c.setLineDash([12, 12]); c.beginPath(); c.moveTo(34, 88); c.quadraticCurveTo(90, 92, 146, 50); c.stroke(); c.fillStyle = '#f4f1ea'; c.font = '900 36px "M PLUS Rounded 1c","Noto Sans TC",sans-serif'; c.textAlign = 'center'; c.fillText('幾個人？', 142, 134); }) })); m.position.set(0, 1.085, 0.082); m.rotation.x = -0.16; g.add(m); return g;
}

/* ---------- 語安背上的便條紙：從頭到尾都在，只有她自己不知道 ---------- */
const sticky = () => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.21), basic({ side: THREE.DoubleSide, map: canvasTex(96, 96, (c, w) => { c.fillStyle = '#ffe27a'; c.fillRect(0, 0, w, w); c.strokeStyle = '#2a2c4a'; c.lineWidth = 5; c.strokeRect(2, 2, w - 4, w - 4); c.fillStyle = '#2a2c4a'; c.textAlign = 'center'; c.font = '900 27px "M PLUS Rounded 1c","Noto Sans TC",sans-serif'; c.fillText('題目', w / 2, 34); c.lineWidth = 4; for (const y of [52, 66, 80]) { c.beginPath(); c.moveTo(16, y); c.lineTo(w - 18, y); c.stroke(); } }) })); g.userData.toySkip = true; g.add(m); return g; };
function wear(id, place, front, when) {
  const put = g => { const n = people.find(x => x.id === id), s = g.userData.s; if (!n || s.parent === n.rig) return; n.rig.add(s); };
  return { id: `academy-sticky-${place}${front ? '-front' : ''}`, place, when, build() { const g = new THREE.Group(), s = sticky(); g.userData.s = s; if (front) { s.position.set(0.02, 1.17, 0.315); s.rotation.set(-0.3, 0, 0.12); } else { s.position.set(0.02, 0.55, -0.24); s.rotation.set(0.05, Math.PI, -0.1); } crew().then(() => put(g)); return g; }, tick(g) { put(g); } };
}

/** 最後一段的鏡頭繞到語安背後，才看得到那張紙。她會轉向玩家，所以要用到的那一刻才算（陣列的數字換成 getter） */
const behind = chapters[0].steps.find(s => s.id === 'complete').outroLook, usual = [...behind];
const from = fn => () => { const n = people.find(x => x.id === 'culture-academy-yuan-dah'); return n ? fn(n.g.position, n.g.rotation.y - 0.32) : null; };
for (const [i, fn] of [[0, (p, a) => p.x - Math.sin(a) * 1.9], [2, (p, a) => p.z - Math.cos(a) * 1.9], [3, p => p.x], [5, p => p.z]]) { const get = from(fn); Object.defineProperty(behind, i, { configurable: true, enumerable: true, get: () => get() ?? usual[i] }); }

/* ---------- 達賢 2 樓 ---------- */
const BOARD = { room: DAH, x: -7.3, y: 0, z: -18.1, face: -0.62 }, small = g => { g.scale.setScalar(0.86); return g; };
const faceOn = (id, n, when, text) => ({ id: `academy-board-${id}`, ...BOARD, when, build() { const g = new THREE.Group(); g.add(boardFace(n, text)); return small(g); } });
/** 攤開的期刊：左頁是一張小路的圖，右頁是字。遊戲自己畫的示意，不是那篇論文的版面 */
const drawSheet = (c, left, w, h) => {
  c.fillStyle = '#f6f1e2'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a2c4a'; c.textAlign = 'center'; c.font = '900 22px "Noto Serif TC","Songti TC",serif'; c.fillText(left ? '1997' : '人的小路', w / 2, 32); c.lineCap = 'round';
  if (left) { c.fillStyle = '#9ab95c'; c.fillRect(16, 46, w - 32, 104); c.strokeStyle = '#c8a46a'; c.lineWidth = 11; for (const [x, y] of [[24, 60], [24, 138]]) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(84, 98, 138, 98); c.stroke(); } c.fillStyle = '#2a2c4a'; for (const [x, y] of [[52, 75], [78, 92], [104, 97], [58, 116]]) { c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); } }
  c.strokeStyle = '#8d93a3'; c.lineWidth = 5; for (let y = left ? 168 : 56; y < h - 12; y += 17) { c.beginPath(); c.moveTo(18, y); c.lineTo(w - 18 - ((y * 7) % 34), y); c.stroke(); }
};
function book() {
  const g = bit(h => { h.box(0, 0.45, 0, 0.62, 0.9, 0.5, '#a57a4f', 0.018); h.box(0, 0.93, 0, 0.8, 0.06, 0.6, '#c99a63', 0.016); const was = h.m; h.m = h.mat(0, 1.08, 0, 0, 0, 0.42); h.box(0, -0.012, 0, 0.7, 0.02, 0.5, '#c9533d', 0.008); for (const s of [-1, 1]) h.box(s * 0.168, 0.012, 0, 0.326, 0.028, 0.46, '#f6f1e2', 0.008); h.m = was; });
  const open = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(0.656, 0.45), basic({ map: canvasTex(320, 224, (c, w, h) => { drawSheet(c, true, w / 2, h); c.save(); c.translate(w / 2, 0); drawSheet(c, false, w / 2, h); c.restore(); c.fillStyle = '#2a2c4a'; c.fillRect(w / 2 - 2, 0, 4, h); }) }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.029; open.add(m); open.position.set(0, 1.08, 0); open.rotation.x = 0.42; g.add(open); return g;
}
const slip = () => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.42), basic({ map: canvasTex(248, 168, (c, w, h) => { c.fillStyle = '#ffe27a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2a2c4a'; c.lineWidth = 7; c.strokeRect(3, 3, w - 6, h - 6); c.fillStyle = '#2a2c4a'; c.textAlign = 'center'; c.font = '900 38px "M PLUS Rounded 1c","Noto Sans TC",sans-serif'; c.fillText('要謝謝', w / 2, 70); c.fillText('教過我的人', w / 2, 120); }) })); m.position.y = 1.25; m.rotation.z = 0.06; g.add(m); return g; };

const ends = Object.keys(ENDS).map(key => ({ id: `academy-end-${key}`, ...LAWN, when: ask => past(ask, 'complete') && ask.pick(ANSWER) === key, build() { const g = bit(h => ENDS[key](h)); if (key === 'late') g.add(clockFace()); return g; } }));
const wallAt = (id, x, z, solid, key) => ({ id, room: null, x: ORIGIN.x + x, y: 0, z: ORIGIN.z + z, solid, build: nothing, ...(key && { when: ask => past(ask, 'complete') && ask.pick(ANSWER) === key }) });

export const props = [
  { id: 'academy-trail', ...LAWN, build: lawn }, wallAt('academy-tree', ...TREE, 0.34), wallAt('academy-sign', ...SIGN, 0.16),
  { id: 'academy-crowd', ...LAWN, when(ask) { step = ask.step('academy'); return true; }, build() { const c = strollers(); c.root.userData.walk = c.walk; return c.root; }, tick(g, t) { if (g.visible) g.userData.walk(t, { x: late.pos.x - ORIGIN.x, z: late.pos.z - ORIGIN.z }); watchWay(); } },
  page('eight', 1), page('shoe', 2.4), page('road', 4.1),
  { id: 'academy-flags', ...LAWN, now: true, when: plant, build: () => flags },
  { id: 'academy-easel', room: null, x: 70.6, y: 0, z: -90, face: 0.5, solid: 0.4, when: during('album', 'complete'), build: easel },
  ...ends, wallAt('academy-clock', -2.4, -2.1, 0.42, 'late'), wallAt('academy-bench-1', -3.6, -2.2, [0.9, 0.3], 'along'), wallAt('academy-bench-2', -1.5, -2.2, [0.9, 0.3], 'along'),
  wear('culture-academy-yuan', 'academy-yuan', false, ask => !past(ask, 'lab')),
  wear('culture-academy-yuan-dah', 'academy-board', false, ask => past(ask, 'lab') && !past(ask, 'complete')), wear('culture-academy-yuan-dah', 'academy-board', true, ask => past(ask, 'complete')),
  { id: 'academy-board', ...BOARD, solid: [1.35, 0.4], when: ask => past(ask, 'lab'), build: () => small(bit(boardWood)) },
  faceOn('4', 4, during('lab', 'sort')), faceOn('5', 5, during('sort', 'complete')), ...activities[ANSWER].options.map(o => faceOn(o.id, 5, ask => past(ask, 'complete') && ask.pick(ANSWER) === o.id, o.title)),
  { id: 'academy-book', room: DAH, x: 10.7, y: 0, z: 15.5, face: -1.57, solid: [0.4, 0.32], when: ask => past(ask, 'lab'), build: book },
  { id: 'academy-slip', room: DAH, x: -3.42, y: 0, z: -12.3, face: -1.571, when: ask => past(ask, 'lab'), build: slip },
];
