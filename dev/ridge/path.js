// 校園 02 里程只供對位。遊戲用 X、Z 水平面，Y 向上。
import rows from './line.json' with {type:'json'};
export const width=2.65;
export const line=rows.map(([x,z,y,s],i)=>{
  const a=rows[Math.max(0,i-1)],b=rows[Math.min(rows.length-1,i+1)];
  const d=Math.hypot(b[0]-a[0],b[1]-a[1]);
  return {x,z,y,s,nx:(a[1]-b[1])/d,nz:(b[0]-a[0])/d};
});
export const station=s=>line.reduce((best,p)=>Math.abs(p.s-s)<Math.abs(best.s-s)?p:best);
export const arts=station(658),end=line[line.length-1];
export const offset=(p,u,v=0)=>({x:p.x+u*p.nx+v*p.nz,z:p.z+u*p.nz-v*p.nx,y:p.y});
export const local=(p,x,z)=>({u:(x-p.x)*p.nx+(z-p.z)*p.nz,v:(x-p.x)*p.nz-(z-p.z)*p.nx});
const cells=new Map();
const key=(x,z)=>Math.floor(x/10)*1000+Math.floor(z/10);
for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i],dx=b.x-a.x,dz=b.z-a.z,d2=dx*dx+dz*dz;
  for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
    const id=key(a.x+10*j,a.z+10*k);
    if(!cells.has(id))cells.set(id,[]);
    cells.get(id).push({a,b,dx,dz,d2});
  }
}
export function nearest(x,z){
  let best=null,d=Infinity;
  for(const {a,b,dx,dz,d2} of cells.get(key(x,z))||[]){
    const t=Math.min(1,Math.max(0,((x-a.x)*dx+(z-a.z)*dz)/d2));
    const cx=a.x+t*dx,cz=a.z+t*dz,r=(x-cx)**2+(z-cz)**2;
    if(r<d){ d=r;best={x:cx,z:cz,y:a.y+t*(b.y-a.y),s:a.s+t*(b.s-a.s),dist:Math.sqrt(r)}; }
  }
  return best;
}
export function court(x,z){
  const {u,v}=local(arts,x,z);
  return Math.abs(v)<=15.5 && u>=2 && u<=10.65 ? u : 0;
}
// 與藝文中心對望，國際大樓前廣場由外側收窄成入口踏階。
export function plaza(x,z){
  const {u,v}=local(arts,x,z),d=-u;
  if(d<2||d>14.4)return 0;
  return Math.abs(v)<=(d<5.4?12.2:2.98)?d:0;
}
export function ground(x,z){
  if(z>-169)return null;
  // 原橋面兩側加短斜面，覆面高過原護岸，保留原橋欄。
  if(z>-186){
    const {u,v}=local(line[0],x,z),l=Math.abs(v+7);
    if(Math.abs(u)<2.9 && l<7)return .033+.517*Math.min(1,(7-l)/2.25);
  }
  const d=plaza(x,z);
  if(d)return arts.y+.02+.62*Math.max(0,Math.min(1,(d-5.47)/1.93));
  const u=court(x,z);
  if(u)return arts.y+.13*Math.min(1,Math.max(0,(u-2.1)/1.2));
  const r=nearest(x,z);
  return r&&r.dist<=width+.12?r.y:null;
}
// 舊地圖邊界只有路面範圍開口。前庭另有牆、柱及側梯的碰撞。
export function boundary(p,zMax){
  if(p.z< -230){
    if(court(p.x,p.z)||plaza(p.x,p.z))return;
    const r=nearest(p.x,p.z);
    if(r&&r.dist<2.72){
      if(r.dist>width-.62){
        const ratio=(width-.62)/r.dist;
        p.x=r.x+(p.x-r.x)*ratio;p.z=r.z+(p.z-r.z)*ratio;
      }
      return;
    }
  }
  p.x=Math.max(-265,Math.min(195,p.x)); p.z=Math.max(-230,Math.min(zMax,p.z));
}
export function zone({x,z}){
  if(z>-185)return null;
  if(plaza(x,z))return '國際大樓前庭';
  if(court(x,z))return '藝文中心前庭';
  const r=nearest(x,z);
  if(!r||r.dist>3)return null;
  const s=r.s;
  return s<510?'渡賢橋往百年樓':s<573?'百年樓路段':s<619?'環山一道':
    s<698?'藝文中心':s<940?'環山一道':s<988?'銅像路段':s<1330?'自強區髮夾彎':
    s<1645?'自強宿舍區':'自強十舍路口';
}
