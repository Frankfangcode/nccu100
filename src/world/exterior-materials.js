/**
 * 校園外牆共用貼圖。畫布會在 WebGL context 恢復時重畫，
 * 紋理使用自己的序列，避免消耗遊戲世界的亂數。
 */
import * as THREE from 'three';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { asPrefab } from './prefabs/index.js';
import { basic, block, canvasTex, GRAD, mk, toon } from '../render/kit.js';

export function sequence(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

// 一個開間也能看出窗楣陰影、天光、遮簾與窗台，沿用窗牆材質快取。
export function glazing(g,x,y,w,h,tint) {
  const sky=g.createLinearGradient(0,y,0,y+h);
  sky.addColorStop(0,'#1f303c');
  sky.addColorStop(.17,'#385060');
  sky.addColorStop(.62,tint);
  sky.addColorStop(.67,'#536e71');
  sky.addColorStop(1,'#30414b');
  g.fillStyle=sky; g.fillRect(x,y,w,h);
  g.fillStyle='#15263155'; g.fillRect(x,y,w*.1,h); g.fillRect(x,y,w,.12*h);
  g.fillStyle='#f8edcc3b'; g.fillRect(x+.12*w,y+.2*h,w*.32,.77*h);
  g.fillStyle='#f8edcc70'; g.fillRect(x+.12*w,y+.3*h,w*.25,.027*h);
  g.fillStyle='#20313c'; g.fillRect(x,y+.31*h,w,h*.028);
}

// 倒映的校園輪廓畫在玻璃上，沒有第二個反射相機。把分格留給立面本身。
export function glass(columns=2, rows=2) {
  const large = columns > 2;
  const tex=canvasTex(large ? 1024 : 128, large ? 512 : 128, (g,w,h)=>{
    if(!large){
      glazing(g,0,0,w,h,'#799499');
      g.fillStyle='#263945'; g.fillRect(w/2-2,0,4,h);g.fillRect(0,0,w,4);
      return;
    }
    const rand=sequence(97);
    const sky=g.createLinearGradient(0,0,0,h);
    for (const [y,c] of [[0,'#36546a'],[.18,'#56859e'],[.49,'#9bc1c5'],[.7,'#f6d7a8'],[1,'#516874']]) sky.addColorStop(y,c);
    g.fillStyle=sky; g.fillRect(0,0,w,h);
    {
      g.fillStyle='#fff2cf77';
      for(let i=0;i<80;i++) {
        const x=rand()*w;
        g.fillRect(x,h*(.43-.21*x/w+rand()*.11),rand()*100,rand()*4);
      }
    }
    for (const [y,c] of [[.65,'#70969b'],[.74,'#486e76'],[.82,'#284953']]) {
      g.fillStyle=c;
      g.beginPath(); g.moveTo(0,h);
      const phase=rand()*6;
      for(let x=0;x<=w;x+=2) {
        const ridge=.054*Math.sin(10*x/w+phase)+.032*Math.cos(23*x/w)+.018*rand();
        g.lineTo(x,h*(y+ridge));
      }
      g.lineTo(w,h); g.fill();
    }
    {
      for(const [u,v] of [[.06,.37],[.23,.51],[.81,.4],[.95,.26]]){
        g.save(); g.translate(w*u,h*v); g.strokeStyle='#25454dda'; g.lineWidth=6;
        g.beginPath(); g.moveTo(0,0); g.lineTo(u<.5?-12:12,h); g.stroke();
        for(let i=0;i<13;i++){
          const s=i%2?1:-1;
          g.lineWidth=1+rand()*4;
          g.beginPath(); g.moveTo(0,0);
          g.quadraticCurveTo(s*rand()*55,-30-rand()*36,s*(20+rand()*78),rand()*68-32); g.stroke();
        }
        g.restore();
      }
    }
    const cw=w/columns,ch=h/rows;
    for(let c=0;c<columns;c++) for(let r=0;r<rows;r++) {
      const x=c*cw,y=r*ch;
      g.fillStyle=rand()<.32?'#ffe1a129':'#0b1c3a42'; g.fillRect(x,y,cw,ch);
      g.fillStyle='#10202f77'; g.fillRect(x,y,cw,ch*.09); g.fillRect(x,y,cw*.06,ch);
      g.fillStyle='#fff9d3ed';
      if(r>=2&&rand()<.34) g.fillRect(x+cw*.12,y+ch*.24,cw*.55,ch*.023);
    }
    {
      g.fillStyle='#112a3f66'; g.fillRect(0,0,w,h);
      g.textAlign='center'; g.textBaseline='middle';
      g.font='700 49px "Noto Serif TC",serif';
      const verses=['四維堂前','木柵山城','百年政大','指南山下','文山疊翠','醉夢溪畔'];
      verses.forEach((words,i)=>[...words].forEach((word,j)=>{
        g.fillStyle=['#ef9686','#ffd98a','#9ddec0','#f2ede5','#b6c2f3'][(i*3+j)%5];
        g.fillText(word,cw*(i+.5),ch*(1.54+j+(i%2)));
      }));
      g.save(); g.transform(1,0,-.53,1,0,0);
      g.fillStyle='#fff8e51a';
      for(const x of [.17,.29,.62,1.1,1.16]) g.fillRect(x*w,0,w*(rand()*.07+.01),h);
      g.restore();
    }
  });
  tex.anisotropy=1;
  return basic({map:tex});
}

// 水洗石與石板，由分格、骨材和接縫積灰構成。多面共用相同的紋理。
export function stone(color, repeat, paving=false) {
  const map=canvasTex(512,512,(g,w,h)=>{
    const rand=sequence(758);
    g.fillStyle=color; g.fillRect(0,0,w,h);
    const step=paving?64:128;
    for(let y=0;y<h;y+=step) for(let x=0;x<w;x+=128){
      g.fillStyle=rand()<.5?'#fdf3de10':'#3924340f'; g.fillRect(x,y,128,step);
      g.fillStyle=paving?'#60494067':'#60494040';
      g.fillRect(x,y,128,2); g.fillRect(x,y,2,step);
      g.fillStyle='#fffbec90'; g.fillRect(x,y+2,128,1);
      if(!paving){
        g.fillStyle='#433d3b10';
        for(let k=0;k<7;k++) g.fillRect(x+rand()*122,y+3,rand()*6+1,rand()*39);

        for(const u of [16,112]) for(const v of [16,112]) {
          g.fillStyle='#463c313b'; g.fillRect(x+u,y+v,3,3);
        }
      }
    }
    for(let i=0;i<23000;i++){
      g.fillStyle=i%2?'#fffdef3f':'#3c26312b';
      g.fillRect(rand()*w,rand()*h,1+rand()*2,rand()*2);
    }
  },repeat);
  return new THREE.MeshToonMaterial({map,gradientMap:GRAD});
}

// 分朝向畫出幾種天光、樹蔭和室內簾布。不同開間擷取不同區域，
// 不需要反射相機。材質共用，合批時每個開間只佔兩個三角形。
// 各方向與樓層的八種窗景排在同一張圖，避免小切片按朝向、格號、區塊各占一次繪製。
const paneAtlas=basic({map:canvasTex(512,1024,(g,w,height)=>{
  const h=height/8;
  for(let key=0;key<8;key++){
    const facing=key>>1, high=key%2;
    g.save();g.translate(0,key*h);
    g.beginPath();g.rect(0,0,w,h);g.clip();
    const rand=sequence(223+key);
    const sun=facing===0||facing===1;
    const colors=sun?['#294455','#75949f','#f9d19c']:['#2e424c','#53778c','#a4c9ca'];
    const sky=g.createLinearGradient(0,0,w*.22,h);
    sky.addColorStop(0,colors[0]);sky.addColorStop(.38,colors[1]);sky.addColorStop(1,colors[2]);
    g.fillStyle=sky;g.fillRect(0,0,w,h);
    for(let i=0;i<2;i++){
      g.fillStyle=i?'#203d43b8':'#284657a3';
      g.beginPath();g.moveTo(0,h);
      for(let x=0;x<=w;x+=4){
        const y=(high?86:53)+i*16+8*Math.sin(x*.023+key)+5*Math.cos(x*.048+i)+rand()*8;
        g.lineTo(x,y);
      }
      g.lineTo(w,h);g.fill();
    }
    for(let i=0;i<5;i++){
      g.fillStyle=i%2?'#fbead338':'#20344435';
      g.fillRect(rand()*w,0,20+rand()*22,h);
    }
    g.fillStyle='#25323999'; g.fillRect(0,0,w,high?13:26);
    g.fillStyle='#ffe6b2b5'; g.fillRect(sun?23:95,high?21:16,56,2);
    g.fillRect(361,15,52,2);
    g.fillStyle='#edeede49';
    for(const x of [69,218,405]){
      g.beginPath();g.moveTo(x,0);g.lineTo(x+15,0);g.lineTo(x-42,h);g.lineTo(x-49,h);g.fill();
    }
    g.restore();
  }
})});

// 每棟獨立合併，可沿用一般網格的視錐裁切。窗框、遮陽板與牆面照舊投影。
export function facadePanes(){
  const positions=[],uv=[],indices=[];
  function pane(w,h,x,y,z,angle=0){
    const facing=(Math.round(angle/(Math.PI/2))+4)%4;
    const row=facing*2+Number(y>4);
    const offset=facing%2?z:x;
    const slice=((Math.round(offset*.48)+Math.floor(y))%4+4)%4;
    const first=positions.length/3;
    for(const v of [0,1]) for(const u of [0,1]){
      const dx=(u-.5)*w;
      positions.push(x+dx*Math.cos(angle),y+(v-.5)*h,z-dx*Math.sin(angle));
      uv.push((slice+u)/4,1-(row+.98-.96*v)/8);
    }
    indices.push(first,first+1,first+2,first+2,first+1,first+3);
  }
  function finish(){
    if(!indices.length)return;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);
    mk(geo,paneAtlas,0,0,0,{cast:false});
  }
  return {pane,finish};
}

// 只合併原先已在 asPrefab 內、沒有貼圖或描邊的靜態飾件。每段立面獨立裁切。
// 需保留材質的窗片、石柱及有描邊的構件繼續交給預製物件工具箱。
const trimMaterial=toon('#ffffff',{vertexColors:true});
export function facadeTrim(draw){
  const group=new THREE.Group();
  function trim(x,y,z,w,h,d,material,out){
    const parent=typeof material==='string'&&!out ? group : undefined;
    return block(x,y,z,w,h,d,material,out,parent);
  }
  asPrefab(()=>draw(trim));
  if(!group.children.length)return;
  const parts=group.children.map(mesh=>{
    mesh.updateMatrix();
    const geo=mesh.geometry.clone().applyMatrix4(mesh.matrix);
    const count=geo.attributes.position.count;
    const colors=new Float32Array(3*count);
    for(let i=0;i<count;i++)mesh.material.color.toArray(colors,3*i);
    geo.setAttribute('color',new THREE.BufferAttribute(colors,3));
    return geo;
  });
  const merged=mk(mergeBufferGeometries(parts,false),trimMaterial,0,0,0);
  merged.userData.noOcc=true;
}
