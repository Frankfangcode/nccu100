/**
 * 三張戶外地圖互相看得到：從一張望向另外兩張時，畫的是那兩張地圖真正的樣子（縮成一小份的遠看版）。
 *
 *   檔案       public/far/*.bin，由 npm run far 產生（scripts/far-bake.mjs）。說明在同資料夾的 README.md。
 *   什麼時候載 走進那張地圖才下載；快走到橋頭或公車站時先偷跑，過去就不用等。山下要等按了開始、畫面穩定之後才載。
 *   換上去     下載好之前先用原本的假背景。在畫面黑著的時候（轉場）換最好；已經在畫了，就把舊畫面疊在上面慢慢淡掉，不會閃。
 *   離開       另外兩張地圖的網格放掉，再進來重新解開（不用再下載）。山下的留著，因為相片會拍山下校園。
 * 下載失敗、瀏覽器太舊、網址加 ?far=0：都沿用原本的假背景，遊戲照常可以玩。
 */
import { MOBILE, camera, renderer, scene as campus } from '../../core/engine.js';
import * as ROOMS from '../../core/rooms.js';
import { late } from '../../core/late.js';
import { state } from '../../core/state.js';
import { POST } from '../../render/post.js';
import { PLACE, ROOMS as ROOM_OF, mapOf } from './placement.js';
import { UNIT, decode, join } from './format.js';
import { clearMesh, farGeometry, farMesh, night } from './mesh.js';
import { SWAP } from './swap.js';
import { createFarView } from './view.js';
import stamp from './stamp.json';

const ON = new URLSearchParams(location.search).get('far') !== '0';

async function fetchMap(map) {
  if (typeof DecompressionStream === 'undefined') throw new Error('瀏覽器不支援 DecompressionStream');
  const res = await fetch(`${import.meta.env.BASE_URL}far/${map}.bin?v=${stamp.from[map]}`); if (!res.ok) throw new Error(`遠看版下載失敗：${res.status}`);
  // 有些伺服器會自己標成 gzip，瀏覽器就先解開了；看開頭兩個位元組判斷
  const raw = new Uint8Array(await res.arrayBuffer()); return raw[0] === 31 && raw[1] === 139 ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : raw;
}
const sceneOf = viewer => (ROOM_OF[viewer] ? ROOMS.rooms[ROOM_OF[viewer]].scene : campus);
/** 一個網格放一張地圖；宿舍區看出去兩張都在同一邊，併成一個、只畫一次 */
const fill = (viewer, s) => { for (const m of s.meshes) if (!m.geometry.index) { const list = m.userData.far.map(k => ({ data: decode(s.files[k], viewer, { lite: MOBILE }), ...PLACE[viewer][k] })); m.geometry = farGeometry(list.length > 1 ? join(list) : list[0].data); } };
const HERE = { at: [0, 0, 0], turn: 0 };

/** 正在畫的時候換背景：把現在的畫面抄下來蓋在上面，再慢慢淡掉 */
function dissolve() {
  const c = renderer.domElement; if (!c.isConnected || state.busy || document.body.classList.contains('title')) return () => {};   // 轉場時畫面是黑的，鏡頭也還沒就位，直接換
  if (POST) POST.render(ROOMS.activeScene(), camera, state.time, false); else renderer.render(ROOMS.activeScene(), camera);   // 畫完馬上抄，晚一點就空了
  const v = document.createElement('canvas'), k = Math.min(1, 1280 / c.width); v.width = c.width * k; v.height = c.height * k; v.getContext('2d').drawImage(c, 0, 0, v.width, v.height); v.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;transition:opacity .7s linear'; v.setAttribute('aria-hidden', 'true'); c.after(v);
  return () => requestAnimationFrame(() => requestAnimationFrame(() => { v.style.opacity = 0; setTimeout(() => { v.width = v.height = 1; v.remove(); }, 800); }));
}

const view = createFarView({
  needs: Object.fromEntries(Object.entries(PLACE).map(([k, v]) => [k, Object.keys(v)])), fetchMap,
  make(viewer, files, live) {
    const scene = sceneOf(viewer), maps = Object.keys(files), meshes = (viewer === 'dorm' ? [maps] : maps.map(k => [k])).map(far => { const m = farMesh(far.join(' '), viewer === 'dorm' ? 'dorm' : 'day', far.length > 1 ? HERE : PLACE[viewer][far[0]], UNIT); m.userData.far = far; return m; }), s = { files, meshes };
    fill(viewer, s);   // 檔案壞掉會在這裡丟例外，場景還沒動
    let lift = () => {}; if (live) try { lift = dissolve(); } catch { /* 抄不到畫面就直接換 */ }
    scene.add(...meshes, ...(SWAP[viewer](scene, PLACE[viewer]) || []));
    // 宿舍區的日夜改的是那張地圖自己的天空顏色，窗要不要亮跟著它
    if (viewer === 'dorm') meshes[0].onBeforeRender = () => { const c = scene.background; if (c?.isColor) night.value = Math.min(1, Math.max(0, (0.32 - (c.r + c.g + c.b) / 3) / 0.27)); };
    lift(); return s;
  },
  refill: fill,
  release(viewer, s) { for (const m of s.meshes) (viewer === 'downhill' ? m.geometry.dispose() : clearMesh(m)); },   // 山下只放掉顯示卡那一份，要畫的時候會自動再送
  warn: (viewer, e) => console.warn(`[far] ${viewer} 的遠看版沒有載入，沿用原本的背景`, e),
});
export const show = view.show, farStats = () => ({ on: ON, ...view.stats() });

if (ON) {
  let started = false; view.enter('downhill', { wait: true });
  ROOMS.onEnterScene(id => { const now = mapOf(id); view.enter(now, { wait: now === 'downhill' && !started }); });
  // 按下開始後等三秒：角色、字型、第一批貼圖先載完
  document.getElementById('go')?.addEventListener('click', () => setTimeout(() => { started = true; if (view.here === 'downhill') view.show('downhill'); }, 3000), { once: true });
  // 快走到渡賢橋、或站在公車乘車處附近，先把山下的那一份抓好，過去就不用等
  const timer = setInterval(() => { const p = late.pos; if (!started || !p || view.here !== 'downhill') return; if ((p.z < -128 && Math.abs(p.x - 88) < 75) || Math.hypot(p.x - 32, p.z + 88) < 26) { clearInterval(timer); view.load('downhill').catch(() => {}); } }, 1500);
}
