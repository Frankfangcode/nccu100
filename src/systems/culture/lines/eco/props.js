/**
 * 指南山守護者放在校園裡的東西。格式看 systems/culture/sets.js 開頭。模型都在 land.js、prints.js。
 * 不會動的合成一塊，同一張地圖同時看得到的，合計 12 次繪製以內。腳印只是貼在地上，不擋路。
 */
import * as THREE from 'three';
import { basic, canvasTex } from '../../../../render/kit.js';
import { heightAt, world } from '../../../../world/registry.js';
import { dice, piece, waterMat } from '../../../../world/past/bits.js';
import { HUT_SIGN, PANE, POND, TRAIL, bigTree, bushSuit, deck, drawGlass, hillY, leafHat, onDitch, pondBank, pondPaths, pondPrints, ramp, rockSuit, sapling, signPost, trailThings, trailTrees, trapCam, treeSuit } from './land.js';
import { claw, hand, plume, round, slipper, walk } from './prints.js';
import { places } from './line.json';

/** 地面高度。跟遊戲同一份資料，但不引用主遊戲的介面，測試頁才單獨打得開 */
const groundH = (x, z, room) => (room ? world.interiors[room]?.heightAt?.(x, z) ?? 0 : heightAt(x, z));
const did = s => `culture_eco_${s}`, UP = 'uphill-teaching', HILL = 'uphill-campus', ROUND = '"M PLUS Rounded 1c","Noto Sans TC",sans-serif';
const own = { group: () => new THREE.Group() }, bit = fn => piece(own, 0, 0, 0, 0, fn), nothing = () => new THREE.Group();
const during = (from, to) => ask => (!from || ask.has(did(from))) && !ask.has(did(to));
/**
 * 用世界座標蓋的東西。x、z 要寫在它真正的位置附近，不可以偷懶寫 0：山下離主角 90 公尺以外的道具不會蓋（sets.js），
 * 寫成原點就永遠不會出現，而且測試照樣會過。
 */
const inWorld = (id, room, x, z, make, more) => ({ id, room, x, y: 0, z, ...more, build() { const g = new THREE.Group(), made = make(); made.position.x -= x; made.position.z -= z; g.add(made); return g; } });
/** 小木牌：標明是示意 */
function board(text, small, post = true) { const g = post ? bit(signPost) : new THREE.Group(), t = canvasTex(256, 120, (c, w, h) => { c.fillStyle = '#f3e6c8'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a2c4a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 50px ${ROUND}`; c.fillText(text, w / 2, 46); c.fillStyle = '#7a5a43'; c.font = `700 24px ${ROUND}`; c.fillText(small, w / 2, 94); }), p = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.48), basic({ map: t })); p.position.set(0, 0.98, 0.058); g.add(p); return g; }

/* ---------- 溪邊 ---------- */
const YUE = places['eco-yue-creek'];
const flat = () => 0;   // 這片草地是平的
/** 四種腳印分開蓋：離主角近的先出現，一件也不會花太久 */
const PRINTS = {
  tail: h => walk(h, [[31, -165.2], [36, -166.7], [41, -166.9], [46, -168.7], [50.5, -169.8]], round, { s: 1.75, gap: 0.52, wide: 0.24, tail: true, y: flat }),
  tree: h => walk(h, [[37.5, -165.6], [41.5, -164.2], [45, -162.2], [47.3, -160.9]], hand, { s: 2.3, gap: 0.36, wide: 0.13, y: flat }),
  sky(h) { const p = places['eco-print-sky'], step = groundH(p.x, p.z, null), low = () => step; claw(h, p.x - 0.35, p.z + 0.1, 0.4, 2.2, undefined, low); claw(h, p.x + 0.25, p.z - 0.05, 0.2, 2.2, undefined, low); plume(h, p.x - 0.75, step + 0.07, p.z + 0.65, 1.1, 1.7); },
  big(h) { const ring = []; for (let i = 0; i <= 26; i++) { const a = -0.6 - i * 0.62, r = 1.75 + i * 0.045; ring.push([YUE.x + Math.sin(a) * r * 1.1, YUE.z + Math.cos(a) * r * 0.85]); } walk(h, [...ring, [YUE.x - 3.6, YUE.z - 0.9], [YUE.x - 6.4, YUE.z - 1.7]], slipper, { s: 1.15, gap: 0.78, wide: 0.24, y: flat }); },
};
const OAK = { x: 48, z: -159.9 };
const DUST = '#c9b48a';   // 踩過泥巴再走上柏油路，顏色要淡才看得到
/** 往山上的腳印：每隔一段就有幾步，三種走在一起 */
function trail(pts, room, every = 9) {
  const y = (x, z) => groundH(x, z, room);
  return bit(h => { let n = 0; for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = pts[i], [c, d] = pts[i + 1], l = Math.hypot(c - a, d - b), ux = (c - a) / l, uz = (d - b) / l; for (let s = 0.5; s < l - 2.4; s += every, n++) { const seg = (off, from, len) => [[a + ux * (s + from) - uz * off, b + uz * (s + from) + ux * off], [a + ux * (s + from + len) - uz * off, b + uz * (s + from + len) + ux * off]]; walk(h, seg(0, 0, 2.4), round, { s: 1.7, gap: 0.52, wide: 0.22, tail: true, y, col: DUST }); if (n % 2 === 0) walk(h, seg(0.85, 0.4, 1.5), hand, { s: 2.2, gap: 0.36, wide: 0.12, y, col: DUST }); else { const [[p, q]] = seg(-0.8, 1, 1); claw(h, p, q, Math.atan2(ux, uz), 2, DUST, y); claw(h, p + 0.42, q + 0.12, Math.atan2(ux, uz), 2, DUST, y); } } } });
}
const TO_BRIDGE = [[37.5, -179.7], [40, -180.7], [60, -187.3], [71, -190.4], [80, -191.4], [86.6, -193.4], [88, -205.5]];
const TO_LAKE = [[-102.6, 133.6], [-95.9, 122.2], [-89.7, 112.4], [-78.3, 102.4], [-67.3, 93.3], [-57.9, 84], [-50.3, 74.8], [-47.6, 64], [-54.5, 56.5], [-62.7, 46.9], [-72, 37.5], [-79.7, 27.6], [-88.3, 17.4], [-93.6, 7], [-90, -0.4]];

/* ---------- 醉夢湖（示意）：放在百年樓後面的平地，pond 的中心就是道具的位置 ---------- */
const LAKE = { x: -80.9, z: -7.1, turn: 0.58, y: 18.54 };
function lakeSet() {
  const g = new THREE.Group(), k = { group: (x, y, z, r) => { const e = new THREE.Group(); e.position.set(x, y, z); e.rotation.y = r || 0; g.add(e); return e; } };
  piece(k, -POND.x, 0, -POND.z, 0, h => {
    h.ground(() => { const p = [[-9.4, -4.3], [-7.4, -5], [6.9, -5], [7.6, -3.2], [7.9, 3.4], [6.4, 5.3], [-6.4, 5.2], [-9.6, 3.6]]; p.forEach((q, i) => h.tri([0, 0.022, 0], [p[(i + 1) % p.length][0], 0.022, p[(i + 1) % p.length][1]], [q[0], 0.022, q[1]], '#7fae52')); });
    pondPaths(h); pondPrints(h, 1.3); pondBank(h); deck(h); bigTree(h, 6.3, 0, -3.6, 0.52, 0.5, { hole: true }); h.at(-6.7, 0, 2.6, -0.35 - LAKE.turn, () => signPost(h));
    const R = dice(6); for (let i = 0; i < 46; i++) { const x = R() * 16 - 8.4, z = R() * 9.4 - 4.7; if (Math.hypot((x - POND.x) / 4.9, (z - POND.z) / 3.4) < 1 || (x > 1 && z > 0.4) || (x < -2.4 && z > 1.2)) continue; h.lump(x, 0.1, z, [0.2 + R() * 0.12, 0.14, 0.2], ['#6f9a48', '#86ad52'][i % 2], x); }
  });
  const wet = waterMat(true), w = new THREE.Mesh(new THREE.CircleGeometry(1, 34), wet); w.rotation.x = -Math.PI / 2; w.position.y = 0.09; w.scale.set(POND.rx, POND.rz, 1); g.add(w); g.userData.wet = wet; return g;
}
const inLake = (x, z) => { const c = Math.cos(LAKE.turn), s = Math.sin(LAKE.turn), u = x - POND.x, v = z - POND.z; return { x: LAKE.x + u * c + v * s, z: LAKE.z - u * s + v * c }; };

/* ---------- 觀景步道 ---------- */
const H = TRAIL.hut;
function pane(dots) {
  const g = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(PANE.w, PANE.h), basic({ map: canvasTex(448, 320, (c, w, h) => drawGlass(c, w, h, dots)), side: THREE.DoubleSide })); m.position.set(0, PANE.y, PANE.z); m.rotation.y = Math.PI; g.add(m);
  return g;
}
/** 攤開的筆記本：左頁三種腳印，右頁是第四種。平放在樹樁上 */
function notebook() {
  const t = canvasTex(512, 340, (c, w, h) => {
    c.fillStyle = '#4f6b43'; c.fillRect(0, 0, w, h); for (const x of [14, 260]) { c.fillStyle = '#fbf4de'; c.fillRect(x, 14, 238, 312); c.fillStyle = '#e4d8b8'; for (let i = 1; i < 9; i++) c.fillRect(x + 14, 30 + i * 32, 210, 2); } c.fillStyle = '#cdbf9c'; c.fillRect(250, 14, 12, 312);
    c.textAlign = 'center'; c.fillStyle = '#2a2c4a'; c.font = `900 25px ${ROUND}`; ['大赤鼯鼠', '穿山甲', '貓頭鷹'].forEach((s, i) => c.fillText(s, 154, 86 + i * 96)); c.fillStyle = '#6a5236'; for (let i = 0; i < 3; i++) for (const d of [0, 1]) { c.beginPath(); c.ellipse(56 + d * 20, 70 + i * 96 + d * 16, 9, 11, 0.3, 0, 7); c.fill(); }
    c.font = `900 27px ${ROUND}`; c.fillStyle = '#c9443a'; c.fillText('第四種', 379, 54); c.fillStyle = '#6a5236'; for (const [x, r] of [[338, -0.16], [420, 0.16]]) { c.save(); c.translate(x, 162); c.rotate(r); c.beginPath(); c.ellipse(0, -34, 32, 44, 0, 0, 7); c.ellipse(0, 38, 25, 33, 0, 0, 7); c.fill(); c.fillRect(-20, -20, 40, 50); c.fillStyle = '#d8c79c'; for (let i = -6; i < 7; i++) c.fillRect(-20, i * 10, 40, 4); c.restore(); c.fillStyle = '#6a5236'; }
    c.fillStyle = '#2a2c4a'; c.font = `900 31px ${ROUND}`; c.fillText('也住在這裡', 379, 288);
  });
  const g = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.65), basic({ map: t })); m.rotation.x = -Math.PI / 2; m.position.y = 0.545; g.add(m); return g;
}
const at = (id, extra) => ({ room: places[id].room, x: places[id].x, z: places[id].z, y: places[id].y, ...extra });
const wall = (id, t, r) => ({ id, room: HILL, x: t.x, z: t.z, solid: r, build: nothing });

export const props = [
  { id: 'eco-bush', ...at('eco-yue-creek'), face: YUE.face, build: () => bit(bushSuit) },
  { id: 'eco-hat', ...at('eco-yue-creek'), when: ask => !ask.has(did('guess')), build: () => bit(h => leafHat(h)) },
  ...[['tail', 41, -167], ['tree', 43, -163], ['sky', 36, -178.5], ['big', YUE.x, YUE.z]].map(([k, x, z]) => inWorld(`eco-prints-${k}`, null, x, z, () => bit(PRINTS[k]), { when: ask => !ask.has(did('complete')) })),
  { id: 'eco-oak', room: null, ...OAK, face: -2.7, solid: 0.5, build: () => bit(h => bigTree(h, 0, 0, 0, 0.72, 0, { scratch: true })) },
  inWorld('eco-to-bridge', null, 50, -184, () => trail(TO_BRIDGE.slice(0, 3), null), { when: during('guess', 'photos') }),
  inWorld('eco-to-bridge-2', null, 78, -192, () => trail(TO_BRIDGE.slice(2), null), { when: during('guess', 'photos') }),

  inWorld('eco-to-lake', UP, -76, 98, () => trail(TO_LAKE.slice(0, 7), UP, 13), { when: during('guess', 'photos') }),
  inWorld('eco-to-lake-2', UP, -78, 32, () => trail(TO_LAKE.slice(6), UP, 13), { when: during('guess', 'photos') }),
  { id: 'eco-lake', room: UP, x: LAKE.x, y: LAKE.y, z: LAKE.z, face: LAKE.turn, solid: [3.5, 2.05], build: lakeSet, tick: (g, t) => g.userData.wet.tick(t) },
  { id: 'eco-lake-sign', room: UP, ...inLake(-6.7, 2.6), y: LAKE.y, face: -0.35, solid: 0.3, build: () => board('醉夢湖', '遊戲裡的示意', false) },
  { id: 'eco-rock', ...at('eco-yue-lake'), face: 1.2, when: during('guess', 'photos'), build: () => bit(rockSuit) },
  { id: 'eco-trap', room: UP, ...inLake(3.7, 2.7), y: LAKE.y, face: LAKE.turn - 2.4, solid: 0.2, when: ask => ask.has(did('camera')), now: true, build: () => bit(h => trapCam(h, 0, 0)) },

  inWorld('eco-trail', HILL, -76, 9, () => bit(trailThings)),
  inWorld('eco-trail-trees', HILL, -75, 5, () => bit(trailTrees)),
  wall('eco-wall-left', TRAIL.left, 0.55), wall('eco-wall-right', TRAIL.right, 0.6), wall('eco-wall-near', TRAIL.near, 0.5), wall('eco-wall-far', TRAIL.far, 0.5), wall('eco-wall-stump', TRAIL.stump, 0.75),
  { id: 'eco-wall-ditch', room: HILL, x: TRAIL.ditch.x, z: TRAIL.ditch.z, face: TRAIL.ditch.turn, solid: [2.65, 0.62], build: nothing },
  { id: 'eco-wall-hut', room: HILL, x: H.x, z: H.z, face: H.turn, solid: [1.5, 0.98], build: nothing },
  { id: 'eco-glass', room: HILL, x: H.x, y: hillY(H.x, H.z), z: H.z, face: H.turn, when: ask => ask.pick('eco-model') !== 'dots', now: true, build: () => pane(false) },
  { id: 'eco-dots', room: HILL, x: H.x, y: hillY(H.x, H.z), z: H.z, face: H.turn, when: ask => ask.pick('eco-model') === 'dots', now: true, build: () => pane(true) },
  { id: 'eco-hut-sign', room: HILL, x: HUT_SIGN.x, y: hillY(HUT_SIGN.x, HUT_SIGN.z), z: HUT_SIGN.z, face: HUT_SIGN.turn, solid: 0.3, build: () => board('觀景小亭', '遊戲裡的示意', false) },
  inWorld('eco-ramp', HILL, TRAIL.ditch.x, TRAIL.ditch.z, () => bit(h => onDitch(h, () => ramp(h))), { when: ask => ask.pick('eco-model') === 'ramp', now: true }),
  { id: 'eco-sapling', room: HILL, x: TRAIL.stump.x - 0.5, y: hillY(TRAIL.stump.x - 0.5, TRAIL.stump.z - 1.3), z: TRAIL.stump.z - 1.3, solid: 0.3, when: ask => ask.pick('eco-model') === 'tree', now: true, build: () => bit(h => sapling(h, 1.1)) },
  { id: 'eco-notebook', room: HILL, x: TRAIL.stump.x, y: hillY(TRAIL.stump.x, TRAIL.stump.z), z: TRAIL.stump.z, face: -0.72, when: ask => ask.has(did('help')), build: notebook },
  { id: 'eco-tree-suit', ...at('eco-yue-trail'), face: places['eco-yue-trail'].face, when: ask => ask.has(did('photos')) && !ask.has(did('complete')), build: () => bit(treeSuit) },
];
