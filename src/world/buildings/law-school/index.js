/**
 * 法學院（2025 年啟用的新院館，蓋在憩賢樓原址，地圖 D3）。
 *
 * 外觀重點（對照 photos/）：
 *   - 8 層樓的長條板樓，長邊沿四維道東西向
 *   - 西端窄面：深灰牆，北半部有白色大框，框內兩個橘色凸盒，框頂立「College of LAW」字牌
 *   - 北面：一樓深色退縮加白柱，二三樓玻璃帷幕，白色挑出厚板，上面五層是白色橫線板加橘色直格柵
 *   - 白色挑出平屋頂，屋頂上有深灰色機房
 *   - 北側入口有兩層樓高的白色門廊、台階，旁邊是清水混凝土「法學院」石碑
 *
 * 座標：建築自己的座標 lx 往西為正（朝環山一道），lz 往北為正（朝四維道）。
 */
import * as THREE from 'three';
import { scene } from '../../../core/engine.js';
import { GRAD, basic, block, canvasTex, hText, plane, toon } from '../../../render/kit.js';
import { boxC } from '../../../core/collision.js';
import { FK, detail, downpipe, roof, wall, windows } from '../../facade-kit.js';
import { defineBuilding } from '../../registry.js';

// 建築中心（世界座標）與尺寸
const LAW = { x: -118.5, z: -100 };
const L = 54;          // 東西長
const D = 16;          // 南北寬
const GROUND = 4.5;    // 一樓高度
const BAND = 11.8;     // 白色挑出厚板的頂面高度（二三樓玻璃帷幕在它下面）
const TOP = 26.8;      // 主體頂面（屋頂板在上面）
const FLOOR = 3;       // 上面五層的樓高
const FIN_FROM = -L / 2, FIN_TO = L / 2 - 12;   // 有橘色格柵的範圍（西端 12 公尺是素面灰牆）

// 入口台階（北面）
const STEP = { lx: -4, w: 9 };

const BAR = new THREE.BoxGeometry(1, 1, 1);

const COL = {
  wall: '#666a71', dark: '#43464c', white: '#efefea', fin: '#d4915a', glass: '#a9c2cc', stone: '#c9cac5',
};

/** 灰牆＋窗戶，一格 = 3 公尺寬、一層樓高 */
function windowTex(rx, ry, offY) {
  const t = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = COL.wall; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2f3237'; g.fillRect(22, 34, 84, 66);
    g.fillStyle = '#8fa6b2'; g.fillRect(28, 40, 34, 54); g.fillRect(66, 40, 34, 54);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(28, 40, 34, 10);
  }, [rx, ry]);
  t.offset.y = offY || 0;
  return new THREE.MeshToonMaterial({ map: t, gradientMap: GRAD });
}

/** 二三樓的玻璃帷幕：深色窗框格子 */
function curtainTex(rx, ry) {
  const t = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#9db8c1'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 0, w, 30);
    g.fillStyle = '#34363b';
    for (let x = 0; x <= w; x += 32) g.fillRect(x - 3, 0, 6, h);
    for (let y = 0; y <= h; y += 42) g.fillRect(0, y - 3, w, 6);
  }, [rx, ry]);
  return new THREE.MeshToonMaterial({ map: t, gradientMap: GRAD });
}

/** 六面各自指定材質的方塊：順序 +x(西) -x(東) 上 下 +z(北) -z(南) */
function box6(parent, x, y, z, sx, sy, sz, mats) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mats);
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}

/** 「College of LAW」白色立體字牌 */
function lawSignTex() {
  return canvasTex(512, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.font = '900 64px "Noto Sans TC", Arial, sans-serif';
    g.lineWidth = 10; g.strokeStyle = '#3a3d42'; g.strokeText('College of', w / 2, 62);
    g.fillStyle = '#ffffff'; g.fillText('College of', w / 2, 62);
    g.font = '900 150px Arial, sans-serif';
    g.lineWidth = 14; g.strokeText('LAW', w / 2, 172);
    g.fillText('LAW', w / 2, 172);
  });
}

/** 外觀細節：屋頂設備、素面牆與端牆的窗框、帷幕直櫺、入口扶手與一樓小物（只加外觀） */
function addDetails() {
  const T = { ...LAW, th: 0 }, RY = TOP + 0.9;   // 沒有旋轉
  /* 屋頂：白色挑出平板上鋪防水層、矮壓頂、太陽能板與空調 */
  roof({ x0: -L / 2 - 1.1, x1: L / 2 + 1.1, z0: -D / 2 - 1.1, z1: D / 2 + 1.1, y: RY, T, parapet: 0.35, t: 0.3, color: COL.white, cap: FK.frame, coat: FK.coatGray,
    avoid: [[20, 25.8, -2, 6], [-11, -1, -4.5, 2.5], [24.5, 29, -0.5, 9]],
    items: ['solar', 'solar', 'solar', 'solar', 'acs', 'acs', 'acs', 'pipes', 'pipes', 'vent', 'vent', 'vent', 'tank'] });
  // 兩個機房：壓頂、百葉、檢修門
  detail(() => {
    [[L / 2 - 4, 2, 5, 7, TOP + 4.3], [-6, -1, 9, 6, TOP + 3]].forEach(([x, z, w, d, top]) => {
      const F = wall(x, z + d / 2, w, RY, top, '+z', T);
      F.box(0, top + 0.08, -d / 2, w + 0.3, 0.16, d + 0.3, FK.metal, true, 0.02);
      for (let y = RY + 0.5; y < top - 0.3; y += 0.3) F.box(w * 0.2, y, 0.04, w * 0.4, 0.1, 0.08, FK.metal);
      F.box(-w * 0.25, RY + 0.7, 0.04, 0.8, 1.4, 0.06, FK.door);
    });
  }, { on: RY });
  /* 西段素面灰牆（南北兩面）與兩端窄面的立體窗。貼圖一格 3 公尺，由屋頂往下數 */
  const TRIM = { win: [22 / 128, 34 / 128, 84 / 128, 66 / 128], shade: 0.22, sill: 0.18, jamb: 0.08, frame: FK.metal, shadeColor: COL.white, sillColor: FK.metal };
  [wall(21, D / 2, 12, TOP - FLOOR * 5, TOP, '+z', T), wall(21, -D / 2, 12, TOP - FLOOR * 5, TOP, '-z', T)].forEach(W => windows(W, { cols: 4, rows: 5, ...TRIM }));
  const east = wall(-L / 2, -0.5, 15, TOP - FLOOR * 7, TOP, '-x', T);
  windows(east, { cols: 5, rows: 7, ...TRIM });
  // 西端南半部（北半部是白色大框）：二樓以上
  windows(wall(L / 2, -4.5, 6, TOP - FLOOR * 6, TOP, '+x', T), { cols: 2, rows: 6, ...TRIM });
  downpipe(east, 7.8, 0, TOP);
  /* 二三樓帷幕的直櫺與橫櫺（兩面） */
  detail(() => {
    const cw = FIN_TO - FIN_FROM, cmid = (FIN_TO + FIN_FROM) / 2, y0 = GROUND + 0.5, y1 = BAND - 0.9;
    [1, -1].forEach(s => {
      const W = wall(cmid, s * (D / 2 + 0.11), cw, y0, y1, s > 0 ? '+z' : '-z', T);
      for (let u = -cw / 2 + 2; u < cw / 2 - 1; u += 2) {
        const lx = cmid + s * u;
        if (s > 0 && Math.abs(lx - STEP.lx) < 5.6) continue;   // 門廊自己擋住的那段
        W.box(u, (y0 + y1) / 2, 0.08, 0.1, y1 - y0, 0.14, FK.dark);
      }
    });
    // 南面一樓的玻璃窗與後門
    const B = wall(0, -(D / 2 - 1.5), L - 3, 0, GROUND, '-z', T);
    for (let u = -22; u <= 22; u += 5.5) {
      B.box(u, 2.1, 0.04, 3.2, 2.4, 0.08, '#4f6370'); [-0.8, 0, 0.8].forEach(d => B.box(u + d, 2.1, 0.1, 0.07, 2.4, 0.05, FK.metal));
      B.box(u, 3.4, 0.2, 3.4, 0.1, 0.4, COL.white, true);
    }
  });
  /* 北面一樓：深色大窗、玻璃門框與把手、門廊嵌燈、台階扶手、柱間灌木、腳踏車架、無文字標示牌 */
  detail(() => {
    const N = wall(0, D / 2 - 1.5, L - 3, 0, GROUND, '+z', T);
    [-22, -16.5, 9, 14.5, 20].forEach(u => { N.box(u, 2.2, 0.04, 3, 2.3, 0.08, '#4f6370'); [-0.75, 0, 0.75].forEach(d => N.box(u + d, 2.2, 0.1, 0.07, 2.3, 0.05, FK.metal)); N.box(u, 2.9, 0.1, 3, 0.07, 0.05, FK.metal); });
    const G = wall(STEP.lx, D / 2 - 1.39, 6, 0.6, 3.2, '+z', T);
    [-3, -1.5, 0, 1.5, 3].forEach(u => G.box(u, 1.9, 0.03, 0.1, 2.6, 0.08, FK.dark)); G.box(0, 2.75, 0.03, 6, 0.08, 0.08, FK.dark);
    [-0.25, 0.25].forEach(u => G.box(u, 1.7, 0.1, 0.06, 0.6, 0.06, FK.steel));
    const P = wall(STEP.lx, D / 2 + 0.8, 11, 0, BAND, '+z', T);
    [-3, -1, 1, 3].forEach(u => P.box(u, BAND - 2.34, 0.4, 0.4, 0.08, 0.4, FK.frame));
    // 扶手：台階兩側，一支斜桿兩根立柱
    [-3.9, 3.9].forEach(u => {
      const H = wall(STEP.lx + u, D / 2 - 0.6, 1, 0, 2, '+z', T);
      H.box(0, 1.05, 0.2, 0.07, 0.9, 0.07, FK.steel); H.box(0, 0.7, 2.3, 0.07, 0.9, 0.07, FK.steel);
      const m = H.put(BAR, 0, 1.33, 1.25, 0.08, 0.08, Math.hypot(2.1, 0.35), FK.steel); m.rotation.order = 'YXZ'; m.rotation.x = Math.atan(0.35 / 2.1);
    });
    for (let lx = -L / 2 + 4.75; lx < L / 2 - 2; lx += 5.5) {
      if (lx > STEP.lx - 13.5 && lx < STEP.lx + 6) continue;
      const S = wall(lx, D / 2 - 0.9, 3, 0, 1, '+z', T);
      S.box(0, 0.2, 0, 3.4, 0.4, 0.7, FK.concrete, true, 0.02); [-1.1, 0, 1.1].forEach(u => S.box(u, 0.6, 0, 0.8, 0.45, 0.55, FK.plant, true));
    }
    // 石碑的清水模孔與前面的腳踏車架
    const K = wall(STEP.lx - 9, D / 2 + 3.55, 7, 0, 2.6, '+z', T);
    for (let u = -3.1; u <= 3.2; u += 1.24) [0.35, 2.3].forEach(y => K.box(u, y, 0.01, 0.1, 0.1, 0.02, FK.metal));
    const R = wall(STEP.lx + 9.5, D / 2 - 0.4, 6, 0, 1, '+z', T);
    for (let i = 0; i < 6; i++) { const u = -1.8 + i * 0.7; [0.05, 0.95].forEach(o => R.box(u, 0.36, o, 0.06, 0.72, 0.06, FK.metal)); R.box(u, 0.72, 0.5, 0.06, 0.06, 0.96, FK.metal); }
    const Q = wall(STEP.lx - 4, D / 2 - 1.5, 2, 0, 3, '+z', T);
    Q.box(-3.2, 1.8, 0.05, 0.8, 1, 0.06, FK.dark); Q.box(-3.2, 1.9, 0.09, 0.55, 0.55, 0.03, FK.frame);
  });
  // 西端陽台欄杆的立柱與扶手
  detail(() => {
    const W = wall(L / 2 + 2, -4, 7.6, GROUND, GROUND + 1.7, '+x', T);
    W.box(0, GROUND + 1.7, 0, 7.6, 0.08, 0.1, FK.steel);
    for (let u = -3.7; u <= 3.8; u += 1.85) W.box(u, GROUND + 1.15, 0.02, 0.07, 1.1, 0.07, FK.steel);
  }, { on: GROUND });
}

function build() {
  const G = new THREE.Group();
  G.position.set(LAW.x, 0, LAW.z);
  scene.add(G);
  const W = toon(COL.white), DARK = toon(COL.dark), FIN = toon(COL.fin);

  /* 一樓：深色、往內退縮，前後各一排白柱 */
  block(0, GROUND / 2, 0, L - 3, GROUND, D - 3, DARK, 0.04, G);
  for (let lx = -L / 2 + 2; lx <= L / 2 - 2; lx += 5.5) {
    [1, -1].forEach(s => block(lx, GROUND / 2, s * (D / 2 - 0.7), 0.8, GROUND, 0.8, W, 0.03, G));
  }
  // 北面入口：玻璃門
  block(STEP.lx, 1.6, D / 2 - 1.45, 6, 3.2, 0.12, basic({ color: '#9fb9c4' }), 0, G);
  block(STEP.lx, 3.5, D / 2 - 1.4, 7, 0.5, 0.3, W, 0, G);
  // 入口門廊：凸出的兩層樓高白色框，框頂寫「法學院」，門上方白帶寫「College of Law」
  const PW = 11, PD = 2.4, PH = BAND - 0.9;
  [-1, 1].forEach(s => block(STEP.lx + s * (PW / 2 - 0.45), PH / 2, D / 2 + PD / 2 - 0.4, 0.9, PH, PD, W, 0.04, G));
  block(STEP.lx, PH - 0.7, D / 2 + PD / 2 - 0.4, PW, 1.4, PD, W, 0.04, G);
  block(STEP.lx, (GROUND + PH - 1.4) / 2, D / 2 + 0.35, PW - 1.8, PH - 1.4 - GROUND, 0.12, curtainTex(3, 2), 0, G);
  const pw = plane(4.2, 1.1, basic({ map: hText('法學院', '#4a4d52', '900 120px "Noto Serif TC", "Noto Sans TC", serif', 520, 160, 80), transparent: true }), 0, 0, 0);
  scene.remove(pw); pw.position.set(STEP.lx, PH - 0.7, D / 2 + PD - 0.38); G.add(pw);
  const cl = plane(9, 1.1, basic({ map: hText('College of Law', '#ffffff', '900 64px Arial, sans-serif', 1024, 120, 40), transparent: true }), 0, 0, 0);
  scene.remove(cl); cl.position.set(STEP.lx, GROUND + 0.25, D / 2 + 0.32); G.add(cl);

  /* 主體（二樓到頂樓）：灰牆＋窗戶 */
  const H = TOP - GROUND, ry = H / FLOOR, off = Math.ceil(ry) - ry;
  const longWall = windowTex(L / 3, ry, off), endWall = windowTex(D / 3, ry, off);
  const ROOFC = toon('#cfd1cc');
  box6(G, 0, GROUND + H / 2, 0, L, H, D, [toon(COL.dark), endWall, ROOFC, DARK, longWall, longWall]);

  /* 二三樓玻璃帷幕（南北兩面，格柵段）與上方白色挑出厚板 */
  const cw = FIN_TO - FIN_FROM, cmid = (FIN_TO + FIN_FROM) / 2;
  [1, -1].forEach(s => {
    block(cmid, (GROUND + BAND - 0.9) / 2 + 0.2, s * (D / 2 + 0.06), cw, BAND - 0.9 - GROUND - 0.4, 0.1, curtainTex(cw / 4, 2), 0, G);
    block(0, BAND - 0.45, s * (D / 2 + 0.45), L + 0.2, 0.9, 0.9, W, 0.03, G);
    block(0, GROUND + 0.25, s * (D / 2 + 0.15), L, 0.5, 0.3, W, 0, G);
  });

  /* 上面五層：白色橫線板＋橘色直格柵（用 InstancedMesh，手機比較順） */
  const finGeo = new THREE.BoxGeometry(0.28, TOP - BAND, 0.7);
  const fins = [];
  for (let lx = FIN_FROM + 0.8; lx <= FIN_TO - 0.4; lx += 1.6) [1, -1].forEach(s => fins.push([lx, s]));
  const inst = new THREE.InstancedMesh(finGeo, FIN, fins.length);
  const m4 = new THREE.Matrix4();
  fins.forEach(([lx, s], i) => { m4.makeTranslation(lx, (BAND + TOP) / 2, s * (D / 2 + 0.35)); inst.setMatrixAt(i, m4); });
  inst.castShadow = true; inst.receiveShadow = true; G.add(inst);
  [1, -1].forEach(s => {
    for (let y = BAND + FLOOR; y < TOP - 0.1; y += FLOOR) block(cmid, y, s * (D / 2 + 0.4), cw, 0.25, 0.8, W, 0, G);
  });

  /* 屋頂：白色挑出平板，下緣一條深色陰影線，屋頂上兩個機房 */
  block(0, TOP + 0.45, 0, L + 2.2, 0.9, D + 2.2, W, 0.05, G);
  block(0, TOP + 0.02, 0, L + 1.8, 0.1, D + 1.8, toon('#8b8e93'), 0, G);
  block(L / 2 - 4, TOP + 2.6, 2, 5, 3.4, 7, toon('#4a4d52'), 0.04, G);
  block(-6, TOP + 1.9, -1, 9, 2.2, 6, toon('#55585d'), 0.04, G);

  /* 西端：白色大框（北半部）、框內兩個橘色凸盒、框頂字牌 */
  const ex = L / 2 + 0.45, f0 = 0.2, f1 = 7.6;
  [f0, f1].forEach(lz => block(ex, (GROUND + TOP + 2.4) / 2, lz, 0.9, TOP + 2.4 - GROUND, 1, W, 0.03, G));
  block(ex, TOP + 1.9, (f0 + f1) / 2, 0.9, 1, f1 - f0 + 1, W, 0.03, G);
  block(ex, GROUND + 0.5, (f0 + f1) / 2, 0.9, 1, f1 - f0 + 1, W, 0.03, G);
  block(L / 2 + 0.05, (GROUND + TOP) / 2, (f0 + f1) / 2, 0.1, TOP - GROUND, f1 - f0 - 1, windowTex(2, ry, off), 0, G);
  [14.5, 20.5].forEach(y => block(L / 2 + 0.7, y, (f0 + f1) / 2, 1.4, 2.4, 4.6, FIN, 0.03, G));
  const sign = plane(8, 4, basic({ map: lawSignTex(), transparent: true, depthWrite: false }), 0, 0, 0, 0, Math.PI / 2);
  scene.remove(sign); sign.position.set(ex + 0.1, TOP + 4.6, (f0 + f1) / 2); G.add(sign);
  // 西端南半部：二樓的玻璃欄杆陽台
  block(L / 2 + 1, GROUND + 0.6, -4, 2, 0.15, 7.6, W, 0, G);
  block(L / 2 + 1.95, GROUND + 1.15, -4, 0.08, 1, 7.6, basic({ color: '#7fc8c4', transparent: true, opacity: 0.55 }), 0, G);

  /* 北側入口：台階與「法學院」石碑 */
  block(STEP.lx, 0.15, D / 2 + 0.6, STEP.w, 0.3, 2.4, toon('#b9b7b0'), 0.02, G);
  block(STEP.lx, 0.3, D / 2 - 0.3, STEP.w, 0.6, 1.2, toon('#c4c2bb'), 0.02, G);
  const stoneX = STEP.lx - 9;
  block(stoneX, 1.3, D / 2 + 3.2, 7, 2.6, 0.7, COL.stone, 0.03, G);
  const word = plane(5.6, 1.9, basic({ map: hText('法學院', '#7a5e3a', '900 150px "Noto Serif TC", "Noto Sans TC", serif', 640, 220, 110), transparent: true }), 0, 0, 0);
  scene.remove(word); word.position.set(stoneX, 1.3, D / 2 + 3.56); G.add(word);

  /* 碰撞：整棟外框；石碑另外一塊 */
  boxC(LAW.x - L / 2 - 1, LAW.x + L / 2 + 1, LAW.z - D / 2 - 0.5, LAW.z + D / 2 + 0.5);
  boxC(LAW.x + stoneX - 3.6, LAW.x + stoneX + 3.6, LAW.z + D / 2 + 2.8, LAW.z + D / 2 + 3.6);
  // 門廊兩側的牆
  [-1, 1].forEach(sx => { const px = LAW.x + STEP.lx + sx * 5.05; boxC(px - 0.45, px + 0.45, LAW.z + D / 2, LAW.z + D / 2 + 2); });
  addDetails();
}

export default defineBuilding({
  id: 'law-school',
  name: '法學院',
  build,
  // 入口台階可以走上去
  heightAt(x, z) {
    const lx = x - LAW.x, lz = z - LAW.z;
    if (Math.abs(lx - STEP.lx) < STEP.w / 2 && lz > D / 2 - 0.9 && lz <= D / 2 + 1.8) return lz > D / 2 - 0.1 ? 0.3 : 0.6;
    return null;
  },
  zones: [{ priority: 75, test: p => (Math.abs(p.x - LAW.x) < L / 2 + 2 && Math.abs(p.z - LAW.z) < D / 2 + 5) ? '法學院' : null }],
  map: [{ x: LAW.x, z: LAW.z, w: L, d: D, color: '#d9b38a', label: '法學院' }],
});
