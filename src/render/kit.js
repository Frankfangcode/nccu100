/**
 * 建模工具箱：卡通材質、描邊、方塊、平面、文字貼圖。所有建築都用這些函式。
 */
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { LOOK2, LOOK_RO } from './look.js';

/* ---------- helpers ---------- */
function gradTex(steps){
  const d=new Uint8Array(steps.length*4);
  steps.forEach((v,i)=>{d[i*4]=d[i*4+1]=d[i*4+2]=v;d[i*4+3]=255;});
  const t=new THREE.DataTexture(d,steps.length,1,THREE.RGBAFormat);
  t.minFilter=t.magFilter=THREE.NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;
}
/* 柔邊賽璐珞光照：陰影與受光之間是一條柔和但明確的明暗交界，亮面帶一點高光 */
function rampTex(){
  const N=256, d=new Uint8Array(N*4);
  for(let i=0;i<N;i++){ const x=i/(N-1);
    const s=x<0.40?0:x>0.50?1:(x-0.40)/0.10, ss=s*s*(3-2*s);
    let v=0.54+0.46*ss; const h=x<0.88?0:x>0.95?1:(x-0.88)/0.07; v+=0.05*h*h*(3-2*h);
    const c=Math.min(255,Math.round(v*255)); d[i*4]=d[i*4+1]=d[i*4+2]=c; d[i*4+3]=255; }
  const t=new THREE.DataTexture(d,N,1,THREE.RGBAFormat); t.minFilter=t.magFilter=THREE.LinearFilter; t.generateMipmaps=false; t.needsUpdate=true; return t;
}
/* look v2：暗面不是同色變暗，而是偏藍紫的冷色；明暗交界帶一點暖橘，像陽光透進來 */
function rampTex2(){
  const N=256, d=new Uint8Array(N*4), sh=[0.50,0.55,0.78];
  for(let i=0;i<N;i++){ const x=i/(N-1);
    const s=x<0.08?0:x>0.92?1:(x-0.08)/0.84, ss=s*s*(3-2*s);
    const edge=Math.max(0,1-Math.abs(x-0.34)/0.22);
    const h=x<0.86?0:x>0.96?1:(x-0.86)/0.10, hl=0.07*h*h*(3-2*h);
    const warm=[0.07*edge,0.02*edge,-0.04*edge];
    for(let k=0;k<3;k++) d[i*4+k]=Math.max(0,Math.min(255,Math.round((sh[k]+(1-sh[k])*ss+warm[k]+hl)*255)));
    d[i*4+3]=255; }
  const t=new THREE.DataTexture(d,N,1,THREE.RGBAFormat); t.minFilter=t.magFilter=THREE.LinearFilter; t.generateMipmaps=false; t.needsUpdate=true; return t;
}
/* 普隆德拉低多邊形折面光影：連續斜率色階搭配 flatShading 面法線，讓二十面體樹冠與屋頂每一片三角形都呈現清晰獨立的亮暗切面，且不爆白 */
function rampTexRO(){
  const N=256, d=new Uint8Array(N*4);
  const c0=[0.16,0.23,0.40], c1=[0.50,0.54,0.65], c2=[0.89,0.87,0.82];
  for(let i=0;i<N;i++){
    const x=i/(N-1);
    for(let k=0;k<3;k++){
      let v;
      if(x<0.48){ const u=x/0.48, s=u*(0.65+0.35*u); v=c0[k]+(c1[k]-c0[k])*s; }
      else { const u=(x-0.48)/0.52, s=u*(1.25-0.25*u); v=c1[k]+(c2[k]-c1[k])*s; }
      d[i*4+k]=Math.max(0,Math.min(255,Math.round(v*255)));
    }
    d[i*4+3]=255;
  }
  const t=new THREE.DataTexture(d,N,1,THREE.RGBAFormat); t.minFilter=t.magFilter=THREE.LinearFilter; t.generateMipmaps=false; t.needsUpdate=true; return t;
}
const GRAD=LOOK_RO?rampTexRO():(LOOK2?rampTex2():rampTex());
/* 所有卡通材質加上邊緣光（rim light），讓角色與建築輪廓更立體 */
THREE.ShaderLib.toon.fragmentShader=THREE.ShaderLib.toon.fragmentShader.replace('#include <output_fragment>',
  LOOK_RO?`{ float rimD=1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);
     float rimA=smoothstep(0.72,0.94,rimD)*0.09*clamp(normal.y*0.4+0.5,0.0,1.0);
     outgoingLight+=diffuseColor.rgb*vec3(1.0,0.97,0.92)*rimA; }
   #include <output_fragment>`:
  LOOK2?`{ float rimD=1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);
     float rimA=pow(rimD,2.2)*0.55*clamp(normal.y*0.4+0.75,0.0,1.0);
     outgoingLight+=mix(diffuseColor.rgb,vec3(1.0),0.35)*vec3(1.0,0.97,0.90)*rimA; }
   #include <output_fragment>`:
  `{ float rimD=1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);
     float rimA=smoothstep(0.62,0.80,rimD)*0.30*clamp(normal.y*0.5+0.6,0.0,1.0);
     outgoingLight+=diffuseColor.rgb*vec3(1.0,0.95,0.86)*rimA; }
   #include <output_fragment>`);
const matCache={};
function toon(c,extra){
  const k=c+JSON.stringify(extra||{});
  if(!matCache[k]) matCache[k]=new THREE.MeshToonMaterial(Object.assign({color:c,gradientMap:GRAD},extra||{}));
  return matCache[k];
}
const OUT=new THREE.MeshBasicMaterial({color:'#2a2c4a',side:THREE.BackSide});
if(LOOK2||LOOK_RO) OUT.visible=false;   // 場景物件拿掉深色描邊，改靠折面明暗與投影表現立體感
function outline(mesh,t){
  const g=mesh.geometry; if(!g.boundingBox) g.computeBoundingBox();
  const s=new THREE.Vector3(); g.boundingBox.getSize(s);
  const o=new THREE.Mesh(g,OUT);
  o.scale.set(1+2*t/Math.max(s.x,.01),1+2*t/Math.max(s.y,.01),1+2*t/Math.max(s.z,.01));
  o.castShadow=false; o.receiveShadow=false; mesh.add(o); return o;
}
function mk(geo,mat,x,y,z,o){
  o=o||{};
  const m=new THREE.Mesh(geo,mat); m.position.set(x,y,z);
  m.castShadow=o.cast!==false; m.receiveShadow=true;
  if(o.out) outline(m,o.out);
  (o.parent||scene).add(m); return m;
}
const BOX=new THREE.BoxGeometry(1,1,1);
const SPH=new THREE.IcosahedronGeometry(1,1);
function block(x,y,z,sx,sy,sz,mat,out,parent){
  if(typeof mat==='string') mat=toon(mat);
  const m=mk(BOX,mat,x,y,z,{parent}); m.scale.set(sx,sy,sz);
  if(out){ const o=outline(m,0); o.scale.set(1+2*out/sx,1+2*out/sy,1+2*out/sz); }
  return m;
}
/**
 * 畫布貼圖。畫布只在真的要用的時候才存在：
 *   - 建立時先不畫（畫布只有 1×1）。第一次要上傳到顯示卡、或有人來讀這張圖時才畫成原尺寸。
 *     開場不用一口氣畫完全校幾百張貼圖；藏起來、還沒走到的東西（例如沒開的活動會場）就一直不佔記憶體。
 *   - 上傳到顯示卡之後，把畫布縮回 1×1 釋放記憶體（手機 Safari 畫布總量有上限，超過會閃退）。
 *   - 之後若有東西要重新上傳（複本貼圖第一次出現、畫面環境重建、redraw），讀取圖片時會自動重畫回原尺寸。
 * 所以 draw 可能被呼叫不只一次，而且不一定在建立當下；draw 裡面用到的資料要在之後還讀得到。
 */
const CT={count:0,freed:0};
/** 畫布貼圖統計：總數、目前沒有佔用畫布的數量、仍佔用的畫布像素位元組（__game.canvasTexStats()） */
const canvasTexStats=()=>({ count:CT.count, freed:CT.freed, liveMB:+(CT.live/1e6||0).toFixed(1) });
CT.live=0;
const CTX=[];   // 每張畫布貼圖的內部操作：{ fresh(), prime(), late() }
/** 還沒畫過的畫布貼圖先各畫一次再釋放：只為了讓瀏覽器提早下載招牌用到的網路字型。回傳要逐一呼叫的清單（render/warmup.js 分批做）。 */
const canvasTexToPrime=()=>CTX.filter(c=>c.fresh()).map(c=>c.prime);
/* 網路字型是依「用到哪些字」分批下載的。畫的當下字型還沒到，畫布會先用替代字型；字型到了之後，把已經上傳、而且有寫字的貼圖分批重畫。 */
if(typeof document!=='undefined'&&document.fonts&&document.fonts.addEventListener){
  let wait=0, queue=[];
  const step=()=>{ queue.splice(0,6).forEach(c=>c.late()); if(queue.length) requestAnimationFrame(step); };
  document.fonts.addEventListener('loadingdone',()=>{ clearTimeout(wait); wait=setTimeout(()=>{ const idle=!queue.length; queue=CTX.slice(); if(idle) requestAnimationFrame(step); },350); });
}
function canvasTex(w,h,draw,rep){
  CT.count++;
  // 只有真的瀏覽器才延後畫；單元測試的簡化 document 維持建立時就畫，測試才能直接檢查畫了什麼
  const dom=typeof document!=='undefined', lazy=dom&&typeof document.getElementById==='function';
  const c=document.createElement('canvas');
  const g=c.getContext('2d');
  if(lazy){ c.width=1; c.height=1; } else { c.width=w; c.height=h; draw(g,w,h); CT.live+=w*h*4; }
  const t=new THREE.CanvasTexture(c); t.encoding=THREE.sRGBEncoding; t.anisotropy=4;
  if(rep){ t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(rep[0],rep[1]); }
  // freed：畫布目前是 1×1；fresh：從來沒畫過（還沒有人用過這張貼圖）
  let freed=lazy, fresh=lazy, timer=0, hasText=false, shown=false;
  // 只包真正的畫布：角色快照測試用會記錄每個操作的假畫布，包了會多出紀錄
  if(lazy&&typeof CanvasRenderingContext2D!=='undefined'&&g instanceof CanvasRenderingContext2D){ const ft=g.fillText; g.fillText=function(...a){ hasText=true; return ft.apply(g,a); }; }
  if(lazy) CT.freed++;
  const restore=()=>{ if(!freed) return; freed=false; fresh=false; CT.freed--; CT.live+=w*h*4; c.width=w; c.height=h; draw(g,w,h); };
  const free=()=>{ if(freed) return; freed=true; CT.freed++; CT.live-=w*h*4; c.width=1; c.height=1; };
  const src=t.source;
  if(src&&dom){
    // 共用同一張畫布的複本貼圖（clone）也讀這裡，所以放在 source 上
    Object.defineProperty(src,'data',{configurable:true,get(){ if(freed){ restore(); clearTimeout(timer); timer=setTimeout(free,1500); } return c; },set(){}});
    t.onUpdate=()=>{ shown=true; free(); };
  }
  // 還沒畫過的不用現在畫（第一次用到時自然會照最新內容畫）；畫過又釋放的先畫回來，一段時間沒被上傳就再釋放
  t.redraw=()=>{ if(fresh){ t.needsUpdate=true; return; }
    if(freed){ restore(); clearTimeout(timer); timer=setTimeout(free,1500); } else { g.clearRect(0,0,w,h); draw(g,w,h); }
    t.needsUpdate=true; };
  if(lazy) CTX.push({ fresh:()=>fresh, prime:()=>{ if(fresh){ restore(); free(); } }, late:()=>{ if(hasText&&shown) t.redraw(); } });
  return t;
}
function plane(w,h,mat,x,y,z,rx,ry){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);
  m.position.set(x,y,z); m.rotation.x=rx||0; m.rotation.y=ry||0; m.receiveShadow=true; scene.add(m); return m;
}
const flat=(w,d,color,x,y,z)=>plane(w,d,typeof color==='string'?toon(color):color,x,y,z,-Math.PI/2);
const basic=(o)=>new THREE.MeshBasicMaterial(o);
function vText(txt,color,font,cw,ch){
  return canvasTex(cw,ch*txt.length+20,(g,w,h)=>{ g.font=font; g.textAlign='center'; g.textBaseline='middle'; g.fillStyle=color; g.shadowColor='rgba(0,0,0,.35)'; g.shadowOffsetY=3; [...txt].forEach((c,i)=>g.fillText(c,w/2,10+ch*i+ch/2)); });
}
function hText(txt,color,font,w,h,spacing){
  return canvasTex(w,h,(g)=>{ g.font=font; g.textBaseline='middle'; g.fillStyle=color; g.shadowColor='rgba(0,0,0,.3)'; g.shadowOffsetY=3;
    const chars=[...txt], step=(w-spacing*2)/(chars.length-1||1);
    chars.forEach((c,i)=>{ const m=g.measureText(c).width; g.fillText(c,spacing+i*step-m/2,h/2+4); }); });
}

export { BOX, GRAD, OUT, SPH, basic, block, canvasTex, canvasTexStats, canvasTexToPrime, flat, gradTex, hText, mk, outline, plane, toon, vText };
