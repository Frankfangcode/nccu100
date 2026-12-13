/**
 * 樹與椰子樹的產生器，以及大道兩旁的植栽。
 */
import * as THREE from 'three';
import { sequence } from './exterior-materials.js';
import { scene } from '../core/engine.js';
import { SPH, mk, toon } from '../render/kit.js';
import { circC, colliders } from '../core/collision.js';
import { inLot } from './layout.js';
import { asPrefab } from './prefabs/index.js';
import { inPhotoDistrict } from './photo-district.js';

/* ---------- 樹、椰子、路燈 ---------- */
const TRUNK=new THREE.CylinderGeometry(0.2,0.3,2.6,7);
const greens=['#46795a','#669350','#88a958'];
/**
 * 會擋鏡頭的樹冠清單：{ x, z, r 樹冠半徑, y0 樹冠底, y1 樹冠頂, parts 會變透明的網格 }
 * systems/foliage-fade.js 每一幀檢查，擋在鏡頭和主角中間的樹冠會淡掉。
 */
// 內層採二十面體，外圈用四個傾斜的八面體與八片葉尖。
// 以頂點色分出樹蔭和新葉。同區不同朝向的樹可以一起繪製與投影，仍可逐棵淡出。
function clusteredCrown(){
  const rand=sequence(711);
  const core=new THREE.IcosahedronGeometry(1,0).attributes.position;
  const lobe=new THREE.OctahedronGeometry(1,0).attributes.position;
  const v=[], colors=[];
  const palette=greens.map(c=>new THREE.Color(c));
  function vertex(x,y,z,value){
    v.push(x,y,z);
    const k=Math.min(1,Math.max(0,y+.42+.23*x));
    const c=palette[k>.52?1:0].clone().lerp(palette[k>.52?2:1],k>.52?(k-.52)/.48:k/.52);
    colors.push(c.r*value,c.g*value,c.b*value);
  }
  for(let i=0;i<core.count;i++){
    vertex(.98*core.getX(i),.74*core.getY(i),.98*core.getZ(i),.83);
  }
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2+rand()*.5, y=rand()*.45-.18;
    const r=.42+.2*rand(), d=.6+.11*rand();
    for(let k=0;k<lobe.count;k++){
      const x=lobe.getX(k),z=lobe.getZ(k);
      vertex(Math.cos(a)*d+r*x,y+r*(.82*lobe.getY(k)+.22*x-.15*z),Math.sin(a)*d+r*z,1.01);
    }
  }
  for(let i=0;i<8;i++){
    const a=i*2.4,u=Math.cos(a),w=Math.sin(a),x=u*.67,z=w*.67,y=.14+rand()*.35;
    vertex(x-.12*w,y,z+.12*u,.97);
    vertex(x+.12*w,y,z-.12*u,.97);
    vertex(x+u*.31,y-.04+rand()*.19,z+w*.31,1.28);
  }
  const geom=new THREE.BufferGeometry();
  geom.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
  geom.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geom.computeVertexNormals(); return geom;
}
const CROWN=clusteredCrown();
const foliageMaterial=toon('#f4f4ee',{vertexColors:true});
const FOLIAGE=[];
// 加大行道樹的上層樹冠。樹幹僅位於原有的花台、綠籬裡，沿用其碰撞。
// 不呼叫 tree()，避免再建立樹幹碰撞或更動遊戲的亂數序列。
function shadeTree(x,z,h){
  const parts=[];
  const pf=asPrefab(()=>{
    const trunk=mk(TRUNK,toon('#635044'),x,h*.34,z);
    trunk.scale.set(1.2,h*.68/2.6,1.2);
    const rand=sequence(Math.round(100*x+67*z));
    // 正門左側往校內伸展，留出看校名碑的視線。
    const lean=z>0&&x<0?3.65:0;
    for(let k=0;k<13;k++){
      const a=k*2.4+rand()*.66, d=(k<8?.23+.12*rand():.14*rand())*h;
      const u=Math.cos(a), v=Math.sin(a);
      const dx=u*d+lean,dz=v*d-lean*.43;
      const y=h*((k<8?.74:.98)+.2*rand());
      if(k<8){
        const branch=new THREE.Vector3(dx,y-.46*h,dz);
        const b=mk(TRUNK,toon('#635044'),x+dx*.5,h*.46+branch.y*.5,z+dz*.5);
        b.scale.set(.46,branch.length()/2.6,.46);
        b.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),branch.normalize());
      }
      const m=mk(CROWN,foliageMaterial,x+dx,y,z+dz);
      m.rotation.set(.12*rand(),a,.35*rand()-.18);
      m.scale.set((.19+.12*rand())*h,(.16+.1*rand())*h,(.15+.13*rand())*h); parts.push(m);
    }
  },{fade:()=>parts});
  FOLIAGE.push({x,z,r:.67*h,y0:.46*h,y1:1.47*h,parts,setFade:pf.setFade,setVisible:pf.setVisible,isVisible:pf.isVisible});
}
for(const s of [-1,1]){
  shadeTree(s*11.5,-68,10.4+s*.84);
  shadeTree(s*17.85,12,10.94+s*1.32);
}
shadeTree(23.5,12,11.9);

function tree(x,z,s){
  if(inPhotoDistrict(x,z)) return;
  if(inLot(x,z)) return;
  // 樹、椰子樹、榕樹都是預製物件（world/prefabs）：同款一次畫完；擋視線時用 setFade 淡掉樹冠
  s=s||1; const parts=[];
  const canopy=Math.abs(x)<11&&z<0?1.6:1;
  const pf=asPrefab(()=>{
    const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=Math.random()*6; scene.add(g);
    const tr=mk(TRUNK,toon('#7a5a43'),0,1.3,0,{parent:g,out:0.05}); tr.scale.set(s,s*canopy,s); tr.position.y=1.3*s*canopy;
    [[0,3.6,0,1.8],[1.1,3.1,0.3,1.25],[-0.9,3.3,-0.4,1.3],[0.2,4.6,-0.2,1.15]].forEach((b,i)=>{
      const m=mk(CROWN,foliageMaterial,b[0]*s*canopy,b[1]*s*canopy,b[2]*s*canopy,{parent:g}); m.rotation.y=x*.57+i*1.7; m.scale.setScalar(b[3]*s*canopy); parts.push(m);
    });
  },{fade:()=>parts});
  FOLIAGE.push({x,z,r:2.3*s*canopy,y0:1.9*s*canopy,y1:5.8*s*canopy,parts,setFade:pf.setFade,setVisible:pf.setVisible,isVisible:pf.isVisible});
  circC(x,z,0.4*s); FOLIAGE[FOLIAGE.length - 1].collider = colliders[colliders.length - 1];
}
// 一支葉軸加兩排逐漸下垂的小葉，所有椰樹共用幾何與原有的搖擺／淡出。
function palmLeaf() {
  const points=[];
  const stem=t=>[0,3.6*t*(1-t)-.42*t,3.42*t];
  for(let i=0;i<7;i++){
    const t=i/7;
    const a=stem(t), b=stem(t+1/7);
    for(const s of [-1,1]){
      const w=s*(.055+.28*Math.sin(Math.PI*t)**.7);
      const tip=[w,a[1]-Math.abs(w)*.9,a[2]+.54];
      const end=[w*.81,b[1]-Math.abs(w)*.97,b[2]+.26];
      points.push(...a,...tip,...b,...b,...tip,...end);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geo.computeVertexNormals();
  return geo;
}
const FROND=palmLeaf();

// 預製物件依實例原點與最大縮放建立區塊球體。葉片從葉柄伸向外側，
// 要用原點到最遠葉尖的半徑，才能涵蓋任意風向的旋轉與不對稱的樹冠。
for(const geometry of [CROWN,FROND]){
  const points=geometry.attributes.position;
  const point=new THREE.Vector3();
  let r2=0;
  for(let i=0;i<points.count;i++) r2=Math.max(r2,point.fromBufferAttribute(points,i).lengthSq());
  geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(),Math.sqrt(r2));
}

const palms=[];
const PALM_NECK=new THREE.CylinderGeometry(0.27,0.25,1.5,9);
const trunkCache=new Map();
function palmTrunk(fan,hh){ const k=(fan?'f':'p')+hh; if(!trunkCache.has(k)) trunkCache.set(k,new THREE.CylinderGeometry(fan?0.22:0.24,fan?0.3:0.34,hh,9)); return trunkCache.get(k); }
function palm(x,z,h,fan){
  if(inPhotoDistrict(x,z)) return;
  if(inLot(x,z)) return;
  h=h||9; let crown=null;
  const pf=asPrefab(()=>{
    const g=new THREE.Group(); g.position.set(x,0,z); scene.add(g);
    // 樹幹高度取到 0.5 公尺共用形狀，才能合批
    const hh=Math.round(h*2)/2;
    mk(palmTrunk(fan,hh),toon(fan?'#8f7c66':'#cfc7b8'),0,hh/2,0,{parent:g,out:0.04});
    if(!fan) mk(PALM_NECK,toon('#7ea84c'),0,h+0.7,0,{parent:g,out:0.03});
    crown=new THREE.Group(); crown.position.y=fan?h:h+1.4; g.add(crown);
    const n=fan?13:9, off=Math.random()*6;
    for(let i=0;i<n;i++){ const p=new THREE.Group(); p.rotation.order='YXZ'; p.rotation.y=off+i/n*Math.PI*2; p.rotation.x=fan?(-0.5+Math.random()*0.9):(-0.15+Math.random()*0.8); crown.add(p);
      const f=mk(FROND,toon(i%2?'#337052':'#83a44e',{side:THREE.DoubleSide}),0,0,0,{parent:p});
      if(fan) f.scale.set(2.6,.63,0.5+Math.random()*0.15); else f.scale.set(1.7,.9,1+Math.random()*0.25); }
  },{fade:()=>crown.children.map(p=>p.children[0]),sway:()=>crown});
  const top=crown.position.y;
  FOLIAGE.push({x,z,r:fan?2.6:3.4,y0:top-(fan?1.6:2.2),y1:top+1.4,parts:crown.children.map(p=>p.children[0]),setFade:pf.setFade,setVisible:pf.setVisible,isVisible:pf.isVisible});
  palms.push(crown); circC(x,z,0.4); FOLIAGE[FOLIAGE.length - 1].collider = colliders[colliders.length - 1];
}
[[-14,-68],[14,-68],[-17,-60],[16,-58]].forEach(p=>palm(p[0],p[1],8.5+Math.random()));
[-1,1].forEach(s=>{
  [[15,-22.5],[21,-23],[15,-41.5],[21,-41]].forEach(p=>palm(s*p[0],p[1],9+Math.random()*1.5));
  [[17.5,-27.5],[17.5,-36.5]].forEach(p=>palm(s*p[0],p[1],3.8+Math.random(),true));
});
[[-42,16.9],[-30,16.9],[30,16.9],[42,16.9]].forEach(p=>tree(p[0],p[1],0.95));
[[-36,7.5],[-29,7.5],[-21.5,7.3],[10,-5],[-10.5,-24.5],[10.5,-24.5],[-10.5,-39.5],[10.5,-39.5],[-9.5,-58],[9.5,-60],[-30,-62],[28,-60],[45,-48],[31,-55]].forEach(p=>tree(p[0],p[1],0.9+Math.random()*0.3));

/** 大榕樹：粗樹幹、垂下來的氣根、又寬又扁的樹冠（體育館前那棵） */
const ROOT=new THREE.CylinderGeometry(0.035,0.05,1,4);
function banyan(x,z,s){
  if(inLot(x,z)) return;
  s=s||1; const parts=[];
  const pf=asPrefab(()=>{
  const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=Math.random()*6; scene.add(g);
  const trunkMat=toon('#8a7a62');
  mk(new THREE.CylinderGeometry(0.55,0.85,4.2,9),trunkMat,0,2.1*s,0,{parent:g,out:0.05}).scale.setScalar(s);
  [[1.2,0.4],[-1,0.6],[0.3,-1.2]].forEach(([dx,dz])=>{ const b=mk(new THREE.CylinderGeometry(0.22,0.35,3.2,7),trunkMat,dx*0.9*s,3.6*s,dz*0.9*s,{parent:g,out:0.04}); b.rotation.set(dz*0.45,0,-dx*0.45); b.scale.setScalar(s); });
  [[0,5.2,0,3.4,0.6],[2.6,4.8,0.6,2.4,0.55],[-2.5,4.9,-0.4,2.5,0.55],[0.6,5,2.4,2.3,0.55],[-0.4,5.1,-2.5,2.3,0.55],[0,6.1,0,2.4,0.6]].forEach(([dx,y,dz,r,sy],i)=>{
    const m=mk(SPH,toon(['#6f8f4e','#7a9a55','#668548'][i%3]),dx*s,y*s,dz*s,{parent:g,out:0.1}); m.scale.set(r*s,r*sy*s,r*s); parts.push(m); });
  for(let i=0;i<14;i++){ const a=Math.random()*Math.PI*2, d=(1+Math.random()*3)*s, h=(1.6+Math.random()*2.2)*s;
    const r=mk(ROOT,toon('#8f8068'),Math.cos(a)*d,4.3*s-h/2,Math.sin(a)*d,{parent:g}); r.scale.y=h; }
  },{fade:()=>parts});
  FOLIAGE.push({x,z,r:4.2*s,y0:3.6*s,y1:7.4*s,parts,setFade:pf.setFade,setVisible:pf.setVisible,isVisible:pf.isVisible});
  circC(x,z,0.9*s); FOLIAGE[FOLIAGE.length - 1].collider = colliders[colliders.length - 1];
}

// three r149 的實例網格預設不做視錐裁切。待戶外預製物件同步建好後，
// 只啟用這裡的植栽批次。相機與陰影各用自己的視錐，未建立範圍的批次照舊繪製。
queueMicrotask(()=>{
  const plants=new Set([TRUNK,CROWN,FROND,PALM_NECK,ROOT,...trunkCache.values()]
    .map(geometry=>geometry.attributes.position));
  for(const mesh of scene.children){
    if(!mesh.isInstancedMesh||!mesh.userData.prefab)continue;
    const geometry=mesh.geometry;
    if(geometry.boundingSphere&&plants.has(geometry.attributes.position))mesh.frustumCulled=true;
  }
});

export { FOLIAGE, banyan, palm, palms, tree };
