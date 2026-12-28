/**
 * 地名放得下才放：重要的先挑位置，跟已經放好的、或圖釘疊到，就在自己那棟樓的範圍裡往下、往上挪挪看；還是不行就先不出現，放大之後再試。
 *
 * 純計算，可以在 Node 測試（scripts/campus-map.test.mjs）。
 */
const GAP_X = 5, GAP_Y = 3, CLOSER = 1.5;   // 兩個名字之間至少空幾像素；放大到幾倍才開始放第三級
/** 兩個方框有沒有疊到。方框是 [左, 上, 右, 下] */
export const overlaps = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

/** 一張地圖上所有的名字該寫在哪裡（places.json 的一張）：地點寫在那棟樓中間偏下，路名河名照給的位置與角度 */
export function nameSpots({ places, labels }) {
  return [...places.map(p => ({ place: p, n: p.n, r: p.r, x: (p.box[0] + p.box[2]) / 2, y: p.box[1] * 0.42 + p.box[3] * 0.58, tall: p.box[3] - p.box[1], deg: 0 })),
    ...labels.map(l => ({ kind: l.kind, n: l.n, r: 2.5, x: l.at[0], y: l.at[1], tall: 0, deg: l.deg }))];
}
/** 轉了 deg 度的字佔多寬、多高 */
export function turned(w, h, deg) { const a = deg * Math.PI / 180, c = Math.abs(Math.cos(a)), d = Math.abs(Math.sin(a)); return [w * c + h * d, w * d + h * c]; }

const SHIFT = [0, 1, -1, 2, -2, 3];   // 依序試的位置，一格是半個字高

/**
 * @param {{x:number,y:number,w:number,h:number,r:number,tall?:number,keep?:boolean}[]} items 名字的中心（圖上的像素）與字的大小（畫面像素）；r 是重要程度 1、2、3；tall 是那棟樓在圖上多高，可以在裡面上下挪；keep 是正在選的，一定要看得到
 * @param {{s:number,min:number,taken?:number[][]}} view s 是現在的縮放，min 是最小的縮放；taken 是圖釘已經佔掉的方框（圖上座標乘過 s，沒有加平移）
 * @returns {(number|null)[]} 每一個要往下挪幾像素；null 是不顯示
 */
export function placeLabels(items, { s, min, taken = [] }) {
  const set = taken.slice(), put = new Array(items.length).fill(null), order = items.map((_, i) => i).sort((a, b) => !!items[b].keep - !!items[a].keep || items[a].r - items[b].r || a - b);
  for (const i of order) {
    const t = items[i]; if (!t.keep && t.r >= 3 && s < min * CLOSER) continue;
    const x = t.x * s, y = t.y * s, room = Math.max(0, ((t.tall || 0) * s - t.h) / 2 + 10);
    const boxAt = d => [x - t.w / 2 - GAP_X, y + d - t.h / 2 - GAP_Y, x + t.w / 2 + GAP_X, y + d + t.h / 2 + GAP_Y];
    const step = SHIFT.map(k => k * (t.h / 2 + 4)).find(d => Math.abs(d) <= room + 0.1 && !set.some(b => overlaps(boxAt(d), b))) ?? (t.keep ? 0 : null);
    if (step === null) continue;
    set.push(boxAt(step)); put[i] = step;
  }
  return put;
}
