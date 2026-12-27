/**
 * 去背用的人物照（Q 的展覽、寄語用）：沒有天空也沒有地面。
 * crowd 五位主線人物的背影，由左到右：阿頁、阿楠、林伯、若竹、映書，中間留一點空隙；yingshu 映書正面、yingshu-smile 笑開；
 * walk-1～4 一個人抱著木校牌往右走的四格，walk-old-1～4 同一個人頭髮白了。顏色照 content/culture-npcs.json。
 */
import { person, troupe } from '../people.js';
import { plaque } from '../landmarks.js';

export const CAST = {
  aye: { top: '#3C719B', pants: '#D5B98B', hair: '#49362E', style: 'side', glasses: '#4F545B', pack: '#C69B3C' }, anan: { top: '#D7884D', pants: '#354864', hair: '#372B28', style: 'short', sleeve: 'long', pack: '#5B8299' },
  linbo: { top: '#82A67B', pants: '#BBA27C', hair: '#A4A6AA', style: 'side', glasses: '#6B6256' }, ruozhu: { top: '#3F9C8F', pants: '#E1C79A', hair: '#493B35', style: 'long', bag: '#B98450' }, yingshu: { top: '#7565A8', pants: '#D7CCB8', hair: '#302638', style: 'bob', glasses: '#514A63' },
};
const STEP = [0.62, 0.12, -0.62, -0.12], LIFT = [0, 0.045, 0, 0.045];
export default {
  title: '五個人的背影', sky: 'none', bounds: 14, center: [0, 0],
  build(k) {
    [['aye', -2.75, 1.0, 0.1], ['anan', -1.5, 1.09, -0.05], ['linbo', 0.42, 0.97, 0.06], ['ruozhu', 1.62, 1.02, -0.08], ['yingshu', 2.8, 0.93, 0.05]].forEach(([n, x, s, a]) => person(k, x, 0, { turn: Math.PI + a, s, ...CAST[n] }));
    const act = troupe(k), hide = (r, on) => r.g.scale.setScalar(on ? 1 : 0.0001), calm = person(k, 60, 0, { act, ...CAST.yingshu, face: 'plain' }), glad = person(k, 60, 0, { act, ...CAST.yingshu, face: 'happy' }), who = { act, turn: Math.PI / 2, top: '#6d8299', pants: '#4a5264', sleeve: 'long', style: 'side', pose: 'hold' }, young = person(k, 120, 0, { ...who, hair: '#2c2628' }), old = person(k, 120, 0, { ...who, hair: '#c9cbcd', top: '#6d8299' });
    const g = plaque(k, 120.43, 0.98, -0.03); g.scale.setScalar(0.88); g.rotation.z = -0.13; g.name = '抱著的木校牌'; [young, old].forEach(r => { r.armL.rotation.set(-1.45, 0, 0.12); r.armR.rotation.set(-1.05, 0, -0.1); });
    const look = n => { const m = /^walk-(old-)?(\d)/.exec(n || ''), i = m ? +m[2] - 1 : 0; hide(calm, n !== 'yingshu-smile'); hide(glad, n === 'yingshu-smile'); hide(young, !m || !m[1]); hide(old, !!(m && m[1])); for (const r of [young, old]) { r.legL.rotation.x = STEP[i]; r.legR.rotation.x = -STEP[i]; r.g.position.y = LIFT[i]; } g.position.y = 0.98 + LIFT[i]; };
    const live = act.done(); look('crowd'); return { ...live, look };
  },
  views: { crowd: [0, 1.0, 9, 0, 0.8, 0, 12], yingshu: [60, 1.16, 3, 60, 1.13, 0, 17], 'yingshu-smile': [60, 1.16, 3, 60, 1.13, 0, 17], ...Object.fromEntries([1, 2, 3, 4].flatMap(i => ['walk-', 'walk-old-'].map(n => [n + i, [120.2, 1.05, 6, 120.2, 0.92, 0, 15.5]]))) },
};
