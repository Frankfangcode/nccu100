/**
 * 從距離場讀出一條走得到的路：順著代價往下走，再用視線檢查把鋸齒拉直，量出沿路的長度。
 *
 * 純計算，沒有 DOM 也沒有 three，可以在 Node 測試（scripts/culture-nav.test.mjs）。
 */
import { CELL, NEAR } from './grid.js';
import { FAR, SLANT, STRAIGHT } from './flow.js';

const CORNERS = 64, LONGEST = 6000;   // 折線最多留幾個轉角；再長的路就當作沒有

export function createPath(grid, flow) {
  const { w, x0, z0, cells, open, level, xOf, zOf } = grid, { dist } = flow;
  const steps = new Int32Array(LONGEST), tight = new Float32Array(LONGEST);   // 一格一格的路；到這一格為止，有幾格長是靠著牆的
  /** pts 是 x、z 交錯的轉角，第一個是玩家；n 是轉角數，length 是走到目標的公尺數 */
  const path = { pts: new Float32Array(CORNERS * 2), n: 0, length: 0, trace, along, ahead, offset };

  /** 下一格：剛好等於「這一格的代價減掉走一步」的鄰居 */
  function next(c) {
    const soft = cells[c] & 3, a = dist[c] - STRAIGHT[soft], b = dist[c] - SLANT[soft];
    for (const d of [1, -1, w, -w]) if (dist[c + d] === a && open(c + d) && level(c, c + d, 1)) return c + d;
    for (const i of [1, -1]) for (const j of [w, -w]) if (dist[c + i + j] === b && open(c + i + j) && open(c + i) && open(c + j) && level(c, c + i + j, 1.4)) return c + i + j;
    return -1;
  }

  /** 從 (ax, az) 直直走到格子 goal 的中心：每一格都能站，代價不超過 cost，靠牆的長度不超過 near（沒有比原本的路更貼牆） */
  function sees(ax, az, goal, cost, near) {
    const u = (ax - x0) / CELL + 0.5, v = (az - z0) / CELL + 0.5, du = goal % w + 0.5 - u, dv = Math.floor(goal / w) + 0.5 - v, size = Math.hypot(du, dv);
    let i = Math.floor(u), j = Math.floor(v), c = j * w + i, t = 0;
    const si = du > 0 ? 1 : -1, sj = dv > 0 ? 1 : -1, ti = Math.abs(1 / du), tj = Math.abs(1 / dv);   // 每跨一格要走多少（整段是 1）
    let ni = du > 0 ? (i + 1 - u) * ti : (u - i) * ti || Infinity, nj = dv > 0 ? (j + 1 - v) * tj : (v - j) * tj || Infinity;
    for (let guard = Math.abs(du) + Math.abs(dv) + 3; guard > 0; guard--) {
      if (!open(c)) return false;
      const end = Math.min(ni, nj, 1), len = (end - t) * size; t = end;
      cost -= len * STRAIGHT[cells[c] & 3]; if (cells[c] & NEAR) near -= len;
      if (cost < 0 || near < 0) return false;
      if (c === goal || t >= 1) return true;
      const from = c;
      if (Math.abs(ni - nj) < 1e-9) { if (!open(c + si) || !open(c + sj * w)) return false; c += si + sj * w; ni += ti; nj += tj; }   // 剛好穿過格子的角
      else if (ni < nj) { c += si; ni += ti; } else { c += sj * w; nj += tj; }
      if (open(c) && !level(from, c, 1.4)) return false;
    }
    return false;
  }

  /** 從玩家的位置走到目標 (gx, gz)；cell 是玩家所在、已經算定的格子。走不到回傳 false */
  function trace(x, z, cell, gx, gz) {
    path.n = 0; path.length = 0;
    if (dist[cell] >= FAR) return false;
    let count = 1; steps[0] = cell; tight[0] = 0;
    for (let c = cell; dist[c]; c = steps[count++]) {
      const n = next(c), d = Math.abs(n - c); if (n < 0 || count >= LONGEST) return false;
      steps[count] = n; tight[count] = tight[count - 1] + (cells[c] & NEAR ? (d === 1 || d === w ? 1 : 1.4) : 0);
    }
    let ax = x, az = z, at = 0; add(x, z);
    while (at < count - 1) {
      // 先四格四格往前看，看不到了再退回來一格一格找
      const left = dist[steps[at]], clear = k => k < count && sees(ax, az, steps[k], (left - dist[steps[k]]) * 1.01 + 4, tight[k] - tight[at] + 0.2);
      let far = at + 1; for (const jump of [4, 1]) while (clear(far + jump)) far += jump;
      at = far; ax = xOf(steps[at]); az = zOf(steps[at]);
      if (at < count - 1) add(ax, az);
    }
    add(gx, gz); return true;
  }
  function add(x, z) {
    const { pts, n } = path;
    if (n) path.length += Math.hypot(x - lastX, z - lastZ);
    lastX = x; lastZ = z;
    if (n < CORNERS) { pts[n * 2] = x; pts[n * 2 + 1] = z; path.n++; }
  }
  let lastX = 0, lastZ = 0;

  /** 沿路 far 公尺處的位置，寫進 out；路比較短就停在最後一點。回傳那一段的方向（弧度，0 朝 +z） */
  function along(far, out) {
    const { pts, n } = path; let k = 1;
    for (; k < n; k++) {
      const dx = pts[k * 2] - pts[k * 2 - 2], dz = pts[k * 2 + 1] - pts[k * 2 - 1], d = Math.hypot(dx, dz);
      if (far <= d || k === n - 1) { const t = d ? Math.min(1, far / d) : 1; out.x = pts[k * 2 - 2] + dx * t; out.z = pts[k * 2 - 1] + dz * t; return Math.atan2(dx, dz); }
      far -= d;
    }
    return 0;
  }
  /**
   * 沿路 far 公尺以內、從玩家那裡直直走得到的最遠一點，寫進 out。箭頭指這裡，不會叫人對著牆走。
   * 最近只看到 2.6 公尺：目標卡更新一次，跑步的人已經走了 2 公尺，再近就會衝過頭，箭頭會突然指回來。
   */
  function ahead(far, out) {
    const { pts } = path;
    for (let d = Math.min(far, path.length); d > 2.6; d *= 0.75) {
      along(d, out); const c = grid.at(out.x, out.z);
      if (c >= 0 && sees(pts[0], pts[1], c, Infinity, Infinity)) return;
    }
    along(Math.min(2.6, path.length), out);
  }
  /** 這個點在沿路幾公尺的地方；不在前 far 公尺的路上（偏離 0.6 公尺以上）就回傳 -1 */
  function offset(x, z, far) {
    const { pts, n } = path; let from = 0, best = -1, near = 0.6;
    for (let k = 1; k < n && from < far; k++) {
      const a = pts[k * 2 - 2], b = pts[k * 2 - 1], dx = pts[k * 2] - a, dz = pts[k * 2 + 1] - b, d = Math.hypot(dx, dz) || 1e-6;
      const t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (d * d))), off = Math.hypot(a + dx * t - x, b + dz * t - z);
      if (off < near) { near = off; best = from + d * t; }
      from += d;
    }
    return best;
  }
  return path;
}
