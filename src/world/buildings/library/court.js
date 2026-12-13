/** 館前石階和紅磚路。沿用 heightAt 的兩段踏面與平台標高。 */
import * as THREE from 'three';
import { GRAD, block, canvasTex, flat, mk } from '../../../render/kit.js';
import { brickMat } from '../../terrain/ground.js';
import { swZ } from '../../layout.js';
import { facadeTrim } from '../../exterior-materials.js';

export function libraryCourt(X){
  // 使用同一張灰石紋展開踏面與平台，磚的長寬不因階梯縮短而改變。
  const stone=canvasTex(512,256,g=>{
    g.fillStyle='#797671';g.fillRect(0,0,512,256);
    for(let i=0;i<8;i++)for(let j=0;j<4;j++){
      const x=i*64,y=j*64;
      g.fillStyle='#d4d1c7';g.fillRect(x+1,y+1,63,63);
      g.fillStyle=['#aba9a6','#b0aea9','#bdb8b1','#b4b0a9'][(i*i+j*3+i*j)%4];
      g.fillRect(x+2,y+2,62,62);
    }
    for(let i=0;i<2000;i++){
      g.fillStyle=i%2?'#ffffff25':'#42393d1c';
      g.fillRect((i*53.12)%512,(i*i*11.13)%256,2,1);
    }
  },[1,1]);
  const positions=[],uv=[],indices=[];
  function surface(width,z,run,y,cols,rows){
    const a=width/2,n=positions.length/3;
    positions.push(-a,y,z,a,y,z,-a,y,z-run,a,y,z-run);
    uv.push(0,0,cols/8,0,0,rows/4,cols/8,rows/4);
    indices.push(n,n+1,n+2,n+2,n+1,n+3);
  }
  block(X,1.8,-99,40,3.6,10,'#aaa296',.035);
  block(X,.7,-84,22,1.4,4,'#93908d',.02);
  surface(40,-94,10,3.614,40,14);
  surface(22,-82,4,1.414,22,6);
  facadeTrim(trim=>{
    function flight(count,width,start,run,base){
      for(let i=0;i<count;i++){
        const h=base+(i+1)*.2,z=start-run*i;
        trim(X,h/2,z-run/2,width,h,run,i%2?'#858584':'#8c8c8b');
        trim(X,h-.038,z,width,.066,.115,'#c2beb2');
        trim(X,h-.083,z,width,.021,.045,'#626469');
        surface(width,z+.045,run+.045,h+.009,width,1);
      }
    }
    flight(7,22,-78,.57,0);
    flight(11,18,-86,.727,1.4);
    for(const s of [-1,1]){
      const rail='#afb8b7';
      trim(X+14*s,3.69,-94.3,12,.16,.44,'#c7bfb1');
      trim(X+19.75*s,3.69,-99,.5,.16,10,'#c7bfb1');
      for(const y of [3.99,4.28,4.59]){
        trim(X+14*s,y,-94.3,12,.068,.08,rail);
        trim(X+19.75*s,y,-99,.08,.068,9.45,rail);
      }
      for(let j=0;j<=7;j++)trim(X+s*(8+1.68*j),4.15,-94.3,.077,.91,.084,rail);
      for(let j=1;j<=5;j++)trim(X+s*19.75,4.15,-94.3-j*1.87,.077,.91,.084,rail);
      trim(X+s*9.4,1.8,-90,.8,3.6,8,'#aaa59f');
      const x=X+s*8.6;
      for(const dy of [.48,1.04]){
        trim(x,2.5+dy,-90,.082,.086,Math.hypot(8,2.2),rail).rotation.x=Math.atan2(2.2,8);
      }
      for(let i=0;i<=5;i++){
        const z=-86-1.6*i;
        trim(x,1.9+.44*i,z,.086,1.09,.086,rail);
        trim(x,1.4+Math.ceil(i*2.2)*.2+.035,z,.18,.08,.18,'#777876');
      }
      trim(X+s*6.2,1.43,-82.24,9.55,.019,.23,'#d5ccaf');
      trim(X+s*6.2,1.43,-85.76,9.55,.019,.23,'#d5ccaf');
      trim(X+s*6.7,.015,-76.06,8.62,.095,.175,'#a86650');
    }
    trim(X,.019,-77.78,22,.044,.28,'#c6b997');
  });
  const slab=new THREE.BufferGeometry();
  slab.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  slab.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  slab.setIndex(indices);slab.computeVertexNormals();
  mk(slab,new THREE.MeshToonMaterial({map:stone,gradientMap:GRAD}),X,0,0,{cast:false});

  const rings=canvasTex(384,384,g=>{
    g.translate(192,192);g.strokeStyle='#756f66';g.lineWidth=3;g.fillStyle='#756f66';
    for(const [r,n] of [[46,8],[107,16],[168,32]]){
      g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke();
      for(let j=0;j<n;j++){
        g.rotate(Math.PI*2/n);g.beginPath();g.arc(r-14,0,4,0,Math.PI*2);g.fill();
      }
    }
  });
  flat(7.9,7.9,new THREE.MeshToonMaterial({map:rings,alphaTest:.45,gradientMap:GRAD}),X,3.633,-98.9);
  flat(22,2,brickMat(14,1.4),X,.021,-77);
  // 四維道與階梯的方向不同，紅磚由原人行道邊緣接到下平台。
  const end=swZ(X)-4.55;
  flat(4.8,76+end,brickMat(3,2),X,.012,(-76+end)/2);
}
