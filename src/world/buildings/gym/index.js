/**
 * 體育館與旁邊的球場、大榕樹、椰子樹。
 */
import * as THREE from 'three';
import { scene } from '../../../core/engine.js';
import { BOX, GRAD, basic, block, canvasTex, hText, outline, toon } from '../../../render/kit.js';
import { circC, obbC } from '../../../core/collision.js';
import { banyan, palm } from '../../vegetation.js';
import { toW } from '../../building-kit.js';
import { FK, detail, downpipe, roof, wall, windows } from '../../facade-kit.js';
import { defineBuilding } from '../../registry.js';
import { R, buildInterior, interiorClamp, interiorLight, interiorZone } from './interior.js';

// 這棟建築的位置與尺寸（地圖、碰撞、高度判斷都會用到）
const GYM={x:114,z:-156,th:-1.25};
const xz=([x,z])=>({x,z});
const gymLocal=(x,z)=>{ const dx=x-GYM.x, dz=z-GYM.z, c=Math.cos(GYM.th), s=Math.sin(GYM.th); return [dx*c-dz*s, dx*s+dz*c]; };
function gymH(x,z){ const [lx,lz]=gymLocal(x,z); if(Math.abs(lx)>23) return null;
  if(lz>=10&&lz<=16.6) return 1.6; if(lz>16.6&&lz<=20.2) return Math.max(0,1.6-0.2*Math.ceil((lz-16.6)/0.45)); return null; }

/** 外觀細節：大屋頂的金屬浪板與設備、兩側附屬屋頂、高窗、階梯扶手與門口小物（只加外觀） */
function addDetails(){
  const T=GYM;
  /* 中央高起的屋頂（頂面 14.6，x -12～12、z -11～9）：浪板肋條、屋脊、通風器 */
  detail(()=>{
    const W=wall(0,-1,24,14,15,'+z',T);
    for(let u=-11.2;u<=11.3;u+=1.6) W.box(u,14.66,0,0.14,0.12,19.6,FK.metal);
    W.box(0,14.76,0,23.8,0.24,0.5,FK.steel,true,0.02);
    [-9,9].forEach(z=>W.box(0,14.66,z+(z<0?-0.85:0.85),24.2,0.14,0.3,FK.frame));
    [-8,-2.6,2.6,8].forEach(u=>{ W.box(u,15.0,0,0.9,0.4,0.9,FK.metal,true,0.02); W.box(u,15.27,0,1.2,0.14,1.2,FK.steel,true); });
  },{ on:13.6 });
  /* 外圈平台（頂面 13.63）：冷氣主機、管線、水塔、邊緣欄杆 */
  [[-16.2,-12.2,-13.6,13.6],[12.2,16.2,-13.6,13.6]].forEach(([x0,x1,z0,z1],i)=>roof({ x0,x1,z0,z1, y:13.6, T, parapet:0, coat:null, seed:i, items:i?['acs','acs','vent','pipes','tank']:['acs','vent','vent','pipes','hut'] }));
  roof({ x0:-12, x1:12, z0:-14.1, z1:-11.1, y:13.6, T, parapet:0, coat:null, items:['acs','pipes','vent'] });
  detail(()=>{
    [[0,14.2,32,'+z'],[0,-13.9,32,'-z'],[-16.1,0.15,28,'-x'],[16.1,0.15,28,'+x']].forEach(([x,z,w,f])=>{
      const W=wall(x,z,w,13.6,14.4,f,T); W.box(0,14.3,0,w,0.08,0.08,FK.steel);
      for(let u=-w/2+0.1;u<=w/2;u+=2) W.box(u,13.95,0,0.08,0.7,0.08,FK.steel);
    });
  },{ on:13.6 });
  /* 兩側附屬量體的屋頂（高 6.5） */
  [-1,1].forEach((s,i)=>roof({ x0:s<0?-23.2:18.9, x1:s<0?-18.9:23.2, z0:-12, z1:10, y:6.5, T, parapet:0.45, coat:i?FK.coat:FK.coatGray, seed:5+i, items:['acs','vent','vent','pipes','tank'] }));
  /* 傾斜側牆上方的高窗：順著梯形斜度貼在牆面上 */
  detail(()=>{
    const tilt=Math.atan(3/11.7), y=9.4, x=19-3*(y-1.6)/11.7;
    [-1,1].forEach(s=>{
      for(let z=-11;z<=8;z+=3.8){
        const W=wall(s*x,z,2.6,y-1,y+1,s>0?'+x':'-x',T);
        const tip=m=>{ m.rotation.order='YXZ'; m.rotation.x=-tilt; };
        tip(W.put(BOX,0,y,0.03,2.6,1.6,0.12,FK.dark)); tip(W.put(BOX,0,y,0.09,0.08,1.6,0.06,FK.frame));
        W.box(0,y+0.95,0.02,2.9,0.12,0.45,FK.frame,true); W.box(0,y-0.88,0.3,2.8,0.1,0.3,FK.sill);
      }
    });
  });
  /* 背面：一排高窗、後門、落水管 */
  const back=wall(0,-14,32,1.6,13.3,'-z',T);
  detail(()=>{
    for(let u=-12;u<=12;u+=4){ back.box(u,9.2,0.04,2.4,2,0.06,FK.dark); back.box(u,9.2,0.09,0.08,2,0.05,FK.frame); back.box(u,10.3,0.25,2.8,0.12,0.5,FK.frame,true); back.box(u,8.12,0.14,2.6,0.1,0.28,FK.sill); }
    [-9,9].forEach(u=>{ back.box(u,1.15,0.06,1.8,2.2,0.1,FK.door); back.box(u,2.4,0.45,2.6,0.14,0.9,FK.frame,true); });
  });
  [-15.6,15.6].forEach(u=>downpipe(back,u,1.6,13));
  /* 附屬量體正面的窗框與落水管 */
  [-1,1].forEach(s=>{
    windows(wall(s*21.6,10.07,3.4,1.7,3.9,'+z',T),{ cols:1, rows:1, win:[0,0,1,1], mull:2, rail:true, jamb:0.1 });
    downpipe(wall(s*21.6,10,4,0,6.4,'+z',T),s*1.9,0,6.4);
  });
  /* 門廊玻璃門的門框與把手、黃牆前的花台、公佈欄、平台兩端扶手 */
  detail(()=>{
    const G=wall(0,10.02,18.8,1.6,9.5,'+z',T);
    [-6.2,0,6.2].forEach(u=>{ [-1.15,0,1.15].forEach(d=>G.box(u+d,3.0,0.05,0.1,2.8,0.08,FK.steel)); G.box(u,4.45,0.05,2.4,0.12,0.1,FK.steel); [-0.22,0.22].forEach(d=>G.box(u+d,2.8,0.13,0.07,0.6,0.07,FK.frame)); });
    const F=wall(0,14.03,38,1.6,6,'+z',T);
    [-11.3,11.3].forEach(u=>{ F.box(u,1.9,0.34,2.6,0.6,0.6,FK.concrete,true,0.02); [-0.8,0,0.8].forEach(d=>F.box(u+d,2.34,0.34,0.6,0.45,0.5,FK.plant,true)); });
    [-15,15].forEach(u=>{ F.box(u,3.3,0.06,2.6,1.6,0.1,FK.door,true,0.02); F.box(u,3.3,0.12,2.35,1.35,0.03,FK.frame); [[-0.7,'#e8c547'],[0,'#7fae88'],[0.7,'#d4915a']].forEach(([d,c])=>F.box(u+d,3.35,0.145,0.55,0.8,0.02,c)); });
    [-1,1].forEach(s=>{ const R=wall(s*22.8,16.6,4,0,2.6,s>0?'+x':'-x',T);
      for(let i=0;i<=4;i++){ const z=i*0.9, h=1.6-0.2*Math.ceil(z/0.45); R.box(-s*z,h+0.45,0,0.07,0.9,0.07,FK.metal); }
      const m=R.put(BOX,-s*1.8,1.7,0,Math.hypot(3.6,1.6),0.08,0.08,FK.steel); m.rotation.order='YXZ'; m.rotation.z=-s*Math.atan(1.6/3.6); });
  });
}

function build() {
  /* ---------- 體育館：倒梯形正面、內凹門廊與斜撐柱、黃色條紋牆、整排階梯 ---------- */
  const gymG=new THREE.Group();
  gymG.position.set(GYM.x,0,GYM.z);
  gymG.rotation.y=GYM.th;
  scene.add(gymG);
  const obbL=(x0,x1,z0,z1)=>{ const w=toW(GYM,(x0+x1)/2,(z0+z1)/2); obbC(w[0],w[1],(x1-x0)/2,(z1-z0)/2,GYM.th); };
  const gTileTex=canvasTex(64,64,(g,w,h)=>{ g.fillStyle='#efefec'; g.fillRect(0,0,w,h); g.strokeStyle='#d8d8d4'; g.lineWidth=1; for(let i=0;i<=w;i+=8){ g.beginPath(); g.moveTo(i,0); g.lineTo(i,h); g.stroke(); g.beginPath(); g.moveTo(0,i); g.lineTo(w,i); g.stroke(); } },[0.5,0.5]);
  const GTILE=new THREE.MeshToonMaterial({map:gTileTex,gradientMap:GRAD});
  const GTRIM=toon('#5d6b78');
  const trap=(b,t,y0,y1)=>{ const s=new THREE.Shape(); s.moveTo(-b,y0); s.lineTo(b,y0); s.lineTo(t,y1); s.lineTo(-t,y1); s.closePath(); return s; };
  function gExtrude(shape,depth,mat,z,out){ const g=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false}); const m=new THREE.Mesh(g,mat); m.position.z=z; m.castShadow=m.receiveShadow=true; gymG.add(m); if(out) outline(m,out); return m; }
  /* 主量體：依照片比例，底寬 38、頂寬 32、高 11.7 的梯形（上窄下寬） */
  block(0,0.8,-2,38,1.6,24,'#e6e6e2',0,gymG);
  gExtrude(trap(19,16,1.6,13.3),24,GTILE,-14,0.12);
  { const front=trap(19,16,1.6,13.3); const hole=new THREE.Path(); hole.moveTo(-9.4,1.6); hole.lineTo(-9.4,9.5); hole.lineTo(9.4,9.5); hole.lineTo(9.4,1.6); hole.closePath(); front.holes.push(hole);
    gExtrude(front,4,GTILE,10,0.08); }
  [-1,1].forEach(s=>{ const e=new THREE.Mesh(BOX,GTRIM); e.scale.set(0.45,12.1,0.4); e.position.set(s*17.5,7.45,14.1); e.rotation.z=s*Math.atan(3/11.7); gymG.add(e); });
  block(0,13.45,0.15,32.6,0.35,28.6,GTRIM,0.03,gymG);
  block(0,14.1,-1,24,1,20,'#c9ced3',0.04,gymG);
  /* 門廊內：後牆玻璃、頂部高窗、白色橫樑、六根斜撐柱 */
  { const gl=canvasTex(256,128,(g,w,h)=>{ g.fillStyle='#27313a'; g.fillRect(0,0,w,h); g.fillStyle='#4c5d6a'; for(let x=0;x<w;x+=32) g.fillRect(x+4,10,24,h-20); g.fillStyle='#3a4650'; g.fillRect(0,h/2-3,w,6); },[3,1]);
    const p=new THREE.Mesh(new THREE.PlaneGeometry(18.8,7.9),new THREE.MeshToonMaterial({map:gl,gradientMap:GRAD})); p.position.set(0,5.55,10.02); gymG.add(p);
    const cw=canvasTex(512,64,(g,w,h)=>{ g.fillStyle='#f4f4f1'; g.fillRect(0,0,w,h); g.fillStyle='#2b343c'; for(let x=4;x<w;x+=21) g.fillRect(x,10,15,44); });
    const q=new THREE.Mesh(new THREE.PlaneGeometry(18.8,1.1),basic({map:cw})); q.position.set(0,8.9,12.6); gymG.add(q);
    const ceil=new THREE.Mesh(new THREE.PlaneGeometry(18.8,4),toon('#8d949a')); ceil.rotation.x=Math.PI/2; ceil.position.set(0,9.49,12); gymG.add(ceil); }
  block(0,7.95,13.4,18.8,0.8,1.2,'#f4f4f1',0.03,gymG);
  block(0,9.35,12.6,18.8,0.3,0.3,'#f4f4f1',0,gymG);
  const GCOLS=[-7.8,-4.7,-1.6,1.6,4.7,7.8];
  GCOLS.forEach(x=>{
    block(x,4.6,13.2,0.75,6,0.75,'#f4f4f1',0.03,gymG);
    [-1,1].forEach(s=>{ const st=new THREE.Mesh(BOX,toon('#f4f4f1')); st.scale.set(0.3,1.5,0.5); st.position.set(x+s*0.55,7.0,13.2); st.rotation.z=-s*0.75; st.castShadow=true; gymG.add(st); outline(st,0).scale.set(1.15,1.05,1.1); });
  });
  /* 黃色條紋牆 */
  const yTex=canvasTex(128,256,(g,w,h)=>{ g.fillStyle='#efc21b'; g.fillRect(0,0,w,h);
    let r=7; const rnd=()=>{ r=(r*9301+49297)%233280; return r/233280; };
    for(let c=0;c<5;c++) for(let k=0;k<3;k++){ const x=10+c*24+rnd()*6, y=10+k*80+rnd()*30, l=26+rnd()*22; g.fillStyle=(c+k)%2?'#ffffff':'#1d1d1d'; g.fillRect(x,y,4,l); } });
  [-1,1].forEach(s=>{ const p=new THREE.Mesh(new THREE.PlaneGeometry(3.75,8.4),new THREE.MeshToonMaterial({map:yTex,gradientMap:GRAD})); p.position.set(s*11.28,5.8,14.03); gymG.add(p); });
  /* 館名 */
  { const nt=hText('體育館','#1f1f1f','900 120px "Noto Serif TC","Songti TC",serif',900,170,120);
    const p=new THREE.Mesh(new THREE.PlaneGeometry(10.5,1.7),basic({map:nt,transparent:true})); p.position.set(0,10.75,14.04); gymG.add(p); }
  /* 兩側較低的附屬量體 */
  [-1,1].forEach(s=>{ const sh=new THREE.Shape(); sh.moveTo(0,0); sh.lineTo(6*s,0); sh.lineTo(4.6*s,6.5); sh.lineTo(0,6.5); sh.closePath();
    const g=new THREE.ExtrudeGeometry(sh,{depth:22,bevelEnabled:false}); const m=new THREE.Mesh(g,GTILE); m.position.set(s*18.6,0,-12); m.castShadow=m.receiveShadow=true; gymG.add(m); outline(m,0.08);
    block(s*21.6,2.8,10.02,3.4,2.2,0.1,'#3a454f',0,gymG); });
  /* 門前平台與整排階梯（高 1.6，八階） */
  block(0,0.8,13.3,46,1.6,6.6,'#d7d3ca',0.03,gymG);
  for(let i=1;i<=8;i++){ const h=1.6-0.2*i; if(h<=0) break; block(0,h/2,16.6+0.45*(i-0.5),46,h,0.45,i%2?'#cfcac0':'#d9d5cc',0.01,gymG); }
  /* 碰撞 */
  obbL(-19.3,19.3,-14,10);
  obbL(-19.3,-9.4,10,14);
  obbL(9.4,19.3,10,14);
  obbL(-24.8,-18.6,-12,10);
  obbL(18.6,24.8,-12,10);
  GCOLS.forEach(x=>{ const w=toW(GYM,x,13.2); circC(w[0],w[1],0.5); });
  /* 旁邊的綠色球場與椰子樹 */
  // 綠色小球場（夾在體育館側翼和沿溪道路之間，縮小以免壓到道路）
  { const CX=-27, CZ=9, CW=6, CD=8;
    const ct=new THREE.Mesh(new THREE.PlaneGeometry(CW,CD),toon('#4f9f6a')); ct.rotation.x=-Math.PI/2; ct.position.set(CX,0.03,CZ); ct.receiveShadow=true; gymG.add(ct);
    const ln=(w,d,x,z)=>{ const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),toon('#ffffff')); m.rotation.x=-Math.PI/2; m.position.set(x,0.04,z); gymG.add(m); };
    ln(CW-0.6,0.1,CX,CZ+CD/2-0.3); ln(CW-0.6,0.1,CX,CZ-CD/2+0.3); ln(0.1,CD-0.6,CX-CW/2+0.3,CZ); ln(0.1,CD-0.6,CX+CW/2-0.3,CZ); ln(CW-0.6,0.1,CX,CZ);
    // 照片：體育館前大階梯旁（往跑道那側）是一棵大榕樹和草坡，另一側是椰子樹
    { const w=toW(GYM,-29,19.5); banyan(w[0],w[1],1); }
    [[26,18],[30,16],[34,14]].forEach(([lx,lz])=>{ const w=toW(GYM,lx,lz); palm(w[0],w[1],8+Math.random()*1.5); }); }
  addDetails();
}

export default defineBuilding({
  id: 'gym',
  name: '體育館',
  build,
  heightAt: gymH,
  zones: [{ priority: 60, test: p => Math.hypot(p.x - GYM.x, p.z - GYM.z) < 27 ? '體育館' : null }],
  map: [{ x: 114, z: -156, w: 36, d: 28, color: '#d6dadd', label: '體育館' }],
  // 室內：一樓大廳 → 柵欄門 → 一樓球場（interior.js）。打球的人和投籃挑戰在 systems/gym
  interior: {
    build: buildInterior,
    light: interiorLight,
    background: '#1c1f2b',
    // 門口在內凹門廊裡（建築自己的座標 z = 12），出來站在門廊前的平台上，面向外面
    entrance: { ...xz(toW(GYM, 0, 12.2)), r: 3, label: '進入體育館' },
    spawn: { x: 0, z: R.z1 - 2, yaw: 0, pitch: 0.22, face: Math.PI },
    exit: { x: 0, z: R.z1 - 0.6, r: 2.4, label: '離開體育館' },
    returnTo: { ...xz(toW(GYM, 0, 15.2)), face: GYM.th, yaw: GYM.th + Math.PI, pitch: 0.3 },
    bounds: { x0: R.x0 + 0.4, x1: R.x1 - 0.4, z0: R.z0 + 0.4, z1: R.z1 - 0.4 },
    camera: { x0: R.x0 + 0.3, x1: R.x1 - 0.3, z0: R.z0 + 0.3, z1: R.z1 - 0.2, ceil: 9, maxDist: 6.5 },
    zone: interiorZone,
    clamp: interiorClamp,
  },
});
