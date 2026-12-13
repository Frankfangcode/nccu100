/**
 * 天空、太陽光、天光與雲。
 */
import * as THREE from 'three';
import { MOBILE, scene } from '../../core/engine.js';
import { gradTex } from '../../render/kit.js';

/* ---------- sky, light, clouds ---------- */
const SUN=new THREE.Vector3(0.72,0.6,0.34).normalize();
const sky=new THREE.Mesh(new THREE.SphereGeometry(450,32,16),new THREE.ShaderMaterial({
  side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{sunDir:{value:SUN}},
  vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:`
    varying vec3 vP;
    uniform vec3 sunDir;
    void main(){
      vec3 d=normalize(vP);
      float h=clamp(d.y,0.0,1.0);
      // 山稜附近薄暖霧，抬頭後逐漸轉藍。保留天氣系統的混色位置。
      vec3 horizon=mix(vec3(.90,.88,.80),vec3(.63,.81,.91),smoothstep(.01,.32,h));
      vec3 c=mix(horizon,vec3(.16,.41,.75),smoothstep(.08,1.0,h));
      float s=max(dot(d,sunDir),0.0);
      c=mix(c,vec3(1.0,.89,.73),pow(s,6.0)*.44);
      c+=vec3(1.0,.96,.86)*pow(s,260.0)*1.4;
      gl_FragColor=vec4(c,1.0);
    }`
}));
sky.frustumCulled=false;
sky.renderOrder=-1;
scene.add(sky);
const hemi=new THREE.HemisphereLight('#bfe0ff','#a89a7a',0.74);
scene.add(hemi);
const sun=new THREE.DirectionalLight('#fff1d4',1.7);
sun.castShadow=true;
sun.shadow.mapSize.set(MOBILE?1024:2048,MOBILE?1024:2048);   // 手機用 1024，省 12 MB 顯示記憶體
const sc=sun.shadow.camera;
sc.left=-34;
sc.right=34;
sc.top=34;
sc.bottom=-34;
sc.near=1;
sc.far=170;
sun.shadow.bias=-0.0006;
sun.shadow.normalBias=0.04;
scene.add(sun);
scene.add(sun.target);
const CLOUD_G=gradTex([170,217,247]);
const cloudTop=new THREE.MeshToonMaterial({color:'#d1d3d2',gradientMap:CLOUD_G,emissive:'#eef4ff',emissiveIntensity:0.21,fog:false});
const cloudBot=new THREE.MeshToonMaterial({color:'#9fbed7',gradientMap:CLOUD_G,emissive:'#c9d7ec',emissiveIntensity:0.18,fog:false});
const CGEO=new THREE.IcosahedronGeometry(1,2);
const clouds=[];
for(let i=0;i<18;i++){
  const g=new THREE.Group(); const a=i/18*Math.PI*2+Math.random()*0.25, r=200+Math.random()*130;
  g.position.set(Math.cos(a)*r,81+Math.random()*63,Math.sin(a)*r);
  const W=18+Math.random()*16, n=7+Math.floor(Math.random()*6);
  for(let j=0;j<n;j++){ const u=(j/(n-1))*2-1, rr=(9+Math.random()*5)*(1-Math.abs(u)*0.45)*(W/26);
    const m=new THREE.Mesh(CGEO,cloudTop); m.scale.set(rr*1.53,rr*(.42+.27*Math.sin(j*.62+i)),rr*.88); m.position.set(u*W*1.32+Math.random()*3,rr*.31+Math.random()*2,(Math.random()-0.5)*8); g.add(m); }
  for(let j=0;j<3;j++){ const m=new THREE.Mesh(CGEO,cloudBot); m.scale.set(W*.72,2.7,9); m.position.set((j-1)*W*.77,-1,(Math.random()-0.5)*4); g.add(m); }
  g.lookAt(0,g.position.y,0); g.userData.noOcc=true; scene.add(g); clouds.push(g);
}

export { SUN, clouds, hemi, sky, sun };
