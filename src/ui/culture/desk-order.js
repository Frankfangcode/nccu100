/**
 * 桌上玩法的純邏輯：排順序、打散、配對、拼圖。沒有 DOM，測試在 scripts/culture-desk.test.mjs。
 *
 * 年代軸的回饋看「在不在對的格子」，不看相對順序：玩家是點兩張交換，看到打勾就知道那張不用再動。
 */

/** 已經在正確格子上的卡 */
export const placed = (order, answer) => order.filter((id, i) => id === answer[i]);
/** 從最早的開始看，第一個放錯的格子該放哪一張（拿來給線索）；全部放對時是 undefined */
export const wanted = (order, answer) => answer.find((id, i) => id !== order[i]);

/** 兩張交換 */
export const swapped = (order, a, b) => order.map(id => (id === a ? b : id === b ? a : id));
/** 把一張移到第 to 格，其他的順著讓開 */
export function movedTo(order, id, to) { const rest = order.filter(x => x !== id); rest.splice(Math.max(0, Math.min(rest.length, to)), 0, id); return rest; }

/** 固定的亂數：同一個 seed 每次都一樣，關掉重開不會換題目 */
export function dice(seed) { let n = [...String(seed)].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) | 0, 7); return () => { n = (Math.imul(n ^ (n >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0; return ((n ^ (n >>> 13)) >>> 0) / 4294967296; }; }
/** 打散：照 seed 洗牌，而且盡量沒有一張留在原來的位置（只有一張時沒辦法） */
export function scattered(list, seed) {
  const roll = dice(seed), out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const k = Math.floor(roll() * (i + 1)); [out[i], out[k]] = [out[k], out[i]]; }
  out.forEach((x, i) => { if (x !== list[i] || out.length < 2) return; const k = (i + 1) % out.length; [out[i], out[k]] = [out[k], out[i]]; });
  return out;
}
/** 配對的右邊要怎麼排：照作者寫的順序，但是不能一打開就有哪一張剛好在答案旁邊 */
export function facing(left, right, answer) {
  const bad = list => left.some((l, i) => list[i] === answer[l]); let out = [...right];
  for (let i = 0; i < right.length && bad(out); i++) out = [...out.slice(1), out[0]];
  return bad(out) ? scattered(right, left.join()) : out;
}

/**
 * 撕開的照片：cols × rows 塊，每塊是一圈 [x, y]（單位是格子，0～cols、0～rows）。
 * 相鄰兩塊用同一條撕邊，拼起來剛好密合；最外圈是直的。
 */
export function tornPieces(cols, rows, seed, bite = .075) {
  const roll = dice(seed), STEPS = 7, edge = new Map();
  const tear = (key, a, b) => {   // 從 a 到 b 的鋸齒；兩端固定
    if (!edge.has(key)) edge.set(key, Array.from({ length: STEPS - 1 }, (_, i) => { const t = (i + 1 + (roll() - .5) * .5) / STEPS, off = (roll() - .5) * 2 * bite; return a[1] === b[1] ? [a[0] + (b[0] - a[0]) * t, a[1] + off] : [a[0] + off, a[1] + (b[1] - a[1]) * t]; }));
    return edge.get(key);
  };
  const across = (x, y) => (y === 0 || y === rows ? [] : tear(`h${x},${y}`, [x, y], [x + 1, y])), down = (x, y) => (x === 0 || x === cols ? [] : tear(`v${x},${y}`, [x, y], [x, y + 1]));
  return Array.from({ length: cols * rows }, (_, i) => { const x = i % cols, y = Math.floor(i / cols); return [[x, y], ...across(x, y), [x + 1, y], ...down(x + 1, y), [x + 1, y + 1], ...across(x, y + 1).slice().reverse(), [x, y + 1], ...down(x, y).slice().reverse()]; });
}
