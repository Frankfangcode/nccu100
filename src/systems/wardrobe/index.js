/** Loaded after all real actors/custom costumes and the legacy save restoration. */
import {NPCS} from '../../actors/npc.js';
import {player,rig,H,headCenter,heroStyle,becomeEagle,leaveEagle} from '../../actors/player.js';
import {createWardrobeActor} from '../../actors/wardrobe-factory.js';
import {appearanceOwnership,ownAppearanceAdapter} from '../../actors/appearance-ownership.js';
import {createGameWardrobeStore} from '../../actors/wardrobe-config.js';
import {createGameWardrobeController} from './controller.js';
import {mountGameWardrobePanel} from './panel.js';
import {createWardrobePreview} from './preview.js';
import {renderer} from '../../core/engine.js';
import {NEW_PLAYER_ENABLED,stdActorFor} from '../../actors/std-humanoid/index.js';
import {TOY_ENABLED,refreshToyFor} from '../../actors/toy/index.js';
import {createToyCloset} from '../../actors/toy/wardrobe.js';
import {STD_CATALOG,STD_SLOT_NAMES,STD_SLOT_FRAMES,createStdLookStore,validateStdLook,lookFromConfig} from '../../actors/std-humanoid/wardrobe.js';
import {state} from '../../core/state.js';
import {late} from '../../core/late.js';
import {resetHeldInput} from '../../core/input.js';
import {groundH,pos,vel} from '../../core/gameplay.js';
import {dlg,toast} from '../../ui/dialog.js';
import './panel.css';
import {isActorToolsEnabled} from '../dev-tools-gate.js';
import {isCardGamePreviewEnabled} from '../character-cards/gate.js';
import { playerStorage as storage } from '../cloud-save/profiles.js';
const store=createGameWardrobeStore(storage);
function resolveActor(id){if(id==='player')return {id,root:player,body:rig,joints:H,headCenter};const n=NPCS.find(n=>n.id===id);return n&&{id,root:n.g,body:n.rig,joints:n.P,headCenter:n.P.head};}
const controller=createGameWardrobeController({store,createAdapter:input=>ownAppearanceAdapter(appearanceOwnership,input.id,'wardrobe-v1',()=>createWardrobeActor(input)),isEagle:()=>state.isEagle,
 resolveActor,
});
if(TOY_ENABLED)leaveEagle();   // 穿什麼由衣櫃決定，先回到人形
const errors=controller.restore();
// 換衣間的角色預覽；建立失敗（例如沒有 WebGL）就只用文字格子
let preview=null;try{preview=createWardrobePreview({renderer,resolveActor:id=>{const actor=resolveActor(id);if(actor)refreshToyFor(actor.root);return actor;}});}catch(error){console.warn('[wardrobe preview]',error);}
// 網址帶 ?newplayer 時主角是標準人形：換衣間的主角改成換它的顏色與配件，並載回上次保存的造型
const closets=[];
// 公仔主角：衣服、顏色、帽子、背心、手持物都在同一個衣櫃
if(TOY_ENABLED){
 const closet=createToyCloset({storage,controller,store,heroStyle,suits:{
  owned:id=>id==='eagle'?!!state.hasEagle:!!state.flags?.has('suit_'+id),
  hint:(id,full)=>id==='eagle'?'找齊三個校園故事，回去找校長':full?'去八角亭找風雩學長阿楠，幫他完成畢業任務就能解鎖。任務即將推出！':'找阿楠解鎖',
  eagle:on=>on?becomeEagle():leaveEagle(),
 }});closets.push(closet);late.wearSuit=id=>closet.wearSuit(id);
 try{closet.restore();}catch(error){errors.push(`主角造型未載入：${error.message}`);}
}
if(NEW_PLAYER_ENABLED&&stdActorFor(rig)){
 const actor=stdActorFor(rig),looks=createStdLookStore(storage);
 closets.push({id:'player',name:'主角',catalog:STD_CATALOG,slotNames:STD_SLOT_NAMES,frames:STD_SLOT_FRAMES,
  read:()=>looks.read(),validate:validateStdLook,
  apply(config,{persist=true}={}){const next=validateStdLook(config);if(persist)looks.write(next);actor.setLook(lookFromConfig(next));return next;},
  reset(){looks.clear();actor.setLook({});}});
 try{actor.setLook(lookFromConfig(looks.read()));}catch(error){errors.push(`主角造型未載入：${error.message}`);}
}
mountGameWardrobePanel({controller,store,state,closets,playerOnly:!isActorToolsEnabled(location.search),canOpen:()=>{if(state.isEagle&&(!state.grounded||pos.y-groundH(pos.x,pos.z)>1)){toast('先飛回地面，再打開換衣間');return false;}return state.started&&!state.busy&&!state.bzBoothBrowsing&&dlg.hidden&&document.getElementById('mapw').hidden;},
 resetInput(){resetHeldInput();vel.set(0,0,0);if(TOY_ENABLED)refreshToyFor(player);},initialMessage:errors.join('\n'),preview});

// 存檔系統比衣櫃早載入。全新裝置在開始畫面接續進度時，只還原主角，不回寫存檔。
late.restoreFreshWardrobe = () => {
  const config = store.read().actors.player;
  if (config && !state.isEagle) controller.apply(config, { persist: false });
  for (const closet of closets) {
    if (closet.restore) closet.restore();
    else closet.apply(closet.read(), { persist: false });
  }
};

// 明確 query 才載入實際遊戲內的三套設定卡預覽，一般玩家不載入新面板。
if(isCardGamePreviewEnabled(location.search)){
 import('../character-cards/index.js').then(({mountCardGamePreview})=>mountCardGamePreview({NPCS,storage,state,ownership:appearanceOwnership,
  canOpen:()=>state.started&&!state.busy&&!state.bzBoothBrowsing&&dlg.hidden&&document.getElementById('mapw').hidden,
  resetInput(){resetHeldInput();vel.set(0,0,0);},
 })).catch(error=>{console.error('[character cards preview]',error);const notice=document.createElement('p');notice.setAttribute('role','alert');notice.textContent=`設定卡預覽未啟動：${error.message}`;document.getElementById('hud')?.append(notice);});
}
