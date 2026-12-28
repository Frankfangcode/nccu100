/**
 * 公仔零件檔的讀取與解壓。檔案由 tools/toy-actors/bake.mjs 產生，分成兩個：
 *   toy-far.bin   遠看版（精細度 1），約 0.45 MB，一開始就載。有了它，全部的人都能換成公仔
 *   toy-near.bin  近看版（精細度 0），約 1.4 MB，鏡頭真的靠近人的時候才需要
 */
let lib = null, loading = null, detail = null;
const decoded = new Map();

async function unpack(url) {
  if (typeof DecompressionStream === 'undefined') throw new Error('瀏覽器不支援 DecompressionStream');
  const res = await fetch(url);
  if (!res.ok) throw new Error(`零件檔下載失敗：${res.status}`);
  const buf = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  return { ...head, bytes: new Uint8Array(buf, 4 + n) };
}
/** 載入遠看版。瀏覽器不支援解壓、或下載失敗時會丟出錯誤，由呼叫的人沿用舊模型。 */
export function loadToyParts(url) { return loading ||= unpack(url).then(r => (lib = r)); }
/** 載入近看版。失敗時丟出錯誤，呼叫的人繼續用遠看版。 */
export function loadToyDetail(url) { return detail ||= Promise.all([loading, unpack(url)]).then(([, r]) => (lib.near = r)); }
export const toyLib = () => lib;
/** 另外加的零件檔（校園動物）：用到才下載，跟人物的兩個檔案分開。lod 0 近看、1 遠看。同一個檔案只抓一次，失敗了下次再試 */
const more = [new Map(), new Map()], fetched = new Map();
export function addToyParts(url, lod) {
  if (!fetched.has(url)) fetched.set(url, Promise.all([loading, unpack(url)]).then(([, r]) => { for (const [name, e] of Object.entries(r.parts)) more[lod].set(name, { e, bytes: r.bytes }); }).catch(error => { fetched.delete(url); throw error; }));
  return fetched.get(url);
}

/** 還原「跟前一個的差」與位元組分層 */
function read(src, at, count, size, stride) {
  const out = size === 1 ? new Uint8Array(count) : new Uint16Array(count);
  for (let i = 0; i < count; i++) {
    const d = size === 1 ? src[at + i] : src[at + i] | (src[at + count + i] << 8);
    out[i] = i < stride ? d : out[i - stride] + d;
  }
  return out;
}
/** 取一個零件的某個精細度（0 近看、1 遠看）。沒有就回傳 null。 */
export function toyPart(name, lod) {
  const own = more[lod ? 1 : 0].get(name), from = own || (lod ? lib : lib.near), e = own ? own.e : from?.parts[name];
  if (!e || !e.i) return null;
  const key = name + '/' + lod; let r = decoded.get(key);
  if (r) return r;
  const src = from.bytes, q = read(src, e.pos, e.v * 3, 2, 3), pos = new Float32Array(e.v * 3);
  for (let i = 0; i < pos.length; i++) pos[i] = q[i] / 65535 * 2 - (i % 3 === 1 ? 0 : 1);
  r = { v: e.v, i: e.i, pos, nor: new Int8Array(read(src, e.nor, e.v * 3, 1, 3).buffer), slot: read(src, e.slot, e.v, 1, 1), kind: read(src, e.kind, e.v, 1, 1), tint: read(src, e.tint, e.v * 3, 1, 3),
    ao: read(src, e.ao, e.v, 1, 1), b0: read(src, e.b0, e.v, 1, 1), b1: read(src, e.b1, e.v, 1, 1), bw: read(src, e.bw, e.v, 1, 1), idx: read(src, e.idx, e.i, 2, 3) };
  decoded.set(key, r);
  return r;
}
/** 一陣子沒有人要組裝，就把解開的零件丟掉省記憶體；下次要用會從壓縮資料再解一次 */
export const forgetToyParts = () => decoded.clear();
