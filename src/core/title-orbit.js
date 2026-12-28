// 延用原本的校園環視路線。每 30° 設一個高度，從正門往東繞一圈。
// 行政大樓、商學院與研究大樓前先爬升，開闊處再下降。建築改建後以
// scripts/title-clearance-smoke.mjs 檢查淨空，首頁不用掃描模型。
const heights = [42, 27, 33, 40, 39, 37, 29, 28, 40, 47, 47, 53];
const speed = 0.07;
export const orbitSeconds = 2 * Math.PI / speed;

export function setTitleCamera(camera, seconds) {
  const angle = (seconds * speed + 0.6) % (2 * Math.PI);
  const n = heights.length, phase = angle * n / (2 * Math.PI);
  const i = Math.floor(phase), u = phase - i;
  // 循環 Catmull-Rom 插值，首尾的高度和升降速度都連續。
  const a = heights[(i + n - 1) % n], b = heights[i];
  const c = heights[(i + 1) % n], d = heights[(i + 2) % n];
  const y = b + u * 0.5 * (c - a + u * (2*a - 5*b + 4*c - d + u * (3*(b-c) + d - a)));
  camera.position.set(Math.sin(angle) * 58, y, -38 + Math.cos(angle) * 58);
  camera.lookAt(0, y * 0.54 - 5, -48);
}

// 只節流標題背景的 3D 重繪。時間仍按可見秒數前進，選單與遊戲更新不降頻。
export function createTitleOrbit(mobile) {
  const period = 1 / (mobile ? 15 : 24);
  let time = 0, next = 0, drew = false;
  return {
    get time() { return time; },
    tick(dt, paused) {
      if (paused || dt === null) {
        drew = false;
        return false;
      }
      time += Math.min(dt, 0.1);
      // 慢速顯卡在長幀之後先留一段時間處理點擊，避免連續補畫。
      if (drew && dt > 0.1) next = time + Math.min(dt, 0.5);
      drew = time + 1e-6 >= next;
      if (drew) next = Math.max(next, time - period / 2) + period;
      return drew;
    },
  };
}
