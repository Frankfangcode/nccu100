/**
 * 學思樓，保留遊戲原有 14 × 12 公尺範圍與八德道原有步行線。
 * 參考政大校史 Wiki「學思樓」側面、正門及二樓天橋。遊戲對街沒有逸仙樓，
 * 因此只做本棟的二樓露台，不把通往另一棟的橋架到商學院。
 */
import * as THREE from 'three';
import { SPH, basic, block, canvasTex, flat, mk, plane, toon } from '../../../render/kit.js';
import { boxC, circC } from '../../../core/collision.js';
import { defineBuilding } from '../../registry.js';
import { faceBox, nameSign, windowWall } from '../../building-kit.js';
import { asPrefab } from '../../prefabs/index.js';
import { tree } from '../../vegetation.js';

const POST = new THREE.CylinderGeometry(.19, .19, 3.08, 12);
const X = -62, Z = -2, W = 14, D = 12;
const X0 = X - W / 2, X1 = X + W / 2, ZF = Z - D / 2, ZB = Z + D / 2;
const GF = 3.6, FL = 3.2, TOP = GF + FL * 3, COURT = ZF + 5.4;
const CLAY = '#ad805c', LINEN = '#f2ebdb', IVORY = '#e0d6bf', STONE = '#aa9078';
const METAL = '#958c78', GREEN = '#486d70', DARK = '#33494b';

// 兩翼各三道直窗。翼端與走廊都在牆內留暗邊，細長的白色遮陽片出牆。
function upperStoreys() {
  const side = windowWall({ style: 'strip', wall: CLAY, glass: '#93b6ad', frame: LINEN, sill: CLAY }, 4, 3);
  const back = windowWall({ style: 'grid', wall: CLAY, glass: '#90aead', frame: LINEN, sill: CLAY }, 5, 3);
  faceBox(X0 + 4, X1 - 4, GF, TOP, COURT, ZB, CLAY, { pz: back }, .043);
  for (const s of [-1, 1]) {
    const x = X + s * 5;
    faceBox(x - 2, x + 2, GF, TOP + .72, ZF, ZB, CLAY, { px: side, nx: side, pz: side }, .044);
  }
  asPrefab(() => {
    for (const s of [-1, 1]) {
      const x = X + s * 5;
      block(x, TOP + .76, Z, 4.08, .09, D + .08, STONE);
      for (let i = -1.5; i <= 1.5; i++) {
        block(x + i * .87, 8.42, ZF - .22, .105, 9.24, .48, LINEN);
      }
      for (let k = 0; k < 3; k++) {
        const y = GF + FL * k + 1.75;
        block(x, y, ZF - .025, 2.64, 1.99, .09, DARK);
        for (let j = -1; j <= 1; j++) {
          const tint = [GREEN, '#6d9692', '#81aaa3'][(j + k + s + 3) % 3];
          block(x + j * .87, y - .19, ZF - .088, .79, 1.48, .05, tint);
        }
        block(x, y + .29, ZF - .121, 2.64, .09, .055, '#95b1a1');
        block(x, y - .64, ZF - .121, 2.64, .06, .054, GREEN);
        block(x, y + .54, ZF - .139, 2.71, .065, .13, LINEN);
        block(x, y - .97, ZF - .14, 2.72, .095, .25, IVORY);
      }
      // 二樓庭院兩側的冷氣機格柵與木條長椅。
      const edge = X + s * 2.71;
      for (const y of [6.1, 9.32]) {
        block(edge, y, COURT - 1.3, .59, .77, 1.36, METAL);
        for (let i = -2; i <= 2; i++) block(edge - s * .31, y + i * .14, COURT - 1.3, .055, .06, 1.38, IVORY);
      }
      block(X + s * 2.24, GF + .31, ZF + 2.51, 1.38, .62, 4.4, IVORY, .025);
      block(X + s * 2.29, GF + .76, ZF + 2.51, 1.16, .32, 4.1, '#637a48');
      // 花池用共用小灌木造型，二樓不另登記地面樹木碰撞。
      for (let i = 0; i < 7; i++) {
        const r = .34 + .1 * Math.cos(i * 2 + s);
        const shrub = mk(SPH, toon(i % 2 ? '#637a48' : '#839657'),
          X + s * (2.17 + .12 * Math.sin(i)), GF + .91, ZF + .89 + i * .54);
        shrub.scale.set(.56, r, .49);
      }
      for (let i = 0; i < 3; i++) block(X + s * 1.32, GF + .43, ZF + 1 + 1.4 * i, .49, .13, 1.21, '#925c3d');
    }
    // 後棟上層帶窗、中間兩層開放走廊與中央直柵。
    block(X, TOP + .04, (COURT + ZB) / 2, 6, .08, ZB - COURT, STONE);
    block(X, TOP - 1.48, COURT - .05, 6, 1.69, .12, '#6d9692');
    for (let i = -5; i <= 5; i++) block(X + i * .56, TOP - 1.5, COURT - .19, .062, 1.94, .29, LINEN);
    block(X, TOP - 1.86, COURT - .14, 6, .062, .12, LINEN);
    for (const y of [GF, GF + FL]) {
      block(X, y + 1.36, COURT - .06, 6, 2.72, .16, GREEN);
      block(X, y + .38, COURT - .53, 6, .76, .16, IVORY);
      block(X, y + 1.01, COURT - .53, 6, .056, .08, LINEN);
      block(X, y + 2.96, COURT - .27, 6, .48, .58, LINEN);
    }
    for (let i = -4; i <= 4; i++) block(X + i * .168, GF + 3.2, COURT - .79, .081, 6.4, .38, IVORY);
  });
}

function vestibule() {
  // 以原本的實牆界線當第一階。台階、側坡與平台位在原本不可穿越的範圍。
  const rear = ZF + 2.6;
  block(X, GF / 2, (rear + ZB) / 2, W, GF, ZB - rear, IVORY, .04);
  block(X, GF - .15, ZF + .25, 6.35, .3, 4.9, IVORY, .025);
  block(X, 3.17, ZF - 2.5, 6.37, .66, .68, LINEN, .036);
  for (const dx of [-2.9, 2.9]) {
    mk(POST, toon(LINEN), X + dx, 1.54, ZF - 2.6, { out: .022 });
    circC(X + dx, ZF - 2.6, .2);
  }
  // 內凹處白字、暗紅英文字及木面下緣，與路口翼牆上的獨立小字分開。
  const panel = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#526562'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#8f9f91'; g.fillRect(0, 134, w, 37);
    g.textAlign = 'center'; g.fillStyle = '#fff5db'; g.font = 'bold 88px "Noto Serif TC",serif';
    [...'學思樓'].forEach((c, i) => g.fillText(c, 90 + 166 * i, 117));
    g.fillStyle = '#701f1c'; g.font = 'bold 24px Arial, sans-serif';
    g.fillText('SYUE SIH BUILDING', 256, 159);
  });
  plane(2.56, 1.32, basic({ map: panel }), X, 2.06, rear - .13, 0, Math.PI);
  nameSign('學思樓', X - 5.9, 3.24, ZF - .1, '-z', { w: 1.94, h: .45, color: '#704938' });
  asPrefab(() => {
    block(X, 1.76, rear - .05, 3.28, 3.2, .11, DARK);
    block(X, 1.14, rear - .18, 2.71, .52, .23, '#925c3d');
    block(X, 3.32, ZF + 1.2, 3.91, .18, 2.82, METAL);
    for (const s of [-1, 1]) {
      const x = X + s * 4.6;
      if (s > 0) block(x, 1.8, ZF + 1.3, 4.8, 3.6, 2.6, LINEN, .04);
      else {
        // 坡頂轉入右邊的側廊，牆後的通道與正門平台齊平。
        block(X - 5.62, 1.8, ZF + 1.3, 2.76, 3.6, 2.6, LINEN, .04);
        block(X - 3.18, 3.13, ZF + 1.3, 2.12, .94, 2.6, LINEN, .03);
        block(X - 3.22, .31, ZF + 1.3, 2.26, .62, 2.6, STONE);
        block(X - 3.22, 1.61, ZF + 2.56, 2.26, 2.6, .12, DARK);
      }
      block(x, .44, ZF + 1.96, 4.8, .88, 1.29, STONE);
      block(x + s * 1.02, 1.96, ZF - .04, 2.49, 1.85, .09, GREEN);
      for (let i = -1; i <= 1; i++) block(x + s * 1.02 + i * .66, 1.96, ZF - .11, .054, 1.86, .12, LINEN);
      block(x + s * 1.02, 1.21, ZF - .11, 2.49, .19, .125, DARK);
      block(x + s * 1.02, 2.17, ZF - .092, 2.49, .17, .076, '#95b1a1');
      block(x + s * 1.02, 2.28, ZF - .11, 2.49, .06, .12, LINEN);
      block(X + s * 2.05, 2.08, ZF + .46, .32, 2.56, .94, IVORY);
      block(X + s * 2.05, 1.92, ZF + .05, .33, 2.95, .17, LINEN);
      for (const dz of [.56, 1.78]) block(X + s * 1.12, 3.22, ZF + dz, .14, .03, .14, LINEN);
      block(X + s * 2.89, 3.18, ZF - 1.14, .21, .38, 2.53, LINEN);
      if (s === -1) continue;
      block(x, .29, ZF - .84, 2.6, .58, 1.32, IVORY, .022);
      block(x, .61, ZF - .84, 2.65, .08, 1.36, LINEN);
      for (let i = -2; i <= 2; i++) {
        block(x + .46 * i, .81, ZF - .83, .5, .36 + .13 * Math.cos(i * 2), .89, i % 2 ? '#637a48' : '#839657');
      }
    }
    block(X, .31, ZF + 2.02, 4.38, .62, 1.18, STONE);
    for (let i = 0; i < 5; i++) {
      const h = (i + 1) * .124, z = ZF + (i + .5) * .29;
      block(X, h / 2, z, 3.36, h, .29, STONE, .009);
      block(X, h, z, 3.36, .034, .306, IVORY);
    }
    // 側坡從路口向內升至正門右側，在原花台邊界內收頭。
    const a = Math.atan2(.62, 2.38);
    block(X - 4.71, .012, ZF - .82, 2.45, .59, 1.27, STONE, .018).rotation.z = a;
    block(X - 3.48, .31, ZF - .66, .46, .62, 1.63, IVORY);
    for (const z of [ZF - 1.42, ZF - .23]) {
      const outer = z < ZF - 1;
      block(X - (outer ? 4.71 : 5.16), outer ? 1.12 : 1, z, outer ? 2.49 : 1.58, .062, .064, METAL).rotation.z = a;
      for (let i = 0; i <= (outer ? 8 : 5); i++) {
        block(X - 5.9 + .2975 * i, .41 + .0775 * i, z, .04, .83, .04, METAL);
      }
    }
    for (const s of [-1, 1]) {
      for (const i of [0, 2, 4]) block(X + s * 1.64, .54 + i * .124, ZF + .145 + i * .29, .05, .83, .05, IVORY);
      block(X + s * 1.64, 1.03, ZF + .73, .075, .075, 1.55, IVORY).rotation.x = -.405;
    }
  });
  flat(6.58, 5.26, IVORY, X, .032, ZF - .32);
}

function build() {
  upperStoreys();
  vestibule();
  tree(X0 - 2, ZB - 1, .9); tree(X1 + 2, ZB - 1.5, .85);
  boxC(X0, X1, ZF, ZB);
  [-4.6, 4.6].forEach(dx => boxC(X + dx - 1.3, X + dx + 1.3, ZF - 1.5, ZF));
}

export default defineBuilding({
  id: 'xuesi-hall',
  name: '學思樓',
  build,
  zones: [{ priority: 76, test: p => (Math.abs(p.x - X) < W / 2 + 2 && p.z > ZF - 2.6 && p.z < ZB + 2) ? '學思樓' : null }],
  map: [{ x: X, z: Z, w: W, d: D, color: '#d3c8bb', label: '學思樓' }],
});
