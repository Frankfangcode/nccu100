/** 把零件合成一個網格：上色、縮放頭、疊上額外的小道具。輸出 SkinnedMesh 用的幾何。 */
import * as THREE from 'three';
import { toyLib, toyPart } from './parts.js';

const lin = c => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
const LIN = Float32Array.from({ length: 256 }, (_, i) => lin(i / 255));
const ENC = Uint8Array.from({ length: 4097 }, (_, i) => { const c = i / 4096; return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)); });
const enc = v => ENC[Math.max(0, Math.min(4096, Math.round(v * 4096)))];
const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
/** 同色系調深或調淺（k 小於 1 變深） */
export function shade(hex, k) { const c = rgb(hex).map(v => k <= 1 ? v * k : v + (255 - v) * (k - 1)); return '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join(''); }

/**
 * 還沒組好之前先放的空模型。顏色要先說好是四格：開始畫面的暖機（render/warmup.js）會照它編譯材質，
 * 沒說的話，暖機比組裝早跑到時會編出一個用不到、還會印錯誤訊息的版本。
 */
export function emptyToyGeometry() { const g = new THREE.BufferGeometry(); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(0), 4, true)); return g; }

/**
 * @param {{ parts: string[], palette: Record<string,string>, headScale?: number, press?: number, tuck?: number }} look press：帽簷的高度，頭和頭髮高過它的部分壓平，藏進帽子裡；tuck：靴筒口的高度，褲管低於它的部分收窄，藏進靴子裡
 * @param {number} lod
 * @param {Array<{ pos: Float32Array, nor: Float32Array, idx: ArrayLike<number>, color: number[], bone: number, kind: number, ao?: Float32Array, line?: boolean }>} [extras] 遊戲裡另外掛上去的道具
 * 骨頭權重只用前兩格，第三格拿來放描邊粗細（0 不描、255 描滿），給 material.js 的描邊外殼看
 */
export function buildToyGeometry(look, lod, extras = []) {
  const lib = toyLib(), face = ['eyes', 'eyes2', 'mouth', 'mouth2', 'brows'].map(n => lib.bones.indexOf(n)), flat = ['eye', 'glow'].map(n => lib.kinds.indexOf(n)), specs = look.parts.filter(n => n.startsWith('glasses.')).map(n => toyPart(n, lod)), list = look.parts.map(n => toyPart(n, lod)).filter(Boolean), hat = look.press ? toyPart(look.parts.find(n => n.startsWith('head.')), lod) : null;
  let V = 0, I = 0;
  for (const p of list) { V += p.v; I += p.i; }
  for (const e of extras) { V += e.pos.length / 3; I += e.idx.length; }
  const pos = new Float32Array(V * 3), nor = new Int8Array(V * 4), col = new Uint8Array(V * 4), kind = new Float32Array(V), si = new Uint8Array(V * 4), sw = new Uint8Array(V * 4), idx = V > 65535 ? new Uint32Array(I) : new Uint16Array(I);
  const pal = lib.slots.map(s => (s === 'FIX' ? null : rgb(look.palette[s] || '#ff00ff').map(v => LIN[v])));
  const hs = look.headScale || 1, H = new Set(['head', 'eyes', 'eyes2', 'mouth', 'mouth2', 'brows', 'hair'].map(b => lib.bones.indexOf(b)));
  const pants = look.tuck ? lib.slots.indexOf('PANTS') : -1;
  let v = 0, t = 0;
  for (const p of list) {
    for (let i = 0; i < p.v; i++) {
      const o = v + i, head = H.has(p.b0[i]), P = pal[p.slot[i]];
      pos[o * 3] = head ? p.pos[i * 3] * hs : p.pos[i * 3];
      pos[o * 3 + 1] = head ? 0.99 + (p.pos[i * 3 + 1] - 0.99) * hs : p.pos[i * 3 + 1];
      if (p === hat && pos[o * 3 + 1] > look.press) pos[o * 3 + 1] = look.press + (pos[o * 3 + 1] - look.press) * 0.04;
      pos[o * 3 + 2] = head ? p.pos[i * 3 + 2] * hs : p.pos[i * 3 + 2];
      if (p.slot[i] === pants && pos[o * 3 + 1] < look.tuck) { const n = 1 - 0.34 * Math.min(1, (look.tuck - pos[o * 3 + 1]) / 0.02), c = Math.sign(pos[o * 3]) * 0.085; pos[o * 3] = c + (pos[o * 3] - c) * n; pos[o * 3 + 2] *= n; }
      for (let k = 0; k < 3; k++) {
        nor[o * 4 + k] = p.nor[i * 3 + k];
        const w = p.tint[i * 3 + k] / 200;
        col[o * 4 + k] = P ? enc(P[k] * w) : Math.round(Math.min(1, w) * 255);
      }
      col[o * 4 + 3] = p.ao[i]; kind[o] = p.kind[i];
      si[o * 4] = p.b0[i]; si[o * 4 + 1] = p.b1[i]; sw[o * 4] = p.bw[i]; sw[o * 4 + 1] = 255 - p.bw[i];
      sw[o * 4 + 2] = specs.includes(p) || flat.includes(p.kind[i]) || face.includes(p.b0[i]) ? 0 : 255;   // 五官和細鏡框不描邊
    }
    for (let i = 0; i < p.i; i++) idx[t + i] = p.idx[i] + v;
    v += p.v; t += p.i;
  }
  for (const e of extras) {
    const n = e.pos.length / 3;
    for (let i = 0; i < n; i++) {
      const o = v + i;
      for (let k = 0; k < 3; k++) { pos[o * 3 + k] = e.pos[i * 3 + k]; nor[o * 4 + k] = Math.round(e.nor[i * 3 + k] * 127); col[o * 4 + k] = e.color[k]; }
      col[o * 4 + 3] = e.ao ? Math.round(e.ao[i] * 255) : 255; kind[o] = e.kind || 0; si[o * 4] = typeof e.bone === 'number' ? e.bone : e.bone[i]; sw[o * 4] = 255; sw[o * 4 + 2] = e.line ? 255 : 0;
    }
    for (let i = 0; i < e.idx.length; i++) idx[t + i] = e.idx[i] + v;
    v += n; t += e.idx.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  g.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
  g.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.72, 0), 1.25);
  g.boundingBox = new THREE.Box3(new THREE.Vector3(-0.6, 0, -0.6), new THREE.Vector3(0.6, 1.5, 0.6));
  return g;
}
