/**
 * 兩個人講話時，鏡頭該放在哪裡。純計算，沒有 three 也沒有 DOM，可以在 Node 測試（scripts/culture-stage.test.mjs）。
 *
 * 鏡頭放在主角斜後方，看得到對方的臉；直式手機左右很窄，所以從近到遠試，取第一個兩個人都放得進畫面的距離。
 * 依序試幾個角度的左右兩側，挑看得過去、離現在的鏡頭最順的那一個；都不行就回傳 null。
 */
const RAD = Math.PI / 180, ANGLES = [40, 52, 64, 78];   // 從主角背後往旁邊繞幾度
const HEAD = 1.2, TOP = 1.6, HALF = 0.36;               // 頭的中間、頭頂離地多高，半個頭多寬（公尺）
const LOOK = 0.85, NEAR = 2.6, FAR = 7, STEP = 0.2;     // 看向離地多高（下面要留給對話框）、鏡頭距離從多近試到多遠

/** 一個點在畫面上的位置：左右、上下都是 -1 到 1，在鏡頭後面就是 null */
export function onScreen(cam, look, q, fov, aspect) {
  const f = [look[0] - cam[0], look[1] - cam[1], look[2] - cam[2]], l = Math.hypot(...f); f.forEach((v, i) => { f[i] = v / l; });
  const w = Math.hypot(f[0], f[2]), r = [-f[2] / w, 0, f[0] / w], u = [-r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1]];   // 右邊、上面
  const d = [q[0] - cam[0], q[1] - cam[1], q[2] - cam[2]], dot = v => d[0] * v[0] + d[1] * v[1] + d[2] * v[2], z = dot(f), t = Math.tan(fov * RAD / 2);
  return z > 0.1 ? [dot(r) / (z * t * aspect), dot(u) / (z * t), z] : null;
}

/**
 * @param {{x,y,z}} me   主角
 * @param {{x,y,z}} you  對方
 * @param {{x,z}} from   鏡頭現在的位置，同樣好的話挑同一側
 * @param {(mid:number[], cam:number[]) => boolean} open  這條視線有沒有被擋住
 * @param {(x:number, z:number) => number} ground         鏡頭底下的地面高度
 * @returns {number[]|null} state.viewCam 的六個數字
 */
export function frameTalk({ me, you, from, fov, aspect, open, ground }) {
  const dx = you.x - me.x, dz = you.z - me.z, gap = Math.hypot(dx, dz), base = Math.max(me.y, you.y);
  if (gap < 0.05) return null;
  const ux = dx / gap, uz = dz / gap, x = (me.x + you.x) / 2, z = (me.z + you.z) / 2, y = base + LOOK, want = aspect < 0.8 ? 40 : 54;   // 直式很窄，繞少一點，兩個人比較靠近
  const now = (from.x - me.x) * uz - (from.z - me.z) * ux >= 0 ? 1 : -1, wide = Math.tan(fov * RAD / 2) * aspect;
  let best = null, least = Infinity;
  for (const deg of ANGLES) for (const side of [now, -now]) {
    const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD) * side, vx = -ux * c + uz * s, vz = -uz * c - ux * s, cost = Math.abs(deg - want) / 40 + (side === now ? 0 : 0.4);
    if (cost >= least) continue;
    for (let d = NEAR; d <= FAR; d += STEP) {
      const cx = x + vx * d, cz = z + vz * d, cam = [cx, Math.max(base + 1.5, ground(cx, cz) + 0.8), cz];
      const at = look => [me, you].map(p => onScreen(cam, look, [p.x, p.y + HEAD, p.z], fov, aspect)), first = at([x, y, z]); if (!first[0] || !first[1]) continue;
      // 近的人偏得比較多，鏡頭往那邊轉一點，讓兩個人一左一右剛好置中（(-vz, vx) 是畫面的右邊）
      const pan = (first[0][0] + first[1][0]) / 2 * d * wide, look = [x + -vz * -pan, y, z + vx * -pan];
      const fits = at(look).every((q, i) => q && Math.abs(q[0]) + HALF / (q[2] * wide) < 0.93 && (onScreen(cam, look, [[me, you][i].x, [me, you][i].y + TOP, [me, you][i].z], fov, aspect)?.[1] ?? 9) < 0.66);
      if (!fits) continue;
      if (open(look, cam)) { best = [...cam, ...look]; least = cost; }
      break;   // 這個距離剛好放得下，再遠只會更容易被擋住
    }
  }
  return best;
}
