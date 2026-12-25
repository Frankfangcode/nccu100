/**
 * 畫面後製（MSAA、Bloom、色彩分級、暗角）與自動畫質。
 */
import * as THREE from 'three';
import { MOBILE, renderer } from '../core/engine.js';
import { createQualityController } from './quality-controller.js';
import { LOOK2, LOOK_RO, RO_CFG } from './look.js';
import { createSceneFx, sceneFx } from './scene-fx.js';

/* ---------- 畫面後製：MSAA、柔光 Bloom、色彩分級、暗角 ---------- */
const POST=(()=>{
  if(!renderer.capabilities.isWebGL2) return null;
  const mkRT=(ms)=>{ const rt=new THREE.WebGLRenderTarget(4,4,{samples:ms||0,depthBuffer:!!ms,stencilBuffer:!!ms}); rt.texture.encoding=THREE.sRGBEncoding; rt.texture.minFilter=rt.texture.magFilter=THREE.LinearFilter; rt.texture.generateMipmaps=false; return rt; };
  const main=mkRT(4), a=mkRT(0), b=mkRT(0), c=mkRT(0), d=mkRT(0), e=mkRT(0), f=mkRT(0);   // e、f：移軸景深用
  // LOOK_RO：主畫面的深度要給場景質感（scene-fx.js）讀，改用 24-bit 深度貼圖（精度與原本的 DEPTH24_STENCIL8 相同，沒有用到 stencil）
  const FX=LOOK_RO?createSceneFx({samples:MOBILE?6:10}):null;
  let fxA=null, fxB=null, fxK=0, fxT=0;
  if(FX){ main.stencilBuffer=false; main.depthTexture=new THREE.DepthTexture(4,4,THREE.UnsignedIntType);
    [fxA,fxB]=[0,1].map(()=>{ const rt=mkRT(0); rt.texture.encoding=THREE.LinearEncoding; return rt; }); }
  const oc=new THREE.OrthographicCamera(-1,1,1,-1,0,1), quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2)), qs=new THREE.Scene(); qs.add(quad); quad.frustumCulled=false;
  const VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
  const bright=new THREE.ShaderMaterial({uniforms:{t:{value:null}},vertexShader:VS,depthTest:false,depthWrite:false,
    fragmentShader:'uniform sampler2D t;varying vec2 vUv;void main(){vec3 c=texture2D(t,vUv).rgb;float l=max(c.r,max(c.g,c.b));float k=smoothstep(0.82,1.25,l);gl_FragColor=vec4(c*k,1.0);}'});
  const blur=new THREE.ShaderMaterial({uniforms:{t:{value:null},dir:{value:new THREE.Vector2()}},vertexShader:VS,depthTest:false,depthWrite:false,
    fragmentShader:'uniform sampler2D t;uniform vec2 dir;varying vec2 vUv;void main(){vec3 s=texture2D(t,vUv).rgb*0.2270;s+=(texture2D(t,vUv+dir*1.3846).rgb+texture2D(t,vUv-dir*1.3846).rgb)*0.3162;s+=(texture2D(t,vUv+dir*3.2308).rgb+texture2D(t,vUv-dir*3.2308).rgb)*0.0703;gl_FragColor=vec4(s,1.0);}'});
  const comp=new THREE.ShaderMaterial({
    uniforms:{tS:{value:main.texture},tB1:{value:null},tB2:{value:null},tD:{value:null},bloom:{value:0.55},time:{value:0},indoor:{value:0},look:{value:LOOK_RO?2:(LOOK2?1:0)},uPix:{value:0},uRes:{value:new THREE.Vector2(1280,720)},tFx:{value:null},uFx:{value:0},uFxK:{value:new THREE.Vector3()}},
    vertexShader:VS,depthTest:false,depthWrite:false,
    fragmentShader:`uniform sampler2D tS,tB1,tB2,tD;uniform float bloom,time,indoor,look,uPix;uniform vec2 uRes;varying vec2 vUv;uniform sampler2D tFx;uniform float uFx;uniform vec3 uFxK;
    float bayer2(vec2 p){p=floor(p);return fract(dot(p,vec2(0.5,p.y*0.75)));}
    void main(){
      vec2 uv=vUv;
      if(uPix>0.5){
        float gh=230.0;
        vec2 grid=vec2(max(64.0,floor(gh*uRes.x/max(1.0,uRes.y))),gh);
        uv=(floor(vUv*grid)+0.5)/grid;
      }
      vec3 c=texture2D(tS,uv).rgb;
      if(look>1.5&&indoor<0.5&&uPix<0.5){ float k=smoothstep(0.39,0.52,abs(uv.y-0.50)); c=mix(c,texture2D(tD,uv).rgb,k*0.22); }
      else if(look>0.5&&look<1.5&&indoor<0.5){ float k=smoothstep(0.20,0.50,abs(uv.y-0.47)); c=mix(c,texture2D(tD,uv).rgb,k*0.9); }
      if(uFx>0.004){
        // 轉角暗部偏藍紫、雲影偏冷，都不是單純變黑；路燈把附近照亮並帶暖色
        vec3 fx=texture2D(tFx,uv).rgb;
        c*=mix(vec3(1.0),mix(vec3(0.34,0.36,0.56),vec3(1.0),fx.r),uFx*uFxK.x);
        c*=mix(vec3(1.0),mix(vec3(0.70,0.77,0.92),vec3(1.0),fx.g),uFx*uFxK.y);
        float li=fx.b*uFx*uFxK.z;
        float lm=dot(c,vec3(0.2126,0.7152,0.0722));   // 本來就亮的（燈泡、招牌、水面）少加一點，不會爆白
        c=c*(1.0+li*vec3(11.0,5.0,0.9)*(1.0-smoothstep(0.05,0.45,lm)))+li*vec3(0.115,0.056,0.010);
      }
      vec3 bl=texture2D(tB1,uv).rgb*0.6+texture2D(tB2,uv).rgb*0.8;
      c+=bl*bloom;
      float l=dot(c,vec3(0.2126,0.7152,0.0722));
      c=mix(vec3(l),c,look>1.5?1.16:1.14);
      vec3 cool=look>1.5?vec3(0.92,0.97,1.07):vec3(0.90,0.96,1.08);
      vec3 warm=look>1.5?vec3(1.04,1.00,0.94):vec3(1.05,1.0,0.92);
      c*=mix(cool,warm,smoothstep(0.03,0.55,l));
      c=c/(1.0+c*0.16)*1.04;
      c=pow(c,vec3(look>1.5?1.04:1.06));
      if(look>0.5&&look<1.5){ float l2=dot(c,vec3(0.2126,0.7152,0.0722)); c=mix(vec3(l2),c,1.10); c=mix(c,c*c*(3.0-2.0*c),0.22); c*=1.03; }
      if(uPix>0.5){
        float d=bayer2(floor(vUv*vec2(max(64.0,floor(230.0*uRes.x/max(1.0,uRes.y))),230.0)))-0.5;
        c=clamp(floor(c*28.0+d*0.65+0.5)/28.0,0.0,1.0);
      }
      vec2 q=vUv-0.5; q.x*=1.25;
      float vig=look>1.5?mix(0.20,0.38,indoor):mix(0.32,0.45,indoor);
      c*=1.0-smoothstep(0.28,0.96,length(q))*vig;
      gl_FragColor=vec4(max(c,0.0),1.0);
      #include <encodings_fragment>
    }`});
  let enabled=true, bloomOn=true;
  function size(){ const v=new THREE.Vector2(); renderer.getDrawingBufferSize(v); const W=Math.max(4,v.x|0), H=Math.max(4,v.y|0);
    comp.uniforms.uRes.value.set(W,H);
    const tsShift=LOOK_RO?2:1;
    main.setSize(W,H); a.setSize(W>>1,H>>1); b.setSize(W>>1,H>>1); c.setSize(W>>2,H>>2); d.setSize(W>>2,H>>2);
    if(FX){ fxA.setSize(W>>1,H>>1); fxB.setSize(W>>1,H>>1); }
    if(LOOK2||LOOK_RO){ e.setSize(Math.max(4,W>>tsShift),Math.max(4,H>>tsShift)); f.setSize(Math.max(4,W>>tsShift),Math.max(4,H>>tsShift)); } }
  function pass(m,src,dst){ quad.material=m; if(src) m.uniforms.t.value=src.texture; renderer.setRenderTarget(dst); renderer.render(qs,oc); }
  function render(sc,cam,t,ind){
    if(!enabled){ renderer.setRenderTarget(null); renderer.render(sc,cam); return; }
    // 場景質感：跟柔光共用自動畫質開關，開關時淡入淡出；完全關掉時連深度都不用搬，省手機頻寬
    let fxOn=false;
    if(FX){ const step=Math.min(0.1,Math.max(0,t-fxT)); fxT=t; fxK=ind?0:Math.max(0,Math.min(1,fxK+(bloomOn&&!RO_CFG.pixel?step*2:-step*2))); fxOn=fxK>0.004;
      renderer.properties.get(main).__ignoreDepthValues=!fxOn; }
    renderer.setRenderTarget(main); renderer.render(sc,cam);
    if(fxOn){ comp.uniforms.tFx.value=FX.render((m,dst)=>pass(m,null,dst),main.depthTexture,cam,t,fxA,fxB).texture; comp.uniforms.uFxK.value.set(sceneFx.ao,sceneFx.cloud,sceneFx.night); }
    comp.uniforms.uFx.value=fxOn?fxK:0;
    if(bloomOn){
      pass(bright,main,a);
      blur.uniforms.dir.value.set(1/a.width,0); pass(blur,a,b); blur.uniforms.dir.value.set(0,1/a.height); pass(blur,b,a);
      pass(bright,a,c); blur.uniforms.dir.value.set(1/c.width,0); pass(blur,c,d); blur.uniforms.dir.value.set(0,1/c.height); pass(blur,d,c);
      blur.uniforms.dir.value.set(2/c.width,0); pass(blur,c,d); blur.uniforms.dir.value.set(0,2/c.height); pass(blur,d,c);
    }
    const pix=LOOK_RO&&RO_CFG.pixel?1:0;
    if((LOOK2||(LOOK_RO&&!pix))&&!ind){
      blur.uniforms.dir.value.set(1.2/e.width,0); pass(blur,main,f);
      blur.uniforms.dir.value.set(0,1.2/e.height); pass(blur,f,e);
      if(LOOK2){ blur.uniforms.dir.value.set(1.6/e.width,0); pass(blur,e,f); blur.uniforms.dir.value.set(0,1.6/e.height); pass(blur,f,e); }
      comp.uniforms.tD.value=e.texture;
    }
    comp.uniforms.uPix.value=pix;
    comp.uniforms.tB1.value=a.texture; comp.uniforms.tB2.value=c.texture; comp.uniforms.bloom.value=bloomOn?(ind?0.28:(LOOK_RO?0.26:0.42)):0; comp.uniforms.time.value=t; comp.uniforms.indoor.value=ind?1:0;
    quad.material=comp; renderer.setRenderTarget(null); renderer.render(qs,oc);
  }
  size();
  return {render,size,set enabled(v){ enabled=v; },get enabled(){ return enabled; },set bloom(v){ bloomOn=v; },get bloom(){ return bloomOn; }};
})();
/* 自動畫質使用可獨立測試的控制器；柔光最後恢復。 */
const quality=createQualityController({
  dpr:window.devicePixelRatio||1,
  bloom:!!POST,
  onChange({pr,bloom}){
    if(renderer.getPixelRatio()!==pr){
      renderer.setPixelRatio(pr);
      renderer.setSize(innerWidth,innerHeight);
      if(POST) POST.size();
    }
    if(POST) POST.bloom=bloom;
  },
});
renderer.setPixelRatio(quality.snapshot().pr);
renderer.setSize(innerWidth,innerHeight);
if(POST) POST.size();
function qualityTick(dt){ quality.tick(dt); }
function resetQualityMeasurement(){ quality.reset(); }
export { POST, qualityTick, resetQualityMeasurement };
