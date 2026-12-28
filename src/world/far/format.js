/**
 * 遠看版檔案（public/far/*.bin）的格式。烘焙（scripts/far-bake.mjs）用 encode，遊戲用 decode；
 * 不碰引擎，可以在 Node 測試。檔案外面再包一層 gzip。
 *
 *   前 4 個位元組是檔頭長度，接著是 JSON 檔頭，後面是一段一段的資料。
 *   檔頭 { v, map, unit, box, palette, leaf, solids: [{ to, v, i }], lands: [{ to, v, i }], crowns: [{ to, n, fine, line }] }
 *     to：給哪一張地圖看的人用，例如 ['teaching', 'dorm']
 *     solids 房子、路這些硬的東西：每個頂點只有位置和調色盤編號，明暗由顯示卡照面的方向算，所以方塊的角可以共用
 *     lands 中間補的地形：另外有法線和自己的顏色，光影才平順
 *     crowns 樹：一棵只存位置、大小、顏色、樹幹長，讀進來才長成三角形。fine 是離玩家很近的，長得圓一點；line 要描邊
 * 位置是整數，乘 unit 就是公尺。每一串數字都存「跟前一個的差」，高低位元組分開放，壓縮後會小很多。
 */
export const VERSION = 1, UNIT = 1 / 32, TREE = 1 / 8;

/* ---------- 寫 ---------- */
const deltas = (a, stride, bits) => {
  const n = a.length, wide = bits > 8, out = new Uint8Array(wide ? n * 2 : n);
  for (let i = 0; i < n; i++) {
    if (wide && (a[i] > 32767 || a[i] < -32768)) throw new Error(`位置超過範圍：${a[i]}`);
    const d = i < stride ? a[i] : a[i] - a[i - stride]; if (!wide) { out[i] = d & 255; continue; }
    const s = d << 16 >> 16, z = (s << 1) ^ (s >> 31); out[i] = z & 255; out[n + i] = z >> 8 & 255;   // 差值繞回 16 位元，讀的時候一樣繞回來
  }
  return out;
};
/** 三角形編號：存「目前看過的最大編號加一，減去它」，新的點都是 0 */
function packIndex(idx) { const n = idx.length, out = new Uint8Array(n * 3); let top = 0; for (let i = 0; i < n; i++) { const d = top - idx[i]; if (d < 0) throw new Error('頂點沒有照第一次用到的順序排'); if (!d) top++; out[i] = d & 255; out[n + i] = d >> 8 & 255; out[n * 2 + i] = d >> 16 & 255; } return out; }
/** 頂點照第一次用到的順序重排 */
export function reorder({ idx, ...cols }, widths) { const map = new Map(), order = []; const out = idx.map ? Array.from(idx, i => { if (!map.has(i)) { map.set(i, order.length); order.push(i); } return map.get(i); }) : idx; const r = { idx: out }; for (const [k, w] of Object.entries(widths)) { r[k] = new Array(order.length * w); order.forEach((o, i) => { for (let q = 0; q < w; q++) r[k][i * w + q] = cols[k][o * w + q]; }); } return r; }

export function encode({ map, palette, leaf, solids, lands, crowns }) {
  const chunks = [], head = { v: VERSION, map, unit: UNIT, palette, leaf, solids: [], lands: [], crowns: [] }; let at = 0;
  const put = b => { chunks.push(b); at += b.length; };
  const q = (p, u = UNIT) => Array.from(p, x => Math.round(x / u));
  for (const s of solids) { const m = reorder({ idx: s.idx, pos: q(s.pos), col: s.col }, { pos: 3, col: 1 }); head.solids.push({ to: s.to, v: m.col.length, i: m.idx.length }); put(deltas(m.pos, 3, 16)); put(deltas(m.col, 1, 8)); put(packIndex(m.idx)); }
  for (const s of lands) { const m = reorder({ idx: s.idx, pos: q(s.pos), col: s.col, nor: Array.from(s.nor, x => Math.round(x * 127)) }, { pos: 3, col: 3, nor: 3 }); head.lands.push({ to: s.to, v: m.pos.length / 3, i: m.idx.length }); put(deltas(m.pos, 3, 16)); put(deltas(m.nor, 3, 8)); put(deltas(m.col, 3, 8)); put(packIndex(m.idx)); }
  for (const c of crowns) {
    const list = c.list.map(([x, y, z, r, h, k, t]) => [...q([x, y, z], TREE), Math.min(255, Math.round(r / TREE)), Math.min(255, Math.round(h / TREE)), k, Math.min(255, Math.round(t / TREE))]).sort((a, b) => a[0] - b[0] || a[2] - b[2] || a[1] - b[1]);
    head.crowns.push({ to: c.to, n: list.length, ...(c.fine ? { fine: true } : {}), ...(c.line ? { line: true } : {}) }); put(deltas(list.flatMap(v => v.slice(0, 3)), 3, 16)); for (let k = 3; k < 7; k++) put(deltas(list.map(v => v[k]), 1, 8));
  }
  const h = new TextEncoder().encode(JSON.stringify(head)), out = new Uint8Array(4 + h.length + at); new DataView(out.buffer).setUint32(0, h.length, true); out.set(h, 4); let o = 4 + h.length; for (const c of chunks) { out.set(c, o); o += c.length; } return out;
}

/* ---------- 讀 ---------- */
export function readHead(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), n = view.getUint32(0, true); if (n > bytes.length - 4) throw new Error('遠看版檔案不完整');
  const head = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + n))); if (head.v !== VERSION) throw new Error(`遠看版檔案是第 ${head.v} 版，程式要第 ${VERSION} 版`); return { head, at: 4 + n };
}
const sizes = { solid: s => s.v * 7 + s.i * 3, land: s => s.v * 12 + s.i * 3, crown: s => s.n * 10 };
const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
/** 亮起來的窗：調色盤編號 → 夜裡要不要發光 */
const GLASS = h => { const [r, g, b] = rgb(h); return b > 88 && b < 215 && b - r > 18 && b - r < 72 && g - r > 13 && b > g - 6; };   // 玻璃是偏青的灰藍；柏油太灰、溪水和跑道太藍，都不算

/**
 * 取出某一張地圖要看的部分，合成一個網格。
 * 回傳 { position: Int16Array（每點 4 個，最後一個沒用）, normal: Int8Array（4 個；全 0 表示照面的方向算）, color: Uint8Array（4 個，最後一個是夜裡會亮的窗）, index }
 * lite：手機用，樹減半
 */
export function decode(bytes, to, { lite = false } = {}) {
  const { head, at } = readHead(bytes), use = []; let o = at, V = 0, I = 0;
  const mine = s => s.to.includes(to), lists = [];
  for (const s of head.solids) { if (mine(s)) { use.push(['solid', s, o]); V += s.v; I += s.i; } o += sizes.solid(s); }
  for (const s of head.lands) { if (mine(s)) { use.push(['land', s, o]); V += s.v; I += s.i; } o += sizes.land(s); }
  for (const s of head.crowns) { if (mine(s)) lists.push([s, o]); o += sizes.crown(s); }
  if (o > bytes.length) throw new Error('遠看版檔案不完整');
  const grown = { pos: [], nor: [], col: [], idx: [] }; let trees = 0;
  for (const [s, p] of lists) { let list = crownList(bytes, s, p); if (lite && !s.fine) list = list.filter((t, i) => i % 2 === 0 || t[3] > 3.6 || t[6] > 0); trees += list.length; const m = crownMesh(list, s.fine && !lite, s.line && !lite), b = grown.pos.length / 3; for (const v of m.pos) grown.pos.push(v); for (const v of m.nor) grown.nor.push(v); for (const v of m.col) grown.col.push(v); for (const i of m.idx) grown.idx.push(i + b); }
  V += grown.pos.length / 3; I += grown.idx.length;
  const position = new Int16Array(V * 4), normal = new Int8Array(V * 4), color = new Uint8Array(V * 4), index = V > 65535 ? new Uint32Array(I) : new Uint16Array(I), pal = head.palette.map(rgb), lit = head.palette.map(GLASS); let v0 = 0, i0 = 0;
  const pos3 = (p, n) => { const c = [0, 0, 0]; for (let i = 0; i < n * 3; i++) { const z = bytes[p + i] | bytes[p + n * 3 + i] << 8, k = i % 3; c[k] = (c[k] + ((z >>> 1) ^ -(z & 1))) << 16 >> 16; position[(v0 + (i / 3 | 0)) * 4 + k] = c[k]; } };
  const three = (p, n, out) => { const c = [0, 0, 0]; for (let i = 0; i < n * 3; i++) { const k = i % 3; c[k] = c[k] + bytes[p + i] & 255; out[(v0 + (i / 3 | 0)) * 4 + k] = c[k]; } };
  const tris = (p, n) => { let top = 0; for (let i = 0; i < n; i++) { const d = bytes[p + i] | bytes[p + n + i] << 8 | bytes[p + n * 2 + i] << 16; index[i0 + i] = v0 + top - d; if (!d) top++; } };
  for (const [kind, s, p] of use) {
    pos3(p, s.v);
    if (kind === 'solid') { let c = 0; for (let i = 0; i < s.v; i++) { c = c + bytes[p + s.v * 6 + i] & 255; const k = (v0 + i) * 4, q = pal[c]; color[k] = q[0]; color[k + 1] = q[1]; color[k + 2] = q[2]; color[k + 3] = lit[c] ? 255 : 0; } tris(p + s.v * 7, s.i); }
    else { three(p + s.v * 6, s.v, normal); three(p + s.v * 9, s.v, color); tris(p + s.v * 12, s.i); }
    v0 += s.v; i0 += s.i;
  }
  const leaf = head.leaf.map(rgb), k = 1 / head.unit; for (let i = 0; i < grown.pos.length / 3; i++) { const q = (v0 + i) * 4, c = grown.col[i], b = c === -1 ? [122, 90, 68] : c < 0 ? [30, 32, 52] : leaf[c]; for (let e = 0; e < 3; e++) { position[q + e] = Math.round(grown.pos[i * 3 + e] * k); normal[q + e] = Math.round(grown.nor[i * 3 + e] * 127); color[q + e] = b[e]; } } for (let i = 0; i < grown.idx.length; i++) index[i0 + i] = v0 + grown.idx[i];
  return { position, normal, color, index, unit: head.unit, trees };
}
/** 把幾份 decode() 的結果搬到看的人的座標，併成一個網格（宿舍區用，少畫一次）。parts：[{ data, at, turn }] */
export function join(parts) {
  const V = parts.reduce((s, p) => s + p.data.position.length, 0), I = parts.reduce((s, p) => s + p.data.index.length, 0), r = { position: new Int16Array(V), normal: new Int8Array(V), color: new Uint8Array(V), index: V / 4 > 65535 ? new Uint32Array(I) : new Uint16Array(I) }; let v = 0, i = 0;
  for (const { data, at, turn } of parts) {
    const k = turn ? -1 : 1, move = at.map(x => Math.round(x / UNIT)); r.color.set(data.color, v);
    for (let q = 0; q < data.position.length; q += 4) { r.position[v + q] = data.position[q] * k + move[0]; r.position[v + q + 1] = data.position[q + 1] + move[1]; r.position[v + q + 2] = data.position[q + 2] * k + move[2]; r.normal[v + q] = data.normal[q] * k; r.normal[v + q + 1] = data.normal[q + 1]; r.normal[v + q + 2] = data.normal[q + 2] * k; }
    for (let q = 0; q < data.index.length; q++) r.index[i + q] = data.index[q] + v / 4; v += data.position.length; i += data.index.length;
  }
  return r;
}
function crownList(bytes, s, p) { const out = [], c = [0, 0, 0], n = s.n, e = [0, 0, 0, 0]; for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { const q = i * 3 + k, z = bytes[p + q] | bytes[p + n * 3 + q] << 8; c[k] = (c[k] + ((z >>> 1) ^ -(z & 1))) << 16 >> 16; } for (let k = 0; k < 4; k++) e[k] = e[k] + bytes[p + n * 6 + k * n + i] & 255; out.push([c[0] * TREE, c[1] * TREE, c[2] * TREE, e[0] * TREE, e[1] * TREE, e[2], e[3] * TREE]); } return out; }

/**
 * 樹：[x, 樹冠底, z, 半徑, 樹冠高, 顏色編號, 樹幹長（0 是貼地的一團）]。法線照圓球給，看起來是一團圓的。
 * 一般的一棵 15 到 26 個三角形；fine 是玩家走得很近的，八邊形、多一圈，40 到 54 個。
 * line：外面再包一層翻面的深色殼當描邊。
 * 回傳 { pos, nor（全 0 照面的方向算）, col（-1 是樹幹、-2 是描邊）, idx, who（每個三角形是第幾棵） }
 */
const SHAPE = { dome: [[0, 0.92, 0.05], [0.58, 0.88, 0.55]], ball: [[0.26, 0.98, -0.35], [0.74, 0.84, 0.62]], domeFine: [[0, 0.95, 0], [0.4, 1, 0.25], [0.78, 0.68, 0.72]], ballFine: [[0.1, 0.62, -0.7], [0.4, 1, -0.05], [0.77, 0.74, 0.66]] };
export function crownMesh(list, fine = false, line = false) {
  const pos = [], nor = [], col = [], idx = [], who = [], N = fine ? 8 : 5, turn = Math.PI * 2 / N;
  list.forEach(([x, y, z, r, h, c, trunk], n) => {
    const spin = (x * 1.7 + z * 2.3) % 6.283, base = pos.length / 3, wob = i => 1 + (fine ? 0.045 : 0.07) * Math.sin(spin * 3 + i * 2.4), rings = SHAPE[(trunk > 0 ? 'ball' : 'dome') + (fine ? 'Fine' : '')], R = rings.length;
    rings.forEach(([y1, r1, up], q) => { const k = Math.sqrt(1 - up * up), off = q % 2 ? 0.5 : 0; for (let i = 0; i < N; i++) { const a = spin + (i + off) * turn, w = r * r1 * wob(i + q * 3.5), u = Math.cos(a), v = Math.sin(a); pos.push(x + u * w, y + h * y1, z + v * w); nor.push(u * k, up, v * k); col.push(c); } });
    pos.push(x, y + h, z); nor.push(0, 1, 0); col.push(c); if (trunk > 0) { pos.push(x, y, z); nor.push(0, -1, 0); col.push(c); }
    const tri = (a, b, d) => { idx.push(base + a, base + b, base + d); who.push(n); }, top = R * N;
    for (let i = 0; i < N; i++) { const j = (i + 1) % N; for (let q = 0; q + 1 < R; q++) { const a = q * N, b = a + N; if (q % 2) { tri(a + i, b + j, a + j); tri(a + i, b + i, b + j); } else { tri(a + i, b + i, a + j); tri(a + j, b + i, b + j); } } tri(top - N + i, top, top - N + j); if (trunk > 0) tri(i, j, top + 1); }
    if (line) { const b = pos.length / 3, n0 = b - base, t0 = who.lastIndexOf(n - 1) + 1, t1 = who.length; for (let i = 0; i < n0; i++) { const q = (base + i) * 3; pos.push(pos[q] + nor[q] * 0.09, pos[q + 1] + nor[q + 1] * 0.09, pos[q + 2] + nor[q + 2] * 0.09); nor.push(0, 0, 0); col.push(-2); } for (let t = t0; t < t1; t++) { idx.push(idx[t * 3] + n0, idx[t * 3 + 2] + n0, idx[t * 3 + 1] + n0); who.push(n); } }
    if (trunk > 0) { const b = pos.length / 3, w = Math.min(0.34, r * 0.13); for (const yy of [y + h * 0.2, y - trunk]) for (let i = 0; i < 3; i++) { const a = spin + i * 2.0944; pos.push(x + Math.cos(a) * w, yy, z + Math.sin(a) * w); nor.push(0, 0, 0); col.push(-1); } for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; idx.push(b + i, b + j, b + 3 + i, b + j, b + 3 + j, b + 3 + i); who.push(n, n); } }
  });
  return { pos, nor, col, idx, who };
}
