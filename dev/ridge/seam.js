import {end,local,offset} from './path.js';

// 兩張圖共用的 408359722。上校區的 +z 沿十舍西側道路向南。
export const hill='uphill-campus', gateX=56.7, gateZ=-18, half=2.04;
// 標線定義跨區共用的局部座標。縱向以標線為零，正向為上山。
// 收光期間仍會滑行少許，因此切換當下再依實際位置投影一次。
export function project(room,p){
  const turn=Math.PI-Math.atan2(-end.nz,end.nx);
  if(room===hill)return {room:null,...offset(end,gateX-p.x,p.z-gateZ-1),turn:-turn};
  const {u,v}=local(end,p.x,p.z);
  return {room:hill,x:gateX-u,z:gateZ+v+1,turn};
}
export function destination(room,from,p){
  if(!room){
    const {u,v}=local(end,p.x,p.z);
    if(v>=-1 && local(end,from.x,from.z).v< -1 && Math.abs(u)<=2.04)
      return project(room,p);
  }else if(room===hill && from.z>gateZ && p.z<=gateZ && Math.abs(p.x-gateX)<=half){
    return project(room,p);
  }
  return null;
}
