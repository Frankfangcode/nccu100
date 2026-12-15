import * as T from 'three';
import {block,basic,canvasTex} from '../../src/render/kit.js';
import {gateX,gateZ} from './seam.js';

// 旗架和路面箭頭標明觸發範圍。上校區兩側仍可繞行。
export function arch(scene,heightAt,outside){
  const g=new T.Group();
  g.userData.noOcc=true;
  if(outside){
    g.position.z=1;
    block(0,-.15,-3,5.25,.26,6,'#636b70',0,g);
  }else g.position.set(gateX,heightAt(gateX,gateZ)+.065,gateZ);
  scene.add(g);
  const tex=canvasTex(768,160,(c,w,h)=>{
    c.fillStyle='#144642';c.fillRect(0,0,w,h);
    c.strokeStyle='#d5b675';c.lineWidth=5;c.strokeRect(8,8,w-16,h-16);
    c.fillStyle='#fff8d4';c.textAlign='center';c.font='bold 72px sans-serif';
    c.fillText(outside?'↑ 自強十舍・山上校區':'↑ 環山一道・步行下山',w/2,89,w-44);
    c.fillStyle='#e9c588';c.font='bold 36px sans-serif';
    c.fillText(outside?'直走進入上校區   /   CAMPUS':'直走往藝文中心   /   ARTS CENTER',w/2,135,w-38);
  });
  for(const s of [-1,1]){
    block(s*2.38,1.95,0,.09,3.9,.11,'#39494a',0,g);
    for(let i=0;i<3;i++)block(s*.4,.036,1.1+i*.64,.97,.016,.16,'#ffcf61',0,g).rotation.y=-s*.48;
  }
  block(0,.025,0,4,.025,.12,'#ffc751',0,g);
  block(0,3.57,0,4.88,1,.16,basic({map:tex}),0,g);
}
