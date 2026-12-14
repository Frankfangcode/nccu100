import * as T from 'three';
import assert from 'node:assert/strict';
import {line,offset,arts,end,station,ground,nearest,local} from './path.js';
// 在不移動玩家的情況下，直接對建成的網格及遊戲碰撞解析器跑探針。
export async function contact(page){
  const surfaces=await page.evaluate(()=>{
    const out=[];
    __game.scene.updateMatrixWorld(true);
    __game.scene.traverse(o=>{
      if(!['環山路面','橋頭斜面','渡賢橋覆面','前庭緩坡','環山草坡'].includes(o.name))return;
      out.push([o.name,[...o.geometry.attributes.position.array],[...o.geometry.index.array],o.matrixWorld.toArray()]);
    });return out;
  });
  assert.equal(surfaces.length,10);
  const terrain=[],road=[];
  for(const [name,v,idx,m] of surfaces){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);
    g.applyMatrix4(new T.Matrix4().fromArray(m));
    const obj=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));
    (name==='環山草坡'?terrain:road).push(obj);
  }
  let maxError=0,clearance=Infinity,count=0,grade=0,sides=0;
  const ray=new T.Raycaster();
  const tests=[];
  function probe(x,z,terrainTest=false){
    const h=ground(x,z);assert(Number.isFinite(h));
    ray.set(new T.Vector3(x,80,z),new T.Vector3(0,-1,0));
    const hit=ray.intersectObjects(road,false)[0];assert.ok(hit,JSON.stringify([x,z,h]));
    maxError=Math.max(maxError,Math.abs(hit.point.y-h));count++;
    if(terrainTest){
      const lower=ray.intersectObjects(terrain,false)[0];
      if(lower)clearance=Math.min(clearance,h-lower.point.y);
    }
  }
  for(let i=1;i<line.length;i++){
    const p=line[i-1],q=line[i];
    grade=Math.max(grade,Math.abs(p.y-q.y)/Math.hypot(p.x-q.x,p.z-q.z));
    for(const side of [-1.8,-.9,0,.9,1.8]){
      const a=offset(p,side),b=offset(q,side);
      for(const f of [.13,.38,.63,.88])probe(a.x+f*(b.x-a.x),a.z+f*(b.z-a.z),f===.13&&i%3===0);
    }
    if(i>2&&i<line.length-3)for(const side of [-1,1]){
      for(const speed of [.35,.41])tests.push({p,side,speed,open:side===1&&Math.abs(p.s-658)<36});
    }
  }
  for(let v=-13.95;v<-.01;v+=.1)for(const side of [-1.8,0,1.8]){
    const p=offset(line[0],side,v);probe(p.x,p.z);
  }
  for(let u=2.11;u<3.29;u+=.03){
    const p=offset(arts,u);probe(p.x,p.z);
  }
  const pushed=await page.evaluate(tests=>tests.map(({p,side,speed})=>{
    const a={x:p.x,z:p.z,y:p.y};
    __game.resolve(a);
    const d=Math.hypot(a.x-p.x,a.z-p.z);
    const steps=[];
    for(let j=0;j<10;j++){
      a.x+=side*p.nx*speed;a.z+=side*p.nz*speed;__game.resolve(a);steps.push([a.x,a.z]);
    }
    return [d,steps];
  }),tests);
  for(const [i,[d,steps]] of pushed.entries()){
    const {p,side,open,speed}=tests[i];
    assert(d<.001,'路心被擋 '+p.s+' '+d);
    if(open)continue;
    // 撞到彎道護欄會沿切線滑動。逐步找最近斷面，並核對單步位移及最終側向。
    let prev=p,r;
    for(const [x,z] of steps){
      r=nearest(x,z);
      assert(r&&r.dist<=2.04&&Math.hypot(x-prev.x,z-prev.z)<=speed+.0001,'越界 '+JSON.stringify([p.s,side,x,z,r]));
      prev={x,z};
    }
    const q=station(r.s),u=local(q,prev.x,prev.z).u*side;
    assert(u>1.65&&u<2.23,'路緣 '+JSON.stringify([p.s,u,side,r]));sides++;
  }
  const result={count,maxError,clearance,grade,sides};
  console.log('CONTACT',JSON.stringify(result));
  assert(grade<.1&&clearance>.08&&maxError<.045);
  return result;
}
