/**
 * 果夫樓、志希樓共用的立體細節（只加外觀）。牆面位置照 building-kit.js 的 greenRoofUHall()：
 * 長翼 x = SIDE*28（寬 6、長 35），兩支短翼 x = SIDE*21.5、z = -17.5 與 -47.5（長 19、寬 5），牆高 6.5，窗中心高 1.75 與 5.0。
 */
import * as THREE from 'three';
import { block, mk, toon } from '../render/kit.js';
import { FK, acUnit, detail, downpipe, ironGrille, roof, wall } from './facade-kit.js';

const BEAM = new THREE.BoxGeometry(1, 1, 1), X_AXIS = new THREE.Vector3(1, 0, 0);
const WALL = '#e5e1d6', TRIM = '#f1ede3', SILL = '#cfc9ba', GLASS = '#5f7584';

/** 斜的細長條（屋頂的斜脊） */
function beam(a, b, s, color) {
  const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), len = v.length();
  const m = mk(BEAM, toon(color), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, {});
  m.scale.set(len, s, s); m.quaternion.setFromUnitVectors(X_AXIS, v.normalize());
}

/** 屋頂：簷溝、四條斜脊、屋脊兩端收頭 */
function roofTrim(cx, cz, L, W, alongZ) {
  const at = (a, y, b) => alongZ ? [cx + b, y, cz + a] : [cx + a, y, cz + b];
  const hl = (L + 1.8) / 2, hw = (W + 1.8) / 2, r = (L - W) / 2;
  detail(() => {
    [-1, 1].forEach(q => { beam(at(-hl, 6.5, q * hw), at(hl, 6.5, q * hw), 0.16, SILL); beam(at(q * hl, 6.5, -hw), at(q * hl, 6.5, hw), 0.16, SILL); });
    [-1, 1].forEach(i => {
      [-1, 1].forEach(j => beam(at(i * hl, 6.56, j * hw), at(i * r, 9.14, 0), 0.22, '#46623f'));
      const [x, y, z] = at(i * r, 9.3, 0); block(x, y, z, 0.5, 0.36, 0.5, '#46623f', 0.03);
    });
  }, { on: 6.5 });
}

/** 山牆面：原本貼圖的窗被擠得很窄，蓋一片素牆，再做兩扇比例正常的窗 */
function gable(x, cz, facing) {
  const W = wall(x, cz, 5, 0, 6.5, facing);
  detail(() => {
    W.box(0, 3.55, 0.025, 4.7, 5.8, 0.05, WALL);
    W.box(0, 6.38, 0.16, 5.3, 0.24, 0.3, '#c9c3b2'); W.box(0, 3.28, 0.09, 5.05, 0.16, 0.14, '#d2ccbc');
    [-2.45, 2.45].forEach(u => W.box(u, 3.4, 0.12, 0.36, 6.2, 0.14, '#d9d3c4', true));
    [1.75, 5.0].forEach(y => [-1.05, 1.05].forEach(u => {
      W.box(u, y, 0.07, 1.2, 1.27, 0.04, GLASS);
      W.box(u, y + 0.76, 0.24, 1.48, 0.1, 0.4, TRIM, true); W.box(u, y - 0.7, 0.14, 1.36, 0.1, 0.22, SILL);
      W.box(u, y, 0.11, 0.07, 1.27, 0.05, TRIM); W.box(u, y + 0.2, 0.11, 1.2, 0.06, 0.05, TRIM);
      [-0.63, 0.63].forEach(d => W.box(u + d, y, 0.1, 0.07, 1.3, 0.1, TRIM));
    }));
  });
}

export function greenRoofUHallDetails(s) {
  const inner = s > 0 ? '-x' : '+x', outer = s > 0 ? '+x' : '-x';
  roofTrim(s * 28, -32.5, 35, 6, true);
  [-17.5, -47.5].forEach(z => {
    roofTrim(s * 21.5, z, 19, 5, false);
    gable(s * 12, z, inner);
    gable(s * 31, z, outer);
  });
  /* 長翼外側：少量冷氣和鐵窗、落水管（開間 = 35 / 11） */
  const W = wall(s * 31, -32.5, 35, 0, 6.5, outer), bay = 35 / 11, u = i => -17.5 + (i + 0.5) * bay;
  [[2, 0.72], [4, 3.95], [7, 0.72], [8, 3.95]].forEach(([i, y]) => acUnit(W, u(i), y, { w: 0.86, h: 0.56 }));
  [3, 6].forEach(i => ironGrille(W, u(i), 5.0, bay * 92 / 128, 1.26));
  [-3, 3].forEach(i => downpipe(W, i * bay + 0.34, 0.6, 6.4));
  /* 中央門廳：屋頂、門框門把、窗格、公佈欄、花盆 */
  roof({ x0: s > 0 ? 21.6 : -25.2, x1: s > 0 ? 25.2 : -21.6, z0: -35.2, z1: -28.8, y: 8.43, parapet: 0.35, t: 0.2, color: '#d6d2c8', coat: FK.coat, items: ['tank', 'vent', 'vent'] });
  const D = wall(s * 21.8, -32, 6, 0, 8.2, inner);
  detail(() => {
    [-1.25, 0, 1.25].forEach(v => D.box(v, 1.47, 0.08, 0.1, 2.95, 0.08, TRIM));
    D.box(0, 2.95, 0.08, 2.6, 0.1, 0.1, TRIM); D.box(0, 2.3, 0.06, 2.4, 0.07, 0.06, TRIM);
    [-0.18, 0.18].forEach(v => D.box(v, 1.35, 0.12, 0.05, 0.45, 0.05, FK.dark));
    [-1.9, -0.95, 0, 0.95, 1.9].forEach(v => D.box(v, 5.4, 0.08, 0.08, 1.6, 0.08, TRIM));
    D.box(0, 4.55, 0.14, 4.1, 0.1, 0.28, SILL); D.box(0, 6.27, 0.18, 4.1, 0.12, 0.36, TRIM, true);
    D.box(2.15, 1.7, 0.08, 1.25, 0.95, 0.08, '#8a6a42'); D.box(2.15, 1.7, 0.13, 1.1, 0.8, 0.03, '#f4f1e8');
    [[-0.28, '#5f9fc4'], [0.22, '#e8b13c']].forEach(([v, c]) => D.box(2.15 + v, 1.76, 0.155, 0.36, 0.5, 0.02, c));
    [-1.8, -2.5].forEach(v => { D.box(v, 0.22, 0.4, 0.44, 0.44, 0.44, '#a8786d', true); D.box(v, 0.62, 0.4, 0.5, 0.4, 0.5, FK.plant); });
    D.box(0, 0.05, 0.6, 3, 0.1, 1.1, SILL);
  });
}
