/**
 * 支線二《青春政大》：失物招領箱裡一疊沒人要的照片。流程、史實表、怎麼改：README.md。
 * 台詞與玩法的字在 line.json；擺在校園裡的東西 props.js、照片的 3D 場景 scenes.js、示意寢室 room.js、等公車的玩法 bus.js，大家共用的模型 parts.js。
 */
import { activities, cards, chapters, npcs, places, routes } from './line.json';
import { props, showing } from './props.js';
import { rooms } from './room.js';

/** 阿晴在最後一段會站出來舉紙（props.js 的 life-hold），那時候平常這位先收起來 */
const people = npcs.map(n => (n.id === 'culture-qing' ? { ...n, when: ask => !showing(ask) } : n));
export const content = { chapters, npcs: people, places, routes, cards, activities };
const scene = name => () => import('./scenes.js').then(m => ({ default: m[name] }));
export const scenes = { 'life-snap': scene('snap'), 'life-up': scene('up'), 'life-bed': scene('bed'), 'life-home': scene('home'), 'life-meal': scene('meal'), 'life-lights': scene('lights') };
export const plays = { bus: [() => import('./bus.js'), 'openBus'] };
export { props, rooms };
