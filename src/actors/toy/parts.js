/** 公仔零件檔（toy.bin）的讀取與解壓。檔案由 tools/toy-actors/bake.mjs 產生。 */
let lib = null, loading = null;
const decoded = new Map();

/** 載入零件檔。瀏覽器不支援解壓、或下載失敗時會丟出錯誤，由呼叫的人沿用舊模型。 */
export function loadToyParts(url) {
  loading ||= (async () => {
    if (typeof DecompressionStream === 'undefined') throw new Error('瀏覽器不支援 DecompressionStream');
    const res = await fetch(url);
    if (!res.ok) throw new Error(`零件檔下載失敗：${res.status}`);
    const buf = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
    lib = { ...head, bytes: new Uint8Array(buf, 4 + n) };
    return lib;
  })();
  return loading;
}
export const toyLib = () => lib;

/** 還原「跟前一個的差」與位元組分層 */
function read(at, count, size, stride) {
  const src = lib.bytes, out = size === 1 ? new Uint8Array(count) : new Uint16Array(count);
  for (let i = 0; i < count; i++) {
    const d = size === 1 ? src[at + i] : src[at + i] | (src[at + count + i] << 8);
    out[i] = i < stride ? d : out[i - stride] + d;
  }
  return out;
}
/** 取一個零件的某個精細度（0 近看、1 遠看）。沒有就回傳 null。 */
export function toyPart(name, lod) {
  const key = name + '/' + lod;
  if (decoded.has(key)) return decoded.get(key);
  const e = lib.parts[name]?.[lod];
  let r = null;
  if (e && e.i) {
    const q = read(e.pos, e.v * 3, 2, 3), pos = new Float32Array(e.v * 3);
    for (let i = 0; i < pos.length; i++) pos[i] = q[i] / 65535 * 2 - (i % 3 === 1 ? 0 : 1);
    r = { v: e.v, i: e.i, pos, nor: new Int8Array(read(e.nor, e.v * 3, 1, 3).buffer), slot: read(e.slot, e.v, 1, 1), kind: read(e.kind, e.v, 1, 1), tint: read(e.tint, e.v * 3, 1, 3),
      ao: read(e.ao, e.v, 1, 1), b0: read(e.b0, e.v, 1, 1), b1: read(e.b1, e.v, 1, 1), bw: read(e.bw, e.v, 1, 1), idx: read(e.idx, e.i, 2, 3) };
  }
  decoded.set(key, r);
  return r;
}
