/**
 * 支線一《雄鷹傳說》：吉祥物不見了，一路追到司令台的屋頂。流程、史實表、怎麼改：README.md。
 * 台詞與玩法的字在 line.json；場景 scenes.js、道具 props.js、主角 eagle.js、拍翅膀的玩法 flap.js。
 */
import { activities, cards, chapters, extras, npcs, places } from './line.json';
import { props } from './props.js';
import { state } from '../../../../core/state.js';

/** 雄鷹回來之後，贏過投籃、接過 Marcus 委託的人再去找他：原本的對話會一直說「還沒有消息」，換成這幾句。沒贏過投籃的人照樣是他原本的挑戰 */
const marcus = { ...npcs.find(n => n.adopt), instead: ask => (ask.has('culture_sport_photo') && (ask.has('eagleMissing') || ask.has('gymWon')) ? ['雄鷹回來之後，大家的命中率都變高了。', '大概是因為牠一直在旁邊拍翅膀，很涼。'] : null) };
/** 卷宗最上面夾的合照，就是玩家選的那一種進場方式；沒選過（只看卷宗）就用 line.json 寫的 */
const closing = Object.create(Object.getPrototypeOf({}), Object.getOwnPropertyDescriptors(chapters[0].closing)), usual = closing.photo;
Object.defineProperty(closing, 'photo', { enumerable: true, get: () => { const o = activities['sport-enter'].options.find(o => state.flags.has(`culture_pick_sport-enter_${o.id}`)); return o ? o.photo : usual; } });
export const content = { chapters: [{ ...chapters[0], closing }], extras, npcs: npcs.map(n => (n.adopt ? marcus : n)), places, cards, activities };
const scene = name => () => import('./scenes.js').then(m => ({ default: m[name] }));
export const scenes = { 'sport-flag': scene('flag'), 'sport-diary': scene('diary'), 'sport-team': scene('team'), 'sport-gym': scene('gym') };
export const plays = { flap: [() => import('./flap.js'), 'openFlap'] };
export { props };
