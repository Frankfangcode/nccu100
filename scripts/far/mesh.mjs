/** 遠看版烘焙的後半段（Node）：同色的面合在一起、減面、換成調色盤，交給 format.js 寫成檔案。 */
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { encode } from '../../src/world/far/format.js';
import { toSource } from '../../src/world/far/placement.js';
import { INK } from './seam.js';

/* 減面用的工具跟公仔角色同一套，裝在 tools/toy-actors，遊戲本身不需要 */
const TOOL = fileURLToPath(new URL('../../tools/toy-actors/', import.meta.url)), LIB = path.join(TOOL, 'node_modules/meshoptimizer/index.js');
export async function simplifier() {
  if (!fs.existsSync(LIB)) { console.log('第一次使用，先裝減面工具（tools/toy-actors）……'); const r = spawnSync('npm', ['ci', '--no-audit', '--no-fund'], { cwd: TOOL, stdio: 'inherit', shell: process.platform === 'win32' }); if (r.status) throw new Error('減面工具裝不起來'); }
  const { MeshoptSimplifier: S } = await import(pathToFileURL(LIB).href); await S.ready; S.useExperimentalFeatures = true; return S;
}
export const raw = (s, T) => { const b = Buffer.from(s, 'base64'); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };

/** 幾千種顏色收成 n 種（中位切割，再微調幾輪）。結果只看輸入，每次都一樣 */
export function makePalette(col, weight, n, pins = []) {
  const seen = new Map(); for (let i = 0; i < weight.length; i++) { const k = col[i * 3] << 16 | col[i * 3 + 1] << 8 | col[i * 3 + 2]; seen.set(k, (seen.get(k) || 0) + weight[i]); }
  const list = [...seen].sort((a, b) => a[0] - b[0]).map(([k, w]) => [k >> 16, k >> 8 & 255, k & 255, Math.sqrt(w) + 0.05]); let boxes = [list];
  const spread = b => { let best = [0, 0]; for (const c of [0, 1, 2]) { let lo = 255, hi = 0; for (const p of b) { lo = Math.min(lo, p[c]); hi = Math.max(hi, p[c]); } const s = (hi - lo) * [0.9, 1.1, 0.8][c]; if (s > best[0]) best = [s, c]; } return best; };
  while (boxes.length < n) { let at = -1, top = 0, ch = 0; boxes.forEach((b, i) => { if (b.length < 2) return; const [s, c] = spread(b), v = s * Math.log2(1 + b.reduce((q, p) => q + p[3], 0)); if (v > top) { top = v; at = i; ch = c; } }); if (at < 0) break; const b = boxes[at].sort((p, q) => p[ch] - q[ch] || p[0] - q[0] || p[1] - q[1] || p[2] - q[2]), half = b.reduce((q, p) => q + p[3], 0) / 2; let s = 0, k = 0; while (k < b.length - 1 && s < half) s += b[k++][3]; k = Math.max(1, k); boxes.splice(at, 1, b.slice(0, k), b.slice(k)); }
  let pal = boxes.map(b => { const w = b.reduce((q, p) => q + p[3], 0); return [0, 1, 2].map(c => b.reduce((q, p) => q + p[c] * p[3], 0) / w); });
  const close = p => { let b = 0, d = 1e9; for (let i = 0; i < pal.length; i++) { const q = pal[i], e = (q[0] - p[0]) ** 2 * 0.8 + (q[1] - p[1]) ** 2 * 1.2 + (q[2] - p[2]) ** 2 * 0.6; if (e < d) { d = e; b = i; } } return b; };
  for (let r = 0; r < 4; r++) { const sum = pal.map(() => [0, 0, 0, 0]); for (const p of list) { const s = sum[close(p)]; for (let c = 0; c < 3; c++) s[c] += p[c] * p[3]; s[3] += p[3]; } pal = pal.map((q, i) => (sum[i][3] ? sum[i].slice(0, 3).map(v => v / sum[i][3]) : q)); }
  for (const p of pins) if (seen.has(p[0] << 16 | p[1] << 8 | p[2])) pal.push(p);   // 緊貼玩家腳邊的顏色一點都不能差，直接放進來
  // 照明暗排，相鄰編號的顏色接近，差值小、壓縮好
  pal.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2] || a[0] - b[0]); const memo = new Map();
  return { hex: pal.map(p => '#' + p.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')), of: (r, g, b) => { const k = r << 16 | g << 8 | b; if (!memo.has(k)) memo.set(k, close([r, g, b])); return memo.get(k); } };
}

const cross = (P, i) => { const [ax, ay, az, bx, by, bz, cx, cy, cz] = P.subarray(i * 9, i * 9 + 9), u = [bx - ax, by - ay, bz - az], v = [cx - ax, cy - ay, cz - az]; return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
/**
 * 同色、同一塊的面焊在一起再減。每一塊容許的誤差照它離「最近的看的人」多遠決定，近的幾乎不動。
 * near(x, y, z) 回傳離看得到它的人最近幾公尺；loose 放寬幾倍（宿舍樓的窗框、欄杆特別細，隔著樹林看不出來）
 */
export function shrink(S, P, ids, near, loose = 1) {
  const map = new Map(), pos = [], idx = []; let d = 1e9; for (const i of ids) { for (let k = 0; k < 3; k++) { const p = [0, 1, 2].map(q => Math.round(P[i * 9 + k * 3 + q] * 32) / 32), key = p.join(); if (!map.has(key)) { map.set(key, pos.length / 3); pos.push(...p); } idx.push(map.get(key)); } d = Math.min(d, near(P[i * 9], P[i * 9 + 1], P[i * 9 + 2])); }
  let out = []; for (let i = 0; i < idx.length; i += 3) if (idx[i] !== idx[i + 1] && idx[i + 1] !== idx[i + 2] && idx[i] !== idx[i + 2]) out.push(idx[i], idx[i + 1], idx[i + 2]);
  if (out.length > 6 && d > 12) { const err = Math.min(0.5, (0.014 + d * 0.0018) * loose); [out] = S.simplify(new Uint32Array(out), new Float32Array(pos), 3, 0, err, ['ErrorAbsolute']); out = Array.from(out); }
  return { pos, idx: out };
}
/** 一張地圖的硬東西 → 依「給誰看」分組、每組一個網格 */
export function solids(S, src, viewers, palette, near) {
  const P = raw(src.pos, Float32Array), col = raw(src.col, Uint8Array), flag = raw(src.flag, Uint8Array), bits = raw(src.bits, Uint8Array), CELL = 24, groups = new Map();
  for (let i = 0; i < src.n; i++) { const c = palette.of(col[i * 3], col[i * 3 + 1], col[i * 3 + 2]), key = [bits[i], Math.floor(P[i * 9] / CELL), Math.floor(P[i * 9 + 2] / CELL), c, flag[i]].join(); if (!groups.has(key)) groups.set(key, { bits: bits[i], c, ids: [] }); groups.get(key).ids.push(i); }
  const out = new Map(); for (const g of groups.values()) { const m = shrink(S, P, g.ids, near(g.bits), src.names.some(n => n.startsWith('自強')) ? 2 : 1); if (!m.idx.length) continue; if (!out.has(g.bits)) out.set(g.bits, { to: viewers.filter((_, k) => g.bits >> k & 1), pos: [], col: [], idx: [] }); const o = out.get(g.bits), b = o.pos.length / 3; for (const v of m.pos) o.pos.push(v); for (let k = 0; k < m.pos.length / 3; k++) o.col.push(g.c); for (const i of m.idx) o.idx.push(i + b); }
  return [...out.values()].sort((a, b) => a.to.join().localeCompare(b.to.join()));
}

/** 把頁面烘出來的東西整理成三個檔案的內容 */
export function assemble(S, baked, eyes) {
  const files = {}, G = { downhill: 'teaching', teaching: 'downhill', dorm: 'teaching' };   // 每個看的人補的地形，放在他最先看到的那張地圖的檔案裡
  for (const [map, src] of Object.entries(baked.sources)) {
    const P = raw(src.pos, Float32Array), w = new Float32Array(src.n); for (let i = 0; i < src.n; i++) w[i] = Math.hypot(...cross(P, i)) / 2;
    const palette = makePalette(raw(src.col, Uint8Array), w, 200, Object.values(INK).map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)))), points = src.viewers.map(v => eyes[v].map(e => toSource(v, map, e)));
    const near = bits => (x, y, z) => { let d = 1e9; for (let k = 0; k < points.length; k++) if (bits >> k & 1) for (const p of points[k]) d = Math.min(d, (p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2); return Math.sqrt(d); };
    files[map] = { map, palette: palette.hex, leaf: baked.leaf, solids: solids(S, src, src.viewers, palette, near), lands: [], crowns: [] };
  }
  for (const [viewer, g] of Object.entries(baked.grounds)) {
    const map = G[viewer], p = raw(g.pos, Float32Array), n = raw(g.nor, Float32Array), pos = [], nor = [], turn = toSource(viewer, map, [1, 0, 0])[0] < toSource(viewer, map, [0, 0, 0])[0] ? -1 : 1; for (let i = 0; i < p.length; i += 3) { pos.push(...toSource(viewer, map, [p[i], p[i + 1], p[i + 2]])); nor.push(n[i] * turn, n[i + 1], n[i + 2] * turn); }
    files[map]?.lands.push({ to: [viewer], pos, nor, col: Array.from(raw(g.col, Uint8Array)), idx: Array.from(raw(g.idx, Uint32Array)) });
  }
  for (const [viewer, list] of Object.entries(baked.crowns)) for (const map of new Set(list.map(c => c[0]))) for (const fine of [false, true]) { const mine = list.filter(c => c[0] === map && !!c[8] === fine).map(([, x, y, z, ...r]) => [...toSource(viewer, map, [x, y, z]), ...r.slice(0, 4)]); if (mine.length) files[map].crowns.push({ to: [viewer], list: mine, fine, line: fine && viewer === 'downhill' }); }   // 山下看過去，橋頭那幾棵跟教學區一樣要描邊
  return Object.fromEntries(Object.entries(files).map(([k, f]) => [k, { bytes: encode(f), stats: { 房子: f.solids.map(s => `${s.to.join('+')} ${s.idx.length / 3}`), 地形: f.lands.map(s => `${s.to} ${s.idx.length / 3}`), 樹: f.crowns.map(s => `${s.to}${s.fine ? ' 近' : ''} ${s.list.length}`) } }]));
}
