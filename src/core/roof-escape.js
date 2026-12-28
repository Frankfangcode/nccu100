/**
 * 在騎樓、雨遮、走廊、天橋底下按著往上飛，會頂到頭。這裡找一條繞出去的路：
 * 從現在的位置往外一格一格找（每格 60 公分），找到最近一個頭上看得到天空的地方。
 * 同一個高度走不出去（例如頂棚有垂下來的邊），就試低一點的高度，先降下去再出來。
 * 只在頂到頭、玩家又沒有在控制方向時才算，而且分好幾幀算（每一段 SLICE 格），手機也不會頓。
 */
const STEP = 0.6, FAR = 50, MOST = 4000, SLICE = 160, DOWN = [0, 1.2, 2.6, 4.5, 8];   // 每格多大、最遠幾格、最多看幾格、一段幾格、依序往下試多少公尺
const N = FAR * 2 + 1, from = new Int16Array(N * N), queue = new Int16Array(N * N);
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/**
 * index 是屋頂查詢表；(x, y, z) 是腳的位置；ground 是腳下最低能降到哪裡；body 是身體尺寸 { r, step, tall }。
 * 是產生器：每算一段就停一下，做完回傳 { y, points: [x, z, x, z, …] }，找不到回傳 null。
 */
export function* findWayOut(index, x, y, z, ground, { r, step, tall }) {
  let last = Infinity;
  for (const d of DOWN) {
    const h = Math.min(y, Math.max(ground + 0.05, y - d)); if (h >= last) break; last = h;
    if (d && index.ceiling(x, z, h + 0.1, y + 0.1) < Infinity) break;   // 中間隔著樓板，降不下去
    const lo = h + step, hi = h + tall, low = ground + 1; from.fill(-1); let head = 0, tail = 0; const start = FAR * N + FAR; queue[tail++] = start; from[start] = start;
    while (head < tail && head < MOST) {
      if (head % SLICE === SLICE - 1) yield;
      const c = queue[head++], i = c % N, j = c / N | 0, cx = x + (i - FAR) * STEP, cz = z + (j - FAR) * STEP;
      if (c !== start && index.ceiling(cx, cz, h + tall - 0.3, 400) === Infinity && !index.touch(cx, cz, r, lo, hi + 1.5, low)) {
        const points = []; for (let k = c; k !== start; k = from[k]) points.unshift(x + (k % N - FAR) * STEP, z + ((k / N | 0) - FAR) * STEP); return { y: h, points };
      }
      for (const [a, b] of DIRS) {
        const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= N || J >= N) continue; const k = J * N + I; if (from[k] >= 0) continue;
        const nx = x + (I - FAR) * STEP, nz = z + (J - FAR) * STEP;
        if (index.touch(nx, nz, r * 0.97, lo, hi, low) || index.crosses(cx, cz, nx, nz, lo, hi, low)) continue;
        from[k] = c; queue[tail++] = k;
      }
    }
  }
  return null;
}
