import {landscape} from './grove.js';
import {arch} from './arch.js';
import * as T from 'three';
import {scene} from '../../src/core/engine.js';
import {obbC,circC} from '../../src/core/collision.js';
import {toon,basic,block,canvasTex} from '../../src/render/kit.js';
import {world,registerZone,registerMapShape} from '../../src/world/registry.js';
import {tree} from '../../src/world/vegetation.js';
import {asPrefab} from '../../src/world/prefabs/index.js';
import {sequence} from '../../src/world/exterior-materials.js';
import {academic,glass} from './facades.js';
import {artsFront} from './arts.js';
import {line,station,offset,arts,end,local,nearest,ground,width,zone} from './path.js';
import land from './terrain.json';

world.heights.unshift(ground);
registerZone(18,zone);
registerMapShape({draw(g,mx,my){
  g.save();g.strokeStyle='#367158';g.lineWidth=5;g.setLineDash([7,4]);g.beginPath();
  for(const p of [{x:23.3,z:-157},...line])g.lineTo(mx(p.x),my(p.z));g.stroke();
  g.fillStyle='#265541';g.textAlign='left';g.font='700 18px "Noto Sans TC",sans-serif';
  g.fillText('渡賢橋 ↑ 藝文中心',mx(8),my(-213));g.restore();
}});
const angle=p=>Math.atan2(-p.nz,p.nx);
const group=(p,a=angle(p))=>{
  const g=new T.Group();g.rotation.y=a;g.position.set(p.x,p.y,p.z);scene.add(g);return g;
};
function ribbon(rows,color,name=''){
  const vertices=[],index=[];
  for(const [a,b] of rows){
    const k=vertices.length/3;
    vertices.push(a.x,a.y,a.z,b.x,b.y,b.z);
    if(k)index.push(k-2,k,k-1,k,k+1,k-1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(index);g.computeVertexNormals();
  const m=new T.Mesh(g,toon(color,{side:T.DoubleSide}));m.name=name;m.receiveShadow=true;scene.add(m);return m;
}
const edge=(p,u,y)=>({...offset(p,u),y:p.y+y});
const band=(a,b,h,c,path=line,name)=>ribbon(path.map(p=>[edge(p,a,h),edge(p,b,h)]),c,name);
// 行人及校車共用的原橋只補前後緩坡，不動乘車處。
const span=[-11.75,-2.25].map(v=>({...line[0],...offset(line[0],0,v),y:.55}));
band(-2.86,2.86,0,'#626b76',span,'渡賢橋覆面');
for(const sign of [-1,1]){
  const path=[-7+sign*4.75,-7+sign*7].map((v,i)=>({...line[0],...offset(line[0],0,v),y:i?.033:.55}));
  band(-2.86,2.86,0,'#697080',path,'橋頭斜面');
}
// 地面縱向分割，使急彎雙黃線貼在同一三角面上。
for(const [l,r] of [[-width,-2.17],[-2.17,-.18],[-.18,.18],[.18,2.17],[2.17,width]])
  band(l,r,0,'#474d55',line,'環山路面');
for(const side of [-1,1]){
  band(side*.08,side*.18,.009,'#f9cf67');
  band(side*2.17,side*2.26,.012,'#f4f4ee');
  const u=side*(width-.1);
  const parts=side===1?[line.filter(p=>p.s<=627),line.filter(p=>p.s>=689)]:[line.filter(p=>p.s<=630),line.filter(p=>p.s>=684)];
  for(const part of parts){
    const strip=(a,h,b,k,c)=>ribbon(part.map(p=>[edge(p,a,h),edge(p,b,k)]),c);
    strip(u,.15,u,-3.8,'#89877d');strip(u-.115,.15,u+.115,.15,'#dad3bb');
    strip(u,.7,u,.87,'#e1e3d5');strip(u-.07,.87,u+.07,.87,'#f4f4ee');
    strip(u,.73,u,.76,'#737b83');
    part.forEach((p,i)=>{
      if(i%3===0||i===part.length-1||p.s<268){
        const a=offset(p,u);
        asPrefab(()=>{
          block(a.x,p.y+.44,a.z,.13,.92,.13,'#76838a',.012);
          block(a.x,p.y+.94,a.z,.145,.085,.145,'#ffaf48');
        });
      }
      // 外側以最近路面連續限界。急彎內側的短碰撞盒互相重疊時會把人沿欄杆推出。
      // 僅舊地圖交界與有缺口的前庭需要額外的實體牆。
      if(i===0||p.z< -235&&Math.abs(p.s-658)>48)return;
      const a=offset(part[i-1],u),b=offset(p,u);
      obbC((a.x+b.x)/2,(a.z+b.z)/2,.12,Math.hypot(b.x-a.x,b.z-a.z)/2+.035,Math.atan2(b.x-a.x,b.z-a.z));
    });
  }
}
const A=group(offset(arts,10.65),angle(arts)-Math.PI/2);
// 局部 +Z 朝向路面，局部 +X 朝下山。
function rect(x,z,w,d){
  const a=offset(arts,10.65-z,-x);obbC(a.x,a.z,w/2,d/2,A.rotation.y);
}
rect(0,.34,29,1.1);rect(0,1.05,16,.5);rect(12,2.08,7,.65);rect(12,4.8,6,1.8);
for(const x of [-10,-3.4,3.8,10]){
  const p=offset(arts,8.65,-x);circC(p.x,p.z,.61);
}
for(const s of [-1,1]){
  rect(s*14,3.95,1.6,8.7);
  block(s*14,.25,4,1.6,.56,8.3,'#b2a78d',.035,A);
  block(s*14,.73,4,1.42,.56,8,'#619854',.045,A);
}
block(0,-.88,3.67,31,2.02,7.36,'#ceb998',0,A);
ribbon([2.1,3.3].map(u=>[-15.5,15.5].map(v=>({...offset(arts,u,v),y:arts.y+(u>3?.13:.002)}))),'#d7c9b0','前庭緩坡');
A.name='藝文中心';
artsFront(A,glass);
academic(group);
landscape(group,panel);
const courtGroup=group(arts);
function curb(u,v,w,h){
  const c=offset(arts,u,v);obbC(c.x,c.z,w/2,h/2,courtGroup.rotation.y);
}
block(-4.8,-.69,0,5.4,1.42,25,'#c5b29b',0,courtGroup);
for(const side of [-1,1]){
  const t=offset(arts,-5.1,side*11.3);circC(t.x,t.z,.34);
  curb(-3.93,side*12.43,3.2,.35);
  curb(-5.72,side*7.75,.55,9.37);
  curb(-9.82,side*3.36,8.94,.76);
  block(-4,.34,side*12.43,3.18,.68,.35,'#948575',0,courtGroup);
  block(-5.81,.32,side*7.75,.57,.64,9.41,'#b7a590',0,courtGroup);
}
curb(-14.36,0,.53,6.35);
for(let i=-11;i<=11;i++)block(-3.86,.024,i,3.14,.008,.019,'#948c80',0,courtGroup);
for(let i=0;i<4;i++)block(-2.63-i*.79,.024,0,.017,.008,24,'#9b8a75',0,courtGroup);
function panel(text,w,h,bg,fg='#fff8db'){
  const tex=canvasTex(512,128,(g,W,H)=>{
    g.fillStyle=bg;g.fillRect(0,0,W,H);g.strokeStyle=fg;g.lineWidth=4;g.strokeRect(7,7,W-14,H-14);
    g.fillStyle=fg;g.font='900 70px "Noto Sans TC",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(text,W/2,H/2+4,W-46);
  });
  return basic({map:tex});
}
function sign(p,text,rev='↓ 正門下山',u=2.96){
  const g=group(offset(p,u),angle(p));
  circC(g.position.x,g.position.z,.09);
  block(0,1.42,0,.12,2.84,.12,'#65675f',.012,g);
  block(0,2.64,0,2.91,.82,.105,'#294a46',.014,g);
  for(const [s,label] of [[1,text],[-1,rev]]){
    const m=new T.Mesh(new T.PlaneGeometry(2.85,.76),panel(label,2.85,.76,'#236858'));
    m.rotation.y=s>0?0:Math.PI;m.position.set(0,2.64,s*.06);g.add(m);
  }
}
sign({x:5.1,z:-63.7,y:.02,nx:1,nz:0},'渡賢橋 →','← 渡賢橋',0);
sign({x:27.1,z:-60,y:.02,nx:0,nz:1},'← 藝文中心','藝文中心 →',0);
sign({x:27.7,z:-69,y:.02,nx:1,nz:0},'↑ 藝文中心','正門 ↓',0);
sign({x:24.9,z:-170,y:.03,nx:1,nz:0},'↖ 渡賢橋','↑ 行政大樓',0);
for(const [s,label,back] of [[272,'↑ 百年樓'],[435,'↑ 環山一道'],[552,'← 季陶樓'],[604,'藝文中心 ↗'],[712,'↑ 自強十舍','↖ 藝文中心'],[947,'↑ 自強宿舍','↑ 藝文中心'],[1125,'髮夾彎','↑ 藝文中心'],[1340,'↑ 自強十舍','↑ 藝文中心'],[1578,'↑ 自強十舍','↑ 藝文中心']])sign(station(s),label,back);
block(0,13.42,2.24,6.2,1.27,.12,panel('藝 文 中 心',6.2,1.27,'#a3642c'),0,A);
block(0,4.47,1.18,5.1,1.09,.14,panel('藝文中心',5.1,1.09,'#754428'),.015,A);
arch(group(end),null,true);
sign(station(1657),'↑ 直走進上校區','↑ 藝文中心');
// 路基、草坡及植栽
const geo=new T.PlaneGeometry((land[0].length-1)*2,(land.length-1)*2,land[0].length-1,land.length-1).rotateX(-Math.PI/2);
const v=geo.attributes.position,rnd=sequence(109);
for(let i=0;i<v.count;i++){
  const j=i%land[0].length,k=Math.floor(i/land[0].length),x=j*2-50,z=k*2-582,y=land[k][j];
  v.setXYZ(i,x,y,z);
  if(z>-218||rnd()>.014||Math.hypot(x-end.x,z-end.z)<25)continue;
  const a=local(arts,x,z);
  if(a.v>-86&&a.v<19&&a.u<0&&a.u>-42)continue;
  if(Math.abs(a.v)<23&&a.u>0&&a.u<35)continue;
  const road=nearest(x,z);
  if(road&&road.dist<9)continue;
  tree(x,z,.86+rnd()*1.15,y-.14);
}
geo.computeVertexNormals();
const terrain=new T.Mesh(geo,toon('#658354'));terrain.receiveShadow=true;terrain.name='環山草坡';scene.add(terrain);
