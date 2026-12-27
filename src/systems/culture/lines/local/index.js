/**
 * 支線四《木柵時光旅行：從渡船到茶香》。流程、史實表、哪些要請專家確認：README.md。
 * 台詞與玩法的字在 line.json；以前的渡口 scenes-ferry.js、茶園山路市集 scenes-tea.js、茶攤 cart.js；
 * 河邊與攤子上的小東西 props.js、茶罐與今天的橋 scenes-now.js、挑扁擔 carry.js（路 road.js）、做茶和泡茶 hands.js（桌子 table.js）。
 */
import { activities, cards, chapters, npcs, places } from './line.json';
import { props } from './props.js';

export const content = { chapters, npcs, places, cards, activities };
const now = name => () => import('./scenes-now.js').then(m => ({ default: m[name] }));
export const scenes = { 'local-ferry': () => import('./scenes-ferry.js'), 'local-tea': () => import('./scenes-tea.js'), 'local-table': () => import('./table.js'), 'local-road': () => import('./road.js'), 'local-tins': now('tins'), 'local-bridge': now('bridge') };
export const plays = { 'local-carry': [() => import('./carry.js'), 'openCarry'], 'local-hands': [() => import('./hands.js'), 'openHands'] };
export { props };
