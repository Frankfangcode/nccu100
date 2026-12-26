/** 玩家明確確認後才傳送；不使用重新開始或清除存檔。 */
import { state } from '../core/state.js';
import { $ } from '../core/dom.js';
import { dlg, toast } from './dialog.js';
import { resetHeldInput } from '../core/input.js';
import { contextRecovery } from '../core/engine.js';
import { recoveryTarget,recoverPlayer } from '../core/gameplay.js';
import { rescueBlocked } from '../core/recovery-position.js';
import { saveGame } from '../systems/save.js';

const panel=$('recoveryDialog'),trigger=$('rescueOpen'),status=$('rescueStatus');
function reason(){
  return rescueBlocked(state,!dlg.hidden||!$('mapw').hidden||!$('audioSettings').hidden||
    contextRecovery.lost||!!document.querySelector('dialog[open]:not(#recoveryDialog)'));
}
function unlock(){
  state.recoveryOpen=false; resetHeldInput(); trigger.setAttribute('aria-expanded','false');
}
trigger.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')e.stopPropagation();});
trigger.addEventListener('click',()=>{
  const blocked=reason();
  if(blocked){toast(blocked);return;}
  resetHeldInput(); status.textContent='';
  try {panel.showModal();state.recoveryOpen=true;trigger.setAttribute('aria-expanded','true');}
  catch(e){unlock();toast('暫時無法開啟救援。');}
});
function closePanel(){ panel.close(); unlock(); trigger.focus(); }
panel.addEventListener('close',()=>{if(!panel.open)unlock();});
panel.addEventListener('cancel',e=>{e.preventDefault();closePanel();});
panel.addEventListener('click',e=>{if(e.target===panel)closePanel();});
for(const type of ['keydown','keyup']) panel.addEventListener(type,e=>e.stopPropagation());
$('rescueCancel').addEventListener('click',closePanel);
function choose(mainGate){
  const blocked=reason();
  if(blocked){status.textContent=blocked;return;}
  const target=recoveryTarget(mainGate);
  if(!target){status.textContent='找不到安全落點。未移動，也未修改進度。';return;}
  if(!confirm('確定返回'+target.label+'？道具、故事及任務進度會保留。'))return;
  if(reason()||!recoverPlayer(target)){status.textContent='目前無法安全救援，請稍後再試。';return;}
  closePanel(); saveGame(); toast('已返回'+target.label+'，進度保留。');
}
$('rescueNearby').addEventListener('click',()=>choose(false));
$('rescueGate').addEventListener('click',()=>choose(true));
