/**
 * 「以前的樣子」和支線場景用的 Q 版小人：大頭、短身、深藍描邊，跟遊戲裡的同學站在一起像同一批人。身高約 1.5 公尺。
 *
 *   person(k, x, z, { turn, s, y, top, pants, skirt, hair, style, skin, pose, bag, act })
 *     style  short 短髮、side 旁分、bob 學生頭、long 長髮、braid 兩條辮子、bun 包頭、hat 斗笠、spike 主角的刺刺頭、bald 光頭。hair 是髮色
 *     gown   學士服的顏色，grad 學士帽歪幾弧度（0 是戴正）
 *     pack   後背包的顏色；face 'plain' 沒表情、'happy' 笑開（眼睛彎彎）；不寫是微笑
 *     creel  背上的竹簍（採茶、撿柴）；load 'sack'｜'basket' 扁擔挑兩頭；bare: true 赤腳
 *     bell   喇叭褲（1970 年代）；skirt 裙子的顏色；sleeve 'long' 長袖；bag 斜背書包的顏色；glasses 眼鏡；umbrella 撐傘；basket 提菜籃
 *     pose   stand、wave 揮手、photo 舉相機、sit 坐著（y 是椅面高度）、read 看書、point 指前面、hold 雙手捧著、reach 兩手往前扶、up 雙手舉高、crouch 蹲著
 *     背影：turn 轉 Math.PI 就看不到臉。遠的人加 far: true，省一半面數
 *   act = troupe(k)      會動的都交給它：全部的人、腳踏車、鴨子、旗子合成一個網格，只畫 2 到 3 次。troupe(k, 群組) 會放進那個群組，跟著它藏、跟著它搬
 *     person(k, x, z, { …, act })       手腳可以動；回傳 { g, head, armL, armR, legL, legR }
 *     act.walk(人, [[x,z],…], { speed, start, loop, y })   沿著線走路；loop 繞圈，不寫就走到底再走回來；y(x, z) 是橋面、斜坡的高度
 *     act.joint(x, y, z, 轉, fn)        自己做會動的關節，fn 裡蓋的東西跟著它動
 *     act.tick(t => { … })              自己寫的動畫。t 是秒，請只用 t 算位置，不要累加
 *     rider(k, act, path, {…人的外觀, speed })　duck(k, x, z, { act, path })　egret(k, x, z)　birds(k, act, [x,y,z])　pennant(k, act, x, y, z)　kite(k, act, [手], [天上])
 *   build 的最後：return { ...act.done(), … }；done() 給 update 和 dispose。場景還有別的要動（水），用 act.tick 就好
 */
import * as THREE from 'three';
import { OUT, basic, toon } from '../../render/kit.js';
import { tone } from './kit.js';
import { C, piece, wheel } from './bits.js';

const HAIR = '#33292a', LINE = OUT.clone(), SKIN = toon('#ffffff', { vertexColors: true, name: '以前的人' }), SHADE = basic({ color: '#1d2a3a', transparent: true, opacity: 0.26, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const shade = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();

/* ---------- 會動的：一個 SkinnedMesh，每個關節一根骨頭 ---------- */
export function troupe(k, home = k.root) {
  const root = k.group(0, 0, 0, 0, () => {}), bones = [root], ticks = []; let depth = 0; root.name = '會動的'; home.add(root);
  const act = {
    root,
    /** 把已經蓋好的群組變成會動的關節（要在 act.joint 裡面） */
    adopt(g) { g.userData.bone = bones.length; bones.push(g); return g; },
    joint(x, y, z, turn = 0, fn = () => {}) { depth++; const g = k.group(x, y, z, turn, () => fn()); depth--; act.adopt(g); if (!depth && home === k.root) root.attach(g); else if (!depth) root.add(g); return g; },
    tick(fn) { ticks.push(fn); return act; },
    /** 腳下的淡影，要在 joint 裡面叫 */
    shadow(r = 0.34, sz = 1) { const v = []; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832, b = (i + 1) / 12 * 6.2832; v.push(0, 0, 0, Math.sin(a) * r, 0, Math.cos(a) * r * sz, Math.sin(b) * r, 0, Math.cos(b) * r * sz); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); k.group(0, 0.015, 0, 0, () => {}).add(new THREE.Mesh(g, SHADE)); },
    walk(p, pts, { speed = 1.05, start = 0, loop = false, y = null, swing = 0.62 } = {}) {
      const line = loop ? [...pts, pts[0]] : pts, S = [0]; for (let i = 1; i < line.length; i++) S.push(S[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])); const L = S.at(-1);
      const at = s => { s = loop ? ((s % L) + L) % L : Math.max(0, Math.min(L, s)); let i = 1; while (i < S.length - 1 && S[i] < s) i++; const u = (s - S[i - 1]) / (S[i] - S[i - 1] || 1), a = line[i - 1], b = line[i]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; };
      const base = p.g.position.y; ticks.push(t => {
        let s = t * speed + start, dir = 1; if (!loop) { s = ((s % (2 * L)) + 2 * L) % (2 * L); if (s > L) { s = 2 * L - s; dir = -1; } }
        const q = at(s), a = at(s - 0.3 * dir), b = at(s + 0.3 * dir), f = t * speed * 5.4 + start, w = Math.sin(f); p.g.position.set(q[0], (y ? y(...q) : base) + (p.legL ? Math.abs(Math.cos(f)) * 0.035 : 0), q[1]); if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.01) p.g.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
        if (p.legL) { p.legL.rotation.x = -w * swing; p.legR.rotation.x = w * swing; if (!p.busyL) p.armL.rotation.x = w * swing * 0.8; if (!p.busyR) p.armR.rotation.x = -w * swing * 0.8; }
      }); return p;
    },
    done() {
      k.root.updateMatrixWorld(true); const bins = [[], [], []], M = new THREE.Matrix4(), N = new THREE.Matrix3(), v = new THREE.Vector3(), gone = [];
      const go = (o, bone) => { if (o.userData.bone) bone = o.userData.bone; const m = o.material, kind = !o.isMesh || !m || Array.isArray(m) || m.map ? -1 : m === OUT ? 1 : m === SHADE ? 2 : m.isMeshToonMaterial && !m.transparent ? 0 : -1;
        if (kind >= 0) { M.copy(bones[bone].matrixWorld).invert().multiply(o.matrixWorld); bins[kind].push([o.geometry, M.clone(), bone, m.color, m.vertexColors]); gone.push(o); } for (const c of o.children) go(c, bone); };
      go(root, 0); gone.forEach(o => { if (o.children.some(c => !gone.includes(c))) o.layers.disableAll(); else o.removeFromParent(); });
      const skeleton = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), ID = new THREE.Matrix4();
      bins.forEach((list, kind) => {
        if (!list.length) return; let n = 0; for (const [g] of list) n += g.index ? g.index.count : g.attributes.position.count; const P = new Float32Array(n * 3), R = new Float32Array(n * 3), D = new Float32Array(n * 3), I = new Uint16Array(n * 4), W = new Float32Array(n * 4); let i = 0;
        for (const [g, m, bone, tint, own] of list) { const p = g.attributes.position, r = g.attributes.normal, c = own && g.attributes.color, id = g.index, e = id ? id.count : p.count; N.getNormalMatrix(m);
          for (let j = 0; j < e; j++, i++) { const q = id ? id.getX(j) : j; v.fromBufferAttribute(p, q).applyMatrix4(m).toArray(P, i * 3); if (r) v.fromBufferAttribute(r, q).applyMatrix3(N).normalize().toArray(R, i * 3); else R[i * 3 + 1] = 1; if (!kind) { D[i * 3] = tint.r * (c ? c.getX(q) : 1); D[i * 3 + 1] = tint.g * (c ? c.getY(q) : 1); D[i * 3 + 2] = tint.b * (c ? c.getZ(q) : 1); } I[i * 4] = bone; W[i * 4] = 1; } }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(R, 3)); if (!kind) g.setAttribute('color', new THREE.BufferAttribute(D, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); g.userData.own = true;
        const s = new THREE.SkinnedMesh(g, [SKIN, LINE, SHADE][kind]); s.name = ['會動的人物', '會動的描邊', '腳下的影子'][kind]; s.frustumCulled = false; s.receiveShadow = !kind; s.renderOrder = kind === 2 ? 1 : 0; home.add(s); s.bind(skeleton, ID);
      });
      const update = (t = 0, dt = 0) => { for (const f of ticks) f(t, dt); }; update(0); return { update, dispose: () => skeleton.dispose() };
    },
  };
  return act;
}

/* ---------- 頭髮：從頭頂往下鋪一圈，每個方向蓋到不同的地方 ---------- */
/** f 是方向（1 正前方、-1 正後方），回傳要蓋到多低：小於 π/2 停在頭皮上，超過的往下垂 */
const FALL = {
  short: f => (f > 0 ? 1.7 - 0.7 * f ** 0.7 : 1.7 + 0.62 * (-f) ** 0.7), side: f => (f > 0 ? 1.74 - 0.78 * f ** 0.6 : 1.74 + 0.56 * (-f) ** 0.7),
  bob: f => (f > 0.55 ? 1.12 : f > 0.3 ? 1.12 + (0.55 - f) * 4.4 : 2.26), long: f => (f > 0.6 ? 1.06 : f > 0.34 ? 1.06 + (0.6 - f) * 5.2 : 2.6 + 0.5 * Math.max(0, -f)),
  bun: f => (f > 0 ? 1.66 - 0.66 * f ** 0.6 : 1.66 + 0.5 * (-f) ** 0.7),
}; FALL.braid = FALL.bob; FALL.hat = FALL.short;
const HY = 0.29;
function hairOn(h, style, col, N, far) {
  if (style === 'bald') return; const hang = style === 'bob' || style === 'long' || style === 'braid', M = far ? 4 : 5, fall = FALL[style] || FALL.short, c = new THREE.Color(tone(col)), rgb = [c.r, c.g, c.b], G = far ? 1.05 : 1, X = 0.365 * G, Y = 0.318 * G, Z = 0.338 * G;
  const P = (i, u, g = 1) => { const a = (i % N) / N * Math.PI * 2, f = Math.cos(a), max = fall(f) + (f > 0.3 && !hang ? (i % 2 ? 0.1 : -0.05) : f > 0.5 ? (i % 2 ? 0.05 : -0.03) : 0), b = max * u, low = hang && b > Math.PI / 2, ring = low ? 1 : Math.sin(b), y = low ? Math.PI / 2 - b : Math.cos(b); return [Math.sin(a) * ring * X * g, HY + 0.012 + y * Y, Math.cos(a) * ring * Z * g - 0.012]; };
  const tri = (a, b, d, e = true) => { for (const p of [a, b, d]) { h.put(h.m, ...p, p[0], p[1] - HY, p[2], rgb); if (e) h.edge(h.m, p[0] * 1.045, HY + (p[1] - HY) * 1.045, p[2] * 1.045); } };
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = P(i, (j + 1) / M), b = P(i + 1, (j + 1) / M), d = P(i, j / M), e = P(i + 1, j / M); tri(a, b, e); if (j) tri(a, e, d); if (j === M - 1 && !far) { const x = P(i, 1, 0.88), y = P(i + 1, 1, 0.88); tri(x, y, b, false); tri(x, b, a, false); } }
}
function headOn(h, { style, hair: col, skin, far, glasses, grad, face }) {
  h.ball(0, HY, 0, [0.335, 0.288, 0.31], skin, 0.014, far ? 8 : 14); hairOn(h, style, col, far ? 12 : 18, far);
  if (style === 'bun') h.ball(0, 0.4, -0.33, 0.13, col, 0.013, far ? 6 : 9);
  /* 主角的刺刺頭：頭頂三撮、旁邊七撮，往外翹（正臉前面留空） */
  if (style === 'spike') for (const [a, t, l] of [[0.5, 0.42, 0.2], [2.7, 0.4, 0.22], [4.6, 0.46, 0.2], ...[0.95, 1.7, 2.45, 3.14, 3.83, 4.58, 5.33].map((v, i) => [v, 1.12 + (i % 2) * 0.24, 0.2 - (i % 2) * 0.03])]) { const d = [Math.sin(a) * Math.sin(t), Math.cos(t), Math.cos(a) * Math.sin(t)]; h.lathe(d[0] * 0.27, HY + 0.02 + d[1] * 0.24, d[2] * 0.25, [[0.15, 0], [0.1, l * 0.45], [0, l]], col, 0.014, 5, true, a, 0, t + 0.12); }
  if (style === 'braid') for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) h.ball(s * (0.3 + i * 0.012), 0.02 - i * 0.12, 0.05, [0.075, 0.08, 0.07], col, 0.01, 7); h.ball(s * 0.32, 0.075, 0.05, 0.05, '#d9584a', 0, 5); }
  if (style === 'hat') h.lathe(0, 0.44, 0, [[0, 0.02], [0.6, -0.02], [0.6, 0], [0.06, 0.34], [0, 0.35]], '#cfb67c', 0.016, far ? 9 : 14);
  if (grad !== undefined) h.at(grad * 0.2, 0.5, -0.02, 0.15, () => { h.cyl(0, 0.04, 0, 0.29, 0.25, 0.16, '#2f3446', 0.013, 12, 0, grad); h.box(0, 0.14, 0, 0.66, 0.035, 0.66, '#3a4058', 0.014, 0.6, grad); h.rod([0, 0.165, 0], [0.34, 0.16 + grad * 0.3, 0.2], 0.012, C.yellow, 0, 4); h.rod([0.34, 0.16 + grad * 0.3, 0.2], [0.35, -0.03 + grad * 0.3, 0.21], 0.024, C.yellow, 0.008, 5); });
  if (far) { for (const s of [-1, 1]) h.ball(s * 0.105, 0.26, 0.29, [0.03, 0.042, 0.02], '#2a1f2b', 0, 5); return; }
  for (const s of [-1, 1]) { h.ball(s * 0.335, 0.27, -0.01, [0.045, 0.06, 0.05], skin, 0.01, 7); if (face === 'happy') for (const e of [-1, 1]) h.box(s * 0.108 + e * 0.016, 0.262, 0.297, 0.042, 0.015, 0.014, '#2a1f2b', 0, 0, e * -0.75); else { h.ball(s * 0.108, 0.262, 0.288, [0.027, 0.041, 0.016], '#2a1f2b', 0, 7); h.ball(s * 0.108 - 0.008, 0.277, 0.303, [0.009, 0.012, 0.006], '#ffffff', 0, 5); } h.ball(s * 0.185, 0.195, 0.248, [0.045, 0.024, 0.02], '#ffb3a0', 0, 6, s * 0.5); h.box(s * 0.112, 0.335, 0.292, 0.055, 0.011, 0.012, col, 0, s * 0.3); }
  if (face === 'happy') { h.ball(0, 0.172, 0.272, [0.05, 0.034, 0.02], '#8c3c46', 0, 8); h.box(0, 0.196, 0.284, 0.096, 0.012, 0.014, C.skin, 0); } else for (const s of [-1, 1]) h.box(s * 0.017, 0.177, 0.284, 0.038, 0.012, 0.012, '#9a4a50', 0, 0, face === 'plain' ? 0 : s * 0.38); if (glasses) { for (const s of [-1, 1]) for (let i = 0; i < 10; i++) { const a = i * 0.6283, b = a + 0.6283, r = 0.066; h.rod([s * 0.108 + Math.cos(a) * r, 0.258 + Math.sin(a) * r, 0.312], [s * 0.108 + Math.cos(b) * r, 0.258 + Math.sin(b) * r, 0.312], 0.008, glasses, 0, 3); } h.box(0, 0.262, 0.318, 0.06, 0.012, 0.01, glasses, 0); }
}
export function person(k, x, z, o = {}) {
  const { turn = 0, s = 1, y = 0, top = '#eeece4', pants = '#3c4a66', skirt = '', hair = HAIR, style = 'short', skin = C.skin, pose = 'stand', bell = false, sleeve = '', bag = '', shoe = skirt ? '#33292a' : '#4a3528', socks = skirt ? '#f4f1ea' : '', far = false, act = null, glasses = '', apron = '', book = '#c9665a', gown = '', grad, face = '', pack = '', creel = false, load = '', bare = false } = o, feet = bare ? skin : shoe;
  const J = act ? act.joint : k.group, n = far ? 7 : 11, m = far ? 5 : 8, thin = far ? 0 : 0.011, r = {}, sit = pose === 'sit';
  r.g = J(x, y - (sit ? 0.42 : pose === 'crouch' ? 0.2 : 0), z, turn, () => {
    piece(k, 0, 0, 0, 0, h => {
      h.lathe(0, 0, 0, skirt ? [[0, 0.44], [0.17, 0.44], [0.17, 0.52], [0.155, 0.68], [0.13, 0.8], [0.075, 0.88], [0, 0.88]] : [[0, 0.4], [0.16, 0.4], [0.182, 0.46], [0.168, 0.64], [0.135, 0.79], [0.075, 0.88], [0, 0.88]], top, 0.013, n, true, 0, 0, 0, 1, 1, 0.86);
      if (gown) { h.lathe(0, 0, 0, [[0, 0.11], [0.27, 0.11], [0.245, 0.3], [0.19, 0.6], [0.15, 0.8], [0.09, 0.885], [0, 0.885]], gown, 0.014, n, true, 0, 0, 0, 1, 1, 0.9); for (const d of [-1, 1]) h.box(d * 0.045, 0.5, 0.185, 0.05, 0.6, 0.02, C.gold, 0, 0, 0, 0.13); h.box(0, 0.83, 0.1, 0.1, 0.09, 0.06, C.white, 0, 0, 0, 0.4); } else if (skirt) h.lathe(0, 0, 0, [[0, sit ? 0.4 : 0.3], [0.255, sit ? 0.4 : 0.3], [0.25, sit ? 0.43 : 0.33], [0.172, 0.57], [0, 0.57]], skirt, 0.013, n, false, 0, 0, 0, 1, 1, 0.9); else h.lathe(0, 0, 0, [[0, 0.36], [0.17, 0.36], [0.186, 0.42], [0.18, 0.49], [0, 0.49]], pants, 0.012, n, true, 0, 0, 0, 1, 1, 0.88);
      if (!far) { h.box(0, 0.845, 0.075, 0.15, 0.05, 0.1, shade(top, 0.8), 0, 0, 0, 0.5); if (apron) h.box(0, 0.52, 0.15, 0.24, 0.34, 0.03, apron, 0.008); }
      if (creel) { h.lathe(0, 0.4, -0.27, [[0, 0], [0.13, 0], [0.19, 0.4], [0, 0.4]], C.woodPale, 0.012, far ? 7 : 10); h.lathe(0, 0.4, -0.27, [[0.196, 0.34], [0.202, 0.41], [0.17, 0.41]], '#9c6c40', 0, far ? 7 : 10); for (let i = 0; i < 6; i++) h.bud(Math.sin(i * 1.1) * 0.1, 0.82, -0.27 + Math.cos(i * 1.1) * 0.1, 0.085, i % 2 ? '#8fb352' : '#a8c95e'); for (const d of [-1, 1]) h.rod([d * 0.1, 0.84, -0.08], [d * 0.11, 0.6, 0.145], 0.018, '#c9a06a', 0, 4); }
      if (load) { h.rod([0.15, 0.83, -1.05], [0.15, 0.83, 1.05], 0.028, C.woodPale, 0.01, 6); for (const s of [-1, 1]) { for (const d of [-1, 1]) h.rod([0.15, 0.82, s * 0.95], [0.15 + d * 0.16, 0.42, s * 0.95], 0.01, '#6b4a35', 0, 3); if (load === 'sack') { h.ball(0.15, 0.3, s * 0.95, [0.24, 0.23, 0.21], '#d8c69a', 0.013, far ? 7 : 9); h.ball(0.15, 0.52, s * 0.95, [0.09, 0.06, 0.09], '#c9b484', 0, 6); } else { h.lathe(0.15, 0.12, s * 0.95, [[0, 0], [0.16, 0], [0.23, 0.26], [0, 0.26]], C.woodPale, 0.012, far ? 7 : 10); for (let i = 0; i < 5; i++) h.bud(0.15 + Math.sin(i * 1.26) * 0.12, 0.4, s * 0.95 + Math.cos(i * 1.26) * 0.12, 0.11, i % 2 ? '#5b8c45' : '#7da653'); } } }
      if (pack) { h.box(0, 0.63, -0.2, 0.27, 0.3, 0.13, pack, 0.012); h.box(0, 0.57, -0.275, 0.2, 0.13, 0.04, shade(pack, 0.75), 0.008); h.box(0, 0.79, -0.18, 0.23, 0.05, 0.13, shade(pack, 1.15), 0.01); for (const d of [-1, 1]) h.rod([d * 0.09, 0.85, -0.06], [d * 0.105, 0.6, 0.145], 0.02, pack, 0, 4); }
      if (bag) { h.box(0.19, 0.42, 0.02, 0.1, 0.2, 0.25, bag, 0.011); h.rod([0.17, 0.52, 0.06], [-0.09, 0.85, 0.07], 0.018, bag, 0, 4); h.rod([0.17, 0.52, -0.06], [-0.09, 0.85, -0.07], 0.018, bag, 0, 4); }
    });
    r.head = J(0, 0.86, 0, 0, () => piece(k, 0, 0, 0, 0, h => headOn(h, { style, hair, skin, far, glasses, grad, face })));
    for (const d of [-1, 1]) {
      r[d < 0 ? 'armL' : 'armR'] = J(d * 0.15, 0.795, 0, 0, () => piece(k, 0, 0, 0, 0, h => { if (gown) h.lathe(0, 0, 0, [[0, -0.27], [0.105, -0.27], [0.085, -0.12], [0.075, -0.02], [0.045, 0.05], [0, 0.055]], gown, thin, m, true); else if (sleeve === 'long') h.lathe(0, 0, 0, [[0, -0.27], [0.05, -0.27], [0.058, -0.12], [0.068, -0.02], [0.04, 0.05], [0, 0.055]], top, thin, m, true); else { h.lathe(0, 0, 0, [[0, -0.3], [0.04, -0.28], [0.045, -0.1], [0, -0.06]], skin, thin, m, true); h.lathe(0, 0, 0, [[0, -0.155], [0.07, -0.155], [0.07, -0.05], [0.045, 0.045], [0, 0.055]], top, thin, m, true); } h.ball(0, -0.3, 0, 0.052, skin, thin, m); }));
      r[d < 0 ? 'legL' : 'legR'] = J(d * 0.088, 0.43, 0, 0, () => piece(k, 0, 0, 0, 0, h => { if (skirt) { h.cyl(0, -0.16, 0, 0.05, 0.058, 0.34, skin, thin, m); if (socks) h.cyl(0, -0.29, 0, 0.058, 0.056, 0.14, socks, thin, m); } else h.cyl(0, -0.18, 0, bell ? 0.118 : 0.082, bell ? 0.074 : 0.086, 0.37, pants, thin, m); h.ball(0, -0.375, 0.035, [0.074, 0.055, 0.125], feet, thin, m); }));
    }
    if (act) act.shadow(0.34);
  });
  const { armL: L, armR: R, legL, legR, head } = r, arms = (a, b, c = a, d = -b) => { L.rotation.set(a, 0, b); R.rotation.set(c, 0, d); }; arms(0, -0.2);
  const put = (to, x, y, z, fn) => { const g = piece(k, x, y, z, 0, fn); to.add(g); return g; };
  if (pose === 'wave') { R.rotation.z = 2.2; r.busyR = true; } else if (pose === 'up') { arms(0, -2.6); r.busyL = r.busyR = true; } else if (pose === 'reach') { arms(-1.25, -0.02); r.busyL = r.busyR = true; }
  else if (pose === 'photo') { arms(-1.85, 0.34); r.busyL = r.busyR = true; put(head, 0, 0.27, 0.4, h => { h.box(0, 0, 0, 0.24, 0.15, 0.09, '#3a3d48', 0.012); h.box(0, 0.045, 0, 0.245, 0.05, 0.094, '#b9bec4', 0); h.cyl(0, -0.01, 0.07, 0.055, 0.05, 0.07, '#23252e', 0.01, 10, 0, 0, Math.PI / 2); }); }
  else if (pose === 'read') { arms(-1, 0.2); r.busyL = r.busyR = true; head.rotation.x = 0.22; put(r.g, 0, 0.66, 0.34, h => { for (const d of [-1, 1]) { h.box(d * 0.09, 0, 0, 0.18, 0.02, 0.24, '#f6f1e2', 0, 0, d * 0.22, 0.6); h.box(d * 0.095, -0.018, 0.004, 0.2, 0.014, 0.26, book, 0.008, 0, d * 0.22, 0.6); } }); }
  else if (pose === 'point') { R.rotation.set(-1.45, 0, 0.12); r.busyR = true; } else if (pose === 'hold') { arms(-1.05, 0.22); r.busyL = r.busyR = true; }
  else if (pose === 'crouch') { legL.rotation.x = legR.rotation.x = -0.9; arms(-0.9, -0.05); head.rotation.x = 0.25; }
  else if (sit) { legL.rotation.x = legR.rotation.x = -1.42; arms(-0.5, -0.12); }
  if (o.umbrella) { put(R, 0, -0.3, 0.05, h => { h.rod([0, 0, 0], [0, 0.98, 0], 0.014, '#6b5140', 0.006, 5); h.lathe(0, 0.86, 0, [[0.52, -0.02], [0.52, 0], [0.3, 0.17], [0, 0.24]], o.umbrella, 0.014, 10); }); R.rotation.set(0, 0, 0.04); r.busyR = true; }
  if (o.basket) { put(L, 0, -0.32, 0.02, h => { h.lathe(0, -0.14, 0, [[0, -0.09], [0.12, -0.09], [0.17, 0.09], [0, 0.09]], C.woodPale, 0.012, 8); for (let i = 0; i < 4; i++) h.ball(Math.sin(i * 1.6) * 0.08, -0.04, Math.cos(i * 1.6) * 0.08, 0.06, ['#7fa84c', '#93b85a'][i % 2], 0, 5); }); r.busyL = true; }
  if (s !== 1) r.g.scale.setScalar(s); return r;
}

/** 騎腳踏車的人。path 是路線，用法跟 act.walk 一樣；其他欄位是人的外觀 */
export function rider(k, act, path, { speed = 3, start = 0, loop = false, y = null, col = '#3b4a5e', basket = true, ...look } = {}) {
  let p; const spin = [], g = act.joint(path[0][0], 0, path[0][1], 0, () => {
    piece(k, 0, 0, 0, 0, h => { const R = 0.33; h.rod([0, 0.74, -0.2], [0, 0.74, 0.38], 0.024, col, 0.012); h.rod([0, 0.34, 0], [0, 0.74, 0.38], 0.024, col, 0.012); h.rod([0, 0.34, 0], [0, 0.82, -0.24], 0.024, col, 0.012); h.rod([0, R, -0.55], [0, 0.34, 0], 0.02, col, 0.01); h.rod([0, R, -0.55], [0, 0.74, -0.2], 0.018, col, 0.01); h.rod([0, R, 0.55], [0, 0.94, 0.36], 0.024, col, 0.012); h.box(0, 0.84, -0.26, 0.17, 0.07, 0.27, '#4a3528', 0.014); h.rod([-0.25, 0.96, 0.32], [0.25, 0.96, 0.32], 0.02, '#a3a8ae', 0.01); h.box(0, 0.7, -0.58, 0.16, 0.03, 0.42, '#a3a8ae', 0.01); if (basket) h.box(0, 0.84, 0.58, 0.34, 0.24, 0.26, C.woodPale, 0.014); });
    for (const d of [-1, 1]) spin.push(act.joint(0, 0.33, d * 0.55, 0, () => piece(k, 0, 0, 0, 0, h => wheel(h, 0, 0, 0))));
    p = person(k, 0, -0.24, { ...look, act: null, y: 0.46, pose: 'none' }); act.shadow(0.3, 2.6);
  });
  p.armL.rotation.set(-1.15, 0, 0.06); p.armR.rotation.set(-1.15, 0, -0.06); const legs = [p.legL, p.legR].map(act.adopt), r = { g }; act.walk(r, path, { speed, start, loop, y });
  act.tick(t => { spin.forEach(w => { w.rotation.x = t * speed / 0.33; }); legs.forEach((l, i) => { l.rotation.x = -0.95 + Math.sin(t * speed * 1.1 + i * Math.PI) * 0.42; }); }); return r;
}

/** 鴨子：y 是水面高度。給 act 和 path 會沿著線游，不給就停著 */
export function duck(k, x, z, { turn = 0, y = 0, s = 1, col = '#f4f1ea', act = null, path = null, speed = 0.35, start = 0, loop = true } = {}) {
  const g = (act ? act.joint : k.group)(x, y, z, turn, () => piece(k, 0, 0, 0, 0, h => { h.ball(0, 0.09, 0, [0.15, 0.13, 0.23], col, 0.013, 8); h.ball(0, 0.15, -0.21, [0.07, 0.06, 0.09], col, 0, 5, 0, 0, 0.6); h.rod([0, 0.14, 0.15], [0, 0.31, 0.21], 0.05, col, 0.011, 5); h.ball(0, 0.35, 0.22, [0.085, 0.085, 0.095], col, 0.012, 7); h.box(0, 0.335, 0.33, 0.07, 0.025, 0.09, '#eda23a', 0.008); for (const d of [-1, 1]) { h.bud(d * 0.077, 0.37, 0.26, 0.017, '#2a1f2b'); h.ball(d * 0.13, 0.12, -0.02, [0.04, 0.08, 0.16], col === '#f4f1ea' ? '#dcd8cc' : shade(col, 0.8), 0, 6); } })); if (s !== 1) g.scale.setScalar(s);
  if (act && path) act.walk({ g }, path, { speed, start, loop }); if (act) act.tick(t => { g.position.y = y + Math.sin(t * 2 + start * 3) * 0.018; }); return g;
}
/** 白鷺鷥，站在水邊 */
export function egret(k, x, z, turn = 0, { y = 0, s = 1 } = {}) { const W = '#f6f4ec', g = piece(k, x, y, z, turn, h => { for (const d of [-1, 1]) h.rod([d * 0.05, 0, 0], [d * 0.05, 0.42, 0], 0.014, '#3a3d48', 0, 4); h.ball(0, 0.54, -0.04, [0.13, 0.14, 0.26], W, 0.014, 9, 0, 0, 0.35); h.rod([0, 0.62, 0.12], [0, 0.82, 0.2], 0.04, W, 0.011, 6); h.rod([0, 0.82, 0.2], [0, 1, 0.13], 0.034, W, 0.011, 6); h.ball(0, 1.03, 0.15, [0.055, 0.055, 0.08], W, 0.012, 7); h.rod([0, 1.03, 0.2], [0, 1, 0.42], 0.018, '#eda23a', 0.006, 4, 0.004); }); if (s !== 1) g.scale.setScalar(s); return g; }
/** 水牛 */
export function ox(k, x, z, turn = 0, { y = 0, s = 1, col = '#7d7468' } = {}) { const D = '#5f574e', g = piece(k, x, y, z, turn, h => { h.ball(0, 0.86, 0, [0.42, 0.42, 0.78], col, 0.025, 10); h.ball(0, 1.0, 0.5, [0.33, 0.36, 0.4], col, 0.02, 8); for (const a of [-1, 1]) for (const b of [-0.48, 0.46]) h.cyl(a * 0.22, 0.3, b, 0.1, 0.12, 0.62, D, 0.018, 7); h.limb([0, 0.98, 0.72], [0, 0.94, 1.02], 0.22, 0.2, col, 0.02, 8); h.ball(0, 0.92, 1.16, [0.19, 0.2, 0.27], col, 0.018, 9, 0, 0, 0.35); h.ball(0, 0.8, 1.35, [0.14, 0.11, 0.1], '#a99c8c', 0.014, 7); for (const a of [-1, 1]) { h.bud(a * 0.17, 0.98, 1.28, 0.035, '#2a1f2b'); h.ball(a * 0.27, 0.98, 1.06, [0.13, 0.05, 0.08], D, 0.012, 6, 0, a * -0.2); h.limb([a * 0.13, 1.1, 1.06], [a * 0.38, 1.2, 0.95], 0.055, 0.045, '#e3d6bb', 0.012, 6); h.limb([a * 0.38, 1.2, 0.95], [a * 0.46, 1.38, 0.78], 0.045, 0.015, '#e3d6bb', 0.012, 6); } h.rod([0, 1.0, -0.76], [0.06, 0.5, -0.9], 0.025, D, 0.01, 5); h.ball(0.06, 0.46, -0.9, [0.05, 0.09, 0.05], '#3f3a36', 0, 5); }); if (s !== 1) g.scale.setScalar(s); return g; }
/** 母雞；給 act 會低頭啄 */
export function hen(k, x, z, turn = 0, { y = 0, s = 1, col = '#c98a4a', act = null, start = 0 } = {}) { const g = (act ? act.joint : k.group)(x, y, z, turn, () => piece(k, 0, 0, 0, 0, h => { for (const d of [-1, 1]) h.rod([d * 0.05, 0, 0], [d * 0.05, 0.13, 0], 0.012, '#e0a03a', 0, 3); h.ball(0, 0.22, 0, [0.12, 0.12, 0.17], col, 0.012, 8); h.ball(0, 0.32, -0.15, [0.05, 0.1, 0.07], '#6b4a35', 0.01, 6, 0, 0, -0.5); h.limb([0, 0.25, 0.1], [0, 0.4, 0.15], 0.07, 0.055, col, 0.01, 7); h.bud(0, 0.48, 0.15, 0.045, '#d9483b'); h.bud(0, 0.39, 0.22, 0.03, '#e0a03a'); for (const d of [-1, 1]) h.bud(d * 0.05, 0.42, 0.18, 0.013, '#2a1f2b'); })); if (s !== 1) g.scale.setScalar(s); if (act) act.tick(t => { const u = Math.max(0, Math.sin(t * 1.6 + start * 2.1)); g.rotation.x = u * u * 0.75; }); return g; }
/** 往上冒的煙、蒸氣：一小串白色的團，越高越散 */
export function steam(k, act, x, y, z, { s = 1, n = 5, high = 0.9, speed = 0.32, col = '!#f1f0ea' } = {}) { for (let i = 0; i < n; i++) { const g = act.joint(x, y, z, i, () => piece(k, 0, 0, 0, 0, h => h.ground(() => h.lump(0, 0, 0, 0.085 * s, col)))); act.tick(t => { const u = (t * speed + i / n) % 1; g.position.set(x + Math.sin(u * 4 + i) * 0.09 * s * (0.3 + u), y + u * high, z + Math.cos(u * 3 + i * 2) * 0.05 * s); g.scale.setScalar(Math.max(0.001, Math.sin(Math.min(1, u * 1.25) * Math.PI) * (0.7 + u * 1.3))); }); } }
/** 天上飛的一群鳥：繞著 [x, y, z] 飛大圈 */
export function birds(k, act, [x, y, z], { n = 5, r = 14, speed = 0.22, s = 1, col = '#f6f4ec', start = 0 } = {}) {
  for (let i = 0; i < n; i++) { const w = [], g = act.joint(x, y, z, 0, () => { piece(k, 0, 0, 0, 0, h => h.ball(0, 0, 0, [0.09 * s, 0.08 * s, 0.26 * s], col, 0.012, 6)); for (const d of [-1, 1]) w.push(act.joint(d * 0.05 * s, 0, 0, 0, () => piece(k, 0, 0, 0, 0, h => h.box(d * 0.28 * s, 0, 0, 0.56 * s, 0.025, 0.19 * s, col, 0.01)))); }), a0 = start - i * 0.17, e = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.9; act.tick(t => { const a = t * speed + a0; g.position.set(x + Math.sin(a) * (r + e), y + Math.sin(a * 2 + i) * 0.6 + i * 0.12, z + Math.cos(a) * (r + e)); g.rotation.y = a + Math.PI / 2; w.forEach((q, j) => { q.rotation.z = (j ? 1 : -1) * (Math.sin(t * 7 + i * 1.3) * 0.55 + 0.1); }); }); }
}
/** 風箏：從手上 [x, y, z] 牽一條線，飛到 to [x, y, z] 附近搖 */
export function kite(k, act, [x, y, z], to, { col = '#d9584a', col2 = '#f2c84b', s = 1 } = {}) {
  const g = act.joint(...to, 0, () => piece(k, 0, 0, 0, 0, h => { const W = 0.62 * s, U = 0.62 * s, D = 0.95 * s; for (const [a, b, c, q] of [[[0, U, 0], [-W, 0, 0], [0, 0, 0.12], col], [[0, U, 0], [0, 0, 0.12], [W, 0, 0], col2], [[0, -D, 0], [0, 0, 0.12], [-W, 0, 0], col2], [[0, -D, 0], [W, 0, 0], [0, 0, 0.12], col]]) { h.tri(a, b, c, q); h.tri(a, c, b, q); } h.rod([0, U, -0.01], [0, -D, -0.01], 0.022 * s, C.woodPale, 0.01, 4); for (let i = 0; i < 5; i++) h.bud(Math.sin(i * 1.3) * 0.1 * s, -D - 0.22 * s * (i + 1), 0, 0.09 * s, i % 2 ? col : col2); }));
  const L = act.joint(x, y, z, 0, () => piece(k, 0, 0, 0, 0, h => h.rod([0, 0, 0], [0, 0, 1], 0.012, '#eeece4', 0, 3))), a = new THREE.Vector3(x, y, z), b = new THREE.Vector3(); act.tick(t => { b.set(to[0] + Math.sin(t * 0.8) * 1.1, to[1] + Math.sin(t * 1.3) * 0.6, to[2] + Math.cos(t * 0.6) * 0.7); g.position.copy(b); g.rotation.set(-0.35, Math.atan2(x - to[0], z - to[2]), Math.sin(t * 1.1) * 0.22); L.lookAt(b); L.scale.z = a.distanceTo(b); }); return g;
}
/** 會飄的旗子（素色，不是國旗）：旗子左上角在 [x, y, z]，往 turn 的右手邊飄；旗桿自己立 */
export function pennant(k, act, x, y, z, { turn = 0, w = 1.5, h: H = 0.9, col = '#c9533d', col2 = col } = {}) {
  const n = 5, seg = [], make = i => { if (i < n) seg.push(act.joint(i ? w / n : 0, 0, 0, 0, () => { piece(k, 0, 0, 0, 0, h => h.box(w / n / 2, -H / 2, 0, w / n + 0.02, H, 0.03, i % 2 ? col2 : col, 0.014)); make(i + 1); })); }; const g = act.joint(x, y, z, turn, () => make(0)); seg.reverse(); act.tick(t => { seg.forEach((q, i) => { q.rotation.y = Math.sin(t * 3.4 - i * 0.9) * 0.2; }); }); return g;
}
