/**
 * 商學院。
 */
import * as THREE from 'three';
import { scene } from '../../../core/engine.js';
import { GRAD, basic, block, canvasTex, flat, hText, plane, toon } from '../../../render/kit.js';
import { boxC, circC, colliders } from '../../../core/collision.js';
import { stoneMat } from '../../props.js';
import { clearArea } from '../../layout.js';
import { tree } from '../../vegetation.js';
import { defineBuilding } from '../../registry.js';
import { DOOR, HALL, R, buildInterior, interiorHeight, interiorLight, interiorZone } from './interior.js';

// 這棟建築的位置與尺寸（地圖、碰撞、高度判斷都會用到）
const BZK=0.75, BZA={x:-54,z:-59.7};
const BZ={x:-54,z:-38};

// 依照片 main-entrance.jpg 的金屬分格、外開門、門內酒紅地墊。玻璃的
// 樹影和中庭倒影用同一張自繪圖，沒有額外的反射相機或透明排序。
function entrance(x, z) {
  const silver = '#d2cbb8', bronze = '#70665a';
  const pane = canvasTex(768, 512, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    for (const [k, c] of [[0, '#2b3031'], [.38, '#758382'], [.69, '#b3ae99'], [1, '#5f594c']]) sky.addColorStop(k, c);
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    // 玻璃後的樑柱、樓板和格柵。
    for (const px of [66, 230, 520, 695]) {
      g.fillStyle = '#c5b69b95'; g.fillRect(px, 0, 34, h);
      g.fillStyle = '#48423bd9'; g.fillRect(px + 34, 0, 16, h);
    }
    for (const py of [51, 242, 430]) {
      g.fillStyle = '#36342be8'; g.fillRect(0, py, w, 17);
      g.fillStyle = '#e5d6b15c'; g.fillRect(0, py - 12, w, 12);
    }
    for (let i = 0; i < 15; i++) {
      g.fillStyle = '#efe2bf3d'; g.fillRect(i * 54, 69, 2, 168);
    }
    for (const [u, v, r] of [[54, 199, 122], [224, 282, 90], [552, 302, 76], [687, 215, 100]]) {
      g.fillStyle = '#272c26aa'; g.fillRect(u - 6, v, 12, 263);
      for (let j = 0; j < 75; j++) {
        const a = 2.4 * j, d = r * Math.sqrt(j / 75);
        g.fillStyle = ['#344936ad', '#536347a1', '#988e555c'][j % 3];
        g.beginPath(); g.arc(u + d * Math.cos(a), v + d * Math.sin(a) * .85, 12 + 10 * Math.cos(j), 0, 7); g.fill();
      }
    }
    for (let i = 0; i < 10; i++) {
      g.fillStyle = i % 3 ? '#bfdbe20e' : '#2029333d'; g.fillRect(i * w / 10, 0, w / 10, h);
    }
    g.fillStyle = '#20242b80'; g.fillRect(0, 0, w, 53);
  });
  // 玻璃分成左右與門楣，開口後方保留可看見的走廊深度。
  const glass = basic({ map: pane });
  for (const [left, right, bottom, top] of [[-6.4, -1.6, 1.4, 10], [1.6, 6.4, 1.4, 10], [-1.6, 1.6, 4.7, 10]]) {
    const mesh = plane(right - left, top - bottom, glass, x + (left + right) / 2, (bottom + top) / 2, z - .09, 0, Math.PI);
    const uv = mesh.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i,
      (6.4 - right + uv.getX(i) * (right - left)) / 12.8,
      (bottom - 1.4 + uv.getY(i) * (top - bottom)) / 8.6);
  }
  for (let i = -4; i <= 4; i++) {
    const low = i === 0 ? 4.7 : 1.4;
    block(x + i * 1.6, (low + 10) / 2, z - .17, .085, 10 - low, .185, silver);
  }
  for (const y of [4.7, 5.58, 6.86, 8.1, 9.37]) block(x, y, z - .18, 12.88, .082, .19, silver);
  block(x, 2.97, z + 3.27, 5.36, 3.5, .19, '#303735');
  block(x, 4.77, z + 1.52, 5.35, .22, 3.37, bronze);
  for (const dx of [-1.7, 0, 1.7]) block(x + dx, 2.96, z + 3.13, .066, 3.25, .1, bronze);
  for (const y of [2.35, 3.8]) block(x, y, z + 3.13, 5.3, .063, .12, bronze);
  for (const s of [-1, 1]) {
    block(x + s * 2.35, 3.01, z + 1.61, .51, 3.36, 3.3, '#a39380');
    for (const y of [1.53, 2.61, 3.58]) block(x + s * 4, y, z - .18, 4.81, .082, .19, silver);
    // 門扇沿門柱向外展，中央仍為原觸發點，角色可直行到門口。
    const door = new THREE.Group();
    door.position.set(x + s * 1.6, 1.42, z - .21);
    door.rotation.y = -s * .34;
    scene.add(door);
    const leaf = (u, y, d, w, h, l, mat) => block(u, y, -d, w, h, l, mat, 0, door);
    leaf(0, 1.61, .74, .04, 3.18, 1.42, '#78807a');
    for (const d of [.04, 1.46]) leaf(0, 1.61, d, .11, 3.22, .085, silver);
    for (const y of [.09, 1.77, 3.19]) leaf(0, y, .75, .11, .1, 1.47, silver);
    leaf(-s * .14, 1.24, 1.29, .062, .64, .056, silver);
    for (const h of [.94, 1.53]) leaf(-s * .08, h, 1.29, .18, .048, .048, silver);
  }
  // 同室內的交錯方磚和門墊，頂面保持在原平台高度。
  block(x, .7, z - 2.03, 16.4, 1.4, 10.34, '#a2937f', .027);
  const paving = canvasTex(256, 128, g => {
    g.fillStyle = '#807665'; g.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) {
      g.fillStyle = ['#d9cdb7', '#ada393', '#cabfae', '#b5ab9b'][(i + j * 3) % 4];
      g.fillRect(32 * i, 32 * j, 31, 31);
    }
  }, [2, 2.5]);
  flat(16.39, 10.31, new THREE.MeshToonMaterial({ map: paving, gradientMap: GRAD }), x, 1.414, z - 2.03);
  flat(2.86, 2.95, '#733e48', x, 1.435, z + .76);
  block(x, 1.447, z - .17, 3.17, .044, .21, silver);
}

function build() {
  const _bzS=scene.children.length, _bzC=colliders.length;
  /* ---------- 商學院（中正圖書館對面）：米色磁磚高樓、頂部陽台層、紅褐磁磚基座、懸挑雨遮入口 ---------- */
  function bizFacade(bays,nBal,nWin,W,H){ return canvasTex(W,H,(g)=>{
    g.fillStyle='#d8d6d0'; g.fillRect(0,0,W,H);
    g.strokeStyle='rgba(0,0,0,.05)'; g.lineWidth=1; for(let i=0;i<W;i+=8){ g.beginPath(); g.moveTo(i,0); g.lineTo(i,H); g.stroke(); } for(let j=0;j<H;j+=8){ g.beginPath(); g.moveTo(0,j); g.lineTo(W,j); g.stroke(); }
    const nF=nBal+nWin, fh=H/nF, bw=W/bays;
    for(let f=0;f<nF;f++){ const y=f*fh;
      for(let b=0;b<bays;b++){ const x=b*bw;
        if(f<nBal){ g.fillStyle='#6f6a63'; g.fillRect(x+bw*0.06,y+fh*0.12,bw*0.88,fh*0.62);
          g.fillStyle='#8a929a'; for(let k=0;k<3;k++) g.fillRect(x+bw*(0.12+k*0.27),y+fh*0.2,bw*0.22,fh*0.42);
          g.fillStyle='#efe9df'; g.fillRect(x,y+fh*0.74,bw,fh*0.14);
          g.fillStyle='#c9c1b4'; for(let k=0;k<=8;k++) g.fillRect(x+bw*(0.06+k*0.11),y+fh*0.56,2,fh*0.18); g.fillRect(x+bw*0.06,y+fh*0.56,bw*0.88,2);
        } else {
          for(let k=0;k<3;k++){ const wx=x+bw*(0.1+k*0.28), wy=y+fh*0.22, ww=bw*0.22, wh=fh*0.56;
            g.fillStyle='#c4bbad'; g.fillRect(wx-3,wy-3,ww+6,wh+6);
            g.fillStyle='#4d5a64'; g.fillRect(wx,wy,ww,wh);
            g.fillStyle='rgba(255,255,255,.18)'; g.fillRect(wx,wy,ww*0.4,wh);
            g.fillStyle='#c4bbad'; g.fillRect(wx+ww/2-1.5,wy,3,wh); }
        }
      }
      g.fillStyle='#cfc6b8'; g.fillRect(0,y+fh-3,W,3);
    }
    for(let b=0;b<=bays;b++){ const x=b*bw; g.fillStyle='#e8e2d7'; g.fillRect(x-bw*0.04,0,bw*0.08,H); g.fillStyle='rgba(0,0,0,.12)'; g.fillRect(x+bw*0.04,0,3,H); }
  }); }
  function podTex(W,H,reps,glassBay){ return canvasTex(W,H,(g)=>{
    g.fillStyle='#b28775'; g.fillRect(0,0,W,H);
    g.strokeStyle='rgba(80,40,30,.15)'; g.lineWidth=1; for(let i=0;i<W;i+=8){ g.beginPath(); g.moveTo(i,0); g.lineTo(i,H); g.stroke(); } for(let j=0;j<H;j+=8){ g.beginPath(); g.moveTo(0,j); g.lineTo(W,j); g.stroke(); }
    const fh=H/3; for(let f=0;f<3;f++){ const y=f*fh;
      g.fillStyle='#a77d70'; g.fillRect(0,y+fh-6,W,6);
      for(let b=0;b<reps;b++){ const x=b*W/reps, bw=W/reps; g.fillStyle='#485e63'; g.fillRect(x+bw*0.12,y+fh*0.22,bw*0.76,fh*0.5); g.fillStyle='#d9cbc0'; for(let k=1;k<4;k++) g.fillRect(x+bw*(0.12+k*0.19),y+fh*0.22,3,fh*0.5); g.fillRect(x+bw*0.12,y+fh*0.45,bw*0.76,3); }
    }
  }); }
  const tmB=t=>new THREE.MeshToonMaterial({map:t,gradientMap:GRAD});
  /* 塔樓 */
  block(BZ.x,25,BZ.z+10,40,30,34,'#d8d6d0',0.08);
  plane(40,30,tmB(bizFacade(8,3,7,1024,1024)),BZ.x,25,BZ.z-7.04,0,Math.PI);
  plane(40,30,tmB(bizFacade(8,3,7,1024,1024)),BZ.x,25,BZ.z+27.04);
  [-1,1].forEach(s=>plane(34,30,tmB(bizFacade(7,3,7,1024,1024)),BZ.x+s*20.04,25,BZ.z+10,0,s*Math.PI/2));
  block(BZ.x,40.3,BZ.z+10,40.8,0.6,34.8,'#cfc6b8',0.04);
  block(BZ.x-8,41.6,BZ.z+14,9,2,8,'#d6cec1',0.03);
  block(BZ.x+10,41.4,BZ.z+6,5,1.6,5,'#d6cec1',0.03);
  { const t=hText('院學商','#c9a24a','900 120px "Noto Serif TC","Songti TC",serif',600,160,90); plane(7,1.6,basic({map:t,transparent:true}),BZ.x,11.6,BZ.z-7.08,0,Math.PI); }
  /* 基座（三層） */
  // 原有牆線內挖出入口段，內部房間與碰撞、觸發範圍維持原設定。
  block(BZ.x,5,BZ.z+12.8,46,10,40.4,'#a89890',0.07);
  for (const s of [-1, 1]) block(BZ.x + s * 14.68, 5, BZ.z - 9.2, 16.64, 10, 3.6, '#a89890');
  // 校史館全景可見高樓正面連續陽台與中央開間，細刻薄板形成投影。
  for (let i = 0; i < 10; i++) {
    const y = 10.25 + 3 * i;
    const depth = i < 7 ? .48 : 1.22;
    block(BZ.x, y, BZ.z - 7 - depth / 2, 40.12, .165, depth, '#dcd4c4');
    block(BZ.x, y - .11, BZ.z - 7 - depth + .12, 40.12, .065, .24, '#826c5e');
    if (i >= 7) block(BZ.x, y + .86, BZ.z - 8.12, 40.06, .073, .11, '#776656');
  }
  for (let i = -4; i <= 4; i++) {
    block(BZ.x + 4.96 * i, 25, BZ.z - 7.17, .37, 30, .4, '#e4dac8');
    block(BZ.x + 4.96 * i, 35.46, BZ.z - 7.82, .28, 9.12, .89, '#d6c5ae');
  }
  block(BZ.x,10.15,BZ.z+11,46.4,0.3,44.4,'#a77d70',0.03);
  [-1,1].forEach(s=>{ plane(17,10,tmB(podTex(768,384,4)),BZ.x+s*14.5,5,BZ.z-11.04,0,Math.PI); plane(44,10,tmB(podTex(1024,384,10)),BZ.x+s*23.04,5,BZ.z+11,0,s*Math.PI/2); });
  /* 入口與原有四柱，先用未縮放的座標組裝，再隨整棟縮至 BZK */
  const ENZ = BZ.z - 11;
  entrance(BZ.x, ENZ);
  block(BZ.x, 10.6, ENZ - 3.8, 15, 1, 7.8, '#d8d3ca', .05);
  block(BZ.x, 10.21, ENZ - 7.71, 15.06, .095, .11, '#978774');
  { const ceil=canvasTex(256,128,(g,w,h)=>{ g.fillStyle='#ebe7df'; g.fillRect(0,0,w,h); g.strokeStyle='#d6d1c7'; g.lineWidth=2; for(let x=0;x<w;x+=21){ g.beginPath(); g.moveTo(x,0); g.lineTo(x,h); g.stroke(); } for(let y=0;y<h;y+=21){ g.beginPath(); g.moveTo(0,y); g.lineTo(w,y); g.stroke(); } g.fillStyle='#fff8e2'; for(let x=20;x<w;x+=42) for(let y=20;y<h;y+=42){ g.beginPath(); g.arc(x,y,4,0,7); g.fill(); } });
    plane(15,7.8,basic({map:ceil}),BZ.x,10.09,ENZ-3.8,Math.PI/2); }
  const PIL='#cbbda5', PBAND='#9f8371';
  [-6,-2,2,6].forEach(dx=>{ const x=BZ.x+dx, z=ENZ-6.6;
    block(x,6,z,1.2,9.2,1.2,PIL,0.04);
    block(x, 1.64, z, 1.27, .45, 1.27, '#958572');
    for(let y=2.72;y<10;y+=1.21) block(x,y,z,1.23,.056,1.23,PBAND);
    circC(x,z,0.75); });
  [-6,6].forEach(dx=>block(BZ.x+dx,9.2,ENZ-3.4,1,1,6.2,'#d2cdc4',0.03));
  block(BZ.x,9.2,ENZ-6.6,13.2,1,1,'#d2cdc4',0.03);
  /* 階梯、兩側磁磚矮牆 */
  for(let i=1;i<=7;i++){ const h=1.4-0.2*i; if(h<=0) break; block(BZ.x,h/2,ENZ-7.2-0.5*(i-0.5),16.4,h,0.5,i%2?'#bdb8af':'#c8c3ba',0.01); }
  const tileWall=canvasTex(128,64,(g,w,h)=>{ g.fillStyle='#e7dfcf'; g.fillRect(0,0,w,h); g.strokeStyle='#cfc5b2'; g.lineWidth=2; for(let x=0;x<=w;x+=16){ g.beginPath(); g.moveTo(x,0); g.lineTo(x,h); g.stroke(); } for(let y=0;y<=h;y+=16){ g.beginPath(); g.moveTo(0,y); g.lineTo(w,y); g.stroke(); } },[1,1]);
  [-1,1].forEach(s=>{ const x=BZ.x+s*8.6; block(x,0.9,ENZ-5.4,0.8,1.8,10.8,new THREE.MeshToonMaterial({map:tileWall,gradientMap:GRAD}),0.03); boxC(x-0.4,x+0.4,ENZ-10.8,ENZ); });
  flat(18,6,stoneMat(9,3),BZ.x,0.021,ENZ-13.6);
  /* 左側無障礙坡道與磁磚矮牆 */
  { const x0=BZ.x+9, x1=BZ.x+24, zc=ENZ-2.2, len=x1-x0, ang=Math.atan2(1.4,len);
    const rp=new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(len,1.4),0.2,3),toon('#b9b6af')); rp.position.set((x0+x1)/2,0.7,zc); rp.rotation.z=ang; rp.receiveShadow=true; scene.add(rp);
    const tw=new THREE.MeshToonMaterial({map:tileWall,gradientMap:GRAD});
    block((x0+x1)/2,1.1,zc-1.8,len,2.2,0.5,tw,0.03); block(x1+0.25,0.6,zc-0.4,0.5,1.2,3.4,tw,0.03);
    boxC(x0,x1+0.5,ENZ-4.1,ENZ); }
  /* 院名石碑 */
  { const sx=BZ.x-13.5, sz=ENZ-12.2;
    block(sx,0.55,sz,8.6,1.1,1.6,new THREE.MeshToonMaterial({map:tileWall,gradientMap:GRAD}),0.03);
    const gran=canvasTex(512,192,(g,w,h)=>{ g.fillStyle='#2a2b2e'; g.fillRect(0,0,w,h); g.strokeStyle='rgba(255,255,255,.08)'; g.lineWidth=2; for(let i=0;i<14;i++){ g.beginPath(); g.moveTo(0,Math.random()*h); g.bezierCurveTo(w*0.3,Math.random()*h,w*0.7,Math.random()*h,w,Math.random()*h); g.stroke(); }
      g.fillStyle='#e9eaec'; g.font='700 27px Georgia,"Noto Serif TC",serif'; g.fillText('College of Commerce',150,136); g.fillText('National Chengchi University',150,170); });
    block(sx,2.2,sz,8,2.2,0.6,'#2a2b2e',0.04);
    plane(7.9,2.15,basic({map:gran}),sx,2.2,sz-0.31,0,Math.PI);
    const plate=canvasTex(640,128,(g,w,h)=>{ const gr=g.createLinearGradient(0,0,0,h); gr.addColorStop(0,'#e4e5e7'); gr.addColorStop(1,'#a9abb0'); g.fillStyle=gr; g.fillRect(0,0,w,h);
      g.fillStyle='#1e1f22'; g.textBaseline='middle'; const t='國立政治大學商學院'; g.font='900 70px "Noto Serif TC","Songti TC",serif'; const step=(w-60)/(t.length); [...t].forEach((c,i)=>{ const m=g.measureText(c).width; g.fillText(c,30+step*(i+0.5)-m/2,h/2+4); }); });
    plane(6.2,1.0,basic({map:plate}),sx-0.6,2.75,sz-0.33,0,Math.PI);
    const badge=canvasTex(128,128,(g)=>{ g.fillStyle='#f4f4f2'; g.beginPath(); g.arc(64,64,60,0,7); g.fill(); g.strokeStyle='#1f3c8f'; g.lineWidth=4; g.beginPath(); g.arc(64,64,52,0,7); g.stroke(); g.fillStyle='#1f3c8f'; for(let k=0;k<5;k++){ const a=k/5*Math.PI*2-Math.PI/2; g.beginPath(); g.arc(64+Math.cos(a)*16,64+Math.sin(a)*16,12,0,7); g.fill(); } });
    plane(0.9,0.9,basic({map:badge,transparent:true}),sx+3.25,2.75,sz-0.33,0,Math.PI);
    boxC(sx-4.3,sx+4.3,sz-0.8,sz+0.8); }
  [[-40,-61],[-44,-61.5]].forEach(([x,z])=>tree(x,z,1.05));
  /* 北面（八德道側）：基座立面與後門。總務處 2026-09 公告商學院前人行通道施工時，請改由八德道後門進出 */
  { const NZ=BZ.z+33, DX=BZ.x+(-62-BZ.x)/BZK;   // 後門對著八德道對面的學思樓正門（世界 x = -62）
    plane(46,10,tmB(podTex(1024,384,10)),BZ.x,5,NZ+0.04);
    const door=canvasTex(512,352,(g,w,h)=>{ g.fillStyle='#2b2f35'; g.fillRect(0,0,w,h);
      g.fillStyle='#3d5d86'; g.fillRect(14,14,w-28,h-14);
      g.fillStyle='rgba(255,255,255,.14)'; g.beginPath(); g.moveTo(14,14); g.lineTo(w*0.42,14); g.lineTo(w*0.18,h); g.lineTo(14,h); g.fill();
      g.fillStyle='#1a1d22'; [w/4,w/2,w*3/4].forEach(x=>g.fillRect(x-3,14,6,h)); g.fillRect(14,h*0.3-3,w-28,6);
      g.fillStyle='#c9ccd0'; [w/2-14,w/2+8].forEach(x=>g.fillRect(x,h*0.55,6,46)); });
    plane(6.4,4.6,basic({map:door}),DX,2.3,NZ+0.06);
    block(DX,5.0,NZ+1.7,8.4,0.45,3.4,'#d8d3ca',0.04);   // 懸挑雨遮
    block(DX,0.06,NZ+1.1,7.6,0.12,2.2,'#cdc8bf',0.01);  // 門前平台
    const sign=hText('商學院後門','#f4f1ea','900 96px "Noto Sans TC",sans-serif',640,140,70);
    plane(5.6,1.2,basic({map:sign,transparent:true}),DX,7.7,NZ+0.08); }
  boxC(BZ.x-23,BZ.x+23,BZ.z-11,BZ.z+33);
  { const k=BZK, ax=BZA.x, az=BZA.z, g=new THREE.Group(); g.position.set(ax,0,az); g.scale.setScalar(k);
    scene.children.slice(_bzS).forEach(c=>{ c.position.x-=ax; c.position.z-=az; g.add(c); }); scene.add(g);
    colliders.slice(_bzC).forEach(c=>{ if(c.c){ c.x=ax+(c.x-ax)*k; c.z=az+(c.z-az)*k; c.r*=k; } else if(!c.obb){ c.x0=ax+(c.x0-ax)*k; c.x1=ax+(c.x1-ax)*k; c.z0=az+(c.z0-az)*k; c.z1=az+(c.z1-az)*k; } }); }
  // 風雩樓、四維網球場、八角亭已有自己的建築資料夾，這裡只保留範圍讓草地避開
  clearArea('風雩樓（福利社）',0,-117,26,18);
  clearArea('四維網球場',1,-141,24,24);
  clearArea('八角亭',44,-150,8,8);
}

export default defineBuilding({
  id: 'business-school',
  name: '商學院',
  build,
  // 入口階梯（整棟以 BZA 為基準縮放 BZK 倍）
  heightAt(x, z) {
    if (Math.abs(x - BZA.x) < 8.2 * BZK) {
      const zl = BZA.z + (z - BZA.z) / BZK;
      if (zl <= -49 && zl > -56.2) return 1.4 * BZK;
      if (zl <= -56.2 && zl > -59.7) return BZK * Math.max(0, 1.4 - 0.2 * Math.ceil((-56.2 - zl) / 0.5));
    }
    return null;
  },
  zones: [{ priority: 70, test: p => (p.x < -36 && p.x > -72 && p.z < -17 && p.z > -64) ? '商學院' : null }],
  map: [{ x: -54, z: -27, w: 34, d: 32, color: '#d8cbbb', label: '商學院' }],
  // 一樓內部：大廳 → 電梯廳 → 廁所前走道 → 交誼廳、販賣部（interior.js，照一樓平面配置圖）
  interior: {
    id: 'business-1f',
    name: '商學院一樓',
    build: buildInterior,
    light: interiorLight,
    background: '#d6e8f2',
    entrance: { x: -54, z: -52.6, r: 2.8, label: '進入商學院' },     // 入口平台上，玻璃門前
    spawn: { x: DOOR.x, z: DOOR.z - 2.6, yaw: 0, pitch: 0.25, face: Math.PI },
    exit: { x: DOOR.x, z: DOOR.z - 0.7, r: 2.2, label: '離開商學院' },
    returnTo: { x: -54, z: -53.6, yaw: 0, pitch: 0.3, face: Math.PI },
    bounds: { x0: R.x0 + 0.4, x1: R.x1 - 0.4, z0: R.z0 + 0.4, z1: R.z1 - 0.4 },
    camera: { x0: R.x0 + 0.3, x1: R.x1 - 0.3, z0: R.z0 + 0.3, z1: R.z1 - 0.2, ceil: HALL - 0.4, maxDist: 6 },
    heightAt: interiorHeight,
    zone: interiorZone,
  },
});
