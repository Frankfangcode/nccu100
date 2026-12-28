/**
 * 碰撞：方塊、圓形、旋轉方塊三種碰撞體，以及推開角色的 resolve()。
 */

/* ---------- colliders ---------- */
/** 校園（戶外）的碰撞體。室內房間各有自己的清單，進出房間時由 core/rooms.js 切換 */
const colliders=[];
let active=colliders, roomClamp=null, roomValidate=null, strictRoom=false, lastSafe=null;
/** 切換目前生效的碰撞清單（core/rooms.js 用） */
function setActiveColliders(list){ active=list; resetCollisionHistory(); }
/** 在房間裡時的範圍限制（core/rooms.js 用）；null 表示在戶外 */
function setRoomClamp(fn, validate=null, strict=false){ roomClamp=fn; roomValidate=validate; strictRoom=strict; resetCollisionHistory(); }
const strictMovement=()=>roomClamp?strictRoom:active===colliders;
function resetCollisionHistory(){ lastSafe=null; }
const R=0.4, EPS=1e-6, MAX_PASSES=8;
// top：可省略。有設的話，角色腳底高度（p.y）到這個高度以上就不擋這個碰撞體，
// 用在「牆內有一塊可以站上去的屋頂平台」──例如飛上去站在屋頂時，不會被牆本身的
// 碰撞箱從旁邊推開（resolveCore 裡用 c.top!==undefined&&p.y>=c.top 判斷）。
const boxC=(x0,x1,z0,z1,top)=>colliders.push({x0,x1,z0,z1,top});
const circC=(x,z,r)=>colliders.push({c:true,x,z,r});
const obbC=(cx,cz,hx,hz,th,top)=>colliders.push({obb:true,cx,cz,hx,hz,cs:Math.cos(th),sn:Math.sin(th),top});
// 戶外範圍南界原本是 z=29.5（指南路中間）；addWalkArea 可以在某段 x 範圍內放寬，
// 例如 buildings/zhinan-street 讓玩家過馬路走進對面商店街。兩端要自己用 boxC 擋住。
const walkAreas=[];
const addWalkArea=(x0,x1,zMax)=>walkAreas.push({x0,x1,zMax});
/** 檢查與推開使用同一套幾何，允許浮點誤差但不容許實際重疊。 */
function pushShape(p,c,r,move){
  if(c.top!==undefined&&p.y>=c.top) return false;
  if(c.c){
    const dx=p.x-c.x,dz=p.z-c.z,m=c.r+r;
    if(Math.abs(dx)>=m||Math.abs(dz)>=m) return false;
    const d=Math.hypot(dx,dz);
    if(d>=m-EPS) return false;
    if(move){ p.x=c.x+(d>EPS?dx/d:1)*m; p.z=c.z+(d>EPS?dz/d:0)*(m+EPS); }
    return true;
  }
  const obb=c.obb, ox=obb?c.cx:0, oz=obb?c.cz:0;
  const cs=obb?c.cs:1,sn=obb?c.sn:0, dx=p.x-ox,dz=p.z-oz;
  if(obb&&(Math.abs(dx)>c.hx+c.hz+r||Math.abs(dz)>c.hx+c.hz+r)) return false;
  let x=dx*cs-dz*sn,z=dx*sn+dz*cs;
  const x0=obb?-c.hx:c.x0,x1=obb?c.hx:c.x1,z0=obb?-c.hz:c.z0,z1=obb?c.hz:c.z1;
  if(x<=x0-r||x>=x1+r||z<=z0-r||z>=z1+r) return false;
  const nx=Math.max(x0,Math.min(x,x1)),nz=Math.max(z0,Math.min(z,z1)),ex=x-nx,ez=z-nz,d2=ex*ex+ez*ez;
  if(d2>=(r-EPS)*(r-EPS)) return false;
  if(move){
    const m=r;
    if(d2>EPS*EPS){const d=Math.sqrt(d2); x=nx+ex/d*m;z=nz+ez/d*m;}
    else {const l=x-x0,rr=x1-x,b=z-z0,f=z1-z,mn=Math.min(l,rr,b,f); if(mn===l)x=x0-m;else if(mn===rr)x=x1+m;else if(mn===b)z=z0-m;else z=z1+m;}
    p.x=ox+x*cs+z*sn;p.z=oz-x*sn+z*cs;
  }
  return true;
}
function clearShapes(p,r,list=active){for(const c of list) if(pushShape(p,c,r,false)) return false;return true;}
function zLimit(x){let zMax=29.5;for(const a of walkAreas) if(x>=a.x0&&x<=a.x1) zMax=Math.max(zMax,a.zMax);return zMax;}
/** 純檢查：不推動角色、不更新歷史，也不呼叫有副作用的房間 clamp。 */
function isPositionClear(p,rad=R,options=null){
  if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z)||!Number.isFinite(p.y)||!Number.isFinite(rad)||rad<=EPS) return false;
  return inScene(p,options)&&clearShapes(p,rad,options?.colliders??active);
}
function inScene(p,options=null){
  const clamp=options?options.validate:roomClamp, validate=options?options.validate:roomValidate;
  if(clamp) return !validate||validate(p);
  return p.x>=-265&&p.x<=212&&p.z>=-242&&p.z<=zLimit(p.x);
}
/** 這一點在不在目前場景可以走的範圍裡（不看碰撞體）。屋頂規則用它分辨「落在天井」和「飛出地圖外才落地」。 */
const insideScene=p=>inScene(p);
const point=p=>({x:p.x,y:p.y,z:p.z});
// 初次載入已重疊時，只在原位附近找可站的點，不跨越整張地圖，也不取代手動脫困。
function nearbyEscape(p,rad){for(const dist of [rad,rad*2,rad*3,rad*4,rad*5]) for(let i=0;i<16;i++){const a=i*Math.PI/8,q={x:p.x+dist*Math.cos(a),y:p.y,z:p.z+dist*Math.sin(a)}; if(isPositionClear(q,rad)) return q;}return null;}
/** 至多八輪推開；地形限制只執行一次，最後再驗證，互相矛盾時回到合法的上一步。 */
function resolve(p,rad=R,previous=null){
  if(!Number.isFinite(rad)||rad<=EPS) rad=R;
  // 舊室內的 clamp 可能依賴原始單輪順序或其他參數，不能改其契約。僅戶外主地圖與明確指定的新地形採用聯合驗證。
  if(!strictMovement()){resolveLegacy(p,rad);return true;}
  const requested=point(p);
  if(!Number.isFinite(p.x)||!Number.isFinite(p.z)||!Number.isFinite(p.y)) return false;
  const prior=previous?point(previous):lastSafe;
  const nearby=prior&&Math.hypot(prior.x-p.x,prior.z-p.z)<3;
  const fallback=nearby?{x:prior.x,y:p.y,z:prior.z}:null;
  let settled=null;
  for(let i=0;i<MAX_PASSES;i++){
    let changed=false;
    for(const c of active) if(pushShape(p,c,rad,true)) changed=true;
    if(!changed){settled=point(p);break;}
  }
  // 最後一輪沒有推動：該點已檢查過全部形狀，地形若也接受就不用再掃一次。
  const candidateClear=q=>inScene(q)&&(!!settled&&q.x===settled.x&&q.y===settled.y&&q.z===settled.z||clearShapes(q,rad));
  if(roomClamp) roomClamp(p,{previous:nearby?prior:null,clear:candidateClear});
  else { p.x=Math.max(-265,Math.min(212,p.x));p.z=Math.max(-242,Math.min(zLimit(p.x),p.z)); }
  // 界線或地形滑行可能把角色推回碰撞體，不能接受這種結果。
  if(!candidateClear(p)){
    if(fallback&&isPositionClear(fallback,rad)){p.x=fallback.x;p.z=fallback.z;}
    else if(roomClamp&&nearby&&inScene(prior)){p.x=prior.x;p.z=prior.z;return false;}
    else if(isPositionClear(requested,rad)){p.x=requested.x;p.z=requested.z;}
    else {const q=nearbyEscape(requested,rad);if(q){p.x=q.x;p.z=q.z;}else {p.x=requested.x;p.z=requested.z;return false;}}
  }
  lastSafe=point(p);
  return true;
}

/** 下落時只查本幀新生效的高度碰撞；雄鷹著地才檢查全部。 */
function resolveLanding(p,previous,fromY,force=false){
  if(!strictMovement()||(!force&&p.y>=fromY)) return true;
  const overlap=force?!isPositionClear(p):active.some(c=>c.top!==undefined&&fromY>=c.top&&p.y<c.top&&pushShape(p,c,R,false));
  return !overlap||resolve(p,R,previous);
}

function resolveLegacy(p,R){
  for(const c of active){
    if(c.top!==undefined&&p.y>=c.top) continue;
    if(c.obb){ const dx=p.x-c.cx, dz=p.z-c.cz; let lx=dx*c.cs-dz*c.sn, lz=dx*c.sn+dz*c.cs; const nx=Math.max(-c.hx,Math.min(lx,c.hx)), nz=Math.max(-c.hz,Math.min(lz,c.hz)); const ex=lx-nx, ez=lz-nz, d2=ex*ex+ez*ez; if(d2>=R*R) continue;
      if(d2>1e-8){ const d=Math.sqrt(d2); lx=nx+ex/d*R; lz=nz+ez/d*R; } else { const m=[c.hx-lx,lx+c.hx,c.hz-lz,lz+c.hz], mn=Math.min(...m); if(mn===m[0]) lx=c.hx+R; else if(mn===m[1]) lx=-c.hx-R; else if(mn===m[2]) lz=c.hz+R; else lz=-c.hz-R; }
      p.x=c.cx+lx*c.cs+lz*c.sn; p.z=c.cz-lx*c.sn+lz*c.cs; continue; }
    if(c.c){ const dx=p.x-c.x, dz=p.z-c.z, d=Math.hypot(dx,dz), m=c.r+R; if(d<m&&d>1e-4){ p.x=c.x+dx/d*m; p.z=c.z+dz/d*m; } continue; }
    const nx=Math.max(c.x0,Math.min(p.x,c.x1)), nz=Math.max(c.z0,Math.min(p.z,c.z1)), dx=p.x-nx, dz=p.z-nz, d2=dx*dx+dz*dz;
    if(d2>=R*R) continue;
    if(d2>1e-8){ const d=Math.sqrt(d2); p.x=nx+dx/d*R; p.z=nz+dz/d*R; }
    else { const l=p.x-c.x0, r=c.x1-p.x, b=p.z-c.z0, f=c.z1-p.z, mn=Math.min(l,r,b,f);
      if(mn===l)p.x=c.x0-R; else if(mn===r)p.x=c.x1+R; else if(mn===b)p.z=c.z0-R; else p.z=c.z1+R; }
  }
  if(roomClamp) roomClamp(p);
  else { let zMax=29.5; for(const a of walkAreas) if(p.x>=a.x0&&p.x<=a.x1) zMax=Math.max(zMax,a.zMax);
    p.x=Math.max(-265,Math.min(212,p.x)); p.z=Math.max(-242,Math.min(zMax,p.z)); }
}


export { addWalkArea, boxC, circC, colliders, obbC, resolve, insideScene, isPositionClear, resetCollisionHistory, resolveLanding, setActiveColliders, setRoomClamp };
