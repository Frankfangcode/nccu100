/**
 * 行政大樓面向廣場。依 2022、2023 正面與校方斜側照處理上方成對窗、
 * 四列方窗、凹廊與兩端鏤空構架，保留原本的騎樓和通行淨高。
 */
import * as THREE from 'three';
import { basic, canvasTex, hText, mk, plane } from '../../../render/kit.js';
import { facadeTrim } from '../../exterior-materials.js';

const stone='#aaa9a4',light='#bebcb4',shade='#858887',aluminum='#9b9f9e';
const panes=['#293a40','#405059','#3b484e','#52636a','#4c5554','#596361','#2a353d'];

function doorBank(){
  const map=canvasTex(512,256,(g,w,h)=>{
    g.fillStyle='#222d32';g.fillRect(0,0,w,h);
    for(let i=0;i<8;i++){
      const x=i*64;
      g.fillStyle=i===3||i===4?'#364145':panes[i%7];
      g.fillRect(x,60,63,194);
      g.fillStyle='#637268';g.fillRect(x,80,63,32-(i%3)*6);
      g.fillStyle='#303435';g.fillRect(x,196,63,56);
      g.fillStyle='#b7b4aa';g.fillRect(x,0,4,h);
      if(i===1||i===6){
        g.fillStyle='#e4d7bf';g.fillRect(x+6,121,48,66);
        g.fillStyle='#63808d';g.fillRect(x+6,121,48,21);
        g.fillStyle='#a3664b';g.fillRect(x+11,151,39,6);
      }
    }
    g.fillStyle='#c6bfa9';g.fillRect(0,51,w,8);g.fillRect(0,185,w,4);g.fillRect(0,243,w,13);
  });
  return basic({map});
}

// 讓窗框埋入牆內。三片花崗石面各保留單一網格，洞口隨窗寬改變。
function reveal(X,Z,panel){
  const {center,bottom,w,h,mat,holes}=panel;
  const rect=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([u,v])=>new THREE.Vector2(u,v));
  const face=new THREE.Shape(rect(-w/2,0,w,h));
  for(const [x,y,width,height] of holes){
    face.holes.push(new THREE.Path(rect(x-center-width/2,y-bottom-height/2,width,height).reverse()));
  }
  const shell=new THREE.ExtrudeGeometry(face,{depth:.36,bevelEnabled:false});
  const {position,uv}=shell.attributes;
  for(let i=0;i<position.count;i++){
    uv.setXY(i,(position.getX(i)+w/2+position.getZ(i))/w,(position.getY(i)+position.getZ(i))/h);
  }
  mk(shell,mat,X+center,bottom,Z+panel.z);
}

export function portico(X,Z,granite){
  const panels=[-1,1].map(s=>({center:9.35*s,w:6.30,h:11.50,bottom:4.5,z:12.45,mat:granite[s>0?1:0],holes:[]}));
  panels.push({center:0,w:33,h:5.99,bottom:16.24,z:13.21,mat:granite[2],holes:[]});
  plane(4.92,3.23,doorBank(),X,2.83,Z+11.697);
  const name=hText('樓大政行','#242327','900 122px "Noto Serif TC","Noto Serif CJK TC",serif',1120,156,108);
  plane(7.91,1.10,basic({map:name,transparent:true}),X,13.61,Z+13.06);
  facadeTrim(trim=>{
    const bar=(x,y,z,w,h,d,c=stone)=>trim(X+x,y,Z+z,w,h,d,c);

    // 沿用門前原有柱心。門內框退到第二排梁後，從斜角仍可看到天花與窗楣。
    for(const s of [-1,1]){
      bar(3*s,7.08,12.3,1.03,11.97,1.23);
      bar(3*s,1.51,12.3,1.09,.63,1.29,shade);
      for(let k=1;k<10;k++)bar(3*s,1.79+k*1.10,12.3,1.035,.02,1.236,'#8a8982');
      bar(2.48*s,5.9,11.66,.43,9.46,.45,light);
      bar(2.21*s,3,11.71,.115,3.5,.2,aluminum);
      bar(.27*s,2.71,11.76,.052,.64,.07,light);
      for(const x of [3.87,5.16]){
        bar(s*x,6.71,9.34,1.02,4.53,.70,stone);
        bar(s*x,4.6,9.35,1.02,.21,.73,shade);
      }
      bar(s*4.75,4.61,10.4,3.12,.37,2.89,stone);
      bar(s*5.89,10.51,11.22,.48,12,3.78,stone);
      bar(s*5.85,7.24,11.42,.61,.16,3.59,shade);
    }
    bar(0,5.97,11.44,4.52,3.04,.38,'#403e40');
    for(let i=-4;i<=4;i++)bar(i*.5,5.97,11.7,.048,3.07,.09,aluminum);
    for(const y of [4.5,6.16,6.86,7.47])bar(0,y,11.71,4.55,.084,.15,aluminum);
    bar(0,7.84,11.41,4.6,.91,1.02,light);
    bar(0,3.72,11.87,4.5,.18,.39,light);
    bar(0,1.25,11.83,4.42,.085,.57,shade);
    // 上方兩層橫梁與透空格片。館名放在較高的外側長梁，不被巨柱擋字。
    for(const [y,z] of [[10.82,11.63],[13.6,12.91]]){
      bar(0,y,10.11,12.36,1.09,2.35,stone);
      bar(0,y,z-.26,12.61,1.14,.53,light);
      bar(0,y-.55,z-.12,12.61,.069,.34,shade);
      for(let j=-5;j<=5;j++)bar(j*1.04,y,z+.008,.012,1.09,.012,'#9a978f');
    }
    for(let i=-5;i<=5;i++){
      bar(i*1.04,15.06,10.83,.21,1.89,3.46,light);
      bar(i*1.04,12.19,9.84,.19,1.71,1.85,stone);
      bar(i*1.04,9.21,9.37,.22,2.1,.74,stone);
    }
    // 兩翼共三十二扇窗，窄壓框、上深下淺的窗洞和窗台。
    function windowBay(x,y,w,h,i){
      const panel=panels[y>16?2:x<0?0:1],z=panel.z;
      panel.holes.push([x,y,w+.16,h+.14]);
      bar(x,y,z+.058,w+.17,h+.16,.075,panes[i%panes.length]);
      bar(x,y+h*.32,z+.115,w,.32*h,.062,i%5===2?'#968e7f':'#323c43');
      bar(x,y,z+.154,.041,h+.14,.062,aluminum);
      bar(x,y-h/2-.044,z+.23,w+.22,.092,.35,light);
      for(const s of [-1,1])bar(x+s*(w/2+.035),y,z+.18,.067,h+.12,.24,shade);
      bar(x,y+h/2+.02,z+.176,w+.18,.086,.25,shade);
    }
    for(const s of [-1,1]){
      for(let j=0;j<4;j++)for(let i=0;i<4;i++){
        windowBay(s*(7.05+i*1.525),6.47+j*2.59,.91,1.35,6+s+i+j*2);
      }
      // 轉角外廊與兩個深色通透的側面開間。
      for(const y of [4.59,7.4,9.99,12.58,15.7]){
        bar(s*14.15,y,10.9,3.55,.30,4.16,light);
        bar(s*14.15,y+.11,12.82,3.55,.42,.34,stone);
      }
      for(let i=0;i<3;i++){
        bar(s*(13.43+i*1.16),10.27,12.75,.31,11.45,.46);
        bar(s*15.77,10.27,9.69+1.27*i,.46,11.45,.24);
      }
      bar(s*14.19,9.92,10.9,3.6,.58,4.2,light);
    }

    // 頂層：七對窗，中央六扇下方變成狹長窗，外側維持短方窗。
    for(let j=-3;j<=3;j++)for(const s of [-1,1]){
      const x=j*4.65+s*.91,center=Math.abs(j)<2;
      windowBay(x,20.38,center?1.29:.93,1.44,8+2*j+s);
      windowBay(x,17.91,center ? .52 : .93,1.41,5+j+s);
      if(center)bar(x,19.11,13.58,.7,.77,.06,shade);
    }
    // 校史照片的屋頂架空薄棚。採用原有照明。
    for(let i=-9;i<=9;i++)bar(1.68*i,22.93,12,.086,.84,.11,shade);
    bar(0,23.33,10.37,31.1,.122,3.91,'#64696a');
    bar(0,23.37,12.3,31.2,.1,.11,aluminum);
  });
  for(const panel of panels)reveal(X,Z,panel);
}
