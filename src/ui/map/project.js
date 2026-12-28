/**
 * 公尺和地圖像素互換。一張圖的換算只有幾個數字（shots.json，拍照時由鏡頭算出來）：
 *   左右 = x[0] × 遊戲的 x + x[1]；上下 = z[0] × 遊戲的 z + z[1] + y × 高度
 * 山上比較高的地方在圖上會往上偏，所以有第三項；小地圖是正上方看的比例，沒有這一項。
 *
 * 純計算，可以在 Node 測試（scripts/campus-map.test.mjs）。
 */
export const toX = (m, x) => m.x[0] * x + m.x[1];
export const toY = (m, z, y = 0) => m.z[0] * z + m.z[1] + (m.y || 0) * y;
/** 遊戲裡的方向（dx, dz）畫在圖上是幾度（弧度，0 朝右、順時針） */
export const toAngle = (m, dx, dz) => Math.atan2(m.z[0] * dz, m.x[0] * dx);

/** 圖上的一點是遊戲裡的哪裡。height(x, z) 是地面高度；沿著視線從高處往下找，先碰到的山坡才是看到的那一面 */
export function toWorld(m, px, py, height = null) {
  const x = (px - m.x[1]) / m.x[0], at = y => (py - m.z[1] - (m.y || 0) * y) / m.z[0];
  if (!height || !m.y) return { x, z: at(0) };
  let y = 60; for (; y > -12 && height(x, at(y)) < y; y -= 1);
  for (let step = 0.5; step > 0.02; step /= 2) y += height(x, at(y + step)) >= y + step ? step : 0;   // 再對分，誤差幾公分
  return { x, z: at(y) };
}

/** 小地圖：以玩家為中心、半徑 r 公尺的方框，在縮小圖上的 [左, 上, 寬, 高] */
export function crop(mini, x, z, r) {
  const w = Math.abs(mini.x[0]) * r * 2, h = Math.abs(mini.z[0]) * r * 2; return [toX(mini, x) - w / 2, toY(mini, z) - h / 2, w, h];
}
/** 小地圖上的標記：在圓圈裡就畫在原位，超出去就貼在邊緣指方向。回傳 { x, y, out, angle }，x、y 是離圓心幾像素 */
export function pinOn(mini, me, spot, r, edge, out = {}) {
  const k = edge / r, dx = Math.sign(mini.x[0]) * (spot.x - me.x) * k, dy = Math.sign(mini.z[0]) * (spot.z - me.z) * k, d = Math.hypot(dx, dy), far = d > edge;
  out.x = far ? dx / d * edge : dx; out.y = far ? dy / d * edge : dy; out.out = far; out.angle = Math.atan2(dy, dx); return out;
}
