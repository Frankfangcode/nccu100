/**
 * 時光相機：舉起相機，畫面是真的 3D 校園，上面疊一個取景框。對準、按快門，再用手指把「今天」滑成「以前」。
 * 「以前」也是真的 3D 世界（src/world/past/），滑到底之後可以拖曳看四周。兩個世界怎麼切在同一張畫面上，看 lens.js。
 *
 * 一關一筆，主線寫在 src/content/culture-play-camera.json，支線寫在自己的 activities。流程照欄位決定，順序固定：
 *   cap      先打開鏡頭蓋
 *   count    抬頭，把屋頂的面一面一面點亮，數完放下鏡頭
 *   aim      對準：拖曳、方向鍵，或按「幫我對準」。outline 是虛線框，把東西移進去就會自己吸過去；from 不寫就是已經對好
 *   match    '場景#取景'：對準的時候角落貼一張舊照片，按完快門跟剛拍的並排，蓋章的字寫 matched
 *   still    不按快門：停住看幾秒，past 場景的東西直接放進現在的地圖，在原地慢慢升起來
 *            （場景的 build 回傳 rise(0～1)；回傳 place 的話，那一塊背景是給小照片用的，這裡會藏起來）
 *   past     滑桿另一邊的 3D 世界。沒寫 pastView 就是同一個位置、同一組座標、同一個鏡頭；
 *            pastView 是用那個場景自己的取景；再寫 pastPin，就把場景 pins 裡的那幾點疊在 aim.into 上
 *   slide    滑桿的字。mark 是滑完用紅筆圈起來的東西（pins 的名字，或幾個點），tags 是「今天」的地名，pastTags 是「以前」的
 *            names 是左右兩邊的名字，例如 [['日', '白天'], ['夜', '晚上']]，不寫就是今天和以前
 *   roam     看四周的範圍 { yaw, up, down 度, side, push 公尺 }，不寫就是左右 35 度、上 14、下 9
 *   trace    鏡頭升高，拖著紙船順著舊河道走一趟（場景的 build 回傳 river: { path, y, setWater(0～1) }）
 *   shot3d   沒有 past 的單純拍照：把拍到的畫面印成一張相片，收進手帳。字寫在最上層的 done、doneLabel
 *
 * 虛線框、屋頂的面、河道的線都畫在同一張 400 × 400 的底片上（座標說明在 camera-fit.js），取景框只露出中間一塊，
 * 所以直式、橫式、電腦都會疊在同一個位置。例如校名碑的金字，會剛好疊在以前木牌的字上。
 * 光軸用 camera.setViewOffset 移到取景框正中央。鏡頭、焦距、主角、影子在關閉時全部還原。
 *
 * 測試掛勾：根元素的 data-phase 是現在哪一段，最後一段是 look（看四周）或 done；
 * data-cu：next 前進、aim 幫忙、pick 屋頂的面、slider 滑桿、trace 小紙船、peek 放大舊照片。
 */
import './camera.css';
import { state } from '../../core/state.js';
import { MOBILE, camera } from '../../core/engine.js';
import { player, shadowBlob } from '../../actors/player.js';
import * as ROOMS from '../../core/rooms.js';
import { getScene, raise } from '../../world/past/index.js';
import { button, calm, el, openSheet, sfx, stamp } from './shell.js';
import { MID, RAD, bounds, centroid, facing, film, fit, glide, inside, makePose, resample, tilt, turn } from './camera-fit.js';
import { openLens, paperBoat } from './lens.js';
import { photo, shoot } from './photo.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = t => t * t * (3 - 2 * t);
const SVG = 'http://www.w3.org/2000/svg', INK = '#2A2C4A';
const HAND = `<svg viewBox="0 0 48 56" aria-hidden="true"><path d="M17 31V10a5 5 0 0 1 10 0v14l11 3a6 6 0 0 1 4 7l-3 12a8 8 0 0 1-8 6H21a8 8 0 0 1-7-4L6 36a4.5 4.5 0 0 1 7-5z" fill="#fff" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/></svg>`;
const ARROW = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 18h18V7l16 17-16 17V30H8z" fill="#FFD779" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/></svg>`;
const GRIP = `<svg viewBox="0 0 48 24" aria-hidden="true"><path d="M17 4L8 12L17 20M31 4L40 12L31 20" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const LOST = '以前的樣子沒有洗出來。先記住這個地方。';
const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

const draw = (tag, attrs, parent) => { const n = document.createElementNS(SVG, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); parent?.append(n); return n; };
const lineTo = pts => 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');
const hook = (node, kind) => { node.dataset.cu = kind; return node; };
/** 沒有文字的按鈕；slider 是可以拖的把手（滑桿、小紙船） */
function handle(className, kind, label, html = '', slider = false) {
  const n = hook(el('button', className), kind); n.type = 'button'; n.innerHTML = html; n.setAttribute('aria-label', label);
  if (slider) { n.setAttribute('role', 'slider'); n.setAttribute('aria-valuemin', 0); n.setAttribute('aria-valuemax', 100); }
  return n;
}

export function openCamera(spec, ctx = {}) {
  const sheet = openSheet({ name: spec.id, kicker: spec.kicker, title: spec.title, className: 'cu-cam', see: true });
  const { root, main, foot } = sheet, place = ctx.place || {};

  /* ---------- 收起不該入鏡的東西；關閉時全部還原 ---------- */
  const before = { view: state.viewCam ?? null, zoom: camera.zoom, seen: [player, shadowBlob].map(o => [o, o.visible]) };
  const cam = state.viewCam = [camera.position.x, camera.position.y, camera.position.z, 0, 0, 0], timers = new Set(); let raf = 0;
  before.seen.forEach(([o]) => { o.visible = false; }); document.body.classList.add('cu-camera');
  const lens = openLens(); sheet.onClose(() => lens.close());
  const watcher = new ResizeObserver(() => { measure(); relayout(); });
  sheet.onClose(() => {
    cancelAnimationFrame(raf); timers.forEach(clearTimeout); watcher.disconnect(); document.body.classList.remove('cu-camera');
    before.seen.forEach(([o, v]) => { o.visible = v; }); state.viewCam = before.view; camera.zoom = before.zoom; camera.clearViewOffset();
  });

  /* ---------- 畫面：上面是取景框，下面（橫拿時在右邊）是機身 ---------- */
  const body = el('div', 'cam-body'), frame = el('div', 'cam-frame');
  const layer = draw('svg', { class: 'cam-film', viewBox: '0 0 400 400', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' });
  body.append(root.querySelector('.cu-hint'), root.querySelector('.cu-said'), foot); sheet.card.append(body);
  frame.append(layer, el('i', 'cam-corners')); main.append(el('div', 'cam-touch'), frame);
  const roll = el('span', 'cam-roll'), rest = el('span', 'cam-shutter off'); roll.append(el('small', '', '底片'), el('b', '', spec.shot || '1／1'));
  const help = hook(button('', () => helper(), 'plain cam-help'), 'aim'); let helper = null;
  const focus = node => node.focus({ preventScroll: true });
  /** 說一句話。沒有話的時候，操作提示會放大（樣式看 .mute） */
  const tell = (text = '', tone) => { sheet.say(text, tone); root.classList.toggle('mute', !text); };
  /** 換到下一段：名字、提示、按鈕。helpText 是「幫我…」那顆 */
  function stage(phase, { hint, say, tone, helpText, fn, buttons = [] }) {
    root.dataset.phase = phase; sheet.setHint(hint || '\u00a0'); tell(say, tone); helper = fn; help.textContent = helpText || '';
    foot.replaceChildren(...(helpText ? [help] : []), ...buttons);
  }

  /* ---------- 時間：關掉介面，計時與動畫一起停 ---------- */
  const after = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const wait = ms => new Promise(done => after(ms, done));
  /** 每一幀叫一次 fn(秒)，回傳 true 就結束 */
  const every = fn => new Promise(done => {
    let last = performance.now();
    const tick = now => { if (!sheet.live) return; const dt = clamp((now - last) / 1000, 0, .5); last = now; if (fn(dt)) done(); else raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
  });
  /** 指數平滑這一幀該追上多少：不管每秒幾幀，追上的速度都一樣。減少動態時直接到位 */
  const ease = (rate, dt) => (calm() ? 1 : 1 - Math.exp(-rate * dt));

  /* ---------- 鏡頭 ---------- */
  const now = makePose(), aimed = makePose();   // now 現在的樣子，aimed 對準時的樣子
  let W = 1, H = 1, cx = 0, cy = 0, fw = 1, unit = 1, hx = MID, hy = MID, relayout = begin;
  /** 量版面。只在打開和尺寸改變時做；unit 是一格底片幾 px，hx、hy 是從中心往外看得到幾格 */
  let box = [0, 0, 1, 1];
  function measure() {
    const b = main.getBoundingClientRect(), w = Math.min(b.width, b.height * 1.3), h = Math.min(b.height, b.width / .9);
    W = innerWidth; H = innerHeight; fw = w; cx = b.left + b.width / 2; cy = b.top + b.height / 2;
    unit = Math.max(w, h) / 400; hx = w / 2 / unit; hy = h / 2 / unit; box = [cx - w / 2, cy - h / 2, w, h];
    frame.style.cssText = `left:${(cx - w / 2).toFixed(1)}px;top:${(cy - h / 2).toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px`;
  }
  const spot = (x, y) => `translate(${((x - MID + hx) * unit).toFixed(1)}px,${((y - MID + hy) * unit).toFixed(1)}px)`;
  /** 焦距或版面變了才要做 */
  function zoom() { camera.zoom = now.k * unit * Math.tan(camera.fov * RAD / 2) / (H / 2); camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H); }
  /** 把現在的方向寫進 state.viewCam；sx、sy 是手持的輕微晃動 */
  function look(sx = 0, sy = 0) {
    now.yaw += sx; now.pitch += sy; turn(now); now.yaw -= sx; now.pitch -= sy;
    for (let i = 0; i < 3; i++) { cam[i] = now.at[i]; cam[i + 3] = now.at[i] + now.d[i] * 10; }
  }
  function use(p) { now.at.splice(0, 3, ...p.at); now.yaw = p.yaw; now.pitch = p.pitch; now.k = p.k; zoom(); look(); }
  /** 這一關對準時的姿勢。沒有寫 points 就照地點表的 view 與 zoom */
  function aimPose() {
    const a = spec.aim, v = place.view || [cam[0], cam[1], cam[2], cam[0], cam[1], cam[2] - 10];
    if (a.points) return fit(aimed, { ...a, at: a.at || v.slice(0, 3) }, hx, hy);
    const k = ((W > H && place.zoomWide) || place.zoom || 1) * H / 2 / Math.tan(camera.fov * RAD / 2) / unit;
    return fit(aimed, { at: v.slice(0, 3), points: [v.slice(3, 6)], into: [MID, MID, MID, MID], k }, hx, hy);
  }
  /** 剛舉起相機的樣子。from 讓東西一開始偏離虛線框幾個畫面寬、高，玩家才有東西可以對 */
  function begin() {
    if (spec.count) { use(fit(aimed, spec.count, hx, hy)); return; }
    use(aimPose()); const [x, y] = spec.aim.from || [0, 0];
    now.yaw -= Math.atan(x * 2 * hx / now.k) / Math.cos(now.pitch); now.pitch += Math.atan(y * 2 * hy / now.k); look();
  }

  /* ---------- 手指與按鍵：每一段換自己的反應，座標一律先換成底片座標 ---------- */
  let hand = {}, finger = null;
  const touch = (e, fn) => fn?.((e.clientX - cx) / unit + MID, (e.clientY - cy) / unit + MID, e);
  main.addEventListener('pointerdown', e => {
    if ((finger !== null && finger !== e.pointerId) || e.button) return; finger = e.pointerId;
    if (hand.move) try { main.setPointerCapture(finger); } catch { /* 手指已經離開 */ }
    touch(e, hand.down);
  });
  const lift = e => { if (e.pointerId === finger) { finger = null; touch(e, hand.up); } };
  main.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons) lift(e); else if (e.pointerId === finger) touch(e, hand.move); });   // 滑鼠可能在視窗外面放開
  for (const type of ['pointerup', 'pointercancel']) root.addEventListener(type, lift);
  root.addEventListener('keydown', e => {
    if (KEYS[e.key]) { e.preventDefault(); hand.key?.(...KEYS[e.key]); }
    else if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('button')) { e.preventDefault(); hand.enter?.(); }
  });

  /* ---------- 鏡頭蓋 ---------- */
  const cap = c => new Promise(done => {
    const lid = handle('cam-cap', 'next', c.label, '<i></i>'); lid.append(el('b', '', c.label)); frame.append(lid);
    const open = () => { hand = {}; lid.disabled = true; sfx('select'); lid.classList.add('off'); after(calm() ? 0 : 420, () => { lid.remove(); done(); }); };
    stage('cap', { hint: c.hint, buttons: [rest, roll] }); lid.addEventListener('click', open); hand = { enter: open }; focus(lid);
  });

  /* ---------- 抬頭數屋頂的面 ---------- */
  async function count(c) {
    const total = c.faces.length, found = new Set(), group = draw('g', { class: 'cam-faces' }, layer), dial = el('span', 'cam-dial'), number = el('b', '', '0'); let finish;
    const all = new Promise(done => { finish = done; }), ring = draw('svg', { viewBox: '0 0 56 56', 'aria-hidden': 'true' });
    const corner = i => { const a = (i + .5) / total * Math.PI * 2 - Math.PI / 2; return [28 + Math.cos(a) * 23, 28 + Math.sin(a) * 23]; };
    const sides = c.faces.map((_, i) => draw('path', { d: lineTo([corner(i), corner(i + 1)]) }, ring)); dial.append(ring, number);
    const faces = c.faces.map((world, i) => {
      const dot = handle('cam-dot', 'pick', '屋頂的一面，還沒點亮'), shape = draw('path', { class: 'cam-face' }, group);
      dot.dataset.id = i + 1; dot.addEventListener('click', () => light(i)); frame.append(dot); return { world, dot, shape, poly: [] };
    });
    function light(i) {
      if (i < 0 || found.has(i)) return; found.add(i); const { dot, shape } = faces[i], n = found.size;
      for (const x of [dot, shape, sides[n - 1]]) x.classList.add('on'); dot.textContent = number.textContent = n; dot.setAttribute('aria-label', `第 ${n} 面，已經點亮`);
      sfx(n === total ? 'gem' : 'grab'); if (c.says[n]) tell(c.says[n]); if (n === total) finish();
    }
    relayout = () => {
      begin();
      for (const f of faces) {
        f.poly = f.world.map(w => [...film(now, [c.at[0] + w[0], c.roof + w[1], c.at[2] + w[2]])]); f.shape.setAttribute('d', lineTo(f.poly) + 'Z');
        const m = centroid(f.poly); f.dot.style.transform = spot(m[0], m[1]);
      }
    };
    relayout(); stage('count', { hint: c.hint, helpText: '幫我找', fn: () => light(faces.findIndex((_, i) => !found.has(i))), buttons: [dial, roll] });
    hand = {
      down: (x, y, e) => { if (!e.target.closest('button')) light(faces.findIndex(f => inside(f.poly, x, y))); },
      key: (x, y) => { const list = faces.map(f => f.dot), i = list.indexOf(document.activeElement); focus(list[(i + x + y + total) % total]); },
    };
    await all; hand = {}; await wait(calm() ? 0 : 450);
    const go = hook(button(c.next, null, 'gold'), 'next'); stage('counted', { hint: c.after, say: c.says[total], tone: 'ok', buttons: [dial, go] }); focus(go);
    await new Promise(done => go.addEventListener('click', done, { once: true })); sfx('select');
    // 放下鏡頭：從頭頂轉到平視
    const from = turn(tilt(makePose(), now)); let t = 0; relayout = () => {}; aimPose();
    group.classList.add('gone'); faces.forEach(f => f.dot.remove()); stage('lower', { hint: spec.aim.hint, buttons: [rest, roll] });
    await every(dt => {
      t = calm() ? 1 : Math.min(1, t + dt / 1.7); glide(now, from, aimed, smooth(t)); zoom(); look(); return t === 1;
    });
    group.remove();
  }

  /* ---------- 對準 ---------- */
  async function aim(a) {
    const ghost = draw('g', { class: 'cam-ghost' }, layer), arrow = el('i', 'cam-arrow'), tip = el('i', 'cam-tip'), shutter = handle('cam-shutter', 'shutter', '快門');
    const [ox, oy] = a.from || [0, 0], tx = a.into ? (a.into[0] + a.into[2]) / 2 : MID, ty = a.into ? (a.into[1] + a.into[3]) / 2 : MID;   // tx、ty：對準時東西在底片上的位置
    const exact = Math.cos(.3 * RAD), sway = calm() ? 0 : .003;
    let goalX = 0, goalY = 0, locked = !a.from, ready = false, pressed = false, helping = false, misses = 0, t = 0, turned = 999, snap = 1, lx = null, ly = 0;   // lx、ly 是手指上一個位置，還沒碰過就是 null
    arrow.innerHTML = ARROW; arrow.hidden = true; tip.innerHTML = HAND; if (!locked) frame.append(arrow, tip);
    relayout = () => {   // 手機轉向時，保持原本偏離的角度
      const dx = now.yaw - aimed.yaw, dy = now.pitch - aimed.pitch; use(aimPose()); goalX = now.yaw += dx; goalY = now.pitch += dy; look();
      snap = Math.cos(Math.atan(.28 * Math.min(hx, hy) / now.k));   // 差不到畫面短邊的 14% 就吸過去
      ghost.replaceChildren(); for (const l of a.outline || []) for (const c of ['under', '']) draw('path', { d: lineTo(l.map(w => [...film(aimed, w)])), class: c }, ghost);
      tip.style.setProperty('--from', spot(tx + ox * 2 * hx, ty + oy * 2 * hy)); tip.style.setProperty('--to', spot(tx, ty));
    };
    aimPose(); relayout(); stage('aim', { hint: a.hint, helpText: '幫我對準', fn: () => { helping = true; tip.remove(); }, buttons: [spec.still ? rest : shutter, roll] });
    // 拍下去就換成休息中的快門：閃光那一瞬間，畫面上沒有還能按的東西
    const press = () => { if (ready) { pressed = true; foot.replaceChildren(rest, roll); } else if (a.miss) { sfx('clop'); tip.remove(); tell(a.miss[misses++ % a.miss.length]); } }; shutter.addEventListener('click', press);
    hand = {
      enter: press, down: (x, y) => { lx = x; ly = y; tip.remove(); },
      move: (x, y) => {   // 畫面跟著手指走；對準之後只剩一點點彈性
        if (lx === null) { hand.down(x, y); return; }   // 鏡頭蓋還沒掀完就先按住了：從現在的位置開始算
        const give = (locked ? .12 : 1) / now.k; now.yaw -= (x - lx) * give / Math.cos(now.pitch); now.pitch = clamp(now.pitch + (y - ly) * give, -1.5, 1.5); lx = x; ly = y;
        helping = false; if (!locked) { goalX = now.yaw; goalY = now.pitch; }
      },
      key: (x, y) => { helping = false; tip.remove(); if (!locked) { goalX += x * .16 * hx / now.k; goalY -= y * .16 * hy / now.k; } },
    };
    await every(dt => {
      if (locked || helping) { goalX = aimed.yaw; goalY = aimed.pitch; }
      if (!locked || finger === null) { const s = ease(locked ? 9 : helping ? 3.4 : 14, dt); now.yaw += (goalX - now.yaw) * s; now.pitch += (goalY - now.pitch) * s; }
      t += dt; const near = facing(turn(now), aimed), still = locked ? 0 : sway; look(Math.sin(t * 1.3) * still, Math.sin(t * 1.9 + 1) * still * .7);
      if (!locked && near > snap) { locked = true; arrow.remove(); tip.remove(); }
      if (!locked) {   // 東西跑出取景框時，箭頭指出在哪一邊。方向差超過 6 度才改寫一次畫面
        const x = (aimed.yaw - now.yaw) * Math.cos(aimed.pitch) * now.k, y = (now.pitch - aimed.pitch) * now.k, out = Math.abs(tx + x - MID) > hx || Math.abs(ty + y - MID) > hy, deg = Math.atan2(y, x) / RAD;
        if (arrow.hidden === out) arrow.hidden = !out;
        if (out && Math.abs(deg - turned) > 6) { turned = deg; arrow.style.setProperty('--turn', `${Math.round(deg)}deg`); }
      } else if (!ready && near > exact) {
        ready = true; root.classList.add('locked');
        if (!spec.still) { sfx('grab'); tell(a.ready, 'ok'); hook(shutter, 'next'); focus(shutter); }
      }
      return spec.still ? ready : pressed;
    });
    hand = {}; relayout = () => use(aimPose()); relayout();
    return ghost;
  }

  /* ---------- 快門：喀嚓、一閃，變成一張相片 ---------- */
  async function snapshot(ghost) {
    foot.replaceChildren(rest, roll); hand = {}; sfx('clop'); after(90, () => sfx('clop')); ghost.remove(); root.classList.remove('locked'); frame.classList.add('photo');
    if (!calm()) { const flash = el('i', 'cam-flash'); frame.append(flash); after(520, () => flash.remove()); await wait(spec.past ? 70 : 320); }   // 以前的世界趁著一片白的時候蓋好
  }
  /* ---------- 以前的 3D 世界 ---------- */
  const then = makePose(), shown = makePose(), ready = spec.past ? getScene(spec.past) : null; ready?.catch(() => {});   // then 以前那一邊的姿勢，shown 加上環顧之後的
  let past = null, follow = [];   // follow：要跟著 3D 走的標記，姿勢變了就叫一次
  /** 蓋好以前的世界。下載不到就回傳 null，任務照樣走得完 */
  async function openPast() {
    try {
      const def = await ready; if (!sheet.live) return null; const rough = raise(def, { fine: !MOBILE }); await new Promise(requestAnimationFrame); if (!sheet.live) { rough.finish().dispose(); return null; } const made = rough.finish(); sheet.onClose(() => made.dispose()); made.look?.(spec.pastView || 'main'); return (past = made);
    } catch (error) { console.warn('[culture] 以前的樣子', error); return null; }
  }
  /** 以前的世界畫到一半壞了（lens.broken）：畫面只剩現在的校園，把跟它有關的標記收掉，玩家照樣走得完 */
  function lose() {
    if (!past) return; past.group.removeFromParent(); past = null; follow = []; compare?.close(); compare = null; frame.classList.remove('no-now', 'no-old', 'parked');
    for (const n of frame.querySelectorAll('.cam-chip,.cam-note,.cam-tag,.cam-knob,.cam-boat,.cam-route,.cam-mark,.cam-curve')) n.remove();
    relayout = () => { use(aimPose()); lens.frame(box, cx, cy, unit); }; relayout(); tell(LOST);
  }
  /** 叫場景自己的函式。丟錯就當作壞了 */
  const ask = fn => { try { fn(); } catch (error) { lens.fail(error); } };
  function pastPose() {
    const { views = {}, pins = {} } = past.def, v = views[spec.pastView], pin = pins[spec.pastPin]; if (!v) return turn(tilt(then, aimed));
    if (pin) return fit(then, { at: v.slice(0, 3), points: pin, into: spec.pastInto || spec.aim.into }, hx, hy);
    return framed(then, v);
  }
  /** 場景自己的取景 → 姿勢。每種形狀的取景框都放得下原本寬高比是 wide 的畫面 */
  function framed(out, v, wide = 4 / 3) { const t = Math.tan((v[6] || 45) * RAD / 2); return fit(out, { at: v.slice(0, 3), points: [v.slice(3, 6)], into: [MID, MID, MID, MID], k: Math.min(hy / t, hx / t / wide) }, hx, hy); }
  /** 地名牌：釘在世界座標上，姿勢變了就跟著走 */
  function label(at, text, pose) { const node = el('span', 'cam-tag', text), g = { node, right: 0, place() { const p = film(pose, at); g.right = (p[0] - MID + hx) * unit + 42; node.style.transform = spot(p[0], p[1]); } }; frame.append(node); return g; }

  /* ---------- 看四周：拖曳時鏡頭一邊轉、一邊往旁邊移一點，近的和遠的東西會錯開，才感覺得到是立體的 ---------- */
  const eye = { on: false, moved: false, touched: false, x: 0, y: 0, gx: 0, gy: 0, push: 0, t: 0, base: then, use: () => {} };
  const reach = { yaw: 35, up: 14, down: 9, side: 1.7, push: .7, ...spec.roam };
  function gaze(x, y) { eye.touched = true; eye.gx = clamp(x, -reach.yaw * RAD, reach.yaw * RAD); eye.gy = clamp(y, -reach.down * RAD, reach.up * RAD); }
  function stare(dt, home) {
    if (eye.moved) { eye.moved = false; for (const fn of follow) fn(); }   // 這一幀的 3D 是用上一次的姿勢畫的，標記等它畫好才跟上
    if (home) { eye.gx = eye.gy = 0; } else if (!eye.touched && !calm()) { eye.t += dt; const s = Math.min(1, eye.t / 2); eye.gx = Math.sin(eye.t * .6) * .17 * s; eye.gy = Math.sin(eye.t * .43) * .035 * s; }
    const s = home ? ease(14, dt) : ease(eye.touched ? 9 : 4, dt), p = home || calm() ? 0 : 1, a = eye.x, b = eye.y, c = eye.push;
    eye.x += (eye.gx - eye.x) * s; eye.y += (eye.gy - eye.y) * s; eye.push += (p - eye.push) * ease(home ? 14 : 1.4, dt);
    if (Math.abs(eye.x - a) + Math.abs(eye.y - b) + Math.abs(eye.push - c) > 1e-5) pose();
  }
  function pose() { tilt(shown, eye.base, eye.x, eye.y, -Math.sin(eye.x) * reach.side, Math.sin(eye.y) * -reach.side * .5, eye.push * reach.push); eye.use(turn(shown)); eye.moved = true; }
  /** 最後一段：看夠了就收起相機 */
  function wander(end) {
    const go = hook(button(end.next || '收起相機', () => sheet.finish({}), 'gold'), 'next'), tip = el('i', 'cam-tip side'); let x0 = null, y0 = 0, walked = 0;
    tip.innerHTML = HAND; tip.style.setProperty('--from', spot(MID + hx * .3, MID + hy * .3)); tip.style.setProperty('--to', spot(MID - hx * .3, MID + hy * .3)); frame.append(tip); eye.on = true;
    stage('look', { hint: end.look || '拖曳畫面，看看四周。', say: end.done, tone: 'ok', buttons: [go] }); focus(go);
    const seen = n => { tip.remove(); if (walked < 1 && (walked += n) >= 1 && end.after) sheet.setHint(end.after); };   // 看過一圈了，換下一句
    hand = {
      down: (x, y) => { x0 = x; y0 = y; seen(0); },
      move: (x, y) => { if (x0 === null) { x0 = x; y0 = y; return; } gaze(eye.gx - (x - x0) / eye.base.k * 1.15, eye.gy + (y - y0) / eye.base.k); seen(Math.abs(x - x0) / 160); x0 = x; y0 = y; },
      up: () => { x0 = null; },
      key: (x, y) => { gaze(eye.gx + x * .14, eye.gy - y * .07); seen(.25); },
    };
  }

  /* ---------- 今昔滑桿 ---------- */
  let compare = null;   // 滑桿收起來的方法（描河道之前要收）
  async function slide(s) {
    const names = s.names || [['今', '今天'], ['昔', '以前']], back = s.names ? `往左滑，看${names[1][1]}` : '往左滑，回到以前';
    let part = -1, goal = 0, rate = 9, dragging = false, touched = false, tick = 0, live = true, finish; const over = new Promise(done => { finish = done; });   // part 是露出多少「以前」，0～1
    const knob = handle('cam-knob', 'slider', back, `<i>${GRIP}</i>`, true), note = el('span', 'cam-note', '示意');
    for (const [i, [word, text]] of names.entries()) { const n = el('span', `cam-chip ${i ? 'right' : 'left'}`); n.append(el('b', '', word), el('small', '', text)); frame.append(n); } frame.append(note);
    const tags = (s.tags || []).map(t => label(t.at, t.text, now)), olds = (s.pastTags || []).map(t => label(t.at, t.text, shown)); frame.append(knob);
    const show = v => {
      if (v === part) return; part = lens.part = v; const x = fw * (1 - v);
      knob.style.transform = `translateX(${clamp(x, 28, fw - 28).toFixed(1)}px)`; knob.setAttribute('aria-valuenow', Math.round(v * 100));
      frame.classList.toggle('no-now', x < 92); frame.classList.toggle('no-old', fw - x < 96); frame.classList.toggle('parked', v > .985); for (const g of tags) g.node.hidden = g.right > x; for (const g of olds) g.node.hidden = g.right - 92 < x;
    };
    eye.use = p => { lens.pose = p; };
    follow.push(() => { for (const g of olds) { g.place(); g.node.hidden = g.right - 92 < fw * (1 - part); } });
    relayout = () => { use(aimPose()); pastPose(); lens.frame(box, cx, cy, unit); for (const g of tags) g.place(); pose(); const v = part; part = -1; show(Math.max(0, v)); };
    relayout(); await lens.load(past, then); if (!sheet.live) return; if (lens.broken) { lose(); return; }
    stage('slide', { hint: s.hint || `按住把手${back}。`, helpText: '幫我滑過去', fn: () => { touched = true; rate = 2.6; goal = 1; } }); focus(knob);
    const drag = x => { touched = dragging = true; goal = clamp((MID + hx - x) / (2 * hx), 0, 1); show(goal); const n = Math.floor(goal * 9); if (n !== tick) { tick = n; sfx('blip'); } };
    const grip = {
      down: drag, move: drag,
      up: () => { dragging = false; if (goal > .7) { goal = 1; rate = 9; } },
      key: (x, y) => { touched = true; rate = 12; goal = clamp(goal - (x || -y) * .125, 0, 1); },
    };
    hand = grip;
    // 先自己拉開一條縫再收回去一點，讓人看到後面有東西
    goal = .24; rate = 5; after(700, () => { if (!touched) goal = .13; });
    every(dt => {
      if (!sheet.live) return true; if (lens.broken) { lose(); finish(); return true; }
      if (live && !dragging && part !== goal) show(Math.abs(goal - part) < .002 ? goal : part + (goal - part) * ease(rate, dt));
      if (part > .985) finish(); stare(dt, !eye.on || part < .985);   // 滑回去比的時候，鏡頭先回到原位，兩邊才對得起來
      return false;
    });
    await over; if (!past) return; show(goal = 1);
    // 滑完了：抓著把手還是可以來回比，抓別的地方是看四周
    let on = null; const near = x => Math.abs((x - MID + hx) * unit - clamp(fw * (1 - part), 28, fw - 28)) < 34;
    const pick = (x, e) => (on = knob.contains(e?.target) || (part < .985 && near(x)) ? grip : eye.hand);   // 靠在邊上的時候，要抓到把手那一顆才算
    compare = {
      hand: h => { eye.hand = h; hand = { down: (x, y, e) => pick(x, e).down?.(x, y, e), move: (x, y, e) => (on || pick(x, e)).move?.(x, y, e), up: (x, y, e) => { on?.up?.(x, y, e); on = null; }, key: (x, y) => (document.activeElement === knob ? grip : eye.hand).key?.(x, y) }; },
      close: () => { live = false; knob.remove(); show(1); for (const g of tags) g.node.remove(); },
    };
    if (s.mark) circle(past.def.pins?.[s.mark] || s.mark); if (s.sound) sfx(s.sound);
  }
  /** 用紅筆把以前的某個東西圈起來。圈會跟著東西走 */
  function circle(points) {
    const b0 = [...bounds(shown, points)], b = Math.min(hy * .8, (b0[3] - b0[1]) / 2 * 1.16 + 6), a = Math.max((b0[2] - b0[0]) / 2 * 1.3, b * .42), g = draw('g', {}, layer);
    draw('path', { class: 'cam-mark', pathLength: 1, d: `M${a * .3} ${-b}C${-a * 1.3} ${-b * 1.15} ${-a * 1.25} ${b * 1.1} 0 ${b}S${a * 1.35} ${-b * .9} ${-a * .25} ${-b * 1.06}` }, g);
    const place = () => { const q = bounds(shown, points); g.setAttribute('transform', `translate(${((q[0] + q[2]) / 2).toFixed(1)} ${((q[1] + q[3]) / 2).toFixed(1)}) scale(${((q[3] - q[1]) / (b0[3] - b0[1])).toFixed(3)})`); }; place(); follow.push(place); sfx('chime');
  }

  /* ---------- 停住看：東西在原地慢慢升起來。這一段沒有音效 ---------- */
  async function still(s, ghost) {
    const ring = draw('path', { class: 'cam-ring', pathLength: 1 }, layer); let quiet = 0;   // 沿著取景框走一圈的白線
    ring.style.setProperty('--time', `${s.seconds}s`); ghost.classList.add('gone'); stage('still', { hint: s.hint, buttons: [rest, roll] });
    relayout = () => { use(aimPose()); ring.setAttribute('d', `M${MID} ${MID - hy + 5}h${hx - 5}v${2 * hy - 10}h${10 - 2 * hx}v${10 - 2 * hy}z`); }; relayout();
    const again = () => { quiet = 0; ring.classList.remove('run'); }; hand = { down: again, move: again, key: again };
    // 趁著安靜的時候把東西蓋好，藏在地底下先畫過一次
    const home = ROOMS.activeScene(), made = openPast().then(async p => { if (!p) return; if (p.place) p.place.visible = false; lens.frame(box, cx, cy, unit); await lens.load(p, aimed); if (!sheet.live) return; if (lens.broken) { lose(); return; } ask(() => p.rise?.(.001)); home.add(p.group); sheet.onClose(() => p.group.removeFromParent()); });
    await every(dt => { if (finger === null) { if (!quiet) ring.classList.add('run'); quiet += dt; } return quiet >= s.seconds; });
    hand = {}; await made; if (!sheet.live) return; ring.remove(); ghost.remove(); root.classList.remove('locked'); frame.classList.add('photo'); lens.crop = true; if (past) frame.append(el('span', 'cam-note', '示意'));
    // 東西一邊升起來，鏡頭一邊往後退，整個才看得完整（view 是取景名，或直接寫一個鏡頭）
    const far = Array.isArray(s.view) ? s.view : past?.def.views?.[s.view], goal = makePose(), base = eye.base = makePose(); let t = 0, age = 0; const long = calm() ? .4 : 5;
    relayout = () => { aimPose(); far ? framed(goal, far, s.wide) : tilt(goal, aimed); lens.frame(box, cx, cy, unit); glide(base, aimed, goal, smooth(t)); pose(); }; eye.use = p => { use(p); }; relayout(); stage('appear', { buttons: [rest, roll] });
    await new Promise(done => { every(dt => { if (t < 1) { t = Math.min(1, t + dt / long); ask(() => past?.rise?.(calm() ? 1 : smooth(t))); glide(base, aimed, goal, calm() ? 1 : smooth(t)); pose(); } if (!calm()) ask(() => past?.update?.(age += dt, dt)); if (lens.broken) lose(); stare(dt, !eye.on); if (t === 1) done(); return !sheet.live; }); });
    await wait(calm() ? 0 : 600);
  }

  /* ---------- 描一次舊河道 ---------- */
  async function trace(r) {
    const world3d = past, { path, y } = past.river, setWater = v => ask(() => world3d.river.setWater(v)), line = resample(path, 150), N = line.length - 1, world = line.map(([x, z]) => [x, y, z]);
    compare?.close(); compare = null; hand = {}; eye.on = false; setWater(0); stage('rise', { hint: r.rise || '鏡頭升高，看看以前的溪。', buttons: [rest, roll] });
    // 鏡頭升到空中，看得到整條舊河道
    const goal = makePose(), from = tilt(makePose(), then), high = () => framed(goal, world3d.def.views[r.view || 'top'], r.wide || 1); high(); Object.assign(reach, { yaw: 16, up: 4, down: 5, side: 8, push: 3 }, r.roam); let t = 0;
    relayout = () => { use(aimPose()); high(); lens.frame(box, cx, cy, unit); };
    await every(dt => {
      t = calm() ? 1 : Math.min(1, t + dt / 2.4); glide(then, from, goal, smooth(t)); pose(); return t === 1 || !past;
    });
    if (!past) return;
    const boat = paperBoat(past.kit), { Vector3 } = past.kit.THREE, bow = new Vector3(), mast = new Vector3(), beam = new Vector3(), face = new past.kit.THREE.Matrix4(), wave = { x: 0, y: 0 }; past.scene.add(boat); let pts = [];
    const route = draw('path', { class: 'cam-route', pathLength: 100 }, layer), button3d = handle('cam-boat tip', 'trace', '小紙船，順著舊河道往下走', '<i></i>', true); frame.append(button3d);
    let part = -1, goalAt = 0, told = 0, first = 0, last = N;   // part 是走到第幾個點，first 到 last 是畫面上看得到的那一段
    const sail = v => {
      if (v === part) return; part = v; const j = Math.min(N - 1, Math.floor(v)), f = v - j, a = world[j], b = world[j + 1], c = world[Math.min(N, j + 4)], p = [a[0] + (b[0] - a[0]) * f, y, a[2] + (b[2] - a[2]) * f], q = film(then, p), d = Math.max(1, (p[0] - then.at[0]) * then.d[0] + (p[1] - then.at[1]) * then.d[1] + (p[2] - then.at[2]) * then.d[2]);
      setWater(v / N); const long = clamp(Math.min(fw, box[3]) * .17, 54, 104) * d / (then.k * unit);
      // 船頭大致朝著水流，再往旁邊側一點、船身立起來對著鏡頭：從空中看也認得出是紙船
      bow.set(c[0] - a[0], 0, c[2] - a[2]).normalize(); beam.set(...then.r); bow.addScaledVector(beam, (bow.dot(beam) < 0 ? -1 : 1) * .9).normalize(); mast.set(then.u[0], then.u[1] + .3, then.u[2]); beam.crossVectors(bow, mast).normalize(); mast.crossVectors(beam, bow);
      wave.x = wave.y = 0; boat.quaternion.setFromRotationMatrix(face.makeBasis(bow, mast, beam)); boat.position.set(p[0], y + long * .12, p[2]); boat.scale.setScalar(long); button3d.style.transform = spot(q[0], q[1]); const done = (v - first) / (last - first); button3d.setAttribute('aria-valuenow', Math.round(done * 100));   // 船在畫面上一直差不多大，才抓得到
      if (told < (r.says || []).length && done >= r.says[told][0]) tell(r.says[told++][1]);
    };
    relayout = () => { use(aimPose()); high(); turn(tilt(then, goal)); lens.frame(box, cx, cy, unit); pose(); button3d.style.setProperty('--boat', `${Math.round(clamp(Math.min(fw, box[3]) * .17, 54, 104) * 1.35)}px`); pts = world.map(w => [...film(then, w)]);
      const inside = i => Math.abs(pts[i][0] - MID) < hx - 14 && pts[i][1] > MID - hy * .52 && pts[i][1] < MID + hy - 26 && (world[i][0] - then.at[0]) * then.d[0] + (y - then.at[1]) * then.d[1] + (world[i][2] - then.at[2]) * then.d[2] > 1;
      first = Math.max(0, pts.findIndex((_, i) => inside(i))); last = first; while (last < N && inside(last + 1)) last++;
      route.setAttribute('d', lineTo(pts.slice(first, last + 1))); const v = part; part = -1; sail(clamp(v, first, last)); };
    relayout(); stage('trace', { hint: r.hint, say: r.say, tone: 'ok', helpText: '幫我划一段', fn: () => row(.25) }); focus(button3d); sfx('water');
    const row = share => { goalAt = clamp(Math.max(goalAt, part) + (last - first) * share, first, last); if (goalAt > last - 1) goalAt = last; };   // 往前划全程的幾分之幾
    const move = (x, y) => {   // 只在船的前後一小段找最近的點，不能抄近路跳過彎
      let best = 48 * 48, to = part;
      for (let i = Math.floor(part), ahead = Math.min(last, i + 18); i <= ahead; i++) { const dx = pts[i][0] - x, dy = pts[i][1] - y, d = dx * dx + dy * dy; if (d < best) { best = d; to = i; } }
      if (to > part) { sail(to); goalAt = to; }
    };
    hand = { down: move, move, key: (x, y) => row(y < 0 || x < 0 ? -.1 : .1) };
    let bob = 0; await every(dt => { if (part > first + 1) button3d.classList.remove('tip'); if (goalAt > part) sail(calm() ? Math.min(goalAt, last) : Math.min(goalAt, last, part + dt * 50)); if (!calm()) { bob += dt; boat.rotateX(-wave.x + (wave.x = Math.sin(bob * 2.4) * .1)); boat.position.y += -wave.y + (wave.y = Math.sin(bob * 3.1) * .03 * boat.scale.x); } return part >= last || !past; });
    if (!past) return; hand = {}; button3d.remove(); route.remove(); setWater(1); sfx('splash');
    // 走完之後，水面上浮出一筆 S，看過就淡掉，把溪水還給畫面
    const curve = draw('path', { class: 'cam-curve', pathLength: 1 }, layer), ink = () => { if (curve.isConnected) curve.setAttribute('d', lineTo(world.slice(first, last + 1).filter((_, i) => i % 3 === 0).map(w => [...film(shown, w)]))); }; ink(); follow.push(ink); after(3900, () => curve.remove());
  }

  /* ---------- 單純拍照：把剛剛拍到的畫面印成一張相片 ---------- */
  async function print() {
    const tray = el('div', `cam-tray${spec.match ? ' pair' : ''}`), mine = el('figure', 'cam-print'), pic = el('div', 'cu-pic cu-photo'), ratio = spec.match ? 4 / 3 : clamp(hx / hy, 1, 4 / 3); pic.style.setProperty('--ratio', ratio); mine.append(pic, el('figcaption', '', spec.match ? '剛剛拍的' : spec.title));
    if (spec.match) { const theirs = el('figure', 'cam-print old'); theirs.append(photo(spec.match, { label: '舊照片' }), el('figcaption', '', '舊照片')); tray.append(theirs); }
    tray.append(mine); tray.style.setProperty('--tall', `${Math.round(box[3])}px`); tray.style.setProperty('--ratio', ratio); frame.append(tray); frame.classList.add('printed');
    try {
      const c = camera.clone(); c.clearViewOffset(); c.zoom = 1; const h = hx / ratio; c.aspect = ratio; c.fov = Math.atan(Math.min(hy, h) / now.k) * 2 / RAD; c.updateProjectionMatrix();   // 只留取景框裡的那一塊
      pic.append(await shoot(ROOMS.activeScene(), c, { w: ratio, h: 1 })); pic.classList.add('on');
    } catch (error) { console.warn('[culture] 相片', error); pic.classList.add('blank'); pic.append(el('em', '', '這張還沒洗出來')); }
    await wait(calm() ? 0 : 1300); if (spec.match) { stamp(tray, spec.matched || '對上了喔', { className: 'cam-seal' }); await wait(calm() ? 0 : 500); }
    return async () => { if (calm()) return; sfx('select'); tray.classList.add('away'); await wait(460); };   // 飛進手帳
  }
  /** 對準時貼在角落的舊照片，點一下放大 */
  function peek() {
    const card = handle('cam-peek', 'peek', '放大舊照片'); card.append(photo(spec.match, { label: '舊照片', note: false })); frame.append(card);
    card.addEventListener('click', () => { const big = card.classList.toggle('big'); card.setAttribute('aria-label', big ? '縮小舊照片' : '放大舊照片'); sfx('select'); }); return card;
  }

  /* ---------- 從頭到尾 ---------- */
  async function play() {
    measure(); begin(); watcher.observe(main);
    if (spec.cap) await cap(spec.cap);
    if (spec.count) await count(spec.count);
    const old = spec.match && peek(), ghost = await aim(spec.aim); old?.remove?.();
    let end = { done: spec.done, next: spec.doneLabel, after: spec.after }, leave = null;
    if (spec.still) { await still(spec.still, ghost); end = { ...end, ...spec.still }; }
    else {
      await snapshot(ghost);
      if (spec.past) {
        if (await openPast()) { lens.crop = true; await slide(spec.slide || {}); end = { ...end, ...spec.slide }; if (spec.trace && past?.river) { await trace(spec.trace); end = { ...end, ...spec.trace }; } }
      } else if (spec.shot3d) leave = await print();
    }
    if (!sheet.live) return; if (spec.past && !past) end = { ...end, done: LOST, after: '' };
    if (past) { wander(end); compare?.hand(hand); return; }
    const go = hook(button(end.next || '收起相機', async () => { go.disabled = true; await leave?.(); sheet.finish({}); }, 'gold'), 'next');
    stage('done', { hint: end.after, say: end.done, tone: 'ok', buttons: [go] }); focus(go);
  }
  play().catch(error => { console.warn('[culture] 時光相機', error); sheet.close(); });
  return sheet.result;
}
