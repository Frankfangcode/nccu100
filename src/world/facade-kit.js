/**
 * 建築細節零件庫：台灣校舍常見的立面與屋頂零件（立體窗框、窗台、遮陽板、冷氣室外機、鐵窗、落水管、
 * 女兒牆、水塔、樓梯間、通風球、太陽能板……）。只加外觀，不登記碰撞、不改建築量體。
 *
 * 為什麼要用這裡的函式，不要自己用 block() 疊：
 *   - 全部走工具箱（world/prefabs）合批，幾千個零件只多十幾次繪製；顏色請用 FK 色票，顏色越少合得越好。
 *   - 建築擋住主角變半透明時，用這裡蓋的零件會跟著淡掉；自己用 block() 疊在高處的東西會留在空中。
 *     自己要疊特別的零件，外面包一層 detail(() => { ...block()/mk()... })。
 *   - 網址加 ?detail=0 可以關掉全部細節，方便同機位前後對照。
 *
 * 座標：T = { x, z, th } 是建築自己的中心與旋轉角（跟 building-kit 的 toW 相同）；沒有旋轉的建築不用給，直接用世界座標。
 */
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { BOX, OUT, outline, toon } from '../render/kit.js';
import { asPrefab } from './prefabs/index.js';

const inGame = typeof document !== 'undefined' && typeof document.getElementById === 'function' && !!document.getElementById('stage');
/** 細節開關：遊戲頁面預設開，?detail=0 關；單元測試與工作台頁面不啟用 */
export const DETAIL = inGame && new URLSearchParams(location.search).get('detail') !== '0';

/** 共用色票 */
export const FK = {
  frame: '#f4f1e8', sill: '#d6d0c2', shade: '#ece7da', concrete: '#c9c5ba', dark: '#4d5662',
  ac: '#eef0ee', metal: '#a9b0b6', steel: '#d3dade', rust: '#a8786d', hut: '#ddd7c9', door: '#6b7f8c',
  coat: '#7fae88', coatGray: '#b9bcb4', solar: '#2f4a7a', pipe: '#b9b3a5', plant: '#58b550', soil: '#8a6a4f',
};

/** 所有細節的範圍與淡出開關：{ box, on, setFade }，給 systems/prontera.js 在建築半透明時一起淡掉 */
export const DETAILS = [];
/** 把 fn 裡加的東西當成「跟著建築一起淡掉」的細節。只放不會動、不用再拿到參考的東西。擺在屋頂上的要給 on（屋頂板高度），才知道是哪個量體的。 */
export function detail(fn, { on = null } = {}) {
  if (!DETAIL) return;
  const list = [], box = new THREE.Box3();
  const pf = asPrefab(() => {
    const n0 = scene.children.length; fn();
    scene.children.slice(n0).forEach(r => { box.expandByObject(r); r.traverse(o => { if (o.isMesh && o.material !== OUT) list.push(o); }); });
  }, { fade: () => list });
  if (list.length) DETAILS.push({ box, on, setFade: pf.setFade, tris: list.reduce((n, o) => n + (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3, 0) });
}

const ORIGIN = { x: 0, z: 0, th: 0 };
const ANG = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 };
const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 14), DOME = new THREE.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), BALL = new THREE.SphereGeometry(0.5, 10, 7);
/** 依位置決定的固定亂數：每次開遊戲長得一樣 */
export function rng(seed) { let a = Math.floor(Math.abs(Math.sin(seed * 12.9898) * 43758.5453) * 1e6) | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function add(geo, color, x, y, z, sx, sy, sz, ry, cast, line) {
  const m = new THREE.Mesh(geo, toon(color)); m.position.set(x, y, z); m.rotation.y = ry; m.scale.set(sx, sy, sz);
  m.castShadow = !!cast; m.receiveShadow = true; scene.add(m);
  if (line && OUT.visible) { const o = outline(m, 0); o.scale.set(1 + 2 * line / sx, 1 + 2 * line / sy, 1 + 2 * line / sz); }
  return m;
}

/**
 * 定義一面牆。cx、cz 是牆面中心（貼在牆面上），w 是寬，y0～y1 是高度範圍，facing 是朝外的方向（'+z'、'-z'、'+x'、'-x'，建築自己的座標）。
 * 回傳的物件給下面的 windows()、acUnit() 等使用；u 是沿牆的水平位置，從外面看往右為正，0 在正中間。
 */
export function wall(cx, cz, w, y0, y1, facing, T = ORIGIN) {
  const th = T.th || 0, a = ANG[facing] + th, c = Math.cos(th), s = Math.sin(th);
  const wx = T.x + cx * c + cz * s, wz = T.z - cx * s + cz * c, ca = Math.cos(a), sa = Math.sin(a);
  return { w, y0, y1, seed: wx * 1.7 + wz * 3.1 + a,
    /** 在牆上放一個方塊：u 沿牆位置、y 高度、out 中心離牆面多遠、du×dy×dd 尺寸 */
    box: (u, y, out, du, dy, dd, color, cast, line) => add(BOX, color, wx + u * ca + out * sa, y, wz - u * sa + out * ca, du, dy, dd, a, cast, line),
    put: (geo, u, y, out, sx, sy, sz, color, cast, rx) => { const m = add(geo, color, wx + u * ca + out * sa, y, wz - u * sa + out * ca, sx, sy, sz, a, cast); if (rx) { m.rotation.order = 'YXZ'; m.rotation.x = rx; } return m; } };
}

/** 冷氣室外機：白色機身、深色風扇、鐵架 */
export function acUnit(W, u, y, { w = 0.9, h = 0.62 } = {}) {
  detail(() => acParts(W, u, y, w, h));
}
function acParts(W, u, y, w, h) {
  W.box(u, y, 0.24, w, h, 0.36, FK.ac, true, 0.015);
  W.put(CYL, u - w * 0.16, y, 0.43, h * 0.74, 0.03, h * 0.74, FK.dark, false, Math.PI / 2);
  W.box(u + w * 0.34, y, 0.425, w * 0.12, h * 0.7, 0.02, FK.metal);
  W.box(u, y - h / 2 - 0.04, 0.22, w * 0.9, 0.05, 0.42, FK.metal);
}
/** 突出的鐵窗：外框加直條 */
export function ironGrille(W, u, y, w, h, color = FK.metal) { detail(() => grilleParts(W, u, y, w, h, color)); }
function grilleParts(W, u, y, w, h, color) {
  const d = 0.38;
  [-h / 2, h / 2].forEach(dy => W.box(u, y + dy, d / 2 + 0.02, w + 0.1, 0.05, d, color));
  W.box(u, y, d, w + 0.1, 0.035, 0.035, color);
  const n = Math.max(3, Math.round(w / 0.3)); for (let i = 0; i <= n; i++) W.box(u - w / 2 + w * i / n, y, d, 0.035, h, 0.035, color);
}

/**
 * 立體窗：對齊牆面貼圖裡畫好的窗戶，補上遮陽板、窗台、窗框、直櫺，讓窗看起來內凹。
 * cols、rows：這面牆橫向、縱向重複幾格（跟貼圖的 repeat 相同）。
 * win：窗在一格裡的位置 [左, 上, 寬, 高]，用 0～1 的比例（貼圖 128 見方時就是像素 ÷ 128，上是從上往下量）；一格有兩個窗就給陣列的陣列。
 * 選項：
 *   shade 遮陽板深度（0 = 不要）、sill 窗台深度、jamb 兩側窗框凸出、mull 直櫺數（1 = 中間一條）、rail 橫櫺（true = 上方三分之一處一條）
 *   frame、shadeColor、sillColor 顏色（預設用 FK）
 *   ac、grille：0～1，多少比例的窗下掛冷氣、裝鐵窗（位置固定亂數；ac 在窗台下方）
 *   skip(c, r)：回傳 true 的那一格不做（被別的量體擋住、是門口、或已經有自己的造型）；r 從最下面一層算起
 */
export function windows(W, { cols, rows, win = [0.156, 0.234, 0.688, 0.5], shade = 0.42, sill = 0.24, jamb = 0.13, mull = 1, rail = false,
  frame = FK.frame, shadeColor = FK.shade, sillColor = FK.sill, ac = 0, grille = 0, skip = null } = {}) {
  if (!DETAIL) return;
  const list = Array.isArray(win[0]) ? win : [win], cw = W.w / cols, ch = (W.y1 - W.y0) / rows, R = rng(W.seed + 0.37);
  detail(() => {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const k1 = R(), k2 = R(), k3 = R();
      if (skip && skip(c, r)) continue;
      for (const [wx, wy, ww, wh] of list) {
        const w = ww * cw, h = wh * ch, u = -W.w / 2 + (c + wx + ww / 2) * cw, y = W.y0 + (r + 1 - wy - wh / 2) * ch;
        if (shade) W.box(u, y + h / 2 + 0.09, shade / 2, Math.min(cw, w + 0.26), 0.1, shade, shadeColor, true);
        if (sill) W.box(u, y - h / 2 - 0.05, sill / 2, Math.min(cw, w + 0.18), 0.09, sill, sillColor);
        if (jamb && ww < 0.97) [-1, 1].forEach(s => W.box(u + s * (w / 2 + 0.03), y, jamb / 2, 0.08, h, jamb, frame));
        for (let i = 1; i <= mull; i++) W.box(u - w / 2 + w * i / (mull + 1), y, 0.035, 0.06, h, 0.07, frame);
        if (rail) W.box(u, y + h * 0.18, 0.03, w, 0.05, 0.06, frame);
        if (grille > k1 && list.length === 1) grilleParts(W, u, y, w, h * 0.96, FK.metal);
        else if (ac > k2 && list.length === 1) acParts(W, u + (k3 - 0.5) * Math.max(0, w - 0.9), y - h / 2 - 0.44, 0.86, 0.56);
      }
    }
  });
}

/** 落水管：從 y1 到 y0，附固定環 */
export function downpipe(W, u, y0 = W.y0, y1 = W.y1, color = FK.pipe) {
  detail(() => { W.put(CYL, u, (y0 + y1) / 2, 0.1, 0.13, y1 - y0, 0.13, color); for (let y = y0 + 1.2; y < y1; y += 2.6) W.box(u, y, 0.09, 0.22, 0.07, 0.2, color); });
}
/** 牆面水平飾帶（樓層線）：ys 是高度清單 */
export function bands(W, ys, { h = 0.16, d = 0.1, color = FK.sill } = {}) { detail(() => ys.forEach(y => W.box(0, y, d / 2, W.w + d * 2, h, d, color))); }
/** 垂直壁柱：us 是沿牆位置清單 */
export function pilasters(W, us, { w = 0.42, d = 0.18, color = FK.shade } = {}) { detail(() => us.forEach(u => W.box(u, (W.y0 + W.y1) / 2, d / 2, w, W.y1 - W.y0, d, color, true))); }
/** 小雨遮（後門、側門）：薄板加兩支斜撐 */
export function awning(W, u, y, w = 2, d = 1, color = FK.shade) { detail(() => { W.box(u, y, d / 2, w, 0.12, d, color, true, 0.02); [-1, 1].forEach(s => W.box(u + s * w * 0.42, y - 0.22, d * 0.3, 0.06, 0.06, d * 0.6, FK.metal)); }); }

/**
 * 屋頂：女兒牆、防水漆地面與設備。範圍 x0～x1、z0～z1（建築自己的座標），y 是屋頂板的高度。
 *   parapet：女兒牆高度（0 = 不要，已經有女兒牆的建築請給 0）、color 女兒牆顏色、cap 壓頂顏色、t 厚度
 *   coat：防水漆顏色（null = 不鋪），常見是綠色 FK.coat 或灰色 FK.coatGray
 *   items：要擺的設備，例如 ['hut','tank','tank','acs','vent','vent','pipes','solar','garden','antenna']；放不下的會自動略過
 *   avoid：不能擺的範圍 [[x0, x1, z0, z1], ...]（屋頂上已經有的東西、樓上的量體）
 */
export function roof({ x0, x1, z0, z1, y, T = ORIGIN, parapet = 0.7, t = 0.24, color = FK.concrete, cap = FK.frame, coat = FK.coatGray, items = [], avoid = [], seed = 0 }) {
  if (!DETAIL) return;
  const th = T.th || 0, c = Math.cos(th), s = Math.sin(th), R = rng(T.x * 1.3 + T.z * 2.7 + x0 + z1 * 1.9 + seed + 0.61);
  const at = (geo, col, lx, ly, lz, sx, sy, sz, cast, line, ry = 0) => add(geo, col, T.x + lx * c + lz * s, y + ly, T.z - lx * s + lz * c, sx, sy, sz, th + ry, cast, line);
  const box = (...a) => at(BOX, ...a), W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, edge = parapet ? t : 0.15;
  detail(() => {
    if (coat) box(coat, cx, 0.03, cz, W - edge * 2, 0.05, D - edge * 2);
    if (parapet) for (const [px, pz, pw, pd] of [[cx, z0 + t / 2, W, t], [cx, z1 - t / 2, W, t], [x0 + t / 2, cz, t, D - t * 2], [x1 - t / 2, cz, t, D - t * 2]]) {
      box(color, px, parapet / 2, pz, pw, parapet, pd, true); box(cap, px, parapet + 0.05, pz, pw + 0.12, 0.1, pd + 0.12, true, 0.02); }
  }, { on: y });
  const placed = avoid.map(a => a.slice()), SIZE = { hut: [3.2, 2.8], tank: [1.9, 1.9], acs: [2.8, 1.2], vent: [0.9, 0.9], pipes: [3.4, 0.8], solar: [4.2, 2.4], garden: [2.6, 1.4], antenna: [0.8, 0.8], skylight: [2.4, 1.6] };
  for (const kind of items) {
    const [sw, sd] = SIZE[kind] || [1, 1]; let ok = null;
    for (let k = 0; k < 60 && !ok; k++) {
      const turn = R() < 0.5, w = turn ? sd : sw, d = turn ? sw : sd, m = edge + 0.35;
      if (W < w + m * 2 || D < d + m * 2) continue;
      const lx = x0 + m + w / 2 + R() * (W - w - m * 2), lz = z0 + m + d / 2 + R() * (D - d - m * 2);
      if (placed.every(([a, b, e, f]) => lx + w / 2 + 0.3 < a || lx - w / 2 - 0.3 > b || lz + d / 2 + 0.3 < e || lz - d / 2 - 0.3 > f)) ok = { lx, lz, turn, w, d };
    }
    if (!ok) continue;
    const { lx, lz, turn, w, d } = ok, ry = turn ? Math.PI / 2 : 0; placed.push([lx - w / 2, lx + w / 2, lz - d / 2, lz + d / 2]);
    const p = (col, dx, ly, dz, sx, sy, sz, cast, line, geo = BOX) => at(geo, col, lx + (turn ? dz : dx), ly, lz + (turn ? -dx : dz), sx, sy, sz, cast, line, ry);
    detail(() => {
      if (kind === 'hut') { p(FK.hut, 0, 1.2, 0, 3, 2.4, 2.5, true, 0.03); p(FK.concrete, 0, 2.47, 0, 3.4, 0.16, 2.9, true, 0.02); p(FK.door, -0.6, 0.98, 1.27, 0.95, 1.9, 0.06); p(FK.dark, 0.8, 1.45, 1.27, 0.7, 0.5, 0.05); }
      else if (kind === 'tank') {   // 不鏽鋼水塔：腳架、圓桶、箍、圓頂、爬梯
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => p(FK.metal, a * 0.55, 0.35, b * 0.55, 0.1, 0.7, 0.1)); p(FK.metal, 0, 0.7, 0, 1.4, 0.08, 1.4);
        p(FK.steel, 0, 1.5, 0, 1.45, 1.5, 1.45, true, 0.03, CYL); [1.05, 1.5, 1.95].forEach(q => p(FK.metal, 0, q, 0, 1.51, 0.07, 1.51, false, 0, CYL)); p(FK.steel, 0, 2.25, 0, 1.45, 0.7, 1.45, true, 0, DOME); p(FK.metal, 0, 2.62, 0, 0.3, 0.12, 0.3, false, 0, CYL);
        p(FK.pipe, 0.76, 1.2, 0, 0.09, 2.3, 0.09, false, 0, CYL); }
      else if (kind === 'acs') [-0.75, 0.75].forEach(dx => { p(FK.metal, dx, 0.12, 0, 1.2, 0.12, 0.8); p(FK.ac, dx, 0.72, 0, 1.2, 1.1, 0.75, true, 0.02); p(FK.dark, dx, 1.285, 0, 0.8, 0.04, 0.62, false, 0, CYL); p(FK.metal, dx, 0.7, 0.385, 1, 0.8, 0.03); });
      else if (kind === 'vent') { p(FK.metal, 0, 0.3, 0, 0.42, 0.6, 0.42, true, 0, CYL); p(FK.steel, 0, 0.8, 0, 0.72, 0.56, 0.72, true, 0.02, BALL); }
      else if (kind === 'pipes') {   // 貼近屋頂的水管：兩條銀灰管、低矮墊塊、一端立管加閥門
        [-0.16, 0.16].forEach(dz => { p(FK.steel, 0, 0.2, dz, 3.2, 0.13, 0.13, true); p(FK.steel, 1.55, 0.5, dz, 0.13, 0.7, 0.13, true); p(FK.rust, 1.55, 0.72, dz, 0.24, 0.08, 0.24); });
        [-1.2, 0, 1.1].forEach(dx => p(FK.concrete, dx, 0.09, 0, 0.18, 0.12, 0.56)); }
      else if (kind === 'solar') { [-1, 1].forEach(q => { const m = p(FK.solar, 0, 0.55, q * 0.6, 4, 0.07, 1.15, true, 0.02); m.rotation.order = 'YXZ'; m.rotation.x = 0.28; [-1.3, 0, 1.3].forEach(dx => { const f = p(FK.steel, dx, 0.6, q * 0.6, 0.05, 0.05, 1.15); f.rotation.order = 'YXZ'; f.rotation.x = 0.28; }); }); [-1.7, 1.7].forEach(dx => p(FK.metal, dx, 0.27, 0, 0.08, 0.5, 1.9)); }
      else if (kind === 'garden') { p(FK.soil, 0, 0.22, 0, 2.5, 0.4, 1.3, true, 0.02); [[-0.8, 0.1, 0.7], [0, -0.15, 0.85], [0.8, 0.12, 0.65]].forEach(([dx, dz, q]) => p(FK.plant, dx, 0.55, dz, q, q * 0.8, q, true, 0, BALL)); }
      else if (kind === 'antenna') { p(FK.metal, 0, 1.6, 0, 0.07, 3.2, 0.07, true); [2.3, 2.7, 3.05].forEach((q, i) => p(FK.metal, 0, q, 0, 1.1 - i * 0.28, 0.05, 0.05)); }
      else if (kind === 'skylight') { p(FK.concrete, 0, 0.18, 0, 2.3, 0.34, 1.5, true, 0.02); p('#a9d3e0', 0, 0.4, 0, 2.1, 0.12, 1.3); [-0.5, 0.5].forEach(dx => p(FK.frame, dx, 0.47, 0, 0.06, 0.05, 1.3)); }
    }, { on: y });
  }
}

/** 統計（__game.facadeStats()；給範圍 facadeStats(x0, x1, z0, z1) 就只算那一塊，方便量單棟的三角形數） */
export const facadeStats = (x0 = -Infinity, x1 = Infinity, z0 = -Infinity, z1 = Infinity) => {
  const v = new THREE.Vector3(), inside = DETAILS.filter(d => { d.box.getCenter(v); return v.x > x0 && v.x < x1 && v.z > z0 && v.z < z1; });
  return { enabled: DETAIL, groups: inside.length, tris: inside.reduce((n, d) => n + d.tris, 0) };
};
