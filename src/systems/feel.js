/**
 * 手感與介面：塵土、壓縮、互動提示、小地圖、圓形轉場。
 */
import * as THREE from 'three';
import { state } from '../core/state.js';
import { late } from '../core/late.js';
import { $ } from '../core/dom.js';
import { camera, scene } from '../core/engine.js';
import { canvasTex } from '../render/kit.js';
import { police } from '../actors/police-car.js';
import { player } from '../actors/player.js';
import { dlg } from '../ui/dialog.js';
import { updatePromptDisplay } from '../ui/interaction.js';
import { groundH, pos } from '../core/gameplay.js';
import { drawMiniMap } from '../ui/map/mini.js';
import { ownSpot, questSpot } from './guide/index.js';
import * as ROOMS from '../core/rooms.js';
import { enterCar, exitCar } from './police-drive.js';

/* ---------- 手感：塵土粒子、落地壓縮、跑步鏡頭 ---------- */
const puffTex=canvasTex(64,64,(g)=>{ const r=g.createRadialGradient(32,32,2,32,32,30); r.addColorStop(0,'rgba(255,252,244,1)'); r.addColorStop(0.6,'rgba(250,244,230,.85)'); r.addColorStop(1,'rgba(250,244,230,0)'); g.fillStyle=r; g.beginPath(); g.arc(32,32,30,0,7); g.fill(); });
const PUFFS=[];
for(let i=0;i<28;i++){ const s=new THREE.Sprite(new THREE.SpriteMaterial({map:puffTex,transparent:true,depthWrite:false,opacity:0})); s.visible=false; s.userData={life:0,vx:0,vy:0,vz:0,s0:0.3}; scene.add(s); ROOMS.carry(s); PUFFS.push(s); }
let puffI=0;
function puff(x,y,z,n,spread,size){ for(let k=0;k<n;k++){ const s=PUFFS[puffI++%PUFFS.length], a=Math.random()*Math.PI*2, sp=spread*(0.5+Math.random()*0.5);
  s.position.set(x+Math.cos(a)*0.15,y+0.08,z+Math.sin(a)*0.15); s.userData.vx=Math.cos(a)*sp; s.userData.vz=Math.sin(a)*sp; s.userData.vy=0.5+Math.random()*0.6; s.userData.life=1; s.userData.s0=(size||0.32)*(0.8+Math.random()*0.4); s.visible=true; } }
function updatePuffs(dt){ PUFFS.forEach(s=>{ const u=s.userData; if(u.life<=0) return; u.life-=dt*1.8; if(u.life<=0){ s.visible=false; return; }
  s.position.x+=u.vx*dt; s.position.y+=u.vy*dt; s.position.z+=u.vz*dt; u.vx*=0.9; u.vz*=0.9; u.vy*=0.92;
  const t=1-u.life; s.scale.setScalar(u.s0*(1+t*1.6)); s.material.opacity=0.75*u.life; }); }
let squash=0, wasGrounded=true, lastVy=0;
function heroJuice(dt,sp,run){
  if(!state.driving){
    if(state.grounded&&!wasGrounded&&lastVy<-4){ squash=Math.min(1,-lastVy/10); puff(pos.x,pos.y,pos.z,6,1.6,0.34); }
    wasGrounded=state.grounded; lastVy=state.vy;
    squash=Math.max(0,squash-dt*5);
    const st=!state.grounded?Math.min(0.12,Math.max(0,state.vy)*0.02):0;
    player.scale.set(1+squash*0.16-st*0.5,1-squash*0.2+st,1+squash*0.16-st*0.5);
  }
}
let fovNow=55;
function cameraFov(dt,sp,run){
  if(state.viewFov){ if(Math.abs(camera.fov-state.viewFov)>0.001){ camera.fov=state.viewFov; camera.updateProjectionMatrix(); } return; }   // 拍風景時由相機的焦段決定
  const want=state.driving?57+Math.min(10,Math.abs(state.carSpeed)*0.5):(run&&sp>5?60:55);
  fovNow+=(want-fovNow)*(1-Math.exp(-dt*4));
  if(Math.abs(camera.fov-fovNow)>0.02){ camera.fov=fovNow; camera.updateProjectionMatrix(); }
}
/* ---------- 互動提示跟著目標在畫面上浮動 ---------- */
const promptEl=$('prompt'), pV=new THREE.Vector3();
function placePrompt(){
  const vis=!$('act').hidden||!$('act2').hidden; updatePromptDisplay(promptEl,vis);
  if(!vis||!state.near||(dlg&&!dlg.hidden)){ return; }
  let x,z,y=2.25;
  if(state.near.fn===exitCar){ x=police.position.x; z=police.position.z; y=2.6; }
  else { x=state.near.x; z=state.near.z; if(x===undefined){ x=pos.x; z=pos.z; } y=(state.near.fn===enterCar?2.4:2.25)+groundH(x,z); }
  pV.set(x,y,z).project(camera);
  let sx=(pV.x*0.5+0.5)*innerWidth, sy=(-pV.y*0.5+0.5)*innerHeight;
  if(pV.z>1){ sx=innerWidth/2; sy=innerHeight*0.45; }
  sx=Math.max(90,Math.min(innerWidth-90,sx)); sy=Math.max(state.hudBottom||150,Math.min(innerHeight-170,sy));   // hudBottom：直式手機的目標卡變高時，由手帳告訴這裡讓開多少
  promptEl.style.left=sx+'px'; promptEl.style.top=sy+'px';
}
/* ---------- 小地圖：怎麼畫在 ui/map/mini.js，這裡只把現在的狀態交給它 ---------- */
const minic=$('minic'), mg=minic.getContext('2d'), miniNorth=document.querySelector('#mini .n');
const mini={ room:null, x:0, z:0, yaw:0, face:0, quest:null, own:null, area:null, wait:true, dirty:true };
let miniT=0, miniName='';
function drawMini(dt){
  miniT+=dt; if(miniT<0.08) return; miniT=0;
  const def=ROOMS.current?.def;
  mini.room=state.room||null; mini.x=pos.x; mini.z=pos.z; mini.yaw=state.yaw; mini.face=state.driving?state.carYaw:player.rotation.y;
  mini.wait=!state.started; mini.quest=questSpot(); mini.own=ownSpot(); mini.area=def?.miniMap||null;   // 有自己簡圖的戶外地圖：{ canvas, x1, z1, k }，空拍圖還沒來時用
  if(drawMiniMap(mg,mini)!==null){ mini.dirty=false; if(miniName){ miniName=''; } miniNorth.hidden=mini.room==='dah-hsian'; return; }   // 達賢的實際方位還沒確認，不寫北方
  // 真正的室內沒有地圖，寫房間名稱就好；名稱沒變就不重畫
  const name=def?.name||'室內', sub=def?.miniSub||'室內'; mini.dirty=true; if(miniName===name+sub) return; miniName=name+sub; miniNorth.hidden=true;
  const W=minic.width; mg.save(); mg.clearRect(0,0,W,W); mg.beginPath(); mg.arc(W/2,W/2,W/2,0,7); mg.clip(); mg.fillStyle='#f3e6c6'; mg.fillRect(0,0,W,W);
  mg.fillStyle='#4a3520'; mg.textAlign='center'; mg.font='900 34px "Noto Sans TC",sans-serif'; mg.fillText(name,W/2,W/2-4,W-24); mg.font='700 22px "Noto Sans TC",sans-serif'; mg.fillText(sub,W/2,W/2+30,W-36); mg.restore();
}
/* ---------- 圓形轉場 ---------- */
const fadeEl=$('fade');
function iris(close,ms,done){ const t0=performance.now(), big=Math.hypot(innerWidth,innerHeight)*0.62;
  const step=now=>{ let k=Math.min(1,(now-t0)/ms); k=k*k*(3-2*k); const r=close?big*(1-k):big*k; fadeEl.style.setProperty('--r',r.toFixed(1)+'px'); if(k<1) requestAnimationFrame(step); else if(done) done(); };
  requestAnimationFrame(step); }

// 讓較早載入的模組也能在執行時呼叫到這裡定義的東西
late.iris = iris;

export { cameraFov, drawMini, heroJuice, placePrompt, puff, updatePuffs };
