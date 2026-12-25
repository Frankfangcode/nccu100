/**
 * 樹與椰子樹的產生器，以及大道兩旁的植栽。
 */
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { SPH, mk, toon } from '../render/kit.js';
import { circC, colliders } from '../core/collision.js';
import { inLot } from './layout.js';
import { asPrefab } from './prefabs/index.js';
import { inPhotoDistrict } from './photo-district.js';
import { LOOK2, LOOK_RO } from '../render/look.js';

/* ---------- 樹、椰子、路燈 ---------- */
const TRUNK=new THREE.CylinderGeometry(0.2,0.3,2.6,7);
/* look v2：樹冠改用較圓滑的球；LOOK_RO：保留低多邊形二十面體（SPH），搭配粉櫻與翠綠雙色系 */
const CROWN=LOOK2?new THREE.IcosahedronGeometry(1,2):SPH;
const greens=LOOK_RO?['#2f8037','#439c43','#58b550']:(LOOK2?['#3f9a4b','#56b651','#7ccf5c']:['#4c9a47','#5cb150','#6bc35b']);
const sakuras=['#cf6c95','#df85ab','#eba0c0'];
const LOBE2=[0,1,1,2];
const SAKURA_TREES=[];
function isSakuraAt(x,z){
  if(!LOOK_RO) return false;
  // 噴水池廣場對角兩棵與溪畔／步道定點櫻花樹（純依既有座標決定，不新增或搬移任何樹）
  if((Math.abs(x+10.5)<0.5&&Math.abs(z+24.5)<0.5)||(Math.abs(x-10.5)<0.5&&Math.abs(z+39.5)<0.5)) return true;
  const h=Math.abs(Math.sin(x*12.9898+z*78.233)*43758.5453);
  return (h-Math.floor(h))<0.24;
}
/**
 * 會擋鏡頭的樹冠清單：{ x, z, r 樹冠半徑, y0 樹冠底, y1 樹冠頂, parts 會變透明的網格 }
 * systems/foliage-fade.js 每一幀檢查，擋在鏡頭和主角中間的樹冠會淡掉。
 */
const FOLIAGE=[];
function tree(x,z,s){
  if(inPhotoDistrict(x,z)) return;
  if(inLot(x,z)) return;
  // 樹、椰子樹、榕樹都是預製物件（world/prefabs）：同款一次畫完；擋視線時用 setFade 淡掉樹冠
  s=s||1; const parts=[];
  const pink=isSakuraAt(x,z), pal=pink?sakuras:greens;
  if(pink) SAKURA_TREES.push({x,z,s});
  const pf=asPrefab(()=>{
    const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=Math.random()*6; scene.add(g);
    const tr=mk(TRUNK,toon(LOOK_RO?(pink?'#4a332a':'#593f2e'):'#7a5a43'),0,1.3,0,{parent:g,out:0.05}); tr.scale.setScalar(s); tr.position.y=1.3*s;
    [[0,3.6,0,1.8],[1.1,3.1,0.3,1.25],[-0.9,3.3,-0.4,1.3],[0.2,4.6,-0.2,1.15]].forEach((b,i)=>{
      const m=mk(CROWN,toon(pal[(LOOK2||LOOK_RO)?LOBE2[i]:(i+Math.floor(Math.abs(x)))%3]),b[0]*s,b[1]*s,b[2]*s,{parent:g,out:LOOK2?0.05:0.1}); m.scale.setScalar(b[3]*s); parts.push(m);
    });
  },{fade:()=>parts});
  FOLIAGE.push({x,z,r:2.3*s,y0:1.9*s,y1:5.8*s,parts,setFade:pf.setFade,setVisible:pf.setVisible,isVisible:pf.isVisible});
  circC(x,z,0.4*s); FOLIAGE[FOLIAGE.length - 1].collider = colliders[colliders.length - 1];
}
const FROND=new THREE.ConeGeometry(0.34,3.6,4);
FROND.rotateX(Math.PI/2);
FROND.translate(0,0,1.8);
/** LOOK_RO 的椰子葉：中脈微微隆起、往外彎垂、邊緣有鋸齒小葉的長葉片（取代原本的直錐）。y 會被葉片縮放壓扁，所以這裡先放大。 */
function frondLeaf(){
  const N=12, top=[], v=[];
  for(let i=0;i<=N;i++){ const t=i/N, z=3.8*t, y=(0.50*t-1.15*t*t)/0.21, w=0.36*Math.pow(Math.sin(Math.PI*Math.min(1,0.12+t*0.88)),0.6)*(i%2?0.70:1.10)*(i===N?0:1);
    top.push([[-w,y-w*1.1,z+(i%2?0:0.24)],[0,y,z],[w,y-w*1.1,z+(i%2?0:0.24)]]); }
  for(let i=0;i<N;i++) for(const k of [0,1]){ const a=top[i][k], b=top[i][k+1], c=top[i+1][k+1], d=top[i+1][k];
    v.push(...a,...d,...c,...a,...c,...b, ...a,...c,...d,...a,...b,...c); }   // 正反兩面都有，從下往上看也不會破
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(v,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(v.length/3*2),2)); g.computeVertexNormals(); return g;
}
const LEAF=LOOK_RO?frondLeaf():FROND;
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
    const n=fan?13:(LOOK_RO?11:9), off=Math.random()*6;
    for(let i=0;i<n;i++){ const p=new THREE.Group(); p.rotation.order='YXZ'; p.rotation.y=off+i/n*Math.PI*2; p.rotation.x=fan?(-0.5+Math.random()*0.9):(LOOK_RO?((i%2?-0.42:0.02)+Math.random()*0.34):(-0.15+Math.random()*0.8)); crown.add(p);
      const f=mk(LEAF,toon(i%2?'#4f9a3e':'#5fae46'),0,0,0,{parent:p});
      if(fan) f.scale.set(2.6,0.2,0.5+Math.random()*0.15); else f.scale.set(1.7,0.22,1+Math.random()*0.25); }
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

export { FOLIAGE, SAKURA_TREES, banyan, palm, palms, tree };
