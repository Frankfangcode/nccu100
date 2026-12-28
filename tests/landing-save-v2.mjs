import fs from 'node:fs';import * as THREE from 'three';
import {buildTents} from '../src/systems/baozhong/tents.js';
import {resolve,resolveLanding,isPositionClear,resetCollisionHistory,setActiveColliders,setRoomClamp} from '../src/core/collision.js';
import {finiteSpot,nearAutoPortal} from '../src/core/recovery-position.js';
import assert from 'node:assert/strict';
const ROOT=new URL('../src/',import.meta.url),read=p=>fs.readFileSync(new URL(p,ROOT),'utf8');
const layout=JSON.parse(fs.readFileSync(new URL('../src/systems/baozhong/layout.json',import.meta.url)));
const colliders=[],api=buildTents(layout,[],{colliders});api.setActive(true);api.group.updateMatrixWorld(true);setActiveColliders(colliders);setRoomClamp(null);const t=api.tents.get('D26');
const loop=read('core/loop.js'),start=loop.indexOf('  const flying=state.isEagle&&!state.grounded;'),end=loop.indexOf('  player.position.copy(pos);',start);
assert.ok(start>=0&&end>start,'找不到遊戲實際落地流程');
const verticalSource=loop.slice(start,end);
assert.ok(verticalSource.includes('resolveLanding(')&&verticalSource.includes('state.grounded=true'),'落地流程不完整');
// 這支測的是「降到地面、交回地面碰撞」那一段。屋頂規則（core/roof.js）要有整張地圖的模型才能跑，這裡讓它回答「不歸我管」，它自己的測試在 scripts/roof-index.test.mjs 與 roof-smoke.mjs。
const stepVertical=new Function('state','pos','dt','keys','dlg','groundH','AU','resolve','resolveLanding','previous','roofBegin','ix','iy',`let roofing=false;${verticalSource}`);
const vertical=(state,pos,dt,keys,dlg,groundH,AU,resolveFn)=>stepVertical(state,pos,dt,keys,dlg,groundH,AU,resolveFn,resolveLanding,{x:pos.x,y:pos.y,z:pos.z},()=>false,0,0);
const save=read('systems/save.js'),a=save.indexOf('function rememberSpot()'),b=save.indexOf('function saveGame()',a);
const gameplay=read('core/gameplay.js'),c=gameplay.indexOf('function canStand('),d=gameplay.indexOf('function arrival(',c);
assert.ok(a>=0&&b>a&&c>=0&&d>c,'找不到遊戲實際存檔或站立點驗證流程');
const makeRemember=new Function('state','pos','groundH','sheltered','finiteSpot','nearAutoPortal','isPositionClear','spots','clearInRoom',`let lastSpot=null;${gameplay.slice(c,d)};${save.slice(a,b)};return ()=>{rememberSpot();return lastSpot;}`);
const boxes=[[-.8,.8,.7,1.3],[1.45,1.46,-1.45,1.45],[-1.45,1.45,-1.46,-1.45],[-1.46,-1.45,-1.45,1.45],...[-1.1,1.1].flatMap(x=>[-1.1,1.1].map(z=>[x-.035,x+.035,z-.035,z+.035]))];
const clearance=p=>{const q=t.group.worldToLocal(p.clone());return Math.min(...boxes.map(([x0,x1,z0,z1])=>Math.hypot(q.x-Math.max(x0,Math.min(q.x,x1)),q.z-Math.max(z0,Math.min(q.z,z1)))));};
const results=[];
for(const [x,z] of [[1.1,1.1],[.8,1],[1,1],[0,1],[0,0]]){
 const pos=new THREE.Vector3(0,3,2.5).applyMatrix4(t.group.matrixWorld),state={isEagle:true,grounded:false,started:true,busy:false,vy:0,room:null},groundH=()=>0;resetCollisionHistory();const remember=makeRemember(state,pos,groundH,()=>false,finiteSpot,nearAutoPortal,isPositionClear,[],()=>{throw Error('帳篷落地測試只使用戶外場景');});
 // Fly from outside to target continuously, while staying safely above the common canopy.
 for(let i=1;i<=100;i++){const p=new THREE.Vector3(x*i/100,3,2.5+(z-2.5)*i/100).applyMatrix4(t.group.matrixWorld);pos.copy(p);if(!(state.isEagle&&!state.grounded))resolve(pos);}
 const trace=[];for(let frame=0;frame<300;frame++){vertical(state,pos,1/60,{}, {hidden:true},groundH,{sfx(){}},resolve);api.update(pos,state,groundH);if(state.grounded){trace.push({frame,local:t.group.worldToLocal(pos.clone()).toArray(),penetration:Math.max(0,.4-clearance(pos))});if(trace.length===121)break;}}
 const saved=remember();assert.ok(saved,'落地後未取得合法存檔位置：'+JSON.stringify({target:[x,z],pos:pos.toArray(),grounded:state.grounded}));const restored=new THREE.Vector3(saved.x,0,saved.z);resolve(restored);api.update(restored,{grounded:true},groundH);results.push({target:[x,z],land:trace[0],nextFrame:trace[1],after120Frames:trace.at(-1),saved,afterRestoreResolve:{local:t.group.worldToLocal(restored.clone()).toArray(),penetration:Math.max(0,.4-clearance(restored))}});
}
const recovery=[];
for(let dir=0;dir<8;dir++){const pos=new THREE.Vector3(1.2,0,1.1).applyMatrix4(t.group.matrixWorld),angle=dir*Math.PI/4,delta=new THREE.Vector3(.05*Math.cos(angle),0,.05*Math.sin(angle)).transformDirection(t.group.matrixWorld).multiplyScalar(.05);let firstClear=null;
for(let f=0;f<120;f++){pos.add(delta);resolve(pos);if(clearance(pos)>=.4-1e-6&&firstClear===null)firstClear=f+1;}recovery.push({localDirection:[Math.cos(angle),Math.sin(angle)],firstClear,finalLocal:t.group.worldToLocal(pos.clone()).toArray()});}
const flyPos=new THREE.Vector3(1.2,0,1.1).applyMatrix4(t.group.matrixWorld),flyState={isEagle:true,grounded:true,started:true,busy:false,vy:0};
for(let frame=0;frame<60;frame++)vertical(flyState,flyPos,1/60,{Space:true},{hidden:true},()=>0,{sfx(){}},resolve);
console.log(JSON.stringify({scope:'Actual extracted loop collision/vertical, canStand and rememberSpot source; actual candidate colliders, landing solver and pure collision validator; relative flat-ground0, no browser/all-campus height import or portals. Continuous airborne path explicitly permitted by core; xz movement interpolated, not keyboard control loop.',results,recovery,flightRecovery:{local:t.group.worldToLocal(flyPos.clone()).toArray(),grounded:flyState.grounded}},null,2));
