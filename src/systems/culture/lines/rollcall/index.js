/**
 * 支線七《政大的動物學生大盤點》：六位動物同學沒交照片，用手機幫牠們拍證件照。流程、史實表、哪些是編的：README.md。
 * 台詞 line.json；動物的介紹和故事 facts.json；動物怎麼動 beasts.js；拍證件照 idphoto.js；學生證 card.js；大合照 classphoto.js。
 */
import { activities, cards, chapters, extras, npcs, places, routes } from './line.json';
import { props } from './props.js';

/** 小冊平常在點名桌旁邊；六位到齊以後，拿著相機站到大家前面 */
const reunion = ask => ask.step('rollcall') === 'class', WHEN = { 'culture-roll-ce': ask => !reunion(ask), 'culture-roll-ce-class': reunion };
export const content = { chapters, npcs: npcs.map(n => ({ ...n, when: WHEN[n.id] })), places, routes, cards, extras, activities };
export const plays = { 'roll-photo': [() => import('./idphoto.js'), 'openIdPhoto'], 'roll-class': [() => import('./classphoto.js'), 'openClassPhoto'] };
export { props };
