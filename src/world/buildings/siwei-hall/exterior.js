/**
 * 四維堂外觀。
 */
import * as THREE from 'three';
import { CAMPUS_GUIDE } from '../../campus-guide-layout.js';
import { basic, block, canvasTex, flat, hText, mk, plane, toon } from '../../../render/kit.js';
import { boxC } from '../../../core/collision.js';
import { glass, sequence, stone, facadePanes } from '../../exterior-materials.js';

export function buildExterior() {
  const { pane, finish } = facadePanes();
  /* ---------- 四維堂外觀 ---------- */
  const SW=stone('#a6a69d',[3,3]), SW2=stone('#99998f',[2,2]);
  const frame='#e7e4d7', edge='#b9b4a3', sill='#575752';
  flat(28,10,stone('#bfb39e',[7,2.5],true),0,0.024,-71);
  for(const x of [-14,14]) flat(.6,10,'#9e604b',x,.026,-71);
  flat(28.6,.6,'#9e604b',0,.027,-66);
  // 入口退入外牆 58 公分，兩旁牆墩和簷下樑維持原有外緣，屋頂仍在 12 公尺。
  const hall=CAMPUS_GUIDE.hallFront;
  block(hall.x,7.92,hall.z,hall.width,8.16,hall.depth,SW,.045);
  block(hall.x,1.92,hall.z-.29,hall.width,3.84,hall.depth-.58,SW);
  for(const sign of [-1,1]) {
    block(sign*5.46,1.92,-76.3,3.08,3.84,.6,SW,.027);
    block(sign*3.95,1.88,-76.24,.15,3.76,.82,edge);
    block(sign*1.34,1.87,-76.18,.28,3.74,.76,edge);
  }
  block(0,5.8,-92.5,14,11.6,28,SW,.05);
  for(const s of [-1,1]) {
    const x=s*10.5;
    block(x,4.5,-90.5,7.2,9,25,SW2,.045);
    block(x,.38,-77.95,7.22,.76,.17,'#6d6960');
    block(x,8.54,-77.88,7.22,.24,.34,edge);
    for(let r=0;r<2;r++) for(let k=-1;k<=1;k++) {
      const u=x+k*2.2,y=2.6+r*3.4;
      block(u,y,-77.95,1.63,2.28,.19,sill);
      pane(1.42,2.04,u,y,-77.81);
      block(u,y-1.13,-77.79,1.81,.12,.45,edge);
      block(u,y+1.13,-77.78,1.81,.15,.48,edge);
      block(u,y,-77.75,.062,2.06,.07,frame);
      block(u,y+.42,-77.75,1.43,.064,.07,frame);
    }
    // 禮堂側牆的高窗、結構柱和落水管
    for(let j=0;j<8;j++){
      const z=-79.7-3*j;
      block(s*14.11,4.4,z-1.47,.25,8.8,.32,edge);
      pane(2.28,4.1,s*14.17,6.1,z,s*Math.PI/2);
      for(let k=-2;k<=2;k++) block(s*14.23,6.1+k*1.01,z,.09,.079,2.35,frame);
      block(s*14.23,6.1,z,.09,4.1,.092,frame);
    }
    block(s*13.78,4.4,-77.82,.105,8.8,.16,sill);
  }
  // 三組白色格窗。自製的彩字隔著玻璃顯露，窗框和分隔牆是真的立體構件。
  plane(7.76,4.8,glass(6,7),0,7.03,-75.945);
  for(const x of [-2.68,0,2.68]){
    for(const u of [-1.15,0,1.15]) block(x+u,7.03,-75.83,.104,4.91,.17,frame);
    for(let i=0;i<=7;i++) block(x,4.63+i*4.8/7,-75.84,2.34,.084,.15,frame);
  }
  for(const s of [-1,1]){
    block(s*1.34,7.03,-75.76,.43,5.01,.45,SW);
    block(s*4.19,7.06,-75.76,.66,5.2,.45,edge);
    block(s*5.86,2.1,-75.91,1.77,1.86,.23,sill);
    pane(1.58,1.68,s*5.86,2.1,-75.75);
    block(s*5.86,1.16,-75.73,1.83,.08,.32,edge);
    block(s*5.86,3.17,-75.82,.48,.15,.12,'#964339');
    block(s*6.88,5.87,-75.93,.22,11.72,.21,'#827c6f');
  }
  block(0,9.73,-75.72,9.04,.56,.59,edge);
  block(0,11.79,-75.84,14.02,.06,.36,'#736f64');
  block(0,11.91,-75.96,14.1,.16,.36,sill);
  const swName=hText('堂維四','#212a2d','900 120px "Noto Serif TC",serif',768,160,97);
  plane(7.41,1.54,basic({map:swName,transparent:true}),0,10.93,-75.91);
  block(0,4.1,-74.93,14.68,.44,2.52,SW,.03);
  block(0,4.36,-74.92,14.82,.092,2.61,sill);
  block(0,3.86,-74.96,14.24,.12,2.32,edge);
  for(let i=0;i<5;i++) block(0,3.764,-74.04-i*.38,14.06,.065,.073,sill);
  for(const x of [-3.86,3.86]) block(x,3.68,-75.18,.12,.15,2.24,'#79776b');
  // 入口門扇、氣窗、黃銅把手與簷下燈
  const light=basic({color:'#ffe2a6'});
  for(const x of [-2.68,0,2.68]) {
    block(x,1.97,-76.5,2.47,3.71,.21,'#47423d');
    pane(2.22,3.38,x,1.98,-76.34);
    for(const dx of [-1.11,0,1.11]) block(x+dx,1.98,-76.27,.091,3.46,.12,frame);
    for(const y of [.37,.92,1.45,2,2.55,3.1,3.67]) block(x,y,-76.25,2.3,.07,.12,frame);
    for(const s of [-1,1]) block(x+s*.16,1.58,-76.15,.049,.81,.082,'#d4a762');
    block(x,3.76,-74.68,1.45,.065,.14,light);
  }
  block(0,.09,-75.27,8.06,.18,2.49,'#747471');
  block(0,.058,-73.89,8.32,.116,.33,'#bcb7a7');
  [-9,9].forEach(x=>{ [-1.2,1.2].forEach(dx=>mk(new THREE.CylinderGeometry(0.07,0.07,2.4,6),toon('#6b4a35'),x+dx,1.2,-70.5,{out:0.02}));
    const pt=canvasTex(512,256,(g,w,h)=>{
      g.fillStyle='#69554a'; g.fillRect(0,0,w,h);
      const words=x<0?['校慶','校友日','社團','講座','音樂會']:['山城','攝影展','劇場','藝文','社團'];
      const colors=['#843636','#e8dcb9','#285752','#db8856','#e5d9c4'];
      for(let i=0;i<10;i++){
        g.save(); g.translate(12+(i%5)*100,12+115*Math.floor(i/5)); g.rotate(.064*Math.sin(i*6.7+x));
        g.fillStyle=colors[i%5];g.fillRect(0,0,91,106);
        g.fillStyle=i%5===1||i%5===4?'#443f3b':'#fff6d6';
        g.font='700 23px "Noto Serif TC",serif';
        g.fillText(words[i%5],8,34);
        for(let j=0;j<3;j++)g.fillRect(8,45+j*7,66-8*j,1.8);
        g.fillRect(8,80,21,17); g.fillRect(36,90,42,5);
        g.fillStyle='#e2ce9a';g.fillRect(33,-4,24,10);
        g.restore();
      }
    });
    plane(2.6,1.3,basic({map:pt}),x,1.6,-70.44); block(x,1.6,-70.55,2.8,1.5,0.15,'#7a5a43');
    block(x,2.55,-70.5,3.4,0.15,1.1,'#7a5a43',0.03); boxC(x-1.5,x+1.5,-70.8,-70.2); });
  // 花台落在既有的綠籬碰撞範圍內
  const rand=sequence(1958);
  const leaf=new THREE.IcosahedronGeometry(1,0);
  for(const x of [-11.5,11.5,-6.5,6.5]){
    block(x,.21,-68,3.2,.42,1.1,'#817b70',.021);
    block(x,.4,-68,3.22,.072,1.14,edge);
    for(let i=0;i<17;i++){
      const u=x-1.39+i*.172, z=-68+rand()*.42-.21;
      mk(leaf,toon(['#365948','#568040','#839943'][i%3]),u,.59+rand()*.12,z)
        .scale.set(.34,.24+rand()*.14,.34);
      for(let k=0;k<2;k++){
        mk(leaf,toon(i%3?'#da5e54':'#ffb885'),u+rand()*.19,.82+rand()*.15,z+rand()*.16,{cast:false})
          .scale.set(.072,.055,.077);
      }
    }
    boxC(x-1.6,x+1.6,-68.55,-67.45);
  }
  // top=11：正面門廳屋頂（下面）頂面在 y=12，可以站人（見 index.js 的 heightAt、
  // systems/eagle/index.js 的 ROOF）；高度到 11 以上就不擋，不然站在屋頂上會被這個
  // 包住整棟樓的碰撞箱從旁邊橫向推開。
  boxC(-14.2,14.2,-107,-76,11);
  // 前廳可站立的平頂維持 y=12，後方才是禮堂的緩坡金屬屋頂。
  const roof=stone('#727e7b',[4,8]);
  for(const s of [-1,1]){
    const panel=block(s*7.2,11.57,-92.92,14.6,.19,27.76,roof);
    panel.rotation.z=-s*.099;
    for(let j=0;j<16;j++){
      block(s*7.2,11.68,-79.23-1.82*j,14.62,.072,.061,sill).rotation.z=-s*.099;
    }
    block(s*10.55,9.91,-92.83,7.26,1.88,27.61,SW2);
    block(s*10.55,9.05,-90.54,7.58,.21,25.62,sill);
  }
  // 封閉斜屋面下的前後三角牆。
  const end=new THREE.BufferGeometry();
  end.setAttribute('position',new THREE.Float32BufferAttribute([-14.32,10.81,0,14.32,10.81,0,0,12.28,0],3));
  end.computeVertexNormals();
  for(const z of [-79.16,-106.64]) mk(end,toon('#9d9c92',{side:THREE.DoubleSide}),0,0,z);
  block(0,12.35,-92.9,.19,.12,27.82,sill);
  block(0,12.98,-104,3.51,1.4,2.6,'#445154');
  for(let i=0;i<=4;i++) block(0,12.4+i*.32,-102.66,3.5,.055,.06,edge);
  finish();
}
