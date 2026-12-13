/**
 * 地面、大道、指南路二段。
 */
import * as THREE from 'three';
import { CAMPUS_GUIDE as GUIDE } from '../campus-guide-layout.js';
import { GRAD, basic, block, canvasTex, flat, hText, plane } from '../../render/kit.js';
import { sequence } from '../exterior-materials.js';
import { stoneMat } from '../props.js';

/* ---------- ground ---------- */
flat(1400,1400,'#728944',0,-0.06,-200);
flat(79.6,96,'#728944',-5.2,0,-36);
flat(60,96,'#728944',71.7,0,-36);
const brickTex=canvasTex(128,128,(g,w,h)=>{ g.fillStyle='#aa6b56'; g.fillRect(0,0,w,h);
  for(let i=0;i<500;i++){ g.fillStyle=['#b9644f','#d48a74','#bd6d5a'][i%3]; g.fillRect(Math.random()*w,Math.random()*h,3,3); }
  g.strokeStyle='#a95a48'; g.lineWidth=2;
  for(let y=0;y<h;y+=32){ g.beginPath(); g.moveTo(0,y); g.lineTo(w,y); g.stroke(); for(let x=(y/32)%2?0:32;x<=w;x+=64){ g.beginPath(); g.moveTo(x,y); g.lineTo(x,y+32); g.stroke(); } } },[5,44]);
const brickMat=(rx,ry)=>{ const t=brickTex.clone(); t.repeat.set(rx,ry); t.needsUpdate=true; return new THREE.MeshToonMaterial({map:t,gradientMap:GRAD}); };
flat(GUIDE.avenue.width,GUIDE.avenue.length,stoneMat(6,37),GUIDE.avenue.x,0.019,GUIDE.avenue.z); // 校門到四維堂的大道（灰色石磚）
flat(0.3,74,'#8f8e88',-6.1,0.02,-39);
flat(0.3,74,'#8f8e88',6.1,0.02,-39);
flat(GUIDE.crosswalk.width,GUIDE.crosswalk.depth,stoneMat(24,2),GUIDE.crosswalk.x,0.0185,GUIDE.crosswalk.z); // 橫向步道
{ const st=canvasTex(128,128,(g,w,h)=>{ g.fillStyle='#b9b8b2'; g.fillRect(0,0,w,h); for(let i=0;i<400;i++){ g.fillStyle=['#a9a8a2','#c6c5bf','#b1b0aa'][i%3]; g.fillRect(Math.random()*w,Math.random()*h,3,3); } g.strokeStyle='#9d9c96'; g.lineWidth=1.5; for(let y=0;y<h;y+=16){ g.beginPath(); g.moveTo(0,y); g.lineTo(w,y); g.stroke(); for(let x=(y/16)%2?0:16;x<=w;x+=32){ g.beginPath(); g.moveTo(x,y); g.lineTo(x,y+16); g.stroke(); } } },[12,6]);
  flat(GUIDE.gatePlaza.width,GUIDE.gatePlaza.depth,new THREE.MeshToonMaterial({map:st,gradientMap:GRAD}),GUIDE.gatePlaza.x,0.013,GUIDE.gatePlaza.z); } // 校門內
flat(370,5.4,'#dccdb5',25,0.02,15.3); // 人行道
for(let x=-148;x<198;x+=1.8) flat(0.05,5.4,'#c8b89e',x,0.024,15.3);
block(25,0.08,18.05,370,0.16,0.3,'#bdb3a3');
// 磨耗的瀝青、紅線和靠近樹穴的落葉。落葉無碰撞，合併到靜態網格。
const asphalt=canvasTex(256,256,(g,w,h)=>{
  const rand=sequence(31);
  g.fillStyle='#444d58';g.fillRect(0,0,w,h);
  for(let k=0;k<11000;k++){
    g.fillStyle=k%2?'#f0deb82f':'#1f142d3d';
    g.fillRect(rand()*w,rand()*h,rand()*2.1,rand()*1.6);
  }
},[64,2.4]);
flat(370,14,new THREE.MeshToonMaterial({map:asphalt,gradientMap:GRAD}),25,.004,25);
for(const s of [-1,1]) block(s*14.1,.106,18.1,16,.13,.32,'#a93d39');
const scatter=sequence(1927);
for(const s of [-1,1]) for(const z of [-67,-59,-44,-21,-6]){
  for(let k=0;k<18;k++){
    const x=s*(5.91-scatter()**2*2);
    const blade=flat(.048+.06*scatter(),.13+.08*scatter(),k%3?'#9e693b':'#c89346',x,.032+scatter()*.006,z+scatter()*4-2);
    blade.rotateZ(scatter()*Math.PI);
  }
}
flat(370,4,'#d4c6af',25,0.02,34);
for(let x=-146;x<196;x+=6) if(Math.abs(x)>7) flat(3,0.18,'#f2f2ea',x,0.01,25);
flat(370,0.15,'#f2d36b',25,0.01,24.7);
flat(370,0.15,'#f2d36b',25,0.01,25.3);
for(let z=18.8;z<31.5;z+=1){ if(Math.abs(z-25)<.4) continue; flat(9,0.5,'#f4f4ee',0,0.012,z); }
const slowTex=hText('慢慢','#f4f4ee','900 120px "Noto Sans TC",sans-serif',512,160,90);
plane(3.2,1.1,basic({map:slowTex,transparent:true,depthWrite:false}),-7.5,0.02,20.2,-Math.PI/2);

export { brickMat };
