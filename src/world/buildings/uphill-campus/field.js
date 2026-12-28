/**
 * 斜坡與草丘的三角形地面：畫面上的網格和地面高度查詢用同一批三角形，站的地方就是看到的地方。
 * 純資料，不碰引擎，可在 Node 測試。
 */
const CELL = 5;

export class MeshField {
  constructor() { this.tris = []; this.buckets = new Map(); }

  /** 加一個三角形，頂點是 [x, 高度, z]；自動排成朝上的順序，太細的略過。 */
  tri(a, b, c) {
    const area = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-6) return;
    const t = area > 0 ? [a, c, b] : [a, b, c], i = this.tris.push(t) - 1;
    const xs = t.map(p => p[0]), zs = t.map(p => p[2]);
    for (let u = Math.floor(Math.min(...xs) / CELL); u <= Math.floor(Math.max(...xs) / CELL); u++) {
      for (let v = Math.floor(Math.min(...zs) / CELL); v <= Math.floor(Math.max(...zs) / CELL); v++) {
        const key = u * 4096 + v, list = this.buckets.get(key);
        if (list) list.push(i); else this.buckets.set(key, [i]);
      }
    }
  }

  /** 加一個四邊形（a、b、c、d 繞一圈）。 */
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }

  /** 兩排頂點之間鋪滿四邊形；兩排長度要一樣。 */
  strip(rows) {
    for (let i = 1; i < rows.length; i++) for (let j = 1; j < rows[i].length; j++) this.quad(rows[i - 1][j - 1], rows[i][j - 1], rows[i][j], rows[i - 1][j]);
  }

  /** 範圍內回傳地面高度，範圍外回傳 null。 */
  at(x, z) {
    const list = this.buckets.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL));
    if (!list) return null;
    for (const i of list) {
      const [a, b, c] = this.tris[i], x1 = b[0] - a[0], z1 = b[2] - a[2], x2 = c[0] - a[0], z2 = c[2] - a[2];
      const det = x1 * z2 - z1 * x2, px = x - a[0], pz = z - a[2];
      const u = (px * z2 - pz * x2) / det, v = (x1 * pz - z1 * px) / det;
      if (u >= -1e-9 && v >= -1e-9 && u + v <= 1 + 1e-9) return a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v;
    }
    return null;
  }
}
