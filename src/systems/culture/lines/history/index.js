/**
 * 支線六《從紅紙廊到指南山》：跟以真一起，把學校搬過的家一頁一頁放回立體書。流程、史實表、怎麼改：README.md。
 * 台詞與玩法的字在 line.json；小校舍的模型 homes.js，拍小照片的場景 scenes.js，放在校園裡的東西 props.js。
 */
import { activities, cards, chapters, npcs, places } from './line.json';
import { props } from './props.js';

export const content = { chapters, npcs, places, cards, activities };
const scene = name => () => import('./scenes.js').then(m => ({ default: m[name] }));
export const scenes = { 'history-nanjing': scene('nanjing'), 'history-chongqing': scene('chongqing'), 'history-muzha': scene('muzha'), 'history-blank': scene('blank'), 'history-two': scene('two') };
export { props };
