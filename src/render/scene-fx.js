/**
 * 場景質感後製（只在 LOOK_RO 的戶外使用）：轉角與縫隙的柔和暗部、飄過地面的雲影、夜晚路燈照亮周圍。
 *
 * 三件事共用同一道半解析度的運算：從主畫面的深度還原每個像素在世界裡的位置，
 *   R 轉角暗部（1 = 沒有遮蔽）、G 雲影（1 = 沒有雲）、B 路燈照到的亮度
 * 再做兩道會避開輪廓的柔化，最後由 post.js 的合成步驟乘回主畫面。
 * 不新增場景光源、不改任何材質；跟柔光共用自動畫質開關，手機變慢時會先淡出再停止運算。
 */
import * as THREE from 'three';

export const MAX_LAMPS = 14;

/** 給 systems/prontera.js 每一幀填入的參數 */
export const sceneFx = {
  ao: 1,          // 轉角暗部強度
  cloud: 0,       // 雲影強度（晚上、下雨時是 0）
  night: 0,       // 路燈照明強度（白天是 0）
  sun: new THREE.Vector3(0.5, 0.7, 0.4),
  lamps: Array.from({ length: MAX_LAMPS }, () => new THREE.Vector4(0, -999, 0, 0)),   // x、y、z、權重
};

const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
/* 深度 → 鏡頭座標的位置 */
const POS = `
uniform sampler2D tDepth; uniform vec2 uTan; uniform vec2 uNF;
vec3 vpos(vec2 uv){ float d=texture2D(tDepth,uv).r; float z=uNF.x*uNF.y/((uNF.y-uNF.x)*d-uNF.y); return vec3((uv*2.0-1.0)*uTan*(-z),z); }`;

export function createSceneFx({ samples = 10 } = {}) {
  const main = new THREE.ShaderMaterial({
    vertexShader: VS, depthTest: false, depthWrite: false,
    uniforms: {
      tDepth: { value: null }, uTan: { value: new THREE.Vector2() }, uNF: { value: new THREE.Vector2(0.25, 1200) }, uPx: { value: new THREE.Vector2() },
      uView: { value: new THREE.Matrix4() }, uSun: { value: sceneFx.sun }, uTime: { value: 0 }, uAo: { value: 1 }, uCloud: { value: 0 }, uNight: { value: 0 },
      uLamps: { value: sceneFx.lamps },
    },
    fragmentShader: `precision highp float; varying vec2 vUv; ${POS}
    uniform vec2 uPx; uniform mat4 uView; uniform vec3 uSun; uniform float uTime,uAo,uCloud,uNight; uniform vec4 uLamps[${MAX_LAMPS}];
    float hash(vec2 p){ p=fract(p*vec2(0.1031,0.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
    float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
    void main(){
      float d0=texture2D(tDepth,vUv).r;
      if(d0>=0.99999){ gl_FragColor=vec4(1.0,1.0,0.0,1.0); return; }
      vec3 p=vpos(vUv);
      // 法線：左右、上下各取比較近的那一邊，輪廓邊緣才不會歪掉
      vec3 r=vpos(vUv+vec2(uPx.x,0.0))-p, l=p-vpos(vUv-vec2(uPx.x,0.0)), u=vpos(vUv+vec2(0.0,uPx.y))-p, b=p-vpos(vUv-vec2(0.0,uPx.y));
      vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l, abs(u.z)<abs(b.z)?u:b));
      float ao=1.0;
      if(uAo>0.01){
        const float R=1.5; float sum=0.0;
        vec2 rad=min(vec2(0.12), R/(uTan*(-p.z))*0.5);
        float phi=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
        for(int i=0;i<${samples};i++){
          float fi=float(i)+0.5, a=phi+fi*2.399963, q=sqrt(fi/${samples.toFixed(1)});
          vec3 v=vpos(vUv+vec2(cos(a),sin(a))*rad*q)-p; float vv=dot(v,v);
          sum+=max(0.0,dot(v,n)-0.035)/(sqrt(vv)+0.05)*max(0.0,1.0-vv/(R*R));
        }
        ao=clamp(1.0-sum/${samples.toFixed(1)}*2.6,0.0,1.0);
        ao=mix(1.0,ao,smoothstep(130.0,60.0,-p.z));
      }
      vec3 w=(uView*vec4(p,1.0)).xyz;
      float cl=1.0;
      if(uCloud>0.01){
        vec2 g=w.xz-uSun.xz/max(0.25,uSun.y)*w.y; g=g*0.034+vec2(uTime*0.022,uTime*0.010);
        float c=vnoise(g)*0.62+vnoise(g*2.3+7.7)*0.28+vnoise(g*5.1+3.1)*0.10;
        cl=1.0-smoothstep(0.52,0.62,c);
      }
      float li=0.0;
      if(uNight>0.01){
        vec3 nw=normalize((uView*vec4(n,0.0)).xyz);
        for(int i=0;i<${MAX_LAMPS};i++){ vec4 L=uLamps[i]; if(L.w<0.01) continue;
          vec3 v=L.xyz-w; float dd=length(v), f=max(0.0,1.0-length(v.xz)/10.0)*smoothstep(-3.5,0.5,v.y);
          li+=L.w*f*f*(0.35+0.65*max(0.0,dot(nw,v/max(dd,0.001)))); }
        li=li/(1.0+li*0.35);
      }
      gl_FragColor=vec4(ao,cl,clamp(li,0.0,1.0),1.0);
    }`,
  });
  const blur = new THREE.ShaderMaterial({
    vertexShader: VS, depthTest: false, depthWrite: false,
    uniforms: { t: { value: null }, dir: { value: new THREE.Vector2() }, tDepth: { value: null }, uTan: main.uniforms.uTan, uNF: main.uniforms.uNF },
    fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D t; uniform vec2 dir; ${POS}
    void main(){ float z0=vpos(vUv).z; vec4 s=texture2D(t,vUv)*0.28; float w=0.28;
      for(int i=-2;i<=2;i++){ if(i==0) continue; vec2 q=vUv+dir*float(i)*1.5; float k=0.18*exp(-abs(vpos(q).z-z0)*2.2); s+=texture2D(t,q)*k; w+=k; }
      gl_FragColor=s/w; }`,
  });
  return {
    /** pass(材質, 輸出)：由 post.js 提供的全畫面繪製；回傳結果所在的緩衝 */
    render(pass, depth, cam, time, a, b) {
      const u = main.uniforms, e = cam.projectionMatrix.elements;
      u.tDepth.value = blur.uniforms.tDepth.value = depth;
      u.uTan.value.set(1 / e[0], 1 / e[5]); u.uNF.value.set(cam.near, cam.far); u.uPx.value.set(1 / a.width, 1 / a.height);
      u.uView.value.copy(cam.matrixWorld); u.uTime.value = time;
      u.uAo.value = sceneFx.ao; u.uCloud.value = sceneFx.cloud; u.uNight.value = sceneFx.night;
      pass(main, a);
      blur.uniforms.t.value = a.texture; blur.uniforms.dir.value.set(1 / a.width, 0); pass(blur, b);
      blur.uniforms.t.value = b.texture; blur.uniforms.dir.value.set(0, 1 / a.height); pass(blur, a);
      return a;
    },
  };
}
