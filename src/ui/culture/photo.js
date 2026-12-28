/**
 * 沖印室：把 3D 場景拍成一張小照片。先給一張空白相紙，畫好才像拍立得一樣慢慢顯影。
 *
 *   photo('場景代號#取景名', { label, w: 4, h: 3, tone, note })   立刻回傳一個元素，直接放進畫面就好
 *       寬 100%，高度照 w：h 撐開；自己給高度也可以，照片會裁滿。畫好加上 class「on」，拍不出來加「blank」
 *       label 報讀軟體唸的名字（不寫就用場景的 title）；tone: 'old' 微微泛黃；角落會標「示意」，拍今天的校園（campus@、base: 'campus'）不標，要改就寫 note
 *       clear: true 去背：透明的底，沒有相紙、暗角、顯影和「示意」。場景要寫 sky: 'none'、不要鋪地面
 *   photo('campus@x,y,z,看向x,y,z,視角', …)                        拍現在的山下校園。人在別張地圖也拍得到
 *   photoUrl('場景代號#取景名', { w = 480, h = 360, tone, clear })       同一張照片的圖檔網址（Promise），給拼圖當背景
 *       叫的時候開著的介面關掉了，還沒輪到的就不洗，Promise 會失敗；要自己決定就給 wanted: () => 還要不要
 *   shoot(場景, 鏡頭, { w, h, tone })                              拍一個已經蓋好的場景（時光相機的相片），回傳 canvas
 *
 * 場景怎麼寫：src/world/past/index.js 開頭。取景的視角是 4：3 畫面的上下角度，相片比較窄時左右看得到的範圍不變。
 *
 * 用遊戲原本的 renderer 畫到看不見的畫布，再搬回 2D canvas：
 *   - 排隊，一次一張；下載、蓋場景、畫、搬回來分在不同幀。看得到（或快要看得到）的才拍。
 *   - 同一個場景的照片接著拍，只蓋一次；閒下來一秒半就把場景和畫布全部放掉。
 *   - 輪到的時候元素已經不在畫面上，就跳過不蓋場景；之後又放回畫面會自動重新排隊。
 *   - 拍好的存成 JPEG，同一張不會重畫。
 *   - renderer 的狀態全部還原，正在顯示的 3D 畫面不受影響。拿不到 3D 就留著相紙加一句話。
 */
import './photo.css';
import * as THREE from 'three';
import { contextRecovery, renderer, scene as campus } from '../../core/engine.js';
import { player, shadowBlob } from '../../actors/player.js';
import { resetQualityMeasurement } from '../../render/post.js';
import { skyU } from '../../world/environment/sky.js';
import { getScene, makeLight, raise } from '../../world/past/index.js';
import { lensFov, photoRef, printSize } from './camera-fit.js';
import { currentSheet } from './shell.js';

const GL2 = renderer.capabilities.isWebGL2, LONG = 720, MOMENT = 1.4;   // LONG 長邊幾個像素；MOMENT 會動的東西停在第幾秒
const frame = () => new Promise(requestAnimationFrame);
/** 取景（相機 x,y,z、看向 x,y,z、視角）→ 鏡頭 */
export function viewCamera(v, aspect, near = 0.1) {
  const c = new THREE.PerspectiveCamera(lensFov(v[6] || 45, aspect), aspect, near, 1200); c.position.set(v[0], v[1], v[2]); c.lookAt(v[3], v[4], v[5]); c.updateMatrixWorld(); return c;
}

/* ---------- 畫布：場景 → rough（抗鋸齒）→ 調色、上下翻 → print → 2D canvas ---------- */
let rough = null, print = null, pbo = null; const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), wall = new THREE.Scene(), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; wall.add(quad);
/** 調色跟遊戲畫面的後製同一套數字（render/post.js 的 comp），少了柔光。readPixels 由下往上讀，所以先上下翻好 */
const grade = new THREE.ShaderMaterial({
  uniforms: { t: { value: null }, old: { value: 0 }, cut: { value: 0 } }, defines: GL2 ? {} : { ENCODED: 1 }, depthTest: false, depthWrite: false, toneMapped: false,
  vertexShader: 'varying vec2 vUv;void main(){vUv=vec2(uv.x,1.0-uv.y);gl_Position=vec4(position.xy,0.0,1.0);}',
  fragmentShader: `uniform sampler2D t;uniform float old,cut;varying vec2 vUv;
    void main(){
      vec4 s=texture2D(t,vUv); float a=mix(1.0,s.a,cut);
      vec3 c=s.rgb/max(a,.004);
      #ifdef ENCODED
      c=mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));
      #endif
      float l=dot(c,vec3(.2126,.7152,.0722));
      c=mix(vec3(l),c,1.14);
      c*=mix(vec3(.90,.96,1.08),vec3(1.05,1.0,.92),smoothstep(.03,.55,l));
      c=c/(1.0+c*.16)*1.04; c=pow(max(c,0.0),vec3(1.06));
      vec2 q=vUv-.5; c*=1.0-smoothstep(.3,.95,length(q))*.24*(1.0-cut);
      c=mix(c*12.92,1.055*pow(max(c,0.0),vec3(1.0/2.4))-.055,step(.0031308,c));
      float g=dot(c,vec3(.3,.59,.11));
      c=mix(c,mix(vec3(g),c,.5)*vec3(1.05,.97,.80)*.86+vec3(.12,.10,.07),old);
      gl_FragColor=vec4(clamp(c,0.0,1.0),a);
    }`,
});
function paper(w, h) {
  const k = GL2 ? 1 : 2, W = w * k, H = h * k;   // 沒有多重取樣就畫兩倍大再縮
  if (!rough) {
    rough = new THREE.WebGLRenderTarget(W, H, { samples: GL2 ? 4 : 0, stencilBuffer: GL2 }); rough.texture.encoding = THREE.sRGBEncoding; rough.texture.generateMipmaps = false; rough.texture.minFilter = rough.texture.magFilter = THREE.LinearFilter;
    if (!GL2) rough.isXRRenderTarget = true;     // WebGL1 沒有 sRGB 畫布：讓材質自己輸出 sRGB，暗部才不會一階一階的
    print = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }); print.texture.generateMipmaps = false;
  }
  if (rough.width !== W || rough.height !== H) { rough.setSize(W, H); print.setSize(w, h); }
}
function cleanUp() { rough?.dispose(); print?.dispose(); if (pbo) renderer.getContext().deleteBuffer(pbo); rough = print = pbo = null; }

/** 畫一次，前後的狀態一樣 */
function expose(scene, camera, tone, clear = false, weather = false) {
  const names = scene.children.flatMap(o => o.children.filter(c => c.isSprite && c.visible)), glass = renderer.getClearAlpha();   // 頭上的名牌和對話泡泡不要拍進去
  const map = renderer.shadowMap, was = [renderer.getRenderTarget(), renderer.getActiveCubeFace(), renderer.getActiveMipmapLevel()], turn = map.needsUpdate, gloom = skyU.gloom.value;
  try {
    names.forEach(o => { o.visible = false; }); if (clear) renderer.setClearAlpha(0); if (!weather) skyU.gloom.value = 0; map.needsUpdate = true; renderer.setRenderTarget(rough); renderer.render(scene, camera);
    grade.uniforms.t.value = rough.texture; grade.uniforms.old.value = tone === 'old' ? 1 : 0; grade.uniforms.cut.value = clear ? 1 : 0; quad.material = grade; renderer.setRenderTarget(print); renderer.render(wall, eye);
  } finally { map.needsUpdate = turn; skyU.gloom.value = gloom; names.forEach(o => { o.visible = true; }); renderer.setClearAlpha(glass); renderer.setRenderTarget(...was); }
}
/** 搬回主記憶體。WebGL2 先請顯示卡抄好再去拿，不會讓畫面停住等 */
async function collect(w, h) {
  const bytes = new Uint8ClampedArray(w * h * 4), gl = renderer.getContext();
  if (!GL2) renderer.readRenderTargetPixels(print, 0, 0, w, h, bytes);
  else {
    const was = renderer.getRenderTarget(); renderer.setRenderTarget(print); pbo ||= gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes.length, gl.STREAM_READ);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); renderer.setRenderTarget(was);
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (let i = 0; i < 90; i++) { await frame(); if (contextRecovery.lost) break; const s = gl.clientWaitSync(sync, 0, 0); if (s === gl.ALREADY_SIGNALED || s === gl.CONDITION_SATISFIED || s === gl.WAIT_FAILED) break; }
    gl.deleteSync(sync); if (contextRecovery.lost || !pbo) throw new Error('3D 畫面中斷'); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, bytes); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  }
  return new ImageData(bytes, w, h);
}
const sizeOf = (w, h, long = LONG) => printSize(w, h, long);
const put = (canvas, image) => { canvas.width = image.width; canvas.height = image.height; canvas.getContext('2d').putImageData(image, 0, 0); return canvas; };

/* ---------- 場景 ---------- */
/** 把東西借放進某個場景拍一張：原本的燈、天空、主角、雨先藏起來，換成固定的晴天。燈的盞數一樣，材質不用重新編譯 */
function borrowed(home, group, light, alone, draw) {
  const hide = o => o.isLight || o.isLineSegments || o.isSprite || o === player || o === shadowBlob || o.renderOrder === -1 && o.material?.uniforms?.gloom || /^culture-(?!prop-)/.test(o.name) || (alone && o.children.some(c => c.isSprite));   // culture-：任務的金色光圈、足跡、藍色「！」，道具（culture-prop-）留著。頭上有名牌的就是路人
  const off = home.children.filter(o => o.visible && hide(o)), fog = home.fog; off.forEach(o => { o.visible = false; }); home.fog = light.fog; home.add(...light.list); if (group) home.add(group);
  try { draw(home); } finally { home.remove(...light.list); if (group) group.removeFromParent(); home.fog = fog; off.forEach(o => { o.visible = true; }); }
}
/** 打開一個拍照的地方：campus，或場景代號 */
async function openPlace(id) {
  if (id !== 'campus') { const def = await getScene(id); await frame(); const rough = raise(def); await frame(); const stage = rough.finish(); if (def.base !== 'campus') return { id, def, stage, draw: (camera, job) => expose(stage.scene, camera, job.tone, job.clear), close: () => stage.dispose() }; return { ...campusPlace(id, stage), def }; }
  return campusPlace(id, null);
}
function campusPlace(id, stage) {
  const { bounds = 30, center } = stage?.def || {}, light = makeLight('day', [0, 0, 0], bounds), way = new THREE.Vector3();
  return {
    id, stage, near: 0.05, close() { light.dispose(); stage?.dispose(); },
    draw(camera, job) {   // 影子只算場景寫的那一塊，沒寫就是鏡頭前面
      const { sun, list } = light; camera.getWorldDirection(way).setY(0).normalize().multiplyScalar(22).add(camera.position); const y = camera.position.y - 2, from = sun.position.clone().sub(sun.target.position);
      sun.target.position.set(center?.[0] ?? way.x, y, center?.[1] ?? way.z); sun.position.copy(sun.target.position).add(from); if (list[3]) list[3].visible = true; borrowed(campus, stage?.group, light, !!stage?.def.alone, home => expose(home, camera, job.tone));
    },
  };
}

/* ---------- 排隊 ---------- */
const queue = [], book = new Map(), SKIP = new Error('沒有人要這張了'), wanted = job => job.wants.some(ask => ask()); let place = null, doing = null, busy = false, idle = 0;   // book：照片 → { url, title }；place：現在開著的場景；doing：正在拍的那一張
function closePlace() { try { place?.close(); } finally { place = null; } }
async function work() {
  if (busy) return; busy = true; clearTimeout(idle);
  while (queue.length) {
    const [job] = queue.splice(Math.max(0, queue.findIndex(j => j.id === place?.id)), 1); if (!wanted(job)) { job.fail(SKIP); continue; } doing = job;
    try {
      if (contextRecovery.lost) throw new Error('3D 畫面中斷'); await frame();
      if (place?.id !== job.id) { closePlace(); place = await openPlace(job.id); await frame(); } if (!wanted(job)) throw SKIP;
      const { stage, def } = place, v = job.view || def?.views?.[job.name]; if (!v) throw new Error(`${job.id} 沒有 ${job.name} 這個取景`);
      const [W, H] = sizeOf(job.w, job.h); paper(W, H); if (stage?.look) { stage.look(job.name); stage.sun.shadow.needsUpdate = true; } stage?.update?.(MOMENT, 1 / 60); place.draw(viewCamera(v, job.w / job.h, place.near), job); resetQualityMeasurement();
      const image = await collect(W, H); job.done({ image, title: def?.title || '政大校園', today: def?.base === 'campus' && !def.staged?.includes(job.name) });
    } catch (error) { if (error !== SKIP) console.warn('[culture] 照片', job.ref, error); job.fail(error); }
    doing = null; await frame();
  }
  busy = false; idle = setTimeout(() => { if (!busy) { closePlace(); cleanUp(); } }, 1500);
}
/** 拿到一張照片：{ image?, url, title }。同一張只拍一次。ask：輪到的時候還要不要；好幾個地方要同一張，有一個還要就拍 */
function develop(ref, w, h, tone, clear, ask = () => true) {
  const [W, H] = sizeOf(w, h), key = `${ref} ${W}×${H} ${tone || ''}${clear ? ' clear' : ''}`; if (book.has(key)) { [doing, ...queue].find(j => j?.key === key)?.wants.push(ask); return book.get(key); }
  const shot = new Promise((done, fail) => { queue.push({ key, wants: [ask], ref, w, h, tone, clear, done, fail, ...photoRef(ref) }); work(); }).then(async ({ image, title, today }) => {
    const c = put(document.createElement('canvas'), image), blob = await new Promise(ok => c.toBlob(ok, clear ? 'image/png' : 'image/jpeg', 0.93)); c.width = c.height = 0;   // Safari 的畫布總量有上限，用完馬上縮
    const got = { url: URL.createObjectURL(blob), title, today }; setTimeout(() => book.set(key, Promise.resolve(got)), 0); return { ...got, image };
  });
  book.set(key, shot); shot.catch(() => book.delete(key)); return shot;
}

/* ---------- 給別人用的 ---------- */
let seen = null;
/** 快要出現在畫面上才開始洗 */
function whenSeen(node, fn) {
  if (typeof IntersectionObserver !== 'function') { fn(); return; }
  seen ||= new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting) { seen.unobserve(e.target); const go = e.target.wash; delete e.target.wash; go?.(); } }, { rootMargin: '160px' });
  node.wash = fn; seen.observe(node);
}
export function photo(ref, { label = '', w = 4, h = 3, tone = '', clear = false, note } = {}) {
  const node = document.createElement('div'), canvas = document.createElement('canvas'); node.className = `cu-pic cu-photo${tone ? ` ${tone}` : ''}${clear ? ' clear' : ''}`; node.style.setProperty('--ratio', `${w}/${h}`); node.dataset.photo = ref;
  node.setAttribute('role', 'img'); node.setAttribute('aria-label', label || '照片'); canvas.width = canvas.height = 1; node.append(canvas);
  if (note ?? !(clear || String(ref).startsWith('campus@'))) { const n = document.createElement('small'); n.textContent = '示意'; n.setAttribute('aria-hidden', 'true'); node.append(n); }
  const wash = async () => {
    try {
      const got = await develop(ref, w, h, tone, clear, () => !seen || node.isConnected); if (!label) node.setAttribute('aria-label', got.title); if (got.today && note === undefined) node.querySelector('small')?.remove();
      if (got.image) put(canvas, got.image); else { const i = new Image(); i.src = got.url; await i.decode(); canvas.width = i.naturalWidth; canvas.height = i.naturalHeight; canvas.getContext('2d').drawImage(i, 0, 0); node.classList.add('again'); }
      node.classList.add('on');
    } catch (error) {
      if (error === SKIP) { whenSeen(node, wash); return; }   // 介面關掉了。手帳會留著元素，下次放回畫面再洗
      const n = document.createElement('em'); n.textContent = '這張還沒洗出來'; node.append(n); node.classList.add('blank');
    }
  };
  whenSeen(node, wash); return node;
}
export async function photoUrl(ref, { w = 480, h = 360, tone = '', clear = false, wanted: ask } = {}) {
  const sheet = currentSheet(); return (await develop(ref, w, h, tone, clear, ask || (() => !sheet || sheet.live))).url;
}
/** long 長邊幾個像素；weather 照現在的天氣拍（自拍用）。直接拍一個已經在記憶體裡的場景。回傳 canvas；拍不出來就丟例外 */
export async function shoot(scene, camera, { w = 4, h = 3, tone = '', long, weather = false } = {}) {
  while (busy) await frame(); busy = true; clearTimeout(idle);
  try { const [W, H] = sizeOf(w, h, long); paper(W, H); expose(scene, camera, tone, false, weather); return put(document.createElement('canvas'), await collect(W, H)); }
  finally { busy = false; if (queue.length) work(); else idle = setTimeout(() => { if (!busy) { closePlace(); cleanUp(); } }, 1500); }
}
/** 測試和量測用：現在佔了什麼 */
export const labStats = () => ({ open: place?.id || null, waiting: queue.length, busy, paper: !!rough, kept: book.size });
