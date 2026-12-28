/**
 * 每一幀的更新與畫面輸出。
 */
import * as THREE from 'three';
import { state } from './state.js';
import { $ } from './dom.js';
import { MOBILE, camera, contextRecovery, renderer, scene } from './engine.js';
import { AU } from '../systems/audio.js';
import { POST, qualityTick, resetQualityMeasurement } from '../render/post.js';
import { createFrameTiming } from './frame-timing.js';
import { createTitleOrbit, setTitleCamera } from './title-orbit.js';
import { performanceMonitor } from '../ui/performance.js';
import { updateInteraction } from '../ui/interaction.js';
import { resolve, resolveLanding } from './collision.js';
import { roofBegin, roofCamera, roofSettle, roofStep } from './roof.js';
import { SUN, sky, skyU, sun } from '../world/environment/sky.js';
import { waterU } from '../render/water.js';
import { palms } from '../world/vegetation.js';
import { updatePrefabs } from '../world/prefabs/index.js';
import { police } from '../actors/police-car.js';
import { driveCar, updateCar } from '../actors/campus-bus.js';
import * as ROOMS from './rooms.js';
import { late } from './late.js';
import { grassU } from '../world/environment/grass.js';
import { PN, dGeo, pGeo } from '../world/environment/particles.js';
import { H, animateHero, player, rig, shadowBlob } from '../actors/player.js';
import { pang, updatePangolin } from '../actors/pangolin.js';
import { crystals } from '../systems/stories.js';
import { banner, dlg } from '../ui/dialog.js';
import { keys } from './input.js';
import { camT, groundH, indoor, lerpA, pos, sheltered, spots, vel, zoneOf } from './gameplay.js';
import { NPCS, npcUpdate } from '../actors/npc.js';
import { carSpot, exitCar, sirenB, sirenR, updateDrive } from '../systems/police-drive.js';
import { OUT } from '../render/kit.js';
import { buildOccluders, camDir, camRay } from '../systems/camera-occlusion.js';
import { resolveCameraCollider, setCameraColliderScene, stepCameraColliders } from '../systems/camera-colliders.js';
import {frameRoomCamera,roomOrbitDirection,roomCameraAtHeight} from '../systems/room-view.js';
import { updateFoliage } from '../systems/foliage-fade.js';
import { cameraFov, drawMini, heroJuice, placePrompt, puff, updatePuffs } from '../systems/feel.js';

/* ---------- 標題畫面環繞鏡頭 ---------- */
const orbit = createTitleOrbit(MOBILE);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let titleVisible = false;
state.time=0;
const clock=new THREE.Clock(), frameTiming=createFrameTiming();
let nextMusicSample=0;
const act=$('act'), actText=$('actText'), act2=$('act2'), act2Text=$('act2Text');
function update(dt){
  if(state.recoveryOpen) return;
  let roofing=false;   // 這一幀用不用屋頂規則（雄鷹在天上或站在屋頂上，見 core/roof.js）
  state.time+=dt; grassU.value=state.time; waterU.t.value=state.time;
  const mapOpen=!$('mapw').hidden; if(mapOpen){ keys.KeyW=keys.KeyA=keys.KeyS=keys.KeyD=false; }
  // A booth poster is a reading modal: no drift, falling, or held-stick movement.
  if(state.bzBoothBrowsing){ vel.set(0,0,0); } else if(state.driving){ updateDrive(dt); } else {
  let ix=0, iy=0, run=false;
  if(state.started&&dlg.hidden&&!state.busy){
    ix=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+state.stickV.x;
    iy=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)+state.stickV.y;
    const m=Math.hypot(ix,iy); if(m>1){ix/=m;iy/=m;}
    run=keys.ShiftLeft||keys.ShiftRight||Math.hypot(state.stickV.x,state.stickV.y)>0.92;
  }
  const spd=(run?8.2:4.6)*(state.swimming?0.55:1);   // 在水裡游得比較慢
  const fx=-Math.sin(state.yaw), fz=-Math.cos(state.yaw), rx=Math.cos(state.yaw), rz=-Math.sin(state.yaw);
  const tvx=(fx*iy+rx*ix)*spd, tvz=(fz*iy+rz*ix)*spd;
  const k=1-Math.exp(-dt*12); vel.x+=(tvx-vel.x)*k; vel.z+=(tvz-vel.z)*k;
  const previous={x:pos.x,y:pos.y,z:pos.z};
  pos.x+=vel.x*dt; pos.z+=vel.z*dt;
  const flying=state.isEagle&&!state.grounded;
  const rule=roofBegin(flying); roofing=rule==='roof';
  if(rule==='walk'||!flying&&!roofing) resolve(pos,undefined,previous);   // 空中與屋頂上改用模型的牆（roofStep），不用地面的平面碰撞
  let asc=false;
  if(state.isEagle){
    // 雄鷹飛行：按住空白鍵／跳躍鍵持續上升，放開緩緩下降
    asc=state.started&&dlg.hidden&&!state.busy&&(keys.Space||state.flyHeld);
    state.vy=asc?Math.min(state.vy+dt*22,7.2):Math.max(state.vy-dt*30,-2.4);
    if(state.vy>0&&pos.y>=90) state.vy=0;
  } else {
    state.vy-=18*dt;
  }
  pos.y+=state.vy*dt; pos.y=Math.min(pos.y,90);
  let gh=roofing?roofStep(pos,previous,dt,asc,ix*ix+iy*iy>.01):groundH(pos.x,pos.z);
  if(pos.y<=gh){ if(!state.grounded&&state.vy<-4) AU.sfx('land'); pos.y=gh; state.vy=0; state.grounded=true; }
  else if(state.isEagle) state.grounded=false;
  // 先讓屋頂／踏面承住角色，再查本幀下落後新生效的牆與欄杆。還在屋頂規則裡就不查，踩回地面才交回來。
  if(roofing?roofSettle(pos,previous):!flying||state.grounded){
    const x=pos.x,z=pos.z;
    resolveLanding(pos,previous,previous.y,!!flying||roofing);
    if(pos.x!==x||pos.z!==z){ gh=groundH(pos.x,pos.z); if(pos.y<=gh){pos.y=gh;state.vy=0;state.grounded=true;}else if(state.isEagle) state.grounded=false; }
  }
  player.position.copy(pos);
  const sp=Math.hypot(vel.x,vel.z);
  if(sp>0.3) player.rotation.y=lerpA(player.rotation.y,Math.atan2(vel.x,vel.z),1-Math.exp(-dt*14));
  { const before=Math.floor(state.walkPh/Math.PI); animateHero(dt,sp,run); if(state.grounded&&sp>1&&Math.floor(state.walkPh/Math.PI)!==before){ AU.sfx('step'); if(run&&sp>6) puff(pos.x,pos.y,pos.z,1,0.6,0.26); } }
  heroJuice(dt,sp,run); cameraFov(dt,sp,run);
  shadowBlob.position.set(pos.x,gh+0.03,pos.z); shadowBlob.scale.setScalar(1-Math.min(0.5,(pos.y-gh)*0.3));
  if(state.holdPang||state.holdNaiwa){ H.shL.rotation.x=-1.35; H.shR.rotation.x=-1.35; H.shL.rotation.z=-0.35; H.shR.rotation.z=0.35; }
  if(state.holdUmbrella){ H.shR.rotation.set(-0.15,0,2.55); }   // 撐傘：右手舉起來（systems/weather）
  // 游泳：身體往前趴、雙手輪流划水、腳打水（state.swimming 由所在房間設定，例如游泳館）
  if(state.swimming){ const mv=sp>0.5||state.racing, t=state.time*(mv?6:2.5), a=mv?1:0.35;
    rig.rotation.x=mv?1.25:0.35; rig.position.y=0;
    H.shL.rotation.set(-Math.PI/2+Math.sin(t)*1.6*a,0,-0.2); H.shR.rotation.set(-Math.PI/2-Math.sin(t)*1.6*a,0,0.2);
    H.hipL.rotation.x=Math.sin(t*2)*0.5*a; H.hipR.rotation.x=-Math.sin(t*2)*0.5*a; }
  // 雄鷹飛行：翅膀拍動（上升拍快、下降滑翔慢）
  if(state.isEagle&&!state.grounded){ const flap=Math.sin(state.time*(state.vy>0?14:6))*0.9;
    H.shL.rotation.set(flap,0,-0.9-Math.abs(flap)*0.3); H.shR.rotation.set(-flap,0,0.9+Math.abs(flap)*0.3); }
  }

  // 所在房間自己的每一幀更新（例如泳池的水波、游泳的人）
  if(ROOMS.current&&ROOMS.current.def&&ROOMS.current.def.update) ROOMS.current.def.update(dt);
  updatePangolin(dt);
  updateCar(dt);
  NPCS.forEach(n=>npcUpdate(n,dt));
  if(!state.driving){ const on=Math.sin(state.time*2)>2; sirenR.material.color.set('#661a1a'); sirenB.material.color.set('#1a2a66'); }
  carSpot.x=police.position.x; carSpot.z=police.position.z;
  palms.forEach((c,i)=>{ c.rotation.z=Math.sin(state.time*0.9+i)*0.04; c.rotation.x=Math.sin(state.time*0.7+i*1.7)*0.03; });
  if(!indoor()) updatePrefabs();   // 椰子樹葉跟著搖（world/prefabs）

  crystals.forEach((c,i)=>{
    if(c.got){ c.g.scale.multiplyScalar(Math.max(0,1-dt*5)); c.g.position.y+=dt*1.5; if(c.g.scale.x<0.02) c.g.visible=false; return; }
    c.g.position.y=c.base+Math.sin(state.time*2+i)*0.12; c.m.rotation.y+=dt*1.2; c.ring.rotation.z-=dt*0.8;
  });

  state.near=null; let best=99;
  if(state.driving){ if(dlg.hidden&&!state.busy) state.near={label:'下車',fn:exitCar}; }
  else if(state.started&&dlg.hidden&&!state.busy) spots.forEach(s=>{ if((s.room||null)!==(state.room||null)||!s.ok()) return;   // 互動點只在它所在的場景有效（s.room，戶外是 null）
     const d=Math.hypot(pos.x-s.x,pos.z-s.z); if(d<s.r&&d<best){ best=d; state.near=s; } });
  // 走到就切換的入口（例如過渡賢橋上山）：不用按鍵
  if(state.near&&state.near.auto){ const s=state.near; state.near=null; s.fn(); }
  updateInteraction(act,actText,state.near);
  updateInteraction(act2,act2Text,state.near&&state.near.alt);
  updatePuffs(dt); drawMini(dt);

  const z=zoneOf(pos); if(z!==state.zone){ const first=state.zone===''; state.zone=z; $('locname').textContent=z; if(state.started&&!first){ banner(z); AU.sfx('chime'); } }

  // 音樂場景由既有房間與區域狀態決定；不額外巡查建築。
  if(state.time>=nextMusicSample){nextMusicSample=state.time+.25;AU.scene({
    started:state.started,room:state.room,zone:z,x:pos.x,z:pos.z,
    flying:state.isEagle&&!state.grounded,racing:state.racing,festival:state.flags?.has('bz26_active')===true,
  },state.time);}

  const a=pGeo.attributes.position;
  for(let i=0;i<PN;i++){ let y=a.getY(i)+dt*0.35; if(y>8) y=0.4; a.setY(i,y); a.setX(i,a.getX(i)+Math.sin(state.time*0.6+i)*dt*0.15); }
  a.needsUpdate=true;
  const da=dGeo.attributes.position;
  for(let i=0;i<120;i++){ let y=da.getY(i)-dt*0.12; if(y<0.8) y=10; da.setY(i,y); }
  da.needsUpdate=true;
  skyU.t.value=state.time;   // 雲慢慢飄

  if(!state.started){ setTitleCamera(camera, orbit.time); sky.position.copy(camera.position); sun.position.set(SUN.x*70,SUN.y*70,-40+SUN.z*70); sun.target.position.set(0,0,-40); return; }
  if(state.driving&&Math.abs(state.carSpeed)>1&&state.camPtr===null) state.yaw=lerpA(state.yaw,state.carYaw+(state.carSpeed>0?Math.PI:0),1-Math.exp(-dt*2.5));
  const tf=(!dlg.hidden&&state.talkFocus)?state.talkFocus:null;
  camT.lerp(tf?new THREE.Vector3((pos.x+tf.x)/2,pos.y+1.05,(pos.z+tf.z)/2):new THREE.Vector3(pos.x,pos.y+(state.driving?1.5:0.9),pos.z),1-Math.exp(-dt*(tf?3:8)));
  const RC=roomCameraAtHeight(ROOMS.current&&ROOMS.current.def&&ROOMS.current.def.camera,pos.y);
  let dWant=indoor()?Math.min(state.dist,(RC&&RC.maxDist)||6.5):(state.driving?Math.max(state.dist,10):state.dist); if(tf) dWant=Math.min(dWant,4.6);
  roomOrbitDirection(camDir,state.yaw,state.pitch,camT,dWant,RC);
  stepCameraColliders(pos.x,pos.z,state.time);
  if(!roofing) dWant=resolveCameraCollider(camT,camDir,dWant,dt,{indoor:indoor(),ceil:RC&&RC.ceil,fallbackOcc:state.OCC,raycaster:camRay});
  if(roofing) dWant=roofCamera(camT,camDir,dWant,dt);   // 飛行時改查真正的模型：OCC 沒有山上合併過的建築，站上屋頂又會落在擋鏡頭的隱形量體裡
  state.camD=dWant<state.camD?dWant:state.camD+(dWant-state.camD)*(1-Math.exp(-dt*3));
  camera.position.copy(camT).addScaledVector(camDir,state.camD);
  // 室內：鏡頭不能出房間、不能高過天花板（範圍由房間設定的 camera 決定）
  if(RC){ camera.position.x=Math.max(RC.x0,Math.min(RC.x1,camera.position.x)); camera.position.z=Math.max(RC.z0,Math.min(RC.z1,camera.position.z)); if(RC.ceil) camera.position.y=Math.min(RC.ceil,camera.position.y); }
  if(RC&&RC.ground) camera.position.y=Math.max(camera.position.y,groundH(camera.position.x,camera.position.z)+RC.ground);   // 山坡上：鏡頭不能鑽進地裡
  frameRoomCamera(camera,camT,state.pitch,RC);
  hideHeroInsideHead();
  // 除錯用的自由視角（__game.view），平常不會用到
  if(state.viewCam){ const v=state.viewCam; camera.position.set(v[0],v[1],v[2]); camera.lookAt(v[3],v[4],v[5]); }
  updateFoliage(dt,camera,camT);   // 擋住視線的樹冠變透明
  sky.position.copy(camera.position);
  { const by=indoor()?Math.round(pos.y/2)*2:0; const at=state.viewFocus||pos; sun.position.set(at.x+SUN.x*70,by+SUN.y*70,at.z+SUN.z*70); sun.target.position.set(at.x,by,at.z); }   // 望遠鏡頭看遠處時，影子算在看的地方   // 山坡上影子的範圍跟著高度走
  placePrompt();
}
// 窄巷裡鏡頭被夾到最近距離又抬到角色頭頂時，鏡頭會落在頭髮裡，整個畫面只剩頭髮。
// 這時暫時藏起角色本體（影子留著），鏡頭離開頭部範圍再顯示；只動 rig，不和自拍、開車等對 player.visible 的控制打架。
let heroHiddenInHead=false;
function hideHeroInsideHead(){
  if(state.viewCam) return;
  const dx=camera.position.x-pos.x, dz=camera.position.z-pos.z, dy=camera.position.y-(pos.y+1.3);
  const d=Math.hypot(dx,dy,dz), r=heroHiddenInHead?0.95:0.8;
  const hide=!state.driving&&d<r;
  if(hide!==heroHiddenInHead){ heroHiddenInHead=hide; rig.visible=!hide; }
}
// 畫目前所在的場景：戶外是校園，室內是那個房間自己的場景（core/rooms.js）
/* 手機掉到 20 幀以下時，一幀分成兩三小步補足時間，角色才不會變成慢動作（每小步仍不超過 50 ms，碰撞不受影響）。
   最多補到 150 ms，再久就是真的停頓，不追。電腦版維持原樣。 */
function simulate(frame){
  const raw=frame.measurementDt;
  if(!MOBILE||raw===null||raw<=0.05){ update(frame.simulationDt); return; }
  const total=Math.min(raw,0.15), n=Math.ceil(total/0.05);
  for(let i=0;i<n;i++) update(total/n);
}
/* 手機的影子隔一幀重畫一次：陰影那一輪要把投影的東西整個再畫一遍，隔幀畫看不出差別，省一半 */
let shadowTick=0, shadowScene=null;
if(MOBILE) renderer.shadowMap.autoUpdate=false;
function shadowTurn(s){ if(!MOBILE) return; if(s!==shadowScene){ shadowScene=s; shadowTick=0; } renderer.shadowMap.needsUpdate=shadowTick++%2===0; }
// 對話、小遊戲、護照等全畫面介面打開時，3D 場景被蓋住，不必每幀重畫。
// 模擬仍繼續跑，關掉介面後下一幀恢復繪製。
const COVER_IDS=['choice','bz-matching','bz-stage','bz-passport-overlay','bz-activity-map','quiz','shoot','gymGift','ending','installHelp'];
function overlayVisible(id){ const el=document.getElementById(id); return !!(el&&!el.hidden); }
function sceneCoveredByUi(){
  // 原生 dialog 關閉後要再畫一幀，close 事件才會解鎖；全角色面板等開著時不能停畫。
  if(state.bzBoothBrowsing||document.querySelector('dialog[open]')) return false;
  if(!dlg.hidden||state.busy||state.recoveryOpen) return true;
  if(!$('mapw').hidden) return true;
  const audio=$('audioSettings'); if(audio&&!audio.hidden) return true;
  if(document.getElementById('achv')?.classList.contains('on')) return true;
  if(document.querySelector('.bz-browser:not([hidden])')) return true;
  for(const id of COVER_IDS) if(overlayVisible(id)) return true;
  return false;
}
let painted=false;
function loop(){
  // 3D 畫面不可用時不讓角色在看不見的狀態繼續移動；回復首幀不污染畫質量測。
  if(contextRecovery.lost){
    clock.getDelta(); frameTiming.resetMeasurement(); resetQualityMeasurement(); performanceMonitor.reset();
    requestAnimationFrame(loop); return;
  }
  const frame=frameTiming.sample(clock.getDelta(),document.hidden);
  performanceMonitor.beginFrame(frame.measurementDt);
  const pauseTitle = !state.started && (!titleVisible || document.hidden || reducedMotion.matches ||
    state.bzBoothBrowsing || overlayVisible('installHelp'));
  const drawTitle = !state.started && orbit.tick(frame.measurementDt, pauseTitle && !performanceMonitor.enabled);
  simulate(frame);
  if (!pauseTitle || performanceMonitor.enabled) qualityTick(frame.measurementDt);
  const s=ROOMS.activeScene();
  performanceMonitor.beginRender(renderer);
  late.toyTick?.(frame.simulationDt);   // 公仔角色：手肘、膝蓋、表情，跟著剛擺好的關節（actors/toy）
  late.actorPartsRefresh?.(); // 動作完成後同步已裝配原生部件，沒有設定時是空集合
  try {
    if(!painted || (state.started ? !sceneCoveredByUi() : drawTitle || performanceMonitor.enabled)){
      shadowTurn(s);
      if(POST) POST.render(s,camera,state.time,sheltered()); else renderer.render(s,camera);
      painted=true;
    }
  }
  finally { performanceMonitor.endFrame(); }
  requestAnimationFrame(loop);
}
// 背景停頓不當成掉幀；不重設 Clock，維持原有遊戲步進與恢復時的 50 ms 上限。
document.addEventListener('visibilitychange',()=>{
  frameTiming.resetMeasurement(); resetQualityMeasurement(); performanceMonitor.reset();
});
addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight); if(POST) POST.size();
  // 旋轉手機會清空畫布，就算環視暫停也要補畫一次。
  if (!state.started) painted=false;
});
player.userData.noOcc=true;
pang.userData.noOcc=true;
driveCar.userData.noOcc=true;
crystals.forEach(c=>c.g.userData.noOcc=true);
// 鏡頭防穿模的牆：每個場景各一份，換場景時切換（室內第一次進去才建立）
const OUTDOOR_OCC=buildOccluders();
state.OCC=OUTDOOR_OCC;
setCameraColliderScene(scene,{id:'',outline:OUT,sky,x:pos.x,z:pos.z,time:state.time});
late.onSceneChange=()=>{ const r=ROOMS.current; if(!r){ state.OCC=OUTDOOR_OCC; setCameraColliderScene(scene,{id:'',outline:OUT,sky,x:pos.x,z:pos.z,time:state.time}); return; } if(!r.occ) r.occ=buildOccluders(r.scene); state.OCC=r.occ; setCameraColliderScene(r.scene,{id:state.room||'',bounds:r.def&&r.def.bounds,outline:OUT,sky,x:pos.x,z:pos.z,time:state.time}); };
loop();
// 在載入幕下補畫一次，完成後讓選單和校園在同一幀出現。
export function showTitle() {
  painted = false;
  requestAnimationFrame(function reveal() {
    if (!painted || contextRecovery.lost) return requestAnimationFrame(reveal);
    document.querySelector('#intro .card').hidden = false;
    $('introLoading').hidden = true;
    document.body.classList.remove('loading');
    frameTiming.resetMeasurement();
    titleVisible = true;
  });
}
