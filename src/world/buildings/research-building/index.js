/**
 * 研究大樓。參考政大校史 Wiki 正面、左面兩張照片。
 * 八德道一面有退台與圓柱，側牆刻字面向學思樓。相鄰米色高塔沿用原模型。
 */
import * as THREE from 'three';
import { GRAD, basic, block, canvasTex, flat, mk, plane, toon, vText } from '../../../render/kit.js';
import { boxC } from '../../../core/collision.js';
import { ROOFTOP, faceBox, mbox, nameSign } from '../../building-kit.js';
import { glazing, facadeTrim } from '../../exterior-materials.js';
import { defineBuilding } from '../../registry.js';

const X = -29, F = -9, FL = 3.36;
const CAP = '#625a50', JADE = '#607b7c', ECRU = '#e8ddc8', COPING = '#ac9c88';

// 向陽面淺磚、背光面淺灰洗石子、金屬窗楣與樓梯間玻璃磚。每段牆共用貼圖。
function tile(cols, floors, stair = false) {
  const map = canvasTex(cols * 112, floors * 144, (g, width, height) => {
    g.fillStyle = '#e5dfd2'; g.fillRect(0, 0, width, height);
    for (let i = 0; i < width; i += 7) for (let j = 0; j < height; j += 8) {
      g.fillStyle = (i + j) % 17 < 5 ? '#d8cebe' : '#d3caba';
      g.fillRect(i, j, 7, .78); g.fillRect(i, j, .78, 8);
    }
    for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
      const x = c * 112, y = f * 144;
      const stairwell = stair && c === 2;
      const left = stairwell ? 18 : stair ? 32 : 13, w = 112 - 2 * left;
      g.fillStyle = '#c4bda9'; g.fillRect(x + left - 3, y, w + 6, 144);
      g.fillStyle = '#494740'; g.fillRect(x + left - 2, y + 29, w + 4, 81);
      glazing(g, x + left, y + 33, w, 74, ['#809895', '#9caeab', '#758e91'][(f + 2 * c) % 3]);
      if (stairwell) {
        g.fillStyle = '#bcc3a9';
        for (let a = 0; a < 76; a += 9.5) {
          g.fillRect(x + left + a, y + 33, 1.6, 74);
          g.fillRect(x + left, y + 33 + a, 76, 1.6);
        }
      } else {
        g.fillStyle = '#d9d2bb';
        g.fillRect(x + 54, y + 33, 3, 74); g.fillRect(x + left, y + 54, w, 2);
      }
      g.fillStyle = '#655c4f'; g.fillRect(x + left - 6, y + 108, w + 12, 5);
      g.fillStyle = '#4b403b49'; g.fillRect(x + left - 4, y + 113, w + 8, 7);
    }
  });
  return new THREE.MeshToonMaterial({ map, gradientMap: GRAD });
}

function researchHall() {
  const narrow = tile(2, 8), side = tile(5, 8, true);
  // 場地寬度有限，兩側塔翼夾住中間退台。底層開口退到原碰撞線以內。
  for (const s of [-1, 1]) {
    const x = X + s * 9.7;
    faceBox(x - 2.3, x + 2.3, 0, FL * 8, F, 3, ECRU, { px: side, nx: side, nz: narrow, pz: narrow }, .036);
    block(x, FL * 8 + .19, -3, 5.02, .38, 12.56, CAP, .021);
  }
  const back = tile(6, 8);
  faceBox(X - 7.4, X + 7.4, 0, FL * 8, F + 3.57, 3, ECRU, { nz: back, pz: back });
  const top = tile(4, 1);
  faceBox(X - 5.35, X + 5.35, FL * 8, FL * 9, -5.04, .64, ECRU, { nz: top, pz: top }, .03);
  block(X, FL * 9 + .09, -2.2, 11.35, .32, 6.35, CAP, .024);
  block(X, FL * 8 + .14, -1.2, 15, .28, 8.86, CAP);
  // 原有背面突出窗，保留高度與投影範圍。
  faceBox(-31.2, -24.8, 13, 25, 2.75, 4, COPING, { pz: tile(3, 4) }, .035);
  const text = vText('研究大樓', '#393932', '900 90px "Noto Serif TC","Songti TC",serif', 128, 132);
  plane(1.59, 6.73, basic({ map: text, transparent: true }), X - 12.04, 22.8, 1.93, 0, -Math.PI / 2);
  // 直書預留素磚欄，避免字壓到窗。
  block(X - 12.013, 22.9, 1.86, .034, 7.57, 2.29, ECRU);
  flat(14.79, 3.58, '#aea393', X, .034, F + 1.79);
  const lower = tile(8, 3);
  faceBox(X - 7.4, X + 7.4, FL, FL * 4, F + 1.52, F + 3.57, ECRU, { nz: lower });
  const lobby = tile(2, 1);
  for (const s of [-1, 1]) {
    const x = X + s * 5.05;
    faceBox(x - 2.35, x + 2.35, 0, FL, F + 1.48, F + 3.57, ECRU, { nz: lobby });
  }
  const round = new THREE.CylinderGeometry(.32, .32, 1, 12);
  const sandstone = toon('#c19f7c');
  const clerestory = tile(6, 2);
  faceBox(X - 7.4, X + 7.4, FL * 4, FL * 6, F + 2.61, F + 3.57, ECRU, { nz: clerestory });
  facadeTrim(trim => {
    for (const s of [-1, 1]) {
      for (let k = 0; k < 8; k++) {
        trim(X + s * 9.7, k * FL + .81, F - .09, 4.47, .092, .26, CAP);
      }
      trim(X + s * 7.28, FL * 2.1, F + .74, .46, FL * 4.2, 1.48, COPING);
      trim(X + s * 5.05, .5, F + 1.47, 4.64, 1, .23, COPING);
      // 圓柱前緣對齊舊牆，保留人行道與路緣。
      for (const offset of [1.98, 5.91]) {
        const x = X + s * offset;
        mk(round, sandstone, x, FL * 2, F + .42).scale.y = FL * 4;
        for (const y of [1.13, 4.34, 7.64, 10.96]) {
          mk(round, toon(COPING), x, y, F + .42).scale.set(1.036, .055, 1.036);
        }
      }
      mk(round, sandstone, X + s * 4.25, FL * 4.5, F + 1.29).scale.y = FL;
      trim(X + s * 4.25, FL * 5, F + 1.95, 5.5, .32, 2.98, CAP);
      trim(X + s * 4.75, FL * 4 + .64, F + .99, 4.07, .62, .96, '#667347');
      for (let i = -2; i <= 2; i++) {
        trim(X + s * 4.75 + i * .75, FL * 4 + .96 + .13 * (i % 2), F + 1, .84, .47, .82, i % 2 ? '#808a4b' : '#577346');
      }
    }
    for (const s of [-1, 1]) {
      for (const x of [1.98, 5.91]) {
        mk(round, toon(ECRU), X + s * x, 3.06, F + .42).scale.set(1.1, .12, 1.1);
      }
      for (const y of [1.19, 1.76]) trim(X + s * .12, y, F + 2.65, .047, .075, .26, '#ad9363');
      trim(X + s * .12, 1.475, F + 2.52, .047, .64, .064, '#cab683');
    }
    for (let f = 1; f <= 4; f++) {
      const stone = f === 1 || f === 4;
      trim(X, f * FL, F + .69, 14.8, .87, 1.93, stone ? COPING : ECRU);
      trim(X, f * FL + .43, F + .54, 14.93, .095, 1.97, CAP);
      if (f < 4) for (let i = -3; i <= 3; i++) {
        trim(X + i * 1.85, f * FL + 1.72, F + 1.42, .18, 2.49, .32, ECRU);
      }
    }
    // 門洞暗部、石貼階梯與右側花台，左邊斜坡藏在柱廊內。
    trim(X, 1.62, F + 3.3, 5.4, 3.25, .68, '#363b39');
    trim(X, 1.45, F + 2.93, 3.4, 2.1, .1, JADE);
    for (const dx of [-1.7, -.91, 0, .91, 1.7]) trim(X + dx, 1.42, F + 2.83, .075, 2.15, .11, CAP);
    for (const y of [.48, 1.43, 2.49]) trim(X, y, F + 2.81, 3.43, .083, .11, CAP);
    trim(X, .21, F + 2.22, 4.08, .42, 2.22, COPING);
    for (let i = 0; i < 3; i++) {
      const h = .14 * (i + 1);
      trim(X, h / 2, F + .21 + i * .38, 3.34, h, .38, COPING);
    }
    trim(X - 4.21, .35, F + .76, 3.08, .7, .94, CAP);
    trim(X - 4.21, .79, F + .76, 2.78, .27, .69, '#688248');
    const angle = -Math.atan2(.42, 3.32);
    trim(X + 3.9, 0, F + 1.01, 3.34, .42, .81, COPING).rotation.z = angle;
    trim(X + 3.9, .91, F + .63, 3.35, .055, .055, CAP).rotation.z = angle;
    for (let i = 0; i <= 4; i++) trim(X + 2.24 + i * .83, .78 - i * .105, F + .63, .05, .71, .05, CAP);
  });
  nameSign('研究大樓', X, 2.72, F + 2.8, '-z', { color: '#d4b177', w: 2.19, h: .43 });
}

function build() {
  researchHall();
  function facTex(o){ return canvasTex(128,128,(g,w,h)=>{
    g.fillStyle=o.base; g.fillRect(0,0,w,h);
    g.strokeStyle=o.grout; g.lineWidth=1.2;
    for(let i=0;i<=w;i+=8){ g.beginPath(); g.moveTo(i,0); g.lineTo(i,h); g.stroke(); g.beginPath(); g.moveTo(0,i); g.lineTo(w,i); g.stroke(); }
    if(o.ww){
      g.fillStyle='#c3c6bf'; g.fillRect(o.wx-5,o.wy-9,o.ww+10,7);
      g.fillStyle='#4b6370'; g.fillRect(o.wx,o.wy,o.ww,o.wh);
      g.fillStyle='rgba(255,255,255,.22)'; g.fillRect(o.wx+3,o.wy+3,o.ww*0.35,o.wh-6);
      g.fillStyle=o.base; g.fillRect(o.wx+o.ww/2-1.5,o.wy,3,o.wh);
    }
  },o.rep); }
  const tmat=t=>new THREE.MeshToonMaterial({map:t,gradientMap:GRAD});
  const rp=(o,a,b,extra)=>Object.assign({},o,extra||{},{rep:[a,b]});
  const W2={base:'#e4ddd2',grout:'#d4ccc0',wx:26,wy:52,ww:74,wh:24};
  mbox(-13,17,-4.5,10,34,9, tmat(facTex(rp(W2,3,10))), tmat(facTex(rp(W2,3,10))), tmat(facTex(rp(W2,3,10))),0.08);
  [25,28.5,32,34.2].forEach(y=>block(-13,y,-4.5,10.8,0.5,9.8,'#a8786d',0.03));
  mbox(-13,35.8,-4.5,6,3,5, tmat(facTex({base:'#e4ddd2',grout:'#d4ccc0',rep:[2,1]})), ROOFTOP, ROOFTOP,0.05);
  block(-13,37.4,-4.5,6.6,0.3,5.6,'#a8786d',0.02);
  boxC(-41,-17,-9,4.1);
  boxC(-18,-8,-9,0);
}

export default defineBuilding({
  id: 'research-building',
  name: '研究大樓',
  build,
  map: [{ x: -27, z: -3, w: 16, d: 11, color: '#e2ddd5', label: '研究大樓' }],
});
