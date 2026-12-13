/**
 * 噴水池廣場。
 */
import * as THREE from 'three';
import { CAMPUS_GUIDE } from '../campus-guide-layout.js';
import { scene } from '../../core/engine.js';
import { GRAD, canvasTex, mk, toon } from '../../render/kit.js';
import { circC } from '../../core/collision.js';
import { WV, waterU } from '../../render/water.js';

/* 噴水池廣場 */
const FZ=CAMPUS_GUIDE.fountain.z;
const plazaTex=canvasTex(512,512,(g,w,h)=>{ g.fillStyle='#ac9c87'; g.fillRect(0,0,w,h);
  for(let i=0;i<2400;i++){ g.fillStyle=['#a9a8a2','#c6c5bf','#b1b0aa'][i%3]; g.fillRect(Math.random()*w,Math.random()*h,3,3); }
  g.beginPath();g.arc(256,256,173,0,7);g.fillStyle='#806d5b';g.fill();
  g.strokeStyle='#cfb695';g.lineWidth=3;
  for(const r of [144,174]){g.beginPath();g.arc(256,256,r,0,7);g.stroke();}
  g.strokeStyle='#5e514280'; g.lineWidth=1.4;
  for(let r=119;r<262;r+=8){
    g.beginPath(); g.arc(256,256,r,0,7); g.stroke();
    const steps=Math.round(r*Math.PI/8);
    for(let i=0;i<steps;i++){
      const a=(i+r*.5)*Math.PI*2/steps;
      g.beginPath(); g.moveTo(256+r*Math.cos(a),256+r*Math.sin(a));
      g.lineTo(256+(r+8)*Math.cos(a),256+(r+8)*Math.sin(a));g.stroke();
    }
  }
});
const plaza=new THREE.Mesh(new THREE.CircleGeometry(10.5,64),new THREE.MeshToonMaterial({map:plazaTex,gradientMap:GRAD}));
plaza.rotation.x=-Math.PI/2;
plaza.position.set(0,0.022,FZ);
plaza.receiveShadow=true;
scene.add(plaza);
const FR=5.6, BASIN='#927965';
// 池身、斜切石緣和內側水線合為一圈旋轉體。原水位 .45、頂面 .60、半徑不變。
const coping=canvasTex(512,128,(g,w,h)=>{
  g.fillStyle=BASIN; g.fillRect(0,0,w,h);
  g.fillStyle='#654f42'; g.fillRect(0,108,w,20);
  g.fillStyle='#53493b'; g.fillRect(0,91,w,8);
  g.fillStyle='#bba586'; g.fillRect(0,13,w,78);
  g.fillStyle='#d8c5a3'; g.fillRect(0,33,w,5); g.fillRect(0,65,w,7);
  g.fillStyle='#647469'; g.fillRect(0,0,w,14);
  for(let i=0;i<8;i++){
    g.fillStyle=i%3?'#ffddbe15':'#6444301c';g.fillRect(i*64,14,64,77);
    g.fillStyle='#645344';g.fillRect(i*64,12,2,80);
    g.fillStyle='#f2dbaf';g.fillRect(i*64+2,14,1,75);
  }
  // 固定紋理，保持原場景建立時使用的亂數次數。
  for(let i=0;i<500;i++){
    g.fillStyle=['#31281c50','#faf1d761','#604e4033'][i%3];
    g.fillRect(Math.random()*w,Math.random()*h,2,2);
  }
},[6,1]);
const section=[[FR+.1,.025],[FR+.04,.12],[FR,.41],[FR,.465],[FR+.034,.48],
  [FR+.034,.556],[FR-.012,.6],[FR-.498,.6],[FR-.55,.558],[FR-.55,.49],[FR-.55,.24]];
mk(new THREE.LatheGeometry(section.map(([r,y])=>new THREE.Vector2(r,y)),96),
  new THREE.MeshToonMaterial({map:coping,gradientMap:GRAD,side:THREE.DoubleSide}),0,0,FZ);
// 不改泳裝任務。靜水時只露出原九處噴口的金屬邊，沿用水柱半徑。
const nozzles=new THREE.InstancedMesh(new THREE.RingGeometry(.054,.105,12),toon('#88795a'),9);
for(let i=0;i<=8;i++){
  const a=i*Math.PI/4, r=i===8?0:FR-1.1, scale=i===8?1.85:1;
  const m=new THREE.Matrix4().makeRotationX(-Math.PI/2);
  m.scale(new THREE.Vector3(scale,scale,1));
  nozzles.setMatrixAt(i,m.setPosition(Math.sin(a)*r,.473,FZ+Math.cos(a)*r));
}
nozzles.receiveShadow=true; nozzles.userData.noOcc=true;scene.add(nozzles);
// 只畫一次水面。以視線估計天際線、兩側校舍和樹蔭在水面的倒影，
// 隨遊戲已有的水波時間偏折，手機不需額外渲染一次整個校園。
const fw=new THREE.Mesh(new THREE.CircleGeometry(FR-.55,64),new THREE.ShaderMaterial({
  uniforms:{...waterU, center:{value:FZ}},
  vertexShader:WV,
  fragmentShader:`
    uniform float t;
    uniform float center;
    varying vec3 vW;
    void main(){
      vec2 p=vW.xz-vec2(0.,center);
      float d=length(p);
      float ring=sin(d*13.-t*2.+sin(4.*p.y+cos(5.*p.x)));
      vec2 n=vec2(sin(dot(p,vec2(5.,11.))+t),cos(dot(p,vec2(3.,19.))-t*1.4));
      n+=.46*sin(p.yx*36.+p.xy*21.+t*1.3)+ring*.36*p/max(.1,d);
      vec3 normal=normalize(vec3(n.x*.009,1.,n.y*.012));
      vec3 eye=normalize(cameraPosition-vW);
      vec3 dir=reflect(-eye,normal);
      float yaw=atan(dir.x,dir.z);
      float ridge=.23+.074*sin(9.*yaw)+.021*cos(37.*yaw);
      vec3 env=mix(vec3(.12,.235,.18),vec3(.76,.84,.88),smoothstep(ridge-.018,ridge+.024,dir.y));
      // 由水上各點投至簡化的立面，側移視角時，門樓與遠處翼樓有不同視差。
      float side=sign(dir.x);
      float ax=max(.001,abs(dir.x));
      if(ax>.42){
        float dist=(21.8-side*p.x)/ax;
        float u=p.y+dist*dir.z;
        bool door=abs(u)<3.;
        if(!door)dist+=3.2/ax;
        u=p.y+dist*dir.z;
        float y=.45+dist*dir.y;
        if(abs(u)<16. && y<(door?7.4:8.9)){
          vec3 stone=side>0.?vec3(.41,.39,.32):vec3(.55,.47,.36);
          float bays=side>0.?3.:5.;
          float window=door?step(.13,fract((u+3.)*bays/6.))*step(3.6,y)*step(y,5.9)
                           :step(.25,fract(u/3.18))*step(.34,fract(y/3.25));
          env=mix(stone,vec3(.095,.174,.17),window);
          if(door && abs(u)<1.7 && y<2.88)env=side>0.?vec3(.06,.08,.09):vec3(.29,.094,.061);
          if(!door && y>6.4)env=vec3(.095,.19,.122);
        }
        float garden=(13.4-side*p.x)/ax;
        vec2 q=vec2(abs(p.y+garden*dir.z)-6.5,dir.y*garden-6.2);
        float shade=1.-smoothstep(1.7,2.35,length(q*vec2(1.,1.3))+.19*sin(q.x*9.));
        if(abs(q.x)<.16 && q.y<0.)shade=.85;
        env=mix(env,vec3(.055,.155,.092),shade*.86);
      }
      float glint=pow(max(dot(dir,normalize(vec3(.82,.49,.52))),0.),94.);
      float fresnel=.14+.74*pow(1.-max(0.,dot(eye,normal)),3.);
      vec3 bed=mix(vec3(.088,.166,.095),vec3(.229,.295,.17),.5+.5*sin(.8*d+.8*n.x));
      vec3 c=mix(bed,env,fresnel);
      c+=vec3(1.,.78,.47)*(glint+.081*smoothstep(1.29,1.61,n.y)*smoothstep(.5,1.,ring));
      c*=1.-.61*smoothstep(4.78,5.07,d);
      gl_FragColor=vec4(c,1.);
    }`
}));
fw.rotation.x=-Math.PI/2;
fw.position.set(0,0.45,FZ);
scene.add(fw);
circC(0,FZ,FR+0.2);

export { FZ };
