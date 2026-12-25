/**
 * 綜合院館。
 * 細節零件（facade-kit）：遮陽板、窗台、壁柱、陽台欄杆、屋頂設備與一樓小物，只加外觀。
 */
import * as THREE from 'three';
import { scene } from '../../../core/engine.js';
import { GRAD, block, canvasTex } from '../../../render/kit.js';
import { obbC } from '../../../core/collision.js';
import { toW } from '../../building-kit.js';
import { FK, acUnit, awning, bands, detail, downpipe, pilasters, roof, wall, windows } from '../../facade-kit.js';
import { defineBuilding } from '../../registry.js';

// 這棟建築的位置與尺寸（地圖、碰撞、高度判斷都會用到）
const ZH={x:130,z:-84,th:-2.21};
const C={ band:'#f5e7dc', trim:'#d9b9a7', hut:'#e3c6b4' };

/** 高樓的一面牆：每層窗上一條遮陽板、窗下窗台，兩端與中間壁柱。cols、rows 跟貼圖 repeat 相同。 */
function tallFace(W,cols,rows,{ skip=null, ac=0 }={}){
  windows(W,{ cols, rows, win:[18/128,36/128,90/128,38/128], shade:0.4, sill:0.2, jamb:0, mull:0, shadeColor:C.band, sillColor:C.trim, ac, skip });
}

/** 兩棟高樓的立面、屋頂與一樓細節（座標都是建築自己的） */
function addDetails(){
  const T=ZH;
  // 左棟：x -19～-3、z -7～7、高 48。中間連棟擋住的低樓層不做
  const aF=wall(-11,7,16,0,48,'+z',T), aB=wall(-11,-7,16,0,48,'-z',T), aL=wall(-19,0,14,0,48,'-x',T), aR=wall(-3,0,14,0,48,'+x',T);
  tallFace(aF,6,16,{ skip:(c,r)=>r===0&&c>=2&&c<=3 });
  tallFace(aB,6,16,{ ac:0.06, skip:(c,r)=>r<5&&c<=1 });
  tallFace(aL,6,16,{ ac:0.05 });
  tallFace(aR,6,16,{ skip:(c,r)=>r<5&&c>=3 });
  // 右棟：x 2～16、z -10～6、高 42。正面右半是陽台，窗只做左邊兩格
  const bF=wall(9,6,14,0,42,'+z',T), bB=wall(9,-10,14,0,42,'-z',T), bL=wall(2,-2,16,0,42,'-x',T), bR=wall(16,-2,16,0,42,'+x',T);
  tallFace(bF,5,14,{ skip:(c,r)=>c>=2||r===0 });
  tallFace(bB,5,14,{ ac:0.06 });
  tallFace(bL,5,14,{ skip:(c,r)=>r<5&&c>=2 });
  tallFace(bR,5,14,{ ac:0.05 });
  // 壁柱（牆角與中段）與每四層一條的樓層線
  [aF,aB,aL,aR,bB,bL,bR].forEach(W=>pilasters(W,[-W.w/2+0.2,0,W.w/2-0.2],{ w:0.36, d:0.3, color:C.trim }));
  pilasters(bF,[-6.8,-1.4],{ w:0.36, d:0.3, color:C.trim });
  [aF,aB,aL,aR].forEach(W=>bands(W,[12,24,36,47.8],{ h:0.3, d:0.16, color:C.band }));
  [bB,bL,bR].forEach(W=>bands(W,[12,24,36,41.8],{ h:0.3, d:0.16, color:C.band }));
  downpipe(aL,6.4,0,48); downpipe(bR,-7.4,0,42);
  // 右棟正面陽台的欄杆
  detail(()=>{ const W=wall(13,6.62,7.6,0,42,'+z',T);
    for(let y=4;y<41;y+=3){ W.box(0,y+1.05,0.02,7.6,0.08,0.08,FK.metal); [-3.7,-1.85,0,1.85,3.7].forEach(u=>W.box(u,y+0.62,0.02,0.07,0.9,0.07,FK.metal)); } });
  // 右棟上層量體的帶窗
  [wall(10.5,3,11,42,45,'+z',T), wall(16,-3.5,13,42,45,'+x',T)].forEach(W=>windows(W,{ cols:4, rows:1, win:[6/128,40/128,116/128,34/128], shade:0.45, sill:0.2, jamb:0, mull:3, shadeColor:C.band }));

  /* 屋頂：左棟、右棟（含上層量體）、中間連棟 */
  roof({ x0:-19.2, x1:-2.8, z0:-7.2, z1:7.2, y:48.8, T, parapet:0.9, color:C.trim, coat:FK.coat, avoid:[[-16.4,-9.6,-4.9,0.9]], items:['tank','tank','acs','acs','pipes','vent','vent','antenna'] });
  roof({ x0:2, x1:15.96, z0:-9.96, z1:6, y:42, T, parapet:0.8, color:C.trim, coat:FK.coat, avoid:[[5,16,-10,3],[2.5,9.5,-8.5,0.5]], items:['acs','vent','vent','pipes'] });
  roof({ x0:5, x1:16, z0:-10, z1:3, y:45, T, parapet:0.6, color:C.trim, coat:FK.coatGray, avoid:[[2.6,9.4,-8.4,0.4]], items:['tank','tank','acs','vent'] });
  roof({ x0:-3, x1:2, z0:-12, z1:-2, y:14, T, parapet:0.5, color:C.trim, coat:FK.coatGray, items:['acs','vent','pipes'] });
  // 兩個突出樓梯間的壓頂、門與百葉
  detail(()=>{
    [[-13,-2,6,5,50.8,48.8],[6,-4,6,8,47,45]].forEach(([x,z,w,d,top,base])=>{
      const F=wall(x,z+d/2,w,base,top,'+z',T); F.box(0,top+0.08,-d/2,w+0.4,0.16,d+0.4,C.band,true,0.02);
      F.box(-w*0.25,base+0.85,0.04,0.9,1.7,0.06,FK.door); [0,0.22,0.44].forEach(k=>F.box(w*0.22,top-0.9+k,0.05,1.6,0.09,0.08,FK.dark));
    });
  },{ on:48.8 });

  /* 一樓：連棟玻璃門、雨遮上的花台、側門雨遮、公佈欄、腳踏車架、花台（都貼著牆，不加碰撞） */
  detail(()=>{
    const D=wall(-0.5,-2,5,0,3,'+z',T);
    D.box(0,1.4,0.02,3.6,2.8,0.08,FK.dark); [-0.88,0.88].forEach(u=>D.box(u,1.35,0.08,1.55,2.55,0.05,'#a9c2cc'));
    [-0.22,0.22].forEach(u=>D.box(u,1.2,0.13,0.06,0.6,0.06,FK.steel));
    const F=wall(-11,7,16,0,3,'+z',T);
    F.box(-5.6,1.45,0.14,2.4,1.3,0.08,FK.door,true,0.02); F.box(-5.6,1.45,0.19,2.15,1.05,0.03,FK.frame);
    [[-6.2,1.6,'#e8c547'],[-5.5,1.3,'#7fae88'],[-4.9,1.55,'#d4915a']].forEach(([u,y,c])=>F.box(u,y,0.215,0.5,0.65,0.02,c));
    for(let i=0;i<7;i++){ const u=-2.6+i*0.6; F.box(u,0.36,0.75,0.05,0.72,0.05,FK.metal); F.box(u,0.72,0.75,0.05,0.05,0.9,FK.metal); }
    F.box(0.3,0.05,0.75,7,0.1,0.1,FK.metal);
    [[F,6.2],[wall(9,6,14,0,3,'+z',T),-5.4]].forEach(([W,u])=>{ W.box(u,0.28,0.55,2.2,0.56,0.8,FK.concrete,true,0.02); [-0.65,0,0.65].forEach(d=>W.box(u+d,0.72,0.55,0.55,0.4,0.55,FK.plant,true)); });
  });
  awning(aL,0,2.7,2.6,1.1,C.band); awning(bR,0,2.7,2.6,1.1,C.band);
  detail(()=>{ [aL,bR].forEach(W=>{ W.box(0,1.2,0.05,1.5,2.4,0.08,FK.door); W.box(0.4,1.15,0.11,0.08,0.3,0.05,FK.steel); }); });
  [[aL,-4.2],[aL,4],[bR,4.5]].forEach(([W,u])=>acUnit(W,u,3.6));
}

function build() {
  /* ---------- 綜合院館：田徑場另一端的兩棟高樓 ---------- */
  const zhG=new THREE.Group();
  zhG.position.set(ZH.x,0,ZH.z);
  zhG.rotation.y=ZH.th;
  scene.add(zhG);
  const zhTex=(rx,ry,band)=>canvasTex(128,128,(g,w,h)=>{ g.fillStyle='#e9cdbd'; g.fillRect(0,0,w,h);
    g.fillStyle='#d9b9a7'; g.fillRect(0,0,w,4);
    if(band){ g.fillStyle='#f3e2d6'; g.fillRect(0,78,w,12); g.fillStyle='#6d6766'; g.fillRect(6,40,w-12,34); }
    else { g.fillStyle='#6d6766'; [[18,36],[74,36]].forEach(([x,y])=>g.fillRect(x,y,34,38)); } },[rx,ry]);
  const zm=(t)=>new THREE.MeshToonMaterial({map:t,gradientMap:GRAD});
  block(-11,24,0,16,48,14,zm(zhTex(6,16)),0.1,zhG);
  block(-11,48.4,0,16.4,0.8,14.4,'#d9b9a7',0.05,zhG);
  block(-13,49.8,-2,6,2,5,'#e3c6b4',0.04,zhG);
  block(9,21,-2,14,42,16,zm(zhTex(5,14)),0.1,zhG);
  block(10.5,43.5,-3.5,11,3,13,zm(zhTex(4,1)),0.06,zhG);
  block(6,46,-4,6,2,8,'#e3c6b4',0.04,zhG);
  for(let y=4;y<41;y+=3) block(13,y,6.4,7.6,0.35,0.6,'#f5e7dc',0.02,zhG);
  block(13,21,5.95,7.4,42,0.1,zm(zhTex(3,14,true)),0,zhG);
  block(-0.5,7,-7,10,14,10,'#8d939b',0.05,zhG);
  block(-0.5,3.2,8.5,12,0.4,5,'#e7e4dd',0.04,zhG);
  [-5,4].forEach(x=>block(x,1.5,10.6,0.4,3,0.4,'#e7e4dd',0.02,zhG));
  { const a=toW(ZH,-11,0), b=toW(ZH,9,-2), c=toW(ZH,-0.5,-7);
    obbC(a[0],a[1],8.2,7.2,ZH.th); obbC(b[0],b[1],7.2,8.2,ZH.th); obbC(c[0],c[1],5.2,5.2,ZH.th); }
  addDetails();
}

export default defineBuilding({
  id: 'zonghe',
  name: '綜合院館',
  build,
  zones: [{ priority: 40, test: p => Math.hypot(p.x - ZH.x, p.z - ZH.z) < 24 ? '綜合院館' : null }],
  map: [{ x: 130, z: -84, w: 30, d: 24, color: '#e9cdbd', label: '綜合院館' }],
});
