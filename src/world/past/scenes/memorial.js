/**
 * 今天的精神堡壘，在百年樓廣場前。雙拱照遊戲裡的模型；中間的大理石碑來源有寫、遊戲模型沒做，這裡補上一塊素面的。
 * look：arch 多一把高度尺（5.5 公尺是查得到的實際高度，模型是 Q 版比例）；flowers 前面一排白花和幾個安靜站著的背影。
 */
import { C, bundle, dice, field, piece, ruler } from '../bits.js';
import { person, troupe } from '../people.js';
import { MEMORIAL, centuryPlaza, memorial } from '../landmarks.js';

export default {
  title: '精神堡壘', bounds: 21, center: [MEMORIAL.x, MEMORIAL.z],
  build(k) {
    const act = troupe(k), { x, y, z, turn } = MEMORIAL, { group, at } = centuryPlaza(k); group.add(memorial(k, { stone: true })); field(k, { y: y - 2.4, col: '#7aa659' });
    const tall = ruler(k, 2.95, 0, 1.1, 4.8, '5.5 公尺', { w: 2.95, size: 1.05, bold: 2.2 }); tall.name = '高度尺'; group.add(tall);
    const quiet = bundle(k, '獻花', () => { const R = dice(9); piece(k, 0, 0, 0, 0, h => { h.box(0, 0.38, 1.62, 4.6, 0.16, 0.52, C.soil, 0.014); for (let i = 0; i < 30; i++) { const u = -2.15 + (i % 15) * 0.307 + (i > 14 ? 0.15 : 0), w = 1.5 + Math.floor(i / 15) * 0.24 + R() * 0.06, t = 0.74 + R() * 0.16; h.rod([u, 0.42, w], [u + 0.02, t, w + 0.03], 0.013, '#5f8f4a', 0, 3); h.ball(u + 0.02, t + 0.04, w + 0.04, [0.12, 0.1, 0.12], '#fbf8f0', 0.012, 7); h.bud(u + 0.02, t + 0.12, w + 0.08, 0.05, '#f2c84b'); } });
      person(k, -1.75, 4.3, { turn: Math.PI - 0.16, top: '#5b6a86', pants: '#3c4358', sleeve: 'long', style: 'side' }); person(k, -0.72, 4.05, { turn: Math.PI, top: '#eeece4', skirt: '#4a5068', sleeve: 'long', style: 'long' }); person(k, 1.5, 4.25, { turn: Math.PI + 0.14, top: '#7a7466', pants: '#4b4742', sleeve: 'long', style: 'short', hair: '#b9bbbd' }); }, { x, y, z, turn });
    { const [a, b] = at(-9, 3), [c, d] = at(-14, 9); act.walk(person(k, 0, 0, { act, y, far: true, top: '#7fa3c4', pack: '#d9a24a' }), [[a, b], [c, d]], { start: 1, speed: 0.7 }); }
    const look = n => { tall.visible = n === 'arch'; quiet.visible = n === 'flowers'; }, live = act.done(); look('card'); return { ...live, look };
  },
  views: { card: [-36.7, 18.6, 23.7, -42.7, 19.3, 13.5, 40], arch: [-34.6, 18.4, 21.4, -40.9, 19.45, 12.6, 40], flowers: [-37.7, 18.55, 21.6, -42.8, 18.75, 13.5, 42] },
};
