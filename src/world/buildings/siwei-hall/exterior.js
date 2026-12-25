/**
 * 四維堂外觀。
 */
import * as THREE from 'three';
import { CAMPUS_GUIDE } from '../../campus-guide-layout.js';
import { basic, block, canvasTex, flat, hText, mk, plane, toon } from '../../../render/kit.js';
import { boxC } from '../../../core/collision.js';
import { hipRoof, winMat } from '../../building-kit.js';
import { FK, bands, detail, downpipe, pilasters, roof, wall, windows } from '../../facade-kit.js';

/** 斜的細長條（屋面的浪板肋條）：從 a 到 b */
const BEAM = new THREE.BoxGeometry(1, 1, 1), X_AXIS = new THREE.Vector3(1, 0, 0);
function beam(a, b, s, color) {
  const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), len = v.length();
  const m = mk(BEAM, toon(color), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, {});
  m.scale.set(len, s, s); m.quaternion.setFromUnitVectors(X_AXIS, v.normalize());
}

/** 四維堂的立體細節（只加外觀）。側面窗對齊 corridor.js 畫的格子窗貼圖。 */
function facade() {
  const STONE = '#b7b8b2', LINE = '#ecebe5';
  /* 側翼正面窗與側面兩排格子窗 */
  const sideWins = [];
  [10, 72, 134, 196].forEach(x => [10, 72].forEach(y => sideWins.push([x / 256, y / 128, 48 / 256, 42 / 128])));
  [-1, 1].forEach(s => {
    const front = wall(s * 10.5, -78, 6.6, 0.9, 7.7, '+z');
    windows(front, { cols: 3, rows: 2, win: [0.182, 0.279, 0.636, 0.441], shade: 0.36, sill: 0.2, jamb: 0.1, mull: 1, rail: true, shadeColor: STONE, sillColor: STONE });
    const face = wall(s * 10.5, -78, 7.2, 0, 9, '+z');
    bands(face, [4.35, 8.6], { h: 0.18, d: 0.1, color: STONE });
    pilasters(face, [-3.4, 3.4], { w: 0.36, d: 0.14, color: STONE });
    downpipe(face, s * 2.9, 0.2, 8.6, FK.metal);
    const side = wall(s * 14.13, -90.5, 24.6, 0.1, 8.7, s > 0 ? '+x' : '-x');
    windows(side, { cols: 5, rows: 1, win: sideWins, shade: 0.3, sill: 0.16, jamb: 0, mull: 0, shadeColor: STONE, sillColor: STONE });
    pilasters(side, [0, 1, 2, 3, 4, 5].map(i => -12.3 + i * 4.92), { w: 0.3, d: 0.16, color: STONE });
    // 側翼平屋頂：內側被大屋頂的屋簷蓋住，範圍從屋簷外算起
    roof({ x0: s > 0 ? 7.9 : -14.3, x1: s > 0 ? 14.3 : -7.9, z0: -103.5, z1: -77.5, y: 9.25, parapet: 0.5, t: 0.22, color: '#8f908b', cap: STONE, coat: FK.coatGray,
      items: ['tank', 'acs', 'acs', 'pipes', 'vent', 'vent', 'vent'] });
  });
  /* 大屋頂：浪板肋條、簷溝、屋脊通風球 */
  detail(() => {
    for (let z = -105.5; z <= -80; z += 1.9) [-1, 1].forEach(s => beam([s * 7.8, 9.56, z], [s * 0.2, 11.8, z], 0.11, '#7b848c'));
    [-1, 1].forEach(s => beam([s * 7.82, 9.52, -106.5], [s * 7.82, 9.52, -78.5], 0.2, '#6f777e'));
  }, { on: 9.5 });
  const BALL = new THREE.SphereGeometry(0.5, 10, 7), NECK = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  detail(() => [-101, -94, -87].forEach(z => {
    mk(NECK, toon(FK.metal), 0, 12.1, z, {}).scale.set(0.4, 0.4, 0.4);
    mk(BALL, toon(FK.steel), 0, 12.5, z, { out: 0.02 }).scale.set(0.75, 0.6, 0.75);
  }), { on: 9.5 });
  /* 正面大窗的立體窗格 */
  const G = wall(0, -75.97, 9.4, 4.8, 10, '+z');
  detail(() => {
    for (let i = 1; i < 6; i++) G.box(-4.7 + 9.4 * i / 6, 7.4, 0.06, i === 3 ? 0.2 : 0.09, 5.2, 0.1, LINE);
    for (let i = 1; i < 5; i++) G.box(0, 4.8 + 5.2 * i / 5, 0.05, 9.4, 0.08, 0.08, LINE);
    G.box(0, 4.74, 0.16, 9.6, 0.14, 0.32, STONE, true); G.box(0, 10.02, 0.14, 9.6, 0.08, 0.28, STONE, true);
  });
  /* 門廳：壓頂（在屋頂可站範圍外）、兩側壁柱、門的上框與門把、壁燈 */
  const F = wall(0, -76, 14, 0, 12, '+z');
  pilasters(F, [-6.75, 6.75], { w: 0.5, d: 0.2, color: STONE });
  detail(() => {
    F.box(0, 12.02, -0.04, 14.3, 0.16, 0.3, STONE, true, 0.02);
    [-3.4, 0, 3.4].forEach(x => {
      F.box(x, 2.85, 0.19, 2.3, 0.1, 0.06, LINE);
      [-0.22, 0.22].forEach(d => F.box(x + d, 1.6, 0.27, 0.06, 0.5, 0.06, FK.dark));
    });
    [-5.55, -1.7, 1.7, 5.55].forEach(x => { F.box(x, 2.75, 0.12, 0.22, 0.42, 0.22, '#f4e6b8'); F.box(x, 3.0, 0.14, 0.34, 0.08, 0.32, FK.dark); });
  });
}

export function buildExterior() {
  facade();
  /* ---------- 四維堂外觀 ---------- */
  const SW='#9c9d98', SW2='#8f908b';
  flat(28,10,'#dcd0ba',0,0.018,-71);
  [-14,14].forEach(x=>flat(0.6,10,'#b8634e',x,0.02,-71));
  flat(28.6,0.6,'#b8634e',0,0.021,-66);
  block(CAMPUS_GUIDE.hallFront.x,6,CAMPUS_GUIDE.hallFront.z,CAMPUS_GUIDE.hallFront.width,12,CAMPUS_GUIDE.hallFront.depth,SW,0.07);
  block(0,4.75,-92.5,14,9.5,28,SW,0.07);
  [-10.5,10.5].forEach(x=>{ block(x,4.5,-90.5,7.2,9,25,SW2,0.06); for(let r=0;r<2;r++) for(let k=-1;k<=1;k++) plane(1.4,1.5,winMat,x+k*2.2,2.6+r*3.4,-77.97); });
  const swWin=canvasTex(256,192,(g,w,h)=>{ g.fillStyle='#93adbd'; g.fillRect(0,0,w,h); const gr=g.createLinearGradient(0,0,w,h); gr.addColorStop(0,'rgba(255,255,255,.35)'); gr.addColorStop(.5,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(0,0,w,h);
    g.fillStyle='#ecebe5'; for(let x=0;x<=w;x+=w/6) g.fillRect(x-3,0,6,h); for(let y=0;y<=h;y+=h/5) g.fillRect(0,y-3,w,6); g.fillRect(w/2-7,0,14,h); });
  plane(9.4,5.2,basic({map:swWin}),0,7.4,-75.97);
  [-4.9,4.9].forEach(x=>block(x,6,-75.8,0.5,12,0.5,SW,0.03));
  block(0,3.9,-74.9,12.2,0.4,2.4,'#cfcbc1',0.04);
  [-3.4,0,3.4].forEach(x=>{ block(x,1.85,-75.9,2.6,3.5,0.12,'#e0ddd5'); plane(2.2,3.1,basic({color:'#6d8796'}),x,1.75,-75.83); block(x,1.75,-75.8,0.08,3.1,0.1,'#e0ddd5'); });
  block(0,0.12,-74.6,10,0.24,1.4,'#cfc6b4');
  const swName=hText('堂維四','#2b2a27','700 120px "Noto Serif TC",serif',768,160,110);
  plane(6,1.25,basic({map:swName,transparent:true}),0,10.7,-75.96);
  [-9,9].forEach(x=>{ [-1.2,1.2].forEach(dx=>mk(new THREE.CylinderGeometry(0.07,0.07,2.4,6),toon('#6b4a35'),x+dx,1.2,-70.5,{out:0.02}));
    const pt=canvasTex(256,140,(g,w,h)=>{ g.fillStyle='#efe8d8'; g.fillRect(0,0,w,h); const cs=['#d9534a','#3e7cc0','#e8b13c','#f2f2ee','#6aa86a','#2c2f38','#e98aa8','#f2f2ee']; let k=0; for(let x=8;x<w-30;x+=40) for(let y=8;y<h-30;y+=44){ const ww=30+((x+y)%3)*4, hh=36; g.fillStyle=cs[k++%cs.length]; g.fillRect(x,y,ww,hh); g.fillStyle='rgba(0,0,0,.25)'; g.fillRect(x+4,y+6,ww-8,3); g.fillRect(x+4,y+12,ww-14,3); } });
    plane(2.6,1.3,basic({map:pt}),x,1.6,-70.44); block(x,1.6,-70.55,2.8,1.5,0.15,'#7a5a43');
    block(x,2.55,-70.5,3.4,0.15,1.1,'#7a5a43',0.03); boxC(x-1.5,x+1.5,-70.8,-70.2); });
  [[-11.5,-68],[11.5,-68],[-6.5,-68],[6.5,-68]].forEach(p=>{ block(p[0],0.45,p[1],3.2,0.9,1.1,'#4f9a48',0.04); boxC(p[0]-1.6,p[0]+1.6,p[1]-0.55,p[1]+0.55); });
  // top=11：正面門廳屋頂（下面）頂面在 y=12，可以站人（見 index.js 的 heightAt、
  // systems/eagle/index.js 的 ROOF）；高度到 11 以上就不擋，不然站在屋頂上會被這個
  // 包住整棟樓的碰撞箱從旁邊橫向推開。
  boxC(-14.2,14.2,-107,-76,11);
  const swRoof=mk(hipRoof(28,15.6,2.3,14),toon('#8d959c',{side:THREE.DoubleSide}),0,9.5,-92.5,{out:0.06});
  swRoof.rotation.y=Math.PI/2;
  block(0,11.85,-92.5,0.35,0.2,28,'#6f777e');
  [-1,1].forEach(s=>block(s*10.5,9.1,-90.5,7.6,0.3,26,'#8d959c',0.04));
}
