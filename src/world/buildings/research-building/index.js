/**
 * 研究大樓與後方米色高塔。
 */
import * as THREE from 'three';
import { scene } from '../../../core/engine.js';
import { BOX, GRAD, basic, block, canvasTex, outline, plane, toon, vText } from '../../../render/kit.js';
import { boxC } from '../../../core/collision.js';
import { ROOFTOP, mbox } from '../../building-kit.js';
import { defineBuilding } from '../../registry.js';
import { FK, acUnit, awning, bands, detail, downpipe, roof, wall, windows } from '../../facade-kit.js';

function build() {
  /* ---------- 研究大樓：白色小磁磚、頂層退縮、右後方米色高塔 ---------- */
  function facTex(o){ return canvasTex(128,128,(g,w,h)=>{
    g.fillStyle=o.base; g.fillRect(0,0,w,h);
    g.strokeStyle=o.grout; g.lineWidth=1.2;
    for(let i=0;i<=w;i+=8){ g.beginPath(); g.moveTo(i,0); g.lineTo(i,h); g.stroke(); g.beginPath(); g.moveTo(0,i); g.lineTo(w,i); g.stroke(); }
    if(o.pink){ g.fillStyle='#e0a594'; g.fillRect(92,18,26,86); }
    if(o.ww){
      g.fillStyle='#c3c6bf'; g.fillRect(o.wx-5,o.wy-9,o.ww+10,7);
      g.fillStyle='#4b6370'; g.fillRect(o.wx,o.wy,o.ww,o.wh);
      g.fillStyle='rgba(255,255,255,.22)'; g.fillRect(o.wx+3,o.wy+3,o.ww*0.35,o.wh-6);
      g.fillStyle=o.base; g.fillRect(o.wx+o.ww/2-1.5,o.wy,3,o.wh);
    }
  },o.rep); }
  const tmat=t=>new THREE.MeshToonMaterial({map:t,gradientMap:GRAD});
  const W1={base:'#eef1ed',grout:'#d6dbd6',wx:28,wy:36,ww:58,wh:50};
  const rp=(o,a,b,extra)=>Object.assign({},o,extra||{},{rep:[a,b]});
  mbox(-29,10,-3,24,20,12, tmat(facTex(rp(W1,8,6))), tmat(facTex(rp(W1,4,6))), tmat(facTex(rp(W1,4,6,{pink:true}))),0.08);
  block(-29,20.3,-3,25.8,0.6,13.8,'#c6c9c2',0.05);
  mbox(-29,23.9,-3,19,6.6,9, tmat(facTex(rp(W1,6,2))), tmat(facTex(rp(W1,3,2))), tmat(facTex(rp(W1,3,2))),0.07);
  block(-29,27.5,-3,20.6,0.6,10.6,'#c6c9c2',0.05);
  mbox(-29,29.3,-3,10,3,5, tmat(facTex({base:'#e6e9e4',grout:'#d0d5cf',wx:20,wy:30,ww:88,wh:60,rep:[3,1]})), ROOFTOP, ROOFTOP,0.05);
  block(-29,31,-3,11,0.4,6,'#c6c9c2',0.04);
  mbox(-28,19,2.75,6.4,12,2.5, tmat(facTex({base:'#e9ece8',grout:'#d4d9d4',wx:12,wy:22,ww:104,wh:84,rep:[2,4]})), toon('#e3e6e1'), toon('#e3e6e1'),0.05);
  const yjTex=vText('研究大樓','#4f5357','700 90px "Noto Serif TC","Songti TC",serif',128,110);
  block(-21.2,23.9,1.54,1.8,5.6,0.08,'#eef1ed',0.02);   // 樓名底板：蓋住後面的深色窗，字才看得清楚
  plane(1.4,5.2,basic({map:yjTex,transparent:true}),-21.2,23.9,1.6);
  const W2={base:'#e4ddd2',grout:'#d4ccc0',wx:26,wy:52,ww:74,wh:24};
  mbox(-13,17,-4.48,10,34,8.96, tmat(facTex(rp(W2,3,10))), tmat(facTex(rp(W2,3,10))), tmat(facTex(rp(W2,3,10))),0.08);
  [25,28.5,32,34.2].forEach(y=>block(-13,y,-4.5,10.8,0.5,9.8,'#a8786d',0.03));
  mbox(-13,35.8,-4.5,6,3,5, tmat(facTex({base:'#e4ddd2',grout:'#d4ccc0',rep:[2,1]})), ROOFTOP, ROOFTOP,0.05);
  block(-13,37.4,-4.5,6.6,0.3,5.6,'#a8786d',0.02);
  buildDetails();
  boxC(-41,-17,-9,4.1);
  boxC(-18,-8,-9,0);
}

/** 外觀細節：立體窗、鐵窗與冷氣、樓層線、落水管、一樓門廳、屋頂設備。窗的比例照 facTex 的像素 ÷ 128。 */
function buildDetails() {
  const P=v=>v/128, BASE='#eef1ed', TRIM='#c6c9c2';
  const O={win:[P(28),P(36),P(58),P(50)],shade:0.34,sill:0.2,jamb:0,mull:0,shadeColor:TRIM,sillColor:TRIM};
  /* 主樓：正面中間一格是門廳 */
  const F=wall(-29,3,24,0,20,'+z'), L=wall(-41,-3,12,0,20,'-x'), R=wall(-17,-3,12,0,20,'+x'), B=wall(-29,-9,24,0,20,'-z');
  windows(F,{...O,cols:8,rows:6,jamb:0.1,ac:0.14,grille:0.08,skip:(c,r)=>r===0&&(c===4||c===3)});
  windows(L,{...O,cols:4,rows:6,ac:0.1});
  windows(R,{...O,cols:4,rows:6,skip:c=>c>0});   // 其餘被米色高塔擋住
  windows(B,{...O,cols:4,rows:6,shade:0});
  [F,L].forEach(W=>bands(W,[3.33,20],{h:0.16,d:0.12,color:TRIM}));
  [-11.6,-6,6].forEach(u=>downpipe(F,u,0,20)); downpipe(L,-5.6); downpipe(L,5.6);
  /* 門廳：玻璃門、門框、雨遮、矮階、公佈欄 */
  detail(()=>{
    const u=1.5;
    F.box(u,1.3,0.04,2.6,2.6,0.06,'#4b6370');
    [-1.3,0,1.3].forEach(d=>F.box(u+d,1.3,0.1,0.1,2.6,0.08,FK.frame));
    F.box(u,2.64,0.1,2.8,0.12,0.1,FK.frame);
    [-0.18,0.18].forEach(d=>F.box(u+d,1.2,0.15,0.06,0.5,0.06,FK.steel));
    F.box(u,0.05,0.5,3.4,0.1,1,FK.concrete);
    F.box(-1.6,1.6,0.07,1.8,1.2,0.08,'#6f7f6a',false,0.02);
    [-0.5,0.05,0.55].forEach((d,i)=>F.box(-1.6+d,1.6+(i%2)*0.1,0.12,0.4,0.55,0.03,FK.frame));
    [4.4,-4.4].forEach(d=>{ F.box(d,0.25,0.45,2.2,0.5,0.6,FK.concrete,true,0.02); [-0.65,0,0.65].forEach(e=>F.box(d+e,0.64,0.45,0.55,0.32,0.45,FK.plant,true)); });
  });
  awning(F,1.5,3.05,3.4,1.1,TRIM);
  /* 頂層退縮兩層：正面最右一格有直式樓名，不做窗框 */
  const U=(x,z,w,face)=>wall(x,z,w,20.6,27.2,face);
  windows(U(-29,1.5,19,'+z'),{...O,cols:6,rows:2,skip:c=>c===5});
  windows(U(-29,-7.5,19,'-z'),{...O,cols:3,rows:2,mull:2});
  [U(-38.5,-3,9,'-x'),U(-19.5,-3,9,'+x')].forEach(W=>{ windows(W,{...O,cols:3,rows:2}); downpipe(W,4.1); });
  windows(wall(-29,-0.5,10,27.8,30.8,'+z'),{cols:3,rows:1,win:[P(20),P(30),P(88),P(60)],shade:0.3,sill:0.18,shadeColor:TRIM,sillColor:TRIM});
  /* 突出量體 */
  windows(wall(-28,4,6.4,13,25,'+z'),{cols:2,rows:4,win:[P(12),P(22),P(104),P(84)],shade:0.3,sill:0.18,jamb:0.08,mull:2,shadeColor:TRIM,sillColor:TRIM});
  detail(()=>{ const W=wall(-28,4,6.4,13,25,'+z'); W.box(0,12.9,-1.1,6.8,0.24,2.5,TRIM,true); W.box(0,25.12,-1.1,6.8,0.24,2.7,TRIM,true,0.02); [-3.25,3.25].forEach(u=>W.box(u,19,0.06,0.22,12,0.16,BASE,true)); });
  /* 右後方米色高塔 */
  const Q={cols:3,rows:10,win:[P(26),P(52),P(74),P(24)],shade:0.26,sill:0,jamb:0,mull:0,shadeColor:'#d4ccc0',sillColor:'#d4ccc0'};
  const HF=wall(-13,0,10,0,34,'+z'), HR=wall(-8,-4.5,9,0,34,'+x');
  windows(HF,{...Q,ac:0.06}); windows(HR,{...Q,ac:0.08}); windows(wall(-13,-9,10,0,34,'-z'),Q);
  windows(wall(-18,-4.5,9,0,34,'-x'),{...Q,skip:(c,r)=>r<8});
  downpipe(HF,4.6); downpipe(HR,-4.1); downpipe(HR,4.1); acUnit(HR,0,0.8);
  /* 屋頂 */
  const roofO={color:'#e6e9e4',cap:TRIM};
  roof({...roofO,x0:-41.9,x1:-16.1,z0:-9.9,z1:3.9,y:20.6,parapet:0.35,coat:FK.coat,items:['tank','acs','vent','garden'],
    avoid:[[-38.7,-19.3,-7.7,1.7],[-18.2,-7.8,-9.2,0.2],[-31.4,-24.6,1.3,4],[-23.4,-19.4,1.3,4]]});
  roof({...roofO,x0:-39.3,x1:-18.7,z0:-8.3,z1:2.3,y:27.8,parapet:0.6,coat:FK.coatGray,items:['tank','acs','vent'],avoid:[[-34.6,-23.4,-6.1,0.1]]});
  roof({...roofO,x0:-34.5,x1:-23.5,z0:-6,z1:0,y:31.2,parapet:0.3,coat:FK.coatGray,items:['antenna']});
  roof({x0:-16.3,x1:-9.7,z0:-7.3,z1:-1.7,y:37.55,parapet:0.4,color:'#e4ddd2',cap:'#a8786d',items:['antenna','vent']});
}

export default defineBuilding({
  id: 'research-building',
  name: '研究大樓',
  build,
  map: [{ x: -27, z: -3, w: 16, d: 11, color: '#e2ddd5', label: '研究大樓' }],
});
