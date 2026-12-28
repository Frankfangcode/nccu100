/**
 * 玩法：拿自己的手機幫動物拍證件照。
 *
 *   對準（拖曳轉、滑桿或滾輪拉近）→ 等牠看鏡頭 → 按快門 → 照片印成學生證 → 牠說故事 → 翻到背面看介紹 → 名冊蓋章
 *
 * 沒有失敗：沒進框就說還差什麼，時機不對會拍出一張好笑的廢片，再拍就好。「幫我對準」會把框移好。
 * 內容：spec.who 是哪一位、wait／now／bad 三句提示；牠怎麼擺姿勢在 beasts.js；台詞和介紹在 facts.json。
 */
import './idphoto.css';
import * as THREE from 'three';
import { state } from '../../../../core/state.js';
import { camera } from '../../../../core/engine.js';
import { player, shadowBlob } from '../../../../actors/player.js';
import * as ROOMS from '../../../../core/rooms.js';
import { NPCS } from '../../../../actors/npc.js';
import { button, calm, el, openSheet, sfx } from '../../../../ui/culture/shell.js';
import { shoot } from '../../../../ui/culture/photo.js';
import { skyClock } from '../../../../world/buildings/uphill-campus/map.js';
import { beasts, dusk } from './beasts.js';
import { FACTS, album, enrolled, rollBook, studentCard } from './card.js';

const RAD = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hook = (n, kind) => { n.dataset.cu = kind; return n; };
const got = () => enrolled(state.flags);
/** 看鏡頭最近、最遠放大幾倍；手動轉的範圍（度） */
const TURN = [34, 24];

export function openIdPhoto(spec) {
  const id = spec.who, beast = beasts[id], fact = FACTS[id];
  const sheet = openSheet({ name: spec.id, title: spec.title, className: 'idp', see: true }), { root, main, foot } = sheet, calmly = calm();

  /* ---------- 收起不該入鏡的東西；關閉時全部還原 ---------- */
  const before = { view: state.viewCam ?? null, zoom: camera.zoom, seen: [player, shadowBlob].map(o => [o, o.visible]), sky: beast.room === 'uphill-campus' ? skyClock.mode : '' }, timers = new Set(); let raf = 0;
  const people = NPCS.filter(n => (n.room || null) === (state.room || null) && n.g.visible && Math.hypot(n.g.position.x - beast.x, n.g.position.z - beast.z) < 5); people.forEach(n => { n.g.visible = false; });   // 站在旁邊的人先讓開，不要拍進證件照
  before.seen.forEach(([o]) => { o.visible = false; }); const cam = state.viewCam = [camera.position.x, camera.position.y, camera.position.z, 0, 0, 0]; document.body.classList.add('cu-camera');
  if (id === 'muntjac' && !dusk()) skyClock.setMode('dusk', state.time);   // 牠黃昏才出來：等到天色暗下來。拍完就留在黃昏，玩家可以自己按「天色」換回來
  beast.set('photo');
  sheet.onClose(() => { cancelAnimationFrame(raf); timers.forEach(clearTimeout); watcher.disconnect(); document.body.classList.remove('cu-camera'); before.seen.forEach(([o, v]) => { o.visible = v; }); people.forEach(n => { n.g.visible = true; }); state.viewCam = before.view; camera.zoom = before.zoom; camera.clearViewOffset(); beast.talking = 0; beast.set('free'); });
  const after = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); fn(); }, calmly ? Math.min(ms, 60) : ms); timers.add(t); }, rest = ms => new Promise(done => after(ms, done));

  /* ---------- 畫面：手機的相機 ---------- */
  const frame = el('div', 'idp-frame'), mark = el('i', 'idp-corners'), tip = el('div', 'idp-tip'), name = el('div', 'idp-who'); name.append(el('small', '', '證件照'), el('b', '', fact.name)); tip.setAttribute('role', 'status'); tip.setAttribute('aria-live', 'polite');
  frame.append(mark, el('i', 'idp-guide'), tip); main.append(el('div', 'idp-touch'), frame); root.querySelector('.cu-words').replaceChildren(name);
  const slider = hook(el('input', 'idp-zoom'), 'zoom'); slider.type = 'range'; slider.min = 0; slider.max = 100; slider.setAttribute('aria-label', '拉近、拉遠');
  const shutter = hook(el('button', 'idp-shutter'), 'next'); shutter.type = 'button'; shutter.setAttribute('aria-label', '按快門');
  const help = hook(button('幫我對準', () => snap(), 'plain idp-help'), 'aim'), count = el('span', 'idp-count'); count.append(el('small', '', '名冊'), el('b', '', `${got().length}／6`));
  const zoomRow = el('div', 'idp-zoomrow'); zoomRow.append(el('span', '', '－'), slider, el('span', '', '＋'));
  const pad = el('div', 'idp-pad'); pad.append(help, shutter, count); main.append(zoomRow);

  let phase = ''; const stage = (p, ...nodes) => { phase = root.dataset.phase = p; foot.replaceChildren(...nodes); };
  /* ---------- 鏡頭 ---------- */
  const aim = { yaw: 0, pitch: 0, k: 1 }, now = { yaw: 0, pitch: 0, k: 1 }, best = { yaw: 0, pitch: 0, k: 1 }, at = beast.view, right = new THREE.Vector3(), v = new THREE.Vector3(); let W = 1, H = 1, box = [0, 0, 1, 1], most = 8;
  const dir = (p, out) => out.set(Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), -Math.cos(p.yaw) * Math.cos(p.pitch));
  /** 對準時的方向和倍率：牠的外框剛好佔滿取景框的八成 */
  function solve() {
    const [x, y, z, w, h] = beast.frame(), dx = x - at[0], dy = y - at[1], dz = z - at[2], flat = Math.hypot(dx, dz), far = Math.hypot(flat, dy); best.yaw = Math.atan2(dx, -dz); best.pitch = Math.atan2(dy, flat);
    const t = Math.tan(camera.fov * RAD / 2), px = H / 2 / t / far; best.k = clamp(Math.min(box[3] * .8 / (h * px), box[2] * .84 / (w * px)), 1, 14); most = Math.max(2, best.k * 1.7);
  }
  function place() {
    const b = main.getBoundingClientRect(); W = innerWidth; H = innerHeight; const room = Math.max(120, b.height - 46), h = Math.min(room, (b.width - 32) / .78, 620), w = h * .78, cx = b.left + b.width / 2, cy = b.top + room / 2;
    box = [cx - w / 2, cy - h / 2, w, h]; frame.style.cssText = `left:${box[0].toFixed(1)}px;top:${box[1].toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px`; solve();
  }
  const zoomOf = s => most ** (s / 100), sliderOf = k => Math.log(k) / Math.log(most) * 100;
  function look(sx = 0, sy = 0) {
    dir({ yaw: now.yaw + sx, pitch: now.pitch + sy }, v); for (let i = 0; i < 3; i++) { cam[i] = at[i]; cam[i + 3] = at[i] + v.getComponent(i) * 10; }
    camera.zoom = now.k; const cx = box[0] + box[2] / 2, cy = box[1] + box[3] / 2; camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
  }
  const watcher = new ResizeObserver(() => { const s = best.k; place(); aim.k *= best.k / s; now.k = aim.k; look(); }); place(); watcher.observe(main);
  // 剛舉起手機：偏一點、離遠一點，才有東西可以對
  Object.assign(aim, { yaw: best.yaw + .16 / Math.sqrt(best.k), pitch: best.pitch - .03, k: Math.max(1, best.k * .52) }); Object.assign(now, aim); slider.value = sliderOf(aim.k); look();
  const snap = () => { Object.assign(aim, { yaw: best.yaw, pitch: best.pitch, k: best.k }); slider.value = sliderOf(aim.k); sfx('select'); };

  /* ---------- 進框了沒 ---------- */
  function judge() {
    right.set(Math.cos(now.yaw), 0, Math.sin(now.yaw)); const pts = beast.box(right).map(p => { v.set(...p).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const slack = box[2] * .07, inX = x0 > box[0] - slack && x1 < box[0] + box[2] + slack, inY = y0 > box[1] - slack && y1 < box[1] + box[3] + slack, size = Math.max((x1 - x0) / box[2], (y1 - y0) / box[3]);
    if (size > 1.14) return ['太近了，拉遠一點', false]; if (!inX || !inY) return [x1 < box[0] + box[2] * .2 || x0 < box[0] - slack ? '再往左一點' : x0 > box[0] + box[2] * .8 || x1 > box[0] + box[2] + slack ? '再往右一點' : y0 < box[1] - slack ? '再往上一點' : '再往下一點', false];
    return size < .5 ? ['有點遠，拉近一點', false] : [beast.good ? spec.now : spec.wait, true];
  }
  let framed = false, shown = '';
  function loop(ms) {
    raf = requestAnimationFrame(loop); const t = ms / 1000; beast.step(t); if (phase !== 'aim') return;
    const k = calmly ? 1 : .16; for (const p of ['yaw', 'pitch', 'k']) now[p] += (aim[p] - now[p]) * k; const shake = calmly ? 0 : .0016 / Math.sqrt(now.k); look(Math.sin(t * 1.3) * shake, Math.sin(t * 1.7) * shake);
    camera.updateMatrixWorld(); const [say, ok] = judge(); framed = ok; const good = ok && beast.good; root.classList.toggle('framed', ok); root.classList.toggle('good', good); root.dataset.ready = good ? '1' : '0'; if (say !== shown) { shown = say; tip.textContent = say; if (good) sfx('blip'); }
  }
  raf = requestAnimationFrame(loop);

  /* ---------- 手指、滑鼠、鍵盤 ---------- */
  const held = new Map(); let gap = 0; const bound = () => { aim.yaw = clamp(aim.yaw, best.yaw - TURN[0] * RAD, best.yaw + TURN[0] * RAD); aim.pitch = clamp(aim.pitch, best.pitch - TURN[1] * RAD, best.pitch + TURN[1] * RAD); aim.k = clamp(aim.k, 1, most); };
  const setZoom = k => { aim.k = k; bound(); slider.value = sliderOf(aim.k); }, per = () => 2 * Math.tan(camera.fov * RAD / 2) / H / now.k;
  main.addEventListener('pointerdown', e => { if (phase !== 'aim' || e.target.closest('button,input')) return; held.set(e.pointerId, [e.clientX, e.clientY]); try { main.setPointerCapture(e.pointerId); } catch { /* 手指已經離開 */ } });
  main.addEventListener('pointermove', e => {
    const p = held.get(e.pointerId); if (!p) return; if (held.size === 1) { aim.yaw -= (e.clientX - p[0]) * per() * 1.15; aim.pitch += (e.clientY - p[1]) * per() * 1.15; bound(); } held.set(e.pointerId, [e.clientX, e.clientY]);
    if (held.size === 2) { const [a, b] = [...held.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) setZoom(aim.k * d / gap); gap = d; }
  });
  for (const type of ['pointerup', 'pointercancel']) main.addEventListener(type, e => { held.delete(e.pointerId); gap = 0; });
  main.addEventListener('wheel', e => { if (phase !== 'aim') return; e.preventDefault(); setZoom(aim.k * Math.exp(-e.deltaY * .0012)); }, { passive: false });
  slider.addEventListener('input', () => { aim.k = zoomOf(+slider.value); bound(); });
  root.addEventListener('keydown', e => { if (phase !== 'aim' || e.target === slider) return; const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (d) { e.preventDefault(); aim.yaw += d[0] * per() * 34; aim.pitch += d[1] * per() * 34; bound(); } if (e.key === '+' || e.key === '=') setZoom(aim.k * 1.15); if (e.key === '-') setZoom(aim.k / 1.15); });

  /* ---------- 快門 ---------- */
  async function take() {
    const c = camera.clone(); c.clearViewOffset(); c.zoom = 1; c.aspect = .78; c.fov = Math.atan(Math.tan(camera.fov * RAD / 2) * box[3] / H / now.k) * 2 / RAD; c.updateProjectionMatrix(); c.updateMatrixWorld();
    const big = await shoot(ROOMS.activeScene(), c, { w: .78, h: 1 }), small = document.createElement('canvas'); small.width = 351; small.height = 450; const x = small.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(big, 0, 0, small.width, small.height); return small.toDataURL('image/jpeg', .86);
  }
  let busy = false, tries = 0;
  shutter.addEventListener('click', async () => {
    if (busy || phase !== 'aim') return; if (!framed) { tip.classList.remove('nope'); void tip.offsetWidth; tip.classList.add('nope'); sfx('select'); if (++tries > 2) help.classList.add('call'); return; }
    busy = beast.hold = true; const good = beast.good; let url = ''; try { url = await take(); } catch (error) { console.warn('[culture] 證件照', error); } finally { beast.hold = false; }
    if (!sheet.live) return; const flash = el('i', 'idp-flash'); frame.append(flash); sfx('grab'); after(420, () => flash.remove()); busy = false; if (good) { if (url) album.set(id, url); front(url); } else retry(url);
  });

  const desk = el('div', 'idp-desk'), show = (...nodes) => { desk.replaceChildren(...nodes); if (!desk.isConnected) main.append(desk); };
  const go = (text, fn, kind = 'main') => hook(button(text, fn, kind), 'next'), focus = n => n.focus({ preventScroll: true });
  /** 時機不對的那張：還是看得到，然後重來 */
  function retry(url) {
    const p = el('figure', 'idp-print'), i = new Image(); i.src = url; i.alt = '沒拍好的照片'; if (url) p.append(i); p.append(el('figcaption', '', spec.bad)); show(p);
    const again = go('再拍一張', () => { desk.remove(); beast.since = beast.last; aimAgain(); }); stage('bad', again); focus(again); if (++tries > 1) help.classList.add('call');
  }
  const aimAgain = () => { stage('aim', pad); focus(shutter); };

  /* ---------- 學生證 → 故事 → 介紹 → 名冊 ---------- */
  let card = null;
  async function front(url) {
    beast.set('story'); card = studentCard(id, { photo: url || undefined }); const wrap = el('div', 'idp-card'); wrap.append(card); show(el('p', 'idp-line', '學生證做好了'), wrap); stage('card'); sfx('chime');
    await rest(900); if (!sheet.live) return; const next = go(`聽${fact.name}說`, story); stage('card', next); focus(next);
  }
  function story() {
    desk.remove(); let i = 0, typing = 0; const talk = el('div', 'idp-talk'), who = el('b', '', `${fact.dept}．${fact.name}`), words = el('p'), said = el('span'), later = el('span', 'idp-rest'), more = el('i', '', '▼'); words.append(said, later); talk.append(who, words, more); main.append(talk);   // later：還沒說到的先佔好位置，字才不會跳行
    // 鏡頭回到牠身上，框收起來，說話時牠會動
    aim.k = now.k = best.k * (W < H ? .86 : .8); aim.yaw = now.yaw = best.yaw; aim.pitch = now.pitch = best.pitch; box = [0, H * .06, W, H * .62]; look();
    const lines = fact.story, end = () => { clearInterval(typing); typing = 0; beast.talking = 0; said.textContent = lines[i]; later.textContent = ''; };
    const type = () => { let n = 0; beast.talking = 1; said.textContent = ''; later.textContent = lines[i]; next.textContent = i < lines.length - 1 ? '下一句' : '看介紹'; clearInterval(typing); if (calmly) { end(); return; } typing = setInterval(() => { n++; said.textContent = lines[i].slice(0, n); later.textContent = lines[i].slice(n); if (n % 2) sfx('blip'); if (n >= lines[i].length) end(); }, 38); };
    const step = () => { if (typing) { end(); return; } if (++i < lines.length) type(); else leave(); }, leave = () => { end(); clearInterval(typing); talk.remove(); intro(); };
    const next = go('下一句', step), skip = hook(button('略過', leave, 'plain idp-skip'), 'skip'); talk.addEventListener('click', step); stage('story', skip, next); focus(next); type(); sheet.onClose(() => clearInterval(typing));
  }
  function intro() {
    const wrap = el('div', 'idp-card'); wrap.append(card); show(el('p', 'idp-line', `${fact.name}的本尊`), wrap); card.flip(false); after(260, () => { card.flip(true); sfx('select'); }); const next = go('交給名冊', book); stage('intro', next); focus(next);
  }
  function book() {
    const all = [...new Set([...got(), id])], n = all.length; show(rollBook(all, { fresh: id })); after(560, () => sfx('hit'));
    const next = go(n < 6 ? '收起手機' : '六位都到齊了', () => sheet.finish({}), 'gold'); stage('book', next); focus(next);
  }

  aimAgain(); return sheet.result;
}
