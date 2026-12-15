import {state} from '../../src/core/state.js';
import {late} from '../../src/core/late.js';
import {rooms,switchTo} from '../../src/core/rooms.js';
import {camT,pos,vel,groundH,transition} from '../../src/core/gameplay.js';
import {player} from '../../src/actors/player.js';
import {destination,hill,project} from './seam.js';

function arrive({room,x,z,turn=0,yaw=state.yaw+turn}){
  rooms[state.room]?.def?.onExit?.();
  switchTo(room);
  state.room=room;
  late.onSceneChange?.();
  pos.set(x,groundH(x,z),z);
  state.yaw=yaw;
  player.rotation.y+=turn;
  state.vy=0;
  state.grounded=true;
  state.near=null;
  vel.set(0,0,0);
  player.position.copy(pos);
  camT.set(x,pos.y+.9,z);
  rooms[room]?.def?.onEnter?.();
}
export function resume(spot){
  const b=rooms[hill].def.bounds;
  if(spot.x>=b.x0&&spot.x<=b.x1&&spot.z>=b.z0&&spot.z<=b.z1)arrive({...spot,room:hill});
}
export function walkSeam(x,z){
  if(!state.started||state.busy||state.driving||state.holdPang||state.holdNaiwa||state.swimming||state.racing||state.isEagle&&!state.grounded)return;
  const dest=destination(state.room,{x,z},pos);
  if(dest)transition(()=>arrive(project(state.room,pos)));
}
