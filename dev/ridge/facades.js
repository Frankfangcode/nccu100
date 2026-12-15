// 以校方圖文對位的道路立面。單位為遊戲座標，側背面、細部和樓距為造景推估。
import * as T from 'three';
import {MOBILE} from '../../src/core/engine.js';
import {basic,canvasTex} from '../../src/render/kit.js';
import {sequence} from '../../src/world/exterior-materials.js';
import {batch} from './arts.js';
import {offset,station,arts} from './path.js';

const cream='#f2e7ce',bronze='#594842',slate='#304047',stone='#9c9889';
const texture=(draw,w=512,h=256)=>canvasTex(w,h,draw);
function courses(red){
  const map=texture((c,w,h)=>{
    const random=sequence(red?421:139),dx=red?32:64,dy=red?12:32;
    c.fillStyle=red?'#d8af95':'#635e53';c.fillRect(0,0,w,h);
    for(let i=0;i<h/dy;i++)for(let j=-1;j<w/dx;j++){
      const l=red?49:55;
      c.fillStyle='hsl('+(red?15:37)+','+(red?37:11)+'%,'+(l+random()*10)+'%)';
      c.fillRect((j+i%2*.5)*dx,i*dy,dx-1,dy-1.5);
    }
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;
  const m=new T.MeshLambertMaterial({map});
  m.userData.tileSize=red?4:7;
  return m;
}
export const glass=basic({map:texture((c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h);
  for(const [i,color] of [[0,'#32516a'],[.4,'#6893a4'],[.63,'#b3c7c3'],[1,'#4d7277']])g.addColorStop(i,color);
  c.fillStyle=g;c.fillRect(0,0,w,h);
  for(let j=0;j<3;j++){
    c.fillStyle=['#648487','#3d6166','#294654'][j];c.beginPath();c.moveTo(0,h);
    for(let x=0;x<=w;x+=4)c.lineTo(x,125+j*34+28*Math.sin(x/100+j)+14*Math.cos(x/30+j)+5*Math.cos(x));
    c.lineTo(w,h);c.fill();
  }
  c.fillStyle='#ffe2a87a';c.fillRect(42,55,96,5);c.fillRect(265,55,96,5);
  c.fillStyle='#c7f0ed27';c.transform(1,0,-.37,1,0,0);c.fillRect(210,0,71,h);c.fillRect(295,0,9,h);
})});
function plaque(name,english,vertical=false){
  return basic({map:texture((c,w,h)=>{
    c.fillStyle=vertical?'#d9d4c7':'#994f3d';c.fillRect(0,0,w,h);
    c.fillStyle=vertical?'#393532':'#ffdf87';c.textAlign='center';c.shadowColor='#442e22';c.shadowOffsetY=4;
    c.font='bold 118px serif';
    if(vertical)[...name].forEach((ch,i)=>c.fillText(ch,w/2,148+i*148));
    else{
      c.fillText([...name].join('  '),w/2,139,w-38);
      c.font='bold 57px Georgia,serif';c.fillText(english,w/2,223,w-46);
    }
  },vertical?160:768,vertical?512:256)});
}
function terrace(b,width,depth){
  const {box,bar}=b;
  box(0,-4.51,-4,width,10,12,stone);
  box(0,-2.25,(depth+2)/2,width,5.65,depth-2,courses(false));
  box(0,.56,(depth+2)/2,width+.2,.16,depth-1.8,'#dbcbb3');
  for(let i=0;i<6;i++)box(0,.56-i*.12,depth+.16+i*.32,6.6,.16,.34,i%2?'#cbbca4':'#b7aa97');
  for(const s of [-1,1]){
    bar([s*3.2,1.49,depth],[s*3.2,.8,depth+1.93],.045,slate);
    for(let k=0;k<2;k++)bar([s*3.2,.6-.64*k,depth+k*1.93],[s*3.2,1.48-.68*k,depth+k*1.93],.04,slate);
    const span=width/2-3.6;
    box(s*(3.6+span/2),.88,depth-.55,span,.52,1.05,'#a97354');
    for(let k=0;k<span-1;k++){
      const x=s*(4.3+k);
      b.add(new T.IcosahedronGeometry(.7,0).scale(1,.8,.8).translate(x,1.39+.16*Math.cos(k),depth-.56),k%2?'#50713d':'#698440');
      if(!MOBILE&&k%3===1)b.add(new T.IcosahedronGeometry(.19,0).translate(x,1.6,depth-.03),'#d97672');
    }
  }
}
function windowBay(b,x,y,z,w,h,side=0){
  const {box}=b,sign=side||1;
  const pane=(u,v,d,a,l,t,m)=>side?box(x+d*sign,y+v,z+u,t,l,a,m):box(x+u,y+v,z+d,a,l,t,m);
  pane(0,0,0,w,h,.1,glass);
  pane(0,h*.19,.085,w,.052,.07,bronze);
  pane(0,-h/2,.12,w+.04,.084,.38,cream);
  for(const u of MOBILE?[0]:[-.28,0,.28])pane(w*u,0,.09,.055,h,.09,slate);
}
function international(g){
  const b=batch(g),{box,bar}=b,brick=courses(true),cap='#e2dacd';
  terrace(b,32,9);
  // 三段量體。左翼前出，右側退縮，樓梯核心與轉角窗高過女兒牆。
  for(const [x,n,z] of [[-8.9,4,2.3],[9.8,3,.55],[1.32,2,.1]]){
    const w=n*3.36;
    box(x,7.24,z-5,w,13.28,9.6,bronze);
    for(let i=0;i<6;i++){
      const y=1.79+i*2.17;
      box(x,y+.67,z-4.85,w+.06,.83,10,brick);
      box(x,y+.29,z-4.86,w+.11,.1,10.16,cream);
      box(x,y-.99,z-4.86,w+.11,.1,10.16,cap);
      for(let j=0;j<n;j++){
        const a=x+(j-(n-1)/2)*3.36;
        box(a-1.52,y-.33,z,.46,1.28,.31,brick);
        box(a+1.58,y-.33,z,.22,1.28,.31,brick);
        windowBay(b,a+.12,y-.33,z-.09,2.78,1.24);
      }
      if(n!==2)for(let j=0;j<3;j++){
        const s=Math.sign(x),a=x+s*w/2;
        box(a,y-.33,z-3.3*j-.01,.19,1.34,.48,brick);
        windowBay(b,a+s*.05,y-.33,z-3.3*j-1.65,2.85,1.24,s);
      }
    }
    box(x,13.93,z-4.78,w+.18,.21,10.21,cap);
  }
  box(2.03,8.23,-1.91,6.38,15.26,7.34,brick);
  for(let i=1;i<=6;i++){
    const y=.74+i*2.17;
    box(2.03,y,1.8,6.41,.12,.17,cream);
    if(i<6){
      windowBay(b,4.13,y+.72,1.85,2.08,1.35);
      windowBay(b,5.26,y+.72,.84,2.04,1.35,1);
    }
  }
  box(2.03,14.74,1.8,5.84,1.89,.12,plaque('國際大樓','International Building'));
  box(2.03,15.96,-1.91,6.65,.23,7.64,cap);
  for(const s of [-1,1]){
    bar([s*3,.62,4],[s*3,3.54,4],.2,cap,.25,12);
    box(s*1.25,1.94,2.22,2.44,2.56,.19,glass);
    box(s*.08,1.94,2.34,.09,2.58,.09,slate);
    box(s*.24,1.81,2.41,.045,.58,.045,cream);
  }
  box(0,3.54,3.15,7.85,.38,3.93,brick);
  box(0,3.78,3.15,7.95,.13,4.05,cream);
  for(let i=-4;i<=4;i++)box(i*.8,3.31,4.72,.44,.07,.19,'#ffe598');
  // 入口上方的弧形露臺與雙層金屬欄杆
  for(let i=-10;i<=10;i++){
    const a=i*.099,x=5.3+3.58*Math.sin(a),z=.62+3.58*Math.cos(a);
    box(x,4.53,z,.38,.78,.4,brick,a);
    box(x,5.34,z,.04,.89,.04,slate);
    for(const h of [5.32,5.79])box(x,h,z,.39,.043,.06,cream,a);
    if(i%3===0)b.add(new T.IcosahedronGeometry(.56,1).scale(1,1.7,1).translate(x-.6*Math.sin(a),5.36,z-.55*Math.cos(a)),'#355536');
  }
  b.flush();
}
function halls(g,jitao){
  const b=batch(g),{box}=b,w=jitao?23:22,n=jitao?5:4,brick=courses(true);
  terrace(b,w+1,5.4);
  box(0,1.22*n+.52,-4,w,2.44*n,8,brick);
  for(let i=0;i<n;i++){
    const y=i*2.44+1.89;
    box(0,y+.87,-3.89,w+.3,.69,8.54,jitao?cream:'#ca835d');
    for(let j=-3;j<=3;j++){
      windowBay(b,j*3,y-.18,.11,2.61,1.53);
      box(j*3-1.4,y-.18,.21,.27,1.83,.51,cream);
    }
    for(let k=0;k<2;k++)windowBay(b,-w/2-.09,y-.17,-1.9-3.6*k,2.87,1.56,-1);
  }
  box(-2,5.52,.42,1.52,10,1,cream);
  box(-2,8.54,.96,1.34,4.3,.12,plaque(jitao?'季陶樓':'百年樓','',true));
  box(1.5,3.42,1.6,5.84,.32,3.62,cream);
  box(1.5,1.93,.41,5.22,2.62,.17,glass);
  if(jitao){
    for(let i=0;i<=12;i++)box(.43+i*.33,5.38,1.46,.105,3.67,.19,cream);
    for(let i=0;i<=11;i++)box(2.4,3.6+i*.32,1.46,4.12,.106,.19,cream);
  }else for(const s of [-1,1])box(s*9,5.42,1,3.8,9.84,2.2,brick);
  b.flush();
}
export function academic(group){
  for(const [p,depth,name] of [[station(510),13,'百年樓'],[station(576),13,'季陶樓'],[arts,16.4,'國際大樓']]){
    const g=group(offset(p,-depth),Math.atan2(p.nx,p.nz));
    g.name=name;
    if(p===arts)international(g);else halls(g,name==='季陶樓');
  }
}
