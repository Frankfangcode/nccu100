/**
 * 校園道路中心線與預定地查詢。
 */

/* ---------- 依實際地圖：道路中心線與尚未建置的空地 ---------- */
// 八德道：依 OpenNCCU 3D 模型，從校園大道到電算中心後面的校內道路是一條東西向直線
// （原本 x>0 那段往指南路斜 0.12，已改直；沿路擺東西仍用下面的函式換算，之後若要再斜只改這裡）
const BD_SLOPE=0;
const bdZ=x=>x<0?-12.8:-12.8+BD_SLOPE*x;
const BD_TH=Math.atan(BD_SLOPE);   // 道路與 x 軸的夾角
/** 八德道中心線上 x 那一點，往南（遠離樂活館、靠電算中心那一側）偏 v 公尺的世界座標 */
const alongBd=(x,v)=>[x+v*Math.sin(BD_TH), bdZ(x)-v*Math.cos(BD_TH)];
/** 反過來：世界座標 → { x 對應的中心線 x、v 往南的偏移 }（只適用 x>0 那一段） */
function bdLocal(wx,wz){ const dx=wx, dz=wz+12.8, s=dx*Math.cos(BD_TH)+dz*Math.sin(BD_TH), v=dx*Math.sin(BD_TH)-dz*Math.cos(BD_TH); return { x:s*Math.cos(BD_TH), v }; }
// 四維道（東西向、斜向）
const swZ=x=>-60.2+0.18*x;
// 室內空間放在遠離校園的 x=300，避免和戶外場景互相看到
const IX=300;
const LOTS=[];
export const MAP_BOUNDS = { x0: -275, x1: 235, z0: 52, z1: -241 };
/** 已經蓋好建築的舊預定地：不放看板、不顯示「預定地」，但照舊不長草、不種樹（建築底下才不會冒出草和樹） */
function clearArea(name,x,z,w,d){ LOTS.push({name,x,z,w,d,built:true}); }
function inLot(x,z){ for(const l of LOTS){ const dx=x-l.x, dz=z-l.z; if(Math.abs(dx)<l.w/2&&Math.abs(dz)<l.d/2) return l; } return null; }

// 四維道紅磚段的東西端點（行政大樓西側到環山一道）；超出的部分是一般灰色步道
const SIWEI={x0:-96, x1:66};
// 醉夢溪北岸的沿溪道路（依國土測繪中心電子地圖：社資中心 → 濟賢橋 → 四維網球場 → 田徑場南邊 → 渡賢橋）。x 要由小到大
const CREEK_ROAD=[[-200,-127.9],[-185,-129.7],[-115,-137],[-70,-145.6],[-20,-157.6],[22,-170.6],[45,-178],[68,-185],[86,-190.5],[100,-193.6]];
// 西側道路：接著沿溪道路，順著體育館外圍轉一個大彎，經過綜合院館、大勇樓西側，往北到指南路
const WEST_ROAD=[[100,-193.6],[112,-193.4],[123,-189],[131,-181],[138,-169],[143.5,-154],[148,-138],[152.5,-120],[158,-98],[165,-72],[172,-48],[175.4,-30],[176,-10],[176,15]];
// 四維道西段：行政大樓前的紅磚往西接這條柏油路，經過新聞館、大勇樓，到西側道路
const WEST_LANE=[[66,-48.3],[80,-47.5],[100,-47.1],[130,-47],[158,-47.2],[172,-48]];
// 側門直通濟賢橋的路（環山三道）
const SIDE_ROAD={x:-88,hw:2.7,z0:15.5};
// 兩座車行橋都從沿溪道路往正南過溪。z0 是橋北端，z1 是橋南端
const JIXIAN={x:-88,z0:-144.2,z1:-154.6}, DUXIAN={x:88,z0:-193.2,z1:-213};
// 指南溪（醉夢溪）中心線，由東往西流；景美溪由北往南流，兩條溪在棒球場南邊匯合，之後往西南轉，繞過教學區的山腳（走不到，只是遠景）
const RIV=[[-250,-126],[-185,-136],[-115,-143],[-70,-152],[-20,-164],[20,-183.5],[35,-190.5],[55,-198],[75,-203],[95,-207.5],[115,-215],[140,-226],[165,-238],[185,-249]];
const JINGMEI=[[238,170],[232,110],[226,62],[221,25],[215,-20],[212,-60],[210,-100],[212,-140],[217,-175],[216,-205],[209,-232],[199,-258],[206,-284],[228,-308],[264,-332],[306,-350],[354,-366],[424,-384],[520,-398]];
/** 點到沿溪道路中心線的距離 */
function creekRoadDist(x,z){ let best=1e9; for(let i=0;i<CREEK_ROAD.length-1;i++){ const [x0,z0]=CREEK_ROAD[i],[x1,z1]=CREEK_ROAD[i+1], dx=x1-x0, dz=z1-z0, t=Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/(dx*dx+dz*dz))); best=Math.min(best,Math.hypot(x-x0-dx*t,z-z0-dz*t)); } return best; }
/** 沿溪道路在某個 x 的 z（給南北向道路接上用） */
function creekRoadZ(x){ for(let i=0;i<CREEK_ROAD.length-1;i++){ const [x0,z0]=CREEK_ROAD[i],[x1,z1]=CREEK_ROAD[i+1]; if(x>=x0&&x<=x1) return z0+(z1-z0)*(x-x0)/(x1-x0); } return null; }

/** 點到折線的距離、沿線位置 s、在線的哪一側（往前走的左手邊是正） */
function onLine(pts,x,z){ let best=[1e9,0,0], s=0; for(let i=0;i+1<pts.length;i++){ const [x0,z0]=pts[i],[x1,z1]=pts[i+1], dx=x1-x0, dz=z1-z0, l=Math.hypot(dx,dz), t=Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/(l*l))), d=Math.hypot(x-x0-dx*t,z-z0-dz*t); if(d<best[0]) best=[d,s+l*t,Math.sign(dx*(z-z0)-dz*(x-x0))]; s+=l; } return best; }

export { BD_TH, CREEK_ROAD, DUXIAN, JINGMEI, JIXIAN, RIV, SIDE_ROAD, WEST_LANE, WEST_ROAD, onLine, IX, LOTS, SIWEI, alongBd, bdLocal, bdZ, clearArea, creekRoadDist, creekRoadZ, inLot, swZ };
