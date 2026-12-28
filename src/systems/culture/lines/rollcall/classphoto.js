/**
 * 玩法：全班大合照。六位動物同學加上玩家（穿現在的造型），倒數三二一，印成一張可以存下來的照片。
 * 主角只搬模型、不搬真正的位置，關掉之後主迴圈會自己放回去。
 */
import './idphoto.css';
import './classphoto.css';
import * as THREE from 'three';
import { state } from '../../../../core/state.js';
import { camera } from '../../../../core/engine.js';
import { player, shadowBlob } from '../../../../actors/player.js';
import * as ROOMS from '../../../../core/rooms.js';
import { NPCS } from '../../../../actors/npc.js';
import { button, calm, el, openSheet, sfx } from '../../../../ui/culture/shell.js';
import { shoot } from '../../../../ui/culture/photo.js';
import { beasts, CLASS } from './beasts.js';
import { album } from './card.js';

const RAD = Math.PI / 180, RATIO = 1.5, hook = (n, kind) => { n.dataset.cu = kind; return n; };
export function openClassPhoto(spec) {
  const sheet = openSheet({ name: spec.id, title: spec.title, className: 'idp clp', see: true }), { root, main, foot } = sheet, beast = beasts.class, timers = new Set(); let raf = 0;
  const near = NPCS.filter(n => !n.room && n.g.visible && Math.hypot(n.g.position.x - CLASS.x, n.g.position.z - CLASS.z) < 12), before = { view: state.viewCam ?? null, zoom: camera.zoom, yaw: player.rotation.y, blob: shadowBlob.visible, hero: player.visible };
  const v = CLASS.view, face = Math.atan2(v[0] - CLASS.x, v[2] - CLASS.z), cam = state.viewCam = [...v]; near.forEach(n => { n.g.visible = false; }); player.visible = true; shadowBlob.visible = false; document.body.classList.add('cu-camera'); beast.set('photo');
  const stand = () => { player.position.set(CLASS.x, 0, CLASS.z + .1); player.rotation.y = face; }; stand();
  sheet.onClose(() => { cancelAnimationFrame(raf); timers.forEach(clearTimeout); watcher.disconnect(); document.body.classList.remove('cu-camera'); near.forEach(n => { n.g.visible = true; }); player.rotation.y = before.yaw; player.visible = before.hero; shadowBlob.visible = before.blob; state.viewCam = before.view; camera.zoom = before.zoom; camera.clearViewOffset(); beast.set('free'); });
  const after = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); }, rest = ms => new Promise(done => after(ms, done));

  const frame = el('div', 'idp-frame'), tip = el('div', 'idp-tip', '往中間站一點'), name = el('div', 'idp-who'); name.append(el('small', '', '小冊的相機'), el('b', '', '全班大合照')); frame.append(el('i', 'idp-corners'), tip); main.append(el('div', 'idp-touch'), frame); root.querySelector('.cu-words').replaceChildren(name); tip.setAttribute('role', 'status');
  let box = [0, 0, 1, 1];
  function place() {
    const b = main.getBoundingClientRect(), W = innerWidth, H = innerHeight, room = Math.max(120, b.height - 50), w = Math.min(b.width - 24, room * RATIO, 860), h = w / RATIO, cx = b.left + b.width / 2, cy = b.top + room / 2;
    box = [cx - w / 2, cy - h / 2, w, h]; frame.style.cssText = `left:${box[0]}px;top:${box[1]}px;width:${w}px;height:${h}px`;
    const far = Math.hypot(v[0] - v[3], v[1] - v[4], v[2] - v[5]), px = H / 2 / Math.tan(camera.fov * RAD / 2) / far; camera.zoom = Math.min(w / (5.35 * px), h / (3.15 * px)); camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
  }
  const watcher = new ResizeObserver(place); place(); watcher.observe(main);
  const loop = ms => { raf = requestAnimationFrame(loop); beast.step(ms / 1000); stand(); for (let i = 0; i < 6; i++) cam[i] = v[i]; }; raf = requestAnimationFrame(loop);

  async function take() {
    const c = camera.clone(); c.clearViewOffset(); c.fov = Math.atan(Math.tan(camera.fov * RAD / 2) * box[3] / innerHeight / camera.zoom) * 2 / RAD; c.zoom = 1; c.aspect = RATIO; c.updateProjectionMatrix(); c.updateMatrixWorld(); return shoot(ROOMS.activeScene(), c, { w: RATIO, h: 1 });
  }
  /** 印成有白邊的相片：下面寫班級和日期 */
  function print(pic) {
    const W = 1200, m = 44, w = W - m * 2, h = Math.round(w / RATIO), c = document.createElement('canvas'); c.width = W; c.height = h + m + 128; const x = c.getContext('2d'), F = '"M PLUS Rounded 1c","Noto Sans TC",sans-serif'; x.fillStyle = '#fffdf6'; x.fillRect(0, 0, W, c.height); x.imageSmoothingQuality = 'high'; if (pic) x.drawImage(pic, m, m, w, h); else { x.fillStyle = '#dfe2e8'; x.fillRect(m, m, w, h); }
    x.fillStyle = '#2a2c4a'; x.textBaseline = 'middle'; x.font = `900 42px ${F}`; x.fillText('政大的動物學生大盤點', m, h + m + 50); x.font = `700 25px ${F}`; x.fillStyle = '#545775'; x.fillText('全班大合照　應到 6 位　實到 6 位', m, h + m + 94);
    const d = new Date(), date = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`; x.textAlign = 'right'; x.font = `900 28px ${F}`; x.fillStyle = '#c9762e'; x.fillText(date, W - m, h + m + 72); return c;
  }
  const button3 = hook(el('button', 'idp-shutter'), 'next'); button3.type = 'button'; button3.setAttribute('aria-label', '開始倒數');
  const stage = (p, ...nodes) => { root.dataset.phase = p; foot.replaceChildren(...nodes); };
  button3.addEventListener('click', async () => {
    button3.disabled = true; stage('count', button3); const big = el('b', 'clp-count'); frame.append(big);
    for (const [n, say] of [['3', '看這邊！'], ['2', '藍鵲，排好！'], ['1', '黑冠麻鷺……這邊！']]) { big.textContent = n; tip.textContent = say; big.classList.remove('pop'); void big.offsetWidth; big.classList.add('pop'); sfx('blip'); await rest(calm() ? 200 : 850); if (!sheet.live) return; }
    big.remove(); let pic = null; try { pic = await take(); } catch (error) { console.warn('[culture] 大合照', error); } if (!sheet.live) return; const flash = el('i', 'idp-flash'); frame.append(flash); sfx('grab'); await rest(380); show(print(pic));
  });
  function show(canvas) {
    const fig = el('figure', 'clp-print'), url = canvas.toDataURL('image/jpeg', .9), img = new Image(); img.src = url; img.alt = '全班大合照：六位動物同學和你，黑冠麻鷺看著旁邊'; fig.append(img); const desk = el('div', 'idp-desk'); desk.append(fig); main.append(desk); sfx('chime');
    const small = document.createElement('canvas'); small.width = 600; small.height = Math.round(600 * canvas.height / canvas.width); small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height); album.set('class', small.toDataURL('image/jpeg', .82));
    const save = hook(button('存照片', () => keep(canvas, save), 'plain'), 'save'), next = hook(button('收進手帳', () => sheet.finish({}), 'gold'), 'next'); stage('done', save, next); next.focus({ preventScroll: true });
  }
  stage('aim', button3); button3.focus({ preventScroll: true }); return sheet.result;
}
/** 手機用系統的分享視窗（可以存到相簿），其他的直接下載 */
export function keep(canvas, node) {
  canvas.toBlob(async blob => {
    const name = '政大的動物學生大盤點_全班大合照.jpg', file = new File([blob], name, { type: 'image/jpeg' });
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch { /* 玩家取消 */ } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); if (node) node.textContent = '已經存好了';
  }, 'image/jpeg', .92);
}
