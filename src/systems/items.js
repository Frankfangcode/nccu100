/**
 * 道具：百年秘寶地圖、親愛精誠徽章。
 */
import * as THREE from 'three';
import { state } from '../core/state.js';
import { late } from '../core/late.js';
import { $ } from '../core/dom.js';
import { AU } from './audio.js';
import { basic, canvasTex } from '../render/kit.js';
import { registerAction } from '../content/index.js';
import { rig } from '../actors/player.js';
import { TOY_ENABLED } from '../actors/toy/index.js';
import { dlg, toast } from '../ui/dialog.js';
import { vel } from '../core/gameplay.js';
import { resetHeldInput } from '../core/input.js';
import { miniStats } from '../ui/map/mini.js';

/* ---------- 任務與道具：百年秘寶地圖 ---------- */
state.haveMap=false;
// silent：讀取存檔時用，只恢復狀態與畫面，不播音效、不跳提示
function giveMap(silent){ state.haveMap=true; $('mapItem').hidden=false; if(silent===true) return; AU.sfx('gem'); toast('獲得道具：百年秘寶地圖（'+(matchMedia('(pointer: coarse)').matches?'點右上角的地圖打開':'按 M 打開')+'）'); }

/* ---------- 校園地圖：全畫面那一層。地圖本身在 ui/map，第一次打開才下載；沒拿到秘寶地圖也能開，只是不標校園故事 ---------- */
const mapw=$('mapw'), mapHost=$('mapHost'), mapNote=$('mapNote');
let campusMap=null, mapBack=null;
/** 小地圖重畫了幾次，給測試與 __game.miniMapCacheStats() 看 */
function getMiniMapCacheStats(){ return { ...miniStats }; }
function openMap(){
  if(!mapw.hidden||!state.started||state.busy||state.bzBoothBrowsing||state.recoveryOpen||!dlg.hidden) return;
  // 角色停在原地：放開按住的鍵和搖桿；打開時按鍵都由地圖接手（下面的 mapKeys），傳不到遊戲
  resetHeldInput(); vel.set(0,0,0); mapBack=document.activeElement?.matches?.('button:focus-visible')?document.activeElement:null;
  mapw.hidden=false; mapNote.hidden=!!campusMap; mapNote.textContent='正在攤開地圖'; $('mapClose').focus({preventScroll:true}); late.mapOpened?.(); AU.sfx('open');
  import('../ui/map/index.js').then(m=>{ campusMap=m; if(mapw.hidden) return; mapNote.hidden=true; m.openMap(mapHost,{ go:closeMap }); m.focusStage(); },
    error=>{ console.warn('[map]',error); mapNote.textContent='地圖沒有下載成功。檢查網路，重新整理網頁再試一次。'; });
}
function closeMap(){
  if(mapw.hidden) return; mapw.hidden=true; campusMap?.closeMap(); resetHeldInput();
  if(mapBack?.isConnected) mapBack.focus({preventScroll:true}); else document.activeElement?.blur?.(); mapBack=null;   // 用滑鼠或手指打開的，焦點不要留在按鈕上，不然空白鍵會再打開一次
}
function mapKeys(e){
  if(mapw.hidden) return; e.stopPropagation(); if(e.type==='keyup') return;
  if(e.code==='Escape'||(e.code==='KeyM'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey)){ e.preventDefault(); closeMap(); return; }
  if(e.key==='Tab'){ const all=[...mapw.querySelectorAll('button,select')].filter(n=>n.offsetParent&&n.tabIndex>=0), i=all.indexOf(document.activeElement), to=e.shiftKey?(i<=0?all.length-1:-1):(i===all.length-1||!mapw.contains(document.activeElement)?0:-1); if(to>=0){ e.preventDefault(); all[to]?.focus(); } return; }
  if(campusMap?.mapKey(e)) e.preventDefault();
}
addEventListener('keydown',mapKeys,true); addEventListener('keyup',mapKeys,true);
$('mapItem').addEventListener('click',openMap);
$('mapClose').addEventListener('click',closeMap);
/* ---------- 道具：親愛精誠徽章 ---------- */
state.haveBadge=false;
const medalTex=canvasTex(128,128,(g,w,h)=>{ g.fillStyle='#c9952e'; g.beginPath(); g.arc(64,64,60,0,7); g.fill();
  g.fillStyle='#f3cf6b'; g.beginPath(); g.arc(64,64,52,0,7); g.fill();
  g.fillStyle='#ffffff'; for(let k=0;k<5;k++){ const a=k/5*Math.PI*2-Math.PI/2; g.beginPath(); g.arc(64+Math.cos(a)*18,64+Math.sin(a)*18,14,0,7); g.fill(); }
  g.fillStyle='#5b3c8f'; g.beginPath(); g.arc(64,64,10,0,7); g.fill();
  g.strokeStyle='#8a5f14'; g.lineWidth=4; g.beginPath(); g.arc(64,64,52,0,7); g.stroke(); });
const chestBadge=new THREE.Mesh(new THREE.CircleGeometry(0.06,24),basic({map:medalTex,transparent:true}));
chestBadge.position.set(-0.08,0.56,0.149);
if(TOY_ENABLED) chestBadge.position.set(-0.05,0.565,0.178);   // 公仔的衣服比較蓬，別在外面
chestBadge.visible=false;
rig.add(chestBadge);
function giveBadge(silent){ state.haveBadge=true; chestBadge.visible=true; $('item').hidden=false; if(silent===true) return; AU.sfx('gem'); toast('獲得道具：親愛精誠徽章'); }

// 讓較早載入的模組也能在執行時呼叫到這裡定義的東西
late.giveMap = giveMap;
late.openMap = openMap;
late.closeMap = closeMap;
late.giveBadge = giveBadge;
registerAction('giveMap', giveMap);
registerAction('giveBadge', giveBadge);

export { getMiniMapCacheStats, giveMap, giveBadge };
