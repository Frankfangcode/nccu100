import * as T from 'three';
import {asPrefab} from '../../src/world/prefabs/index.js';
import {mergeBufferGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {scene} from '../../src/core/engine.js';
import {GRAD,canvasTex} from '../../src/render/kit.js';
import {sequence} from '../../src/world/exterior-materials.js';

const tau=2*Math.PI;
const matte=(map,opt={})=>new T.MeshToonMaterial({gradientMap:GRAD,map,...opt});
function draw(geo,material,cast=false){
  const mesh=new T.Mesh(geo,material);
  mesh.userData.noOcc=true;
  mesh.castShadow=cast;mesh.receiveShadow=true;
  scene.add(mesh);
  return mesh;
}
// A local batch per site and material family. Avoid changing any collider or pick target.
function details(){
  const parts=[];
  function box(x,y,z,w,h,d,color,ry=0){
    const geo=new T.BoxGeometry(w,h,d).rotateY(ry).translate(x,y,z);
    const c=new T.Color(color),a=[];
    for(let i=0;i<24;i++)a.push(c.r,c.g,c.b);
    geo.setAttribute('color',new T.Float32BufferAttribute(a,3));
    parts.push(geo);
  }
  box.finish=()=>draw(mergeBufferGeometries(parts),matte(null,{vertexColors:true}),true);
  return box;
}
function grain(g,w,h,rand,density=.2,size=1.6){
  for(let k=0;k<w*h*density;k++){
    g.fillStyle=['#31252720','#28252c16','#fff4cf27','#fff7e31a'][k&3];
    g.fillRect(rand()*w,rand()*h,rand()*size+.3,rand()*size+.3);
  }
}
// Use a constant course height on the short piers, deep returns and long facade.
export function clay(){
  return matte(canvasTex(512,512,(g,w,h)=>{
    const r=sequence(2455);
    g.fillStyle='#8d6659';g.fillRect(0,0,w,h);
    for(let i=0;i<w;i+=32)for(let j=0;j<h;j+=32){
      g.fillStyle=['#9f6151','#a46958','#a36451','#a56553','#9c5d50','#9d604d'][Math.floor(r()*6)];
      g.fillRect(i+1,j+1,31,31);
      g.fillStyle='#ffd5ac50';g.fillRect(i+1,j+1,30,1.3);g.fillRect(i+1,j+1,1,30);
      g.fillStyle='#3a10122f';g.fillRect(i+1,j+31,31,1);
    }
    grain(g,w,h,r,.28);
  },[1,1]));
}
function dressTiles(mesh){
  const uv=mesh.geometry.clone(),p=uv.attributes.position,n=uv.attributes.normal;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)*mesh.scale.x+mesh.position.x;
    const y=p.getY(i)*mesh.scale.y+mesh.position.y;
    const z=p.getZ(i)*mesh.scale.z+mesh.position.z;
    uv.attributes.uv.setXY(i,(n.getX(i)?z:x)/2.56,(n.getY(i)?z:y)/2.56);
  }
  mesh.geometry=uv;
}
// Four different exposures share one small atlas. Reflected tree lines, overhang
// shade and partly visible interior blinds sit behind physical aluminum frames.
export function panes(){
  const glass=canvasTex(1024,256,(g,w,h)=>{
    for(let f=0;f<4;f++){
      const r=sequence(118+f*400);g.save();g.translate(f*256,0);
      g.beginPath();g.rect(0,0,256,h);g.clip();
      const sky=g.createLinearGradient(0,0,0,h);
      sky.addColorStop(0,'#192735');sky.addColorStop(.21,'#425668');
      sky.addColorStop(.5,['#c0cbcd','#93b1be','#d4b894','#7a96a8'][f]);
      sky.addColorStop(.98,'#303e46');g.fillStyle=sky;g.fillRect(0,0,256,h);
      for(let i=0;i<25;i++){
        const x=256*r(),y=134+26*Math.sin(x*.027+f)+r()*30;
        g.fillStyle=i%2?'#1e383a96':'#435555bb';
        g.beginPath();g.arc(x,y,15+r()*25,0,tau);g.fill();
      }
      g.fillStyle='#26393d';g.fillRect(0,160,256,100);
      for(let j=0;j<5;j++){
        g.fillStyle='#161f2977';g.fillRect(5+60*j+f*5,28,5,230);
        g.fillStyle='#ffffec26';g.fillRect(11+60*j+f*5,28,2,190);
      }
      g.fillStyle='#fcdfae39';g.fillRect(15,55,54,5);g.fillRect(131,55,44,5);
      for(let i=0;i<13+f*3;i++){g.fillStyle='#111e2840';g.fillRect(0,5*i,256,2);}
      g.fillStyle='#bdd7df16';g.transform(1,0,-.27,1,0,0);
      g.fillRect(70+f*25,0,40,h);g.fillRect(113+f*25,0,6,h);
      g.restore();
    }
  });
  const parts=[];
  function pane(w,h,x,y,z,ry=0){
    const face=new T.PlaneGeometry(w,h).rotateY(ry).translate(x,y,z);
    const uv=face.attributes.uv,f=(Math.round(x*2+z)+(ry===0?2:0))&3;
    for(let i=0;i<4;i++)uv.setX(i,(f+.015+uv.getX(i)*.97)*.25);
    parts.push(face);
  }
  return {pane,finish(){draw(mergeBufferGeometries(parts),new T.MeshBasicMaterial({map:glass}));}};
}
// Creating Three.js objects consumes UUID randomness. Keep the original curb
// creation in place and wait until the terrain, including all tree radii, exists.
const terrainJobs=[];
export function afterTerrain(job){terrainJobs.push(job);}
export function gate(world,tile,foliage){
  if(terrainJobs.length!==2)throw Error('Expected terrain before main gate');
  for(const job of terrainJobs.splice(0))job();
  for(const m of world.children)if(m.material===tile)dressTiles(m);
  const b=details(),stone='#746a60',rim='#a19886',shadow='#473932',steel='#344248';
  for(const dir of [-1,1]){
    const cx=10*dir,px=dir*6.8;
    // Shoe course, drip edge, lined soffit and a recessed passage with two lintels.
    for(const [x,w] of [[px,.6],[11.2*dir,4.6]]){
      b(x,.134,12,w+.076,.204,5.112,stone);
      b(x,.257,12,w+.101,.045,5.147,rim);
      b(x,.053,12,w+.126,.058,5.16,shadow);
    }
    b(8*dir,2.565,12,1.802,.095,4.94,stone);
    for(const side of [-1,1]){
      const z=12+side*2.45;
      b(8*dir,2.507,z,1.84,.156,.19,shadow);
      b(8*dir,2.456,z+side*.104,1.8,.05,.036,stone);
      for(const x of [7.17,8.83]) b(x*dir,1.25,z,.128,2.38,.14,'#794738');
      b(cx,6.339,12+side*4.166,10.42,.056,.088,'#514e49');
      b(cx,6.663,12+side*4.179,10.42,.05,.078,rim);
      b(cx,5.252,12+side*3.33,8.64,.056,.091,shadow);
      for(const dx of [-2.53,-1.54,1.54,2.53]){
        const x=cx+dx;
        b(x,4.64,12+side*2.684,.033,.684,.053,steel);
        b(x,4.866,12+side*2.679,.76,.031,.048,steel);
        b(x,4.233,12+side*2.643,.918,.068,.22,'#79746c');
        b(x,4.195,12+side*2.731,.92,.028,.053,shadow);
        b(x,3.418,12+side*2.598,.816,.036,.061,'#864539');
      }
      for(const dz of [10.27,11.18,12.82,13.73]){
        b(cx+side*3.663,4.64,dz,.048,.68,.033,steel);
        b(cx+side*3.672,4.224,dz,.199,.06,.83,stone);
      }
      for(const x of [cx+side*3.32,px+side*.255]){
        b(x,1.888,14.537,.023,.214,.016,'#805144');
      }
    }
    const center=dir*11.2;
    b(center,.964,14.79,2.47,.038,.48,rim);
    b(center,2.065,14.696,2.103,.051,.073,steel);
    b(center,2.35,14.703,2.122,.049,.09,steel);
    for(const dx of [-.4,.4])b(center+dx,1.57,14.72,.022,1.028,.035,'#616662');
    b(px,1.9,14.521,.491,.256,.012,'#2b3543');
    // Keep the original 64 plate readable. Narrow service pipe on the outer return.
    b(cx+dir*3.57,2.679,14.365,.082,4.72,.074,stone);
    for(const y of [.64,2.57,4.62])b(cx+dir*3.555,y,14.365,.154,.051,.142,steel);
  }
  for(const s of [-1,1]){
    for(const y of [1.977,2.283]){
      b(2.6,y,10.5+s*1.044,2.072,.044,.064,steel);
      b(2.6+s*1.147,y,10.5,.064,.044,1.925,steel);
    }
    for(const u of [-.52,.52]){
      b(2.6+u,1.495,10.5+s*1.033,.03,1,.049,steel);
      b(2.6+s*1.13,1.495,10.5+u*.9,.049,1,.03,steel);
    }
  }
  b(2.6,.331,10.5,2.64,.06,2.428,rim);
  b(2.6,.076,10.5,2.661,.082,2.455,stone);
  b(2.6,2.365,10.5,2.905,.032,2.706,'#635f53');
  b(-13.4,1.15,15.2,9.68,.076,.711,'#573234');
  b(-13.4,1.193,15.2,9.69,.021,.72,'#9a7264');
  b(-15,.308,16.884,15.04,.047,.149,rim);
  b(-15,.061,16.91,15.035,.058,.056,shadow);
  b.finish();
  garden();
  crownEdges(foliage);
}


// Warm and cool granite flags, joints and runoff channels. All paving stays below
// the existing player shadow and stops on either side of the Bade Road crossing.
export function paving(curb){
  const second=curb.clone();
  curb.scale.x=154.4; curb.position.x=-82.8;
  second.scale.x=204.4; second.position.x=107.8;
  scene.add(second);
  const flags=canvasTex(512,512,(g,w,h)=>{
    const r=sequence(560);
    g.fillStyle='#686562';g.fillRect(0,0,w,h);
    for(let j=0;j<8;j++)for(let i=-1;i<4;i++){
      const x=i*128+(j%2)*64,y=j*64;
      g.fillStyle=['#a69f94','#a5a199','#989590','#aca799','#a19c92','#9f9c96'][Math.floor(r()*6)];
      g.fillRect(x+1,y+1,126.5,62.6);
      g.fillStyle='#fef4de63';g.fillRect(x+1,y+1,126,1.4);g.fillRect(x+1,y+2,1,61);
      g.fillStyle='#5d545548';g.fillRect(x+1,y+62,126,1.5);
    }
    grain(g,w,h,r,.3,1.8);
  },[1,1]);
  const pieces=[];
  const stains=[[-15,16.3,7.5,.6],[-13.4,15.2,4.8,.31],[2.6,10.5,1.3,1.2],
    [2.6,5.6,.8,3.5],[-3.4,.6,.64,.64],[5.6,1.2,.62,.62],[9,.5,.62,.62]];
  for(const s of [-1,1])stains.push([6.8*s,12,.3,2.5],[11.2*s,12,2.3,2.63]);
  function pad(x0,x1,z0,z1,tone,size=3.2){
    const width=x1-x0,depth=z1-z0;
    const g=new T.PlaneGeometry(width,depth,Math.ceil(width*2),Math.ceil(depth*2));
    g.rotateX(-Math.PI/2).translate((x0+x1)/2,.027,(z0+z1)/2);
    const p=g.attributes.position,colors=[],col=new T.Color(tone);
    for(let k=0;k<p.count;k++){
      const x=p.getX(k),z=p.getZ(k);
      g.attributes.uv.setXY(k,x/size,-z/size);
      let shade=1;
      for(const [cx,cz,w,d] of stains){
        const r=Math.hypot(Math.max(Math.abs(x-cx)-w,0),Math.max(Math.abs(z-cz)-d,0));
        shade=Math.min(shade,1-.67*Math.exp(-3.9*r));
      }
      if(z<-2)shade*=1-.27*Math.max(0,(Math.abs(x)-4.8)/1.5);
      colors.push(col.r*shade,col.g*shade,col.b*shade);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    pieces.push(g);
  }
  pad(-23,17,12.6,17.57,'#faf6eb');
  pad(-23,17,17.57,17.91,'#bbbcc6',2.72);
  pad(-5.6,5.6,17.91,18.19,'#d4cfbf',2.24);
  pad(-17,17,-2,12.6,'#f9f9f8');
  for(const [a,b] of [[-10.6,-2],[-21.5,-15]]){
    pad(-5,5,a,b,'#fffdf8');
    for(const s of [-1,1]){
      pad(s*5.21-.21,s*5.21+.21,a,b,'#adadac',3.36);
      pad(s*5.68-.26,s*5.68+.26,a,b,'#e4d8bc',2.08);
      pad(s*6.09-.15,s*6.09+.15,a,b,'#aeaca7',2.4);
    }
  }
  draw(mergeBufferGeometries(pieces),matte(flags,{vertexColors:true}));
  const b=details();
  for(const s of [-1,1]){
    for(const z of [-4,-7,-18,-20]){
      b(s*5.202,.028,z,.296,.011,.7,'#51575a');
      for(let i=-4;i<=4;i++)b(s*5.202,.036,z+i*.074,.274,.012,.039,'#76736a');
    }
    for(let i=0;i<15;i++)b(s*(6.1+i*1.08),.118,18.267,.018,.115,.019,'#703733');
    for(let i=0;i<5;i++)b(s*(5.65+i*.093),.036+i*.015,18.054,.095,.026+i*.029,.31,'#a79c8e');
  }
  b.finish();
}
// Small folded leaves growing out of the existing beds. No new obstacles.
function garden(){
  const pos=[],colors=[],r=sequence(145);
  function tuft(x,y,z,radius,n){
    for(let i=0;i<n;i++){
      const a=r()*tau,dx=Math.cos(a),dz=Math.sin(a);
      const size=radius*(.59+r()*.61),reach=size*(.25+r()*.69),w=size*.117;
      const h=size*(1.1-.6*reach/size);
      const root=[x,y,z],top=[x+reach*dx,y+h,z+reach*dz];
      const mid=[x+.47*reach*dx,y+.77*h,z+.47*reach*dz];
      const c=new T.Color(['#40623d','#476b41','#799047','#486339','#829c5a','#4d773d'][Math.floor(r()*6)]);
      for(const s of [-1,1]){
        const tip=[mid[0]+s*w*dz,mid[1]-w*.75,mid[2]-s*w*dx];
        pos.push(...root,...mid,...tip,...tip,...mid,...top);
        for(const v of [.32,.94,.78,.78,.94,1.24]) colors.push(c.r*v,c.g*v,c.b*v);
      }
    }
  }
  for(let i=0;i<93;i++)tuft(-22.23+i*.154,.319,16.15+r()*.58,.21+r()*.147,8);
  for(const [x,z] of [[-3.4,.6],[5.6,1.2],[9,.5]]){
    for(let j=0;j<26;j++)tuft(x+.64*Math.cos(j*.242),.44,z+.64*Math.sin(j*.242),.33+r()*.28,7);
  }
  for(const s of [-1,1]){
    for(const z of [-2,-5.7,-16.3,-19.7,-25,-38]){
      const edge=z<-21?10.5:6.4;
      for(let j=0;j<17;j++)tuft(s*(edge+r()*.89),.018,z-2.28*r(),.28+r()*.58,8);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  draw(geo,matte(null,{vertexColors:true,side:T.DoubleSide}));
}


// Keep water height, nine nozzles, trigger distance, basin and swim collision unchanged.
export function basin(world,water,plaza,oldCap,z){
  const cap=world.children.find(m=>m.material?.map===oldCap);
  if(!cap)throw Error('Missing basin profile');
  apron(plaza,cap);
  cap.material.map=canvasTex(512,128,(g,w,h)=>{
    const rnd=sequence(236);
    g.fillStyle='#745345';g.fillRect(0,0,w,h);
    for(let j=0;j<8;j++){
      const x=j*64;
      g.fillStyle=['#a07863','#aa836c','#a98270','#b08c74'][j%4];g.fillRect(x,13,63,83);
      g.fillStyle='#f5d4a75f';g.fillRect(x,26,63,6);g.fillRect(x,67,63,3);
      g.fillStyle='#f9daaf';g.fillRect(x,16,1.2,63);
      g.fillStyle='#46382f';g.fillRect(x+62,14,1.65,106);
    }
    g.fillStyle='#473c32';g.fillRect(0,94,w,6);g.fillRect(0,119,w,9);
    g.fillStyle='#51584d';g.fillRect(0,0,w,14);
    grain(g,w,h,rnd,.56,2.1);
  },[6,1]);
  // Extend the same single pass reflection with the main hall on the axis.
  const token='float glint=';
  if(!water.material.fragmentShader.includes(token))throw Error('Missing water hook');
  water.material.fragmentShader=water.material.fragmentShader.replace(token,`
    if(dir.z<-.46){
      float depth=(-45.5-p.y)/dir.z;
      float u=abs(p.x+depth*dir.x);
      float v=.45+depth*dir.y;
      if(u<14. && v<(u<7.?14.:8.)){
        float glass=step(.13,fract(u/1.25))*step(1.,v)*step(v,11.)*step(.107,fract(v/2.55));
        if(u>6.)glass*=step(9.,u);
        env=mix(vec3(.67,.566,.426),vec3(.073,.135,.168),glass);
        if(v>12.)env=mix(env,vec3(.335,.308,.25),.54);
      }
    }
    // Return view down the axis: pitched undersides and the kiosk. Keep the
    // existing off-axis wing projection and weather animation, no mirror pass.
    if(dir.z>.58){
      float depth=(41.5-p.y)/dir.z;
      float u=abs(p.x+depth*dir.x);
      float y=.45+depth*dir.y;
      float sideHouse=abs(u-10.);
      if(sideHouse<3.5&&y<5.){
        env=vec3(.329,.149,.104);
        if((sideHouse>1.1&&sideHouse<3.&&y>4.25)||(u<8.85&&y<2.6))env=vec3(.065,.105,.114);
      }else if(sideHouse<5.15&&y>5.+.6*max(0.,sideHouse-3.5)&&y<6.72){
        env=vec3(.137,.129,.125);
      }
      if(abs(p.x+depth*dir.x-2.6)<1.39&&y<3.)env=vec3(.08,.114,.139);
    }
    // Break up the continuous reflected ridge with the nearer avenue canopy.
    if(abs(dir.z)>.25 && abs(dir.x)>.13){
      float fence=(10.5-side*p.x)/ax;
      float along=p.y+fence*dir.z;
      vec2 tree=vec2(abs(along)-7.5,.45+fence*dir.y);
      float crown=length(vec2(tree.x,(tree.y-6.)*1.34))+.23*sin(5.2*tree.x);
      float leaf=1.-smoothstep(2.75,3.48,crown);
      if(abs(tree.x)<.35&&tree.y<5.)leaf=.82;
      env=mix(env,vec3(.065,.158,.103),leaf*.84);
    }
    float glint=`);
}


// Secondary, folded sprays. Reuse the original crown transforms, render chunks,
// fade factors and festival visibility. No independent trunks or new collision.
function crownEdges(foliage){
  const pos=[],rgb=[],r=sequence(3097);
  function vertex(p,c,a){pos.push(...p);rgb.push(c.r*a,c.g*a,c.b*a);}
  for(let j=0;j<11;j++){
    const az=j*2.4+r()*.41,height=r()*.74-.28;
    const u=Math.cos(az),v=Math.sin(az);
    const tone=new T.Color(['#41683e','#537d46','#758d43','#91a557'][Math.floor((height+.28)*5.25)]);
    const x=.57*u,z=.57*v;
    for(let k=0;k<5;k++){
      const a=az+(k-2)*.39+r()*.17,dx=Math.cos(a),dz=Math.sin(a);
      const length=.42+r()*.32,width=.065+r()*.055;
      const lift=r()*.34-.13,fall=.075+r()*.12;
      const mid=[x+.46*length*dx,height+.69*lift,z+.46*length*dz];
      const end=[x+length*dx,height+lift-fall,z+length*dz];
      const root=[x,height-.054,z];
      const l=[mid[0]-width*dz,mid[1]-.035,mid[2]+width*dx];
      const h=[mid[0]+width*dz,mid[1]-.047,mid[2]-width*dx];
      for(const [a,b,c] of [[root,l,mid],[l,end,mid],[end,h,mid],[h,root,mid]]){
        for(const point of [a,b,c])vertex(point,tone,point===root?.46:point===end?1.32:point===mid?1.1:.81);
      }
    }
  }
  const spray=new T.BufferGeometry();
  spray.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  spray.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  spray.computeVertexNormals();
  const mat=matte(null,{vertexColors:true,side:T.DoubleSide});
  for(const group of foliage){
    if(group.z < -42 || group.z>16 || Math.abs(group.x)>19 ||
      (group.parts.length!==4&&group.parts.length!==13))continue;
    const extras=[];
    const layers=asPrefab(()=>{
      for(const crown of group.parts){
        const m=draw(spray,mat,true);
        crown.matrixWorld.decompose(m.position,m.quaternion,m.scale);
        m.rotateY(.36+group.x*1.57);
        m.scale.multiplyScalar(.98);
        extras.push(m);
      }
    },{fade:extras});
    const fade=group.setFade,visible=group.setVisible;
    group.setFade=value=>{fade(value);layers.setFade(value);};
    group.setVisible=value=>{visible(value);layers.setVisible(value);};
  }
}

// Approximate pre-work square mosaic and darker radial edging from the Alumni
// photograph. The game still uses a circle, not a surveyed ellipse.
function apron(plaza,cap){
  const rim=[[5.70,.025],[5.66,.085],[5.64,.135],[5.649,.295],[5.63,.432],
    [5.604,.51],[5.577,.554],[5.52,.588],[5.455,.6],[5.18,.6],
    [5.119,.588],[5.064,.545],[5.05,.49],[5.05,.24]];
  cap.geometry=new T.LatheGeometry(rim.map(([x,y])=>new T.Vector2(x,y)),144);
  const map=canvasTex(1024,1024,(g,w,h)=>{
    const r=sequence(8204), unit=w/21;
    const greys=['#aaa59a','#b2aea1','#a6a299','#aba79f','#a29a91','#b7ad9e'];
    const browns=['#99816d','#856e5f','#a08c79','#96826f','#937f70','#8e8073'];
    g.fillStyle='#635d59';g.fillRect(0,0,w,h);
    for(let i=0;i<w;i+=10)for(let j=0;j<h;j+=10){
      const dist=Math.hypot(i-512,j-512)/unit;
      if(dist<7.08)continue;
      const band=(i%100===0||j%100===0);
      g.fillStyle=(band?browns:greys)[Math.floor(r()*6)];
      g.fillRect(i+.5,j+.5,9.24,9.23);
      g.fillStyle='#fff4db50';g.fillRect(i+1,j+.74,8,.92);
    }
    g.save();g.translate(w/2,h/2);
    for(let i=0;i<10;i++){
      const rad=(5.54+.18*i)*unit;
      const slice=tau/Math.round(tau*rad/10.4);
      g.rotate(r()*.15);
      for(let j=0;j<Math.round(tau/slice);j++){
        g.rotate(slice);g.fillStyle=(i===1||i===9?greys:browns)[Math.floor(r()*6)];
        g.fillRect(rad+.39,0,unit*.18-.84,rad*slice-.84);
      }
    }
    // Contact darkening baked into the apron, so it survives mobile shadows.
    const fade=g.createRadialGradient(0,0,5.62*unit,0,0,6.24*unit);
    fade.addColorStop(0,'#26201fb0');fade.addColorStop(.42,'#29201e32');fade.addColorStop(1,'#362a2500');
    g.fillStyle=fade;g.fillRect(-512,-512,1024,1024);
    g.restore();
    grain(g,w,h,r,.072,1.4);
  });
  plaza.material.map=map;
}

// The soffit is a continuous flared shell in v2.15. Use unfolded lengths
// per face rather than stretching the same horizontal scan over the corners.
export function soffit(geo){
  const p=geo.attributes.position,uv=[];
  const louvers=canvasTex(512,128,(g,w,h)=>{
    const r=sequence(101);
    const tone=g.createLinearGradient(0,0,0,h);
    for(const [d,c] of [[0,'#493e35'],[.08,'#807b72'],[.3,'#8e8a80'],[.53,'#726c62'],[.8,'#625c56'],[1,'#3c3833']])tone.addColorStop(d,c);
    g.fillStyle=tone;g.fillRect(0,0,w,h);
    for(let x=0;x<w;x+=64){
      g.fillStyle='#2d28264f';g.fillRect(x,0,2,h);
      g.fillStyle='#e8dac041';g.fillRect(x+2,0,1.3,h);
      for(let j=0;j<6;j++){
        g.fillStyle='#352b250e';g.fillRect(x+r()*64,0,2,24+r()*84);
      }
    }
    for(const y of [11,15,69,92]){
      g.fillStyle='#312e29a8';g.fillRect(0,y,w,2);
      g.fillStyle='#eee0b64a';g.fillRect(0,y+2,w,1);
    }
    grain(g,w,h,r,.24);
  },[1,1]);
  for(let i=0;i<p.count;i++){
    const face=Math.floor(i/6)%4;
    const u=(face%2===0?p.getX(i):p.getZ(i));
    uv.push(.5+u/6.8,(p.getY(i)-5.06)/1.251);
  }
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  return matte(louvers);
}
