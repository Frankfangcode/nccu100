/**
 * 六位動物同學：站在哪裡、平常在做什麼、拍照的時候怎麼擺。
 *
 *   beasts.muntjac.step(秒)      每一幀叫一次，同一幀重複叫沒關係（道具的 tick 和拍照玩法都會叫）
 *   beasts.muntjac.mode          free 平常、photo 拍證件照（有時看鏡頭、有時不看）、story 說故事（一直看鏡頭）
 *   beasts.muntjac.good          現在是不是好時機；拍照玩法看這個
 *   beasts.muntjac.hold          按下快門那一刻先停住，印出來的才是玩家看到的樣子
 *   beasts.muntjac.view          拍照時相機站的位置；box(right) 是牠的外框，用來對準和檢查有沒有進框
 *
 * 模型朝 +z，轉向用 atan2(dx, dz)。座標：山下和教學區 x 往西、z 往北；宿舍區 x 往東、z 往南。
 */
import * as THREE from 'three';
import { state } from '../../../../core/state.js';
import { pos, vel } from '../../../../core/gameplay.js';
import { skyClock } from '../../../../world/buildings/uphill-campus/map.js';
import { wildActor } from '../../../../actors/toy/wild.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, k) => a + (b - a) * k, angle = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
export const did = step => state.flags.has(`culture_rollcall_${step}`);
export const beasts = {};
if (import.meta.env?.DEV) globalThis.__rollcall = beasts;   // 開發時從主控台看

class Beast {
  constructor(id, o) {
    Object.assign(this, { id, mode: 'free', good: false, talking: 0, last: -1, since: 0, cast: [], g: null }, o);
    beasts[id] = this;
  }
  /** 道具蓋的時候叫：全部用世界座標，所以群組放在原點 */
  build() {
    this.g = new THREE.Group(); this.cast = this.who.map(([kind, scale]) => { const a = wildActor(kind, { scale }); a.x = this.x; a.y = this.y; a.z = this.z; this.g.add(a.g); return a; });
    this.start?.(); this.step(0.001); return this.g;
  }
  set(mode) { if (mode === this.mode) return; this.mode = mode; this.since = this.last; this.good = false; this.cast.forEach(a => a.near(mode !== 'free')); }
  /** 面向拍照的相機 */
  get toCam() { return Math.atan2(this.view[0] - this.x, this.view[2] - this.z); }
  step(t) {
    if (!this.g || t === this.last || this.hold) return; const dt = clamp(t - this.last, 0, 0.1); this.last = t; if (this.since < 0 || this.since > t) this.since = t;
    this.act(t, dt, t - this.since); for (const a of this.cast) { a.g.position.set(a.x, a.y, a.z); }
  }
  box(right) { const [x, y, z, w, h] = this.frame(); return [[x - right.x * w / 2, y, z - right.z * w / 2], [x + right.x * w / 2, y, z + right.z * w / 2], [x, y - h / 2, z], [x, y + h / 2, z]]; }
  away() { return Math.hypot(pos.x - this.x, pos.z - this.z); }
}
const breathe = (a, t, k = 1) => { const s = Math.sin(t * 1.9 + a.x) * 0.006 * k; a.g.scale.set(a.size * (1 - s * .5), a.size * (1 + s), a.size * (1 - s * .5)); };
/** 說話的時候輕輕點頭、彈一下 */
const talk = (b, a, t) => { const k = b.talking * Math.abs(Math.sin(t * 9)); a.g.scale.set(a.size * (1 + k * .02), a.size * (1 - k * .035), a.size * (1 + k * .02)); };

/* ---------- 黑冠麻鷺：站著不動。答應幫忙以後才轉頭看你 ---------- */
new Beast('heron', {
  room: null, x: -168.85, y: -0.03, z: -75.75, who: [['heron', 1.12]], view: [-169.15, 0.95, -71.85], frame() { return [this.x, 0.45, this.z, 0.5, 0.95]; },
  start() { this.cast[0].size = 1.12; },
  act(t, dt, u) {
    const [a] = this.cast, face = this.toCam, h = a.bone('head').rotation; breathe(a, t, .6); this.turn ??= 0;
    if (this.mode === 'free') { const see = did('asked') && this.away() < 9, me = Math.atan2(pos.x - a.x, pos.z - a.z); a.g.rotation.y = face - 0.75; const want = see ? clamp(Math.atan2(Math.sin(me - a.g.rotation.y), Math.cos(me - a.g.rotation.y)), -1.1, 1.1) : -0.35 + Math.sin(t * .23) * .3; this.turn = lerp(this.turn, want, 1 - Math.exp(-dt * 6)); h.set(0, this.turn, 0); return; }
    a.g.rotation.y = face - 0.5; if (this.mode === 'story') { h.set(0.05, 0.5, Math.sin(t * .7) * .05); talk(this, a, t); return; }
    const c = u % 4.6, on = smooth(2, 2.14, c) - smooth(4.3, 4.44, c); h.set(0, lerp(-0.75, 0.5, on), 0); this.good = on > .75;
  },
});

/* ---------- 食蟹獴一家三口：在對岸排隊走，爸媽停下來，小的就跟上 ---------- */
new Beast('mongoose', {
  room: null, x: -170.6, y: 0.41, z: -142, who: [['mongoose', 1.1], ['mongoose', 0.62], ['mongoose', 0.55]], view: [-168.9, 1.35, -131.4], frame() { return [this.x - .06, this.y + 0.5, this.z, 1.12, 1.04]; },
  start() { this.cast.forEach((a, i) => { a.size = this.who[i][1]; a.path = -i * 1.05; }); },
  act(t, dt, u) {
    const face = this.toCam, walk = (a, i, x, z, yaw, speed) => { const d = Math.hypot(x - a.x, z - a.z); if (d > .04) { const k = Math.min(1, speed * dt / d); a.x += (x - a.x) * k; a.z += (z - a.z) * k; a.g.rotation.y = angle(a.g.rotation.y, Math.atan2(x - a.x, z - a.z), 1 - Math.exp(-dt * 7)); a.y = this.y + Math.abs(Math.sin(t * 11 + i)) * .035; } else { a.g.rotation.y = angle(a.g.rotation.y, yaw, 1 - Math.exp(-dt * 6)); a.y = this.y; } return d; };
    this.cast.forEach((a, i) => { breathe(a, t + i); a.bone('tail1').rotation.y = Math.sin(t * 1.9 + i) * .16; });
    if (this.mode === 'free') {   // 在溪邊的矮牆上來回走，一隻跟著一隻。玩家過了溪就退到樹林裡
      const shy = pos.z < -138 && this.away() < 7 ? 3.4 : 0, span = 4.2, s = Math.sin(t * .16), lead = this.x + s * span, dir = Math.cos(t * .16) >= 0 ? 1 : -1;
      this.cast.forEach((a, i) => { walk(a, i, lead - dir * i * .95, this.z - shy, face, 1.5 + shy); a.bone('head').rotation.set(i ? -.1 : 0, Math.sin(t * .8 + i * 1.7) * .3, 0); }); return;
    }
    // 拍照：大的在中間，一隻小的站旁邊，最小的跳到大的背上。小的會先跑掉一下
    const c = u % 7, out = this.mode === 'photo' ? smooth(.2, .5, c) - smooth(2.1, 2.4, c) : 0, home = [[.1, 0], [-.52, .1], [.1, 0]], run = [[.1, 0], [-2.1, 0], [1.9, 0]]; let still = true;
    const f = [Math.sin(face), Math.cos(face)], r = [-f[1], f[0]];   // 從相機看過去的左右
    this.cast.forEach((a, i) => { const p = out > .5 ? run[i] : home[i], d = walk(a, i, this.x - r[0] * p[0] + f[0] * p[1], this.z - r[1] * p[0] + f[1] * p[1], face + [0.3, -.2, .1][i], i ? 2.6 : 1.8); still &&= d < .08 && Math.abs(Math.sin(a.g.rotation.y - face - [0.3, -.2, .1][i])) < .16; if (i === 2) { this.up = clamp((this.up || 0) + (out < .5 && d < .25 ? dt * 3 : -dt * 5), 0, 1); a.y = this.y + smooth(0, 1, this.up) * .5 + Math.sin(this.up * Math.PI) * .22; still &&= this.up >= 1; } a.bone('head').rotation.set(i ? -.12 : 0, this.mode === 'story' || out < .5 ? -[0.3, -.2, .1][i] : Math.sin(t * 3 + i) * .5, 0); });
    if (this.mode === 'story') talk(this, this.cast[0], t); this.good = this.mode === 'photo' && still && out < .1;
  },
});

/* ---------- 台北樹蛙：坐在水邊的石頭上，隔一陣子鼓起喉嚨叫一次。靠太近會跳到另一顆石頭 ---------- */
const FROG = [[-83.45, -3.95], [-81.5, -2.65], [-84.8, -6.2]], SEAT = 0.3;
new Beast('frog', {
  room: 'uphill-teaching', x: FROG[0][0], y: 18.56 + SEAT, z: FROG[0][1], who: [['frog', 1.05]], view: [-85.15, 19.75, -1.85], frame() { return [this.x, this.y + .24, this.z, .62, .56]; },
  start() { this.cast[0].size = 1.05; this.at = 0; this.hop = 1; this.from = FROG[0]; },
  act(t, dt, u) {
    const [a] = this.cast, face = this.toCam;
    const sing = this.mode === 'story' ? (this.talking ? .5 + Math.sin(t * 6) * .5 : 0) : (() => { const c = (this.mode === 'photo' ? u : t) % 4.4; return smooth(1.9, 2.15, c) - smooth(4, 4.25, c); })();
    if (this.mode === 'free') { const near = Math.hypot(pos.x - a.x, pos.z - a.z) < 1.7; if (near && this.hop >= 1) { this.from = FROG[this.at]; this.at = (this.at + 1) % FROG.length; this.hop = 0; } else if (this.at && this.hop >= 1 && this.away() > 5) { this.from = FROG[this.at]; this.at = 0; this.hop = 0; } } else if (this.at) { this.from = FROG[this.at]; this.at = 0; this.hop = 0; }
    this.hop = Math.min(1, this.hop + dt * 1.9); const to = FROG[this.at], k = this.hop; a.x = lerp(this.from[0], to[0], k); a.z = lerp(this.from[1], to[1], k); a.y = this.y + Math.sin(k * Math.PI) * .95;
    a.g.rotation.y = k < 1 ? Math.atan2(to[0] - this.from[0], to[1] - this.from[1]) : angle(a.g.rotation.y, face + (this.mode === 'free' ? .35 : .12), 1 - Math.exp(-dt * 8));
    a.show(sing > .3 ? 'frogsing' : 'frog'); const p = 1.05 * (1 + (sing > .3 ? Math.abs(Math.sin(t * 7)) * .035 : Math.sin(t * 2.4) * .008)); a.g.scale.set(p, 1.05 + (p - 1.05) * .5, p);
    this.good = this.mode === 'photo' && sing > .85 && k >= 1;
  },
});

/* ---------- 大冠鷲：在藝文中心上空繞圈，有人走近就停到路燈上 ---------- */
const LAMP = { x: 25.17, y: 26.74, z: -16.59 };
new Beast('eagle', {
  room: 'uphill-teaching', ...LAMP, who: [['eagle', 1.05]], view: [20.9, 22.25, -11.6], frame() { return [this.x, this.y + .52, this.z, .85, 1.12]; },
  start() { this.cast[0].size = 1.05; this.down = 0; },
  act(t, dt, u) {
    const [a] = this.cast, face = this.toCam, land = this.mode !== 'free' || this.away() < 22; this.down = clamp(this.down + (land ? dt / 2.6 : -dt / 2.2), 0, 1);
    const w = t * .42, R = 9, sky = [LAMP.x + Math.sin(w) * R, LAMP.y + 5.5 + Math.sin(t * .3) * .8, LAMP.z + Math.cos(w) * R], k = this.down * this.down * (3 - 2 * this.down);
    const [ox, oz] = [a.x, a.z]; a.x = lerp(sky[0], LAMP.x, k); a.y = lerp(sky[1], LAMP.y, k); a.z = lerp(sky[2], LAMP.z, k);
    if (this.down < .985) {
      a.show('eaglefly'); const fast = this.down > .55 ? 1 : 0, f = Math.sin(t * (fast ? 13 : 1.5)) * (fast ? .45 : .07); a.bone('armR').rotation.z = f; a.bone('armL').rotation.z = -f; a.bone('tail1').rotation.x = -f * .15;
      if (Math.hypot(a.x - ox, a.z - oz) > 1e-4) a.g.rotation.set(0, angle(a.g.rotation.y, Math.atan2(a.x - ox, a.z - oz), 1 - Math.exp(-dt * 5)), 0); a.g.rotation.z = -.22 * (1 - k); a.g.scale.setScalar(1.05); this.good = false; return;
    }
    a.show('eagle'); a.g.rotation.z = 0; a.g.rotation.y = angle(a.g.rotation.y, face + .3, 1 - Math.exp(-dt * 6)); breathe(a, t); const h = a.bone('head').rotation;
    if (this.mode === 'free') { h.set(0, Math.sin(t * .7) * .6, 0); return; }
    if (this.mode === 'story') { h.set(.42, -.3, 0); talk(this, a, t); return; }
    const c = u % 4.8, on = smooth(2.2, 2.45, c) - smooth(4.4, 4.65, c); h.set(lerp(-.15, .5, on), lerp(.75, -.3, on), 0); this.good = on > .75;
  },
});

/* ---------- 山羌：黃昏和晚上才出來吃草。用跑的靠近，牠就翹起尾巴躲進樹林 ---------- */
const SHY = { x: 6.4, z: 66 };
export const dusk = () => skyClock.sample(state.time).night > .2;
new Beast('muntjac', {
  room: 'uphill-campus', x: 9.6, y: 12, z: 48.4, who: [['muntjac', 1.05]], view: [12.1, 12.72, 43.7], frame() { return [this.x, this.y + .62, this.z, .95, 1.36]; },
  start() { this.cast[0].size = 1.05; this.fear = 0; this.x0 = this.x; },
  act(t, dt, u) {
    const [a] = this.cast, face = this.toCam, h = a.bone('head').rotation, tail = a.bone('tail1').rotation, out = this.mode !== 'free' || dusk(); a.g.visible = out;
    if (this.mode === 'free') {
      if (out && this.fear <= 0 && Math.hypot(pos.x - a.x, pos.z - a.z) < 11 && Math.hypot(vel.x, vel.z) > 6.2) this.fear = 7;   // 跑步是 8.2，走路 4.6
      this.fear = Math.max(0, this.fear - dt); const to = this.fear > 0 ? SHY : this, d = Math.hypot(to.x - a.x, to.z - a.z), flee = this.fear > 0;
      if (d > .15) { const s = (flee ? 7.5 : 1.3) * dt / d; a.x += (to.x - a.x) * Math.min(1, s); a.z += (to.z - a.z) * Math.min(1, s); a.g.rotation.y = angle(a.g.rotation.y, Math.atan2(to.x - a.x, to.z - a.z), 1 - Math.exp(-dt * 9)); a.y = this.y + Math.abs(Math.sin(t * (flee ? 9 : 5))) * (flee ? .28 : .04); h.set(flee ? -.15 : 0, 0, 0); tail.set(flee ? -1.1 : 0, 0, Math.sin(t * 14) * (flee ? .5 : .1)); }
      else { a.y = this.y; a.g.rotation.y = angle(a.g.rotation.y, face + .7, 1 - Math.exp(-dt * 4)); const c = t % 7, eat = smooth(.5, 1.2, c) - smooth(4, 4.6, c); h.set(eat * .75, Math.sin(t * .6) * .3 * (1 - eat), 0); tail.set(0, 0, Math.sin(t * 2) * .12); }
      breathe(a, t); return;
    }
    a.x = lerp(a.x, this.x, 1 - Math.exp(-dt * 6)); a.z = lerp(a.z, this.z, 1 - Math.exp(-dt * 6)); a.y = this.y; a.g.rotation.y = angle(a.g.rotation.y, face + .55, 1 - Math.exp(-dt * 6)); breathe(a, t); tail.set(0, 0, Math.sin(t * 5) * .2);
    if (this.mode === 'story') { h.set(.04, -.5, Math.sin(t * .8) * .06); talk(this, a, t); return; }
    const c = u % 5, on = smooth(2.2, 2.5, c) - smooth(4.6, 4.85, c); h.set(lerp(.8, .02, on), lerp(.25, -.5, on), 0); this.good = on > .75;
  },
});

/* ---------- 臺灣藍鵲：三隻一家人，從小樹飛到欄杆上，一隻接一隻，不插隊 ---------- */
const RAIL = { x: 30.607, z: -60, y: 0.965 }, along = i => [RAIL.x + i * .029, RAIL.z - i * .82], TREE = { x: 20, z: -62, y: 5.9 };
new Beast('magpie', {
  room: 'dah-hsian', ...RAIL, who: [['magpie', 1.05], ['magpie', .98], ['magpie', .9]], view: [28.35, 1.72, -57.2], frame() { return [this.x, this.y + .33, this.z - .5, 1.12, .82]; },
  start() { this.cast.forEach((a, i) => { a.size = this.who[i][1]; }); },
  act(t, dt, u) {
    // 一輪 13 秒：0 到 5 秒依序飛到欄杆，停到 9 秒，再依序飛回小樹。拍照時一輪短一點，說故事時都停在欄杆上
    const photo = this.mode === 'photo', c = photo ? u % 7.4 : t % 13, face = this.toCam; let all = true;
    this.cast.forEach((a, i) => {
      const go = photo ? smooth(.3 + i * .75, 1.5 + i * .75, c) - smooth(6.3 + i * .3, 7.3, c) * .35 : smooth(i * 1.1, 1.9 + i * 1.1, c) - smooth(8.6 + i * 1.1, 10.5 + i * 1.1, c), k = this.mode === 'story' ? 1 : clamp(go, 0, 1);
      const [rx, rz] = along(i), tx = TREE.x + (i - 1) * .5, tz = TREE.z + (i - 1) * .7, [ox, oz] = [a.x, a.z]; a.x = lerp(tx, rx, k); a.z = lerp(tz, rz, k); a.y = lerp(TREE.y, this.y, k) + Math.sin(k * Math.PI) * .7;
      const fly = k > .02 && k < .985; all &&= k >= .985;
      if (fly) { a.show('magpiefly'); const f = Math.sin(t * 15 + i * 2) * .55; a.bone('armR').rotation.z = f; a.bone('armL').rotation.z = -f; if (Math.hypot(a.x - ox, a.z - oz) > 1e-4) a.g.rotation.y = angle(a.g.rotation.y, Math.atan2(a.x - ox, a.z - oz), 1 - Math.exp(-dt * 9)); a.g.scale.setScalar(a.size); return; }
      a.show('magpie'); a.g.rotation.y = angle(a.g.rotation.y, (k > .5 ? face : -1.2) + .42 - i * .1, 1 - Math.exp(-dt * 9)); breathe(a, t); a.bone('head').rotation.set(0, this.mode === 'free' ? Math.sin(t * 1.1 + i * 2) * .5 : -.4 + i * .1, Math.sin(t * 2.3 + i) * .08); a.bone('tail1').rotation.x = Math.sin(t * 2.3 + i) * .05;
      if (this.mode === 'story' && !i) talk(this, a, t);
    });
    this.good = photo && all && c > 3.2;
  },
});

/* ---------- 大合照：六位同學都到教育學院。C 是中間，右邊是 +x，往鏡頭是 +z ---------- */
export const CLASS = { x: -167.5, z: -76, view: [-166.8, 1.9, -67, -166.95, 1.05, -76], box: [-167.2, 1.08, -76, 5, 2.4] };
const SEATS = [   // 種類、大小、右、前、高、轉（看鏡頭是 0）、頭轉
  ['muntjac', 1.05, -1.1, -.3, 0, .35, -.3], ['heron', 1.12, -1.55, .7, 0, .3, -1.15], ['frog', 1.05, -.55, 1.05, 0, .1, 0],
  ['mongoose', 1.1, 1.18, .62, 0, -.3, .2], ['mongoose', .62, .62, 1.15, 0, -.1, .1], ['mongoose', .55, 1.18, .62, .5, -.3, .2],
  ['eagle', 1.05, .74, -.95, 1.22, -.1, .05], ['magpie', 1.05, 1.62, -.62, .56, -.3, .25], ['magpie', .98, 2.14, -.58, .56, -.35, .3], ['magpie', .9, 2.62, -.54, .56, -.4, .35],
];
new Beast('class', {
  room: null, x: CLASS.x, y: -0.03, z: CLASS.z, who: SEATS.map(([k, s]) => [k, s]), view: CLASS.view, frame: () => CLASS.box,
  start() { const f = this.toCam; this.cast.forEach((a, i) => { const [, s, r, fwd, y, turn] = SEATS[i], c = Math.cos(f), n = Math.sin(f); a.size = s; a.x = this.x + r * c + fwd * n; a.z = this.z - r * n + fwd * c; a.y = this.y + y; a.g.rotation.y = f + turn; }); },
  act(t) { this.cast.forEach((a, i) => { const look = SEATS[i][6], shy = a.kind === 'heron' ? 0 : Math.sin(t * .9 + i * 1.7) * (this.mode === 'free' ? .3 : .06); breathe(a, t + i); if (a.kind !== 'frog') a.bone('head').rotation.set(a.kind === 'heron' ? .3 : 0, look + shy, Math.sin(t * 1.3 + i) * .04); if (a.kind === 'frog') a.show(this.mode !== 'free' && t % 3 > 1.8 ? 'frogsing' : 'frog'); }); },
});
