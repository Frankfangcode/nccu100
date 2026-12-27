/**
 * 距離場：從目標往外，算出每一格走到目標的代價。整數、可以分段、可以接著算。
 *
 * 演算法是 Dijkstra 加桶式佇列（Dial）：代價都是小整數（直走 5、斜走 7，靠牆或車道再加），
 * 用一圈桶子就能照順序取出，不用二元堆積。斜走時兩旁都要是空的，不會切過牆角。
 * 桶子照「走到目標的代價＋離玩家至少還有多少」排（八方向距離的下限）：算出來的代價跟單純的 Dijkstra 一模一樣，
 * 只是先往玩家那邊擴，碰到的格子少很多。玩家走出算過的範圍，就從停下來的地方接著擴，不重來。
 *
 * 純計算，沒有 DOM 也沒有 three，可以在 Node 測試（scripts/culture-nav.test.mjs）。
 */
export const FAR = 0xffff;
/** 走進一格的代價，用軟代價（0 平常、1 靠牆、2 車道、3 兩者都是）查 */
export const STRAIGHT = [5, 14, 7, 16], SLANT = [7, 20, 10, 22];
const RING = 32;   // 一步最多加 22，下限最多差 7，32 個桶子繞一圈夠用

export function createFlow(grid) {
  const { w, cells, open, level } = grid, dist = new Uint16Array(cells.length), ring = Array.from({ length: RING }, () => []);
  let key = 0, waiting = 0, pi = 0, pj = 0;
  /** 從這一格到玩家，代價的下限 */
  const rest = (i, j) => { const a = Math.abs(i - pi), b = Math.abs(j - pj); return a > b ? 5 * a + 2 * b : 5 * b + 2 * a; };
  const restOf = c => rest(c % w, Math.floor(c / w));
  /** 換目標：goal 是目標的格子，from 是玩家現在的格子 */
  function start(goal, from) {
    dist.fill(FAR); for (const q of ring) q.length = 0;
    pi = from % w; pj = Math.floor(from / w);
    dist[goal] = 0; key = restOf(goal); ring[key % RING].push(goal); waiting = 1;
  }
  /** 這一格的代價算定了沒有（目標被圍住時，能到的地方全部擴完也算） */
  const known = c => !waiting || (dist[c] < FAR && dist[c] + restOf(c) <= key);

  function reach(n, i, j, cost) {
    if (cost >= dist[n]) return;
    dist[n] = cost; ring[(cost + rest(i, j)) % RING].push(n); waiting++;
  }
  /** 最多處理 n 格；cell 算定了（或全部擴完）就停下來回傳 true */
  function run(n, cell) {
    const more = restOf(cell);
    while (waiting) {
      if (dist[cell] < FAR && dist[cell] + more <= key) return true;
      const q = ring[key % RING]; if (!q.length) { key++; continue; }
      if (n-- <= 0) return false;
      const c = q.pop(), j = Math.floor(c / w), i = c - j * w, d = dist[c]; waiting--;
      if (d + rest(i, j) !== key) continue;   // 後來找到更近的路，這是舊的
      const e = c + 1, o = c - 1, s = c + w, u = c - w;
      const E = open(e) && level(c, e, 1), O = open(o) && level(c, o, 1), S = open(s) && level(c, s, 1), U = open(u) && level(c, u, 1);
      if (E) reach(e, i + 1, j, d + STRAIGHT[cells[e] & 3]);
      if (O) reach(o, i - 1, j, d + STRAIGHT[cells[o] & 3]);
      if (S) reach(s, i, j + 1, d + STRAIGHT[cells[s] & 3]);
      if (U) reach(u, i, j - 1, d + STRAIGHT[cells[u] & 3]);
      if (E && S && open(s + 1) && level(c, s + 1, 1.4)) reach(s + 1, i + 1, j + 1, d + SLANT[cells[s + 1] & 3]);
      if (O && S && open(s - 1) && level(c, s - 1, 1.4)) reach(s - 1, i - 1, j + 1, d + SLANT[cells[s - 1] & 3]);
      if (E && U && open(u + 1) && level(c, u + 1, 1.4)) reach(u + 1, i + 1, j - 1, d + SLANT[cells[u + 1] & 3]);
      if (O && U && open(u - 1) && level(c, u - 1, 1.4)) reach(u - 1, i - 1, j - 1, d + SLANT[cells[u - 1] & 3]);
    }
    return true;
  }
  return { dist, start, run, known };
}
