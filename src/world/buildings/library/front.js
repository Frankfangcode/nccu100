/**
 * 中正圖書館朝四維道立面，依校史維基 2023 年 6 月正面照與館藏鳥瞰。
 * 下層依原來的牆與碰撞線退入，上層折向兩翼。這裡只建外觀。
 */
import * as THREE from 'three';
import { basic, block, canvasTex, GRAD, hText, mk, plane, toon } from '../../../render/kit.js';
import { facadeTrim } from '../../exterior-materials.js';

const ivory='#dfdcd3', limestone='#c6bdaf', pier='#bcb7ad', metal='#b9c5c5';
const relief={polygonOffset:true,polygonOffsetFactor:-.35,polygonOffsetUnits:-1};
const surface=map=>new THREE.MeshToonMaterial({map,gradientMap:GRAD,...relief});
const rows=basic({...relief,map:canvasTex(512,128,(g,w,h)=>{
  // 氣密窗、窗簾、室內書架色塊，三扇一個開間。
  for(let i=0;i<6;i++){
    const x=i*w/6, t=w/6, blind=[.17,.21,.57,.22,.1,.36][i];
    g.fillStyle=['#405361','#354957','#64767a'][i%3];g.fillRect(x,0,t+1,h);
    g.fillStyle=i%2?'#65808c':'#526b78';g.fillRect(x,12,t,48);
    g.fillStyle='#37434b';g.fillRect(x,95-i%3*8,t,42);
    g.fillStyle='#d7d1bd';g.fillRect(x,0,t,h*blind);
    g.fillStyle='#9b9a8f';g.fillRect(x,h*blind,t,3);
    g.fillStyle='#d7d8d3';g.fillRect(x,0,4,h);g.fillRect(x,69,t,3);
    if(i%2===0){g.fillStyle='#ffe8b3';g.fillRect(x+15,37,t*.63,2);}
  }
})});
const upperMap=canvasTex(128,128,(g)=>{
  g.fillStyle=ivory;g.fillRect(0,0,128,128);
  for(let x=0;x<128;x+=32){
    g.fillStyle='#8f918b';g.fillRect(x,13,32,58);
    g.fillStyle=x===32?'#87999c':'#546b75';g.fillRect(x+1,15,30,53);
    g.fillStyle='#d0d2cd';g.fillRect(x+1,15,30,16);
    g.fillStyle='#e0ded7';g.fillRect(x+15,29,2,39);g.fillRect(x+1,29,30,3);
  }
},[4,1]);
const topBands=[3,4,5].map(n=>{
  const map=upperMap.clone();map.repeat.x=n;map.needsUpdate=true;
  return surface(map);
});
const grid=surface(canvasTex(256,256,(g,w,h)=>{
  g.fillStyle=ivory;g.fillRect(0,0,w,h);
  for(let i=0;i<6;i++)for(let j=0;j<6;j++){
    const x=i*w/6,y=j*h/6;
    g.fillStyle='#938e83';g.fillRect(x+4,y+4,35,35);
    g.fillStyle='#424849';g.fillRect(x+10,y+10,25,25);
    g.fillStyle=(i+j*2)%4?'#526064':'#737e7e';g.fillRect(x+11,y+11,22,22);
    g.fillStyle='#dfd9c9';g.fillRect(x+4,y+35,35,4);g.fillRect(x+35,y+4,4,32);
  }
},[1,1.5]));
const door=basic({...relief,map:canvasTex(512,256,(g,w,h)=>{
  g.fillStyle='#293637';g.fillRect(0,0,w,h);
  for(let i=0;i<6;i++){
    const x=Math.floor(w*i/6);
    g.fillStyle=i===2||i===3?'#283338':'#445257';g.fillRect(x+3,63,80,182);
    g.fillStyle='#859695';g.fillRect(x+1,147,83,3);
    g.fillStyle='#c7c7ba';g.fillRect(x,0,3,h);
    if(i===1||i===4){
      g.fillStyle='#e8e0c9';g.fillRect(x+14,94,52,58);
      g.fillStyle='#618080';g.fillRect(x+14,94,52,18);
      g.fillStyle='#b26f54';g.fillRect(x+21,124,32,5);g.fillRect(x+21,133,23,4);
    }
  }
  g.fillStyle=metal;g.fillRect(0,57,w,6);g.fillRect(0,h-11,w,11);
})});

// 三個水平區段連續轉折。平台下方保留原來石獅與兩翼的斜向碰撞。
export function libraryFront(X){
  const a=8.1,b=14.5,c=26.4, back=-104, front=-97.47;
  const lines=[[-c,front],[-b,front],[-a,back],[a,back],[b,front],[c,front]];
  function volume(y,h,inset,color,out){
    const contour=[[-26,-110],...lines.map(([x,z])=>[x,z+inset]),[26,-110],[17,-110],[17,-114],[-17,-114],[-17,-110]];
    const shape=new THREE.Shape(contour.map(([x,z])=>new THREE.Vector2(x,-z)));
    const geo=new THREE.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false});
    geo.rotateX(-Math.PI/2);geo.translate(0,-h/2,106);
    mk(geo,toon(color),X,y+h/2,-106,{out});
  }
  volume(6.8,7.98,0,limestone,.034);
  volume(14.78,3.68,.52,ivory,.04);
  volume(18.46,.38,1.08,ivory,.025);
  volume(18.84,.13,1.24,'#d4cec2',.012);
  block(X,5.2,-109,26,3.2,10,'#686862',.03);
  for(const s of [-1,1]){
    const core=block(X+s*21.1,3.4,-105.3,13,6.8,10,limestone,.04);
    core.rotation.y=-s*.5;
    const glass=plane(12.85,2.52,rows,X+s*(21.1-5.13*Math.sin(.5)),5.34,-105.3+5.13*Math.cos(.5),0,-s*.5);
    glass.castShadow=false;
  }
  // 每段的 u 軸沿著正面走，d 軸為牆面向外的距離。
  for(let i=0;i<5;i++){
    const [x0,z0]=lines[i],[x1,z1]=lines[i+1],angle=-Math.atan2(z1-z0,x1-x0);
    const w=Math.hypot(x1-x0,z1-z0),co=Math.cos(angle),si=Math.sin(angle);
    const px=(u,d)=>X+(x0+x1)/2+co*u+si*d,pz=(u,d)=>(z0+z1)/2-si*u+co*d;
    const pane=(u,y,d,width,h,mat)=>plane(width,h,mat,px(u,d),y,pz(u,d),0,angle);
    const outer=i===0||i===4;
    const bins=outer?16:i===2?20:12;
    const depth=.52*co;
    pane(0,16.56,depth+.108,w,3.44,topBands[bins/4-3]);
    facadeTrim(trim=>{
      const ledge=(u,y,d,width,h,t,col)=>{
        const m=trim(px(u,d),y,pz(u,d),width,h,t,col);
        m.rotation.y=angle;
      };
      // 一體成形的簷帶下方保留透空，密排直片形成實際側影。
      ledge(0,18.13,depth+.22,w,.68,.68,ivory);
      ledge(0,14.71,depth-.09,w,.15,.64,'#c5baa9');
      for(let j=0;j<bins;j++){
        const u=w*(j+.5)/bins-w/2;
        ledge(u,16.2,depth+.31,.102,4.13,.68,ivory);
      }
      if(outer){
        const span=(w-1.04)/2;
        for(const side of [-1,1]){
          const mid=side*(span+.44)/2;
          pane(mid,10.68,.119,span,7.74,grid);
          for(let j=0;j<=6;j++)ledge(mid+(j/6-.5)*span,10.68,.18,.092,7.76,.34,ivory);
          for(let j=0;j<=9;j++)ledge(mid,6.81+j*.86,.18,span,.091,.34,ivory);
        }
        for(const u of [-w/2+.1,0,w/2-.1])ledge(u,10.75,.22,.32,7.9,.45,pier);
      }else{
        const bays=i===2?3:2;
        for(const y of [9.49,13.39]){
          for(let j=0;j<bays;j++){
            const span=w/bays, u=(j+.5)*span-w/2;
            pane(u,y,.118,span-.04,1.78,rows);
            for(const k of [-1,1])ledge(u+k*span/6,y,.18,.068,1.81,.33,metal);
          }
          for(const s of [-1,1])ledge(0,y+s*.92,.182,w,.1,.37,'#e2dbc9');
        }
        for(const y of [7.68,11.45]){
          ledge(0,y,.082,w,1.64,.16,'#b39e84');
          ledge(0,y,.177,w,.04,.054,'#9c8a74');
        }
      }
    });
  }
  // 四根柱子圍出三個開間，中間是退縮的自動門，兩側保留成排的金屬櫃。
  for(const x of [-8.1,-2.7,2.7,8.1]){
    block(X+x,9.18,-103.83,.79,11.14,.83,pier,.027);
    block(X+x,4.99,-103.72,.84,2.75,.69,'#a69b8b',.017);
    block(X+x,6.33,-103.34,.21,.43,.15,ivory,.01);
  }
  for(const x of [-5.4,0,5.4])plane(4.72,3.17,door,X+x,5.2,-103.88);
  for(const s of [-1,1])plane(4.45,2.85,rows,X+s*10.63,5.16,-103.87);
  facadeTrim(trim=>{
    for(const s of [-1,1]){
      for(let i=0;i<10;i++){
        const x=X+s*(3.3+i*.46);
        trim(x,4.015,-103.77,.431,.8,.365,'#8e9289');
        trim(x,4.24,-103.57,.26,.056,.03,'#4c5351');
        trim(x,4.14,-103.57,.13,.044,.027,'#d1c6a8');
      }
      trim(X+s*5.4,4.47,-103.75,4.64,.084,.44,metal);
      trim(X+s*1.41,4.83,-103.82,.058,.8,.087,metal);
      trim(X+s*1.41,4.83,-103.87,.13,.085,.13,metal);
      for(const x of [2.7,8.1]){
        trim(X+s*x,5.28,-103.351,.54,.76,.035,'#e8e5d8');
        trim(X+s*x,5.42,-103.324,.51,.45,.024,x<5?'#658aa1':'#985950');
      }
    }
    trim(X,5.99,-103.83,4.61,.17,.29,'#c1bbae');
    trim(X,4.79,-103.816,3.86,.03,.085,metal);
    trim(X,3.642,-103.8,4.66,.07,.44,metal);
  });
  const name=hText('館書圖正中','#79512a','900 112px "Noto Serif TC","Noto Serif CJK TC",serif',820,164,90);
  plane(5.41,1.12,basic({...relief,map:name,transparent:true}),X,11.55,-103.72);
}
