/**
 * 右上角的小地圖。底圖是空拍圖的縮小版（四張地圖都有，進到那張地圖才下載），上下拉回正上方看的比例，走多遠看起來就是多遠。
 * 主角、任務目標、紅旗畫在上面；目標太遠就貼在圓圈邊緣指方向。
 *
 * 省電：站著不動、鏡頭沒轉、目標沒變的時候完全不重畫；要畫的時候只有一次 drawImage 加幾個小圖形，不配置新物件。
 * 圖還沒來、或載不到：山上用地圖自己的簡圖，山下畫草地加附近的房子（plain.js 的簡單版），不會空白。
 */
import { world } from '../../world/registry.js';
import SHOTS from './shots.json';
import { GOLD, INK, PAPER, RED } from './draw.js';
import { crop, pinOn, toAngle } from './project.js';

const RADIUS = 36, TAU = Math.PI * 2, KEYS = Object.keys(SHOTS), AGAIN = 30000;   // 半徑幾公尺；載不到的話過多久再試（毫秒）
export const mapFile = file => `${import.meta.env?.BASE_URL ?? './'}maps/${file}`;
const shotOf = room => { for (const k of KEYS) if (SHOTS[k].room === room) return SHOTS[k]; return null; };

const pics = new Map();   // 圖檔 → { img, ok, until }
/** 這張地圖的縮小圖；沒好就回 null，載失敗過一陣子再試 */
function picture(file) {
  let p = pics.get(file); if (p?.ok) return p.img; if (p && performance.now() < p.until) return null;
  p = { img: new Image(), ok: false, until: Infinity }; pics.set(file, p); p.img.onload = () => { p.ok = true; }; p.img.onerror = () => { p.until = performance.now() + AGAIN; }; p.img.src = mapFile(file); return null;
}
const pinA = {}, pinB = {}, box = { fan: null, g: null }, was = new Float64Array(12), now = new Float64Array(12);
export const miniStats = { paints: 0, skips: 0, picture: false };

/**
 * 有變才畫，畫了回傳 true。
 * @param {CanvasRenderingContext2D} g 正方形的畫布
 * @param {{room:string|null, x:number, z:number, yaw:number, face:number, quest:object|null, own:object|null, area:Function|null, wait?:boolean}} o
 *   yaw 是鏡頭、face 是主角朝哪邊；quest、own 是任務和自己選的地方（這張地圖上的位置）；area 是地圖自己的簡圖（room 的 miniMap）；wait 是還在開始畫面，先不下載圖
 * @returns {boolean|null} null 表示這個房間沒有小地圖（真正的室內）
 */
export function drawMiniMap(g, o) {
  const shot = shotOf(o.room), mini = shot?.mini; if (!shot && !o.area) return null;
  const pic = mini && !o.wait && picture(mini.file), size = g.canvas.width;
  now[0] = Math.round(o.x * 20); now[1] = Math.round(o.z * 20); now[2] = Math.round(o.yaw * 60); now[3] = Math.round(o.face * 40); now[4] = o.quest ? o.quest.x : 1e6; now[5] = o.quest ? o.quest.z : 0; now[6] = o.own ? o.own.x : 1e6; now[7] = o.own ? o.own.z : 0; now[8] = pic ? 1 : 0; now[9] = shot ? KEYS.findIndex(k => SHOTS[k] === shot) : -1; now[10] = size; now[11] = o.dirty ? 1 : 0;
  let same = !o.dirty; for (let k = 0; same && k < now.length; k++) same = now[k] === was[k]; if (same) { miniStats.skips++; return false; } was.set(now); miniStats.paints++; miniStats.picture = !!pic;
  const mid = size / 2, m = mini || SHOTS.campus.mini;
  g.save(); g.clearRect(0, 0, size, size); g.beginPath(); g.arc(mid, mid, mid, 0, TAU); g.clip(); g.fillStyle = '#93b957'; g.fillRect(0, 0, size, size);
  if (pic) { const [x, y, w, h] = crop(mini, o.x, o.z, RADIUS); g.imageSmoothingQuality = 'medium'; g.drawImage(pic, x, y, w, h, 0, 0, size, size); }
  else if (o.area) { const a = o.area(), k = a.k; g.drawImage(a.canvas, (a.x1 - o.x - RADIUS) * k, (a.z1 - o.z - RADIUS) * k, 2 * RADIUS * k, 2 * RADIUS * k, 0, 0, size, size); }
  else if (!o.room) blocks(g, o, mid / RADIUS, mid);
  // 鏡頭朝哪邊的扇形、主角
  if (!box.fan || box.g !== g) { box.g = g; box.fan = g.createRadialGradient(0, 0, 0, 0, 0, mid * 0.84); box.fan.addColorStop(0, 'rgba(45,111,255,.5)'); box.fan.addColorStop(1, 'rgba(45,111,255,0)'); }
  g.translate(mid, mid); g.save(); g.rotate(toAngle(m, -Math.sin(o.yaw), -Math.cos(o.yaw))); g.fillStyle = box.fan; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, mid * 0.84, -0.6, 0.6); g.closePath(); g.fill(); g.restore();
  // 兩個指同一個方向時只留自己選的那一個，不要疊成一團
  const a = o.quest && pinOn(m, o, o.quest, RADIUS, mid - 32, pinA), b = o.own && pinOn(m, o, o.own, RADIUS, mid - 32, pinB);
  if (a && !(b && Math.hypot(a.x - b.x, a.y - b.y) < 34)) mark(g, a, GOLD); if (b) mark(g, b, RED);
  g.lineWidth = 9; g.strokeStyle = PAPER; g.beginPath(); g.arc(0, 0, mid - 4, 0, TAU); g.stroke();
  g.rotate(toAngle(m, Math.sin(o.face), Math.cos(o.face)) + Math.PI / 2); g.fillStyle = '#ff6a57'; g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, -20); g.lineTo(14, 14); g.lineTo(0, 6); g.lineTo(-14, 14); g.closePath(); g.stroke(); g.fill();
  g.restore(); return true;
}
/** 金色是任務、紅色是旗子。圓圈外的貼在邊緣，尖角朝外；旗子是方的、任務是圓的，不用只靠顏色分 */
function mark(g, p, color) {
  g.save(); g.translate(p.x, p.y); g.scale(1.15, 1.15); g.lineJoin = 'round'; g.strokeStyle = INK; g.fillStyle = color; g.lineWidth = 5;
  if (p.out) { g.rotate(p.angle); g.beginPath(); g.moveTo(24, 0); g.lineTo(11, -11); g.lineTo(11, 11); g.closePath(); g.stroke(); g.fill(); g.rotate(-p.angle); }
  if (color === RED) { g.fillRect(-13, -15, 26, 26); g.strokeRect(-13, -15, 26, 26); g.fillRect(-13, -15, 26, 26); g.fillStyle = '#fff'; g.fillRect(-6, -11, 3.4, 19); g.beginPath(); g.moveTo(-3, -11); g.lineTo(9, -5.5); g.lineTo(-3, 0); g.fill(); }
  else { g.beginPath(); g.arc(0, 0, 13.5, 0, TAU); g.stroke(); g.fill(); g.fillStyle = INK; g.fillRect(-2.6, -8.5, 5.2, 10.5); g.fillRect(-2.6, 4, 5.2, 4.8); }
  g.restore();
}
/** 圖還沒來：附近的房子一塊一塊畫出來，知道自己在哪裡就好 */
function blocks(g, me, k, mid) {
  g.lineWidth = 3; g.strokeStyle = INK; g.fillStyle = '#f1e8d2';
  for (const b of world.mapShapes) if (Number.isFinite(b.x) && Math.abs(b.x - me.x) < RADIUS + b.w / 2 && Math.abs(b.z - me.z) < RADIUS + b.d / 2) { const x = mid + (me.x - b.x - b.w / 2) * k, y = mid + (me.z - b.z - b.d / 2) * k; g.fillRect(x, y, b.w * k, b.d * k); g.strokeRect(x, y, b.w * k, b.d * k); }
}
