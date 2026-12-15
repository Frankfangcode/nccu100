import * as T from 'three';
import {mergeBufferGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {GRAD} from '../../src/render/kit.js';

export function batch(root){
  const layers=new Map();
  function add(geo,color){
    const material=typeof color==='string'?null:color;
    if(!layers.has(material))layers.set(material,[]);
    if(geo.index)geo=geo.toNonIndexed();
    if(material?.userData.tileSize){
      const {position:p,uv,normal:n}=geo.attributes;
      const scale=material.userData.tileSize;
      for(let i=0;i<p.count;i++){
        const u=Math.abs(n.getX(i))>.7?p.getZ(i):p.getX(i);
        uv.setXY(i,u/scale,(Math.abs(n.getY(i))>.7?p.getZ(i):p.getY(i))*2/scale);
      }
    }
    if(!material){
      const data=new Float32Array(geo.attributes.position.count*3),c=new T.Color(color);
      for(let k=0;k<data.length;k+=3)c.toArray(data,k);
      geo.setAttribute('color',new T.BufferAttribute(data,3));
    }
    layers.get(material).push(geo);
  }
  const up=new T.Vector3(0,1,0);
  function box(x,y,z,w,h,d,c,angle=0){
    add(new T.BoxGeometry(w,h,d).rotateY(angle).translate(x,y,z),c);
  }
  function bar(a,b,r,c,r2=r,count=8){
    const A=new T.Vector3(...a),B=new T.Vector3(...b),dir=B.clone().sub(A);
    const shape=new T.CylinderGeometry(r2,r,dir.length(),count);
    shape.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,dir.normalize()));
    const m=A.lerp(B,.5);add(shape.translate(m.x,m.y,m.z),c);
  }
  function flush(){
    for(const [material,all] of layers){
      const m=new T.Mesh(mergeBufferGeometries(all),material||new T.MeshToonMaterial({vertexColors:true,gradientMap:GRAD}));
      m.castShadow=m.receiveShadow=true;
      if(root.name)m.userData.cameraOccluder=true;
      root.add(m);
    }
  }
  return {box,bar,add,flush};
}

// 玩家視高的節點：側櫃、鋁門、門檻、雨棚下的收口與側梯扶手。
function portico(set,glazing){
  const {box,bar}=set,aluminium='#a6aba7',gasket='#353d3e',bronze='#625c52';
  for(const x of [-10,-3.4,3.8,10]){
    bar([x,.31,2],[x,.342,2],.566,bronze,.566,28);
    bar([x,5.67,2],[x,5.77,2],.59,'#666760',.60,32);
  }
  box(0,14.62,2.26,29.42,.38,.16,'#676863');
  box(0,14.86,.025,29.76,.12,4.86,'#8b8880');
  for(const [lo,hi] of [[6.42,8.39],[10.06,11.86]]){
    for(let x=-12;x<=12;x+=2){
      const y=(lo+hi)/2;
      box(x,y,1.71,1.77,hi-lo,.056,glazing);
      box(x,y,1.77,.050,hi-lo,.075,aluminium);
      box(x,lo+.42,1.79,1.77,.056,.068,aluminium);
      for(const s of [-1,1])box(x+s*.86,y,1.765,.058,hi-lo,.06,aluminium);
      if((x+12)%6===0)box(x+.435,hi-.21,1.799,.8,.36,.05,'#b2b1a7');
      box(x,lo+.11,1.93,1.82,.052,.46,'#a89478');
    }
    box(0,hi-.084,1.93,26,.044,.37,'#775d47');
  }
  box(0,4.98,.11,24.8,1.29,.28,glazing);
  for(let x=-12;x<=12;x+=1.5)box(x,4.98,.31,.062,1.34,.16,aluminium);
  box(0,4.73,.31,24.8,.068,.13,aluminium);
  box(0,5.735,1.33,26,.086,2.03,'#b2a38f');
  for(let i=0;i<9;i++){
    const x=(i-4)*2.81;
    box(x,5.661,1.35,1.09,.069,.28,'#696963');
    box(x,5.619,1.35,.965,.023,.22,'#ebe1c7');
  }
  box(-.92,2.866,.65,14.95,.155,.35,bronze);
  box(-.92,.165,.68,14.96,.068,.413,aluminium);
  box(-.92,2.433,.66,14.95,.069,.13,gasket);
  for(let i=0;i<8;i++){
    const x=-7.4+1.85*i;
    for(const side of [-1,1]){
      box(x+side*.872,1.49,.654,.074,2.63,.118,gasket);
      box(x+side*.87,1.49,.72,.038,2.63,.024,aluminium);
    }
    box(x,1.55,.66,1.69,.052,.064,'#6d7068');
    box(x,.279,.654,1.74,.155,.10,bronze);
    box(x,1.304,.636,1.69,.021,.012,'#bfbfb0');
    if(i===3||i===4||i===1||i===6){
      const k=x+(i%2===0?-.698:.698);
      for(const h of [.89,1.43])bar([k,h,.60],[k,h,.852],.029,aluminium);
      bar([k,.834,.845],[k,1.494,.845],.028,aluminium);
      box(x,2.33,.68,.39,.11,.16,'#555851');
    }
  }
  box(-.92,2.98,.465,15,.09,.42,'#88684a');
  box(-.92,2.849,.844,14.96,.026,.039,'#b4af9b');
  box(-.97,.144,1.17,5.91,.022,.84,'#404647');
  for(let i=0;i<13;i++)box(-.97,.159,.842+i*.054,5.83,.009,.013,'#555858');
  for(const x of [-6.91,-2.92,2.11]){
    box(x,1.86,.65,.48,.61,.045,'#f0eadc');
    box(x,2.064,.681,.442,.143,.021,x>0?'#a35647':'#377a91');
    for(let i=0;i<4;i++)box(x-.04,1.94-i*.075,.68,.29-i*.019,.028,.021,'#747971');
  }
  // 參考正門右側展板的量體與色塊。沒有使用校方影像。
  box(7.98,1.66,.34,2.78,2.24,.4,'#625f55');
  box(7.98,1.66,.56,2.58,2.06,.06,'#326179');
  box(7.98,1.56,.61,2.32,1.54,.051,'#e3decb');
  for(let i=0;i<3;i++){
    box(7.24+.73*i,1.79,.65,.64,.78,.03,['#b4805a','#5a837a','#758691'][i]);
    for(let j=0;j<4;j++)box(7.18+.73*i,1.27-j*.087,.65,.49-.05*j,.026,.022,'#847f70');
  }
  box(14.8,3.47,2.26,10.91,.28,.36,'#817f75');
  for(let i=0;i<8;i++){
    const x=10+1.28*i;
    box(x,1.84,2.32,.055,2.06,.064,aluminium);
    box(x,1.04,2.34,1.19,.054,.1,'#d7d5c3');
  }
  for(let i=0;i<9;i++)box(-10.72+i*.493,1.23,.157,.46,1.87,.28,'#665f54');
  for(let i=0;i<5;i++)box(-10.72+i*.83,1.28,.33,.76,1.5,.083,i%2?'#805443':'#545c69');
}


// 門廊、柱列和窗帶用同一座標系生成，前庭不需要額外下載模型或圖片。
export function artsFront(group,glazing){
  const set=batch(group),{box,bar}=set;
  const ochre='#f69a40',sand='#f6bf6e',pier='#9a9992',beam='#786958';
  box(0,7.4,-4.2,29,14.8,8.4,ochre);
  box(0,2.9,.12,24.8,5.6,.39,'#37495a');
  for(const x of [-10,-3.4,3.8,10]){
    bar([x,.13,2],[x,5.78,2],.52,pier,.52,24);
    bar([x,.16,2],[x,.31,2],.57,beam,.57,24);
  }
  for(const side of [-1,1]){
    box(side*13.3,2.88,.61,2.4,5.7,1.23,sand);
    box(side*14.1,10,1.14,.86,8.7,2.22,ochre);
    for(let i=0;i<3;i++)box(side*13.6,1.72+i*.4,1.28,1.06,.15,.12,beam);
  }
  for(const [y,h] of [[6.08,.68],[9.21,1.65],[13.22,2.72]]){
    box(0,y,.97,29.2,h,2.43,ochre);
    box(0,y+h/2-.06,2.24,29.4,.12,.18,sand);
  }
  for(let i=-3;i<=3;i++)box(i*4,9.1,1.6,.35,6.1,.73,sand);
  box(0,3.67,.6,16,1.27,.25,'#425566');
  for(let i=0;i<=8;i++)box(-8+2*i,3.67,.75,.065,1.31,.078,pier);
  box(0,4.48,.7,16,.39,.49,ochre);
  box(12,2.64,1.14,6.85,1.6,1.84,'#ad794d');
  for(let i=0;i<9;i++){
    const h=.18+i*.19;
    box(12,h*.5,5.6-i*.38,5.5,h,.39,pier);
  }
  portico(set,glazing);
  set.flush();
}
