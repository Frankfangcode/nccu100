// 室外校園（山下）健檢：卡住的地方、同高閃爍、懸空物件。
// 用法：npx vite build && node scripts/world-audit.mjs
// 瀏覽器可用環境變數 CHROME 指定。結果寫到 test-results/world-audit.json。
import { chromium } from 'playwright';
import { createServer } from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = process.env.DIST || path.join(root, 'dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.mp3': 'audio/mpeg', '.glb': 'model/gltf-binary' };
const server = createServer((req, res) => {
  let p = path.join(dist, decodeURIComponent(req.url.split('?')[0]));
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
}).listen(0);
const fixed = '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (fs.existsSync(fixed) ? fixed : undefined),
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

/* ---------- 頁面內：共用 ---------- */
function setup() {
  const g = window.__game;
  const shapes = [...g.world.mapShapes, ...g.world.buildings.flatMap(b => (b.map || []).map(m => ({ ...m, id: b.id })))].filter(m => m.w && m.d);
  window.__near = (x, z) => {
    let best = '', bd = Infinity;
    for (const m of shapes) {
      const d = Math.hypot(Math.max(0, Math.abs(x - m.x) - m.w / 2), Math.max(0, Math.abs(z - m.z) - m.d / 2));
      if (d < bd) { bd = d; best = m.id || m.label || ''; }
    }
    return best;
  };
}

/* ---------- 頁面內：卡住檢查 ---------- */
function walkAudit() {
  const g = window.__game, { colliders, resolve } = g;
  const STEP = 0.25, X0 = -265, X1 = 195, Z0 = -230, Z1 = 40, TILE = 4, PAD = 1.5;
  const NX = Math.round((X1 - X0) / STEP) + 1, NZ = Math.round((Z1 - Z0) / STEP) + 1, N = NX * NZ;
  // 依區塊分好碰撞體，呼叫遊戲的 resolve 時暫時只放附近的（函式本身不變，只是快很多）
  const all = colliders.slice(), tiles = new Map();
  for (const c of all) {
    let x0, x1, z0, z1;
    if (c.obb) { const r = Math.hypot(c.hx, c.hz); x0 = c.cx - r; x1 = c.cx + r; z0 = c.cz - r; z1 = c.cz + r; }
    else if (c.c) { x0 = c.x - c.r; x1 = c.x + c.r; z0 = c.z - c.r; z1 = c.z + c.r; }
    else ({ x0, x1, z0, z1 } = c);
    for (let i = Math.floor((x0 - PAD) / TILE); i <= Math.floor((x1 + PAD) / TILE); i++)
      for (let j = Math.floor((z0 - PAD) / TILE); j <= Math.floor((z1 + PAD) / TILE); j++) {
        const k = i + ',' + j; if (!tiles.has(k)) tiles.set(k, []); tiles.get(k).push(c);
      }
  }
  let cur = '';
  const p = { x: 0, y: 0, z: 0 };
  const push = (x, z, y) => {
    const k = Math.floor(x / TILE) + ',' + Math.floor(z / TILE);
    if (k !== cur) { cur = k; colliders.length = 0; for (const c of tiles.get(k) || []) colliders.push(c); }
    p.x = x; p.z = z; p.y = y; resolve(p); return p;
  };
  const X = i => X0 + (i % NX) * STEP, Z = i => Z0 + Math.floor(i / NX) * STEP;
  const idx = (x, z) => { const a = Math.round((x - X0) / STEP), b = Math.round((z - Z0) / STEP); return a < 0 || b < 0 || a >= NX || b >= NZ ? -1 : b * NX + a; };
  const H = new Float32Array(N), free = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const x = X(i), z = Z(i); H[i] = g.heightAt(x, z);
    const q = push(x, z, H[i]); free[i] = Math.abs(q.x - x) + Math.abs(q.z - z) < 1e-3 ? 1 : 0;
  }
  // 走一步：從 a（高度 H[a]）往八方向移動，落點由 resolve 決定（跟主角迴圈一樣：先移動、推開、再貼地）
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const out = new Int32Array(N * 8).fill(-1);
  for (let a = 0; a < N; a++) {
    if (!free[a]) continue;
    const x = X(a), z = Z(a);
    DIRS.forEach(([dx, dz], d) => {
      const q = push(x + dx * STEP, z + dz * STEP, H[a]);
      const b = idx(q.x, q.z);
      if (b >= 0 && b !== a && free[b] && Math.hypot(q.x - x, q.z - z) < 1.2) out[a * 8 + d] = b;
    });
  }
  colliders.length = 0; for (const c of all) colliders.push(c);
  const flood = (start, next) => {
    const seen = new Uint8Array(N), st = [start]; seen[start] = 1;
    while (st.length) { const a = st.pop(); next(a, b => { if (!seen[b]) { seen[b] = 1; st.push(b); } }); }
    return seen;
  };
  const start = idx(0, 21);
  const fwd = flood(start, (a, v) => { for (let d = 0; d < 8; d++) if (out[a * 8 + d] >= 0) v(out[a * 8 + d]); });
  const rev = Array.from({ length: N }, () => null);
  for (let a = 0; a < N; a++) for (let d = 0; d < 8; d++) { const b = out[a * 8 + d]; if (b >= 0) (rev[b] || (rev[b] = [])).push(a); }
  const back = flood(start, (a, v) => { for (const b of rev[a] || []) v(b); });
  // 把符合條件的格子分群
  const groups = test => {
    const seen = new Uint8Array(N), res = [];
    for (let i = 0; i < N; i++) {
      if (seen[i] || !test(i)) continue;
      const st = [i]; seen[i] = 1; let n = 0, sx = 0, sz = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      while (st.length) {
        const a = st.pop(), x = X(a), z = Z(a); n++; sx += x; sz += z; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
        for (const b of [a - 1, a + 1, a - NX, a + NX]) if (b >= 0 && b < N && !seen[b] && test(b)) { seen[b] = 1; st.push(b); }
      }
      res.push({ x: +X(i).toFixed(2), z: +Z(i).toFixed(2), cx: +(sx / n).toFixed(1), cz: +(sz / n).toFixed(1), area: +(n * STEP * STEP).toFixed(2), box: [x0, x1, z0, z1], near: window.__near(sx / n, sz / n) });
    }
    return res.sort((a, b) => b.area - a.area);
  };
  const traps = groups(i => fwd[i] && !back[i]);
  const sealed = groups(i => free[i] && !fwd[i]);
  // 距離某點或某矩形 r 公尺內有沒有走得到的格子
  const reach = (x, z, r, hw = 0, hd = 0) => {
    for (let a = x - hw - r; a <= x + hw + r; a += STEP) for (let b = z - hd - r; b <= z + hd + r; b += STEP) {
      const i = idx(a, b); if (i < 0 || !fwd[i]) continue;
      if (Math.hypot(Math.max(0, Math.abs(X(i) - x) - hw), Math.max(0, Math.abs(Z(i) - z) - hd)) <= r) return true;
    }
    return false;
  };
  const unreachable = [];
  for (const s of g.spots) {
    if (s.room || s.x === undefined) continue;
    const r = Math.min(2.5, s.r || 2.5);
    if (!reach(s.x, s.z, r)) unreachable.push({ type: '互動點', name: s.id || s.label, x: +s.x.toFixed(2), z: +s.z.toFixed(2), r, near: window.__near(s.x, s.z) });
  }
  for (const m of [...g.world.mapShapes, ...g.world.buildings.flatMap(b => b.map || [])]) {
    if (m.label && m.w && !reach(m.x, m.z, 2.5, m.w / 2, m.d / 2)) unreachable.push({ type: '地圖標籤', name: m.label, x: m.x, z: m.z });
  }
  // 傳送落點：出房間的門口與固定重置點
  const landings = [['校門出生點', -2, 21], ['下雨任務重置', 0, 14]];
  for (const [id, r] of Object.entries(g.rooms)) { const d = r.def; if (d && d.returnTo && !d.returnRoom) landings.push([id + ' 出口', d.returnTo.x, d.returnTo.z]); }
  const badLandings = [];
  for (const [name, x, z] of landings) {
    const q = push(x, z, g.heightAt(x, z)); let i = idx(q.x, q.z);
    colliders.length = 0; for (const c of all) colliders.push(c); cur = '';
    if (!reach(q.x, q.z, 0.4)) badLandings.push({ name, x, z, landed: [+q.x.toFixed(2), +q.z.toFixed(2)], free: i >= 0 && !!free[i], near: window.__near(x, z) });
  }
  return { reachableArea: Math.round(fwd.reduce((s, v) => s + v, 0) * STEP * STEP), traps, sealed: sealed.filter(s => s.area >= 0.5), unreachable, badLandings };
}

/* ---------- 頁面內：收集三角形 ---------- */
function collectMeshes() {
  const g = window.__game, scene = g.scene;
  scene.updateMatrixWorld(true);
  const hex = (r, gg, b) => [r, gg, b].map(v => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0')).join('');
  const list = [];
  const walk = (o, dynamic) => {
    if (!o.visible) return;
    const u = o.userData || {};
    // 會動的東西（主角、角色、車、水晶）不檢查；烘焙與合批網格雖然標了 noOcc，仍要檢查
    if (o !== scene && !u.baked && !u.prefab && (u.noOcc || o.children.some(c => c.isSprite))) dynamic = true;
    if (!dynamic && o.isMesh && o.geometry?.attributes?.position) {
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (m && m.visible && m.colorWrite !== false && m.side !== 1) list.push(o);
    }
    o.children.forEach(c => walk(c, dynamic));
  };
  walk(scene, false);
  window.__meshes = list;
  // 每個網格（每個 instance）回呼一次：世界座標頂點、索引、矩陣
  window.__each = fn => {
    for (const o of window.__meshes) {
      const geo = o.geometry, P = geo.attributes.position, I = geo.index, C = geo.attributes.color;
      const W = o.matrixWorld.elements, count = o.isInstancedMesh ? o.count : 1;
      for (let k = 0; k < count; k++) {
        let m = W;
        if (o.isInstancedMesh) {
          const a = o.instanceMatrix.array, s = k * 16; m = new Array(16);
          for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) m[c * 4 + r] = W[r] * a[s + c * 4] + W[4 + r] * a[s + c * 4 + 1] + W[8 + r] * a[s + c * 4 + 2] + W[12 + r] * a[s + c * 4 + 3];
        }
        if (Math.hypot(m[0], m[1], m[2]) < 1e-4) continue;
        const V = new Float64Array(P.count * 3);
        for (let v = 0; v < P.count; v++) {
          const x = P.getX(v), y = P.getY(v), z = P.getZ(v);
          V[v * 3] = m[0] * x + m[4] * y + m[8] * z + m[12];
          V[v * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
          V[v * 3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
        }
        const det = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]);
        const colorOf = (vi, group) => {
          const mm = Array.isArray(o.material) ? o.material[group] || o.material[0] : o.material;
          let c = mm.color ? [mm.color.r, mm.color.g, mm.color.b] : [1, 1, 1];
          if (mm.vertexColors && C) c = [c[0] * C.getX(vi), c[1] * C.getY(vi), c[2] * C.getZ(vi)];
          if (o.instanceColor) { const a = o.instanceColor.array; c = [c[0] * a[k * 3], c[1] * a[k * 3 + 1], c[2] * a[k * 3 + 2]]; }
          return { color: '#' + hex(...c), map: mm.map ? mm.map.uuid.slice(0, 6) : '', skip: !!mm.polygonOffset || mm.depthWrite === false || mm.visible === false || (mm.transparent && mm.opacity < 0.6), ds: mm.side === 2 };
        };
        fn({ o, k, V, I, n: I ? I.count : P.count, flip: det < 0, colorOf });
      }
    }
  };
  return list.length;
}

/* ---------- 頁面內：同高閃爍 ---------- */
function zfightAudit() {
  const planes = new Map();   // 法線 → 三角形
  const faceArea = new Map(); // 同一網格同一平面的總面積
  let id = 0;
  window.__each(({ o, V, I, n, flip, colorOf }) => {
    id++;
    const groups = Array.isArray(o.material) ? o.geometry.groups : null;
    let lastV = -1, info = null;
    for (let t = 0; t + 2 < n; t += 3) {
      const a = I ? I.getX(t) : t, b = I ? I.getX(t + (flip ? 2 : 1)) : t + (flip ? 2 : 1), c = I ? I.getX(t + (flip ? 1 : 2)) : t + (flip ? 1 : 2);
      const ax = V[a * 3], ay = V[a * 3 + 1], az = V[a * 3 + 2];
      const ux = V[b * 3] - ax, uy = V[b * 3 + 1] - ay, uz = V[b * 3 + 2] - az, vx = V[c * 3] - ax, vy = V[c * 3 + 1] - ay, vz = V[c * 3 + 2] - az;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz); if (len < 0.04) continue;   // 面積太小
      nx /= len; ny /= len; nz /= len;
      if (Math.abs(ny) > 0.02 && Math.abs(ny) < 0.98) continue;       // 只看水平面與垂直面
      if (a !== lastV) { const gi = groups ? (groups.find(q => t >= q.start && t < q.start + q.count)?.materialIndex || 0) : 0; info = colorOf(a, gi); lastV = a; }
      if (info.skip) continue;
      for (const sign of info.ds ? [1, -1] : [1]) {
        const N = [nx * sign, ny * sign, nz * sign], key = N.map(v => Math.round(v * 100) || 0).join(',');
        let P = planes.get(key);
        if (!P) {
          const h = Math.abs(N[1]) > 0.9;
          const e1 = h ? [1, 0, 0] : [-N[2], 0, N[0]], e2 = h ? [0, 0, 1] : [0, 1, 0];
          planes.set(key, P = { N, e1, e2, tris: [] });
        }
        const q = [];
        for (const v of [a, b, c]) q.push(V[v * 3] * P.e1[0] + V[v * 3 + 2] * P.e1[2], V[v * 3 + 1] * P.e2[1] + V[v * 3 + 2] * P.e2[2]);
        if ((q[2] - q[0]) * (q[5] - q[1]) - (q[3] - q[1]) * (q[4] - q[0]) < 0) { [q[2], q[4]] = [q[4], q[2]]; [q[3], q[5]] = [q[5], q[3]]; }
        const d = P.N[0] * ax + P.N[1] * ay + P.N[2] * az;
        const fk = id + '|' + key + '|' + Math.round(d * 100);
        faceArea.set(fk, (faceArea.get(fk) || 0) + len / 2);
        P.tris.push({ q, d, fk, info, id, y: (ay + V[b * 3 + 1] + V[c * 3 + 1]) / 3, w: [ax, ay, az],
          x0: Math.min(q[0], q[2], q[4]), x1: Math.max(q[0], q[2], q[4]), y0: Math.min(q[1], q[3], q[5]), y1: Math.max(q[1], q[3], q[5]) });
      }
    }
  });
  const CELL = 2;
  for (const P of planes.values()) {
    P.grid = new Map();
    for (const t of P.tris) for (let i = Math.floor(t.x0 / CELL); i <= Math.floor(t.x1 / CELL); i++) for (let j = Math.floor(t.y0 / CELL); j <= Math.floor(t.y1 / CELL); j++) {
      const k = (i + 4096) * 8192 + j + 4096; let l = P.grid.get(k); if (!l) P.grid.set(k, l = []); l.push(t);
    }
  }
  const inside = (t, x, y) => {
    const q = t.q;
    for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if ((q[j * 2] - q[i * 2]) * (y - q[i * 2 + 1]) - (q[j * 2 + 1] - q[i * 2 + 1]) * (x - q[i * 2]) < -1e-7) return false; }
    return true;
  };
  const at = (P, x, y) => (P && P.grid.get((Math.floor(x / CELL) + 4096) * 8192 + Math.floor(y / CELL) + 4096)) || [];
  // 重疊處被別的面蓋住（外面 0.3 公尺內有同向面，或有反向面貼著）就看不到
  const hidden = (P, opp, w, d) => {
    const x = w[0] * P.e1[0] + w[2] * P.e1[2], y = w[1] * P.e2[1] + w[2] * P.e2[2];
    if (at(P, x, y).some(t => t.d > d + 0.015 && t.d < d + 0.3 && inside(t, x, y))) return true;
    if (!opp) return false;
    const ox = w[0] * opp.e1[0] + w[2] * opp.e1[2], oy = w[1] * opp.e2[1] + w[2] * opp.e2[2];
    return at(opp, ox, oy).some(t => -t.d > d - 0.016 && -t.d < d + 0.03 && inside(t, ox, oy));
  };
  const clip = (A, B) => {
    let poly = [[A.q[0], A.q[1]], [A.q[2], A.q[3]], [A.q[4], A.q[5]]];
    for (let i = 0; i < 3 && poly.length; i++) {
      const j = (i + 1) % 3, x = B.q[i * 2], y = B.q[i * 2 + 1], ex = B.q[j * 2] - x, ey = B.q[j * 2 + 1] - y;
      const side = p => ex * (p[1] - y) - ey * (p[0] - x), res = [];
      for (let k = 0; k < poly.length; k++) {
        const p = poly[k], r = poly[(k + 1) % poly.length], sp = side(p), sr = side(r);
        if (sp >= 0) res.push(p);
        if ((sp >= 0) !== (sr >= 0)) { const u = sp / (sp - sr); res.push([p[0] + (r[0] - p[0]) * u, p[1] + (r[1] - p[1]) * u]); }
      }
      poly = res;
    }
    return poly;
  };
  const found = new Map();
  for (const [key, P] of planes) {
    if (P.N[1] < -0.9) continue;   // 朝下的面鏡頭看不到
    const opp = planes.get(P.N.map(v => Math.round(-v * 100) || 0).join(','));
    for (const [ck, list] of P.grid) {
      if (list.length < 2) continue;
      list.sort((a, b) => a.d - b.d);
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length && list[j].d - list[i].d < 0.015; j++) {
        const A = list[i], B = list[j];
        if (A.info.color === B.info.color && A.info.map === B.info.map) continue;
        const ix = Math.max(A.x0, B.x0), iy = Math.max(A.y0, B.y0);
        if (ix >= Math.min(A.x1, B.x1) || iy >= Math.min(A.y1, B.y1)) continue;
        if ((Math.floor(ix / CELL) + 4096) * 8192 + Math.floor(iy / CELL) + 4096 !== ck) continue;   // 每一對只算一次
        if (faceArea.get(A.fk) < 1 || faceArea.get(B.fk) < 1) continue;
        const poly = clip(A, B); if (poly.length < 3) continue;
        let area = 0, mx = 0, my = 0;
        for (let k = 0; k < poly.length; k++) { const p = poly[k], r = poly[(k + 1) % poly.length]; area += p[0] * r[1] - r[0] * p[1]; mx += p[0]; my += p[1]; }
        area = Math.abs(area) / 2; if (area < 0.002) continue;
        mx /= poly.length; my /= poly.length;
        // 還原世界座標
        const d = Math.max(A.d, B.d), N = P.N, E = P.e1;
        let w;
        if (Math.abs(N[1]) > 0.9) w = [mx, d / N[1], my];
        else w = [E[0] * mx + N[0] * d, my, E[2] * mx + N[2] * d];
        if (hidden(P, opp, w, d)) continue;
        const [c1, c2] = [A.info, B.info].map(v => v.color + (v.map ? '@' + v.map : '')).sort();
        const fkey = [key, Math.round(A.d * 20), c1, c2, Math.floor(w[0] / 8), Math.floor(w[2] / 8)].join('|');
        let f = found.get(fkey);
        if (!f) found.set(fkey, f = { area: 0, sx: 0, sy: 0, sz: 0, normal: N.map(v => +v.toFixed(2)), colors: [c1, c2], gap: 0, samples: [], box: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9] });
        f.samples.push([area, w]);
        f.area += area; f.sx += w[0] * area; f.sy += w[1] * area; f.sz += w[2] * area; f.gap = Math.max(f.gap, Math.abs(A.d - B.d));
        w.forEach((v, k) => { f.box[k] = Math.min(f.box[k], v); f.box[k + 3] = Math.max(f.box[k + 3], v); });
      }
    }
  }
  // 實際看得到嗎：從重疊處朝鏡頭可能的方向射線，全部被別的幾何擋住就丟掉（例如斜屋頂底下的平板）
  const visible = occluder();
  // flicker：兩面幾乎完全同平面（小於 0.0005 公尺）才標記會閃，其餘多半是地面分層
  return [...found.values()].filter(f => f.area > 0.5 && f.samples.sort((a, b) => b[0] - a[0]).slice(0, 8).some(s => visible(s[1], f.normal)))
    .sort((a, b) => (b.gap < 0.0005) - (a.gap < 0.0005) || b.area - a.area).map(f => {
    const x = f.sx / f.area, y = f.sy / f.area, z = f.sz / f.area;
    return { x: +x.toFixed(2), y: +y.toFixed(3), z: +z.toFixed(2), area: +f.area.toFixed(2), gap: +f.gap.toFixed(4), flicker: f.gap < 0.0005, normal: f.normal, colors: f.colors, near: window.__near(x, z), box: f.box.map(v => +v.toFixed(2)) };
  });
}

/* ---------- 頁面內：遮擋判斷 ---------- */
function occluder() {
  const CELL = 2, grid = new Map(), tris = [];
  window.__each(({ V, I, n, colorOf }) => {
    if (colorOf(I ? I.getX(0) : 0, 0).skip) return;
    for (let t = 0; t + 2 < n; t += 3) {
      const [a, b, c] = [0, 1, 2].map(k => (I ? I.getX(t + k) : t + k) * 3);
      const q = [V[a], V[a + 1], V[a + 2], V[b] - V[a], V[b + 1] - V[a + 1], V[b + 2] - V[a + 2], V[c] - V[a], V[c + 1] - V[a + 1], V[c + 2] - V[a + 2]];
      const x = [V[a], V[b], V[c]], z = [V[a + 2], V[b + 2], V[c + 2]];
      const x0 = Math.floor(Math.min(...x) / CELL), x1 = Math.floor(Math.max(...x) / CELL), z0 = Math.floor(Math.min(...z) / CELL), z1 = Math.floor(Math.max(...z) / CELL);
      if ((x1 - x0) * (z1 - z0) > 4000) continue;
      const id = tris.push(q) - 1;
      for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const k = i + ',' + j; let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(id); }
    }
  });
  const hit = (o, d, far) => {
    const done = new Set();
    for (let s = 0; s <= far + CELL; s += CELL / 2) {
      for (const id of grid.get(Math.floor((o[0] + d[0] * s) / CELL) + ',' + Math.floor((o[2] + d[2] * s) / CELL)) || []) {
        if (done.has(id)) continue; done.add(id);
        const [ax, ay, az, ux, uy, uz, vx, vy, vz] = tris[id];
        const px = d[1] * vz - d[2] * vy, py = d[2] * vx - d[0] * vz, pz = d[0] * vy - d[1] * vx, det = ux * px + uy * py + uz * pz;
        if (Math.abs(det) < 1e-9) continue;
        const tx = o[0] - ax, ty = o[1] - ay, tz = o[2] - az, u = (tx * px + ty * py + tz * pz) / det; if (u < 0 || u > 1) continue;
        const qx = ty * uz - tz * uy, qy = tz * ux - tx * uz, qz = tx * uy - ty * ux, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det; if (v < 0 || u + v > 1) continue;
        const t = (vx * qx + vy * qy + vz * qz) / det; if (t > 0.001 && t < far) return true;
      }
    }
    return false;
  };
  const dirs = [];
  for (const el of [15, 35, 55, 75]) for (let az = 0; az < 360; az += 30) { const e = el * Math.PI / 180, a = az * Math.PI / 180; dirs.push([Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)]); }
  return (w, N) => {
    const o = [w[0] + N[0] * 0.02, w[1] + N[1] * 0.02, w[2] + N[2] * 0.02];
    return dirs.some(d => d[0] * N[0] + d[1] * N[1] + d[2] * N[2] > 0.2 && !hit(o, d, 25));
  };
}

/* ---------- 頁面內：懸空物件 ---------- */
function floatAudit() {
  const g = window.__game, items = [];
  window.__each(({ o, V, I, n, colorOf }) => {
    const nv = V.length / 3, parent = new Int32Array(nv).map((_, i) => i), seen = new Map();
    const find = i => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
    const union = (a, b) => { parent[find(a)] = find(b); };
    for (let v = 0; v < nv; v++) { const k = `${Math.round(V[v * 3] * 500)},${Math.round(V[v * 3 + 1] * 500)},${Math.round(V[v * 3 + 2] * 500)}`; if (seen.has(k)) union(v, seen.get(k)); else seen.set(k, v); }
    for (let t = 0; t + 2 < n; t += 3) { const a = I ? I.getX(t) : t, b = I ? I.getX(t + 1) : t + 1, c = I ? I.getX(t + 2) : t + 2; union(a, b); union(b, c); }
    const parts = new Map();
    for (let t = 0; t < n; t++) {
      const v = I ? I.getX(t) : t, r = find(v);
      let q = parts.get(r);
      if (!q) { const inf = colorOf(v, 0); parts.set(r, q = { b: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], color: inf.color, sign: !!inf.map && /Plane/.test(o.geometry.type) }); }
      for (let k = 0; k < 3; k++) { q.b[k] = Math.min(q.b[k], V[v * 3 + k]); q.b[k + 3] = Math.max(q.b[k + 3], V[v * 3 + k]); }
    }
    items.push(...parts.values());
  });
  const CELL = 3, grid = new Map(), big = [], up = items.map((_, i) => i);
  const find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  const touch = (a, b) => a[0] <= b[3] + 0.3 && b[0] <= a[3] + 0.3 && a[2] <= b[5] + 0.3 && b[2] <= a[5] + 0.3 && a[1] <= b[4] + 0.3 && b[1] <= a[4] + 0.05;
  const cells = (b, fn) => { for (let i = Math.floor((b[0] - 0.3) / CELL); i <= Math.floor((b[3] + 0.3) / CELL); i++) for (let j = Math.floor((b[2] - 0.3) / CELL); j <= Math.floor((b[5] + 0.3) / CELL); j++) fn(i + ',' + j); };
  items.forEach((it, i) => {
    if (it.b[3] - it.b[0] > 30 || it.b[5] - it.b[2] > 30) big.push(i);
    else cells(it.b, k => { let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(i); });
  });
  const link = (i, j) => { const a = items[i].b, b = items[j].b; if (find(i) !== find(j) && (touch(a, b) || touch(b, a))) up[find(i)] = find(j); };
  for (const l of grid.values()) for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) link(l[a], l[b]);
  for (const i of big) for (let j = 0; j < items.length; j++) if (i !== j) link(i, j);
  const clusters = new Map();
  items.forEach((it, i) => {
    const r = find(i), b = it.b;
    let c = clusters.get(r);
    if (!c) clusters.set(r, c = { b: b.slice(), n: 0, grounded: false, colors: new Set(), sign: true });
    c.n++; c.colors.add(it.color); c.sign = c.sign && it.sign;
    for (let k = 0; k < 3; k++) { c.b[k] = Math.min(c.b[k], b[k]); c.b[k + 3] = Math.max(c.b[k + 3], b[k + 3]); }
    if (!c.grounded) for (const x of [b[0], (b[0] + b[3]) / 2, b[3]]) for (const z of [b[2], (b[2] + b[5]) / 2, b[5]]) if (b[1] - g.heightAt(x, z) <= 0.15) c.grounded = true;
  });
  return [...clusters.values()].filter(c => !c.grounded && !c.sign && c.b[1] < 40 && Math.max(c.b[3] - c.b[0], c.b[4] - c.b[1], c.b[5] - c.b[2]) < 4).map(c => {
    const x = (c.b[0] + c.b[3]) / 2, z = (c.b[2] + c.b[5]) / 2;
    return { x: +x.toFixed(2), y: +c.b[1].toFixed(2), z: +z.toFixed(2), size: [0, 1, 2].map(k => +(c.b[k + 3] - c.b[k]).toFixed(2)), ground: +g.heightAt(x, z).toFixed(2), parts: c.n, colors: [...c.colors].slice(0, 4), near: window.__near(x, z) };
  }).sort((a, b) => b.size[0] * b.size[1] * b.size[2] - a.size[0] * a.size[1] * a.size[2]);
}

/* ---------- 執行 ---------- */
const t0 = Date.now(), sec = () => ((Date.now() - t0) / 1000).toFixed(0) + 's';
let report;
try {
  const page = await browser.newPage({ viewport: { width: 500, height: 320 } });
  page.on('pageerror', e => console.log('頁面錯誤：', String(e).slice(0, 400)));
  await page.goto(`http://localhost:${server.address().port}/?debug`);
  await page.waitForFunction(() => window.__game, null, { timeout: 180000 });
  await page.click('#go');
  await page.waitForTimeout(3000);
  await page.evaluate(() => { window.requestAnimationFrame = () => 0; });   // 停掉畫面迴圈
  await page.evaluate(setup);
  await page.evaluate('window.occluder = ' + occluder.toString());
  console.log('載入完成', sec());
  const walk = await page.evaluate(walkAudit);
  console.log('卡住檢查完成', sec());
  console.log('網格數', await page.evaluate(collectMeshes));
  const zfight = await page.evaluate(zfightAudit);
  console.log('同高檢查完成', sec());
  const floating = await page.evaluate(floatAudit);
  console.log('懸空檢查完成', sec());
  report = { walk, zfight, floating };
} finally {
  await browser.close(); server.close();
}
fs.mkdirSync(path.join(root, 'test-results'), { recursive: true });
fs.writeFileSync(path.join(root, 'test-results/world-audit.json'), JSON.stringify(report, null, 1));
const { walk, zfight, floating } = report;
const show = (title, list, fmt, n = 20) => { console.log(`\n${title}（${list.length}）`); list.slice(0, n).forEach(v => console.log('  ' + fmt(v))); };
console.log(`可走面積 ${walk.reachableArea} 平方公尺`);
show('走得進去、出不來', walk.traps, v => `(${v.cx}, ${v.cz}) ${v.area}m² ${v.near}`);
show('圍死的空地', walk.sealed, v => `(${v.cx}, ${v.cz}) ${v.area}m² 範圍 ${v.box} ${v.near}`);
show('走不到的目標', walk.unreachable, v => `${v.type} ${v.name} (${v.x}, ${v.z}) ${v.near || ''}`, 40);
show('有問題的傳送落點', walk.badLandings, v => `${v.name} (${v.x}, ${v.z}) → ${v.landed} ${v.near}`);
show('同高閃爍', zfight, v => `${v.flicker ? '【會閃】' : ''}(${v.x}, ${v.y}, ${v.z}) ${v.area}m² 法線 ${v.normal} 差 ${v.gap} ${v.colors.join(' / ')} ${v.near}`, 40);
show('懸空物件', floating, v => `(${v.x}, ${v.y}, ${v.z}) 尺寸 ${v.size} 地面 ${v.ground} ${v.colors.join(' ')} ${v.near}`, 40);
console.log('\n完整結果：test-results/world-audit.json，耗時', sec());
