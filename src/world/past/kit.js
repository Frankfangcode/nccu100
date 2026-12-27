/**
 * 蓋「以前的樣子」用的工具。跟 render/kit.js 同一套材質、描邊、顏色，只是蓋出來的東西都放進這個場景的群組，不會加到校園。
 *
 *   box(x, y, z, 寬, 高, 深, 顏色, 描邊)     方塊，座標是中心
 *   cyl(x, y, z, 下半徑, 上半徑, 高, 顏色, 描邊, 分段)   圓柱、圓錐，座標是中心
 *   ball(x, y, z, 半徑或 [x,y,z], 顏色, 描邊)
 *   roof(x, y, z, 長, 寬, 高, 顏色, 描邊)    兩斜屋頂，脊沿 x；y 是屋簷高度
 *   ground(寬, 深, 顏色, x, y, z)            平的地面
 *   strip([[x, z], …], 半寬, 顏色, y, 名字)   順著線鋪的路、河；給了名字就不合併，可以 setDrawRange 慢慢長出來
 *   tree(x, z, 大小)、bush(x, z, 大小)       跟校園同一種樹
 *   sign(文字, x, y, z, 寬, 高, { 直書, 底色, 字色, 轉 })   有字的牌子
 *   group(x, y, z, 轉, fn)                   裡面的東西一起搬、一起轉
 * 還可以直接用 THREE、toon、basic、canvasTex、hText、vText、mk、block（要給 parent: kit.root）。
 *
 * 顏色照 docs/art-style.md 的色票寫就好。草地、紅磚、柏油、樹葉會自動換成校園現在真的在用的顏色（規範裡的是舊版，比較亮），
 * 很亮的牆和路面會往下壓一點：太陽加天光大約是 2.2 倍，太亮的底色會整片變白，看不出明暗。所以不用自己調暗。
 */
import * as THREE from 'three';
import * as K from '../../render/kit.js';
import { colliders } from '../../core/collision.js';
import { scene } from '../../core/engine.js';
import { FOLIAGE, tree as campusTree } from '../vegetation.js';

/** 美術規範的舊色票 → 校園現在用的顏色（terrain/ground.js、vegetation.js） */
const NOW = { '#86c35a': '#728944', '#6fae5c': '#6d8f45', '#c77563': '#aa6b56', '#b9644f': '#9c5446', '#5b6270': '#444d58', '#4c9a47': '#46795a', '#5cb150': '#669350', '#6bc35b': '#88a958' };
const KNEE = 0.42, tones = {}, probe = new THREE.Color();
/** 把色碼換成場景裡用的顏色；深色和中間色原封不動 */
export function tone(c) {
  if (typeof c !== 'string') return c; const key = c.toLowerCase(); if (tones[key]) return tones[key];
  probe.set(NOW[key] || key); const top = Math.max(probe.r, probe.g, probe.b); if (top > KNEE) probe.multiplyScalar((KNEE + (top - KNEE) * 0.34) / top);
  return (tones[key] = `#${probe.getHexString()}`);
}

/** 校園的樹會加進校園場景並登記碰撞：種一棵在很遠的地方，拆下來當樣本，之後都用複製的 */
let sample = null;
function treeSample() {
  if (sample) return sample; const n = scene.children.length, c = colliders.length, f = FOLIAGE.length;
  campusTree(900, 900, 1); const [g] = scene.children.splice(n); colliders.splice(c); FOLIAGE.splice(f); g.removeFromParent(); g.position.set(0, 0, 0); g.rotation.y = 0; return (sample = g);
}
export function makeKit(root) {
  const own = [], kept = new Set(), keep = x => { kept.add(x); return x; }; let parent = root;
  const mine = g => { g.userData.own = true; own.push(g); return g; }, mat = c => (typeof c === 'string' ? K.toon(tone(c)) : c), put = (geo, c, x, y, z, out) => K.mk(geo, mat(c), x, y, z, { parent, out });
  const kit = {
    THREE, ...K, root, tone, toon: (c, extra) => K.toon(tone(c), extra),
    // 畫布貼圖和平面材質每次都是新的，場景收掉時一起放掉
    canvasTex: (...a) => keep(K.canvasTex(...a)), hText: (...a) => keep(K.hText(...a)), vText: (...a) => keep(K.vText(...a)), basic: o => keep(K.basic(o)),
    box: (x, y, z, sx, sy, sz, c, out = 0.03) => K.block(x, y, z, sx, sy, sz, mat(c), out, parent),
    cyl: (x, y, z, r0, r1, h, c, out = 0.02, seg = 14) => put(mine(new THREE.CylinderGeometry(r1, r0, h, seg)), c, x, y, z, out),
    ball(x, y, z, r, c, out = 0.03) { const s = Array.isArray(r) ? r : [r, r, r], m = put(mine(new THREE.SphereGeometry(1, 14, 10)), c, x, y, z); m.scale.set(...s); if (out) { const o = K.outline(m, 0); o.scale.set(1 + out / s[0], 1 + out / s[1], 1 + out / s[2]); } return m; },
    roof(x, y, z, l, w, h, c, out = 0.04) { const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [0, h]].map(p => new THREE.Vector2(...p))), g = mine(new THREE.ExtrudeGeometry(s, { depth: l, bevelEnabled: false })); g.translate(0, 0, -l / 2); g.rotateY(Math.PI / 2); g.computeBoundingBox(); return put(g, c, x, y, z, out); },
    ground(w, d, c, x = 0, y = 0, z = 0) { const m = put(mine(new THREE.PlaneGeometry(w, d)), c, x, y, z); m.rotation.x = -Math.PI / 2; m.castShadow = false; return m; },
    strip(pts, half, c, y = 0.02, name = '') {
      const v = [], n = pts.length, side = i => { const [a, b] = pts[Math.max(0, i - 1)], [p, q] = pts[Math.min(n - 1, i + 1)], l = Math.hypot(p - a, q - b) || 1, k = typeof half === 'function' ? half(i / (n - 1)) : half; return [-(q - b) / l * k, (p - a) / l * k]; };
      for (let i = 0; i < n - 1; i++) { const [a, b] = pts[i], [p, q] = pts[i + 1], [ax, az] = side(i), [px, pz] = side(i + 1); v.push(a - ax, y, b - az, a + ax, y, b + az, p + px, y, q + pz, a - ax, y, b - az, p + px, y, q + pz, p - px, y, q - pz); }
      const g = mine(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) [a[i + 3 + k], a[i + 6 + k]] = [a[i + 6 + k], a[i + 3 + k]]; g.computeVertexNormals(); }
      const m = put(g, c, 0, 0, 0); m.castShadow = false; m.name = name; return m;
    },
    tree(x, z, s = 1, y = 0) { const g = treeSample().clone(); g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.y = x * 0.7 + z * 1.3; parent.add(g); return g; },
    bush: (x, z, s = 1, c = '#5cb150', y = 0) => kit.ball(x, y + s * 0.35, z, [s * 0.7, s * 0.5, s * 0.6], c, 0.04),
    sign(text, x, y, z, w, h, { down = false, back = '#fbf8f0', ink = '#2a2c4a', turn = 0, font = '"Noto Serif TC","Songti TC",serif', frame = true } = {}) {
      const px = 256, W = down ? Math.round(px * w / h) : px, H = down ? px : Math.round(px * h / w), size = down ? Math.min(W * 0.78, H / [...text].length * 0.9) : Math.min(H * 0.74, W / [...text].length * 0.92);
      const tex = kit.canvasTex(W, H, g => { g.fillStyle = back; g.fillRect(0, 0, W, H); g.fillStyle = ink; g.font = `900 ${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const cs = [...text]; cs.forEach((c, i) => (down ? g.fillText(c, W / 2, H * (i + 0.5) / cs.length) : g.fillText(c, W * (i + 0.5) / cs.length, H / 2))); });
      const m = new THREE.Mesh(mine(new THREE.PlaneGeometry(w, h)), kit.basic({ map: tex })); m.position.set(x + Math.sin(turn) * 0.045, y, z + Math.cos(turn) * 0.045); m.rotation.y = turn; m.name = `sign-${text}`; parent.add(m);
      if (frame) { const b = K.block(x, y, z, w + 0.1, h + 0.1, 0.07, K.toon('#8a6a42'), 0.02, parent); b.rotation.y = turn; } return m;
    },
    group(x, y, z, turn, fn) { const g = new THREE.Group(), was = parent; g.position.set(x, y, z); g.rotation.y = turn || 0; was.add(g); parent = g; try { fn(); } finally { parent = was; } return g; },
    /** 這個材質是不是這個場景自己的 */
    mine: m => !!m && !Array.isArray(m) && (kept.has(m) || kept.has(m.map)),
    dispose() { own.forEach(g => g.dispose()); kept.forEach(x => x.dispose()); },
  };
  return kit;
}
