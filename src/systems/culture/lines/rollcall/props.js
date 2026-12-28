/** 盤點任務放在校園裡的東西：六位動物、樹蛙坐的石頭、點名的桌子、大合照的木箱。格式看 systems/culture/sets.js */
import * as THREE from 'three';
import { canvasTex, toon } from '../../../../render/kit.js';
import { piece } from '../../../../world/past/bits.js';
import { props as eco } from '../eco/props.js';
import { beasts, CLASS } from './beasts.js';

const own = { group: () => new THREE.Group() }, bit = fn => piece(own, 0, 0, 0, 0, fn), ROUND = '"M PLUS Rounded 1c","Noto Sans TC",sans-serif';
const reunion = ask => ask.step('rollcall') === 'class';
/** 動物用世界座標走動，所以道具的位置只拿來算遠近，群組自己放回原點 */
const animal = (id, more) => { const b = beasts[id]; return { id: `rollcall-${id}`, room: b.room, x: b.x, y: 0, z: b.z, ...more, build() { const g = new THREE.Group(), live = b.build(); live.position.set(-b.x, 0, -b.z); g.add(live); return g; }, tick: (_, t) => b.step(t) }; };
const board = (w, h, draw) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), toon('#ffffff', { map: canvasTex(Math.round(w * 400), Math.round(h * 400), draw) }));

/** 點名桌：折疊桌、名冊、桌上的牌子 */
function desk() {
  const g = bit(h => {
    h.box(0, .72, 0, 1.5, .06, .62, '#f3ead6', .014); for (const x of [-.66, .66]) for (const z of [-.24, .24]) h.box(x, .35, z, .05, .7, .05, '#8b93a0', .008);
    h.box(0, .5, .29, 1.46, .4, .03, '#1f3c8f', .012);
    h.box(-.38, .765, -.02, .34, .03, .26, '#f8f7f3', .01); h.box(-.38, .785, -.02, .3, .012, .22, '#ffffff', 0); h.box(.42, .8, -.08, .2, .1, .16, '#d95f45', .01); h.cyl(.42, .9, -.08, .012, .012, .16, '#2a2c4a', .004, 6, 0, 0, .3);
  });
  const sign = board(1.3, .34, (c, w, h) => { c.fillStyle = '#1f3c8f'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 ${h * .46}px ${ROUND}`; c.fillText('動物學生註冊組', w / 2, h * .54); }); sign.position.set(0, .5, .312); g.add(sign); return g;
}
/** 樹蛙的石頭 */
const stones = () => bit(h => { for (const [x, z, s, c] of [[-83.45, -3.95, 1, '#b7ae9e'], [-81.5, -2.65, .85, '#a8a091'], [-84.8, -6.2, .9, '#c0b7a8']]) { h.cyl(x + 83.45, .12, z + 3.95, .44 * s, .56 * s, .32, c, .016, 9); h.cyl(x + 83.45, .285, z + 3.95, .34 * s, .44 * s, .06, '#cfc7b8', 0, 9); } });
/** 大合照的木箱：高的給大冠鷲，矮的給藍鵲 */
const crates = () => bit(h => {
  const box = (x, y, z, w, t, d) => { h.box(x, y + t / 2, z, w, t, d, '#c9a06a', .014); for (const k of [-1, 1]) h.box(x + k * (w / 2 - .05), y + t / 2, z + d / 2 + .008, .07, t - .02, .02, '#a97c48', .004); h.box(x, y + t / 2, z + d / 2 + .012, w - .08, .07, .02, '#a97c48', .004); };
  box(.72, 0, -.95, .74, .64, .6); box(.74, .64, -.95, .62, .58, .52); box(2.12, 0, -.58, 1.62, .56, .44);
});
const seat = CLASS.view, turn = Math.atan2(seat[0] - CLASS.x, seat[2] - CLASS.z);

export const props = [
  animal('heron', { when: ask => !reunion(ask) }), animal('mongoose', { when: ask => !reunion(ask) }), animal('frog'), animal('eagle'), animal('muntjac'), animal('magpie'), animal('class', { when: reunion }),
  { id: 'rollcall-desk', room: null, x: -164.75, y: 0, z: -76.1, face: 0, solid: [.75, .31], when: ask => !reunion(ask), build: desk },
  { id: 'rollcall-crates', room: null, x: CLASS.x, y: 0, z: CLASS.z, face: turn, when: reunion, build: crates },
  { id: 'rollcall-stones', room: 'uphill-teaching', x: -83.45, y: 18.54, z: -3.95, build: stones },
  ...eco.filter(p => p.id === 'eco-lake' || p.id === 'eco-lake-sign'),   // 醉夢湖是《指南山守護者》蓋的；只接這一條的人也要看得到。同一個代號只會蓋一次
];
