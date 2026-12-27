/**
 * 支線三《學院探索：失落的研究筆記》。流程、史實表、怎麼改：README.md。
 * 台詞與玩法的字在 line.json；小路的造型 trail.js、校園與館內的道具 props.js、小照片 scenes.js、岔路口實驗 lab.js。
 */
import { activities, cards, chapters, extras, npcs, places } from './line.json';
import { past, props } from './props.js';

/** 語安做完岔路口的實驗之後搭公車去達賢；兩邊同一時間只有一個她 */
const WHEN = { 'culture-academy-yuan': ask => !past(ask, 'lab'), 'culture-academy-yuan-dah': ask => past(ask, 'lab') };
const scene = name => () => import('./scenes.js').then(m => ({ default: m.scenes[name] }));
export const scenes = { 'academy-trail': scene('trail'), 'academy-dah': scene('dah') };
export const content = { chapters, extras, npcs: npcs.map(n => ({ ...n, when: WHEN[n.id] })), places, cards, activities };
export const plays = { 'academy-lab': [() => import('./lab.js'), 'openLab'] };
export { props };
