/**
 * 噴水池兩側的綠瓦翼樓。保留原本三段平面和碰撞，入口由各館自己建造。
 */
import * as THREE from 'three';
import { GRAD, basic, block, canvasTex, mk, plane } from '../render/kit.js';
import { boxC } from '../core/collision.js';
import { hipRoof, nameSign } from './building-kit.js';
import { facadeTrim } from './exterior-materials.js';

// 畫在玻璃上的樹影，左右兩片葉冠分開取景，無須環境相機。
function reflection(g, w, h, seed) {
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#354554');
  sky.addColorStop(.38, '#7999a5');
  sky.addColorStop(.63, '#b4c4bd');
  sky.addColorStop(.66, '#617d79');
  sky.addColorStop(1, '#293e43');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 12; i++) {
    g.fillStyle = Math.cos(seed + i * 7) > 0 ? '#2b343f52' : '#fee8b826';
    g.fillRect(i * w / 12, 0, w / 12, h);
  }
  // 對側簷口在樹梢後方。下緣保留一小段窗的倒影。
  g.fillStyle = '#374845b0'; g.fillRect(0, .59 * h, w, .09 * h);
  for (let i = 0; i < 16; i++) {
    g.fillStyle = '#182f3680'; g.fillRect(i * w / 16, .71 * h, .046 * w, .25 * h);
  }
  for (const side of [-1, 1]) {
    if (w < 200 && (seed === 0 || side * Math.sin(seed) < 0)) continue;
    g.save();
    if (w < 200) g.globalAlpha = .75;
    g.translate(w * (.5 + side * (.38 + .06 * Math.sin(seed + side))), h * (.38 + .21 * Math.sin(seed - side)));
    g.scale(-side * h / 192, h / 192);
    g.fillStyle = '#223b3bc7';
    g.fillRect(-4, 0, 8, 192);
    for (let j = 0; j < 7; j++) {
      g.save(); g.rotate((j - 3) * .64 - .6);
      const len = 71 + 30 * Math.sin(j + seed);
      g.beginPath(); g.moveTo(0, 0);
      g.quadraticCurveTo(len / 2, -43, len, 16);
      for (let i = 12; i > 0; i--) {
        const t = i / 13, y = 16 * t * t - 86 * t * (1 - t);
        g.lineTo(len * t, y + 2);
        g.lineTo(len * t - 2, y + 4 + 14 * Math.sin(t * Math.PI));
      }
      g.fill(); g.restore();
    }
    g.restore();
  }
  g.fillStyle = '#1f2b4155'; g.fillRect(0, 0, w, h * .11);
  g.restore();
}

const tile = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#58765b'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 8) {
    g.fillStyle = '#304b43'; g.fillRect(x, 0, 2, h);
    g.fillStyle = '#97ab75'; g.fillRect(x + 2, 0, 2, h);
  }
  for (let y = 0; y < h; y += 16) {
    g.fillStyle = '#324839'; g.fillRect(0, y, w, 2);
    g.fillStyle = '#a4b086'; g.fillRect(0, y + 2, w, 1);
  }
}, [1, 1]);
const roof = new THREE.MeshToonMaterial({ map: tile, gradientMap: GRAD, side: THREE.DoubleSide });

// 三個開間一循環。錯縫灰磚、白鋁格窗、窗簾和瓦簷投影。
const masonry = canvasTex(768, 512, g => {
  for (let floor = 0; floor < 2; floor++) for (let bay = 0; bay < 3; bay++) {
    g.save(); g.translate(256 * bay, 256 * floor);
    g.beginPath(); g.rect(0, 0, 256, 256); g.clip();
    g.fillStyle = '#999890'; g.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 24; row++) {
      for (let i = 0; i < 12; i++) {
        const index = Math.floor(2 + 1.95 * Math.cos(i * 7 + row * 4 + bay));
        g.fillStyle = ['#b2b2a9', '#bdbcb5', '#c5c2b9', '#babbb5'][index];
        g.fillRect(i * 24 - row % 2 * 12, row * 11, 23, 10);
      }
    }
    g.fillStyle = '#77756e'; g.fillRect(23, 41, 210, 156);
    g.fillStyle = '#2d343a'; g.fillRect(28, 46, 200, 148);
    g.save(); g.translate(34, 52); reflection(g, 188, 136, bay * 2.4 + floor * 3.35); g.restore();
    g.fillStyle = '#f7efd94d'; g.fillRect(34, 52, 42 + ((bay + floor) % 3) * 47, 133);
    g.fillStyle = '#e8e7da';
    for (let i = 0; i <= 4; i++) g.fillRect(32 + i * 47, 50, 4, 140);
    for (const y of [50, 87, 145, 186]) g.fillRect(32, y, 192, 4);
    g.fillStyle = '#37373358'; g.fillRect(19, 200, 219, 13);
    g.fillRect(0, 0, 256, 26);
    g.restore();
  }
}, [1, 1]);
const brick = new THREE.MeshToonMaterial({ map: masonry, gradientMap: GRAD });

function wing(cx, cz, L, W, alongZ, s) {
  const sx = alongZ ? W : L, sz = alongZ ? L : W;
  const wall = new THREE.BoxGeometry(sx, 6.5, sz);
  const uv = wall.attributes.uv;
  for (const group of wall.groups) {
    const count = Math.round((group.materialIndex < 2 ? sz : sx) / 3.2);
    for (let k = 0; k < 4; k++) {
      const i = group.materialIndex * 4 + k;
      uv.setX(i, uv.getX(i) * count / 3);
    }
  }
  mk(wall, brick, cx, 3.25, cz, { out: .042 });
  facadeTrim(trim => {
    trim(cx, .26, cz, sx + .1, .52, sz + .1, '#8f8a80');
    for (const y of [3.21, 6.34]) trim(cx, y, cz, sx + .42, .18, sz + .42, '#ada999');
    trim(cx, 6.51, cz, sx + 1.8, .13, sz + 1.8, '#344a41');
    trim(cx, 6.42, cz, sx + 1.71, .09, sz + 1.71, '#cbc2af');
    for (const ix of [-1, 1]) for (const iz of [-1, 1]) {
      trim(cx + ix * (sx / 2 - .056), 3.21, cz + iz * (sz / 2 - .056), .36, 6.37, .36, '#b9b3a0');
    }
    // 僅向內院的面加立體窗台、窗楣、椽尾及一列瓦當。
    const inward = alongZ ? -s : Math.sign(-32 - cz);
    function detail(u, y, d, w, h, depth, color) {
      const v = (W / 2 + d) * inward;
      if (alongZ) trim(cx + v, y, cz + u, depth, h, w, color);
      else trim(cx + u, y, cz + v, w, h, depth, color);
    }
    const n = Math.round(L / 3.2), bay = L / n;
    for (let i = 0; i < n; i++) {
      const u = (i + .5) * bay - L / 2;
      if (alongZ ? Math.abs(u) < 2 || Math.abs(u) > 12 : u * s > 3.5) continue;
      for (const y of [0, 3.25]) {
        detail(u, y + .74, .072, bay * .87, .095, .22, '#cbc2af');
        detail(u, y + 2.76, .044, bay * .84, .088, .16, '#ada999');
        for (const sign of [-1, 1]) detail(u + sign * bay * .391, y + 1.73, .034, .074, 1.94, .085, '#cbc2af');
      }
    }
    for (let i = 0; i < n * 8; i++) {
      const u = (i + .5) * bay / 8 - L / 2;
      if (alongZ ? Math.abs(u) < 2.5 || Math.abs(u) > 12.8 : u * s > 3.5) continue;
      detail(u, 6.57, .86, .16, .14, .22, '#66855a');
      if (i % 2) detail(u, 6.28, .4, .115, .2, .78, '#ada999');
    }
    trim(cx, 9.12, cz, alongZ ? .3 : L - W, .22, alongZ ? L - W : .3, '#46623f');
  });
  const geo = hipRoof(L + 1.8, W + 1.8, 2.6);
  const p = geo.attributes.position, coords = [];
  for (let i = 0; i < p.count; i++) coords.push(p.getX(i) / 3, p.getZ(i) / 3);
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(coords, 2));
  const r = mk(geo, roof, cx, 6.5, cz, { out: .06 });
  if (alongZ) r.rotation.y = Math.PI / 2;
  boxC(cx - sx / 2, cx + sx / 2, cz - sz / 2, cz + sz / 2);
}

// u 沿正面向右，d 從原碰撞線朝室內，兩館面對面，外側文字均由右至左讀。
function portal(s, design) {
  const { name, stone, cap, bays, piers, divisions, sill, head, top, lobby } = design;
  const at = d => s * (21.8 + d);
  const sheet = (u, y, d, w, h, mat) =>
    plane(w, h, mat, at(d), y, -32 + s * u, 0, -s * Math.PI / 2);
  const metal = '#e0dfd4', dark = '#343d40';
  const glass = basic({ map: canvasTex(512, 256, (g, w, h) => reflection(g, w, h, s)) });
  const lower = basic({ map: canvasTex(512, 192, (g, w, h) => {
    reflection(g, w, h, -s * 2.3);
    g.fillStyle = '#23333365'; g.fillRect(0, 0, w, h);
  }) });
  const aggregate = new THREE.MeshToonMaterial({ gradientMap: GRAD, map: canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = stone; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3800; i++) {
      g.fillStyle = i % 3 ? '#463a3221' : '#fffae859';
      g.fillRect((i * 317) % w, (Math.sin(i * 53) * 19939 + 20000) % h, 1, 1);
    }
  }, [3, 1]) });
  const gl = head - sill, mid = (head + sill) / 2;
  facadeTrim(trim => {
    const solid = (u, y, d, w, h, depth, mat, out) =>
      trim(at(d), y, -32 + s * u, depth, h, w, mat, out);
    solid(0, top / 2, 2.48, 6, top, 1.44, stone, .036);
    solid(0, .048, .86, 5.92, .096, 1.75, '#ada999');
    for (const sign of [-1, 1]) {
      solid(sign * 2.83, top / 2, .88, .34, top, 1.76, aggregate, .021);
      solid(sign * 2.84, .21, .88, .35, .42, 1.78, '#8f8a80');
    }
    solid(0, top - .145, 1.56, 6.08, .29, 3.36, cap, .025);
    solid(0, (top + head) / 2, 1.05, 5.36, top - head, 1.72, aggregate);
    solid(0, (sill + 2.88) / 2, .98, 5.36, sill - 2.88, 1.64, aggregate);
    solid(0, 2.95, .93, 5.44, .14, 1.68, cap);
    solid(0, 2.84, .96, 5.34, .08, 1.66, '#665f55');
    solid(0, mid, 1.13, 5.34, gl, 1.28, dark);
    solid(0, sill, .16, 5.39, .085, .31, cap);
    let x = -2.67;
    for (let i = 0; i < bays.length; i++) {
      const w = bays[i];
      if (i) solid(x, mid, .22, piers, gl + .07, .32, aggregate);
      for (let j = 0; j <= divisions[i]; j++) {
        const u = x + w * j / divisions[i];
        // 果夫樓下排氣窗較密。志希樓每扇為三列。
        const vent = s > 0 && j % 2;
        solid(u, vent ? sill + .33 : mid, .25, .042, vent ? .66 : gl, .093, metal);
      }
      x += w;
    }
    for (const y of [sill + .045, sill + .66, mid + .1, head - .52, head - .035]) {
      solid(0, y, .224, 5.34, .053, .083, metal);
    }
    lobby({ solid, sheet, metal, dark, stone, glass: lower });
  });
  if (s < 0) sheet(0, 1.49, 1.474, 3.46, 2.33, lower);
  sheet(0, mid, .313, 5.34, gl, glass);
  [...name].forEach((c, i) => nameSign(c, at(.16), (head + top) / 2 - .11, -32 + s * (1 - i) * 1.16,
    s > 0 ? '-x' : '+x', { w: .69, h: .68, color: s > 0 ? '#252939' : '#664c39' }));
}

export function courtyard(s, design) {
  wing(s * 28, -32.5, 35, 6, true, s);
  wing(s * 21.5, -17.5, 19, 5, false, s);
  wing(s * 21.5, -47.5, 19, 5, false, s);
  portal(s, design);
  boxC(s > 0 ? 21.8 : -25, s > 0 ? 25 : -21.8, -35, -29);
  for (const z of [-25.5, -38.5]) {
    block(s * 13.4, .45, z, 1, .9, 6, '#416a43', .04);
    boxC(s * 13.4 - .5, s * 13.4 + .5, z - 3, z + 3);
  }
}
