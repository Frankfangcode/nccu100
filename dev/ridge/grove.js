import * as T from 'three';
import {scene,MOBILE} from '../../src/core/engine.js';
import {sequence} from '../../src/world/exterior-materials.js';
import {batch} from './arts.js';
import {station,offset,line,arts} from './path.js';

// 三層低多邊形山稜，朝山谷逐漸轉為冷色，避免球形山壁貼住車道。
function valley(){
  for(let j=0;j<3;j++){
    const vertices=[],colors=[],indices=[],r=sequence(410+j);
    const sky=new T.Color(['#6d9787','#88a8ad','#a7bac3'][j]);
    for(let i=0;i<=210;i++){
      const a=(i-105)*.021,t=a*7+j*8,d=205+j*65+14*Math.cos(t);
      const h=40+24*j+13*Math.sin(t)+8*Math.sin(t*2.7)+4*Math.cos(4*t)+r()*4;
      for(let k=0;k<=2;k++){
        const radius=d-18*k-r()*5;
        vertices.push(52+radius*Math.sin(a),k===2?-10:h*(1-.51*k),-310-radius*Math.cos(a));
        const c=sky.clone().multiplyScalar(.87+.18*r()+k*.04);
        colors.push(c.r,c.g,c.b);
        const n=vertices.length/3-1;
        if(i&&k)indices.push(n-4,n-3,n,n-4,n,n-1);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);
    const m=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}));
    m.name='山稜 '+j;m.userData.noOcc=true;scene.add(m);
  }
}

function crown(b,x,y,z,size,rand,autumn){
  const {bar,add}=b;
  const branch=(u,h,v)=>[x+u*size,y+h*size,z+v*size];
  const wood='#635043',top=branch(.19,3.6,.16);
  bar(branch(0,-2,0),top,.25*size,wood,.155*size,7);
  for(let i=0;i<(MOBILE?4:6);i++){
    const a=i*2.4+rand()*.5,d=1.4+rand()*.8;
    const end=branch(Math.cos(a)*d,4.65+rand()*1.9,Math.sin(a)*d);
    bar(i%2?top:branch(.1,2.65,.09),end,.122*size,i%2?'#80604b':wood,.035*size,5);
    const palette=autumn?['#9a633c','#c87a38','#e6a53e']:['#255046','#366349','#709344'];
    for(let k=0;k<(MOBILE?2:3);k++){
      const [px,py,pz]=end,s=size*(1.77-.18*k);
      const g=new T.IcosahedronGeometry(s,0).rotateY(a+k).scale(1.27,.73,1);
      add(g.translate(px+rand()-.5,py+.72*k*size,pz+rand()-.5),palette[k===1&&MOBILE?2:k]);
    }
  }
}

export function landscape(group,panel){
  valley();
  const rand=sequence(4648),span=group({...offset(line[0],0,-7),y:0},Math.atan2(-line[0].nz,line[0].nx));
  const bridge=batch(span);
  for(const side of [-1,1]){
    for(let i=-4;i<=4;i+=2){
      bridge.box(3.08*side,1.03,i,.48,.97,.4,'#857869');
      bridge.box(3.08*side,1.54,i,.55,.1,.48,'#d4b588');
      bridge.box(3.08*side,1.64,i,.28,.12,.28,'#e5944b');
    }
    bridge.box(3.08*side,1.44,0,.22,.11,9.22,'#643931');
    bridge.box(2.48*side,.561,0,.105,.018,9.43,'#e8d6aa');
    bridge.box(2.74*side,.573,0,.21,.026,9.43,'#514c44');
    for(let i=-4;i<=4;i+=.32)bridge.box(2.74*side,.59,i,.19,.02,.043,'#908777');
    for(const z of [-3.2,3.2])bridge.box(0,.56,z,5.07,.012,.045,'#353639');
  }
  bridge.box(-3.95,1.84,-4.94,2.24,.86,.15,panel('渡 賢 橋',2,.8,'#633e2c'));
  bridge.flush();
  for(const [a,end] of [[247,356],[356,472],[472,610],[610,739],[739,910],[910,1140],[1140,1370],[1370,1590]]){
    const g=new T.Group();g.userData.noOcc=true;scene.add(g);
    const b=batch(g);
    for(let s=a;s<end;s+=a<739?17:58){
      const p=station(s);
      for(const side of [-1,1]){
        if(s>598&&s<711||s>=480&&s<610&&side<0)continue;
        const site=offset(p,side*(5.1+rand()*2.6),rand()*4);
        crown(b,site.x,p.y-.42,site.z,.82+rand()*.53,rand,rand()>.89);
        if(a<739)for(let j=0;j<(MOBILE?3:8);j++){
          const q=offset(p,side*(3.38+rand()*1.05),j-4);
          b.add(new T.IcosahedronGeometry(.85+rand()*.4,0).scale(1,.93,1.19).translate(q.x,p.y-.32,q.z),j%3?'#587538':'#395f46');
        }
      }
      if(s<739&&s%3===1&&Math.abs(s-657)>42){
        const q=offset(p,2.98),h=5.36,u=offset(p,1.62),metal='#3b4645';
        b.bar([q.x,p.y-1.6,q.z],[q.x,p.y+h,q.z],.091,metal,.054);
        b.bar([q.x,p.y+h-.34,q.z],[u.x,p.y+h,u.z],.06,metal);
        b.box(u.x,p.y+h,u.z,.64,.14,.37,metal);
        b.box(u.x,p.y+h-.095,u.z,.54,.05,.32,'#ffe8b2');
      }
    }
    b.flush();
    if(a>=739)g.children.forEach(m=>{m.castShadow=false});
  }
  // 對望兩側保留中軸視線，讓樹冠在視窗上緣形成框景。
  for(const side of [-1,1]){
    const g=new T.Group();scene.add(g);g.userData.noOcc=true;
    const b=batch(g);
    for(const u of [-5.1,5.85]){
      const q=offset(arts,u,side*(u>0?13.95:11.3));
      crown(b,q.x,arts.y,q.z,1.41,rand,side>0&&u<0);
    }
    b.flush();
  }
}
