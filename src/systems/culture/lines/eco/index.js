/**
 * 支線五《指南山守護者：夜行山林的訊號》。流程、史實表、哪些要請專家確認：README.md。
 * 台詞與玩法的字在 line.json；動物 animals.js、小照片與夜晚的場景 scenes.js、校園裡的道具 props.js、紙箱小山 model.js。
 */
import { activities, cards, chapters, npcs, places } from './line.json';
import { props } from './props.js';

/** 小岳會自己換地方：溪邊當草叢、湖邊當石頭、步道旁當一棵樹。做完之後三個地方都不躲了，只留在步道 */
const did = step => `culture_eco_${step}`;
const WHEN = {
  'culture-eco-yue-creek': ask => !ask.has(did('guess')),
  'culture-eco-yue-lake': ask => ask.has(did('guess')) && !ask.has(did('photos')),
  'culture-eco-yue-trail': ask => ask.has(did('photos')),
};
export const content = { chapters, npcs: npcs.map(n => ({ ...n, when: WHEN[n.id] })), places, cards, activities };
const scene = name => () => import('./scenes.js').then(m => ({ default: m[name] }));
export const scenes = { 'eco-prints': scene('prints'), 'eco-lake': scene('lake'), 'eco-lake-night': scene('lakeNight'), 'eco-night': scene('night'), 'eco-hill': scene('hill') };
export const plays = { 'eco-model': [() => import('./model.js'), 'openModel'] };
export { props };
